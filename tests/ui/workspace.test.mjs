// Workspace interaction tests: layout, layer groups, buildings, light pollution and weather. Setup lives in harness.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { act } from "react";
import { weatherResponse } from "../fixtures/weather.mjs";
import { parseWeather, WEATHER_TTL } from "../../src/domain/environment/weather.ts";
import { landmarks } from "../../src/domain/buildings/landmarks.ts";
import { ellipsoidalRay } from "../../src/domain/core/geodesy.ts";
import { stubs, dom, weatherRequests, pollutionRequests, groundRequests, settle, workspace, input, setShootingDateTime, value, button, setControl, geometry, waitUntil, currentPreview, readyPreview, installGlobal } from "./harness.mjs";

test('精简工作区：地图与时间一栏、预览一栏，图层与标注开关位于分组标题，分组默认折叠且只由标题展开', async t => {
  await workspace(t); const map = await readyPreview(), requests = groundRequests.length;
  // Map and preview side by side, the preview wider; no separate parameter panel.
  const layout = document.querySelector('.workgrid');
  assert.equal(layout.dataset.order, 'map-first');
  assert.equal(layout.style.getPropertyValue('--first-track'), '25fr');
  assert.equal(layout.style.getPropertyValue('--second-track'), '75fr');
  assert.equal(document.querySelector('[aria-label="调整地图与预览宽度"]').getAttribute('aria-valuenow'), '25');
  assert.equal(document.querySelector('[aria-label="调整面板高度"]') === null, true);
  for (const selector of ['.workspace-heading', '.workspace-footer', '.base-layer', '.sidebar-bottom', '.layer-hint', '.map-footer-note', '.viewfinder-label', '.viewfinder-focal', '.terrain-height', '.parameter-note', '.info-header', '.layer-settings', '[aria-label$="设置与信息"]', '.panel-header', '.info-navigation'])
    assert.equal(document.querySelector(selector), null, selector);
  const groups = [...document.querySelectorAll('.info-group h2 button')];
  assert.deepEqual(groups.map(group => group.id), ['info-global', 'info-buildings', 'info-forest', 'info-sun', 'info-moon', 'info-stars', 'info-milkyWay', 'info-deepSky', 'info-stations', 'info-meteors', 'info-comets', 'info-aurora', 'info-tides']);
  // No left rail: each layer switch sits in its group's heading row.
  assert.equal(document.querySelector('aside.sidebar') === null, true);
  for (const [id, name] of [['buildings', '建筑'], ['forest', '树林'], ['sun', '太阳'], ['moon', '月亮'], ['stars', '星空'], ['milkyWay', '银河'], ['deepSky', '深空天体'], ['stations', '空间站'], ['meteors', '流星雨'], ['comets', '彗星'], ['aurora', '极光'], ['tides', '潮汐']])
    assert.ok(document.querySelector(`[aria-label="显示${name}"]`).closest(`.info-group[data-info-group="${id}"] .info-group-header`), id);
  assert.equal(document.querySelector('.info-group[data-info-group="global"] .info-group-switch') === null, true);
  // Beside it the switch for the names; trees, aurora and tides put none over the picture.
  assert.deepEqual([...document.querySelectorAll('.info-group-header .label-switch')].map((entry) => entry.closest('.info-group').dataset.infoGroup),
    ['global', 'buildings', 'sun', 'moon', 'stars', 'milkyWay', 'deepSky', 'stations', 'meteors', 'comets']);
  assert.equal(document.querySelector('#info-global').textContent.includes('光照与环境'), true);
  // Every group starts folded, with a line that sums it up.
  const expanded = () => Object.fromEntries([...document.querySelectorAll('.info-group h2 button')].map(group => [group.id.slice(5), group.getAttribute('aria-expanded') === 'true']));
  assert.deepEqual(Object.values(expanded()), groups.map(() => false));
  assert.equal(document.querySelector('#info-sun-body').hidden, true);
  assert.match(document.querySelector('[data-summary="global"]').textContent, /暮光/);
  assert.equal(document.querySelector('[data-summary="sun"]').textContent, '地平线下');
  assert.equal(document.querySelector('#info-sun-body [data-body-status="moon"]') === null, true);
  const global = document.querySelector('#info-global-body').textContent;
  assert.match(global, /方位.*水平视场/s); assert.match(global, /太阳高度/);
  for (const debug of [/曲面构图/, /高程基准/, /World Atlas/, /格网/, /几何高度/, /月光参考/, /明暗近似/])
    assert.doesNotMatch(global, debug);
  const moon = document.querySelector('[aria-label="显示月亮"]');
  // Its heading alone folds and unfolds a group; the switch neither does nor moves the focus.
  await settle(() => document.querySelector('#info-moon').click());
  assert.equal(expanded().moon, true); assert.equal(moon.checked, true);
  moon.focus(); await settle(() => moon.click());
  assert.equal(moon.checked, false); assert.equal(expanded().moon, true); assert.equal(document.activeElement, moon);
  await settle(() => document.querySelector('#info-moon').click());
  assert.equal(expanded().moon, false); assert.equal(moon.checked, false);
  assert.equal(currentPreview(), map); assert.equal(groundRequests.length, requests);
});

test('建筑入口联动右栏、转向调焦复用几何，失败独立重试且不重建 DEM', async t => {
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  const toggle=document.querySelector('[aria-label="显示建筑"]');assert.equal(toggle.checked,false);
  await settle(()=>toggle.click());
  assert.equal(document.querySelector('.building-readout').dataset.buildingPhase,'ready');
  const loads=preview.buildingLoads;
  await settle(()=>setControl(input('焦距'),85));
  assert.equal(preview.buildingLoads,loads);assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
  await settle(()=>preview.set({buildings:{phase:'error'}}));
  assert.match(document.querySelector('.building-readout').textContent,/建筑未应用.*建筑遮挡未知/s);
  assert.equal(document.querySelector('.terrain-feedback-error') === null, true);
  await settle(()=>[...document.querySelectorAll('.building-readout button')].find(b=>b.textContent==='重新读取建筑').click());
  assert.equal(preview.buildingLoads,loads+1);await settle(()=>preview.set({buildings:undefined}));assert.equal(document.querySelector('.building-readout').dataset.buildingPhase,'ready');
  await settle(()=>toggle.click());assert.equal(document.querySelector('.building-readout').dataset.buildingPhase,'off');
  assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
});

test('分组标题的图层开关不展开分组、不滚动信息栏也不移动焦点', async t => {
  await workspace(t); await readyPreview();
  const body = document.querySelector('.info-body'), scrolls = [];
  body.scrollTo = (options) => scrolls.push(options);
  body.scrollTop = 120;
  for (const [id, name] of [['stars', '星空'], ['milkyWay', '银河'], ['comets', '彗星']]) {
    const toggle = document.querySelector(`[aria-label="显示${name}"]`);
    toggle.focus();
    await settle(() => toggle.click());
    assert.equal(document.querySelector(`#info-${id}`).getAttribute('aria-expanded'), 'false', id);
    assert.equal(document.activeElement, toggle);
    await act(async () => { await delay(30); });
    await settle(() => toggle.click());
    assert.equal(document.querySelector(`#info-${id}`).getAttribute('aria-expanded'), 'false', id);
  }
  assert.deepEqual(scrolls, []);
  assert.equal(body.scrollTop, 120);
});

test('建筑分组显示加载进度、范围与精模朝向，不显示缓存和调试计数', async t => {
  await workspace(t);
  const skytree=landmarks.find(target=>target.id==='tokyo-skytree');
  const longitude=Number((skytree.longitude-0.05).toFixed(4)),latitude=Number(skytree.latitude.toFixed(4));
  await settle(()=>setControl(input('经度'),longitude));await settle(()=>setControl(input('纬度'),latitude));
  const preview=await readyPreview();
  await settle(()=>document.querySelector('[aria-label="显示建筑"]').click());
  const readout=()=>document.querySelector('.building-readout');
  await settle(()=>preview.set({buildings:{phase:'loading',progress:{stage:'map',share:0.25}}}));
  const bar=readout().querySelector('progress');assert.equal(bar.value,0.25);assert.equal(bar.max,1);
  assert.match(readout().textContent,/地图上的建筑 25%/);
  assert.match(readout().querySelector('[data-landmark-id="tokyo-skytree"]').textContent,/加载中/);
  await settle(()=>preview.set({buildings:{phase:'ready',reach:3200,count:12500,estimated:300,distant:120,surveyed:80,
    landmarks:[{id:'tokyo-skytree',ground:5}]}}));
  const text=readout().textContent;
  assert.equal(readout().querySelector('progress'),null);
  assert.match(text,/约 3\.2 km 内 12,500 栋，其中 300 栋的高度为估计/);assert.match(text,/更远处的高楼：120 栋/);assert.match(text,/实测城市模型（PLATEAU）：80 栋/);assert.match(text,/已加载 1 \/ 2/);
  assert.match(readout().querySelector('[data-landmark-id="tokyo-skytree"]').textContent,/已加载/);
  assert.match(readout().querySelector('[data-landmark-id="tokyo-tower"]').textContent,/未画出：模型读取失败/);
  for(const debug of [/已读取瓦片/,/三角面/,/来源版本/,/本次载入/,/分块体块/,/test-fixture/])assert.doesNotMatch(text,debug);
  await settle(()=>document.querySelector(`[aria-label="朝向${skytree.name}"]`).click());
  const [east,north,up]=ellipsoidalRay({longitude,latitude,ellipsoidalHeight:1001.6},{longitude:skytree.longitude,latitude:skytree.latitude,ellipsoidalHeight:5+skytree.height/2});
  assert.ok(Math.abs(value('方位角')-(Math.atan2(east,north)*180/Math.PI+360)%360)<0.06,`方位 ${value('方位角')}`);
  assert.ok(Math.abs(value('俯仰角')-Math.atan2(up,Math.hypot(east,north))*180/Math.PI)<0.06,`俯仰 ${value('俯仰角')}`);
  for(const removed of [/缓存/,/清理/])assert.doesNotMatch(readout().textContent,removed);
});

test('树林：标题写出附近的树高，展开后分清推算与示意；关闭后不再写', async t => {
  await workspace(t);
  const preview = await readyPreview(), body = () => document.querySelector('#info-forest-body').textContent;
  const summary = () => document.querySelector('[data-summary="forest"]')?.textContent ?? '';
  assert.match(body(), /树林已关闭/);
  await settle(() => document.querySelector('[aria-label="显示树林"]').click());
  await settle(() => preview.set({ forest: { phase: 'ready', height: 18.4, measured: true } }));
  assert.equal(preview.plan.layers.forest, true); assert.equal(summary(), '约 18 m 高');
  assert.match(body(), /约高 18 m，由卫星高程推算，误差约 6 m/); assert.match(body(), /位置与样子是示意/);
  await settle(() => preview.set({ forest: { phase: 'ready', height: 20, measured: false } }));
  assert.match(body(), /按 20 m 画：此处没有树高数据/);
  await settle(() => preview.set({ forest: { phase: 'ready', height: null, measured: false } }));
  assert.match(body(), /附近没有树林/); assert.equal(summary(), '');
  await settle(() => preview.set({ forest: { phase: 'error', height: null, measured: false } }));
  assert.match(body(), /树林未能载入/);
});

test('右栏分类的载入进度：知道比例的写出百分比，不知道的只表示正在载入，载完或关闭图层后消失', async t => {
  await workspace(t);
  const preview = await readyPreview();
  const bar = (id) => document.querySelector(`[data-info-group="${id}"] [role="progressbar"]`);
  const percent = (id) => bar(id)?.getAttribute('aria-valuenow') ?? null;
  for (const id of ['global', 'stars', 'milkyWay']) assert.equal(bar(id), null, id);
  await settle(() => preview.set({ loading: { ground: 0.4, stars: null, milkyWay: 0.5, deepSky: 0.8 } }));
  assert.equal(bar('stars'), null, 'a layer that is off waits for nothing');
  for (const name of ['星空', '银河', '深空天体']) await settle(() => document.querySelector(`[aria-label="显示${name}"]`).click());
  await settle(() => preview.set({}));
  assert.equal(bar('stars').dataset.unknown, 'true'); assert.equal(percent('stars'), null);
  assert.equal(percent('milkyWay'), '50'); assert.equal(percent('deepSky'), '80');
  assert.equal(bar('milkyWay').getAttribute('aria-label'), '银河加载进度');
  assert.ok(Number(percent('global')) >= 40 && Number(percent('global')) < 100);
  await settle(() => preview.set({ loading: {} }));
  for (const id of ['global', 'stars', 'milkyWay', 'deepSky']) assert.equal(bar(id), null, id);
});

test('星座设置位于右栏；镜头与相机在预览下方，坐标、方向、高度与时间在地图下方，不再有参数栏', async t => {
  await workspace(t); await readyPreview();
  const stars = document.querySelector('[aria-label="显示星座名称与连线"]');
  assert.ok(stars.closest('#info-stars-body')); assert.equal(stars.disabled, true);
  assert.equal(document.querySelector('.sidebar [aria-label="显示星座名称与连线"]') === null, true);
  assert.equal(document.querySelector('#galaxy-contrast') === null, true, 'the Milky Way is as bright as it is');
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  // The names of the stars are on, so the lines come with the layer.
  assert.equal(stars.checked, true);
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  assert.equal(stars.checked, false); assert.equal(stars.disabled, true);
  assert.equal(document.querySelector('.panel-parameters') === null, true);
  assert.equal(document.querySelectorAll('.panel').length, 2);
  // Direction and time sit under the coordinates below the map; the lens below the frame.
  for (const label of ['方位角', '俯仰角']) assert.ok(input(label).closest('.panel-map .position-bar .position-view'), label);
  assert.equal(document.querySelector('.preview-meta input') === null, true);
  for (const control of [input('焦距'), document.querySelector('[aria-label="焦距滑块"]'), document.querySelector('[aria-label="传感器"]'),
    document.querySelector('[aria-label="画幅比例"]'), document.querySelector('[aria-label="拍摄画幅方向"]')])
    assert.ok(control.closest('.panel-preview .camera-bar'));
  const date = document.querySelector('input[type="date"]'), clock = document.querySelector('input[type="time"]');
  assert.equal(document.querySelector('.timezone-trigger').closest('.time-row'), date.closest('.time-row'));
  assert.equal(date.closest('.timeline'), clock.closest('.timeline'));
  assert.ok(clock.closest('.panel-map .time-host'));
  // Position and height below the map; the ground elevation comes from the preview.
  for (const label of ['纬度', '经度', '离地高度']) assert.ok(input(label).closest('.panel-map .position-bar'), label);
  const bar = document.querySelector('.position-bar');
  assert.ok(bar.querySelector('.position-coordinates').compareDocumentPosition(bar.querySelector('.position-view')) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.match(document.querySelector('.panel-map .ground-elevation').textContent, /1000\.0/);
  assert.equal(document.querySelector('.preview-meta').textContent.includes('1000.0'), false);
  // Rare settings move next to what they affect.
  assert.ok(document.querySelector('[aria-label="大气折射模型"]').closest('#info-global-body .environment-settings'));
  await settle(() => setControl(clock, '19:35:12'));
  await settle(() => setControl(date, '2026-11-07'));
  assert.equal(clock.value, '19:35:12');
});

test('首次打开：各图层、天气与光污染全开，标注全关，肉眼观看', async t => {
  await workspace(t, undefined, { plan: null }); const preview = await readyPreview();
  const { layers, labels, viewing, weather, lightPollution } = preview.plan;
  assert.deepEqual(Object.keys(layers).filter((key) => !layers[key]).sort(), ['constellations', 'halo', 'meteorDensity', 'moonPath', 'rainbow', 'sunPath']);
  assert.deepEqual(Object.values(labels).filter(Boolean), []);
  assert.deepEqual([viewing, weather, lightPollution], ['eye', true, true]);
  assert.ok([...document.querySelectorAll('.info-group-switch')].every((entry) => entry.checked));
  assert.ok([...document.querySelectorAll('.label-switch')].every((entry) => entry.getAttribute('aria-checked') === 'false'));
  assert.equal(document.querySelector('.celestial-direction') === null, true, 'no arrows towards the Sun and the Moon either');
});

test('标注开关：与显示分开，逐类或一次全开全关；日月与星空的标注带上轨迹与星座，随图层关闭与恢复', async t => {
  await workspace(t, undefined, { plan: null }); const preview = await readyPreview();
  const label = (name) => document.querySelector(`[aria-label="标注${name}"]`), all = document.querySelector('[aria-label="显示全部标注"]');
  const names = () => Object.keys(preview.plan.labels).filter((key) => preview.plan.labels[key]);
  assert.equal(all.getAttribute('aria-pressed'), 'false');
  await settle(() => label('太阳的位置与轨迹').click());
  assert.deepEqual(names(), ['sun']); assert.equal(preview.plan.layers.sunPath, true); assert.equal(preview.plan.layers.moonPath, false);
  assert.equal(all.getAttribute('aria-pressed'), 'true');
  // One press clears whatever is on; the next puts every name on.
  await settle(() => all.click()); assert.deepEqual(names(), []); assert.equal(preview.plan.layers.sunPath, false);
  await settle(() => all.click()); assert.equal(names().length, 10);
  assert.deepEqual([preview.plan.layers.constellations, preview.plan.layers.meteorDensity], [true, false], 'an estimate over the whole night is no label');
  await settle(() => all.click());
  // What is not drawn cannot be named; its choice waits for the layer.
  await settle(() => label('恒星、行星与星座').click());
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  assert.deepEqual([label('恒星、行星与星座').disabled, preview.plan.layers.constellations], [true, false]);
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  assert.deepEqual([label('恒星、行星与星座').getAttribute('aria-checked'), preview.plan.layers.constellations], ['true', true]);
});

test('肉眼与相机：镜头参数两者共用；曝光、白平衡只属于相机，首次改为手动时按当时光线给出参数，切换保留', async t => {
  await workspace(t); const preview = await readyPreview(), requests = groundRequests.length;
  const row = () => document.querySelector('.camera-bar .exposure-row'), pick = (label) => row().querySelector(`select[aria-label="${label}"]`);
  await setShootingDateTime('2026-11-04T12:00');
  assert.match(row().textContent, /模拟双眼看到的景象/);
  await setShootingDateTime('2026-11-04T22:00');
  assert.match(row().textContent, /暗适应.*星光闪烁为示意/s);
  await settle(() => setControl(input('焦距'), 85)); assert.equal(preview.plan.focalLength, 85);
  await settle(() => button('相机').click());
  assert.equal(preview.plan.viewing, 'camera'); assert.equal(value('焦距'), 85);
  await settle(() => setControl(row().querySelector('input[aria-label="曝光补偿"]'), 1.5));
  assert.deepEqual([preview.plan.exposure.manual, preview.plan.exposure.compensation], [false, 1.5]);
  await settle(() => button('手动').click());
  assert.deepEqual(preview.plan.exposure, { manual: true, compensation: 1.5, shutter: 20, aperture: 2.8, iso: 6400 });
  await settle(() => setControl(pick('快门'), 1 / 250)); await settle(() => setControl(pick('光圈'), 8)); await settle(() => setControl(pick('ISO'), 200));
  await settle(() => setControl(pick('白平衡'), 3800));
  assert.deepEqual(preview.plan.exposure, { manual: true, compensation: 1.5, shutter: 1 / 250, aperture: 8, iso: 200 }); assert.equal(preview.plan.whiteBalance, 3800);
  await settle(() => button('肉眼').click()); assert.equal(pick('快门'), null);
  await settle(() => button('相机').click());
  assert.equal(pick('快门').selectedOptions[0].textContent, '1/250 s'); assert.equal(pick('白平衡').value, '3800');
  await settle(() => setControl(pick('白平衡'), 0)); assert.equal(preview.plan.whiteBalance, null);
  assert.equal(groundRequests.length, requests); assert.equal(currentPreview(), preview);
});

test('白天首次改为手动曝光时从日光下的参数开始', async t => {
  await workspace(t); const preview = await readyPreview();
  await setShootingDateTime('2026-11-04T12:00');
  await settle(() => button('相机').click()); await settle(() => button('手动').click());
  const { shutter, aperture, iso } = preview.plan.exposure;
  assert.deepEqual([shutter, aperture, iso], [1 / 500, 8, 100]);
});

test('滚轮调焦与地图和参数同步，连续事件累积，缩放边界和浏览器组合键保留', async t => {
  const { map: browserMap } = await workspace(t); const map = await readyPreview(), requests = groundRequests.length;
  const frame = document.querySelector('.viewfinder'), before = ['经度', '纬度', '方位角', '俯仰角'].map(value);
  const sector = structuredClone(geometry(browserMap));
  const wheel = (deltaY, options = {}) => {
    const event = new dom.window.WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...options });
    frame.dispatchEvent(event); return event;
  };
  let event;
  await settle(() => { event = wheel(-100); wheel(-100); });
  assert.equal(event.defaultPrevented, true); assert.equal(value('焦距'), 52.2);
  assert.notDeepEqual(geometry(browserMap), sector);
  await settle(() => wheel(-10000)); assert.equal(value('焦距'), 1000);
  await settle(() => wheel(10000)); assert.equal(value('焦距'), 8);
  await settle(() => { event = wheel(-100, { ctrlKey: true }); });
  assert.equal(event.defaultPrevented, false); assert.equal(value('焦距'), 8);
  await settle(() => wheel(-3, { deltaMode: 1 })); assert.ok(value('焦距') > 8);
  assert.deepEqual(['经度', '纬度', '方位角', '俯仰角'].map(value), before);
  assert.equal(groundRequests.length, requests); assert.equal(currentPreview(), map);
});

test('新机位保留有效画布，短暂更新无加载提示，持续等待和失败明确反馈', async t => {
  const pending = [];
  await workspace(t, () => new Promise((resolve, reject) => pending.push({ resolve, reject })));
  await waitUntil(() => pending.length === 1);
  await settle(() => pending[0].resolve({ height: 1000 }));
  const preview = await readyPreview(), canvas = document.querySelector('.terrain-canvas');
  await settle(() => setControl(input('经度'), 139));
  assert.equal(canvas.dataset.ready, 'false'); assert.equal(canvas.dataset.rendered, 'true');
  assert.equal(document.querySelector('.terrain-feedback') === null, true);
  assert.match(document.querySelector('.ground-elevation').textContent, /待更新/);
  await waitUntil(() => pending.length === 2);
  await act(async () => { await delay(850); });
  assert.match(document.querySelector('.terrain-feedback').textContent, /暂留上一机位/);
  await settle(() => pending[1].resolve({ height: 1200 }));
  assert.equal(canvas.dataset.ready, 'true'); assert.equal(canvas.dataset.rendered, 'true');
  assert.equal(document.querySelector('.terrain-feedback') === null, true);
  assert.equal(preview.plan.longitude, 139); assert.equal(currentPreview(), preview);
  await settle(() => setControl(input('经度'), 140));
  await waitUntil(() => pending.length === 3);
  await settle(() => pending[2].reject(new Error('测试高程请求失败')));
  assert.equal(canvas.dataset.rendered, 'false');
  assert.match(document.querySelector('.terrain-feedback-error').textContent, /地形数据加载失败/);
});


test('光污染位于“光照与环境”组，按当地数据更新天空和星点，镜头和方向复用数据', async t => {
  await workspace(t); const preview = await readyPreview();
  await setShootingDateTime('2026-11-09T01:00');
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  const button = document.querySelector('input[aria-label="当地光污染"]');
  assert.deepEqual([...document.querySelectorAll('.preview-tools button')].map(e => e.getAttribute('aria-label')), ['显示全部标注', '显示构图线', '对调地图与预览位置']);
  assert.ok(document.querySelector('.environment-settings').contains(button));
  assert.equal(button.checked, false); assert.equal(pollutionRequests.length, 0);
  const requests = groundRequests.length;
  const before = [...document.querySelectorAll('[data-sky-status]')].map(e => Number(e.dataset.skyOpacity));
  await settle(() => button.click());
  await waitUntil(() => preview.input.artificialMcd === 6.5);
  assert.equal(button.checked, true);
  assert.equal(document.querySelector('.pollution-status') === null, true);
  assert.match(document.querySelector('.pollution-readout').textContent, /2015.*6.500/);
  const after = [...document.querySelectorAll('[data-sky-status]')].map(e => Number(e.dataset.skyOpacity));
  assert.ok(after.every((value,index) => value <= before[index]));
  assert.ok(after.some((value,index) => value < before[index] - .2));
  assert.equal(groundRequests.length, requests);
  await settle(() => setControl(input('焦距'), 85));
  await settle(() => setControl(input('方位角'), 120));
  assert.equal(pollutionRequests.length, 1); assert.equal(groundRequests.length, requests);
  await settle(() => button.click());
  assert.equal(preview.input.artificialMcd, undefined); assert.equal(document.querySelector('.pollution-status') === null, true);
  assert.equal(currentPreview(), preview);
});

test('光污染取消过期位置与关闭请求，无覆盖、失败和重试均有独立状态', async t => {
  await workspace(t); await readyPreview();
  const pending = [];
  stubs.pollutionResponse = (point, signal) => new Promise((resolve,reject) => pending.push({ point, signal, resolve, reject }));
  const toggle = document.querySelector('input[aria-label="当地光污染"]');
  await settle(() => toggle.click()); await waitUntil(() => pending.length === 1);
  assert.equal(document.querySelector('.pollution-status') === null, true);
  assert.match(document.querySelector('.pollution-readout').textContent, /正在读取/);
  await settle(() => setControl(input('经度'), 139));
  await waitUntil(() => pending.length === 2); assert.equal(pending[0].signal.aborted, true);
  await settle(() => pending[0].resolve({ artificialMcd: 99 }));
  assert.equal(document.querySelector('.pollution-status') === null, true);
  assert.match(document.querySelector('.pollution-readout').textContent, /正在读取/);
  await settle(() => toggle.click()); assert.equal(pending[1].signal.aborted, true);
  await settle(() => pending[1].resolve({ artificialMcd: 99 }));
  assert.equal(document.querySelector('.pollution-status') === null, true);
  await settle(() => toggle.click()); await waitUntil(() => pending.length === 3);
  await settle(() => pending[2].reject(new Error('测试光污染读取失败')));
  assert.match(document.querySelector('.pollution-error').textContent, /未应用.*失败/);
  await settle(() => document.querySelector('.pollution-status button').click());
  await waitUntil(() => pending.length === 4);
  await settle(() => pending[3].resolve({ artificialMcd: 1 }));
  assert.equal(document.querySelector('.pollution-status') === null, true);
  assert.match(document.querySelector('.pollution-readout').textContent, /2015.*1\.000/);
  await settle(() => setControl(input('纬度'), 80));
  // Coverage is known once the index is read with the loader.
  await waitUntil(() => document.querySelector('.pollution-unavailable'));
  assert.match(document.querySelector('.pollution-unavailable').textContent, /超出.*覆盖/);
  assert.equal(pending.length, 4); assert.equal(toggle.checked, true);
  await settle(() => toggle.click()); assert.equal(document.querySelector('.pollution-status') === null, true);
});


test('天气按需开启，数据与环境联动，时间和镜头复用机位序列，关闭恢复晴空', async t => {
  await workspace(t); const preview = await readyPreview();
  stubs.weatherLoader = async () => {
    const raw = weatherResponse(); raw.hourly.cloud_cover.fill(100); raw.hourly.cloud_cover_low.fill(100);
    return parseWeather(raw, Date.now());
  };
  const button = document.querySelector('[aria-label="天气效果"]');
  const ground = groundRequests.length;
  assert.equal(button.checked, false); assert.equal(weatherRequests.length, 0);
  await settle(() => button.click());
  await waitUntil(() => document.querySelector('[data-weather-phase="ready"]'));
  assert.ok(preview.input.forecast.hours.every((hour) => hour.low === 1));
  // Conclusion first (sky cover in words, chance of rain); exact values follow as details.
  assert.match(document.querySelector('.weather-readout [role="status"]').textContent, /^(晴朗|少云|多云|阴天) · 降水概率 \d+%$/);
  // The numbers and the switch for setting them by hand wait behind "天气详情".
  const details = document.querySelector('.weather-details');
  assert.equal(details.open, false); assert.match(details.textContent, /总云量/); assert.equal(details.querySelector('.weather-manual'), null);
  assert.match(document.querySelector('.weather-readout').textContent, /总云量.*降水.*Open-Meteo/s);
  for (const debug of [/起报批次/, /点位云量/, /云高与形态/, /模型 /, /获取 /, /预报 /])
    assert.doesNotMatch(document.querySelector('.weather-readout').textContent, debug);
  assert.equal(document.querySelector('.weather-status') === null, true);
  await setShootingDateTime('2026-11-05T01:00');
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  await settle(() => setControl(input('方位角'), 0));
  await settle(() => setControl(input('俯仰角'), 35)); await readyPreview();
  assert.match(document.querySelector('[data-sky-status="北极星"]').textContent, /云层/);
  await settle(() => setControl(input('焦距'), 85));
  await setShootingDateTime('2026-11-04T18:30');
  assert.equal(weatherRequests.length, 1); assert.equal(groundRequests.length, ground);
  assert.equal(Date.parse(preview.plan.instant), Date.parse('2026-11-04T09:30Z'));
  await settle(() => button.click());
  assert.equal(preview.input.forecast, undefined); assert.equal(currentPreview(), preview);
});

test('手动天气：展开并勾选后才有滑杆，代替预报且不再请求，取消后回到预报', async t => {
  await workspace(t); const preview = await readyPreview();
  await settle(() => document.querySelector('[aria-label="天气效果"]').click());
  await waitUntil(() => document.querySelector('[data-weather-phase="ready"]'));
  const readout = () => document.querySelector('.weather-readout'), toggle = () => document.querySelector('[aria-label="手动设置天气"]');
  const slider = (label) => document.querySelector(`.weather-manual [aria-label="${label}"]`);
  assert.equal(document.querySelector('.weather-details').open, false); assert.equal(toggle().checked, false);
  assert.equal(readout().querySelectorAll('input[type="range"]').length, 0); assert.ok(!preview.plan.manualWeather);
  await settle(() => toggle().click()); await waitUntil(() => document.querySelector('[data-weather-phase="manual"]'));
  // It starts from the forecast in the picture.
  assert.deepEqual([preview.plan.manualWeather.low, preview.plan.manualWeather.mid, preview.plan.manualWeather.visibility], [0.4, 0.25, 10_000]);
  assert.match(readout().querySelector('[role="status"]').textContent, /^手动设置 · /);
  assert.doesNotMatch(readout().textContent, /降水概率|总云量/); assert.match(document.querySelector('[data-weather-fact]').textContent, /手动天气/);
  const requests = weatherRequests.length;
  for (const [label, value] of [['低云', 0], ['中云', 0], ['降雨', 6]]) await settle(() => setControl(slider(label), value));
  assert.equal(preview.plan.manualWeather.rain, 5); assert.ok(readout().querySelector('[data-rainless]'));
  assert.equal(slider('云底海拔'), null, 'no low clouds, no height to set');
  await settle(() => setControl(slider('能见度'), 2));
  assert.match(readout().querySelector('[role="status"]').textContent, /雾，能见度 0\.2 km/);
  assert.equal(slider('低云').disabled, true); assert.ok(slider('雾顶海拔'));
  await setShootingDateTime('2030-01-01T01:00');
  assert.equal(document.querySelector('.weather-readout').dataset.weatherPhase, 'manual', 'good for any date');
  assert.equal(weatherRequests.length, requests);
  const set = preview.plan.manualWeather;
  await settle(() => toggle().click());
  assert.equal(preview.plan.manualWeather, null); assert.equal(readout().dataset.weatherPhase, 'outside');
  await settle(() => toggle().click()); assert.deepEqual(preview.plan.manualWeather, set);
});

test('天气机位请求取消、错误重试、超范围与缺值分别反馈，迟到数据不覆盖', async t => {
  await workspace(t); await readyPreview();
  const pending = [];
  stubs.weatherLoader = (point, signal) => new Promise((resolve, reject) => pending.push({ point, signal, resolve, reject }));
  const button = document.querySelector('[aria-label="天气效果"]');
  await settle(() => button.click()); await waitUntil(() => pending.length === 1);
  assert.equal(document.querySelector('.weather-status') === null, true);
  await settle(() => setControl(input('经度'), 139));
  await waitUntil(() => pending.length === 2); assert.ok(pending[0].signal.aborted);
  await settle(() => pending[0].resolve(parseWeather(weatherResponse(), Date.now())));
  assert.ok(document.querySelector('[data-weather-phase="loading"]'));
  await settle(() => pending[1].reject(new Error('测试天气下载失败')));
  assert.match(document.querySelector('.weather-status').textContent, /天气未应用.*失败/);
  await settle(() => document.querySelector('.weather-status button').click());
  await waitUntil(() => pending.length === 3);
  const response = weatherResponse(); response.hourly.cloud_cover_low[8] = null;
  await settle(() => pending[2].resolve(parseWeather(response, Date.now())));
  assert.ok(document.querySelector('[data-weather-phase="missing"]'));
  await setShootingDateTime('2026-11-20T17:00');
  assert.ok(document.querySelector('[data-weather-phase="outside"]'));
  // Beyond the forecast is no fault: a line above the frame, nothing over it.
  assert.equal(document.querySelector('.weather-status') === null, true);
  assert.match(document.querySelector('[data-weather-fact]').textContent, /天气未应用/);
  assert.equal(document.querySelector('.weather-readout button').textContent, '使用当前时间');
  assert.equal(weatherRequests.length, 3);
  await settle(() => button.click()); assert.equal(document.querySelector('.weather-status') === null, true);
});

test('天气先读取主预报、显示自动重试，成功后才识别来源；来源失败与迟到响应不影响天气', async t => {
  await workspace(t); await readyPreview();
  const main = [], sources = [];
  stubs.weatherLoader = (point, signal, now, model, onRetry) => new Promise((resolve, reject) => main.push({ signal, onRetry, resolve, reject }));
  installGlobal('__testWeatherSourceLoader', (point, signal) => new Promise((resolve, reject) => sources.push({ signal, resolve, reject })));
  t.after(() => { delete globalThis.__testWeatherSourceLoader; });
  await settle(() => document.querySelector('[aria-label="天气效果"]').click());
  await waitUntil(() => main.length === 1);
  await delay(350); assert.equal(sources.length, 0, '主预报等待期间不发送多模型请求');
  await settle(() => main[0].reject(new Error('天气暂时失败')));
  assert.ok(document.querySelector('[data-weather-phase="error"]')); assert.equal(sources.length, 0);
  await settle(() => document.querySelector('.weather-status button').click());
  await waitUntil(() => main.length === 2);
  await settle(() => main[1].onRetry(2));
  assert.match(document.querySelector('.weather-readout [role="status"]').textContent, /自动重试（2\/2）/);
  await settle(() => main[1].resolve(parseWeather(weatherResponse(), Date.now())));
  await waitUntil(() => sources.length === 1);
  assert.ok(document.querySelector('[data-weather-phase="ready"]'));
  await settle(() => setControl(input('经度'), 139));
  assert.equal(sources[0].signal.aborted, true);
  await waitUntil(() => main.length === 3);
  const raw = weatherResponse();
  const { parseBestMatchSeries } = await import('../../src/domain/environment/weather-source.ts');
  const oldSource = parseBestMatchSeries({ hourly: { time: raw.hourly.time,
    cloud_cover_best_match: raw.hourly.cloud_cover, cloud_cover_jma_seamless: raw.hourly.cloud_cover } });
  await settle(() => sources[0].resolve(oldSource));
  assert.ok(document.querySelector('[data-weather-phase="loading"]'));
  assert.doesNotMatch(document.querySelector('[aria-label="天气预测模型"]').selectedOptions[0].textContent, /JMA/);
  await settle(() => main[2].resolve(parseWeather(weatherResponse(), Date.now())));
  await waitUntil(() => sources.length === 2);
  await settle(() => sources[1].reject(new Error('来源读取超时')));
  assert.match(document.querySelector('[aria-label="天气预测模型"]').selectedOptions[0].textContent, /来源未知/);
  assert.ok(document.querySelector('[data-weather-phase="ready"]'));
});

test('天气返回页面核对缓存年龄，过期时暂停效果并自动刷新', async t => {
  let clock = Date.UTC(2026, 10, 4, 8);
  t.mock.method(Date, 'now', () => clock);
  await workspace(t); const preview = await readyPreview();
  await settle(() => document.querySelector('[aria-label="天气效果"]').click());
  await waitUntil(() => document.querySelector('[data-weather-phase="ready"]'));
  clock += WEATHER_TTL;
  let resolve;
  stubs.weatherLoader = () => new Promise(done => { resolve = done; });
  await settle(() => dom.window.dispatchEvent(new dom.window.Event('focus')));
  await waitUntil(() => weatherRequests.length === 2);
  assert.ok(document.querySelector('[data-weather-phase="stale"]'));
  assert.equal(preview.input.forecast, undefined);
  await settle(() => resolve(parseWeather(weatherResponse(), clock)));
  assert.ok(document.querySelector('[data-weather-phase="ready"]'));
  assert.equal(weatherRequests.length, 2);
});

test('环境分组保留关闭时的模型选择，切换模型取消旧数据且不改机位或重载 DEM', async t => {
  await workspace(t); const map = await readyPreview(), ground = groundRequests.length;
  const select = document.querySelector('[aria-label="天气预测模型"]');
  assert.ok(document.querySelector('.environment-settings').contains(select));
  assert.deepEqual([...select.options].map((option) => option.value), ['best_match', 'gfs_seamless', 'icon_seamless', 'ecmwf_ifs']);
  assert.deepEqual([...select.options].map((option) => option.textContent).slice(1), ['NOAA GFS', 'DWD ICON', 'ECMWF IFS 9 km']);
  await settle(() => setControl(select, 'gfs_seamless'));
  assert.equal(weatherRequests.length, 0);
  const pending = [];
  stubs.weatherLoader = (point, signal, now, model) => new Promise(resolve => pending.push({ signal, model, resolve }));
  await settle(() => document.querySelector('[aria-label="天气效果"]').click());
  await waitUntil(() => pending.length === 1);
  assert.equal(pending[0].model, 'gfs_seamless');
  await settle(() => setControl(select, 'ecmwf_ifs'));
  await waitUntil(() => pending.length === 2);
  assert.ok(pending[0].signal.aborted);
  await settle(() => pending[0].resolve(parseWeather(weatherResponse(), Date.now())));
  assert.ok(document.querySelector('[data-weather-phase="loading"]'));
  const raw = weatherResponse(); raw.hourly.visibility.fill(null);
  await settle(() => pending[1].resolve(parseWeather(raw, Date.now())));
  assert.ok(document.querySelector('[data-weather-phase="ready"]'));
  assert.equal(pending[1].model, 'ecmwf_ifs');
  assert.match(document.querySelector('.weather-readout').textContent, /能见度 模型未提供/);
  assert.equal(currentPreview(), map); assert.equal(groundRequests.length, ground);
});

test('窄屏：点击底部标签切换内容并把该内容滚进视野（docs/plan/workspace-redesign.md 手机端底部标签）', async (t) => {
  const listeners = new Set();
  const narrow = { matches: true, addEventListener: (_, listener) => listeners.add(listener), removeEventListener: (_, listener) => listeners.delete(listener) };
  const original = window.matchMedia;
  window.matchMedia = (query) => query === '(max-width: 1099px)' ? narrow : { matches: false, addEventListener() {}, removeEventListener() {} };
  t.after(() => { window.matchMedia = original; });
  // jsdom has no scrolling: record which element is asked to come into view.
  const shown = [];
  const had = Object.getOwnPropertyDescriptor(dom.window.Element.prototype, 'scrollIntoView');
  dom.window.Element.prototype.scrollIntoView = function (options) { shown.push({ section: this.className, options }); };
  t.after(() => { if (had) Object.defineProperty(dom.window.Element.prototype, 'scrollIntoView', had); else delete dom.window.Element.prototype.scrollIntoView; });
  await workspace(t); await readyPreview();
  const layout = document.querySelector('.app-layout');
  const tab = (name) => [...document.querySelectorAll('.mobile-tabs [role="tab"]')].find((element) => element.textContent.trim() === name);
  assert.equal(shown.length, 0, 'nothing scrolls before a tab is chosen');
  for (const [name, id, section] of [['图层', 'layers', 'info-sidebar'], ['相机', 'camera', 'mobile-camera'], ['地图', 'map', 'panel-map']]) {
    await settle(() => tab(name).click());
    assert.equal(layout.dataset.mobileTab, id);
    assert.equal(tab(name).getAttribute('aria-selected'), 'true');
    assert.match(shown.at(-1).section, new RegExp(section));
    assert.deepEqual(shown.at(-1).options, { block: 'nearest' });
  }
  assert.equal(shown.length, 3);
});

test('手机竖屏：预览与时间轴独立成“预览”标签并默认选中，可在各标签间切换；推算模式加“推算”，退出回到预览；转为横屏时改选地图（docs/plan/workspace-redesign.md 手机端预览标签）', async (t) => {
  // A phone held upright: both the narrow and the phone queries match; turning it sideways ends the phone one.
  const phone = { matches: true, listeners: new Set() };
  const query = (state) => ({ get matches() { return state.matches; }, addEventListener: (_, listener) => state.listeners?.add(listener), removeEventListener: (_, listener) => state.listeners?.delete(listener) });
  const original = window.matchMedia;
  window.matchMedia = (text) => text === '(max-width: 1099px)' ? query({ matches: true }) : text === '(max-width: 599px) and (orientation: portrait)' ? query(phone) : query({ matches: false });
  t.after(() => { window.matchMedia = original; });
  await workspace(t); await readyPreview();
  const layout = document.querySelector('.app-layout');
  const tabs = () => [...document.querySelectorAll('.mobile-tabs [role="tab"]')].map((tab) => tab.textContent.trim());
  const tab = (name) => [...document.querySelectorAll('.mobile-tabs [role="tab"]')].find((element) => element.textContent.trim() === name);
  assert.deepEqual(tabs(), ['预览', '地图', '相机', '图层']);
  assert.equal(layout.dataset.mobileTab, 'preview');
  assert.equal(tab('预览').getAttribute('aria-selected'), 'true');
  await settle(() => tab('地图').click());
  assert.equal(layout.dataset.mobileTab, 'map');
  await settle(() => tab('预览').click());
  assert.equal(layout.dataset.mobileTab, 'preview');
  // 推算 adds its tab and chooses it; leaving goes back to the preview.
  await settle(() => document.querySelector('.solve-button').click());
  await waitUntil(() => document.querySelector('.composition-templates'));
  assert.deepEqual(tabs(), ['预览', '地图', '相机', '图层', '推算']);
  assert.equal(layout.dataset.mobileTab, 'solve');
  await settle(() => document.querySelector('.solve-button').click());
  assert.equal(layout.dataset.mobileTab, 'preview');
  // Turned sideways: the preview is beside the tabs again, so the map is chosen.
  await settle(() => { phone.matches = false; for (const listener of phone.listeners) listener(); });
  assert.deepEqual(tabs(), ['地图', '相机', '图层']);
  assert.equal(layout.dataset.mobileTab, 'map');
});
