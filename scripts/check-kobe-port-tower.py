"""从五张实拍的像素量测复算神户港塔的环梁、朝向和独立检查。仅离线使用。
安装 NumPy、SciPy 后在仓库执行 python scripts/check-kobe-port-tower.py。
"""

import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.optimize import brentq, least_squares

root = Path(__file__).resolve().parents[1]
folder = root / "docs/plan/kobe-port-tower-evidence"
images = {
    int(i): data for i, data in json.loads((folder / "observations.json").read_text(encoding="utf8")).items()
}
training = [7, 2, 0]
holdout = [3, 6]


def proj(idx, pose, x, y, z):
    # 相机水平右方为 x，远离相机为 y，地面以上为 z。输出原图像素。
    w, h = images[idx]["size"]
    d, el, f, az, tilt, roll = pose
    a, b, c = np.radians([az, tilt, roll])
    z = z - el
    u = (d + y) * np.cos(a) + x * np.sin(a)
    xx = x * np.cos(a) - (d + y) * np.sin(a)
    yy = z * np.cos(b) - u * np.sin(b)
    m = f / (u * np.cos(b) + z * np.sin(b))
    return w / 2 + m * (xx * np.cos(c) - yy * np.sin(c)), h / 2 - m * (yy * np.cos(c) + xx * np.sin(c))


def rad(z, H=95):
    t = z / H
    return np.hypot(12.5 * (1 - t) - 5.3033 * t, 5.3033 * t)


def residual(i, pose, z):
    _d, el, f = images[i]["prior"][:3]
    rows, edges = images[i]["rows"], images[i]["edges"]
    r = rad(z) + 0.1
    _xs, ys = proj(i, pose, 0, -r, z)
    yerr = ys - rows
    # 对理想外筒的水平切线近似采样，仅用于摄影机和环梁联合拟合。
    a = np.linspace(-np.pi / 2, np.pi / 2, 37)
    zz = np.linspace(0, 95, 111)[:, None]
    rr = rad(zz) + 0.18
    by = np.array(edges)
    low = []
    for side in [-1, 1]:
        xx, yy = proj(i, pose, side * rr * np.cos(a), rr * np.sin(a), zz)
        ix = np.argmax(side * xx, axis=1)
        axis = np.arange(len(ix))
        low.append(np.interp(by[:, 0], yy[axis, ix][::-1], xx[axis, ix][::-1]))
    err = np.array(low).T - by[:, 1:]
    sigma = {7: 5, 2: 12, 0: 6, 3: 5, 6: 5}[i]
    return np.r_[
        yerr / sigma,
        err.flatten() / sigma,
        (pose[1] - el) / 3,
        (pose[2] - f) / ((0.35 if i == 6 else 0.025) * f),
        pose[5] / 2,
    ]


# 三个相机共享 19 个标高。图中红色前缘可能偏离物理中心，使用软约束。
z0 = np.array([95, 91, 87, 83, 79, 75, 70, 66, 62, 59, 55, 51, 46, 39, 33, 27, 20, 12, 6.2])


def fit(q):
    z = q[:19]
    out = [(z - z0) / np.array([0.35] + [1.0] * 4 + [0.3] + [1.6] * 13)]
    for k, i in enumerate(training):
        pose = q[19 + k * 6 : 25 + k * 6]
        out.append(residual(i, pose, z))
        if i == 7:
            out.append((np.array(proj(i, pose, 0, 0, 108)) - [1483, 136]) / 4)
    return np.concatenate(out)


q = least_squares(fit, np.r_[z0, *[images[i]["prior"] for i in training]], loss="soft_l1").x
heights = q[:19].round(2)
poses = {i: q[19 + k * 6 : 25 + k * 6] for k, i in enumerate(training)}


# 只用六个环梁和四组宽度确定复核照片中的相机，不使用针尖或其他环梁。
def camera(i):
    def subset(p):
        r = residual(i, p, heights)
        return np.r_[r[1:19:3], r[19:23], r[-7:]]

    return least_squares(subset, images[i]["prior"], loss="soft_l1").x


for i in holdout:
    poses[i] = camera(i)

# OpenFreeMap 20261220_080001_pt，瓦片 14/14344/6507，大仓酒店轮廓中心相对塔的 ENU 坐标。
# © OpenStreetMap contributors (ODbL)，https://www.openstreetmap.org/copyright
hull = np.array(
    [
        [-21.607, 17.924],
        [17.187, 22.834],
        [21.607, -9.576],
        [18.169, -10.067],
        [18.66, -13.995],
        [13.75, -14.977],
        [14.732, -19.888],
        [-10.312, -22.834],
        [-10.803, -17.924],
        [-14.732, -18.415],
        [-15.223, -14.486],
        [-17.187, -14.486],
    ]
) + [167.16, 139.72]


def hotel(t):
    e, n = hull.T
    t = np.radians(t)
    return proj(7, q[19:25], n * np.cos(t) - e * np.sin(t), -e * np.cos(t) - n * np.sin(t), 80)[0]


theta = brentq(lambda t: (max(hotel(t)) + min(hotel(t))) / 2 - 2735, -146, -97)


def phase(i, t, y, x):
    p = poses[i]

    def at(a):
        a = np.radians(a)

        def xy(z):
            return proj(
                i,
                p,
                np.sin(a) * (12.5 * (1 - z / 95) - 5.3033 * z / 95),
                -np.cos(a) * (12.5 * (1 - z / 95) - 5.3033 * z / 95),
                z,
            )

        level = brentq(lambda z: xy(z)[1] - y, -1, 20)
        return xy(level)[0]

    angle = brentq(lambda v: at(v) - x, -20, 20)

    return (t + angle) % 22.5


bearings = [phase(0, 102.06, 1970, 1786), phase(7, theta, 3190, 1411)]
yaw = round(np.mean(bearings) * 4) / 4

# 以下读取应用最终使用的模型。检测每条横向测线与三角形边的最外侧交点。
recipe = json.loads((root / "landmarks/recipes/kobe-port-tower.json").read_text(encoding="utf8"))
asset = root / "public/landmarks" / f"kobe-port-tower-v{recipe['version']}.ttlm.gz"
packed = asset.read_bytes()
mesh = gzip.decompress(packed)
nv, ni = np.frombuffer(mesh, dtype="<u4", offset=8, count=2)
vertices = (
    np.frombuffer(mesh, dtype="<f4", offset=32, count=int(nv) * 6).reshape((-1, 6))[:, :3].astype(float)
)
tri = np.frombuffer(mesh, dtype="<u4", offset=32 + int(nv) * 24, count=int(ni)).reshape((-1, 3))
a, b = tri.ravel(), np.roll(tri, -1, axis=1).ravel()


def contour(x, y, row):
    hit = (y[a] < row) != (y[b] < row)
    p, r = a[hit], b[hit]
    xx = x[p] + (x[r] - x[p]) * (row - y[p]) / (y[r] - y[p])
    return np.array([min(xx), max(xx)])


def error_stats(e):
    values = abs(np.array(e).flatten())
    return {"median": round(float(np.median(values)), 2), "maximum": round(float(max(values)), 2)}


def evaluate(i, pose):
    # 未提供可靠相机坐标时仅估算方位，不能据此检验绝对地理位置。
    bearing = {7: theta, 0: 102.06, 2: -148.52, 3: -109.42, 6: -121}[i]
    t = np.radians(bearing)
    e, n, u = vertices.T
    x, y = proj(i, pose, n * np.cos(t) - e * np.sin(t), -e * np.cos(t) - n * np.sin(t), u)
    tip = vertices[u > 107.999].mean(axis=0)
    tx, ty = proj(
        i, pose, tip[1] * np.cos(t) - tip[0] * np.sin(t), -tip[0] * np.cos(t) - tip[1] * np.sin(t), tip[2]
    )
    ring = proj(i, pose, 0, -rad(heights) - 0.1, heights)[1] - images[i]["rows"]
    outline = np.array([contour(x, y, row) - [left, right] for row, left, right in images[i]["edges"]])
    if i in holdout:
        ring = np.delete(ring, np.arange(1, 19, 3))
        outline = outline[2:-2]
    out = {
        "camera": pose.round(5).tolist(),
        "observerENU": round(float(bearing), 4),
        "ringPixels": error_stats(ring),
        "edgePixels": error_stats(outline),
        "tip": np.array([tx, ty]).round(2).tolist(),
    }
    if i == 3:
        # 2015 年远景中的针尖。转换为两条物方射线间的角距。
        def ray(x, y):
            d = np.array([x - 958, y - 1279, pose[2]])
            return d / np.linalg.norm(d)

        out.update(
            measuredTip=[855, 181],
            tipErrorPixels=round(float(np.hypot(tx - 855, ty - 181)), 2),
            tipErrorDegrees=round(float(np.degrees(np.arccos(np.dot(ray(tx, ty), ray(855, 181))))), 4),
        )
    return out


result = {
    "sha256": hashlib.sha256(packed).hexdigest(),
    "rings": heights.tolist(),
    "angles": np.round(bearings, 3).tolist(),
    "yaw": yaw,
    "images": {str(i): evaluate(i, poses[i]) for i in training + holdout},
}
print(json.dumps(result, indent=2))
