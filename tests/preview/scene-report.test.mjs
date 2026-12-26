// What the page is told about the picture: loading, failure and "nothing here" must stay apart.
import test from "node:test";
import assert from "node:assert/strict";
import { flatSkyline } from "keshiki-engine/core/terrain/skyline";
import { parseGroundWeather } from "../../src/domain/environment/ground-weather.ts";
import { parseWeather } from "../../src/domain/environment/weather.ts";
import { groundResponse, weatherResponse } from "../fixtures/weather.mjs";
import { initialScene } from "keshiki-engine/state/scene";
import { airFrom, startingWeather } from "../../src/domain/environment/manual-weather.ts";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { buildingKey } from "../../src/domain/buildings/buildings.ts";
import { horizonKey } from "../../src/domain/core/visibility.ts";
import { outlookOf, placeOf } from "../../src/render/preview/plan-scene.ts";
import { isSameReport, reportOf } from "../../src/render/preview/scene-report.ts";
import { createSceneStore } from "../../src/render/preview/scene-store.ts";

const plan = initialPlan, outlook = outlookOf(plan), skyline = flatSkyline(outlook);
const blank = initialScene(placeOf(plan));
/** Everything loaded: 120 buildings, 30 of them at an estimated height. */
const items = { count: 120, guessed: 30, modelled: 4, farCount: 7, reachM: 2000, landmarks: [{ id: "tokyo-tower", elevationM: 18 }] };
const loaded = {
  ...blank, outlook,
  terrain: { ...blank.terrain, status: "ready", place: blank.place, outlook, skyline, elevationM: 981, ground: {} },
  buildings: { status: "ready", items }, water: { status: "ready", items: [] }, snow: { status: "ready", items: null }, season: { status: "ready", items: null }, forest: { status: "ready", items: null },
  sources: { stars: "ready", milkyWay: "ready", ground: "ready", groundDetail: "ready" },
};
const report = (change = {}) => reportOf({ ...loaded, ...change }, plan);
const terrain = (change) => ({ terrain: { ...loaded.terrain, ...change } });
const layers = (change) => ({ layers: { ...loaded.layers, ...change } });

test("全部载入后没有提示，给出机位海拔、天际线与建筑统计", () => {
  const { ground, horizon, buildings, notice, retained, milkyWay, deepSky } = report();
  assert.equal(ground, 981); assert.equal(notice, null); assert.equal(retained, false);
  assert.deepEqual([horizon.key, horizon.phase, horizon.skyline], [horizonKey(plan), "ready", skyline]);
  assert.equal(horizon.townscape, items);
  assert.deepEqual([buildings.key, buildings.phase, buildings.count, buildings.estimated, buildings.reach, buildings.distant, buildings.surveyed],
    [buildingKey(plan), "ready", 120, 30, 2000, 7, 4]);
  assert.deepEqual(buildings.landmarks, [{ id: "tokyo-tower", ground: 18 }]);
  assert.equal(milkyWay.phase, "ready"); assert.equal(deepSky.phase, "ready");
});

test("影像之后的新雪：开着天气、有近来的雨雪与今年的影像时才报告", () => {
  const start = Date.UTC(2026, 9, 4), hour = 3_600_000, toMs = start + 800 * hour, raw = groundResponse(start);
  raw.hourly.snowfall.fill(0.7, 805, 815); raw.hourly.temperature_2m.fill(-5); raw.hourly.freezing_level_height.fill(0);
  const forecast = (ground) => ({ status: "ready", items: { ...parseWeather(weatherResponse(start + 744 * hour), start).scene, ground } });
  const snow = (past) => ({ status: "ready", items: { toMs, currentShare: null, source: { past } } });
  const land = (highestM) => terrain({ ground: { levels: [{ groundElevationM: 981, highestM: 400 }, { groundElevationM: 981, highestM }] } });
  const change = { ...layers({ weather: true }), ...land(2795), timeMs: start + 820 * hour, forecast: forecast(parseGroundWeather(raw)), snow: snow(false) };
  const { freshSnow } = report(change);
  assert.equal(freshSnow.since, toMs); assert.ok(freshSnow.line >= 0 && freshSnow.line < 800, `${freshSnow.line}`);
  for (const without of [layers({ weather: false }), { forecast: forecast(null) }, { snow: snow(true) }, { snow: { status: "ready", items: null } }, { timeMs: toMs }, terrain({ ground: null })])
    assert.equal(report({ ...change, ...without }).freshSnow, null, Object.keys(without)[0]);
  // Snow set by hand falls on top of it, and is not told as if it were forecast.
  assert.deepEqual(report({ ...change, manualWeather: airFrom({ ...startingWeather(null), low: 1, snow: 8 }) }).freshSnow, freshSnow);
  assert.equal(isSameReport(report(change), report(change)), true);
  assert.equal(isSameReport(report(change), report({ ...change, snow: snow(true) })), false);
});

test("四周的积雪：有雪深可推算、开着图层且真的有雪时才报告", () => {
  const toMs = Date.UTC(2026, 0, 9), snowy = { currentShare: 0.42, pattern: { kind: "line" }, toMs, source: { past: null } };
  const snow = (change) => report({ ...layers({ snow: true }), snow: { status: "ready", items: { ...snowy, ...change } } }).snow;
  assert.deepEqual(snow(), { share: 0.42, seen: toMs, past: false });
  assert.deepEqual(snow({ pattern: { kind: "unseen" } }), { share: 0.42, seen: null, past: false });
  assert.equal(snow({ source: { past: { years: 3, lines: null } } }).past, true);
  assert.equal(snow({ currentShare: null }), null); assert.equal(snow({ currentShare: 0.004 }), null);
  assert.equal(report({ ...layers({ snow: false }), snow: { status: "ready", items: snowy } }).snow, null);
});

test("地表颜色：开着地面且找到影像时才报告，还没到的日期取往年同期", () => {
  const items = { maps: [], windows: [], daysMs: [Date.UTC(2026, 9, 8), Date.UTC(2026, 9, 15), Date.UTC(2026, 9, 20)] };
  const season = (change) => report({ season: { status: "ready", items }, timeMs: Date.UTC(2026, 9, 18), ...change }).season;
  assert.deepEqual(season(), { first: items.daysMs[0], last: items.daysMs[2], past: false });
  assert.equal(season({ timeMs: Date.now() + 200 * 86_400_000 }).past, true);
  assert.equal(season({ season: { status: "ready", items: null } }), null); assert.equal(season(layers({ ground: false })), null);
  assert.equal(report({ season: { status: "unavailable", items: null } }).notice.phase, "error");
  assert.equal(report({ downloads: { season: 0.5 } }).notice.phase, "loading");
});

test("地形：载入中没有海拔，换机位时说明仍是上一处的画面，失败按平地显示且遮挡未知", () => {
  const loading = report(terrain({ status: "loading", skyline: null, ground: null }));
  assert.equal(loading.ground, null); assert.equal(loading.horizon.phase, "waiting"); assert.equal(loading.retained, false);
  assert.deepEqual(loading.notice.phase, "loading");
  assert.equal(report(terrain({ status: "loading", place: { ...blank.place } })).retained, true);
  // A short move is drawn from the new place already, while its surroundings load.
  assert.equal(report(terrain({ status: "loading" })).retained, false);
  const failed = report(terrain({ status: "unavailable" }));
  assert.equal(failed.ground, null); assert.equal(failed.horizon.phase, "error"); assert.equal(failed.buildings.phase, "error");
  assert.match(failed.notice.message, /按平地显示/); assert.equal(failed.notice.phase, "error");
  // The eye height has changed and the skyline has not followed yet.
  assert.equal(report({ outlook: { ...outlook } }).horizon.phase, "waiting");
});

test("涌浪：开着天气且近海有预报时才报告，方向为来向；读不到时说明", () => {
  const start = Date.UTC(2026, 11, 27), hours = Array(24).fill({ heightM: 1.8, periodS: 10, toward: Math.PI / 4 });
  const sea = { ...layers({ weather: true }), timeMs: start + 3_600_000, swell: { status: "ready", items: { startMs: start, hours } } };
  assert.deepEqual(report(sea).swell, { height: 1.8, period: 10, from: 230 });
  assert.equal(report({ ...sea, ...layers({ weather: false }) }).swell, null);
  assert.equal(report({ ...sea, swell: { status: "ready", items: null } }).swell, null);
  const failed = { ...sea, swell: { status: "unavailable", items: null } };
  assert.equal(report(failed).notice.phase, "error"); assert.equal(report({ ...failed, ...layers({ weather: false }) }).notice, null);
});

test("树林：附近有林地时给出树高与来历；种树时等待，载不到时说明而遮挡仍按山与楼判断；关闭后不提", () => {
  const wood = (status, items = null, change = {}) => report({ forest: { status, items }, ...change });
  assert.deepEqual(wood("ready", { heightM: 18.4, measured: true }).forest, { phase: "ready", height: 18.4, measured: true });
  assert.deepEqual(wood("ready", { heightM: null, measured: true }).forest, { phase: "ready", height: null, measured: false });
  const planting = wood("loading", null, { downloads: { forest: 0.5 } });
  assert.deepEqual([planting.horizon.phase, planting.loading, planting.notice.phase], ["waiting", { forest: 0.48 }, "loading"]);
  assert.deepEqual(wood("loading").loading, { forest: null }, "still waiting for the buildings");
  const failed = wood("unavailable");
  assert.deepEqual([failed.forest.phase, failed.horizon.phase, failed.notice.phase], ["error", "ready", "error"]);
  const off = wood("loading", null, layers({ forest: false }));
  assert.deepEqual([off.forest.phase, off.horizon.phase, off.loading, off.notice], ["off", "ready", {}, null]);
});

test("载入进度：地形、影像、积雪、当季颜色、水面与道路合为一项，载完、关闭或载不到时不再等待；其余各记各的", () => {
  const share = (change) => report(change).loading;
  assert.deepEqual(share(), {});
  const blankLoading = reportOf({ ...blank, outlook, downloads: { terrain: 0.4, water: 0.8 } }, plan).loading;
  assert.deepEqual(blankLoading, { ground: 0.28, forest: null, stars: null, milkyWay: null });
  assert.deepEqual(share({ downloads: { imagery: 0.5 } }), { ground: 0.92 });
  assert.deepEqual(share({ sources: { ...loaded.sources, groundDetail: "loading" } }), { ground: 0.84 });
  assert.deepEqual(share({ snow: { status: "loading", items: null }, downloads: { snow: 0.2 } }), { ground: 0.88 });
  assert.deepEqual(share({ downloads: { roads: 0 } }), { ground: 0.84 });
  const coloring = { season: { status: "loading", items: null }, downloads: { season: 0.5 } };
  assert.deepEqual(share(coloring), { ground: 0.92 }); assert.deepEqual(share({ ...coloring, ...layers({ ground: false }) }), {});
  assert.deepEqual(share({ ...terrain({ status: "unavailable" }), snow: { status: "loading", items: null }, season: { status: "loading", items: null } }), {});
  assert.deepEqual(share({ sources: { ...loaded.sources, milkyWay: "loading" }, downloads: { milkyWay: 0.25 } }), { milkyWay: 0.25 });
  // Japanese cities have measured models to follow; Paris has none.
  assert.deepEqual(share({ downloads: { buildings: 0.6 } }), { buildings: 0.28 });
  assert.deepEqual(share({ downloads: { models: 0.5 } }), { buildings: 0.72 });
  const paris = placeOf({ latitude: 48.8584, longitude: 2.2945 });
  assert.deepEqual(share({ place: paris, ...terrain({ place: paris }), downloads: { buildings: 0.6 } }), { buildings: 0.6 });
  assert.deepEqual(share({ survey: { wanted: 40, pending: 10, stalled: false } }), { deepSky: 0.72 });
});

test("建筑：关闭、载入中、失败、此处没有各不相同；只有要看建筑时才影响遮挡", () => {
  const off = report({ ...layers({ buildings: false }), buildings: { status: "unavailable", items: null } });
  assert.equal(off.buildings.phase, "off"); assert.equal(off.horizon.phase, "ready"); assert.equal(off.horizon.townscape, null);
  const failed = report({ buildings: { status: "unavailable", items: null } });
  assert.equal(failed.buildings.phase, "error"); assert.equal(failed.horizon.phase, "error");
  const loading = report({ buildings: { status: "loading", items: null }, downloads: { buildings: 0.4 } });
  assert.equal(loading.buildings.phase, "loading"); assert.equal(loading.horizon.phase, "waiting");
  assert.deepEqual(loading.buildings.progress, { stage: "map", share: 0.4 });
  assert.deepEqual(report({ downloads: { models: 0.7, buildings: 0.9 } }).buildings.progress, { stage: "models", share: 0.7 });
  assert.equal(report({ buildings: { status: "ready", items: { ...items, count: 0, modelled: 0, farCount: 0, landmarks: [] } } }).buildings.phase, "empty");
});

test("影像与提示：图层关闭、载入与失败各有说法，缺水面或积雪时明说", () => {
  assert.equal(report(layers({ milkyWay: false })).milkyWay.phase, "off");
  assert.equal(report(layers({ survey: false })).deepSky.phase, "off");
  assert.equal(report({ sources: { ...loaded.sources, milkyWay: "unavailable" } }).milkyWay.phase, "error");
  assert.equal(report({ survey: { pending: 2, stalled: false } }).deepSky.phase, "loading");
  assert.equal(report({ survey: { pending: 2, stalled: true } }).deepSky.phase, "error");
  const notice = (change) => { const { phase, message } = report(change).notice; return [phase, message]; };
  assert.match(notice({ sources: { ...loaded.sources, stars: "unavailable" } })[1], /缺少恒星/);
  assert.match(notice({ water: { status: "unavailable", items: null } })[1], /缺少水面/);
  assert.match(notice({ snow: { status: "unavailable", items: null } })[1], /未计积雪/);
  assert.equal(notice({ downloads: { imagery: 0.5 } })[0], "loading");
  assert.equal(notice({ downloads: { snow: 0.5 } })[0], "loading");
  // A failure outranks what is still loading.
  assert.equal(notice({ water: { status: "unavailable", items: null }, downloads: { imagery: 0.5 } })[0], "error");
});

test("内容相同的报告视为同一份，天际线换了则不是", () => {
  assert.ok(isSameReport(report(), report({ timeMs: 1 })));
  assert.ok(!isSameReport(report(), report({ downloads: { imagery: 0.5 } })));
  assert.ok(!isSameReport(report(), report(terrain({ skyline: flatSkyline(outlook) }))));
});

test("场景状态：通知带前后两份，无改动不通知，退订后不再收到", () => {
  const store = createSceneStore(blank), seen = [];
  const stop = store.subscribe((state, previous) => seen.push([state.timeMs, previous.timeMs]));
  store.setState({ timeMs: 5 }); store.setState((state) => ({ timeMs: state.timeMs + 1 })); store.setState((state) => state);
  assert.deepEqual(seen, [[5, blank.timeMs], [6, 5]]);
  stop(); store.setState({ timeMs: 9 });
  assert.equal(seen.length, 2); assert.equal(store.getState().timeMs, 9);
});
