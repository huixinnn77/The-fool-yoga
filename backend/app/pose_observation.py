from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from .pose_geometry import measure_angle


router = APIRouter(
    prefix="/api/pose-observations",
    tags=["Pose observations"],
)

# MediaPipe Pose 的關鍵點編號。
# 每組依序為 A、B、C，計算中間點 B 的夾角。
JOINTS = {
    "left_elbow": (11, 13, 15),
    "right_elbow": (12, 14, 16),
    "left_shoulder": (13, 11, 23),
    "right_shoulder": (14, 12, 24),
    "left_knee": (23, 25, 27),
    "right_knee": (24, 26, 28),
}


class LandmarkInput(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
    )

    x: float
    y: float
    visibility: float = Field(ge=0, le=1)


class ObservationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    image_width: int = Field(gt=0, le=16384, strict=True)
    image_height: int = Field(gt=0, le=16384, strict=True)

    landmarks: list[LandmarkInput] = Field(
        min_length=33,
        max_length=33,
    )


class JointObservation(BaseModel):
    status: str
    angle_degrees: float | None


class ObservationOutput(BaseModel):
    schema_version: str = "1.0"
    assessment: str = "observation_only"
    coordinate_space: str = "image_plane_pixels"
    joints: dict[str, JointObservation]


@router.post("/preview", response_model=ObservationOutput)
def preview_observation(payload: ObservationInput):
    landmarks = [
        point.model_dump()
        for point in payload.landmarks
    ]

    observations = {}

    for joint_name, indices in JOINTS.items():
        points = [landmarks[index] for index in indices]

        observations[joint_name] = measure_angle(
            points,
            payload.image_width,
            payload.image_height,
        )

    return ObservationOutput(joints=observations)