// Walking: keys to a direction, a direction to metres over the ground, and one hand-over at rest.
import test from "node:test";
import assert from "node:assert/strict";
import { distanceBetween } from "keshiki-engine/core/terrain/geodesy";
import { initialScene } from "keshiki-engine/state/scene";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { nextMotion, strideOf } from "../../src/domain/core/walk.ts";
import { placeOf } from "../../src/render/preview/plan-scene.ts";
import { createSceneStore } from "../../src/render/preview/scene-store.ts";
import { Stroll } from "../../src/render/preview/stroll.ts";

const west = 270 * Math.PI / 180;
const near = (actual, expected, within) => assert.ok(Math.abs(actual - expected) < within, `${actual} ≉ ${expected}`);

test("方向键的组合与抵消", () => {
  assert.deepEqual(strideOf(["KeyW", "KeyD"], false), { ahead: 1, right: 1, brisk: false });
  assert.deepEqual(strideOf(["KeyA"], true), { ahead: 0, right: -1, brisk: true });
  assert.equal(strideOf(["KeyW", "KeyS"], false), null);
  assert.equal(strideOf([], false), null);
});

test("按画面的方位走，斜着走不更快，松开后很快停下", () => {
  const still = { east: 0, north: 0 }, settled = (stride, azimuth) => nextMotion(still, stride, azimuth, 1e4);
  const ahead = settled({ ahead: 1, right: 0, brisk: false }, west);
  near(ahead.east, -6, 1e-6); near(ahead.north, 0, 1e-6);
  const right = settled({ ahead: 0, right: 1, brisk: true }, west);
  near(right.east, 0, 1e-6); near(right.north, 30, 1e-6);
  const across = settled({ ahead: 1, right: 1, brisk: false }, 1);
  near(Math.hypot(across.east, across.north), 6, 1e-6);
  assert.ok(nextMotion(ahead, null, west, 100));
  assert.equal(nextMotion(ahead, null, west, 1000), null);
});

test("行走时只移动场景，停下后才给出一次位置", (t) => {
  let frame = null, now = 0;
  t.mock.method(performance, "now", () => now);
  globalThis.requestAnimationFrame = (run) => { frame = run; return 1; };
  globalThis.cancelAnimationFrame = () => { frame = null; };
  t.after(() => { delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame; });
  const run = (duration) => { for (const end = now + duration; frame && now < end;) { now += 16; const step = frame; frame = null; step(now); } };

  const start = placeOf(initialPlan), scene = createSceneStore(initialScene(start)), rests = [];
  const stroll = new Stroll(scene, () => west, (position) => rests.push(position));
  stroll.head({ ahead: 1, right: 0, brisk: false });
  run(2000);
  const { place, home, strolling } = scene.getState();
  near(distanceBetween(start, place), 12, 1);
  assert.ok(place.longitude < start.longitude);
  assert.equal(strolling, true);
  assert.equal(home, start);
  assert.deepEqual(rests, []);

  stroll.head(null);
  run(2000);
  assert.equal(rests.length, 1);
  assert.equal(frame, null);
  near(rests[0].latitude, initialPlan.latitude, 1e-5);
  assert.ok(rests[0].longitude < initialPlan.longitude);
});
