"""Add with app.include_router(pose_router) in app/main.py."""
from typing import Literal
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from .pose_geometry import measure_angle

router = APIRouter(prefix='/api/pose-lab', tags=['Pose observation experiment'])

class Landmark(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    x: float
    y: float
    visibility: float = Field(ge=0, le=1)

class AngleRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    image_width: int = Field(gt=0, le=16384, strict=True)
    image_height: int = Field(gt=0, le=16384, strict=True)
    points: list[Landmark] = Field(min_length=3, max_length=3)

class AngleResponse(BaseModel):
    status: Literal['measured', 'out_of_frame', 'low_visibility', 'degenerate']
    angle_degrees: float | None
    coordinate_space: str = 'image_plane_pixels'
    assessment: str = 'observation_only'

@router.post('/angle', response_model=AngleResponse)
def angle(payload: AngleRequest):
    return measure_angle(
        [point.model_dump() for point in payload.points],
        payload.image_width,
        payload.image_height,
    )
