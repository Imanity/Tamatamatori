"""哈利法塔。用塔尖和退台转角配准，再用独立横测线比较两版 TTLM。"""

import argparse
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
from burj_profile import HEIGHT, outline
from landmark_photo import evaluate, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/burj-khalifa-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [38, 111]
TEST = [86, 43, 65, 76]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    old = np.array([55.274215202, 25.197078181])
    factor = np.array([100805, 110777])

    def path(height):
        part = next(p for p in features if p["height"] == height and not p["hide"])
        return (np.array(part["geometry"]["coordinates"][0]) - old) * factor

    top = path(828)
    delta = (top.min(axis=0) + top.max(axis=0)) / 2
    longitude, latitude = (old + delta / factor).round(9)
    # 按三重对称合并十二个翼尖。首段最早退台的西北翼对应本地 120°。
    tips = []
    for h in (70, 105, 130, 160, 200, 235, 270, 315, 360, 405, 460, 520):
        p = (path(h) - delta) @ [1, 1j]
        tips.append(p[abs(p).argmax()])
    tips = np.array(tips)
    yaw = np.angle(np.mean((tips / abs(tips)) ** 3), deg=True) / 3
    return {
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
        "latitude": latitude,
        "longitude": longitude,
        "extents": np.round(abs(tips), 2).tolist(),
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
    # 控制点标在退台直墙外角。仅使用简化截面，测线数据不参与拟合。
    marks = np.array(photo["marks"])
    controls = []
    for z, x, _ in marks:
        poly = np.array(outline(z - 0.01))
        controls.append((poly, z, np.argmin if x < photo["tip"][0] else np.argmax))

    def difference(p):
        errors = [project(i, p, 0, 0, HEIGHT) - photo["tip"]]
        for (poly, z, extreme), obs in zip(controls, marks, strict=True):
            uv = project(i, p, poly.real, poly.imag, z)
            errors.append(uv[:, extreme(uv[0])] - obs[1:])
        return np.array(errors)

    def residual(p):
        # 两张带机位坐标的照片约束水平角度和距离。其余只取宽松的透视初值。
        d, _, f = prior[:3]
        scale = f / d
        sigma = [d * 0.22, 15, f * 0.16, 10, 10, 3, 11]
        if i in (86, 111):
            sigma[0], sigma[6] = 40, 1.5
        err = difference(p)
        return np.r_[err[0] / 1.5, (err[1:] / [scale * 1.3, scale * 3.6]).ravel(), (p - prior) / sigma]

    res = least_squares(
        residual,
        prior,
        loss="soft_l1",
        bounds=([500, -60, 1000, -40, -20, -15, -185], [12000, 400, 90000, 40, 70, 15, 185]),
    )
    if not res.success:
        raise RuntimeError(i)
    return res.x, round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def measure(data, poses, projection, reg):
    report = evaluate(data, poses, PHOTOS, TEST, projection, yaw=reg["yaw"])
    # 左右误差相减，检查每条测线的可见宽度，消去整体水平平移的影响。
    offsets = np.vstack([report["images"][i]["edgeOffsets"] for i in TEST])
    report["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
    # 从交付资源直接读出针顶中心到各自推算目标的水平偏移。
    mesh = gzip.decompress(data)
    count = int(np.frombuffer(mesh, dtype="<u4", offset=8, count=1)[0])
    vertices = np.frombuffer(mesh, dtype="<f4", offset=32, count=count * 6).reshape(-1, 6)
    rim = vertices[vertices[:, 2] > HEIGHT - 0.001, :2].astype(float)
    report["tipOffsetENU"] = ((rim.min(0) + rim.max(0)) / 2).round(5).tolist()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/burj-khalifa-v2.ttlm.gz")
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
                "04f1835121278389b96d268132e406dc271a8d19:public/landmarks/burj-khalifa-v1.ttlm.gz",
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
