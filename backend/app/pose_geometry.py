"""Image-plane geometry only. This module does not judge yoga form."""
import math

def measure_angle(points, image_width, image_height, min_visibility=0.7):
    """points: A, B, C normalized landmarks; measure ABC at B.

    visibility threshold is an experimental observation gate, not a correctness score.
    Coordinates must match the original unrotated image dimensions.
    """
    if len(points) != 3:
        raise ValueError('Exactly three points are required')
    if not all(math.isfinite(v) and v > 0 for v in (image_width, image_height)):
        raise ValueError('Image dimensions must be finite and positive')
    if not math.isfinite(min_visibility) or not 0 <= min_visibility <= 1:
        raise ValueError('Invalid visibility threshold')
    for point in points:
        for key in ('x', 'y', 'visibility'):
            if key not in point or not math.isfinite(point[key]):
                raise ValueError('Missing or non-finite landmark value')
        if not 0 <= point['visibility'] <= 1:
            raise ValueError('Visibility must be between zero and one')
    if any(not (0 <= p['x'] <= 1 and 0 <= p['y'] <= 1) for p in points):
        return {'status': 'out_of_frame', 'angle_degrees': None}
    if any(p['visibility'] < min_visibility for p in points):
        return {'status': 'low_visibility', 'angle_degrees': None}
    a, b, c = [(p['x'] * image_width, p['y'] * image_height) for p in points]
    u = (a[0] - b[0], a[1] - b[1])
    v = (c[0] - b[0], c[1] - b[1])
    nu, nv = math.hypot(*u), math.hypot(*v)
    if min(nu, nv) < 1.0:
        return {'status': 'degenerate', 'angle_degrees': None}
    cosine = max(-1.0, min(1.0, (u[0] * v[0] + u[1] * v[1]) / (nu * nv)))
    return {'status': 'measured', 'angle_degrees': round(math.degrees(math.acos(cosine)), 2)}
