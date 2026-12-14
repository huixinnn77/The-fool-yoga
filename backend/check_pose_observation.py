import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError


URL = "http://127.0.0.1:8000/api/pose-observations/preview"


def send(payload):
    request = Request(
        URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=10) as response:
            return response.status, json.loads(response.read())
    except HTTPError as error:
        return error.code, json.loads(error.read())


# 人工測試資料，不是實際人體，也不是訓練資料。
# 未設定的關鍵點保持低可見度，避免誤認為有效觀察。
landmarks = [
    {"x": 0.5, "y": 0.5, "visibility": 0.0}
    for _ in range(33)
]

# 左肩 → 左肘 → 左腕，構成 90 度。
landmarks[11] = {"x": 0.2, "y": 0.5, "visibility": 0.99}
landmarks[13] = {"x": 0.5, "y": 0.5, "visibility": 0.99}
landmarks[15] = {"x": 0.5, "y": 0.2, "visibility": 0.99}

payload = {
    "image_width": 1280,
    "image_height": 720,
    "landmarks": landmarks,
}

status, result = send(payload)
assert status == 200, (status, result)
assert len(result["joints"]) == 6

left_elbow = result["joints"]["left_elbow"]
assert left_elbow["status"] == "measured"
assert left_elbow["angle_degrees"] == 90.0

right_elbow = result["joints"]["right_elbow"]
assert right_elbow["status"] == "low_visibility"
assert right_elbow["angle_degrees"] is None

print("PASS：左肘 90 度；右肘因看不清楚而不回傳角度")

# 模擬左肘被遮擋。
payload["landmarks"][13]["visibility"] = 0.2

status, result = send(payload)
assert status == 200
assert result["joints"]["left_elbow"]["status"] == "low_visibility"
assert result["joints"]["left_elbow"]["angle_degrees"] is None

print("PASS：遮擋時停止角度觀察")

# 骨架點數不足，應由 API 拒絕。
payload["landmarks"] = payload["landmarks"][:32]

status, result = send(payload)
assert status == 422, (status, result)

print("PASS：不足 33 點時回傳 422")