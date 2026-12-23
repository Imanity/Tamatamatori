"""按量测值复算东京塔塔身主弦半跨、在相同相机上对比两个 TTLM 版本。

依赖 NumPy 和 SciPy。可用 --baseline 指定旧版 TTLM 文件，默认从本地 Git 历史读取。
"""

import argparse
import gzip
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[1]
folder = root / "docs/plan/tokyo-tower-evidence"
images = {
    int(i): data for i, data in json.loads((folder / "observations.json").read_text(encoding="utf8")).items()
}
# H3 至 H22 标高和拟合前的半跨初值。固定标高，中间层按立面估读，取整值与建模时存在小量差异。
Z = np.array(
    [
        40,
        53.4,
        66,
        77.5,
        88,
        97.5,
        106,
        113.5,
        120,
        125,
        130,
        141,
        151.7,
        161.8,
        171.7,
        181.05,
        190.2,
        199,
        207.5,
        215.6,
    ]
)
prior = np.array(
    [
        26,
        20.5,
        16.75,
        14.45,
        12.8,
        11.65,
        10.7,
        10,
        9.55,
        9.3,
        9.05,
        8.4,
        7.75,
        7.1,
        6.6,
        6.15,
        5.8,
        5.4,
        5.05,
        4.7,
    ]
)
train = [15, 0]
test = [1, 10]


def project(i, pose, x, y, z):
    w, h = images[i]["size"]
    distance, height, f, az, tilt, roll, phi = pose
    t, b, c, a = np.radians([az, tilt, roll, phi])
    x, y = x * np.cos(a) - y * np.sin(a), distance + x * np.sin(a) + y * np.cos(a)
    z = z - height
    x, y = x * np.cos(t) - y * np.sin(t), x * np.sin(t) + y * np.cos(t)
    m = f / (y * np.cos(b) + z * np.sin(b))
    u = z * np.cos(b) - y * np.sin(b)
    return np.array(
        [w / 2 + m * (x * np.cos(c) - u * np.sin(c)), h / 2 - m * (u * np.cos(c) + x * np.sin(c))]
    )


def joints(i, pose, r):
    data = images[i]
    # 每层按画面从左到右依次给出左、近、右三个转角。缺测保留为空。
    a, b = np.array([[-1, 1, 1], [-1, -1, 1]])
    k = np.array([int(key) - 3 for key in data["joints"]])
    predicted = project(i, pose, r[k, None] * a, r[k, None] * b, Z[k, None]).transpose(1, 2, 0)
    marks = np.array(
        [
            [(p or [np.nan, np.nan]) for p in line] + [[np.nan, np.nan]] * (3 - len(line))
            for line in data["joints"].values()
        ]
    )
    return predicted - marks


def error(i, pose, r):
    raw = joints(i, pose, r)
    d = images[i]
    delta = pose - d["prior"]
    e = raw[np.isfinite(raw)]
    # 0 号照片塔尖贴近上边界，作为近似约束。复核照片不使用塔尖和测线来定相机。
    if i in train:
        e = np.r_[e, project(i, pose, 0, 0, 333) - d["tip"]]
    return np.r_[e / 3, delta[1] / (30 if i == 1 else 8), delta[2] / (d["prior"][2] * 0.035), delta[5] / 1.5]


def loss(q):
    r = q[:20]
    return np.concatenate(
        [(r - prior) / 0.45, *[error(i, q[20 + 7 * k : 27 + 7 * k], r) for k, i in enumerate(train)]]
    )


def fit():
    q = least_squares(loss, np.r_[prior, *[images[i]["prior"] for i in train]], loss="soft_l1").x
    r = q[:20]
    poses = {i: q[20 + 7 * k : 27 + 7 * k] for k, i in enumerate(train)}
    for i in test:
        poses[i] = least_squares(lambda p, index=i: error(index, p, r), images[i]["prior"], loss="soft_l1").x
    return r, poses


def registration():
    # 仅读取 © OpenStreetMap contributors 的四个目标脚点。固定 80 m 跨距，保持塔身锚点。
    record = json.loads(
        (root / "docs/plan/landmark-pipeline-evidence/tokyo-registration.json").read_text(encoding="utf8")
    )
    feet = np.array(record["targetFootCentres"])
    foot = feet[:, 0] + 1j * feet[:, 1]
    ideal = 40 * np.array([-1 - 1j, -1 + 1j, 1 + 1j, 1 - 1j])
    yaw = round(float(np.angle(sum(foot / ideal), deg=True)), 2)
    rms = np.sqrt(np.mean(np.abs(foot - ideal * np.exp(1j * np.radians(yaw))) ** 2))
    return yaw, round(float(rms), 2)


def stats(e):
    v = abs(np.asarray(e).ravel())
    return {
        "median": round(float(np.median(v)), 2),
        "p95": round(float(np.percentile(v, 95)), 2),
        "maximum": round(float(v.max()), 2),
    }


def evaluate(data, poses, yaw):
    mesh = gzip.decompress(data)
    nv, ni = map(int, np.frombuffer(mesh, dtype="<u4", offset=8, count=2))
    v = np.frombuffer(mesh, dtype="<f4", offset=32, count=nv * 6).reshape(-1, 6)[:, :3].astype(float)
    tri = np.frombuffer(mesh, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    a, b = tri.ravel(), np.roll(tri, -1, axis=1).ravel()
    # 两版均消去同一个真北旋转，保留原有摆放差。
    u = (v[:, 0] + 1j * v[:, 1]) * np.exp(-1j * np.radians(yaw))
    z = v[:, 2]
    tip = z > 332.999
    samples = {}
    for i, p in poses.items():
        x, y = project(i, p, u.real, u.imag, z)
        offset = []
        for row, left, right in images[i]["edges"]:
            hit = (y[a] < row) != (y[b] < row)
            start, end = a[hit], b[hit]
            xx = x[start] + (x[end] - x[start]) * (row - y[start]) / (y[end] - y[start])
            offset.append([xx.min() - left, xx.max() - right])
        pred = np.array([x[tip].mean(), y[tip].mean()])
        # 比较相机坐标系中的单位视线，避免直接按水平视场换算画面边缘的像素。
        centre = np.array(images[i]["size"]) / 2
        rays = np.array([np.r_[point - centre, p[2]] for point in (pred, images[i]["tip"])])
        ray1, ray2 = rays / np.linalg.norm(rays, axis=1, keepdims=True)
        samples[i] = {
            "tip": pred.round(2).tolist(),
            "tipError": round(float(np.linalg.norm(pred - images[i]["tip"])), 2),
            "tipDegrees": round(float(np.degrees(np.arccos(np.clip(ray1 @ ray2, -1, 1)))), 4),
            "edgePixels": stats(offset),
            "edgeOffsets": np.round(offset, 2).tolist(),
        }
    agg = np.concatenate([np.array(samples[i]["edgeOffsets"]).ravel() for i in test])
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "triangles": ni // 3,
        "bytes": len(data),
        "validationPixels": stats(agg),
        "images": samples,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    yaw, rms = registration()
    r, poses = fit()
    # 拟合完成后才读入新旧成品，旧网格只参与对照。
    baseline = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "bb0d1da37b2ce185d28482a9d1470040efa39f76:public/landmarks/tokyo-tower-v1.ttlm.gz",
            ],
            cwd=root,
        )
    )
    current = (root / "public/landmarks/tokyo-tower-v2.ttlm.gz").read_bytes()
    result = {
        "yaw": yaw,
        "footRmsMetres": rms,
        "halfSpans": r.round(2).tolist(),
        "training": train,
        "validation": test,
        "poses": {i: p.round(6).tolist() for i, p in poses.items()},
        "v1": evaluate(baseline, poses, yaw),
        "v2": evaluate(current, poses, yaw),
    }
    report = json.dumps(result, indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf8", newline="\n")
    else:
        print(report)


if __name__ == "__main__":
    main()
