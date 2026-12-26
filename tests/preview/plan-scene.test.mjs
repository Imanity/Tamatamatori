// The shooting plan handed to the rendering library: framing, switches and units.
import test from "node:test";
import assert from "node:assert/strict";
import { cameraView, fieldOfView as sceneFieldOfView } from "keshiki-engine/core/optics/camera";
import { ndcToDirection } from "keshiki-engine/core/optics/projection";
import { initialPlan, fieldOfView } from "../../src/domain/core/plan.ts";
import { projectDirection } from "../../src/domain/core/celestial-projection.ts";
import { withAllLabels } from "../../src/domain/core/labels.ts";
import { aimOf, cameraOf, layersOf, namesOf, outlookOf, placeOf, sceneOf } from "../../src/render/preview/plan-scene.ts";

const close = (actual, expected, tolerance = 1e-9, label = "") => assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual} vs ${expected}`);
const degrees = Math.PI / 180;
const framings = [8, 35, 200, 1000].flatMap((focalLength) => ["landscape", "portrait"].flatMap((orientation) =>
  ["3:2", "16:9", "1:1"].map((aspectRatio) => ({ ...initialPlan, focalLength, orientation, aspectRatio }))));

test("画幅裁切：视场与渲染库一致，广角到长焦、横竖幅与各种宽高比", () => {
  for (const plan of framings) {
    const { horizontal, vertical } = fieldOfView(plan), drawn = sceneFieldOfView(cameraOf(plan));
    close(drawn[0] / degrees, horizontal, 1e-9, "horizontal");
    close(drawn[1] / degrees, vertical, 1e-9, "vertical");
  }
  const custom = { ...initialPlan, sensor: "custom", customSensor: { width: 53.4, height: 40 }, aspectRatio: "1:1" };
  close(sceneFieldOfView(cameraOf(custom))[0] / degrees, fieldOfView(custom).horizontal);
});

test("取景：画框上的每一点在两边对应同一方向，读数与画面因此重合", () => {
  for (const framing of framings)
    for (const [azimuth, pitch] of [[0, 0], [247, 4], [359.8, 35], [120, -20], [200, 89]]) {
      const plan = { ...framing, azimuth, pitch }, view = cameraView(cameraOf(plan), aimOf(plan));
      for (const [x, y] of [[0, 0], [1, 1], [-1, 1], [1, -1], [0.4, -0.7]]) {
        const { x: right, y: down } = projectDirection(plan, ndcToDirection(x, y, view));
        close(right, x, 1e-6, `${plan.focalLength} mm x`);
        close(down, -y, 1e-6, `${plan.focalLength} mm y`);
      }
    }
  // Straight up the azimuth is undefined; the aim stops a hair short of it and stays finite.
  assert.ok(cameraView(cameraOf(initialPlan), aimOf({ azimuth: 30, pitch: 90 })).right.every(Number.isFinite));
});

test("计划中的角度、时刻与天顶亮度换成渲染库的单位", () => {
  const plan = { ...initialPlan, latitude: -33.86, longitude: 151.2, cameraHeight: 12, refraction: "none", cameraResponse: "ha-modified" };
  assert.deepEqual(placeOf(plan), { name: "", latitude: -33.86 * degrees, longitude: 151.2 * degrees });
  assert.deepEqual(outlookOf(plan), { eyeHeightM: 12, refraction: false });
  assert.equal(outlookOf({ ...plan, refraction: "standard" }).refraction, true);
  const scene = sceneOf(plan, "ja", 0.171);
  assert.equal(scene.timeMs, Date.parse(plan.instant));
  assert.equal(scene.cameraBody, "modified"); assert.equal(sceneOf({ ...plan, cameraResponse: "narrowband" }, "ja").cameraBody, "narrowband");
  assert.equal(scene.language, "ja"); assert.equal(sceneOf(plan, "zh-CN").language, "zh"); assert.equal(scene.timeZone, plan.timeZone);
  // Artificial light as bright as the natural sky of 22 mag/arcsec² doubles it.
  close(scene.skyQuality, 22 - 2.5 * Math.log10(2), 0.01);
  assert.equal(sceneOf(plan, "en").skyQuality, null);
});

test("曝光与白平衡只交给相机；肉眼自行适应", () => {
  const exposure = { manual: true, compensation: -1.5, shutter: 1 / 60, aperture: 4, iso: 400 };
  const plan = { ...initialPlan, exposure, whiteBalance: 3800 };
  const { viewing, manualExposure, exposureEv, cameraSettings, whiteBalanceK } = sceneOf({ ...plan, viewing: "camera" }, "en");
  assert.deepEqual({ viewing, manualExposure, exposureEv, cameraSettings, whiteBalanceK },
    { viewing: "camera", manualExposure: true, exposureEv: -1.5, cameraSettings: { shutterS: 1 / 60, aperture: 4, iso: 400 }, whiteBalanceK: 3800 });
  const eye = sceneOf({ ...plan, viewing: "eye" }, "en");
  assert.deepEqual([eye.viewing, eye.exposureEv, eye.whiteBalanceK], ["eye", 0, null]);
});

test("极光：只在图层打开时交给渲染库，旧机位没有这一项时关闭", () => {
  const has = { weather: false, lightPollution: false }, { aurora: _, ...others } = initialPlan.layers;
  assert.equal(layersOf(initialPlan, has).aurora, true);
  assert.equal(layersOf({ ...initialPlan, layers: { ...others, aurora: false } }, has).aurora, false);
  assert.equal(layersOf({ ...initialPlan, layers: others }, has).aurora, false);
});

test("标注开关：每一类名称各自交给渲染库，画面本身不变", () => {
  const has = { weather: true, lightPollution: true }, all = { ...initialPlan, ...withAllLabels(initialPlan, true) };
  const bare = layersOf(initialPlan, has), named = layersOf(all, has);
  const changed = Object.keys(named).filter((id) => named[id] !== bare[id]).sort();
  assert.deepEqual(changed, ["compass", "constellations", "deepSky", "galacticCenter", "moonPath", "starNames", "sunPath"]);
  assert.deepEqual(namesOf(initialPlan), { sun: false, moon: false, planets: false, comets: false, stations: false });
  assert.deepEqual(namesOf({ labels: { ...initialPlan.labels, stars: true, stations: true } }), { sun: false, moon: false, planets: true, comets: false, stations: true });
});

test("图层开关：主项关闭时轨迹、名称随之关闭，未接入的数据不画，辐射点只由应用标注", () => {
  const on = Object.fromEntries(["sun", "moon", "stars", "milkyWay", "deepSky", "constellations", "comets", "stations", "buildings", "forest", "sunPath", "moonPath", "meteors", "meteorDensity"].map((id) => [id, true]));
  const layers = (change, has = { weather: true, lightPollution: true }) => layersOf({ ...initialPlan, ...withAllLabels(initialPlan, true), layers: { ...on, ...change } }, has);
  const all = layers({});
  for (const id of ["sun", "moon", "stars", "starNames", "milkyWay", "galacticCenter", "survey", "deepSky", "constellations", "comets", "stations", "buildings", "models", "forest", "sunPath", "moonPath", "meteors", "solarSystem", "weather", "lightPollution"])
    assert.equal(all[id], true, id);
  for (const id of ["radiants", "galacticPlane"]) assert.equal(all[id], false, id);
  // Where a rainbow or halo would be follows its own switch, whatever the Sun, the Moon and the weather do.
  assert.deepEqual([all.rainbow, all.halo], [false, false]);
  const arcs = layers({ sun: false, moon: false, rainbow: true, halo: true }, { weather: false, lightPollution: false });
  assert.deepEqual([arcs.rainbow, arcs.halo], [true, true]);
  assert.equal(layers({ sun: false }).sunPath, false);
  assert.equal(layers({ moon: false }).moonPath, false);
  assert.equal(layers({ stars: false }).starNames, false);
  assert.equal(layers({ deepSky: false }).survey, false);
  assert.equal(layers({ buildings: false }).models, false);
  assert.equal(layers({ forest: undefined }).forest, false, "a shot from before the trees shows none");
  assert.equal(layers({ meteorDensity: false }).meteors, false);
  assert.equal(all.solarSystem, true, "which of its bodies are named is said apart");
  const none = layers({}, { weather: false, lightPollution: false });
  assert.equal(none.weather, false); assert.equal(none.lightPollution, false);
  assert.ok(Object.values(layersOf({ ...initialPlan, layers: {} }, { weather: false, lightPollution: false })).every((value) => value === false || value === true || value === undefined));
});
