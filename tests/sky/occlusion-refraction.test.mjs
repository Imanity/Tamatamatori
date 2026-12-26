import test from "node:test";
import assert from "node:assert/strict";
import { flatSkyline } from "keshiki-engine/core/terrain/skyline";
import { airKey, apparentElevation, geometricElevation, refractDirection } from "../../src/domain/core/refraction.ts";
import { bodyPolygons } from "../../src/domain/core/celestial-projection.ts";
import { direction } from "../../src/domain/core/ephemeris.ts";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { emptyHorizon, horizonKey, occlusionOf, occlusionText } from "../../src/domain/core/visibility.ts";
import { bowHeight, groundDrop, sightRay } from "../../src/domain/core/sight.ts";
import { ellipsoidalRay } from "../../src/domain/core/geodesy.ts";

const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} vs ${b}`);
const disc = (elevation) => ({ id: "sun", elevation, azimuth: 0, angularRadius: 0.25, distanceKm: 1.5e8, direction: direction(0, elevation) });

test("标准折射抬高近地平线目标，天顶有限，无折射保留几何方向", () => {
  close(apparentElevation(0, { refraction: "standard" }), 0.483032, 1e-5);
  close(apparentElevation(10, { refraction: "standard" }), 10.090128, 1e-5);
  for (const elevation of [-90, -10, -1, 0, 10, 89, 90]) {
    close(apparentElevation(elevation, { refraction: "none" }), elevation);
    assert.ok(apparentElevation(elevation, { refraction: "standard" }) >= elevation);
    assert.ok(apparentElevation(elevation, { refraction: "standard" }) <= 90);
    assert.ok(refractDirection(direction(37, elevation), { refraction: "standard" }).every(Number.isFinite));
  }
  assert.throws(() => apparentElevation(NaN, { refraction: "standard" }));
});

test("逐轮廓折射压扁近地平线圆盘，并允许几何地平线下的上缘出现", () => {
  const geometric = { ...initialPlan, azimuth: 0, pitch: 0.5, refraction: "none", focalLength: 200 };
  const standard = { ...geometric, refraction: "standard" };
  const a = bodyPolygons(geometric, disc(0.3)), b = bodyPolygons(standard, disc(0.3));
  const extent = (points, axis) => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
  assert.ok(extent(b.outline, "y") < extent(a.outline, "y") * 0.95);
  close(extent(b.outline, "x"), extent(a.outline, "x"), 1e-4);
  assert.equal(bodyPolygons(geometric, disc(-0.5)).state, "地平线下");
  assert.equal(bodyPolygons(standard, disc(-0.5)).state, "画面内");
  assert.ok(b.visualElevation > 0.3);
});

test("地平处的折射随机位海拔减小，往返换算互逆", () => {
  // Sæmundsson 1986 gives 28.98′ at the horizon at sea level; thinner air bends less in proportion.
  const lift = (eyeElevation) => apparentElevation(0, { refraction: "standard", eyeElevation }) * 60;
  close(lift(0), 28.98, 0.01);
  close(lift(981), 26.35, 0.01);
  assert.equal(lift(null), lift(0));
  assert.ok(lift(3776) < lift(981));
  for (const eyeElevation of [0, 981, 3776])
    for (const elevation of [-0.4, 0, 1, 10, 45, 89]) {
      const air = { refraction: "standard", eyeElevation };
      close(geometricElevation(apparentElevation(elevation, air), air), elevation, 1e-9);
    }
  assert.notEqual(airKey({ refraction: "standard", eyeElevation: 0 }), airKey({ refraction: "standard", eyeElevation: 981 }));
});

test("地面附近的光线弯曲：20 km 外抬高约 0.69′，随距离增长，无折射时为直线", () => {
  const at = (longitude, ellipsoidalHeight) => ({ latitude: 0, longitude, ellipsoidalHeight });
  const pitch = ([east, north, up]) => Math.atan2(up, Math.hypot(east, north)) * 180 / Math.PI * 60;
  const eye = (refraction) => ({ ...at(0, 0), refraction });
  const kilometre = 1 / 111.31949;
  const lift = (km) => pitch(sightRay(eye("standard"), at(km * kilometre, 500))) - pitch(sightRay(eye("none"), at(km * kilometre, 500)));
  // Half the coefficient 0.13 times the angle at the Earth's centre: 0.13 / 2 × 20 km / 6371 km.
  close(lift(20), 0.13 / 2 * 20 / 6371 * 180 / Math.PI * 60, 0.005);
  close(lift(40), 2 * lift(20), 0.01);
  assert.deepEqual(sightRay(eye("none"), at(0.2, 500)), ellipsoidalRay(eye("none"), at(0.2, 500)));
  // The ground falls 1/(2R) per square metre, less what the air bends the sight line.
  close(groundDrop("none") * 2 * 6_371_000, 1, 1e-12);
  close(groundDrop("standard") / groundDrop("none"), 0.87, 1e-12);
  assert.equal(bowHeight("standard", 0, 1000), 0);
  assert.equal(bowHeight("standard", 1000, 1000), 0);
  assert.ok(bowHeight("standard", 10_000, 20_000) > 1 && bowHeight("none", 10_000, 20_000) === 0);
});

/** A horizon at the same altitude all round, seen from the plan's place. */
function ridge(plan, altitude, change = {}) {
  const skyline = flatSkyline({ eyeHeightM: 2, refraction: true });
  skyline.top.fill(altitude * Math.PI / 180);
  return { ...emptyHorizon, key: horizonKey(plan), phase: "ready", skyline, ...change };
}

test("遮挡由天际线判断：点只有清晰与遮挡，圆面还有部分，等待、失败与换过机位各有结果", () => {
  const plan = initialPlan, state = (altitude, elevation, radius, change) =>
    occlusionOf(ridge(plan, altitude, change), plan, direction(247, elevation), radius);
  assert.equal(state(5, 5.01), "clear"); assert.equal(state(5, 4.99), "blocked");
  assert.equal(state(5, 5.3, 0.25), "clear"); assert.equal(state(5, 4.7, 0.25), "blocked");
  for (const elevation of [4.8, 5, 5.2]) assert.equal(state(5, elevation, 0.25), "partial");
  assert.equal(state(5, 10, 0.25, { phase: "waiting" }), "waiting");
  assert.equal(state(5, 10, 0.25, { phase: "error" }), "error");
  assert.equal(state(5, 10, 0.25, { key: "elsewhere" }), "waiting");
  // Turning, zooming and time leave the horizon; the place, the eye height, refraction, buildings and trees change it.
  assert.equal(horizonKey({ ...plan, azimuth: 1, pitch: 30, focalLength: 200, instant: "2026-01-01T00:00:00Z" }), horizonKey(plan));
  for (const change of [{ longitude: 1 }, { latitude: 1 }, { cameraHeight: 9 }, { refraction: "none" }, { layers: { ...plan.layers, buildings: false } }, { layers: { ...plan.layers, forest: false } }])
    assert.notEqual(horizonKey({ ...plan, ...change }), horizonKey(plan));
  assert.equal(occlusionText("blocked", { ...plan, layers: { ...plan.layers, buildings: false, forest: false } }), "山体遮挡");
  assert.equal(occlusionText("blocked", { ...plan, layers: { ...plan.layers, buildings: false, forest: true } }), "场景遮挡");
  assert.equal(occlusionText("blocked", { ...plan, layers: { ...plan.layers, buildings: true } }), "场景遮挡");
});

test("建筑的轮廓高过山脊时由建筑遮挡，其他方位仍按山脊", () => {
  const plan = { ...initialPlan, layers: { ...initialPlan.layers, buildings: true } };
  // One tower 2° high towards the east, on the library's silhouette of 8192 columns or so.
  const columns = 4096, tops = new Float32Array(columns), owners = new Uint32Array(columns);
  const townscape = { silhouette: { tops, owners }, towers: [{ name: null, heightM: 100, guessed: false }] };
  tops.fill(-Math.PI / 2);
  const horizon = ridge(plan, 0, { townscape });
  assert.equal(occlusionOf(horizon, plan, direction(90, 1)), "clear");
  tops.fill(2 * Math.PI / 180);
  assert.equal(occlusionOf(horizon, plan, direction(90, 1)), "blocked");
  assert.equal(occlusionOf(horizon, plan, direction(90, 2.1)), "clear");
  assert.equal(occlusionOf({ ...horizon, townscape: null }, plan, direction(90, 1)), "clear");
});
