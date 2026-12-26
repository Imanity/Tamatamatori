import test from "node:test";
import assert from "node:assert/strict";
import {
  auroraChances, auroraLines, auroraView, ovationApplies, ovationAt, ovationCells, parseOvation,
} from "../../src/domain/environment/aurora.ts";

// The oval, the magnetic coordinates and the Kp products are checked in the rendering library.
const within = (actual, expected, tolerance, label = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual} vs ${expected} (±${tolerance})`);

test("能否看到：结论以度计，与换用渲染库之前逐项相同", () => {
  const instant = "2026-11-11T00:00:00Z", see = (latitude, longitude, kp) => auroraView({ latitude, longitude }, instant, kp);
  const tromso = see(69.65, 18.96, 3);
  assert.deepEqual([tromso.kind, tromso.top, tromso.neededKp], ["overhead", 90, 0]);
  const tokyo = see(35.68, 139.77, 9);
  assert.deepEqual([tokyo.kind, tokyo.neededKp], ["none", null]);
  const london = [3, 5, 7].map((kp) => see(51.5, -0.13, kp));
  assert.deepEqual(london.map((view) => view.kind), ["none", "horizon", "low"]);
  assert.ok(london[0].neededKp > 3 && london[0].neededKp <= 5);
  within(london[1].top, 9.217, 0.01);
  within(london[1].bearing, 345.17, 0.01);
  within(london[1].magneticLatitude, 50.11, 0.01);
  within(london[1].boundary, 57.75, 0.01);
  // Northern observers look roughly north, southern ones roughly south.
  const south = see(-42.88, 147.33, 7);
  assert.ok(south.bearing > 120 && south.bearing < 240, `${south.bearing}`);
  assert.ok(south.magneticLatitude < -50, "霍巴特在南半球");
});

test("OVATION 临近预报：网格取值、适用时窗与地图上的分档", () => {
  const ovation = parseOvation({
    "Observation Time": "2026-11-11T07:03:00Z", "Forecast Time": "2026-11-11T07:53:00Z",
    coordinates: [[18, 69, 40], [19, 69, 35], [20, 69, 8], [359, 70, 65], [0, 70, 62]],
  });
  assert.equal(ovationAt(ovation, { latitude: 69.4, longitude: 18.3 }), 40);
  // −0.6° rounds to the 359° cell.
  assert.equal(ovationAt(ovation, { latitude: 70, longitude: -0.6 }), 65);
  assert.equal(ovationAt(ovation, { latitude: 70, longitude: 0.4 }), 62);
  assert.equal(ovationApplies(ovation, Date.parse("2026-11-11T08:30:00Z")), true);
  assert.equal(ovationApplies(ovation, Date.parse("2026-11-11T09:00:00Z")), false);
  const cells = ovationCells(ovation);
  // 18—19° merge into one 30—60 % run; 20° is below 10 %; 359° and 0° stay separate runs.
  assert.deepEqual(cells.map((cell) => [cell.band, cell.ring[0][0], cell.ring[1][0]]), [[2, 17.5, 19.5], [3, -0.5, 0.5], [3, -1.5, -0.5]]);
});

test("时间轴极光时段与地图线：只在够暗且可见时出现；两个半球的边界与可见线经度连续", () => {
  const kp = (value) => Array.from({ length: 16 }, (_, index) => ({ startMs: Date.UTC(2026, 10, 11, 12) + index * 3 * 3_600_000, endMs: Date.UTC(2026, 10, 11, 15) + index * 3 * 3_600_000, kp: value, kind: "predicted" }));
  const span = { start: "2026-11-11T11:00:00Z", end: "2026-11-12T11:00:00Z" };
  const edinburgh = auroraChances({ latitude: 55.95, longitude: -3.19 }, span, kp(6));
  assert.equal(edinburgh.length, 1);
  assert.ok(edinburgh[0].from >= Date.UTC(2026, 10, 11, 17) && edinburgh[0].to <= Date.UTC(2026, 10, 12, 7), JSON.stringify(edinburgh[0]));
  assert.deepEqual(auroraChances({ latitude: 35.68, longitude: 139.77 }, span, kp(9)), []);
  assert.deepEqual(auroraChances({ latitude: 55.95, longitude: -3.19 }, span, []), []);
  const lines = auroraLines("2026-11-11T22:00:00Z", 5);
  assert.deepEqual(lines.map((line) => line.kind), ["edge", "view", "edge", "view"]);
  for (const [index, line] of lines.entries()) {
    assert.ok(line.coordinates.every(([, latitude]) => index < 2 ? latitude > 40 : latitude < -30));
    for (let i = 1; i < line.coordinates.length; i++) assert.ok(Math.abs(line.coordinates[i][0] - line.coordinates[i - 1][0]) < 30);
  }
});
