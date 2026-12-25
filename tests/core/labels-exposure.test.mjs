// The switches for names over the picture, and what a camera is set to.
import test from "node:test";
import assert from "node:assert/strict";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { hasLabels, withAllLabels, withLabel, withLayer } from "../../src/domain/core/labels.ts";
import { apertures, exposureLimits, isos, shutterSpeeds, shutterText, usualExposure, whiteBalances } from "../../src/domain/core/exposure.ts";

test("标注：开关带上所属的线，图层没画时不画线；全部标注不含整晚流星估算，全部隐藏连彩虹与晕的位置一起收起", () => {
  assert.equal(hasLabels(initialPlan), false);
  const moon = { ...initialPlan, ...withLabel(initialPlan, "moon", true) };
  assert.deepEqual([moon.labels.moon, moon.layers.moonPath, moon.layers.sunPath, hasLabels(moon)], [true, true, false, true]);
  assert.equal(withLabel({ ...initialPlan, layers: { ...initialPlan.layers, moon: false } }, "moon", true).layers.moonPath, false);
  const all = { ...initialPlan, ...withAllLabels(initialPlan, true) };
  assert.ok(Object.values(all.labels).every(Boolean));
  assert.deepEqual([all.layers.sunPath, all.layers.moonPath, all.layers.constellations, all.layers.meteorDensity], [true, true, true, false]);
  const none = withAllLabels({ ...all, layers: { ...all.layers, rainbow: true, halo: true } }, false);
  assert.equal(hasLabels(none), false);
  assert.deepEqual(none.layers, initialPlan.layers);
});

test("图层开关：关闭时收起所属的线，重新打开时按标注恢复", () => {
  const named = { ...initialPlan, ...withLabel(initialPlan, "stars", true) };
  const off = withLayer(named, "stars", false);
  assert.deepEqual([off.stars, off.constellations], [false, false]);
  assert.equal(withLayer({ ...named, layers: off }, "stars", true).constellations, true);
  assert.equal(withLayer({ ...initialPlan, layers: { ...initialPlan.layers, stars: false } }, "stars", true).constellations, false);
  assert.equal(withLayer({ ...initialPlan, layers: { ...initialPlan.layers, meteorDensity: true } }, "meteors", false).meteorDensity, false);
});

test("曝光：可选值都在格式允许的范围内，起始参数落在可选值上并随天色变亮，快门按分数或秒书写", () => {
  for (const [values, limits] of [[shutterSpeeds, exposureLimits.shutter], [apertures, exposureLimits.aperture], [isos, exposureLimits.iso], [whiteBalances, exposureLimits.whiteBalance]])
    assert.ok(values.every((value, index) => value >= limits[0] && value <= limits[1] && (!index || value > values[index - 1])));
  const gathered = ({ shutter, aperture, iso }) => (shutter * iso) / aperture ** 2;
  let before = 0;
  for (const elevation of [60, 10, 0, -3, -6, -9, -30]) {
    const start = usualExposure(elevation);
    assert.ok(shutterSpeeds.includes(start.shutter) && apertures.includes(start.aperture) && isos.includes(start.iso), `${elevation}`);
    assert.ok(gathered(start) > before, `the darker the sky, the more light: ${elevation}`);
    before = gathered(start);
  }
  // "Sunny 16": f/16 at 1/ISO s in full sun, here two stops wider and two and a bit shorter.
  assert.ok(Math.abs(Math.log2(gathered(usualExposure(60)) / gathered({ shutter: 1 / 100, aperture: 16, iso: 100 }))) < 0.5);
  assert.deepEqual([1 / 8000, 1 / 60, 0.5, 1, 20, 2.5].map(shutterText), ["1/8000 s", "1/60 s", "1/2 s", "1 s", "20 s", "2.5 s"]);
});
