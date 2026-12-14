from datetime import datetime
from sqlalchemy import CheckConstraint, DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class Practice(Base):
    __tablename__ = "practices"
    __table_args__ = (
        CheckConstraint("duration_minutes BETWEEN 1 AND 180", name="ck_practice_duration"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    duration_minutes: Mapped[int] = mapped_column(Integer)
    note: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
