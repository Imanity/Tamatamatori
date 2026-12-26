// Workspace interaction tests: the 3D preview, terrain, sun and moon. Setup lives in harness.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openAbout, ridge, stubs, dom, groundRequests, settle, workspace, input, chooseTimeZone, shootingDateTime, setShootingDateTime, value, button, setControl, waitUntil, currentPreview, readyPreview } from "./harness.mjs";

test("预览按机位读取地形，写出它给出的地面海拔；图形环境不可用时说明原因并可重试", async (t) => {
  await workspace(t);
  const preview = await readyPreview();
  assert.equal(preview.container, document.querySelector(".terrain-canvas"));
  assert.deepEqual(groundRequests.map(({ point }) => point), [{ longitude: value("经度"), latitude: value("纬度") }]);
  assert.ok(document.querySelector(".ground-elevation").textContent.includes("1000.0"));
  const about = await openAbout();
  assert.ok(about.textContent.includes("Mapterhorn"));
  await settle(() => about.querySelector("button").click());
  t.mock.method(console, "warn", () => {});
  stubs.previewFailure = new Error("no WebGL 2");
  await settle(() => preview.events.onLost());
  assert.match(document.querySelector(".terrain-feedback-error").textContent, /图形环境已中断/);
  assert.equal(document.querySelector(".terrain-canvas").dataset.ready, "false");
  await settle(() => button("重试预览").click());
  await waitUntil(() => /无法启动.*WebGL 2/.test(document.querySelector(".terrain-feedback-error")?.textContent ?? ""));
  assert.equal(preview.disposed, true);
  stubs.previewFailure = undefined;
  await settle(() => button("重试预览").click());
  assert.notEqual(await readyPreview(), preview);
});

test("对调面板不重建预览并保留拍摄参数", async (t) => {
  await workspace(t);
  const preview = await readyPreview();
  const fields = ["经度", "纬度", "方位角", "俯仰角", "焦距", "离地高度"];
  const before = fields.map(value), requests = groundRequests.length;
  await settle(() => document.querySelector('[aria-label="对调地图与预览位置"]').click());
  assert.equal(await readyPreview(), preview);
  assert.equal(groundRequests.length, requests);
  assert.deepEqual(fields.map(value), before);
});

test("预览随高度、方向、镜头、横竖幅与时间更新，不重复请求机位高程", async (t) => {
  await workspace(t);
  const preview = await readyPreview(), requests = groundRequests.length;
  await settle(() => setControl(input("离地高度"), 5));
  await settle(() => setControl(input("方位角"), 123.4));
  await settle(() => setControl(input("俯仰角"), 30));
  await settle(() => setControl(document.querySelector('input[aria-label="焦距滑块"]'), 1000));
  await settle(() => setControl(document.querySelector('select[aria-label="拍摄画幅方向"]'), "portrait"));
  const { cameraHeight, azimuth, pitch, focalLength, orientation, instant } = preview.plan;
  assert.deepEqual([cameraHeight, azimuth, pitch, focalLength, orientation], [5, 123.4, 30, 1000, "portrait"]);
  await settle(() => setControl(document.querySelector('input[aria-label="24 小时时间滑杆"]'), 700));
  assert.notEqual(preview.plan.instant, instant);
  assert.equal(currentPreview(), preview);
  assert.equal(groundRequests.length, requests);
});

test("焦点在预览上时按 W A S D 行走，输入文字时不理会，停下后机位随之更新", async (t) => {
  await workspace(t);
  const preview = await readyPreview(), frame = document.querySelector(".viewfinder");
  const press = (type, code, target = frame, options = {}) =>
    settle(() => target.dispatchEvent(new dom.window.KeyboardEvent(type, { code, bubbles: true, ...options })));
  await press("keydown", "KeyW", document.body);
  assert.ok(!preview.strides.at(-1), "焦点不在预览上");
  await settle(() => frame.focus());
  await press("keydown", "KeyW");
  assert.deepEqual(preview.strides.at(-1), { ahead: 1, right: 0, speed: 6 });
  await press("keydown", "ShiftLeft", frame, { shiftKey: true });
  assert.deepEqual(preview.strides.at(-1), { ahead: 1, right: 0, speed: 30 });
  assert.match(document.querySelector(".walk-hint.is-walking").textContent, /30 m\/s/);
  await press("keyup", "KeyW");
  assert.equal(preview.strides.at(-1), null);
  const count = preview.strides.length;
  await press("keydown", "KeyA", input("纬度"));
  await press("keydown", "KeyA", frame, { ctrlKey: true });
  assert.equal(preview.strides.length, count);
  await settle(() => preview.events.onWalked({ latitude: 35.4173, longitude: 138.873 }));
  assert.equal(value("纬度"), 35.4173);
  assert.equal(preview.plan.longitude, 138.873);
});

test("触屏按住圆钮拖动来行走，同时另一根手指转动画面，松手停下", async (t) => {
  await workspace(t);
  const preview = await readyPreview(), frame = document.querySelector(".viewfinder"), stick = frame.querySelector(".walk-stick");
  frame.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 240 });
  stick.getBoundingClientRect = () => ({ left: 28, top: 156, width: 56, height: 56 });
  for (const element of [frame, stick]) {
    const captured = new Set();
    element.setPointerCapture = (id) => captured.add(id);
    element.hasPointerCapture = (id) => captured.has(id);
    element.releasePointerCapture = (id) => captured.delete(id);
  }
  const touch = (target, type, pointerId, clientX, clientY) => settle(() => {
    const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, clientY });
    Object.defineProperties(event, { pointerId: { value: pointerId }, pointerType: { value: "touch" } });
    target.dispatchEvent(event);
  });
  const azimuth = value("方位角"), focalLength = value("焦距");
  await touch(stick, "pointerdown", 1, 56, 184);
  assert.ok(!preview.strides.at(-1), "standing until pulled");
  await touch(stick, "pointermove", 1, 56, 100);
  assert.deepEqual(preview.strides.at(-1), { ahead: 84, right: 0, speed: 30 });
  assert.match(stick.querySelector(".walk-knob").style.transform, /translate\(0px, -40px\)/, "the knob stays inside its ring");
  assert.match(document.querySelector(".walk-hint.is-walking").textContent, /30 m\/s/);
  // The other hand turns the picture: neither a pinch nor the end of the walk.
  await touch(frame, "pointerdown", 2, 250, 100);
  await touch(frame, "pointermove", 2, 200, 100);
  assert.notEqual(value("方位角"), azimuth);
  assert.equal(value("焦距"), focalLength);
  await touch(frame, "pointerup", 2, 200, 100);
  assert.equal(preview.strides.at(-1).speed, 30);
  await touch(stick, "pointercancel", 1, 56, 100);
  assert.equal(preview.strides.at(-1), null);
  assert.equal(stick.classList.contains("is-held"), false);
});

test("时间驱动预览，连续更新以最后一次为准，切换时区保留时刻，对调面板保留最新夜景", async (t) => {
  await workspace(t);
  const preview = await readyPreview();
  const slider = document.querySelector('input[aria-label="24 小时时间滑杆"]');
  await settle(() => setControl(slider, 720));
  const day = preview.plan.instant, requests = groundRequests.length;
  const fields = ["经度", "纬度", "方位角", "俯仰角", "焦距", "离地高度"].map(value);
  await settle(() => {
    setControl(slider, 1020);
    setControl(slider, 0);
  });
  const night = preview.plan.instant;
  assert.notEqual(night, day);
  assert.equal(Date.parse(night), Date.parse("2026-11-03T15:00:00Z"));
  assert.ok(document.querySelector(".preview-lighting").textContent.includes("夜间"));
  assert.equal(groundRequests.length, requests);
  await chooseTimeZone("America/New_York");
  assert.equal(preview.plan.instant, night);
  assert.deepEqual(["经度", "纬度", "方位角", "俯仰角", "焦距", "离地高度"].map(value), fields);
  await settle(() => document.querySelector('[aria-label="对调地图与预览位置"]').click());
  assert.equal(await readyPreview(), preview);
  assert.equal(preview.plan.instant, night);
});

test("月光随日期变化；隐藏月亮只去掉月面，读数与预览仍计入月光", async (t) => {
  await workspace(t);const preview=await readyPreview(),requests=groundRequests.length;
  await setShootingDateTime('2026-11-25T00:00');
  assert.ok(document.querySelector('.preview-moonlight').textContent.includes('100%'));
  await settle(()=>document.querySelector('input[aria-label="显示月亮"]').click());
  assert.equal(preview.plan.layers.moon,false);
  assert.ok(document.querySelector('[data-body-status="moon"]').textContent.includes('已关闭'));
  assert.ok(document.querySelector('.preview-moonlight').textContent.includes('100%'));
  assert.equal(currentPreview(),preview);assert.equal(groundRequests.length,requests);
});

test("日月开关、主动朝向与状态联动，关闭太阳不改变机位或镜头", async (t) => {
  const style = document.createElement("style");
  // The global styles in cascade order, as src/styles/index.css imports them.
  const index = new URL("../../src/styles/index.css", import.meta.url);
  style.textContent = [...readFileSync(index, "utf8").matchAll(/@import "(.+?)";/g)]
    .map(([, file]) => readFileSync(new URL(file, index), "utf8")).join("\n");
  document.head.append(style);
  t.after(() => style.remove());
  await workspace(t);
  const preview = await readyPreview();
  const toggleStyle = dom.window.getComputedStyle(document.querySelector('input[aria-label="显示太阳"]'));
  assert.ok(parseFloat(toggleStyle.width) <= 40);
  assert.ok(parseFloat(toggleStyle.height) <= 20 && !(parseFloat(toggleStyle.minHeight) > 20), "layer switches must not inherit text-field sizing");
  const slider = document.querySelector('input[aria-label="24 小时时间滑杆"]');
  await settle(() => setControl(slider, 720));
  const fields = ["经度", "纬度", "焦距", "离地高度"].map(value);
  const time = shootingDateTime();
  assert.ok(document.querySelector('[data-body-status="sun"]').textContent.includes("视场外"));
  await settle(() => document.querySelector('button[aria-label="朝向太阳"]').click());
  assert.ok(document.querySelector('[data-body-status="sun"]').textContent.includes("未被地形遮挡"));
  const aim = ["方位角", "俯仰角"].map(value), requests = groundRequests.length;
  await settle(() => document.querySelector('input[aria-label="显示太阳"]').click());
  assert.ok(document.querySelector('[data-body-status="sun"]').textContent.includes("已关闭"));
  assert.equal(preview.plan.layers.sun, false);
  assert.equal(document.querySelector('input[aria-label="显示月亮"]').checked, true);
  assert.deepEqual(["方位角", "俯仰角"].map(value), aim);
  assert.equal(groundRequests.length, requests);
  assert.deepEqual(["经度", "纬度", "焦距", "离地高度"].map(value), fields);
  assert.equal(shootingDateTime(), time);
  await settle(() => document.querySelector('[aria-label="对调地图与预览位置"]').click());
  await readyPreview();
  assert.equal(document.querySelector('input[aria-label="显示太阳"]').checked, false);
  assert.equal(document.querySelector('input[aria-label="显示月亮"]').checked, true);
  await settle(() => setControl(slider, 1020));
  assert.ok(document.querySelector('[data-body-status="moon"]').textContent.includes("地平线下"));
  assert.equal(document.querySelector('button[aria-label="朝向月亮"]').disabled, true);
});

test("画外日月显示各自箭头，关闭或朝向入画后消失，地平线下不显示",async(t)=>{
  await workspace(t);await readyPreview();
  const slider=document.querySelector('input[aria-label="24 小时时间滑杆"]');
  await settle(()=>setControl(slider,720));
  assert.equal(document.querySelectorAll('[data-body-direction]').length,2);
  assert.ok(document.querySelector('[data-body-direction="sun"]').getAttribute('aria-label').includes('左上方'));
  const fields=['经度','纬度','焦距','离地高度'].map(value),requests=groundRequests.length;
  await settle(()=>document.querySelector('input[aria-label="显示月亮"]').click());
  assert.equal(document.querySelector('[data-body-direction="moon"]') === null, true);
  await settle(()=>document.querySelector('button[aria-label="朝向太阳"]').click());
  assert.equal(document.querySelector('[data-body-direction="sun"]') === null, true);
  assert.deepEqual(['经度','纬度','焦距','离地高度'].map(value),fields);
  assert.equal(groundRequests.length,requests);
  await settle(()=>setControl(slider,1020));
  assert.equal(document.querySelectorAll('[data-body-direction]').length,0);
});

test("靠近日月的箭头并排，转身后指向后方",async(t)=>{
  await workspace(t);await readyPreview();
  await setShootingDateTime('2026-11-09T12:00');
  const groups=document.querySelectorAll('.celestial-direction-group');
  assert.equal(groups.length,1);assert.equal(groups[0].querySelectorAll('[data-body-direction]').length,2);
  const previous=document.querySelector('[data-body-direction="sun"] svg').style.transform;
  await settle(()=>setControl(input('方位角'),0));
  await settle(()=>setControl(input('俯仰角'),0));
  assert.ok(document.querySelector('[data-body-direction="sun"]').getAttribute('aria-label').includes('后方'));
  assert.notEqual(document.querySelector('[data-body-direction="sun"] svg').style.transform,previous);
});

test("折射修改传给预览并更新日月视高度，日月遮挡随山脊、等待与失败变化", async (t) => {
  await workspace(t);const preview=await readyPreview();
  // An hour before sunset the Sun is low enough for refraction to show in the readout.
  await setShootingDateTime('2026-11-04T16:00');
  await settle(()=>document.querySelector('button[aria-label="朝向太阳"]').click());
  const status=()=>document.querySelector('[data-body-status="sun"]').textContent;
  const altitude=()=>Number(/视 ([\d.]+)/.exec(status())[1]);
  const lifted=altitude(),requests=groundRequests.length;
  const before=["经度","纬度","方位角","俯仰角","焦距"].map(value);
  await settle(()=>setControl(document.querySelector('select[aria-label="大气折射模型"]'),'none'));
  assert.equal(preview.plan.refraction,'none');assert.ok(lifted-altitude()>0.03,`${lifted} ${altitude()}`);
  assert.equal(groundRequests.length,requests);
  assert.deepEqual(["经度","纬度","方位角","俯仰角","焦距"].map(value),before);
  await settle(()=>preview.set({horizon:{phase:'waiting'}}));assert.ok(status().includes('遮挡待测'));
  await settle(()=>preview.set({horizon:{phase:'ready',skyline:ridge(altitude())}}));assert.ok(status().includes('部分山体遮挡'));
  await settle(()=>preview.set({horizon:{skyline:ridge(altitude()+1)}}));assert.match(status(),/(?<!部分)山体遮挡/);
  await settle(()=>preview.set({horizon:{skyline:ridge(0)}}));assert.ok(status().includes('未被地形遮挡'));
  await settle(()=>document.querySelector('[aria-label="对调地图与预览位置"]').click());
  assert.equal(await readyPreview(),preview);
  assert.equal(document.querySelector('select[aria-label="大气折射模型"]').value,'none');
  await settle(()=>preview.set({horizon:{phase:'error'}}));assert.ok(status().includes('遮挡未知'));
});

test("地形高程失败允许重试，并释放旧预览实例、保留拍摄计划", async (t) => {
  await workspace(t, async () => {
    throw new Error("test elevation offline");
  });
  const old = await waitUntil(() =>
    document.querySelector(".terrain-feedback-error") ? currentPreview() : null,
  );
  const longitude = value("经度"),
    focal = value("焦距");
  assert.equal(
    document.querySelector(".terrain-canvas").dataset.ready,
    "false",
  );
  await settle(()=>setControl(document.querySelector('input[aria-label="24 小时时间滑杆"]'),720));
  await settle(()=>document.querySelector('button[aria-label="朝向太阳"]').click());
  assert.ok(document.querySelector('[data-body-status="sun"]').textContent.includes('遮挡未知'));
  stubs.groundResponse = async () => ({ height: 2500, zoom: 12 });
  await settle(() => button("重试预览").click());
  const restored = await readyPreview();
  assert.notEqual(restored, old);
  assert.equal(old.disposed, true);
  assert.match(document.querySelector(".ground-elevation").textContent, /2500\.0/);
  assert.equal(value("经度"), longitude);
  assert.equal(value("焦距"), focal);
  assert.ok(document.querySelector('[data-body-status="sun"]').textContent.includes('未被地形遮挡'));
});

test("切换机位取消过期高程请求；等待新高程时保留旧画面并标记未就绪", async (t) => {
  const pending = [];
  await workspace(
    t,
    (point, signal) =>
      new Promise((resolve) => pending.push({ point, signal, resolve })),
  );
  await waitUntil(() => pending.length === 1);
  await settle(() => setControl(input("经度"), 139));
  await waitUntil(() => pending.length === 2);
  assert.equal(pending[0].signal.aborted, true);
  await settle(() => pending[0].resolve({ height: 9000, zoom: 12 }));
  assert.equal(
    document.querySelector(".terrain-canvas").dataset.ready,
    "false",
  );
  await settle(() => pending[1].resolve({ height: 1100, zoom: 12 }));
  const preview = await readyPreview();
  assert.equal(preview.plan.longitude, 139);
  assert.match(document.querySelector(".ground-elevation").textContent, /1100\.0/);
  await settle(() => setControl(input("经度"), 140));
  assert.equal(
    document.querySelector(".terrain-canvas").dataset.ready,
    "false",
  );
  await waitUntil(() => pending.length === 3);
  await settle(() => pending[2].resolve({ height: 1200, zoom: 12 }));
  await readyPreview();
  assert.equal(currentPreview(), preview);
  assert.equal(preview.plan.longitude, 140);
  assert.match(document.querySelector(".ground-elevation").textContent, /1200\.0/);
});
