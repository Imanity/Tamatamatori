import test from "node:test";
import assert from "node:assert/strict";
import { freshSnowDepths } from "keshiki-engine/core/weather/ground-history";
import { freshSnowIn, freshSnowNote, parseGroundWeather, seasonNote, snowNote, wetGroundNote } from "../../src/domain/environment/ground-weather.ts";
import { WEATHER_TTL } from "../../src/domain/environment/weather.ts";
import { loadGroundWeather } from "../../src/io/weather.ts";
import { groundResponse } from "../fixtures/weather.mjs";

const start = Date.UTC(2026, 9, 4), hour = 3_600_000;
const at = (hours) => new Date(start + hours * hour).toISOString();
const signal = () => new AbortController().signal;

test("地面干湿：雨中全湿，雨停后随蒸发变干；变暗看不出时不写", () => {
  const raw = groundResponse(start);
  raw.hourly.rain.fill(2, 100, 104); raw.hourly.et0_fao_evapotranspiration.fill(0.1);
  const ground = parseGroundWeather(raw);
  assert.equal(wetGroundNote(ground, at(90)), null, "dry before the rain");
  const share = (hours) => Number(/约 (\d+)% 潮湿/.exec(wetGroundNote(ground, at(hours)))?.[1]);
  assert.ok(share(103) > 90); assert.ok(share(112) < share(103)); assert.ok(share(112) > 0);
  assert.equal(wetGroundNote(ground, at(150)), null, "3 mm of evaporation later");
  assert.match(wetGroundNote(ground, at(103)), /是示意$/);
});

test("影像之后的新雪：给出盖住一半以上地面的海拔，影像之前下的不算，太薄与处处有雪分别说明", () => {
  const raw = groundResponse(start);
  for (const from of [50, 100]) raw.hourly.snowfall.fill(0.7, from, from + 5);
  raw.hourly.temperature_2m.fill(-5); raw.hourly.freezing_level_height.fill(1000);
  const ground = parseGroundWeather(raw), since = start + 80 * hour;
  const depths = freshSnowDepths(ground, since, start + 110 * hour), snow = freshSnowIn(depths, since, 3000);
  // Snow turns to rain 200–400 m below the freezing level.
  assert.ok(snow.line >= 600 && snow.line <= 800 && snow.line % 50 === 0, `${snow.line}`);
  assert.equal(freshSnowDepths(ground, since, start + 90 * hour), null, "that of hour 50 is on the image");
  assert.equal(freshSnowIn(depths, since, 400), null, "no ground as high as the snow");
  assert.deepEqual(freshSnowIn(depths.map((depth) => depth / 10), since, 3000), { since, line: null });
  assert.equal(freshSnowNote({ since: Date.UTC(2026, 11, 21, 16), line: 1950 }, "Asia/Tokyo"),
    "卫星影像（12-22）之后的新雪按预报补画：约 1950 m 以上盖住一半以上的地面；是推算的示意");
  assert.match(freshSnowNote({ since, line: 0 }, "UTC"), /各处都盖住一半以上的地面/);
  assert.match(freshSnowNote({ since, line: null }, "UTC"), /只有薄薄一层/);
});

test("模型没有零度层（ECMWF IFS 9 km）时照样推算；单位、长度或时间异常时拒绝", () => {
  const bare = groundResponse(start);
  bare.hourly.freezing_level_height.fill(null); bare.hourly_units.freezing_level_height = "undefined";
  assert.equal(parseGroundWeather(bare).hours[0].freezingM, null);
  for (const alter of [r => r.hourly_units.temperature_2m = "°F", r => r.hourly.rain.pop(), r => delete r.hourly.snowfall,
    r => r.hourly.showers[3] = "1", r => r.hourly.time[5] += 60, r => delete r.hourly]) {
    const raw = groundResponse(start); alter(raw); assert.throws(() => parseGroundWeather(raw));
  }
  assert.throws(() => parseGroundWeather(null));
});

test("地面的天气另行请求前 31 天至后 7 天，半小时内复用；失败不重试、不缓存，取消后不写入", async (t) => {
  const urls = [], point = { latitude: 34, longitude: 131 };
  t.mock.method(globalThis, "fetch", async (url) => { urls.push(new URL(url)); return Response.json(groundResponse(start)); });
  const first = await loadGroundWeather(point, signal(), start, "icon_seamless");
  assert.equal(await loadGroundWeather(point, signal(), start + WEATHER_TTL - 1, "icon_seamless"), first);
  assert.equal(urls.length, 1);
  const { searchParams } = urls[0];
  assert.deepEqual(["past_days", "forecast_days", "elevation", "models"].map((name) => searchParams.get(name)), ["31", "7", "nan", "icon_seamless"]);
  assert.ok(searchParams.get("hourly").split(",").includes("et0_fao_evapotranspiration"));
  assert.notEqual(await loadGroundWeather(point, signal(), start + WEATHER_TTL, "icon_seamless"), first); assert.equal(urls.length, 2);

  let calls = 0; const elsewhere = { latitude: 34, longitude: 132 };
  t.mock.method(globalThis, "fetch", async () => { calls++; return new Response("", { status: 503 }); });
  await assert.rejects(loadGroundWeather(elsewhere, signal(), start), /503/); assert.equal(calls, 1);
  let finish; const controller = new AbortController();
  t.mock.method(globalThis, "fetch", async () => { calls++; return new Promise((resolve) => { finish = resolve; }); });
  const cancelled = loadGroundWeather(elsewhere, controller.signal, start);
  controller.abort(); finish(Response.json(groundResponse(start)));
  await assert.rejects(cancelled, { name: "AbortError" });
  t.mock.method(globalThis, "fetch", async () => { calls++; return Response.json(groundResponse(start)); });
  await loadGroundWeather(elsewhere, signal(), start); assert.equal(calls, 3);
});

test("四周的积雪写明来自哪一天、哪一年，以及哪些是推算的", () => {
  const seen = Date.UTC(2026, 0, 9), note = (change) => snowNote({ share: 0.423, seen, past: false, ...change }, "Asia/Tokyo");
  assert.equal(note(), "四周约 42% 的地面有雪：卫星影像（01-09）之后的变化由雪深推算，是示意");
  assert.equal(note({ past: true }), "四周约 42% 的地面有雪：取自 2026 年同期，不是预报，其中一部分由雪深推算，是示意");
  assert.equal(note({ seen: null }), "四周约 42% 的地面有雪：近来的卫星影像都看不清地面，全由雪深推算，是示意");
});

test("地表颜色写明来自哪几天；借用往年的注明不是预报", () => {
  const first = Date.UTC(2026, 9, 8), last = Date.UTC(2026, 9, 20), note = (change) => seasonNote({ first, last, past: false, ...change }, "Asia/Tokyo");
  assert.equal(note(), "地表颜色按 10-08—10-20 的卫星影像修正");
  assert.equal(note({ first: last }), "地表颜色按 10-20 的卫星影像修正");
  assert.equal(note({ past: true }), "地表颜色取自 2026 年同期的卫星影像，不是预报");
});
