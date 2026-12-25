import test from "node:test";
import assert from "node:assert/strict";
import { haloNote, rainbowNote } from "../../src/domain/environment/sky-arcs.ts";
import { THUNDER_CAUTION, thunderSpan } from "../../src/domain/environment/thunder.ts";
import { parseWeather } from "../../src/domain/environment/weather.ts";
import { weatherResponse } from "../fixtures/weather.mjs";

const start = Date.UTC(2026, 10, 4), hour = 3_600_000;
const at = (hours) => new Date(start + hours * hour).toISOString();

test("雷暴：进行中或 12 小时内才提示，按显示时区写，另一天的写日期，并说明会漏报", () => {
  const raw = weatherResponse(start);
  // The code tells of the hour before: 05:00–08:00 UTC.
  raw.hourly.weather_code[6] = 95; raw.hourly.weather_code[8] = 99;
  const { scene } = parseWeather(raw, start);
  assert.equal(thunderSpan(scene, at(0), "UTC"), "预报 05:00—08:00 可能有雷暴");
  assert.equal(thunderSpan(scene, at(6.5), "Asia/Tokyo"), "预报 14:00—17:00 可能有雷暴");
  assert.equal(thunderSpan(scene, at(8), "UTC"), null, "over");
  assert.equal(thunderSpan(scene, at(-7.5), "UTC"), null, "more than twelve hours ahead");
  assert.equal(thunderSpan(scene, at(-1), "UTC"), "预报 11-04 05:00—11-04 08:00 可能有雷暴");
  assert.equal(thunderSpan(parseWeather(weatherResponse(start), start).scene, at(0), "UTC"), null);
  assert.match(THUNDER_CAUTION, /没有这条提示时也可能有雷暴/);
});

test("彩虹与晕：太阳升起且低于 42° 才有虹，日出后说日晕、夜里说月晕，都写明无法预报", () => {
  for (const sun of [0.5, 20, 42]) assert.match(rainbowNote({ sun, moon: 0 }), /标出的是彩虹若出现会在哪里，是否出现无法预报/, `${sun}`);
  for (const sun of [-3, 43, 80]) assert.match(rainbowNote({ sun, moon: 0 }), /^此刻没有彩虹可标/, `${sun}`);
  assert.match(haloNote({ sun: 5, moon: 40 }), /日晕若出现会在哪里，是否出现无法预报/);
  assert.match(haloNote({ sun: -5, moon: 40 }), /月晕若出现会在哪里，是否出现无法预报/);
  assert.match(haloNote({ sun: -5, moon: -1 }), /^此刻日月都在地平线以下/);
});
