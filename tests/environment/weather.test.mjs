import test from "node:test";
import assert from "node:assert/strict";
import { onForecast, weatherResponse } from "../fixtures/weather.mjs";
import { parseWeather, sampleWeather, weatherLocationKey, WEATHER_TTL } from "../../src/domain/environment/weather.ts";
import { loadWeather } from "../../src/io/weather.ts";
import { cloudTransmission, isFalling, lowCloudNotes } from "../../src/domain/environment/clouds.ts";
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
  t.mock.method(globalThis, "fetch", onForecast(async url => { urls.push(String(url)); return Response.json(weatherResponse()); }));
  const signal = new AbortController().signal, point = { latitude: 34, longitude: 130 };
  const first = await loadWeather(point, signal, start);
  assert.equal(await loadWeather(point, signal, start + WEATHER_TTL - 1), first);
  assert.equal(urls.length, 1);
  const url = new URL(urls[0]);
  assert.equal(url.host, "api.open-meteo.com"); assert.equal(url.searchParams.get("forecast_days"), "7");
  assert.equal(url.searchParams.get("timeformat"), "unixtime"); assert.equal(url.searchParams.get("wind_speed_unit"), "ms");
  // The model's own ground, and what the picture needs from above it.
  assert.equal(url.searchParams.get("elevation"), "nan");
  for (const variable of ["wind_speed_300hPa", "cloud_cover_850hPa", "geopotential_height_850hPa", "relative_humidity_2m"])
    assert.ok(url.searchParams.get("hourly").split(",").includes(variable), variable);
  const next = await loadWeather(point, signal, start + WEATHER_TTL);
  assert.notEqual(next, first); assert.equal(urls.length, 2);
  for (let index = 0; index < 4; index++) await loadWeather({ latitude: 33, longitude: index }, signal, start + WEATHER_TTL);
  await loadWeather(point, signal, start + WEATHER_TTL + 1); assert.equal(urls.length, 7);
});

test("天气取消后不写入缓存，失败和限流可以重试", async t => {
  const point = { latitude: 32, longitude: 120 }, controller = new AbortController();
  let finish, count = 0;
  t.mock.method(globalThis, "fetch", onForecast(async () => { count++; return await new Promise(resolve => { finish = resolve; }); }));
  const request = loadWeather(point, controller.signal, start);
  controller.abort(); finish(Response.json(weatherResponse()));
  await assert.rejects(request, { name: "AbortError" });
  t.mock.method(globalThis, "fetch", onForecast(async () => { count++; return new Response("", { status: 429 }); }));
  await assert.rejects(loadWeather(point, new AbortController().signal, start), /Open-Meteo 限流：同一 IP 用量已满/);
  t.mock.method(globalThis, "fetch", onForecast(async () => { count++; return Response.json(weatherResponse()); }));
  await loadWeather(point, new AbortController().signal, start); assert.equal(count, 3);
});

test("云层平均透过率：晴空全透，云量越多越少，斜看更少，薄的高云比低云透光", () => {
  const under = ({ low = 0, mid = 0, high = 0, rainMmH = 0, lowCloud = null }, elevation = 60, eye = 0) =>
    cloudTransmission({ ...sample(), air: { ...sample().air, cover: [low, mid, high], rainMmH, lowCloud } }, direction(30, elevation), eye);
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
  assert.ok(under({ mid: 1, rainMmH: 2 }) < under({ mid: 1 }), "rain clouds are thicker");
  const lowCloud = { baseM: 1000, topM: 1800, extinction: 0.03, fog: 0 };
  assert.equal(under({ low: 1, lowCloud }, 60, 2500), 1, "above the low clouds they no longer cover the sky");
  assert.ok(under({ low: 1, lowCloud }, 60, 500) < 0.1);
});

test("预报模型隔离缓存，缺失能见度单独表达且仍应用有效云雨", async t => {
  const urls = [], point = { latitude: 31, longitude: 121 }, signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", onForecast(async url => { urls.push(new URL(url)); return Response.json(weatherResponse()); }));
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

test("画面的预报：与读数同一份云量和雨雪，云随各层的风漂移，模型没有高空风时随地面风", () => {
  const raw = weatherResponse(); raw.hourly.snowfall.fill(0.7);
  const { scene, hours } = parseWeather(raw, start);
  assert.equal(scene.startMs, hours[0].time); assert.equal(scene.loadedAtMs, start); assert.equal(scene.hours.length, hours.length);
  scene.hours.forEach((hour, index) => {
    assert.deepEqual(hour.cover, ["low", "mid", "high"].map((layer) => hours[index][layer]));
    assert.equal(hour.rainMmH, hours[index].rain + hours[index].showers); assert.equal(hour.snowCmH, 0.7);
  });
  // A west wind blows towards the east; 8 m/s for an hour is 28.8 km.
  const east = (forecast, hour) => forecast.hours[hour].drift.map(([x]) => Math.round(x * 10) / 10);
  assert.deepEqual(east(scene, 1), [28.8, 72, 126]);
  // ECMWF IFS 9 km: nothing but nulls above the ground, in no unit.
  for (const variable of Object.keys(raw.hourly).filter((name) => name.endsWith("hPa"))) {
    raw.hourly[variable].fill(null); raw.hourly_units[variable] = "undefined";
  }
  raw.hourly.wind_speed_10m.fill(10); raw.hourly.wind_direction_10m.fill(270);
  const bare = parseWeather(raw, start).scene;
  assert.deepEqual(east(bare, 2), [72, 72, 72]); assert.equal(bare.hours[0].lowCloud, null);
});

test("画面的预报：缺云量的时刻不应用天气，高空数据残缺或异常时拒绝", () => {
  const raw = weatherResponse(); raw.hourly.cloud_cover_mid[1] = null;
  assert.equal(parseWeather(raw, start).scene, null);
  assert.equal(sampleWeather(parseWeather(raw, start), at(0)), null);
  for (const alter of [r => delete r.hourly.cloud_cover_850hPa, r => r.hourly.geopotential_height_850hPa.pop(),
    r => r.hourly.wind_speed_300hPa[3] = "8", r => r.hourly_units.geopotential_height_850hPa = "ft"]) {
    const response = weatherResponse(); alter(response); assert.throws(() => parseWeather(response, start), /字段或单位不完整/);
  }
});

test("低云说明：给出推算的云底云顶与机位是否在云中或云上，推不出时说明；山顶在低云之上时不受其降水", () => {
  const weather = sample(), height = "云底约 1230 m，云顶约 1710 m（推算，可差数百米）";
  assert.deepEqual(lowCloudNotes(weather, 900), { standing: null, height });
  assert.deepEqual(lowCloudNotes(weather, 1500), { standing: "机位在云雾之中，四周看不远", height });
  assert.deepEqual(lowCloudNotes(weather, 2400), { standing: "机位在低云之上，脚下是云海；降水与能见度是山下的", height });
  assert.deepEqual(lowCloudNotes(weather), { standing: null, height }, "the terrain is not there yet");
  const air = (change) => ({ ...weather, air: { ...weather.air, ...change } });
  assert.deepEqual(lowCloudNotes(air({ lowCloud: null }), 900), { standing: null, height: "推不出低云有多高，画面按典型高度画" });
  assert.deepEqual(lowCloudNotes(air({ lowCloud: null, cover: [0, 0.5, 0] }), 900), { standing: null, height: null });
  assert.deepEqual(lowCloudNotes(air({ lowCloud: { baseM: -500, topM: 640, extinction: 0.01, fog: 1 } }), 700).height, "云雾接到地面，顶部约 640 m（推算，可差数百米）");
  assert.equal(isFalling(weather, 900), true);
  assert.equal(isFalling(air({ cover: [0.4, 0, 0] }), 2400), false);
  assert.equal(isFalling(air({ rainMmH: 0, snowCmH: 0 }), 900), false);
});

test("雾写进一句话的结论；干燥无尘却只有 0.2 km 的能见度不采用", async () => {
  const { murkNote, visibilityNote } = await import("../../src/domain/environment/clouds.ts");
  const at = (visibility, humidity, rain = 0) => {
    const response = weatherResponse();
    response.hourly.visibility.fill(visibility); response.hourly.relative_humidity_2m.fill(humidity);
    response.hourly.rain.fill(rain); response.hourly.showers.fill(0);
    return sampleWeather(parseWeather(response, start), new Date(start + 1_800_000).toISOString());
  };
  // The forecast ground stands at 800 m; the fog reaches up from there.
  const fog = at(210, 96);
  assert.equal(murkNote(fog, 805), "雾，能见度 0.2 km");
  assert.equal(murkNote(fog, 3000), null);
  assert.equal(visibilityNote(fog), "0.2 km");
  const contradictory = at(210, 60);
  assert.equal(contradictory.air.visibilityM, null);
  assert.equal(murkNote(contradictory, 805), null);
  assert.match(visibilityNote(contradictory), /^0\.2 km（.*未采用）$/);
  assert.equal(murkNote(at(600, 80, 4), 805), "能见度 0.6 km");
  assert.equal(murkNote(at(10000, 96), 805), null);
});
