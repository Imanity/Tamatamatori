import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement, act } from 'react';
import { initialPlan } from '../../src/domain/core/plan.ts';
import { shotFromPlan } from '../../src/domain/shots/shot.ts';
process.env.TMT_UI_MODE = 'sites';
const h = await import('./harness.mjs');
const old = { id: 'old', createdAt: '2026-12-09T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z', shot: shotFromPlan(initialPlan, '浏览器旧机位') };

test('Sites 云端 UI：不用旧浏览器库替代云端；写入成功才更新，故障只读，未登录清空个人列表', async t => {
  const native = globalThis.fetch; t.after(() => { globalThis.fetch = native; });
  let user = { id: 'A' }, data = { version: 1, revision: 0, shots: [] }, failure = false;
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(url, '/api/shots');
    if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
    if (failure) return Response.json({ error: '暂不可用' }, { status: 503 });
    if (options.method === 'PUT') {
      assert.equal(options.headers['X-Tamatamatori-Account'], user.id);
      const next = JSON.parse(options.body); assert.equal(next.revision, data.revision); data = { ...next, revision: next.revision + 1 };
    }
    return Response.json({ ...data, user });
  };
  window.localStorage.clear(); window.localStorage.setItem('tamatamatori.shots.v1', JSON.stringify({ version: 1, shots: [old] }));
  const original = window.localStorage.getItem('tamatamatori.shots.v1');
  const { useShotLibrary } = await h.appModule('/src/ui/shots/useShotLibrary.ts');
  let store;
  function Probe() { store = useShotLibrary(); return createElement('span', null, store.library.shots.length); }
  const host = document.createElement('div'); document.body.append(host); const root = h.createRoot(host);
  await act(async () => root.render(createElement(Probe))); t.after(async () => { await act(async () => root.unmount()); host.remove(); });
  await h.waitUntil(() => store.writable); assert.equal(store.library.shots.length, 0);
  await act(async () => { await store.saveNew(shotFromPlan(initialPlan, '云端机位')); });
  assert.equal(store.library.shots.length, 1); assert.equal(window.localStorage.getItem('tamatamatori.shots.v1'), original);
  failure = true;
  await act(async () => { assert.equal(await store.saveNew(shotFromPlan(initialPlan, '不能假保存')), null); });
  assert.equal(store.library.shots.length, 1); assert.equal(store.writable, false);
  assert.equal(window.localStorage.getItem('tamatamatori.shots.v1'), original);
  await act(async () => window.dispatchEvent(new window.CustomEvent('tamatamatori:account', { detail: 'B' })));
  assert.equal(store.library.shots.length, 0, 'account change clears cached personal shots even if the new read fails');
  failure = false; user = null;
  await act(async () => store.refresh()); await h.waitUntil(() => store.library.shots.length === 0);
  assert.equal(store.writable, false);
  user = { id: 'B' }; data = { version: 1, revision: 0, shots: [] };
  await act(async () => store.refresh()); await h.waitUntil(() => store.writable);
  assert.equal(store.library.shots.length, 0);
});

test('Sites 浏览器库迁移：先预览再原子合并，重复 id 去重，旧库始终保留', async t => {
  const native = globalThis.fetch; t.after(() => { globalThis.fetch = native; });
  let data = { version: 1, revision: 0, shots: [] }, writes = 0;
  globalThis.fetch = async (_url, options = {}) => {
    if (options.method === 'PUT') { writes++; const body = JSON.parse(options.body); data = { ...body, revision: body.revision + 1 }; }
    return Response.json({ ...data, user: { id: 'migration-user' } });
  };
  const raw = JSON.stringify({ version: 1, shots: [old, old] }); window.localStorage.setItem('tamatamatori.shots.v1', raw);
  const { useShotLibrary } = await h.appModule('/src/ui/shots/useShotLibrary.ts');
  const { LibraryTransfer } = await h.appModule('/src/ui/shots/LibraryTransfer.tsx');
  let store;
  function Probe() { store = useShotLibrary(); return createElement(LibraryTransfer, { store }); }
  const host = document.createElement('div'); document.body.append(host); const root = h.createRoot(host);
  await act(async () => root.render(createElement(Probe))); t.after(async () => { await act(async () => root.unmount()); host.remove(); });
  await h.waitUntil(() => store.writable);
  const button = name => [...host.querySelectorAll('button')].find(b => b.textContent === name);
  await act(async () => button('合并此浏览器的机位').click());
  assert.equal(writes, 0); assert.equal(host.querySelector('dialog').open, true);
  await act(async () => button('合并导入').click()); await h.waitUntil(() => store.library.shots.length === 1);
  assert.equal(window.localStorage.getItem('tamatamatori.shots.v1'), raw);
  await act(async () => button('合并此浏览器的机位').click());
  await act(async () => button('合并导入').click());
  assert.equal(store.library.shots.length, 1); assert.equal(window.localStorage.getItem('tamatamatori.shots.v1'), raw);
});
