// The application's own sky data as the rendering library draws it: the picture
// must show what the readouts say, so both are compared here.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { celestialToHorizontal } from "keshiki-engine/core/astro/ephemeris";
import { rotate } from "keshiki-engine/core/math/mat3";
import { trailOf } from "keshiki-engine/core/meteors/trail";
import { validateCometCatalog } from "../../src/domain/comets/comet-catalog.ts";
import { cometScene } from "../../src/domain/comets/comets.ts";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { activeShowers, meteorSample } from "../../src/domain/sky/meteor-showers.ts";
import { stationPosition } from "../../src/domain/stations/stations.ts";
import { sceneComet, sceneMeteors, sceneStations } from "../../src/render/preview/sky-objects.ts";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const degrees = Math.PI / 180;
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((sum, value, axis) => sum + value * b[axis], 0) / Math.hypot(...a) / Math.hypot(...b)))) / degrees;
const siteOf = ({ latitude, longitude }) => ({ latitude: latitude * degrees, longitude: longitude * degrees, elevationM: 0 });
const seen = (object, plan) => {
  const timeMs = Date.parse(plan.instant), site = siteOf(plan), sighting = object.sight(timeMs, site);
  return sighting && { ...sighting, horizontal: rotate(celestialToHorizontal(timeMs, site), sighting.direction) };
};

test("彗星：画在读数所说的方向，亮度与读数相同，远离近日点与近地时仍然一致", () => {
  const catalog = validateCometCatalog(read("../../public/comets/catalog.json"));
  let checked = 0;
  for (const instant of ["2020-07-14T18:00:00Z", "2024-10-14T10:30:00Z", "2025-01-13T09:00:00Z", "2026-11-04T13:00:00Z"]) {
    const plan = { ...initialPlan, instant };
    for (const view of cometScene(plan, catalog).views) {
      const { horizontal, magnitude } = seen(sceneComet(view, "彗星"), plan);
      assert.ok(angle(horizontal, view.point.direction) < 0.02, `${view.comet.name} ${angle(horizontal, view.point.direction)}°`);
      assert.ok(Math.abs(magnitude - view.magnitude) < 0.01, `${view.comet.name} ${magnitude} vs ${view.magnitude}`);
      checked++;
    }
  }
  assert.ok(checked >= 4, `${checked}`);
});

test("空间站：画在读数所说的方向；离历元超过 72 小时两边都不再给出位置", () => {
  const { rows, elements } = read("../fixtures/stations-reference.json");
  const stations = sceneStations(elements);
  assert.equal(stations.length, 2);
  for (const row of rows) {
    const element = elements.find((entry) => entry.NORAD_CAT_ID === row.noradId);
    const station = stations.find((entry) => Number(entry.orbit.satnum) === row.noradId);
    // The library looks from the ground's level surface; the reference sites are within a few hundred metres of it.
    const plan = { ...initialPlan, ...row.observer, instant: row.instant };
    const read = stationPosition(plan, element, 0), drawn = seen(station, plan);
    assert.ok(angle(drawn.horizontal, read.direction) < 0.05, `${row.noradId}: ${angle(drawn.horizontal, read.direction)}°`);
  }
  for (const station of stations) {
    const at = (hours) => seen(station, { ...initialPlan, instant: new Date(station.epochMs + hours * 3_600_000).toISOString() });
    assert.ok(at(71.9) && at(-71.9)); assert.equal(at(72.1), null); assert.equal(at(-72.1), null);
  }
});

test("示意流星：数量、星等与时刻照搬，画出的轨迹沿估计的线段并背离辐射点", () => {
  const plan = { ...initialPlan, instant: "2026-12-14T14:00:00Z", focalLength: 14, pitch: 45, meteorWindow: 60, layers: { ...initialPlan.layers, meteors: true, meteorDensity: true } };
  const { streaks } = meteorSample(plan), showers = activeShowers(plan);
  assert.ok(streaks.length > 0, "the Geminid night has streaks");
  const meteors = sceneMeteors(streaks, showers);
  assert.equal(meteors.length, streaks.length);
  assert.ok(meteors.every((meteor, index) => !index || meteor.timeMs >= meteors[index - 1].timeMs), "in order of time");
  for (const streak of streaks) {
    const meteor = meteors.find(({ timeMs, magnitude }) => timeMs === streak.time && magnitude === streak.magnitude);
    const { point } = showers.find(({ shower }) => shower.code === streak.code);
    const { direction, radiant } = meteor.overhead;
    // Brightest on the streak's great circle, further from the radiant than where it began.
    const normal = [streak.start[1] * streak.end[2] - streak.start[2] * streak.end[1], streak.start[2] * streak.end[0] - streak.start[0] * streak.end[2], streak.start[0] * streak.end[1] - streak.start[1] * streak.end[0]];
    assert.ok(Math.abs(angle(direction, normal) - 90) < 0.01);
    assert.ok(Math.abs(angle(radiant, normal) - 90) < 0.01);
    assert.ok(angle(radiant, point.direction) < 3, `the radiant moves ${angle(radiant, point.direction)}° at most`);
    // The streak may start after its brightest point, when the frame cut the beginning off.
    const whole = angle(streak.start, streak.end) / (streak.along[1] - streak.along[0]);
    const gone = angle(direction, radiant) - angle(streak.start, radiant);
    assert.ok(Math.abs(gone - (0.7 - streak.along[0]) * whole) < 0.01, `${gone}`);
    assert.ok(trailOf(meteor).length > 1);
  }
  assert.deepEqual(sceneMeteors(streaks, []), []);
});
