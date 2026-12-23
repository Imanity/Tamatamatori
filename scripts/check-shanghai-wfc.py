"""上海环球金融中心。用屋顶和幕墙横带解相机，用独立测线比较开口和外轮廓。"""

import argparse
import gzip
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import stats
from scipy.optimize import least_squares
from swfc_profile import BELTS, HALF, HEIGHT, depth

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/shanghai-wfc-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [72]
TEST = [104, 60, 39]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]

    def edges(poly):
        points = (np.array(poly["geometry"]["coordinates"][0]) - [121.503035774, 31.236572824]) * [
            95267,
            110871,
        ]
        path = points @ [1, 1j]
        return path[:-1].mean(), np.diff(path)

    axis, square = edges(next(p for p in features if p["hide"]))
    _, ridge = edges(next(p for p in features if p["base"] == 470))
    # 方形只能给出模 90° 的角度。塔冠最长的两条边确定对角线。
    long = ridge[abs(ridge) > 0.9 * max(abs(ridge))]
    direction = np.angle(np.mean((long / abs(long)) ** 2), deg=True) / 2
    side = np.angle(np.mean((square / abs(square)) ** 4), deg=True) / 4
    yaw = round(float(side + 45 + 90 * round((direction - side - 45) / 90)), 2)
    center = -axis * np.exp(-1j * np.radians(yaw))
    return {
        "yaw": yaw,
        "center": np.round([center.real, center.imag], 4).tolist(),
        "axis": np.round([axis.real, axis.imag], 4).tolist(),
        "roofDirection": round(float(direction), 3),
        "squareEdges": np.round(abs(square), 3).tolist(),
    }


def project(p, x, y, z):
    d, el, f, pan, tilt, roll, theta = p
    a, b, c, g = np.deg2rad([pan, tilt, roll, theta])
    u, v = x * np.cos(g) + y * np.sin(g), d + y * np.cos(g) - x * np.sin(g)
    r = u * np.cos(a) - v * np.sin(a)
    t = v * np.cos(a) + u * np.sin(a)
    up = (z - el) * np.cos(b) - t * np.sin(b)
    distance = t * np.cos(b) + (z - el) * np.sin(b)
    s = f / distance
    return np.array([s * (r * np.cos(c) - up * np.sin(c)), s * (-up * np.cos(c) - r * np.sin(c))]).T, distance


def fit(im):
    # 屋顶正面两角及立面横带延长线与弧面交点。初值只作宽松先验，未使用开口测线。
    prior = np.array(im["initial"])
    controls = [(-1, HEIGHT), (1, HEIGHT)] + [(s, BELTS[i]) for i, s, *_ in im["bands"]]
    z = np.array([h for _, h in controls])
    t = np.array([depth(h) for h in z])
    x = np.array([s for s, _ in controls]) * (HALF - t)
    markers = np.array(im["roof"] + [xy for _, _, *xy in im["bands"]])

    def err(p):
        diff = project(p, x, -t, z)[0] + np.array(im["size"]) / 2 - markers
        return np.r_[diff.ravel() / 6, (p - prior) / [prior[0] * 0.48, 7, prior[2] * 0.38, 8, 14, 4, 30]]

    fitted = least_squares(
        err,
        prior,
        bounds=(
            [50, max(0, prior[1] - 15), 300, -45, -60, -45, -85],
            [6000, prior[1] + 20, 50000, 45, 80, 45, 85],
        ),
    )
    return fitted.x, round(float(np.mean((fitted.fun[:-7] * 6) ** 2) ** 0.5), 2)


def visible_mesh(points, distance, tri):
    # 高处俯瞰的照片有部分塔基在相机之后。先按相机深度 1 m 裁剪跨面的三角形。
    counts = (distance[tri] >= 1).sum(axis=1)
    if np.all(counts == 3):
        return points, tri
    vertices = points.tolist()
    faces = tri[counts == 3].tolist()
    for face in tri[(counts > 0) & (counts < 3)]:
        polygon = []
        for a, b in zip(face, np.roll(face, -1)):
            da, db = distance[a], distance[b]
            if da >= 1:
                polygon.append(a)
            if (da >= 1) != (db >= 1):
                u = (1 - da) / (db - da)
                polygon.append(len(vertices))
                vertices.append((points[a] * da * (1 - u) + points[b] * db * u).tolist())
        for j in range(2, len(polygon)):
            faces.append([polygon[0], polygon[j - 1], polygon[j]])
    return np.array(vertices), np.array(faces)


def intervals(column, x, y, tri):
    # 同一竖线和三角形相交得到实心区间。合并投影重叠后再取间隙，避免把内壁当作天空。
    tx = x[tri]
    mask = (tx.min(axis=1) <= column) & (tx.max(axis=1) > column)
    a = tri[mask]
    b = np.roll(a, -1, axis=1)
    hit = (x[a] <= column) != (x[b] <= column)
    i, j = a[hit], b[hit]
    cross = y[i] + (y[j] - y[i]) * (column - x[i]) / (x[j] - x[i])
    segments = np.sort(cross.reshape(-1, 2), axis=1)
    segments = segments[np.argsort(segments[:, 0])]
    end = np.maximum.accumulate(segments[:, 1])[:-1]
    start = segments[1:, 0]
    return [(a, b) for a, b in zip(end, start) if b - a > 1]


def measure(data, poses, registration):
    raw = gzip.decompress(data)
    nv, ni = map(int, np.frombuffer(raw, dtype="<u4", count=2, offset=8))
    vertices = np.frombuffer(raw, dtype="<f4", count=nv * 6, offset=32).reshape(-1, 6).astype(float)
    tri = np.frombuffer(raw, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    east, north, z = vertices[:, :3].T
    local = (east + 1j * north) * np.exp(-1j * np.radians(registration["yaw"])) + complex(
        *registration["center"]
    )
    results = {}
    for k, p in poses.items():
        im = PHOTOS[k]
        points, distance = project(p, local.real, local.imag, z)
        clipped, faces = visible_mesh(points, distance, tri)
        x, y = (clipped + np.array(im["size"]) / 2).T
        a, b = faces.ravel(), np.roll(faces, -1, axis=1).ravel()
        offsets = []
        for row, left, right in im["edges"]:
            hit = (y[a] < row) != (y[b] < row)
            u, v = a[hit], b[hit]
            xx = x[u] + (x[v] - x[u]) * (row - y[u]) / (y[v] - y[u])
            offsets.append([xx.min() - left, xx.max() - right])
        # 每条竖测线取最长的内部透空间隙。未投中也计入并集和漏检数。
        intersection = union = missed = 0
        gaps = []
        for col, top, bottom in im["opening"]:
            spans = intervals(col, x, y, faces)
            gap = max(spans, key=lambda pair: pair[1] - pair[0], default=(top, top))
            common = max(0, min(bottom, gap[1]) - max(top, gap[0]))
            intersection += common
            if common == 0:
                missed += 1
            union += bottom - top + gap[1] - gap[0] - common
            gaps.append(np.round(gap, 2).tolist() if common else None)
        results[k] = {
            "edgePixels": stats(offsets),
            "edgeOffsets": np.round(offsets, 2).tolist(),
            "gaps": gaps,
            "openingIoU": round(float(intersection / union), 4),
            "missed": missed,
        }
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "triangles": ni // 3,
        "bytes": len(data),
        "images": results,
        "validationPixels": stats(np.concatenate([results[k]["edgeOffsets"] for k in TEST])),
        "meanOpeningIoU": round(float(np.mean([results[k]["openingIoU"] for k in TEST])), 4),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/shanghai-wfc-v2.ttlm.gz")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--placement", action="store_true")
    args = parser.parse_args()
    registration = placement()
    fits = {k: fit(im) for k, im in PHOTOS.items()}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **registration,
        training=TRAIN,
        validation=TEST,
        poses={k: p.round(7).tolist() for k, p in poses.items()},
        controlRms={k: r for k, (_, r) in fits.items()},
    )
    if not args.placement:
        old = (
            args.baseline.read_bytes()
            if args.baseline
            else subprocess.check_output(
                [
                    "git",
                    "show",
                    "d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc:public/landmarks/shanghai-wfc-v1.ttlm.gz",
                ],
                cwd=ROOT,
            )
        )
        report["v1"] = measure(old, poses, registration)
        report["v2"] = measure(args.asset.read_bytes(), poses, registration)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
