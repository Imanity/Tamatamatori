// Weather set by hand: where it starts, how its values hang together, and what the page is told.
import test from "node:test";
import assert from "node:assert/strict";
import { weatherResponse } from "../fixtures/weather.mjs";
import { murkNote, visibilityNote } from "../../src/domain/environment/clouds.ts";
import {
  airFrom, isInMist, isRainFromNowhere, manualSample, manualSteps, manualWeatherKeys, manualWeatherLimits, startingWeather, withCloudBase, withCloudTop,
} from "../../src/domain/environment/manual-weather.ts";
import { parseWeather, sampleWeather } from "../../src/domain/environment/weather.ts";

const start = Date.UTC(2026, 10, 4), instant = new Date(start).toISOString();
const forecasted = (change = () => {}) => { const raw = weatherResponse(); change(raw.hourly); return sampleWeather(parseWeather(raw, start), instant); };
const clear = startingWeather(null);

test("勾选时从此刻的预报开始，各项取整并落在滑杆范围内", () => {
  const weather = startingWeather(forecasted(), 900);
  assert.deepEqual([weather.low, weather.mid, weather.high], [0.4, 0.25, 0.2]);
  assert.deepEqual([weather.visibility, weather.windSpeed, weather.windDirection], [10_000, 3, 350]);
  assert.equal(weather.rain, forecasted().air.rainMmH);
  assert.ok(weather.cloudBase < 1500 && weather.cloudTop > 1400, "around the 850 hPa level, where the forecast has its cloud");
  assert.equal(weather.cloudBase % 50, 0);
  const wild = startingWeather(forecasted((hourly) => { hourly.rain.fill(90); hourly.precipitation.fill(90); hourly.wind_speed_10m.fill(44); hourly.wind_direction_10m.fill(359); }));
  assert.deepEqual([wild.rain, wild.windSpeed, wild.windDirection], [50, 30, 0]);
  for (const one of [weather, wild, clear, startingWeather(null, 8800)]) for (const key of manualWeatherKeys) {
    const [low, high] = manualWeatherLimits[key];
    assert.ok(one[key] >= low && one[key] <= high, `${key} ${one[key]}`);
  }
});

test("没有预报时从晴空开始，能见度按标准大气，越高看得越远", () => {
  assert.deepEqual([clear.low, clear.mid, clear.high, clear.rain, clear.snow, clear.windSpeed], [0, 0, 0, 0, 0, 0]);
  assert.ok(clear.visibility > 30_000 && clear.visibility < 50_000);
  assert.ok(startingWeather(null, 3776).visibility > 150_000);
  // A forecast that names 24 km means "no limit" as well.
  assert.equal(startingWeather(forecasted((hourly) => hourly.visibility.fill(24_140))).visibility, clear.visibility);
  // Clouds added at a high camera are over it, not under its feet.
  assert.ok(startingWeather(null, 3000).cloudBase > 3500);
});

test("云底与云顶互相推着走，云总有厚度", () => {
  assert.deepEqual([withCloudBase(clear, 3000).cloudBase, withCloudBase(clear, 3000).cloudTop], [3000, 3100]);
  assert.deepEqual([withCloudTop(clear, 800).cloudBase, withCloudTop(clear, 800).cloudTop], [700, 800]);
  assert.ok(withCloudBase(clear, 8000).cloudTop <= 8000); assert.ok(withCloudTop(clear, 0).cloudBase >= 0);
});

test("能见度低于 5 km 时起雾，读数与画面说同一件事", () => {
  const foggy = manualSample({ ...clear, visibility: 200 }, instant), hazy = manualSample({ ...clear, visibility: 7000 }, instant);
  assert.equal(isInMist({ ...clear, visibility: 200 }), true); assert.equal(isInMist({ ...clear, visibility: 5000 }), false);
  assert.match(murkNote(foggy, 100), /^雾，能见度 0\.2 km$/); assert.equal(foggy.cloud, 1);
  assert.equal(murkNote(hazy, 100), null); assert.equal(hazy.cloud, 0);
  assert.match(visibilityNote(hazy), /7/);
  assert.equal(airFrom({ ...clear, low: 0.8 }).lowCloud.topM, clear.cloudTop);
});

test("滑杆各档由小到大，首尾与取值范围一致", () => {
  for (const [key, steps] of Object.entries(manualSteps)) {
    assert.deepEqual([steps[0], steps.at(-1)], [...manualWeatherLimits[key]], key);
    assert.ok(steps.every((step, index) => !index || step > steps[index - 1]), key);
  }
});

test("没有低云与中云却有雨雪时提醒，有云或没有雨雪则不提", () => {
  assert.equal(isRainFromNowhere({ ...clear, rain: 2 }), true); assert.equal(isRainFromNowhere({ ...clear, snow: 1, high: 1 }), true);
  assert.equal(isRainFromNowhere({ ...clear, rain: 2, mid: 0.6 }), false); assert.equal(isRainFromNowhere(clear), false);
});
