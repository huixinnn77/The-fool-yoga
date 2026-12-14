import os
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import io
import json
import threading
import time
from pathlib import Path
from contextlib import asynccontextmanager
import numpy as np
import tensorflow as tf
from PIL import Image, UnidentifiedImageError
from fastapi import FastAPI, Request, HTTPException
from starlette.concurrency import run_in_threadpool

MODEL_DIR = Path(os.environ.get("MODEL_DIR", str(Path(__file__).resolve().parents[1] / "ml/five_pose_v1")))
lock = threading.Lock()
model = None
classes = None
config = None

@asynccontextmanager
async def lifespan(app):
    global model, classes, config
    config = json.loads((MODEL_DIR / "model_config.json").read_text(encoding="utf-8"))
    classes = sorted(json.loads((MODEL_DIR / "classes.json").read_text(encoding="utf-8")), key=lambda x: x["class_id"])
    assert [x["class_id"] for x in classes] == list(range(5))
    assert config["input"]["value_range"] == [0, 255]
    model = tf.keras.models.load_model(MODEL_DIR / "yuren_five_pose.keras", compile=False)
    assert model.output_shape[-1] == len(classes)
    model(tf.zeros((1,224,224,3)), training=False)
    yield

app = FastAPI(title="Yuren classification", lifespan=lifespan)

@app.get("/api/classifier/health")
def health():
    return {"ready": model is not None, "version": config["model_version"], "classes": classes}

def predict(data):
    try:
        with Image.open(io.BytesIO(data)) as im:
            if im.width * im.height > 4_000_000:
                raise HTTPException(413, "Image exceeds 4 million pixels")
            if im.format not in {"JPEG", "PNG"}:
                raise HTTPException(415, "Use JPEG or PNG")
        image = tf.io.decode_image(data, channels=3, expand_animations=False)
        image = tf.image.resize_with_pad(tf.cast(image, tf.float32),224,224,method="bilinear",antialias=True)
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, tf.errors.InvalidArgumentError):
        raise HTTPException(400, "Invalid image")
    if not lock.acquire(blocking=False):
        raise HTTPException(429, "Classifier busy; retry later")
    try:
        start = time.perf_counter()
        scores = model(image[None,...], training=False).numpy()[0]
        elapsed = (time.perf_counter()-start)*1000
    finally:
        lock.release()
    if not np.isfinite(scores).all():
        raise HTTPException(500, "Non-finite model output")
    ranking = sorted([{**item, "score": float(scores[item["class_id"]])} for item in classes], key=lambda x:x["score"], reverse=True)
    return {"version": config["model_version"], "ranking":ranking, "inference_ms":round(elapsed), "assessment":"classification_only", "unknown_rejection":"not_calibrated"}

@app.post("/api/classifier/predict")
async def classify(request: Request):
    if request.headers.get("content-type", "").split(";")[0] not in {"image/jpeg", "image/png"}:
        raise HTTPException(415, "Use image/jpeg or image/png")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 2_000_000:
            raise HTTPException(413, "Image exceeds 2 MB")
    return await run_in_threadpool(predict, bytes(data))
