"""复算伊丽莎白塔和 CN 塔的地图位置与实拍投影。照片只用于量取观测点。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "002315ca0ec725f7b672270c68bd9c6a5891b14b"
# 旧锚点、局部经纬度米制比例、旧版本、校准图、复核图。
TOWERS = {
    "big-ben": ((-0.124573856, 51.500700941), (69440, 111258), 2, [44, 91], [0, 13, 19, 23, 25, 55]),
    "cn-tower": ((-79.387087553, 43.642593936), (80690, 111110), 1, [0, 42], [20, 37, 75, 89, 108]),
}


def placement(tower, polys):
    old, factor = TOWERS[tower][:2]

    def outline(height):
        return [
            (np.array(f["geometry"]["coordinates"][0][:-1]) - old) * factor
            for f in polys
            if f["height"] == height and not f["hide"] and f["tile"]["x"] != 4578
        ]

    def mid(p):
        return (p.min(0) + p.max(0)) / 2

    if tower == "big-ben":
        # 取钟楼、屋顶、灯室层的主轮廓，较长的边角度更稳定。
        faces = [max(outline(h), key=lambda p: np.prod(np.ptp(p, 0))) for h in (61, 82, 88)]
        delta = np.mean([mid(p) for p in faces], axis=0)
        edges = np.concatenate([p - np.roll(p, -1, axis=0) for p in faces]) @ [1, 1j]
        yaw = np.angle((edges**4).sum(), deg=True) / 4
    else:
        # 4579 是塔心瓦片，西侧瓦片包含重复缓冲区。三翼方向相差 120°。
        delta = np.mean([mid(outline(h)[0]) for h in (338, 360, 440, 457, 553)], axis=0)
        wings = np.array([mid(p) - delta for p in outline(330)]) @ [1, 1j]
        if len(wings) != 3:
            raise ValueError("塔身需要三个独立支腿")
        yaw = np.angle(((wings / abs(wings)) ** 3).sum(), deg=True) / 3
    longitude, latitude = (old + delta / factor).round(8)
    return {
        "longitude": longitude,
        "latitude": latitude,
        "yaw": round(float(yaw % 360), 2),
        "delta": delta.round(5).tolist(),
    }


def project(size, p, x, y, z):
    d, eye, f, pan, tilt, roll, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = size
    return np.array([screen.real + w / 2, screen.imag + h / 2])


def fit(tower, photo, reg):
    prior = np.array(photo["initial"], dtype=float)
    d, _, f = prior[:3]
    obs = np.array(photo["marks"])
    if tower == "big-ben":
        # 正面表盘中心、底部檐线、两层尖顶起点，各取立面中点；斜视时再量邻面表盘。
        controls = [(0, -6.37, 55), (0, -6.54, 47.7), (0, -5.93, 64.47), (0, -2.93, 77.3)]
        if len(obs) == 5:
            controls.append((np.sign(prior[6]) * 6.37, 0, 55))
        sigma = [0.15 * d, 6, 0.18 * f, 9, 10, 3, 6]
        noise = max(1.6, 0.15 * f / d)
    else:
        # 下部白色圆罩、上部小观景舱及天线第一次明显收窄处的轴心。
        controls = [(0, 0, 334.3), (0, 0, 444.8), (0, 0, 490.2)]
        # 轴上点无法反求水平绕塔角，沿用先验视向。
        sigma = [0.12 * d, 16, 0.18 * f, 10, 11, 2.5, 1]
        if "location" in photo:
            # 拍摄坐标可用时，方向取相机相对塔心的平面向量。三重对称，折至 ±60°。
            lat, lon = photo["location"]
            east = (lon - reg["longitude"]) * 80690
            north = (lat - reg["latitude"]) * 111110
            prior[0] = np.hypot(east, north)
            prior[6] = (np.degrees(np.arctan2(north, east)) + 90 - reg["yaw"] + 60) % 120 - 60
            sigma[0] = max(12, d * 0.02)
        noise = max(1.4, 0.52 * f / d)
    xyz = np.array(controls).T

    def error(p):
        return project(photo["size"], p, *xyz).T - obs

    def residual(p):
        return np.r_[(error(p) / noise).ravel(), (p - prior) / sigma]

    res = least_squares(
        residual,
        prior,
        loss="soft_l1",
        bounds=([50, -50, 500, -50, -32, -25, -70], [16000, 350, 100000, 50, 80, 25, 70]),
    )
    if not res.success:
        raise RuntimeError(res.message)
    return res.x, round(float(np.sqrt(np.mean(error(res.x) ** 2))), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tower", choices=TOWERS)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = args.tower
    _, _, version, train, test = TOWERS[tower]
    folder = ROOT / "docs/plan" / (tower + "-evidence")
    photos = {
        int(k): v for k, v in json.loads((folder / "observations.json").read_text(encoding="utf8")).items()
    }
    reg = placement(tower, json.loads((folder / "map.json").read_text(encoding="utf8"))["polys"])
    fits = {k: fit(tower, photos[k], reg) for k in train + test}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=train,
        validation=test,
        poses={k: p.round(7).tolist() for k, p in poses.items()},
        controlRms={k: r for k, (_, r) in fits.items()},
    )
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            ["git", "show", f"{BASELINE}:public/landmarks/{tower}-v{version}.ttlm.gz"], cwd=ROOT
        )
    )
    current = (args.asset or ROOT / f"public/landmarks/{tower}-v{version + 1}.ttlm.gz").read_bytes()
    offset = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def measure(data, delta):
        def projection(i, p, x, y, z):
            return project(photos[i]["size"], p, x - delta.real, y - delta.imag, z)

        result = evaluate(data, poses, photos, test, projection, yaw=reg["yaw"])
        offsets = np.vstack([result["images"][i]["edgeOffsets"] for i in test])
        result["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
        result["tipPixels"] = stats([result["images"][i]["tipError"] for i in test])
        return result

    report[f"v{version}"] = measure(old, offset)
    report[f"v{version + 1}"] = measure(current, 0j)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
