from typing import Annotated
from fastapi import Depends, FastAPI, HTTPException, Query, Response
from sqlalchemy import select, text
from sqlalchemy.orm import Session
from .database import get_db
from .models import Practice
from .schemas import PracticeCreate, PracticeRead
from .pose_lab import router as pose_router
from .pose_observation import router as observation_router

app = FastAPI(title="瑜人 API", version="0.1.0")
app.include_router(pose_router)
app.include_router(observation_router)
DB = Annotated[Session, Depends(get_db)]

@app.get("/api/health")
def health(db: DB):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}

from .accounts import router as accounts_router
app.include_router(accounts_router)
