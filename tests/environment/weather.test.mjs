import test from "node:test";
import assert from "node:assert/strict";
import { weatherResponse } from "../fixtures/weather.mjs";
import { parseWeather, sampleWeather, weatherLocationKey, WEATHER_TTL } from "../../src/domain/environment/weather.ts";
import { loadWeather } from "../../src/io/weather.ts";
import { cloudTransmission } from "../../src/domain/environment/clouds.ts";
import { direction } from "../../src/domain/core/ephemeris.ts";

const start = Date.UTC(2026, 10, 4);
const at = (hours) => new Date(start + hours * 3600000).toISOString();
const sample = () => sampleWeather(parseWeather(weatherResponse(), start), at(0));

test("天气按 UTC 插值云量、能见度和跨北风向，降水采用前一小时累计区间", () => {
  const response = weatherResponse();
  response.hourly.cloud_cover_low[0] = 10; response.hourly.cloud_cover_low[1] = 90;
  response.hourly.wind_direction_10m[1] = 10;
  response.hourly.precipitation[0] = 0; response.hourly.precipitation[1] = 8;
  response.hourly.precipitation_probability[1] = 70;
  const data = parseWeather(response, start);
  assert.equal(sampleWeather(data, at(0)).precipitation, 0);
  const middle = sampleWeather(data, at(0.5));
  assert.equal(middle.low, 0.5); assert.equal(middle.windDirection, 0);
  assert.equal(middle.precipitation, 8); assert.equal(middle.probability, 0.7);
  assert.deepEqual(sampleWeather(data, "2026-11-04T09:30:00+09:00"), middle);
  assert.equal(sampleWeather(data, at(-0.001)), null);
  assert.ok(sampleWeather(data, at(167))); assert.equal(sampleWeather(data, at(167.01)), null);
});

test("天气缺测独立于真实零值，无效单位、乱序和异常数值拒绝应用", () => {
  const raw = weatherResponse(); raw.hourly.cloud_cover_low[0] = 0;
  assert.equal(sampleWeather(parseWeather(raw, start), at(0)).low, 0);
  raw.hourly.cloud_cover_low[1] = null;
  assert.equal(sampleWeather(parseWeather(raw, start), at(0.5)), null);
  for (const alter of [r => r.hourly_units.rain = "cm", r => r.hourly.time[1] = r.hourly.time[0],
    r => r.hourly.cloud_cover[0] = 101, r => r.hourly.visibility[0] = -1, r => r.utc_offset_seconds = 3600]) {
    const response = weatherResponse(); alter(response); assert.throws(() => parseWeather(response, start));
  }
  assert.throws(() => parseWeather(null, start));
  assert.throws(() => weatherLocationKey({ latitude: 91, longitude: 0 }));
});

test("天气七天请求、半小时缓存、四机位驻留和过期更新保持有界", async t => {
  const urls = [];
  t.mock.method(globalThis, "fetch", async url => { urls.push(String(url)); return Response.json(weatherResponse()); });
  const signal = new AbortController().signal, point = { latitude: 34, longitude: 130 };
  const first = await loadWeather(point, signal, start);
  assert.equal(await loadWeather(point, signal, start + WEATHER_TTL - 1), first);
  assert.equal(urls.length, 1);
  const url = new URL(urls[0]);
  assert.equal(url.host, "api.open-meteo.com"); assert.equal(url.searchParams.get("forecast_days"), "7");
  assert.equal(url.searchParams.get("timeformat"), "unixtime"); assert.equal(url.searchParams.get("wind_speed_unit"), "ms");
  const next = await loadWeather(point, signal, start + WEATHER_TTL);
  assert.notEqual(next, first); assert.equal(urls.length, 2);
  for (let index = 0; index < 4; index++) await loadWeather({ latitude: 33, longitude: index }, signal, start + WEATHER_TTL);
  await loadWeather(point, signal, start + WEATHER_TTL + 1); assert.equal(urls.length, 7);
});

test("天气取消后不写入缓存，失败和限流可以重试", async t => {
  const point = { latitude: 32, longitude: 120 }, controller = new AbortController();
  let finish, count = 0;
  t.mock.method(globalThis, "fetch", async () => { count++; return await new Promise(resolve => { finish = resolve; }); });
  const request = loadWeather(point, controller.signal, start);
  controller.abort(); finish(Response.json(weatherResponse()));
  await assert.rejects(request, { name: "AbortError" });
  t.mock.method(globalThis, "fetch", async () => { count++; return new Response("", { status: 429 }); });
  await assert.rejects(loadWeather(point, new AbortController().signal, start), /Open-Meteo 限流：同一 IP 用量已满/);
  t.mock.method(globalThis, "fetch", async () => { count++; return Response.json(weatherResponse()); });
  await loadWeather(point, new AbortController().signal, start); assert.equal(count, 3);
});

test("云层平均透过率：晴空全透，云量越多越少，斜看更少，薄的高云比低云透光", () => {
  const under = (cover, elevation = 60) => cloudTransmission({ ...sample(), low: 0, mid: 0, high: 0, ...cover }, direction(30, elevation));
  assert.equal(cloudTransmission(undefined, direction(0, 45)), 1);
  assert.equal(under({}), 1);
  for (const layer of ["low", "mid", "high"]) {
    let before = 1;
    for (const share of [0.1, 0.3, 0.6, 0.9, 1]) {
      const through = under({ [layer]: share });
      assert.ok(through < before && through >= 0, `${layer} ${share}: ${through}`);
      before = through;
    }
    assert.ok(under({ [layer]: 0.5 }, 10) < under({ [layer]: 0.5 }, 80), layer);
  }
  assert.ok(under({ high: 1 }) > under({ low: 1 }));
  assert.ok(under({ low: 0.5, mid: 0.5 }) < under({ low: 0.5 }));
});

test("预报模型隔离缓存，缺失能见度单独表达且仍应用有效云雨", async t => {
  const urls = [], point = { latitude: 31, longitude: 121 }, signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", async url => { urls.push(new URL(url)); return Response.json(weatherResponse()); });
  const auto = await loadWeather(point, signal, start);
  const gfs = await loadWeather(point, signal, start, "gfs_seamless");
  assert.notEqual(auto, gfs);
  assert.equal(await loadWeather(point, signal, start, "gfs_seamless"), gfs);
  assert.deepEqual(urls.map(url => url.searchParams.get("models")), ["best_match", "gfs_seamless"]);
  await assert.rejects(loadWeather(point, signal, start, "unknown"), /未知/);
  const response = weatherResponse();
  response.hourly.visibility.fill(null); response.hourly_units.visibility = "undefined";
  const result = sampleWeather(parseWeather(response, start), at(0.5));
  assert.equal(result.visibility, null); assert.equal(result.low, 0.4);
});

test("自动匹配的数据源按拍摄时刻前后连续一致的云量识别，平局按区域优先、ECMWF 先于北欧回落模型", async () => {
  const { bestMatchSource, parseBestMatchSeries } = await import("../../src/domain/environment/weather-source.ts");
  const hours = 168, base = Date.UTC(2026, 10, 10) / 1000;
  const time = Array.from({ length: hours }, (_, hour) => base + hour * 3600);
  const wave = (seed) => time.map((_, hour) => Math.round(50 + 45 * Math.sin(hour * 0.37 + seed)));
  const jma = wave(1), ecmwf = wave(2), gfs = wave(3);
  // Like Tokyo: JMA for the first 76 hours, then ECMWF; MET Norway falls back to ECMWF here.
  const best = time.map((_, hour) => (hour < 76 ? jma : ecmwf)[hour]);
  const series = parseBestMatchSeries({ hourly: {
    time, cloud_cover_best_match: best, cloud_cover_jma_seamless: jma, cloud_cover_ecmwf_ifs: ecmwf,
    cloud_cover_metno_seamless: [...ecmwf], cloud_cover_gfs_seamless: gfs, cloud_cover_unknown_model: gfs,
  } });
  assert.deepEqual(Object.keys(series.candidates).sort(), ["ecmwf_ifs", "gfs_seamless", "jma_seamless", "metno_seamless"]);
  const at = (hour) => new Date((base + hour * 3600) * 1000).toISOString();
  assert.deepEqual(bestMatchSource(series, at(10)), { id: "jma_seamless", label: "日本气象厅 JMA" });
  assert.deepEqual(bestMatchSource(series, at(100)), { id: "ecmwf_ifs", label: "欧洲中期天气预报中心 ECMWF" });
  // Between hours the nearest hour decides; outside the series nothing is claimed.
  assert.equal(bestMatchSource(series, new Date((base + 10.4 * 3600) * 1000).toISOString()).id, "jma_seamless");
  assert.equal(bestMatchSource(series, at(-2)), null);
  assert.equal(bestMatchSource(series, at(200)), null);
  // A two-hour coincidence is not a source.
  const lone = time.map((_, hour) => (hour === 40 || hour === 41 ? gfs[hour] : (gfs[hour] + 30) % 101));
  assert.equal(bestMatchSource(parseBestMatchSeries({ hourly: { time, cloud_cover_best_match: lone, cloud_cover_gfs_seamless: gfs } }), at(40)), null);
  assert.throws(() => parseBestMatchSeries({ hourly: { time, cloud_cover_best_match: best.slice(1) } }));
  assert.throws(() => parseBestMatchSeries(null));
});
