// Shared setup for the workspace interaction tests (tests/ui/*.test.mjs):
// the map SDK and preview doubles, jsdom globals, a Vite SSR server that
// loads the real App, and helpers to drive it.
import { before, after } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync } from "node:fs";
import { createElement, act } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { groundResponse, weatherResponse } from "../fixtures/weather.mjs";
import { parseGroundWeather } from "../../src/domain/environment/ground-weather.ts";
import { parseWeather } from "../../src/domain/environment/weather.ts";
import { projectDirection } from "../../src/domain/core/celestial-projection.ts";
import { emptyReport } from "../../src/domain/core/preview-report.ts";
import { horizonKey } from "../../src/domain/core/visibility.ts";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { withAllLabels } from "../../src/domain/core/labels.ts";
import { shotFromPlan } from "../../src/domain/shots/shot.ts";

// Exercise real React handlers and state with an SDK test double; no WebGL is
// simulated, and these checks do not claim browser rendering verification.
export class Events {
  handlers = new Map();
  on(name, callback) {
    const callbacks = this.handlers.get(name) ?? [];
    callbacks.push(callback);
    this.handlers.set(name, callbacks);
    return this;
  }
  emit(name, event) {
    for (const callback of this.handlers.get(name) ?? []) callback(event);
  }
}

export class TestMap extends Events {
  static instances = [];
  sources = new Map();
  transitions = [];
  constructor(options) {
    super();
    this.options = options;
    options.container.classList.add("maplibregl-map");
    this.center = { lng: options.center[0], lat: options.center[1] };
    this.zoom = options.zoom;
    this.bearing = options.bearing;
    if (typeof options.style === "object")
      for (const [id, source] of Object.entries(options.style.sources))
        this.addSource(id, source);
    TestMap.instances.push(this);
    queueMicrotask(() => {
      this.emit("style.load");
      this.emit("idle");
    });
  }
  addControl() {
    return this;
  }
  getContainer() {
    return this.options.container;
  }
  addSource(id, source) {
    this.sources.set(id, {
      data: source.data,
      updates: 0,
      setData(data) {
        this.data = structuredClone(data);
        this.updates++;
      },
    });
  }
  getSource(id) {
    return this.sources.get(id);
  }
  addLayer() {}
  setPaintProperty() {}
  setLayoutProperty() {}
  getStyle() {
    return { layers: [] };
  }
  setStyle(style, options) {
    this.options.style = style;
    this.styleOptions = options;
  }
  getCenter() {
    return this.center;
  }
  getZoom() {
    return this.zoom;
  }
  getBearing() {
    return this.bearing;
  }
  getBounds() {
    return { contains: () => true };
  }
  jumpTo(options) {
    if (options.center) this.center = { lng: options.center[0], lat: options.center[1] };
    if (options.zoom !== undefined) this.zoom = options.zoom;
  }
  easeTo(options) {
    this.transitions.push(options);
    if (options.center)
      this.center = { lng: options.center[0], lat: options.center[1] };
    if (options.zoom !== undefined) this.zoom = options.zoom;
    this.emit("move");
    this.emit("moveend");
  }
  fitBounds(bounds, options) {
    this.transitions.push({ bounds, ...options });
    const [[west, south], [east, north]] = bounds;
    this.center = { lng: (west + east) / 2, lat: (south + north) / 2 };
    this.emit("move");
    this.emit("moveend");
  }
  resize() {}
  remove() {
    this.removed = true;
    this.handlers.clear();
  }
}

/**
 * Stands in for the rendering library. It keeps what the page asks it to draw
 * and reports a finished picture; `set` replaces parts of that report. What is
 * really drawn is checked in a browser.
 */
export class TestPreview {
  static instances = [];
  inputs = [];
  buildingLoads = 0;
  #place = "";
  #ground = null;
  #phase = "waiting";
  #override = {};
  constructor(container, input, events) {
    if (stubs.previewFailure) throw stubs.previewFailure;
    this.container = container;
    this.events = events;
    TestPreview.instances.push(this);
    this.update(input);
  }
  get input() { return this.inputs.at(-1); }
  get plan() { return this.input.plan; }
  update(input) {
    const known = this.inputs.at(-1);
    this.inputs.push(input);
    if (!!input.plan.layers.buildings !== !!known?.plan.layers.buildings && input.plan.layers.buildings) this.buildingLoads++;
    const place = `${input.plan.longitude}/${input.plan.latitude}`;
    if (place !== this.#place) { this.#place = place; void this.#load(); }
    else this.report();
  }
  async #load() {
    this.request?.abort();
    const request = this.request = new AbortController();
    const { longitude, latitude } = this.plan;
    this.retained = this.#ground !== null;
    this.#phase = "waiting";
    // The page takes a report as soon as the preview exists, not during its own update.
    queueMicrotask(() => this.report());
    groundRequests.push({ point: { longitude, latitude }, signal: request.signal });
    try {
      const { height } = await stubs.groundResponse({ longitude, latitude }, request.signal);
      if (request.signal.aborted) return;
      this.#ground = height; this.#phase = "ready"; this.retained = false;
    } catch {
      if (request.signal.aborted) return;
      this.#ground = null; this.#phase = "error"; this.retained = false;
    }
    this.report();
  }
  /** Replaces parts of the report until called with other values for them. */
  set(override) { this.#override = { ...this.#override, ...override }; this.report(); }
  report() {
    if (this.disposed) return;
    const { plan } = this, { layers } = plan, phase = this.#phase;
    const on = (enabled) => ({ phase: enabled ? "ready" : "off" });
    const { horizon, buildings, milkyWay, deepSky, ...rest } = this.#override;
    this.events.onReport({
      ...emptyReport,
      ground: phase === "ready" ? this.#ground : null,
      horizon: { key: horizonKey(plan), phase, skyline: null, townscape: null, ...horizon },
      buildings: { ...emptyReport.buildings, key: `${plan.longitude}/${plan.latitude}`,
        phase: !layers.buildings ? "off" : phase === "waiting" ? "loading" : phase, ...(layers.buildings && phase === "ready" ? { count: 200, estimated: 50, reach: 3000 } : {}), ...(layers.buildings ? buildings : {}) },
      milkyWay: { ...on(layers.milkyWay), ...(layers.milkyWay ? milkyWay : {}) }, deepSky: { ...on(layers.deepSky), ...(layers.deepSky ? deepSky : {}) },
      notice: phase === "error" ? { phase: "error", message: "地形数据加载失败，画面按平地显示，请重试。" } : phase === "waiting" ? { phase: "loading", message: "正在加载地形…" } : null,
      loading: phase === "waiting" ? emptyReport.loading : {}, retained: this.retained, ...rest,
    });
  }
  reloadBuildings() { this.buildingLoads++; this.report(); }
  strides = [];
  walk(stride) { this.strides.push(stride); }
  dispose() { this.disposed = true; this.request?.abort(); }
}
/** A horizon of one height all around, in degrees. */
export const ridge = (altitude) => ({ azimuthCount: 4, top: new Float32Array(4).fill(altitude * Math.PI / 180), foot: new Float32Array(4).fill(-0.1) });

export class TestMarker extends Events {
  static instances = [];
  constructor(options) {
    super();
    this.options = options;
    this.positionWrites = 0;
    TestMarker.instances.push(this);
  }
  setLngLat([lng, lat]) {
    this.point = { lng, lat };
    this.positionWrites++;
    return this;
  }
  getLngLat() {
    return this.point;
  }
  getElement() {
    return this.options.element;
  }
  setRotation(angle) {
    this.rotation = angle;
    return this;
  }
  addTo(map) {
    map.options.container.append(this.options.element);
    return this;
  }
  remove() {
    this.options.element.remove();
    this.handlers.clear();
  }
}

export let server, App, createRoot, dom;
export let sequence = 0;
// Loaders a test may replace (stubs.weatherLoader = …).
export const stubs = { groundResponse: undefined, pollutionResponse: undefined, weatherLoader: undefined, groundWeather: undefined, previewFailure: undefined };
export const weatherRequests = [];
export const pollutionRequests = [];
export const resizeObservers = [];
export const groundRequests = [];
export const frames = new Map();
export const nativeCapture = new WeakMap();
export const originalGlobals = new Map();

export function installGlobal(name, value) {
  originalGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

before(async () => {
  installGlobal("__testWeatherLoader", (point, signal, now, model, onRetry) => { weatherRequests.push({ point, signal, model }); return stubs.weatherLoader(point, signal, now, model, onRetry); });
  installGlobal("__testGroundWeather", (...args) => stubs.groundWeather(...args));
  installGlobal("__testPreview", TestPreview);
  dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
  });
  for (const name of [
    "window",
    "document",
    "navigator",
    "HTMLElement",
    "Element",
    "Node",
    "Event",
    "MouseEvent",
    "PointerEvent",
  ])
    installGlobal(name, name === "window" ? dom.window : dom.window[name]);
  installGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // JSDOM has no modal top layer. Verify the native method entry points here;
  // real focus containment, Escape and responsive layout are browser-checked.
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  dom.window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new dom.window.Event("close"));
  };
  installGlobal("__testPollutionLoader", (point, signal) => {
    pollutionRequests.push({ point, signal });
    return stubs.pollutionResponse(point, signal);
  });
  installGlobal("requestAnimationFrame", (callback) => {
    frames.set(++sequence, callback);
    return sequence;
  });
  installGlobal("cancelAnimationFrame", (id) => frames.delete(id));
  installGlobal(
    "ResizeObserver",
    class {
      constructor(callback) {
        this.callback = callback;
        resizeObservers.push(this);
      }
      observe(target) {
        this.target = target;
      }
      disconnect() {}
    },
  );
  dom.window.HTMLElement.prototype.setPointerCapture = function (id) {
    nativeCapture.set(this, id);
  };
  dom.window.HTMLElement.prototype.hasPointerCapture = function (id) {
    return nativeCapture.get(this) === id;
  };
  dom.window.HTMLElement.prototype.releasePointerCapture = function () {
    nativeCapture.delete(this);
  };
  installGlobal("__testMapSDK", {
    Map: TestMap,
    Marker: TestMarker,
    NavigationControl: class {},
    ScaleControl: class {},
  });
  ({ createRoot } = await import("react-dom/client"));
  server = await createServer({
    mode: process.env.TMT_UI_MODE || "development",
    cacheDir: "node_modules/.vite-tests",
    optimizeDeps: { noDiscovery: true, include: [] },
    // Nothing is edited while the tests run, and a build beside them rewrites dist-local: the watcher then never settles.
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: "custom",
    plugins: [
      {
        name: "test-map-sdk",
        enforce: "pre",
        async load(id) {
          if (/\/src\/data\/locales\/(en|ja)\.ts$/.test(id.replaceAll("\\", "/")))
            await stubs.beforeDictionaryLoad?.();
          if (id.replaceAll("\\", "/").endsWith("/src/render/preview/preview.ts")) {
            await stubs.beforePreviewLoad?.();
            return "export const Preview = globalThis.__testPreview;";
          }
          if (id.replaceAll("\\", "/").endsWith("/src/io/light-pollution.ts"))
            return "export { lightPollutionAtlas, lightPollutionCells } from '/src/domain/environment/light-pollution.ts';\n" +
              "export const sampleLightPollution = (...args) => globalThis.__testPollutionLoader(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/weather.ts"))
            return "export const loadWeather = (...args) => globalThis.__testWeatherLoader(...args);\n" +
              "export const loadGroundWeather = (...args) => globalThis.__testGroundWeather(...args);\n" +
              "export const loadWeatherSource = (...args) => (globalThis.__testWeatherSourceLoader ?? (() => Promise.reject(new Error('no source'))))(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/tides.ts"))
            return "export const loadTides = (...args) => (globalThis.__testTideLoader ?? (() => Promise.reject(new Error('no tides'))))(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/aurora.ts"))
            return "export const loadKp = (...args) => (globalThis.__testKpLoader ?? (() => Promise.reject(new Error('no kp'))))(...args);\n" +
              "export const loadOvation = (...args) => (globalThis.__testOvationLoader ?? (() => Promise.reject(new Error('no ovation'))))(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/geocode.ts"))
            return "export const searchPlaces = (...args) => globalThis.__testPlaceSearch(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/elevation.ts"))
            // Line sampling for 推算 · 找机位: flat ground at 0 m unless a test installs another.
            return "export const elevationTiles = (...args) => (globalThis.__testElevationTiles ?? (async (points, url, signal, progress) => { progress?.(1, 1); return Object.assign(() => 0, { raised: 0 }); }))(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/feasibility.ts"))
            return "export const loadFeatures = (...args) => (globalThis.__testFeatures ?? (async () => ({ features: { water: [], buildings: [] }, tiles: 0, fetched: 0 })))(...args);";
          if (id.replaceAll("\\", "/").endsWith("/src/io/woodland.ts"))
            // No woodland anywhere unless a test installs another.
            return "export const loadWoodland = (...args) => (globalThis.__testWoodland ?? (async () => () => false))(...args);";
          // The page clock: the default plan's instant unless a test sets another.
          if (id.replaceAll("\\", "/").endsWith("/src/ui/common/clock.ts"))
            return "export const currentMinute = () => globalThis.__testNow ?? '2026-11-04T08:00:00Z';";
          if (id.replaceAll("\\", "/").endsWith("/src/ui/map/sdk.ts"))
            return "export const {Map, Marker, NavigationControl, ScaleControl} = globalThis.__testMapSDK;";
        },
      },
    ],
  });
  ({ default: App } = await server.ssrLoadModule("/src/App.tsx"));
});

after(async () => {
  await server?.close();
  dom?.window.close();
  for (const [name, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

export async function settle(action = () => {}) {
  await act(async () => {
    action();
  });
  for (let index = 0; frames.size && index < 8; index++) {
    const batch = [...frames.values()];
    frames.clear();
    await act(async () => {
      for (const callback of batch) callback(index * 16);
    });
  }
  assert.equal(frames.size, 0, "animation work should settle");
}

export async function waitForMap() {
  for (let index = 0; index < 200; index++) {
    const map = TestMap.instances
      .filter(
        (instance) =>
          !instance.removed && instance.getSource("tamatamatori-view"),
      )
      .at(-1);
    if (map) {
      await settle();
      return map;
    }
    await act(async () => {
      await delay(5);
    });
  }
  throw new Error("Map test double did not initialize");
}

/** Only the Sun and the Moon, with every name on: a test opens the layers it is about, and nothing else is read. */
export const quietPlan = {
  ...initialPlan,
  ...withAllLabels(initialPlan, true),
  layers: { ...Object.fromEntries(Object.keys(initialPlan.layers).map((key) => [key, false])), sun: true, moon: true },
  lightPollution: false,
  weather: false,
};
/** What the page restores on opening. */
export const storeSession = (plan) => dom.window.localStorage.setItem(
  "tamatamatori.session.v1", JSON.stringify({ version: 1, activeId: null, shot: shotFromPlan(plan) }));

/** The page as someone finds it who left it with `plan`; `null` opens it for the first time. */
export async function workspace(
  t,
  elevation = async () => ({ height: 1000, zoom: 12 }),
  { keepStorage = false, plan = quietPlan } = {},
) {
  stubs.groundResponse = elevation;
  pollutionRequests.length = 0;
  weatherRequests.length = 0;
  stubs.weatherLoader = async () => parseWeather(weatherResponse(), Date.now());
  stubs.groundWeather = async () => parseGroundWeather(groundResponse());
  stubs.pollutionResponse = async () => ({ artificialMcd: 6.5 });
  groundRequests.length = 0;
  resizeObservers.length = 0;
  TestMap.instances.length = 0;
  TestPreview.instances.length = 0;
  stubs.previewFailure = undefined;
  TestMarker.instances.length = 0;
  // Saved shots and the restored session must not leak between tests;
  // `keepStorage` simulates a page reload within one test.
  if (!keepStorage) {
    dom.window.localStorage.clear();
    if (plan) storeSession(plan);
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  t.after(async () => {
    await act(async () => root.unmount());
    host.remove();
    frames.clear();
  });
  await act(async () => root.render(createElement(App)));
  const unmount = async () => {
    await act(async () => root.unmount());
    host.remove();
  };
  return { host, map: await waitForMap(), unmount };
}

export function input(label) {
  return inputIn(document, label);
}
/** A labelled input inside one part of the page (the same label may appear elsewhere). */
export function inputIn(root, label) {
  const field = [...root.querySelectorAll("label")].find(
    (element) =>
      element.querySelector(".field-label")?.textContent.trim() === label,
  );
  assert.ok(field, `missing input ${label}`);
  return field.querySelector("input");
}
export async function chooseTimeZone(zone, query = zone) {
  await settle(() => document.querySelector(".timezone-trigger").click());
  await settle(() => setControl(document.querySelector('[aria-label="搜索时区"]'), query));
  await settle(() => document.querySelector(`.timezone-list [data-zone="${zone}"]`).click());
}
export function shootingDateTime() {
  return `${document.querySelector('input[type="date"]').value}T${document.querySelector('input[type="time"]').value.slice(0, 5)}`;
}
export async function setShootingDateTime(local) {
  await settle(() => setControl(document.querySelector('input[type="date"]'), local.slice(0, 10)));
  await settle(() => setControl(document.querySelector('input[type="time"]'), local.slice(11)));
}
export function value(label) {
  return Number(input(label).value);
}
export function button(label) {
  const match = [...document.querySelectorAll("button")].find(
    (element) => element.textContent.trim() === label,
  );
  assert.ok(match, `missing button ${label}`);
  return match;
}
export function clickMap(map, lng, lat) {
  map.emit("click", {
    lngLat: { lng, lat },
    originalEvent: { target: map.options.container },
  });
}
export function setControl(element, value) {
  const prototype =
    element.tagName === "SELECT"
      ? dom.window.HTMLSelectElement.prototype
      : element.tagName === "TEXTAREA"
        ? dom.window.HTMLTextAreaElement.prototype
        : dom.window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(
    element,
    String(value),
  );
  element.dispatchEvent(
    new dom.window.Event(element.tagName === "SELECT" ? "change" : "input", {
      bubbles: true,
    }),
  );
}
export function camera() {
  return TestMarker.instances.find(
    (marker) => marker.getElement().className === "camera-position-marker",
  );
}
export function heading() {
  return TestMarker.instances.find(
    (marker) => marker.getElement().className === "camera-direction-marker",
  );
}
export function geometry(map) {
  return map.getSource("tamatamatori-view").data;
}

export async function waitUntil(predicate, { attempts = 200, message = "The page did not settle" } = {}) {
  for (let index = 0; index < attempts; index++) {
    await act(async () => {
      await delay(5);
    });
    await settle();
    const result = predicate();
    if (result) return result;
  }
  throw new Error(message);
}
/** The time slider over the day or over the night. */
export const showSpan = (name) => settle(() => [...document.querySelectorAll(".span-switch button")].find((entry) => entry.textContent === name).click());
/** Enters the 推算 mode and waits for its panel (the module is read on the first entry). */
export async function enterSolve() {
  await settle(() => document.querySelector(".solve-button").click());
  await waitUntil(() => document.querySelector(".composition-templates"));
}
/** A source module as the App sees it: the same instance in the Vite SSR module graph. */
export const appModule = (path) => server.ssrLoadModule(path);
/** Opens About and waits for its sources list, read on the first opening. */
export async function openAbout() {
  const dialog = document.querySelector("#about-dialog");
  await settle(() => document.querySelector('.topbar [aria-controls="about-dialog"]').click());
  await waitUntil(() => dialog.querySelector('[aria-labelledby="about-software-title"]'));
  return dialog;
}
export const currentPreview = () => TestPreview.instances.filter((preview) => !preview.disposed).at(-1);
export const readyPreview = () => waitUntil(() =>
  document.querySelector(".terrain-canvas")?.dataset.ready === "true" ? currentPreview() : null);

export const shotButton = () => document.querySelector('.shot-button');
export const panelButton = (text) => [...document.querySelectorAll('.shot-panel button')].find((b) => b.textContent.trim() === text);
export const openShots = async () => { if (!document.querySelector('.shot-panel')) await settle(() => shotButton().click()); };
export async function saveShotAs(name) {
  await openShots();
  await settle(() => (panelButton('保存为机位') ?? panelButton('另存为新机位')).click());
  await settle(() => setControl(document.querySelector('[aria-label="机位名称"]'), name));
  await settle(() => panelButton('保存').click());
}
export const savedShots = () => JSON.parse(dom.window.localStorage.getItem('tamatamatori.shots.v1') ?? '{"shots":[]}').shots;
export const keydown = (element, key) => element.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }));

export const publishedComets = JSON.parse(readFileSync(new URL('../../public/comets/catalog.json', import.meta.url), 'utf8'));
/** The published catalogue with update times relative to the real clock, as the browser would see it. */
export function cometCatalogAt(hoursAgo, extra = {}) {
  const stamp = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString().replace(/\.\d+Z$/, 'Z');
  return { ...publishedComets, fetchedAt: stamp(hoursAgo), attemptedAt: stamp(extra.attemptedHoursAgo ?? hoursAgo), ...extra.fields };
}

// ---- 推算（构图约束搜索）: helpers shared by the tests below.
export const panel = () => document.querySelector('.composition-panel');
export const solvability = () => document.querySelector('.composition-solvability')?.textContent ?? '';
export const resultStatus = () => document.querySelector('.alignment-results .alignment-status')?.textContent ?? '';
export const dayRows = () => [...document.querySelectorAll('.composition-days > li')];
export const rowItems = () => [...document.querySelectorAll('.composition-days .position-list li')];
export const targetRow = (name) => [...document.querySelectorAll('.composition-target-list > li')].find((li) => li.querySelector('.composition-target-name strong').textContent === name);
export const searchNow = () => settle(() => document.querySelector('.composition-search-button').click());
export const searched = () => waitUntil(() => { const text = resultStatus(); return !!text && !/读取|推算中|准备/.test(text); });
export const tokyoTime = () => Date.parse(`${document.querySelector('input[type="date"]').value}T${document.querySelector('input[type="time"]').value.padEnd(8, ':00').slice(0, 8)}+09:00`);
/** Where a direction lands in the current frame (normalised device coordinates). */
export function placed(ray) {
  const view = { focalLength: value('焦距'), sensor: 'full-frame', aspectRatio: '3:2', orientation: document.querySelector('select[aria-label="拍摄画幅方向"]')?.value ?? 'landscape', azimuth: value('方位角'), pitch: value('俯仰角') };
  return projectDirection(view, ray);
}

export const fujiRequest = { format: 'tamatamatori.solve', version: 2, name: '富士山顶夕阳', lens: { focalLength: 400, sensor: 'full-frame', aspectRatio: '3:2', orientation: 'landscape' },
  targets: [{ type: 'body', body: 'sun' }], camera: { mode: 'fixed', aim: { azimuth: 244.63, pitch: 10.74 } }, time: { mode: 'range', date: '2026-11-04', days: 365 }, timeZone: 'Asia/Tokyo' };
export async function openSolveLink(value) {
  await settle(() => { dom.window.location.hash = `solve=json:${encodeURIComponent(JSON.stringify(value))}`; });
  await waitUntil(() => document.querySelector('.solve-dialog')?.open);
  return document.querySelector('.solve-dialog');
}
