// Workspace interaction tests: stars, Milky Way, deep sky, stations, constellations and sidebar search. Setup lives in harness.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync } from "node:fs";
import { act } from "react";
import { CREDITS } from "keshiki-engine/data/credits";
import { milkyWayArch } from "../../src/domain/sky/milky-way-arch.ts";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { appModule, openAbout, ridge, TestMap, groundRequests, settle, workspace, shootingDateTime, setShootingDateTime, value, button, setControl, waitUntil, currentPreview, readyPreview } from "./harness.mjs";

test('星空与银河独立开关、朝向与预览联动，不重载 DEM 或修改其他参数',async t=>{
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  await settle(()=>setControl(document.querySelector('input[aria-label="24 小时时间滑杆"]'),1320));
  assert.equal(document.querySelector('.sky-readout') === null, true);
  const fields=['经度','纬度','焦距','离地高度'].map(value),time=shootingDateTime();
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  assert.deepEqual([preview.plan.layers.stars,preview.plan.layers.milkyWay],[true,true]);
  await waitUntil(()=>document.querySelector('[data-sky-status="银心"]'));
  assert.doesNotMatch(document.querySelector('#info-stars-body').textContent,/亮星目录|定位符号|按当前 DEM 遮挡/);
  assert.doesNotMatch(document.querySelector('#info-milkyWay-body').textContent,/银河细节|全景衍生/);
  assert.ok(document.querySelector('[data-sky-status="银心"]'));
  await settle(()=>document.querySelector('[aria-label="朝向北极星"]').click());
  assert.match(document.querySelector('[data-sky-status="北极星"]').textContent,/未被地形遮挡/);
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  assert.equal(document.querySelector('[data-sky-status="北极星"]') === null, true);
  assert.ok(document.querySelector('[data-sky-status="银心"]'));
  assert.equal(document.querySelector('[aria-label="显示银河"]').checked,true);
  assert.equal(groundRequests.length,requests);assert.equal(currentPreview(),preview);
  assert.deepEqual(['经度','纬度','焦距','离地高度'].map(value),fields);assert.equal(shootingDateTime(),time);
});

test('银河分组的银拱一行：写出最高点与两端，“朝向”对准银拱的拍摄中心（最高点方位、一半高度）',async t=>{
  await workspace(t);await readyPreview();
  assert.equal(document.querySelector('[data-sky-status="银拱"]') === null, true);
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  const row=await waitUntil(()=>document.querySelector('#info-milkyWay-body [data-sky-status="银拱"]'));
  const arch=milkyWayArch(initialPlan);
  assert.equal(arch.flat,false);
  assert.match(row.textContent,new RegExp(`银拱拍摄中心最高 ${Math.round(arch.apex.elevation)}° · 两端`));
  assert.match(row.getAttribute('title'),/两端相隔 180°，需全景拼接/);
  await settle(()=>row.querySelector('[aria-label="朝向银拱拍摄中心"]').click());
  assert.ok(Math.abs(value('方位角')-arch.center.azimuth)<0.06,`${value('方位角')} vs ${arch.center.azimuth}`);
  assert.ok(Math.abs(value('俯仰角')-arch.center.pitch)<0.06,`${value('俯仰角')} vs ${arch.center.pitch}`);
  // The arch follows the Milky Way layer, not the star catalogue.
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  assert.equal(document.querySelector('[data-sky-status="银拱"]') === null, true);
});

test('银河对比度滑杆即时联动，重置/关闭重开/布局保留正确，未重载地形或作废几何状态',async t=>{
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  assert.equal(document.querySelector('#galaxy-contrast').disabled,true);
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  const slider=()=>document.querySelector('#galaxy-contrast');
  assert.equal(slider().value,'100');assert.equal(document.querySelector('[aria-label="重置银河对比度"]').disabled,true);
  const fields=['经度','纬度','焦距','离地高度','方位角','俯仰角'].map(value),time=shootingDateTime();
  for (const percent of [25,200]) {
    await settle(()=>setControl(slider(),percent));assert.equal(preview.plan.milkyWayContrast,percent);
    assert.equal(slider().getAttribute('aria-valuetext'),`${percent}%`);
    assert.equal(document.querySelector('.galaxy-contrast output').textContent,`${percent}%`);
    assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
    assert.deepEqual(['经度','纬度','焦距','离地高度','方位角','俯仰角'].map(value),fields);assert.equal(shootingDateTime(),time);
  }
  await settle(()=>document.querySelector('[aria-label="重置银河对比度"]').click());assert.equal(slider().value,'100');assert.equal(preview.plan.milkyWayContrast,100);
  await settle(()=>setControl(slider(),150));await settle(()=>document.querySelector('[aria-label="显示银河"]').click());assert.equal(slider().disabled,true);
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());assert.equal(slider().value,'150');
  await settle(()=>document.querySelector('[aria-label="对调地图与预览位置"]').click());assert.equal(slider().value,'150');
  await settle(()=>document.querySelector('[aria-label="对调地图与预览位置"]').click());assert.equal(slider().value,'150');
});

test('深空搜索开启与朝向，未改机/改机响应切换保留几何、时刻与 DEM',async t=>{
  await workspace(t);const preview=await readyPreview();
  await setShootingDateTime('2026-11-09T01:00');
  await settle(()=>setControl(document.querySelector('#target-search'),'M42'));
  assert.equal(document.querySelector('[aria-label="显示深空天体"]').checked,false);
  assert.match(document.querySelector('[data-search-target="dso-ngc1976"]').textContent,/图层已关闭/);
  const time=shootingDateTime(),fields=['经度','纬度','焦距','离地高度'].map(value);
  await settle(()=>document.querySelector('[aria-label="开启并朝向猎户座大星云"]').click());
  assert.equal(document.querySelector('[aria-label="显示深空天体"]').checked,true);
  assert.match(document.querySelector('[data-search-target="dso-ngc1976"]').textContent,/未被地形遮挡/);
  const requests=groundRequests.length,aim=['方位角','俯仰角'].map(value);
  // The response setting lives in the deep-sky group, shown once the search is cleared.
  await settle(()=>document.querySelector('[aria-label="清除目标搜索"]').click());
  await settle(()=>setControl(document.querySelector('[aria-label="深空相机响应"]'),'ha-modified'));
  assert.equal(preview.plan.cameraResponse,'ha-modified');assert.equal(groundRequests.length,requests);assert.equal(currentPreview(),preview);assert.deepEqual(['方位角','俯仰角'].map(value),aim);
  assert.deepEqual(['经度','纬度','焦距','离地高度'].map(value),fields);assert.equal(shootingDateTime(),time);
  assert.equal(document.querySelectorAll('[data-dso-status]').length,15);assert.match(document.querySelector('.preview-meta').textContent,/天文改机/);
  assert.doesNotMatch(document.querySelector('#info-deepSky-body').textContent,/源图色彩|未作具体相机定标|遮挡按画面内/);
  await settle(()=>document.querySelector('[aria-label="显示深空天体"]').click());assert.equal(preview.plan.layers.deepSky,false);
  await settle(()=>document.querySelector('[aria-label="显示深空天体"]').click());assert.equal(document.querySelector('[aria-label="深空相机响应"]').value,'ha-modified');
});

test('深空遮挡按中心写出，影像加载失败单独反馈',async t=>{
  await workspace(t);const preview=await readyPreview();
  await setShootingDateTime('2026-11-09T01:00');
  await settle(()=>document.querySelector('[aria-label="显示深空天体"]').click());
  await settle(()=>document.querySelector('[aria-label="朝向猎户座大星云"]').click());
  const status=()=>document.querySelector('[data-dso-status="猎户座大星云"]').textContent;
  assert.match(status(),/未被地形遮挡/);
  await settle(()=>preview.set({horizon:{skyline:ridge(value('俯仰角')+5)}}));assert.match(status(),/山体遮挡/);
  await settle(()=>preview.set({horizon:{skyline:ridge(value('俯仰角')-5)}}));assert.match(status(),/未被地形遮挡/);
  await settle(()=>setControl(document.querySelector('#target-search'),'M42'));
  await settle(()=>preview.set({deepSky:{phase:'error',message:'部分深空影像加载失败，正在自动重试。'}}));
  assert.match(document.querySelector('.deep-sky-feedback').textContent,/加载失败/);assert.equal(document.querySelector('.terrain-feedback-error') === null, true);
  // The images are apart from where things are: the target can still be aimed at.
  assert.match(document.querySelector('[data-search-target="dso-ngc1976"]').textContent,/未被地形遮挡/);
});

test('银河纹理状态与遮挡分开，搜索时也显示失败，地形与星点保持可用',async t=>{
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  await settle(()=>setControl(document.querySelector('#target-search'),'银心'));
  await settle(()=>preview.set({milkyWay:{phase:'loading'}}));
  assert.equal(document.querySelector('.sky-texture-feedback') === null, true);
  await act(async () => { await delay(850); });
  assert.match(document.querySelector('.sky-texture-feedback').textContent,/加载银河/);
  await settle(()=>preview.set({milkyWay:{phase:'error',message:'银河细节加载失败，请检查网络后重试预览。'}}));
  assert.match(document.querySelector('.sky-texture-feedback').textContent,/加载失败/);
  assert.equal(document.querySelector('.terrain-feedback-error') === null, true);assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
  assert.equal(document.querySelector('[aria-label="显示星空"]').checked,true);assert.ok(document.querySelector('[data-search-target="galactic-center"]'));
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());assert.equal(document.querySelector('.sky-texture-feedback') === null, true);
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  await settle(()=>preview.set({milkyWay:{phase:'ready'}}));
  assert.equal(document.querySelector('.sky-texture-feedback') === null, true);assert.equal(groundRequests.length,requests);
});

test('星空遮挡随地形更新：山体遮挡、等待与失败分别写出，重试保留开关',async t=>{
  await workspace(t);const preview=await readyPreview();
  await settle(()=>setControl(document.querySelector('input[aria-label="24 小时时间滑杆"]'),1320));
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  await settle(()=>document.querySelector('[aria-label="朝向北极星"]').click());
  const status=()=>document.querySelector('[data-sky-status="北极星"]').textContent;
  assert.match(status(),/未被地形遮挡/);
  await settle(()=>preview.set({horizon:{skyline:ridge(60)}}));assert.match(status(),/山体遮挡/);
  await settle(()=>preview.set({horizon:{phase:'waiting'}}));assert.match(status(),/待测/);
  // A horizon seen from another height says nothing about this one.
  await settle(()=>preview.set({horizon:{phase:'ready',key:'elsewhere'}}));assert.match(status(),/待测/);
  await settle(()=>preview.events.onLost());
  assert.ok(document.querySelector('.terrain-feedback-error'));assert.match(status(),/遮挡未知/);
  await settle(()=>button('重试预览').click());
  const restored=await waitUntil(()=>currentPreview()!==preview&&currentPreview());await readyPreview();
  assert.equal(preview.disposed,true);assert.equal(document.querySelector('[aria-label="显示星空"]').checked,true);
  assert.equal(restored.plan.layers.stars,true);assert.match(status(),/未被地形遮挡/);
});

test('白昼星点隐藏独立于 DEM 遮挡，夜间恢复，银心参考仍可定位',async t=>{
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  await settle(()=>document.querySelector('[aria-label="显示银河"]').click());
  // Night layers put the slider on noon-to-noon: minute 0 is 12:00, 600 is 22:00.
  assert.equal(document.querySelector('.timeline').dataset.mode,'night');
  await settle(()=>setControl(document.querySelector('.time-slider'),0));
  assert.equal(document.querySelector('input[type="time"]').value,'12:00:00');
  await settle(()=>document.querySelector('[aria-label="朝向北极星"]').click());
  const status=()=>document.querySelector('[data-sky-status="北极星"]');
  assert.match(status().textContent,/天空较亮/);assert.equal(status().dataset.skyOpacity,'0.000');
  assert.match(document.querySelector('.preview-lighting').textContent,/白昼/);
  assert.equal(document.querySelector('[data-sky-status="银心"]').dataset.skyOpacity,'1.000');
  await settle(()=>preview.set({horizon:{skyline:ridge(60)}}));
  assert.match(status().textContent,/山体遮挡/);
  await settle(()=>preview.set({horizon:{skyline:null}}));
  await settle(()=>setControl(document.querySelector('.time-slider'),600));
  assert.equal(document.querySelector('input[type="time"]').value,'22:00:00');
  assert.ok(Number(status().dataset.skyOpacity)>0.06);assert.match(status().textContent,/未被地形遮挡/);
  const darkOpacity=Number(status().dataset.skyOpacity);
  await setShootingDateTime('2026-11-25T00:00');
  assert.ok(Number(status().dataset.skyOpacity)<darkOpacity,'a high full Moon must dim the star');
  const before=status().dataset.skyOpacity;
  await settle(()=>document.querySelector('[aria-label="显示月亮"]').click());
  assert.equal(status().dataset.skyOpacity,before);assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
});

test('拍摄信息只在右侧栏出现，版权独立于预览；收起和恢复不重建地图或丢失状态',async t=>{
  await workspace(t);const map=await readyPreview(),sidebar=document.querySelector('.info-sidebar');
  assert.ok(sidebar.querySelector('.preview-readout'));assert.ok(sidebar.querySelector('.celestial-readout'));
  assert.equal(document.querySelector('.preview-content .preview-readout') === null, true);
  assert.equal(document.querySelector('.preview-content .preview-attribution') === null, true);
  assert.equal(sidebar.querySelector('.about-dialog'),null);
  const requests=groundRequests.length;
  await settle(()=>document.querySelector('[aria-label="收起图层与信息"]').click());
  assert.ok(sidebar.classList.contains('is-collapsed'));
  await settle(()=>setControl(document.querySelector('input[aria-label="24 小时时间滑杆"]'),720));
  await settle(()=>document.querySelector('[aria-label="展开图层与信息"]').click());
  assert.equal(sidebar.classList.contains('is-collapsed'),false);
  assert.match(sidebar.querySelector('.preview-lighting').textContent,/白昼/);
  assert.equal(currentPreview(),map);assert.equal(groundRequests.length,requests);
});

test('About 汇集所有署名与下载，开关图层和弹窗不重建地图或改变计划', async (t) => {
  const { map: browserMap } = await workspace(t);
  const map = await readyPreview();
  const dialog = document.querySelector('#about-dialog');
  const trigger = document.querySelector('.topbar [aria-controls="about-dialog"]');
  assert.equal(dialog.open, false);
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(browserMap.options.attributionControl.compact, true);
  assert.equal(document.querySelector('.preview-attribution') === null, true);
  // The sources list is read on the first opening.
  assert.equal(dialog.querySelector('[data-landmark-credit]') === null, true);
  await openAbout();
  // Everything the rendering library reads for the preview is credited, with its terms. Data the
  // application reads itself instead is credited in the section of that data.
  const previewSection = dialog.querySelector('[aria-labelledby="about-preview-title"]');
  const own = ['彗星轨道根数', '空间站的轨道根数', '流星雨参数', '天气预报与往年云量', '潮汐'];
  const credits = CREDITS.flatMap((group) => group.credits);
  for (const use of own) assert.ok(credits.some((credit) => credit.use === use), use);
  for (const { use, name, url, terms, statement } of credits.filter((credit) => !own.includes(credit.use))) {
    const item = [...previewSection.querySelectorAll('li')].find((entry) => entry.querySelector('a').getAttribute('href') === url && entry.textContent.includes(use));
    assert.ok(item, use);
    for (const text of [name, terms, statement ?? '']) assert.ok(item.textContent.includes(text), `${use}: ${text}`);
  }
  for (const use of own) assert.ok(!previewSection.textContent.includes(use), use);
  const landmarkCatalog = JSON.parse(readFileSync(new URL('../../src/data/landmarks.generated.json', import.meta.url), 'utf8'));
  const downloads = [...dialog.querySelectorAll('a[download]')];
  assert.equal(downloads.length, 7 + 2 * landmarkCatalog.length);
  // Comets: COBS share-alike, non-commercial terms beside the derived data download, JPL citation, tail formula.
  const cometSection = dialog.querySelector('[aria-labelledby="about-comets-title"]');
  assert.match(cometSection.textContent, /COBS Comet Observation Database · CC BY-NC-SA 4\.0.*仅限非商业使用/s);
  assert.match(cometSection.querySelector('a[download]').textContent, /下载彗星目录/);
  assert.equal(cometSection.querySelector('a[download]').getAttribute('href'), '/comets/catalog.json');
  assert.match(cometSection.textContent, /NASA\/JPL Solar System Dynamics\. Data retrieved on/);
  assert.match(cometSection.textContent, /每 3 小时自动检查/);
  assert.match(cometSection.textContent, /Kammerer/);
  const landmarkSection=dialog.querySelector('[aria-labelledby="about-landmarks-title"]');
  assert.match(landmarkSection.querySelector("p").textContent, /Tamatamatori.*Blender.*CC BY 4\.0/);
  assert.match(landmarkSection.querySelector('[data-landmark-credit="tokyo-skytree"]').textContent,/Tamatamatori.*CC BY 4\.0/);
  assert.equal(landmarkSection.querySelectorAll('a[download]').length,2*landmarkCatalog.length);
  for(const target of landmarkCatalog){const credit=landmarkSection.querySelector(`[data-landmark-credit="${target.id}"]`);assert.ok(credit);assert.ok(credit.textContent.includes(target.credit.author));assert.ok(credit.querySelector('a[href="'+target.credit.licenseUrl+'"]'));
    // Non-commercial terms must be visible next to the licence and on the download link, and only where they apply.
    const restricted=target.credit.use==='仅限非商业使用';assert.equal(target.credit.license.includes('NC'),restricted);
    assert.equal(credit.textContent.includes('仅限非商业使用'),restricted);if(restricted)assert.match(credit.querySelector('a[download]').textContent,/CC BY-NC 4\.0，仅限非商业使用/);}
  const pearl = landmarkSection.querySelector('[data-landmark-credit="oriental-pearl"]');
  const castle = landmarkSection.querySelector('[data-landmark-credit="osaka-castle"]');
  for (const [id,version] of [["big-ben",3],["cn-tower",2],["sydney-opera-house",2],["chrysler-building",2],["empire-state-building",3],["metlife-building",2],["one-world-trade-center",4],["three-world-trade-center",2],["willis-tower",3]]) {
    const entry = landmarkSection.querySelector(`[data-landmark-credit="${id}"]`);
    assert.match(entry.textContent, /Tamatamatori.*CC BY 4\.0/);
    assert.ok(entry.querySelector(`a[download][href$="${id}-v${version}.ttlm.gz"]`));
  }
  const eiffel = landmarkSection.querySelector('[data-landmark-credit="eiffel-tower"]');
  assert.match(eiffel.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(eiffel.querySelector('a[download][href$="eiffel-tower-v2.ttlm.gz"]'));
  const sail = landmarkSection.querySelector('[data-landmark-credit="burj-al-arab"]');
  assert.match(sail.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(sail.querySelector('a[download][href$="burj-al-arab-v2.ttlm.gz"]'));
  const burj = landmarkSection.querySelector('[data-landmark-credit="burj-khalifa"]');
  assert.match(burj.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(burj.querySelector('a[download][href$="burj-khalifa-v2.ttlm.gz"]'));
  const petronas = landmarkSection.querySelector('[data-landmark-credit="petronas-towers"]');
  assert.match(petronas.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(petronas.querySelector('a[download][href$="petronas-towers-v3.ttlm.gz"]'));
  const lotte = landmarkSection.querySelector('[data-landmark-credit="lotte-world-tower"]');
  assert.match(lotte.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(lotte.querySelector('a[download][href$="lotte-world-tower-v2.ttlm.gz"]'));
  const taipei = landmarkSection.querySelector('[data-landmark-credit="taipei-101"]');
  assert.match(taipei.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(taipei.querySelector('a[download][href$="taipei-101-v2.ttlm.gz"]'));
  assert.match(castle.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.ok(castle.querySelector('a[download][href$="osaka-castle-v2.ttlm.gz"]'));
  assert.match(pearl.textContent, /Tamatamatori.*CC BY 4\.0/);
  assert.doesNotMatch(pearl.textContent, /仅限非商业使用|drosovila/);
  assert.ok(pearl.querySelector('a[download][href$="oriental-pearl-v3.ttlm.gz"]'));
  assert.match(landmarkSection.querySelector('[data-landmark-credit="shanghai-wfc"]').textContent,/Tamatamatori.*CC BY 4\.0/);
  assert.match(landmarkSection.querySelector('[data-landmark-credit="shanghai-tower"]').textContent,/Tamatamatori.*CC BY 4.0/);
  assert.equal(new Set(downloads.map((link) => link.getAttribute('href'))).size, downloads.length);
  await settle(() => dialog.querySelector('button').click());
  assert.equal(dialog.open, false);
  const fields = ['经度', '纬度', '焦距', '离地高度', '方位角', '俯仰角'];
  const before = fields.map(value), time = shootingDateTime();
  const requests = groundRequests.length, maps = TestMap.instances.length;
  for (const label of ['显示星空', '显示银河', '显示星座名称与连线', '显示深空天体']) {
    await settle(() => document.querySelector(`[aria-label="${label}"]`).click());
  }
  await settle(() => trigger.click());
  assert.equal(dialog.open, true);
  assert.equal(dialog.querySelectorAll('[data-landmark-credit]').length, landmarkCatalog.length);
  await settle(() => dialog.querySelector('button').click());
  assert.equal(dialog.open, false);
  await settle(() => trigger.click());
  assert.equal(dialog.open, true);
  assert.equal(currentPreview(), map);
  assert.equal(TestMap.instances.length, maps);
  assert.equal(groundRequests.length, requests);
  assert.deepEqual(fields.map(value), before);
  assert.equal(shootingDateTime(), time);
});

test('空间站按需读取同源轨道、搜索开启与朝向、秒级时间联动，地形和机位保留', async (t) => {
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/stations-reference.json', import.meta.url), 'utf8'));
  const feed = { version: 1, source: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json', fetchedAt: null, attemptedAt: null, status: 'seed', error: null, blocked: false, objects: fixture.elements };
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, signal: options.signal });
    return new Response(JSON.stringify(feed));
  });
  await workspace(t);
  const preview = await readyPreview(), requests = groundRequests.length;
  const fields = ['经度', '纬度', '焦距', '离地高度'];
  const before = fields.map(value);
  assert.equal(calls.length, 0);
  assert.equal(document.querySelector('[aria-label="显示空间站"]').checked, false);
  await setShootingDateTime('2026-11-06T19:35');
  await settle(() => setControl(document.querySelector('#target-search'), 'ISS'));
  await waitUntil(() => document.querySelector('[aria-label="开启并朝向国际空间站 ISS"]'));
  assert.equal(calls.length, 1); assert.equal(calls[0].url, '/orbits/stations.json');
  assert.equal(document.querySelector('[aria-label="显示空间站"]').checked, false);
  await settle(() => document.querySelector('[aria-label="开启并朝向国际空间站 ISS"]').click());
  assert.equal(document.querySelector('[aria-label="显示空间站"]').checked, true);
  assert.deepEqual(preview.input.orbits.objects.map((item) => item.NORAD_CAT_ID), feed.objects.map((item) => item.NORAD_CAT_ID));
  assert.match(document.querySelector('.station-readout').textContent, /地影中/);
  await settle(() => button('+10 秒').click());
  assert.equal(Date.parse(preview.plan.instant), Date.parse('2026-11-06T10:35:10Z'));
  assert.match(document.querySelector('.station-instant').textContent, /10:35:10 UTC/);
  await setShootingDateTime('2027-01-01T00:00');
  assert.match(document.querySelector('.station-readout').textContent, /停止绘制/);
  await setShootingDateTime('2026-11-06T19:35');
  await settle(() => preview.set({ horizon: { phase: 'error' } }));
  assert.match(document.querySelector('.station-readout').textContent, /遮挡未知/);
  await settle(() => document.querySelector('[aria-label="显示空间站"]').click());
  await settle(() => setControl(document.querySelector('#target-search'), ''));
  assert.equal(document.querySelector('.station-readout') === null, true);
  assert.equal(calls.length, 1);
  assert.equal(currentPreview(), preview); assert.equal(groundRequests.length, requests);
  assert.deepEqual(fields.map(value), before);
});

test('空间站加载取消忽略迟到响应，后台恢复按到期检查，网页失败与上游暂停分别显示', async (t) => {
  t.after(() => { delete document.visibilityState; });
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/stations-reference.json', import.meta.url), 'utf8'));
  const feed = { version: 1, source: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json', fetchedAt: null, attemptedAt: '2026-11-06T10:00:00Z', status: 'error', error: '上游 HTTP 403，自动更新已暂停', blocked: true, objects: fixture.elements };
  const pending = [];
  t.mock.method(globalThis, 'fetch', (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })));
  let now = Date.parse('2026-11-06T10:00:00Z');
  t.mock.method(Date, 'now', () => now);
  await workspace(t); await readyPreview();
  await settle(() => document.querySelector('[aria-label="显示空间站"]').click());
  await waitUntil(() => pending.length === 1);
  await settle(() => document.querySelector('[aria-label="显示空间站"]').click());
  assert.equal(pending[0].options.signal.aborted, true);
  await settle(() => pending[0].resolve(new Response(JSON.stringify(feed))));
  assert.equal(document.querySelector('.station-readout') === null, true);
  await settle(() => document.querySelector('[aria-label="显示空间站"]').click());
  await waitUntil(() => pending.length === 2);
  await settle(() => pending[1].resolve(new Response(JSON.stringify(feed))));
  assert.match(document.querySelector('.station-feed-status').textContent, /上游 HTTP 403/);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  now += 301000;
  await settle(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(pending.length, 2);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  await settle(() => document.dispatchEvent(new Event('visibilitychange')));
  await waitUntil(() => pending.length === 3);
  await settle(() => pending[2].reject(new Error('已发布快照不可用')));
  assert.match(document.querySelector('.station-feed-status').textContent, /已发布快照不可用/);
  assert.match(document.querySelector('.station-feed-status').textContent, /上游 HTTP 403/);
  assert.equal(document.querySelectorAll('[data-station-status]').length, 2);
  delete document.visibilityState;
});

test('星座默认关闭并从属于星空；主要亮星名称、星座定位与开关联动',async t=>{
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  assert.equal(document.querySelector('[aria-label="显示星座名称与连线"]').checked,false);
  await setShootingDateTime('2026-11-09T01:00');
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  assert.ok(document.querySelectorAll('[data-sky-status]').length>=90);
  await settle(()=>document.querySelector('[aria-label="朝向参宿五"]').click());
  assert.match(document.querySelector('[data-sky-status="参宿五"]').textContent,/未被地形遮挡/);
  await settle(()=>document.querySelector('[aria-label="显示星座名称与连线"]').click());
  await settle(()=>document.querySelector('[aria-label="朝向猎户座"]').click());
  assert.equal(preview.plan.layers.constellations,true);
  await settle(()=>document.querySelector('[aria-label="显示星空"]').click());
  assert.equal(preview.plan.layers.constellations,false);assert.equal(document.querySelector('[data-sky-status="参宿五"]') === null, true);
  assert.equal(document.querySelector('[aria-label="显示星座名称与连线"]').disabled, true);
  await settle(()=>document.querySelector('[aria-label="显示星座名称与连线"]').click());
  assert.equal(document.querySelector('[data-constellation-status]') === null, true);
  assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
});

test('侧栏搜索发现未开启目标，输入不改变构图，明确选择才开启图层和朝向',async t=>{
  await workspace(t);const map=await readyPreview();
  await setShootingDateTime('2026-11-09T01:00');
  const fields=['纬度','经度','方位角','俯仰角','焦距'].map(value),requests=groundRequests.length;
  await settle(()=>setControl(document.querySelector('#target-search'),'ＯＲＩ'));
  assert.match(document.querySelector('.target-search-results').textContent,/猎户座/);
  assert.match(document.querySelector('.target-search-results').textContent,/图层已关闭/);
  assert.equal(document.querySelector('[aria-label="显示星空"]').checked,false);
  assert.deepEqual(['纬度','经度','方位角','俯仰角','焦距'].map(value),fields);
  assert.equal(currentPreview(),map);assert.equal(groundRequests.length,requests);
  await settle(()=>document.querySelector('[aria-label="开启并朝向猎户座"]').click());
  assert.equal(currentPreview().plan.layers.constellations,true);
  assert.equal(document.querySelector('[aria-label="显示星空"]').checked,true);
  await settle(()=>setControl(document.querySelector('#target-search'),'不存在的目标_zzzz'));
  assert.match(document.querySelector('.target-search-results').textContent,/没有找到匹配目标/);
  await settle(()=>document.querySelector('[aria-label="清除目标搜索"]').click());
  assert.equal(document.querySelector('.target-search-results') === null, true);assert.ok(document.querySelector('.info-body .preview-readout'));
  assert.equal(currentPreview(),map);assert.equal(groundRequests.length,requests);
});

test('侧栏收起、面板交换保留搜索，地平线下的未开启目标只启用图层',async t=>{
  await workspace(t);await readyPreview();
  await setShootingDateTime('2026-11-25T00:00');
  await settle(()=>setControl(document.querySelector('#target-search'),'Vega'));
  const pose=['方位角','俯仰角'].map(value);
  await settle(()=>document.querySelector('[aria-label="开启图层织女星"]').click());
  assert.equal(document.querySelector('[aria-label="显示星空"]').checked,true);
  assert.deepEqual(['方位角','俯仰角'].map(value),pose);
  assert.match(document.querySelector('.target-search-results').textContent,/地平线下/);
  await settle(()=>document.querySelector('[aria-label="收起图层与信息"]').click());
  await settle(()=>document.querySelector('[aria-label="展开图层与信息"]').click());
  assert.equal(document.querySelector('#target-search').value,'Vega');
  await settle(()=>document.querySelector('[aria-label="对调地图与预览位置"]').click());await readyPreview();
  assert.equal(document.querySelector('#target-search').value,'Vega');assert.ok(document.querySelector('[data-search-target]'));
});

test('星表按需读取：只开日月时不读取星表；开启星空后读取，读取中与失败分别提示，重试后可用', async (t) => {
  const { starCatalogs } = await appModule('/src/ui/sky/star-catalog-source.ts');
  const real = starCatalogs.get;
  let pending = null;
  t.mock.method(starCatalogs, 'loaded', () => null);
  const get = t.mock.method(starCatalogs, 'get', () => new Promise((resolve, reject) => { pending = { resolve, reject }; }));
  await workspace(t); const preview = await readyPreview();
  assert.equal(get.mock.callCount(), 0, 'not read with only the Sun and the Moon');
  await settle(() => document.querySelector('[aria-label="显示星空"]').click());
  assert.equal(get.mock.callCount(), 1);
  const status = () => document.querySelector('#info-stars-body .module-status');
  assert.match(status().textContent, /^星表读取中…$/);
  assert.equal(document.querySelector('[data-sky-status]') === null, true);
  await settle(() => pending.reject(new Error('网络中断')));
  assert.match(status().textContent, /星表读取失败：网络中断/);
  assert.equal(status().getAttribute('role'), 'alert');
  // The preview draws the stars all the same; retrying reads the catalogues for the readouts.
  assert.equal(preview.plan.layers.stars, true);
  get.mock.mockImplementation(() => real());
  await settle(() => status().querySelector('button').click());
  await waitUntil(() => document.querySelector('[data-sky-status="北极星"]'));
  assert.equal(status() === null, true);
  assert.equal(get.mock.callCount(), 2);
});

test('目标搜索：输入后才读取星表，读取中写明，读到后列出结果', async (t) => {
  const { starCatalogs } = await appModule('/src/ui/sky/star-catalog-source.ts');
  const real = starCatalogs.get;
  let pending = null;
  t.mock.method(starCatalogs, 'loaded', () => null);
  const get = t.mock.method(starCatalogs, 'get', () => new Promise((resolve, reject) => { pending = { resolve, reject }; }));
  await workspace(t); await readyPreview();
  assert.equal(get.mock.callCount(), 0);
  await settle(() => setControl(document.querySelector('#target-search'), '织女星'));
  assert.equal(get.mock.callCount(), 1);
  assert.match(document.querySelector('.target-search-results .module-status').textContent, /^星表读取中…$/);
  const module = await real();
  await settle(() => pending.resolve(module));
  await waitUntil(() => document.querySelector('.search-result-count'));
  assert.match(document.querySelector('.search-result-count').textContent, /找到 \d+ 个目标/);
  assert.ok(document.querySelector('[data-search-target]'));
  assert.equal(document.querySelector('.target-search-results .module-status') === null, true);
});
