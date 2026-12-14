from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class PracticeCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    duration_minutes: int = Field(ge=1, le=180, strict=True)
    note: str = Field(default="", max_length=300)

class PracticeRead(PracticeCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
