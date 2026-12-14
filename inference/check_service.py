import csv, json, urllib.request, urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[1]
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
base="http://127.0.0.1:8001"
with opener.open(base+"/api/classifier/health", timeout=30) as r:
    status=json.load(r)
assert status["ready"] and len(status["classes"])==5
with (root/"ml/prepared/five_poses/splits/test.csv").open(encoding="utf-8-sig") as f:
    row=next(csv.DictReader(f))
path=root/"ml/yoga-posture-dataset"/row["relative_path"]
req=urllib.request.Request(base+"/api/classifier/predict", data=path.read_bytes(), headers={"Content-Type":"image/png" if path.suffix.lower()==".png" else "image/jpeg"})
with opener.open(req,timeout=60) as r: result=json.load(r)
assert len(result["ranking"])==5
assert abs(sum(x["score"] for x in result["ranking"])-1)<0.0001
print("PASS: model ready, image decoded, five probabilities returned")
print("Expected:",row["label"],"Predicted:",result["ranking"][0]["label"],"ms:",result["inference_ms"])
try:
    opener.open(urllib.request.Request(base+"/api/classifier/predict",data=b"invalid",headers={"Content-Type":"image/jpeg"}),timeout=10)
    raise AssertionError("Invalid image was accepted")
except urllib.error.HTTPError as e:
    assert e.code==400
print("PASS: invalid image rejected")
