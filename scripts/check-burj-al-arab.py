"""帆船酒店。用桅肩、停机坪和餐厅配准相机，另验桅尖及三角形投影外缘。"""

import argparse
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
from arab_profile import BAR_HALF, BAR_X, BAR_Z, HEIGHT, PAD_X, PAD_Z, SHOULDER
from landmark_photo import evaluate, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/burj-al-arab-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [54, 75, 79]
TEST = [18, 63, 38, 33, 19, 12]


def placement():
    data = json.loads((DIR / "map.json").read_text(encoding="utf8"))
    old = np.array([55.185401904, 25.141281038])
    factor = np.array([100850, 110777])

    def path(item):
        return (np.array(item["geometry"]["coordinates"][0][:-1]) - old) * factor

    pad = path(data["pad"])
    centre = (pad.max(0) + pad.min(0)) / 2
    body = path(next(item for item in data["polys"] if item["height"] == 321 and not item["hide"]))
    # 扇形主体的海侧顶点离停机坪最远。用停机坪而非扇形质心确定前后方向。
    offset = centre - body[np.linalg.norm(body - centre, axis=1).argmax()]
    direction = offset / np.linalg.norm(offset)
    yaw = np.degrees(np.arctan2(*direction[::-1]))
    delta = centre - PAD_X * direction
    longitude, latitude = (old + delta / factor).round(8)
    return {
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
        "latitude": latitude,
        "longitude": longitude,
        "padCentre": (old + centre / factor).round(9).tolist(),
    }


def project(i, p, x, y, z):
    d, eye, f, pan, tilt, roll, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = PHOTOS[i]["size"]
    return np.array([screen.real + w / 2, screen.imag + h / 2])


def fit(i):
    photo = PHOTOS[i]
    prior = np.array(photo["initial"])
    # 使用桅肩中点、停机坪外圈中心与近侧餐厅端面中心。楼下视角时圆盘中心取上下缘之间。
    near = 1 if prior[6] > 90 else -1
    xyz = np.array([(-1.8, 0, SHOULDER), (PAD_X, 0, PAD_Z - 0.65), (BAR_X, near * BAR_HALF, BAR_Z)]).T
    obs = np.array([photo[k] for k in ("shoulder", "pad", "bar")])

    def difference(p):
        return project(i, p, *xyz).T - obs

    def residual(p):
        d, _, f = prior[:3]
        sigma = [d * 0.19, 20, f * 0.15, 8, 7, 2.4, 9]
        if i in (18, 63, 12):
            sigma[0], sigma[6] = 55, 3
        # 另取两行的直边方向约束翻滚角，只比较斜率，不约束横向位置。
        slope = []
        if "upright" in photo:
            dx, dy = np.subtract(*photo["upright"])
            u, v = project(i, p, -4, near * 10, np.array([60, 220]))
            slope = [((u[1] - u[0]) / (v[1] - v[0]) - dx / dy) / 0.006]
        return np.r_[
            (difference(p) / np.array([[1.35, 1.25], [1, 1], [1.8, 1.35]]) * d / f).ravel(),
            (p - prior) / sigma,
            slope,
        ]

    res = least_squares(
        residual,
        prior,
        loss="soft_l1",
        bounds=([500, -60, 1000, -40, -20, -20, -215], [12000, 400, 90000, 40, 70, 20, 215]),
    )
    if not res.success:
        raise RuntimeError(i)
    return res.x, round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def measure(data, poses, projection, reg):
    report = evaluate(data, poses, PHOTOS, TEST, projection, yaw=reg["yaw"])
    # 左右误差相减，检查每条测线的可见宽度，消去整体水平平移的影响。
    offsets = np.vstack([report["images"][i]["edgeOffsets"] for i in TEST])
    report["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
    report["tipPixels"] = stats([report["images"][i]["tipError"] for i in TEST])
    # 从交付资源直接读出最高点到各自推算目标的水平偏移。
    mesh = gzip.decompress(data)
    count = int(np.frombuffer(mesh, dtype="<u4", offset=8, count=1)[0])
    vertices = np.frombuffer(mesh, dtype="<f4", offset=32, count=count * 6).reshape(-1, 6)
    rim = vertices[vertices[:, 2] > HEIGHT - 0.001, :2].astype(float)
    report["tipOffsetENU"] = ((rim.min(0) + rim.max(0)) / 2).round(5).tolist()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/burj-al-arab-v2.ttlm.gz")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    reg = placement()
    fits = {k: fit(k) for k in PHOTOS}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=TRAIN,
        validation=TEST,
        poses={k: p.round(7).tolist() for k, p in poses.items()},
        controlRms={k: r for k, (_, r) in fits.items()},
    )
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "04f1835121278389b96d268132e406dc271a8d19:public/landmarks/burj-al-arab-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    # 对 v1 仅换回同一原点。保留两版的放置差异，地面基准均为零。
    delta = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def before(i, p, x, y, z):
        return project(i, p, x - delta.real, y - delta.imag, z)

    report["v1"] = measure(old, poses, before, reg)
    report["v2"] = measure(args.asset.read_bytes(), poses, project, reg)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
