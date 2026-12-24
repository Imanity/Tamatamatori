import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ellipsoidalRay, geodeticEcef } from "../../src/domain/core/geodesy.ts";

const geodeticFixtures = JSON.parse(readFileSync(new URL("../fixtures/geodetic-reference.json", import.meta.url), "utf8"));
const close = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);

test("WGS84 ECEF 与局部 ENU 对照独立 PROJ 固定样本", () => {
  for (const fixture of geodeticFixtures.cases) {
    const ecef = geodeticEcef(fixture.target), enu = ellipsoidalRay(fixture.eye, fixture.target);
    for (let axis = 0; axis < 3; axis++) {
      close(ecef[axis], fixture.ecef[axis], 1e-6, `${fixture.name} ECEF ${axis} / m`);
      close(enu[axis], fixture.enu[axis], 1e-6, `${fixture.name} ENU ${axis} / m`);
    }
  }
  const example = geodeticFixtures.cases.find(f => f.name === "proj-documentation");
  for (const [axis, expected] of [-189013.869, -128642.040, -4220.171].entries())
    close(ellipsoidalRay(example.eye, example.target)[axis], expected, 0.001, "PROJ published example / m");
});

test("椭球轴、极点、垂直方向和无效坐标的边界", () => {
  const point = { latitude: 0, longitude: 0, ellipsoidalHeight: 0 };
  assert.deepEqual(geodeticEcef(point), [6378137, 0, 0]);
  close(geodeticEcef({ ...point, latitude: 90 })[2], 6356752.314245179, 1e-8, "WGS84 polar radius");
  for (const latitude of [-90, -43, 0, 35, 85, 90]) {
    const eye = { ...point, latitude, longitude: -179.9 };
    const ray = ellipsoidalRay(eye, { ...eye, ellipsoidalHeight: 10 });
    close(ray[0], 0, 1e-8, "vertical east");
    close(ray[1], 0, 1e-8, "vertical north");
    close(ray[2], 10, 1e-8, "vertical up");
    close(Math.hypot(...ellipsoidalRay(eye, eye)), 0, 0, "coincident points");
  }
  for (const invalid of [{ latitude: 91 }, { longitude: 181 }, { ellipsoidalHeight: NaN }, { latitude: Infinity }])
    assert.throws(() => ellipsoidalRay(point, { ...point, ...invalid }), RangeError);
});
