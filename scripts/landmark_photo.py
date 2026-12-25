"""将 TTLM 的实际三角形投影到标注照片，比较尖端和测线的外轮廓。"""

import gzip
import hashlib
import sys
from pathlib import Path

import numpy as np

# 地标模型及其剖面在渲染库中，与本仓库并列。载入本模块后可以直接引用 *_profile。
LIBRARY = Path(__file__).resolve().parents[2] / "KeshikiEngine"
sys.path.append(str(LIBRARY / "landmarks"))


def landmark_file(name):
    return LIBRARY / f"public/data/landmarks/{name}.bin"


def project(size, p, x, y, z):
    d, eye, f, pan, tilt, roll, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = size
    return np.array([screen.real + w / 2, screen.imag + h / 2])


def stats(e):
    v = abs(np.asarray(e).ravel())
    return {
        "median": round(float(np.median(v)), 2),
        "p95": round(float(np.percentile(v, 95)), 2),
        "maximum": round(float(v.max()), 2),
    }


def tip_errors(pred, image, focal, *, cy=0):
    # 比较相机坐标系中的单位视线，避免直接按水平视场换算画面边缘的像素。
    centre = np.array(image["size"]) / 2 + [0, cy]
    rays = np.array([np.r_[point - centre, focal] for point in (pred, image["tip"])])
    ray1, ray2 = rays / np.linalg.norm(rays, axis=1, keepdims=True)
    return {
        "tip": pred.round(2).tolist(),
        "tipError": round(float(np.linalg.norm(pred - image["tip"])), 2),
        "tipDegrees": round(float(np.degrees(np.arccos(np.clip(ray1 @ ray2, -1, 1)))), 4),
    }


def mesh_edges(data):
    mesh = gzip.decompress(data)
    nv, ni = map(int, np.frombuffer(mesh, dtype="<u4", offset=8, count=2))
    v = np.frombuffer(mesh, dtype="<f4", offset=32, count=nv * 6).reshape(-1, 6)[:, :3].astype(float)
    tri = np.frombuffer(mesh, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    a, b = tri.ravel(), np.roll(tri, -1, axis=1).ravel()
    return v, a, b


def evaluate(
    data, poses, images, test, project, *, yaw=0, rim=False, skyline=False, roof_column=False, min_height=None
):
    v, a, b = mesh_edges(data)
    triangles = len(a) // 3
    # 两版均消去同一个真北旋转，保留原有摆放差。
    u = (v[:, 0] + 1j * v[:, 1]) * np.exp(-1j * np.radians(yaw))
    z = v[:, 2]
    if min_height is not None:
        # 仰拍塔身时，脚下的裙房可能跨过相机平面，不能把背后顶点投影到画面上。
        keep = (z[a] >= min_height) & (z[b] >= min_height)
        a, b = a[keep], b[keep]
    tip = z > z.max() - 0.001
    samples = {}
    for i, p in poses.items():
        x, y = project(i, p, u.real, u.imag, z)
        offset = []
        for row, left, right in images[i]["edges"]:
            hit = (y[a] < row) != (y[b] < row)
            start, end = a[hit], b[hit]
            xx = x[start] + (x[end] - x[start]) * (row - y[start]) / (y[end] - y[start])
            offset.append([xx.min() - left, xx.max() - right])
        if roof_column:
            # 平顶宽楼在照片指定列上取最上方的可见屋顶，左右轮廓仍用独立水平测线。
            column = images[i]["tip"][0]
            hit = (x[a] < column) != (x[b] < column)
            start, end = a[hit], b[hit]
            yy = y[start] + (y[end] - y[start]) * (column - x[start]) / (x[end] - x[start])
            pred = np.array([column, yy.min()])
        elif skyline:
            # 斜切宽塔冠的可见顶缘由机位决定。取最高一像素内轮廓的中点。
            upper = x[y <= y.min() + 1]
            pred = np.array([(upper.min() + upper.max()) / 2, y.min()])
        elif rim:
            # 宽顶的左右边缘共同决定中心，避免用单个最高避雷构件代表塔轴。
            roof = x[z >= z.max() - 3]
            pred = np.array([(roof.min() + roof.max()) / 2, y.min()])
        else:
            pred = np.array([x[tip].mean(), y[tip].mean()])
        samples[i] = {
            **tip_errors(pred, images[i], p[2], cy=p[6] if skyline else 0),
            "edgePixels": stats(offset),
            "edgeOffsets": np.round(offset, 2).tolist(),
        }
    agg = np.concatenate([np.array(samples[i]["edgeOffsets"]).ravel() for i in test])
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "triangles": triangles,
        "bytes": len(data),
        "validationPixels": stats(agg),
        "images": samples,
    }
