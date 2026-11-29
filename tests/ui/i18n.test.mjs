import test from 'node:test';
import assert from 'node:assert/strict';
import { act } from 'react';
import { workspace, readyTerrain, settle, setControl, appModule, saveShotAs, openShots, dom, groundRequests, camera, input, terrainMap } from './harness.mjs';

test('三语切换更新控件、无障碍名称和文档语言，保留相机、机位名称与地图实例', async context => {
  await workspace(context);
  const preview = await readyTerrain();
  await saveShotAs('地图');
  const originalPosition = camera().getLngLat();
  const originalRequests = groundRequests.length;
  const originalDate = document.querySelector('input[type="date"]').value;
  const originalTime = document.querySelector('input[type="time"]').value;
  const locale = await appModule('/src/domain/i18n/locale.ts');
  context.after(async () => { await act(async () => locale.setLocale('zh-CN')); });
  const choose = async value => {
    await act(async () => setControl(document.querySelector('.language-control select'), value));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 40)); });
    await settle();
  };
  await choose('en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(document.querySelector('.panel-preview h2').textContent, 'Camera preview');
  assert.ok(input('Focal length'));
  assert.ok(document.querySelector('[aria-label="Show Sun"]'));
  assert.equal(document.querySelector('.shot-button-label').textContent, '地图');
  assert.equal(dom.window.localStorage.getItem('tamatamatori.language'), 'en');
  await openShots();
  assert.ok(document.querySelector('.shot-panel').textContent.includes('地图'));
  await choose('ja');
  assert.equal(document.documentElement.lang, 'ja');
  assert.equal(document.querySelector('.panel-preview h2').textContent, '撮影プレビュー');
  assert.ok(input('焦点距離'));
  assert.equal(document.querySelector('.shot-button-label').textContent, '地图');
  assert.deepEqual(camera().getLngLat(), originalPosition);
  assert.equal(groundRequests.length, originalRequests);
  assert.equal(terrainMap(), preview);
  assert.equal(document.querySelector('input[type="date"]').value, originalDate);
  assert.equal(document.querySelector('input[type="time"]').value, originalTime);
});

test('语言记忆优先于浏览器偏好，存储不可用仍可得到支持的语言', async () => {
  const { readLanguage } = await appModule('/src/ui/common/Language.tsx');
  assert.equal(readLanguage({ getItem: () => 'ja' }, ['en-US']), 'ja');
  assert.equal(readLanguage({ getItem: () => 'bad' }, ['en-US']), 'en');
  assert.equal(readLanguage({ getItem: () => { throw new Error('blocked'); } }, ['ja-JP']), 'ja');
});
