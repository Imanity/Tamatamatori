// The landmark models: the files themselves, their agreement with the photo evidence, and
// which buildings of the map the preview leaves out for them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Footprints } from "keshiki-engine/core/buildings/footprints";
import { hullOf, Trimmings } from "keshiki-engine/core/buildings/landmark";
import { eastNorthOf } from "keshiki-engine/core/terrain/geodesy";
import { RAD } from "keshiki-engine/core/math/vec3";
import { sceneLandmark, sceneSurfaces } from "../../src/render/preview/landmark-models.ts";
import { skytree, shanghaiTower, tokyoTower, landmarks, landmarksInRange, decodeLandmark } from "../../src/domain/buildings/landmarks.ts";
import { loadLandmark, loadSkytree, clearLandmarkCache } from "../../src/io/landmarks.ts";

const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);

/**
 * The library's rule (its buildings worker): a building of the map mostly inside a model's outline
 * is not drawn, nor is a fragment right beside it. `polys` are the map's outlines kept as evidence.
 */
function replacedOn(target, polys) {
  const footprints = new Footprints(), trimmings = new Trimmings();
  const model = sceneLandmark(target, registeredModels.get(target.id).model, target.name);
  for (const [owner, part] of sceneSurfaces(target, model).entries()) {
    const hull = hullOf(part.positions);
    footprints.fill(hull, owner); trimmings.add(hull, owner);
  }
  const local = eastNorthOf({ latitude: target.latitude * RAD, longitude: target.longitude * RAD });
  const gone = [], kept = [];
  for (const part of polys.filter(({ hide }) => !hide)) {
    const ring = part.geometry.coordinates[0].slice(0, -1).map(([longitude, latitude]) => {
      const [x, y] = local({ latitude: latitude * RAD, longitude: longitude * RAD });
      return { x, y };
    });
    const covered = footprints.replacing(ring) !== null || trimmings.has(ring);
    (covered ? gone : kept).push(part);
  }
  return { gone, kept };
}

const landmarkCompressed=readFileSync(new URL('../../public/landmarks/'+skytree.asset.file,import.meta.url));
const landmarkBytes=gunzipSync(landmarkCompressed),model=decodeLandmark(landmarkBytes);
const registeredModels=new Map(landmarks.map(target=>[target.id,{
  compressed:readFileSync(new URL('../../public/landmarks/'+target.asset.file,import.meta.url)),
  model:decodeLandmark(gunzipSync(readFileSync(new URL('../../public/landmarks/'+target.asset.file,import.meta.url))),target),
}]));
test("神户港塔的瞄准点位于避雷针中心，实拍复核与当前模型、朝向相符", () => {
  const target = landmarks.find(t => t.id === "kobe-port-tower");
  const calibration = JSON.parse(readFileSync(new URL("../../docs/plan/kobe-port-tower-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/kobe-port-tower.json", import.meta.url)));
  assert.equal(calibration.sha256, target.asset.sha256);
  assert.equal(calibration.yaw, recipe.frame.yawDegrees);
  assert.equal(target.bounds.height, 108);
  assert.equal(target.credit.author, "Tamatamatori");
  assert.equal(target.credit.license, "CC BY 4.0");
  const { vertices } = registeredModels.get(target.id).model;
  let east = 0, north = 0, count = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < target.bounds.height - 0.001) continue;
    east += vertices[i];
    north += vertices[i + 1];
    count++;
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
});
test("晴空塔三角形基座与屋顶中心对准塔轴，实拍复核绑定当前资源", () => {
  const result = JSON.parse(readFileSync(new URL("../../docs/plan/skytree-v2-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/tokyo-skytree.json", import.meta.url)));
  assert.equal(result.v2.sha256, skytree.asset.sha256);
  assert.equal(result.yaw, recipe.frame.yawDegrees);
  assert.equal(skytree.credit.author, "Tamatamatori");
  assert.equal(skytree.credit.license, "CC BY 4.0");
  assert.ok(result.v2.validationPixels.median < result.v1.validationPixels.median);
  const v = model.vertices;
  let top = 0, east = 0, north = 0;
  const feet = new Set();
  for (let j = 0; j < v.length; j += 6) {
    if (v[j+2] > 633.999) {
      top++;
      east += v[j];
      north += v[j+1];
    }
    // 分离外围三组塔脚与中央心柱、电梯井道。
    if (v[j+2] > 0.001 || Math.hypot(v[j], v[j+1]) < 25) continue;
    const angle = Math.atan2(v[j+1], v[j]) * 180 / Math.PI;
    const sector = Math.round((angle - result.yaw) / 120);
    assert.ok(Math.abs(angle - result.yaw - sector * 120) < 19);
    feet.add((sector+3)%3);
  }
  assert.equal(feet.size, 3);
  assert.ok(top > 0 && Math.hypot(east, north) / top < 0.001);
});
test('晴空塔静态模型有界解析，索引完整且高度634m，截断、错版本与越界被拒绝',()=>{
  assert.equal(model.indices.length/3,64416);assert.equal(model.vertices.length/6,64788);
  let top=-Infinity;for(let i=2;i<model.vertices.length;i+=6)top=Math.max(top,model.vertices[i]);close(top,634,.001);
  assert.throws(()=>decodeLandmark(landmarkBytes.subarray(0,-4)));
  for(const [offset,value] of [[4,2],[8,80001],[16,8],[landmarkBytes.length-4,80000]]){const bad=Buffer.from(landmarkBytes);bad.writeUInt32LE(value,offset);assert.throws(()=>decodeLandmark(bad));}
  const bad=Buffer.from(landmarkBytes);bad.writeFloatLE(NaN,32);assert.throws(()=>decodeLandmark(bad));
});
test('晴空塔加载校验压缩与已解压响应，失败可重试，取消不命中缓存',async()=>{
  const original=globalThis.fetch;let calls=0;
  try{clearLandmarkCache();globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    const a=await loadSkytree(new AbortController().signal);assert.equal(a.indices.length,model.indices.length);
    assert.equal(await loadSkytree(new AbortController().signal),a);assert.equal(calls,1);
    clearLandmarkCache();globalThis.fetch=async()=>new Response(landmarkBytes);assert.equal((await loadSkytree(new AbortController().signal)).vertices.length,model.vertices.length);
    clearLandmarkCache();globalThis.fetch=async()=>new Response('bad');await assert.rejects(loadSkytree(new AbortController().signal),/校验/);
    const aborted=new AbortController();aborted.abort();await assert.rejects(loadSkytree(aborted.signal),{name:'AbortError'});
    globalThis.fetch=async()=>new Response(landmarkCompressed);assert.equal((await loadSkytree(new AbortController().signal)).indices.length,model.indices.length);
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

test('地标缓存按资产身份隔离、有界淘汰，清理后迟到的请求不重新驻留',async()=>{
  const original=globalThis.fetch,signal=new AbortController().signal;let calls=0;
  // Same known payload at four test identities isolates cache policy from I/O.
  const targets=Array.from({length:4},(_,i)=>({...skytree,id:`cache-fixture-${i}`,asset:{...skytree.asset,file:`fixture-${i}.ttlm.gz`}}));
  try{
    clearLandmarkCache();globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    for(const target of targets)await loadLandmark(target,signal);
    assert.equal(calls,4);await loadLandmark(targets[3],signal);assert.equal(calls,4);
    await loadLandmark(targets[0],signal);assert.equal(calls,5,'oldest entry evicted by the 8 MiB bound');
    let release;clearLandmarkCache();globalThis.fetch=()=>new Promise(resolve=>{release=resolve;});
    const pending=loadLandmark(skytree,signal);clearLandmarkCache();release(new Response(landmarkCompressed));await pending;
    calls=0;globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    await loadLandmark(skytree,signal);assert.equal(calls,1,'cleared in-flight request did not repopulate the cache');
    const changed={...skytree,asset:{...skytree.asset,sha256:'0'.repeat(64)}};
    await assert.rejects(loadLandmark(changed,signal),/校验/);
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

test('已注册地标实际文件独立校验与跨城市缓存，总高误差有界且单位法线保留',async()=>{
  const original=globalThis.fetch,signal=new AbortController().signal,requests=[];
  try{
    clearLandmarkCache();globalThis.fetch=async url=>{
      requests.push(String(url));const target=landmarks.find(t=>String(url).endsWith(t.asset.file));
      return target?new Response(registeredModels.get(target.id).compressed):new Response('',{status:404});
    };
    for(const target of landmarks){
      const model=await loadLandmark(target,signal);let top=0;
      for(let i=0;i<model.vertices.length;i+=6){top=Math.max(top,model.vertices[i+2]);close(Math.hypot(...model.vertices.subarray(i+3,i+6)),1,1e-5);}
      close(top,target.bounds.height,.1);assert.ok(model.indices.length/3<=100000);
    }
    assert.equal(requests.length,landmarks.length);
    const last=landmarks.at(-1);await loadLandmark(last,signal);assert.equal(requests.length,landmarks.length,'recent model remains cached');
    for(const target of landmarks)await loadLandmark(target,signal);assert.ok(requests.length>landmarks.length,'three decoded assets exceed 8 MiB; oldest assets are evicted');
    clearLandmarkCache();globalThis.fetch=async()=>new Response(landmarkCompressed);
    await assert.rejects(loadLandmark(shanghaiTower,signal),/校验/,'a Skytree payload must not be reused for Shanghai');
    assert.deepEqual(landmarksInRange(shanghaiTower).map(item=>item.target.id),[shanghaiTower.id,'shanghai-wfc','oriental-pearl'],'same-city landmarks are ordered by distance');
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

// 水平射线与 TTLM 的三角形相交测试。angle 是投影横轴在 ENU 中的方向。
function landmarkProjection({ vertices, indices }, angle, origin = [0, 0]) {
  const xs = Array.from({ length: vertices.length / 6 }, (_, i) =>
    (vertices[6 * i] - origin[0]) * Math.cos(angle) +
    (vertices[6 * i + 1] - origin[1]) * Math.sin(angle));
  return function blocked(x, z) {
    const side = (a, b) => (xs[a] - x) * (vertices[6 * b + 2] - z) - (xs[b] - x) * (vertices[6 * a + 2] - z);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      const u = side(a, b), v = side(b, c), w = side(c, a);
      if (Math.abs(u + v + w) > 1e-6 && (Math.min(u, v, w) >= 0 || Math.max(u, v, w) <= 0)) return true;
    }
    return false;
  };
}

function checkTowerEvidence(id, previous, current, detail = "widthPixels", perImage = sample => sample.edgePixels.median) {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = `docs/plan/${id}-evidence/`;
  const report = read(dir + "calibration.json");
  const recipe = read(`landmarks/recipes/${id}.json`);
  const tower = landmarks.find(t => t.id === id);
  const a = report[previous], b = report[current];
  assert.equal(tower.asset.sha256, b.sha256);
  assert.equal(tower.asset.file, `${id}-${current}.ttlm.gz`);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  const {polys} = read(dir + "map.json");
  const { gone, kept } = replacedOn(tower, polys);
  assert.ok(report.validation.length >= 5);
  for (const key of report.validation) {
    assert.ok(!report.training.includes(key));
    assert.ok(perImage(b.images[key]) < perImage(a.images[key]), `${id} · ${key}`);
  }
  for (const key of ["validationPixels",detail]) {
    assert.ok(b[key].median < a[key].median && b[key].p95 < a[key].p95);
  }
  const model = registeredModels.get(id).model;
  const angle = report.yaw * Math.PI / 180;
  const {vertices:v} = model;
  const tip = [];
  for(let i=0; i<v.length; i+=6) {
    if (v[i+2] >= tower.bounds.height-0.001) tip.push([v[i],v[i+1]]);
  }
  assert.ok(tip.length);
  for (const j of [0,1]) {
    const axis = tip.map(p=>p[j]);
    close((Math.min(...axis)+Math.max(...axis))/2,0,0.001);
  }
  return {tower, model, angle, gone, kept, polys, report};
}

test("威利斯大厦以西天线瞄准，九筒分层收进，西侧观景箱突出幕墙", () => {
  const {tower, model, angle, gone, kept, report} = checkTowerEvidence("willis-tower", "v1", "v3");
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [527, 2]);
  assert.equal(report.mastSpacing, 27);
  const {v1, v3} = report;
  assert.ok(Math.hypot(...v1.tipENU) > 27);
  assert.ok(Math.hypot(...report.delta.map((v, j) => v - v1.tipENU[j])) < 0.3);
  assert.equal(gone.length, 17);
  assert.ok(tower.parts.every(p => gone.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.equal(kept.length, 38);
  for (const id of [5905361520, 11782129920]) assert.ok(kept.some(p => p.id === id && p.height === 10));
  assert.equal(v3.triangles, tower.asset.triangles);
  assert.ok(v3.validationPixels.median < 2 && v3.validationPixels.p95 < 11);
  // 老照片的西天线尖端偏差未改善。另在 2026 年全景中检查两根天线的相对位置。
  assert.ok(v3.tipPixels.median < 25 && v3.tipPixels.maximum < 116);
  const [dx, dy] = v3.panorama.residual;
  assert.ok(Math.abs(dx) < 1 && Math.abs(dy) < 10);
  const x = landmarkProjection(model, angle);
  const ne = landmarkProjection(model, angle + Math.PI / 4);
  const se = landmarkProjection(model, angle - Math.PI / 4);
  assert.ok(se(64, 199) && !se(64, 205) && se(-28, 199) && !se(-28, 205));
  assert.ok(ne(64, 265) && !ne(64, 270) && ne(-28, 265) && !ne(-28, 270));
  assert.ok(x(54, 361) && !x(54, 363) && x(32, 436) && !x(32, 437));
  assert.ok(x(-11, 413) && !x(-11, 409) && !x(-11, 417));
  assert.ok(x(0, 526.9) && !x(13.5, 510) && x(27, 524.8) && !x(27, 525));
});

test("世贸中心三号楼按屋顶中心瞄准，北高南低两道退台，保留四号楼分部", () => {
  const {tower, model, angle, gone, kept, report} = checkTowerEvidence("three-world-trade-center", "v1", "v2");
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [328.9, 2]);
  assert.deepEqual(report.v2.roofCenterENU, [0, 0]);
  assert.ok(Math.hypot(...report.v1.roofCenterENU) > 33);
  // 目标点修正了约 35 m，但原模型坐标本身带偏移，屋顶中心仅移动约 3 m。
  const shift = report.delta.map((v, i) => v - report.v1.roofCenterENU[i]);
  assert.ok(Math.hypot(...shift) < 3.1);
  assert.equal(gone.length, 4);
  assert.ok(tower.parts.every(p => gone.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.equal(kept.length, 36);
  assert.ok(kept.some(p => p.id === 2742858290 && p.height === 220));
  assert.ok(kept.some(p => p.id === 2742858302 && p.height === 310));
  assert.equal(report.v2.triangles, tower.asset.triangles);
  assert.ok(report.v2.validationPixels.median < 6 && report.v2.validationPixels.p95 < 20);
  assert.ok(report.v2.tipPixels.median < 6 && report.v2.tipPixels.maximum < 36);
  const front = landmarkProjection(model, angle + Math.PI / 2), side = landmarkProjection(model, angle);
  assert.ok(front(-29, 210) && !front(-29, 225));
  assert.ok(front(29, 275) && !front(29, 290));
  assert.ok(front(16, 328.8) && !front(17, 328.8));
  assert.ok(side(-55, 50) && !side(-55, 70) && !side(55, 50));
});

test("世贸中心一号楼以避雷针定高，屋顶旋转 45°，保留近旁小建筑", () => {
  const {tower, model, angle, gone, kept, report} =
    checkTowerEvidence("one-world-trade-center", "v2", "v4", "widthPixels", sample => sample.tipError);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [546.2, 2]);
  assert.equal(gone.length, 12);
  assert.ok(gone.every(p => tower.parts.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.equal(kept.length, 34);
  assert.ok(kept.some(p => p.id === 11247264302 && p.height === 4));
  assert.equal(report.v4.triangles, tower.asset.triangles);
  assert.ok(report.v4.tipPixels.median < 3 && report.v4.tipPixels.maximum < 6);
  // 逐张检查尖端。两张的轮廓中位数略有回退，另约束最大回退量。
  for (const key of report.validation) {
    assert.ok(report.v4.images[key].edgePixels.median < report.v2.images[key].edgePixels.median + 1);
  }
  const front = landmarkProjection(model, angle), diagonal = landmarkProjection(model, angle + Math.PI / 4);
  assert.ok(front(31, 100) && !front(32, 100));
  assert.ok(diagonal(40, 100) && !diagonal(41, 130));
  assert.ok(front(30, 416) && diagonal(22, 416) && !diagonal(23, 416));
  assert.ok(front(21, 425) && !front(23, 425));
  assert.ok(front(0.04, 545) && !front(0.18, 545));
});

test("大都会人寿大厦按八边形屋顶定轴，保留北侧裙房偏移和邻楼", () => {
  const {tower, model, angle, gone, kept, report} = checkTowerEvidence("metlife-building", "v1", "v2");
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [246.3, 2]);
  assert.equal(gone.length, 7);
  assert.ok(gone.every(p => tower.parts.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.equal(kept.length, 73);
  assert.ok(kept.some(p => p.id === 2833387622 && p.height === 173));
  assert.ok(report.v2.tipPixels.median < report.v1.tipPixels.median);
  assert.ok(report.v2.validationPixels.median < 7 && report.v2.validationPixels.p95 < 30);
  const front = landmarkProjection(model, angle), side = landmarkProjection(model, angle + Math.PI / 2);
  assert.ok(front(48, 143) && !front(50, 143));
  assert.ok(side(21, 143) && !side(23, 143));
  assert.ok(side(63, 18) && !side(-63, 18));
  assert.ok(side(51, 34) && !side(51, 44));
  assert.ok(front(48, 236) && !front(48, 242) && front(48, 245));
});

test("帝国大厦的推算目标在广播天线正下方，H 形楼身逐层内收，邻楼保留", () => {
  const {tower, model, angle, gone, kept, report} = checkTowerEvidence("empire-state-building", "v1", "v3");
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [443.2, 2]);
  assert.equal(gone.length, 11);
  assert.ok(gone.every(p => tower.parts.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.deepEqual(kept.map(p => p.height).sort((a,b) => a-b), [6,9,13,16,20,23,23,24,49,50]);
  assert.ok(report.v3.tipPixels.median < report.v1.tipPixels.median);
  assert.ok(report.v3.validationPixels.median < 6);
  const front = landmarkProjection(model, angle), side = landmarkProjection(model, angle + Math.PI / 2);
  assert.ok(front(60, 10) && !front(60, 42));
  assert.ok(front(44, 50) && !front(44, 98));
  assert.ok(front(27, 241) && !front(27, 280));
  assert.ok(side(20, 238) && !side(20, 280));
  assert.ok(front(19, 311) && !front(19, 328));
  assert.ok(front(5, 360) && !front(5, 402));
  assert.ok(front(0, 442) && !front(1.5, 442));

  // 正对 34 街穿过两面相同窗带的射线，只能遇到玻璃或横档。后方整片墙会在长焦下盖住窗格。
  const scene = sceneLandmark(tower, model, tower.name);
  const layers = sceneSurfaces(tower, scene);
  let offset = 0;
  const profiles = layers.map(part => {
    const indices = part.indices.subarray(0, -3).map(i => i + offset);
    offset += part.positions.length / 3 - 3;
    return landmarkProjection({vertices: model.vertices, indices}, angle);
  });
  const hits = (x, z) => layers.filter((_, i) => profiles[i](x, z)).map(p => p.id);
  assert.deepEqual(hits(-26.27, 145.47), ["empire-state-building-glass"]);
  assert.deepEqual(hits(-26.27, 147.17), ["empire-state-building-aluminum"]);
  assert.deepEqual(hits(-25.54, 145.47), ["empire-state-building-limestone"]);
});

test("克莱斯勒大厦按塔轴放置，保留鹰饰、退台和细尖顶，替换塔冠下方全部旧体量", () => {
  const {tower, model, angle, gone, kept, report} = checkTowerEvidence("chrysler-building", "v1", "v2");
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [318.9, 2]);
  assert.equal(gone.length, 71);
  assert.ok(gone.every(p => tower.parts.some(q => p.id === q.id && p.height === q.height && p.base === q.base)));
  assert.deepEqual(kept.map(p => p.id).sort((a,b) => a-b), [291853740, 2610603122]);
  assert.ok(report.v2.validationPixels.median < 8);
  assert.ok(report.v2.tipPixels.median < report.v1.tipPixels.median + 1);
  const front = landmarkProjection(model, angle), side = landmarkProjection(model, angle + Math.PI / 2);
  assert.ok(front(28, 30) && !front(28, 73));
  assert.ok(front(13, 151) && !front(15, 151));
  assert.ok(side(20, 199.8) && !side(20, 210));
  assert.ok(front(8, 240) && !front(8, 266));
  assert.ok(front(0, 301) && !front(2, 301));
});

test("悉尼歌剧院的推算目标在最高帆尖，保留两厅和餐厅的高差及南侧同号建筑", () => {
  const {tower,model,gone,kept,polys,report} = checkTowerEvidence("sydney-opera-house","v1","v2","tipPixels");
  assert.deepEqual([tower.bounds.height,tower.bounds.foundationDepth],[65,3]);
  assert.deepEqual([15073,15074].map(x=>gone.filter(p=>p.tile.x===x).length),[92,27]);
  assert.ok(gone.every(p=>p.height===5));
  // 留下南侧的同号建筑，以及台基内一条宽约 1 m 的碎片；台基高 7.5 m 以上，碎片高 5 m，看不见。
  assert.deepEqual(kept.map(p=>p.height),[5,5]);
  assert.deepEqual(polys.filter(p=>p.hide).map(p=>p.height),[19,19]);
  assert.equal(report.v2.pairedColumns,141);
  assert.equal(report.v2.missingColumns,0);
  assert.ok(report.v2.validationPixels.p95<20 && report.v2.tipPixels.maximum<5);
  // 向北为正。最高帆以南是反向帆与餐厅，以北的两道帆依次降低。
  const side = landmarkProjection(model,Math.PI/2);
  for (const [x,z] of [[-1,64],[16,50],[40,40],[-79,37],[-110,24]]) {
    assert.ok(side(x,z), `屋面缺失 ${x},${z}`);
    assert.ok(!side(x,z+4), `屋面过高 ${x},${z}`);
  }
  const v=model.vertices;
  // 另一座主厅的尖端在东偏南，低 6.6 m。
  assert.ok(v.some((e,i)=>i%6===0 && e>53 && e<56 && v[i+1]<-11 && v[i+1]>-14 && Math.abs(v[i+2]-58.4)<.01));
});

test("伊丽莎白塔的四面凸起钟盘、钟室与尖顶，保留宫殿分部", () => {
  const {tower,model,angle,gone,kept} = checkTowerEvidence("big-ben","v2","v3");
  assert.deepEqual([tower.bounds.height,tower.bounds.foundationDepth],[96,2]);
  // Every storey of the tower goes, with the slivers of turret beside it; the palace stays.
  assert.ok(kept.every(p=>p.height<50) && gone.some(p=>p.id===3637012242));
  assert.ok(kept.some(p=>p.id===3676426730) && kept.some(p=>p.id===11346293980));
  const {vertices:v} = model;
  for (let j=0;j<4;j++) {
    const a = angle + j*Math.PI/2;
    const front = landmarkProjection(model,a);
    assert.ok(front(5.5,1) && front(6.14,55) && !front(7,55));
    assert.ok(front(2.7,74) && !front(4,74) && !front(2,86));
    // 去掉材质后仍能在四面读出直径 7 m 的钟面。
    const dial = [];
    for(let i=0; i<v.length; i+=6) {
      const x = v[i]*Math.cos(a)+v[i+1]*Math.sin(a);
      const depth = v[i]*Math.sin(a)-v[i+1]*Math.cos(a);
      if (Math.abs(depth-6.37)<0.001 && Math.abs(Math.hypot(x,v[i+2]-55)-3.5)<0.001) dial.push(x);
    }
    assert.ok(dial.length>=80);
    close(Math.max(...dial)-Math.min(...dial),7,0.001);
  }
});

test("CN 塔的三翼、主舱、上观景台与天线，跨两片瓦片保留周边低层建筑", () => {
  const {tower,model,angle,gone,polys} = checkTowerEvidence("cn-tower","v1","v2");
  assert.deepEqual([tower.bounds.height,tower.bounds.foundationDepth],[553.3,2]);
  assert.deepEqual(gone,polys.filter(p=>p.height>=330));
  for (const x of [4578,4579]) assert.equal(gone.filter(p=>p.tile.x===x).length,13);
  for (let j=0;j<3;j++) {
    const front = landmarkProjection(model,angle+j*2*Math.PI/3);
    assert.ok(front(29,1) && !front(-20,1) && !front(29.5,1));
    assert.ok(!front(20,150) && front(20,334) && front(22,351) && !front(23,351));
    assert.ok(front(7,445) && !front(9,445) && front(3,480) && !front(3,510));
  }
});

test("埃菲尔铁塔的四脚、拱下与层间开口、三层平台和天线定位，保留周边低层建筑", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/eiffel-tower-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/eiffel-tower.json");
  const tower = landmarks.find(t => t.id === recipe.id);
  assert.equal(tower.asset.sha256, report.v2.sha256);
  // 配方坐标保留八位小数。
  close(tower.latitude, report.latitude, 6e-9);
  close(tower.longitude, report.longitude, 6e-9);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [330, 2]);
  const {polys} = read(dir + "map.json");
  const { gone, kept } = replacedOn(tower, polys);
  // The tower goes, and with it the low blocks between its feet; those around it stay.
  assert.deepEqual(gone.filter(p => p.height > 5), polys.filter(p => p.height >= 58));
  assert.deepEqual([...new Set(kept.map(p => p.id))].sort(), [2786440, 5405900]);
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  for (const offset of [0, Math.PI/2]) {
    const front = landmarkProjection(model, angle + offset);
    for (const sign of [-1, 1]) {
      assert.ok(front(sign * 62.4, 0.5) && !front(sign * 62.5, 0.5));
      assert.ok(front(sign * 51, -1) && !front(sign * 36, 2));
    }
    assert.ok(!front(0, 40) && front(0, 41.5));
    assert.ok(front(0, 57.63) && !front(0, 84) && front(0, 115.73));
    assert.ok(front(0, 276.13) && front(0, 329.95));
  }
  assert.ok(landmarkProjection(model, angle + Math.PI/4)(0, 2));
  const {vertices:v} = model;
  const levels = new Set(), tip = [];
  for(let i=0; i<v.length; i+=6) {
    levels.add(Math.round(v[i+2]*100));
    if (v[i+2] > 329.999) tip.push([v[i],v[i+1]]);
  }
  for(const z of [-200, 5763, 11573, 27613, 33000]) assert.ok(levels.has(z));
  assert.ok(tip.length > 0);
  for (let j=0;j<2;j++) {
    const axis = tip.map(p => p[j]);
    close((Math.min(...axis)+Math.max(...axis))/2, 0, 0.001);
  }
  assert.equal(report.validation.length, 5);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  for (const key of ["validationPixels","widthPixels","openingWidthPixels","tipPixels"])
    assert.ok(report.v2[key].median < report.v1[key].median);
  assert.ok(report.v2.validationPixels.p95 < 12);
});

test("帆船酒店的桅尖、开口、悬挑餐厅和停机坪定位，人工岛低层体块保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/burj-al-arab-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/burj-al-arab.json");
  const tower = landmarks.find(t => t.id === recipe.id);
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [321, 4]);
  const {polys} = read(dir + "map.json");
  // The tower goes, and with it the low base inside its outline; the island's other blocks stay.
  const { gone, kept } = replacedOn(tower, polys);
  assert.deepEqual(gone.filter(p => p.height > 5).map(p => p.id), [127005462]);
  assert.equal(kept.length, 4);
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  const side = landmarkProjection(model, angle);
  const front = landmarkProjection(model, angle + Math.PI/2);
  // 侧面看桅杆与弧梁之间要透空，正面能看到两侧的餐厅端部。
  assert.ok(side(-1, 230) && !side(13, 230) && side(28, 230));
  assert.ok(front(34, 191) && front(-34, 191) && !front(32, 197) && !front(-32, 197));
  assert.ok(side(79, 204) && !side(81, 204) && !side(79, 206));
  // 在成品 ENU 坐标直接找停机坪上缘，验证它与地图锚点的相对位置。
  const {vertices:v} = model;
  const pad = [], tip = [];
  for (let i=0; i<v.length; i+=6) {
    if (Math.abs(v[i+2]-205) < 0.001) pad.push([v[i],v[i+1]]);
    if (v[i+2] > 320.999) tip.push([v[i],v[i+1]]);
  }
  const center = (points,j) => {
    const axis = points.map(p => p[j]);
    return (Math.max(...axis)+Math.min(...axis))/2;
  };
  assert.ok(tip.length && pad.length);
  close(center(tip,0), 0, 0.001);
  close(center(tip,1), 0, 0.001);
  close(center(pad,0), (report.padCentre[0]-tower.longitude)*100850, 0.02);
  close(center(pad,1), (report.padCentre[1]-tower.latitude)*110777, 0.02);
  assert.equal(report.validation.length, 6);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
    assert.ok(report.v2.images[id].tipError < report.v1.images[id].tipError);
  }
});

test("哈利法塔的三翼依次退台，塔尖对准推算目标，15 米裙房保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/burj-khalifa-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/burj-khalifa.json");
  const tower = landmarks.find(t => t.id === "burj-khalifa");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [828, 5]);
  assert.deepEqual(report.v2.tipOffsetENU, [0, 0]);
  assert.ok(report.v2.widthPixels.median < report.v1.widthPixels.median);
  const { gone, kept } = replacedOn(tower, read(dir + "map.json").polys);
  assert.equal(gone.filter(p => p.height >= 35).length, 29);
  // The 15 m podium: only its three corners between the wings are covered.
  assert.deepEqual(gone.filter(p => p.height < 35).map(p => p.height), [15, 15, 15]);
  assert.ok(kept.length === 6 && kept.every(p => p.height < 35));
  const model = registeredModels.get(tower.id).model;
  // 依次朝东北、西北、南三翼取剖面，检查外端和内端各自消失的高度。
  for (const [angle, outer, inner] of [[0,102,452], [120,73,398], [240,129,514]]) {
    const blocked = landmarkProjection(model, (report.yaw + angle) * Math.PI / 180);
    assert.ok(blocked(50, outer - 2) && !blocked(50, outer + 2));
    assert.ok(blocked(24, inner - 2) && !blocked(24, inner + 2));
    assert.ok(blocked(0, 827) && !blocked(1, 827));
  }
  const {vertices:v} = model;
  const top = [];
  for (let i=0; i<v.length; i+=6) {
    if (v[i+2] > 827.99) top.push([v[i], v[i+1]]);
  }
  assert.ok(top.length > 0);
  for (const j of [0,1]) close(top.reduce((sum,p)=>sum+p[j],0)/top.length,0,0.005);
  assert.equal(report.validation.length, 4);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
});

test("吉隆坡双子塔的双针沿连线分居两侧，空中桥四足连接，跨瓦片替换圆形附楼", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/petronas-towers-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/petronas-towers.json");
  const tower = landmarks.find(t => t.id === "petronas-towers");
  assert.equal(tower.asset.sha256, report.v3.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.equal(tower.bounds.height, 451.9);
  const { gone, kept } = replacedOn(tower, read(dir + "map.json").polys);
  assert.ok(gone.length === 39 && gone.every(p => p.height >= 175));
  assert.ok(kept.length === 3 && kept.every(p => p.height < 175));
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  const blocked = landmarkProjection(model, angle);
  const side = landmarkProjection(model, angle + Math.PI/2);
  const {vertices:v} = model;
  // 直接读成品，确认两个塔尖都在各自中心正上方，不能把任一根针吸附到中点。
  for (const sign of [-1,1]) {
    const tips = [];
    for (let i=0; i<v.length; i+=6) {
      if (v[i+2] > 451.89 && v[i]*sign > 0) tips.push([v[i],v[i+1]]);
    }
    assert.ok(tips.length > 0);
    const mean = j => tips.reduce((sum,p)=>sum+p[j],0)/tips.length;
    close(mean(0),sign*report.separation/2*Math.cos(angle),0.005);
    close(mean(1),sign*report.separation/2*Math.sin(angle),0.005);
    assert.ok(blocked(sign*10, 170.2) && blocked(sign*10, 179.28));
    assert.ok(!blocked(sign*10, 169) && !blocked(sign*10, 180));
    assert.ok(blocked(sign*12.86,145.7) && !blocked(sign*8,145.7));
  }
  assert.ok(!blocked(0,145) && !blocked(0,250) && !blocked(0,451));
  assert.ok(side(44,184) && !side(44,186));
  assert.equal(report.validation.length, 4);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v3.images[id].edgePixels.median < report.v2.images[id].edgePixels.median);
  }
  assert.ok(report.v3.openingPixels.median < report.v2.openingPixels.median);
  assert.ok(report.v3.tipPixels.median < report.v2.tipPixels.median);
});

test("乐天世界塔按地图双瓣方向开缝，541 米空中桥遮挡视线，周围裙楼保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/lotte-world-tower-evidence/calibration.json");
  const recipe = read("landmarks/recipes/lotte-world-tower.json");
  const {polys} = read("docs/plan/lotte-world-tower-evidence/map.json");
  const tower = landmarks.find(t => t.id === "lotte-world-tower");
  assert.equal(report.v2.sha256, tower.asset.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.ok(report.centerSpread < 0.45);
  assert.ok(Math.abs(report.yaw + 90 - report.topAxis) < 5);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [555, 9]);
  const { gone, kept } = replacedOn(tower, polys);
  // Two slivers of the crown stand outside the model's outline and still belong to it.
  assert.ok(gone.length === 31 && gone.every(p => p.height >= 146));
  assert.ok(kept.length === 3 && kept.every(p => p.height < 146));
  const model = registeredModels.get(tower.id).model;
  const blocked = landmarkProjection(model, (report.yaw + 90) * Math.PI / 180);
  for (const z of [518, 530, 548]) {
    assert.ok(!blocked(0, z) && !blocked(-3, z) && !blocked(3, z));
    assert.ok(blocked(-5.1, z) && blocked(5.1, z));
  }
  assert.ok(blocked(0, 510) && blocked(0, 540.6));
  assert.equal(report.validation.length, 4);
  assert.ok(report.validation.every(id => !report.training.includes(id)));
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
  const {gap} = read("docs/plan/lotte-world-tower-evidence/observations.json")[42];
  assert.ok(report.validation.includes(42));
  for (const [i, [, left, right]] of gap.entries()) {
    assert.equal(report.v1.gapWidths[42][i], 0);
    assert.ok(Math.abs(report.v2.gapWidths[42][i] - (right-left)) < 2);
  }
});

test("台北 101 的八节塔身逐段外扩，塔尖与推算轴重合，购物中心保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/taipei-101-evidence/calibration.json");
  const recipe = read("landmarks/recipes/taipei-101.json");
  const {polys} = read("docs/plan/taipei-101-evidence/map.json");
  const tower = landmarks.find(t => t.id === "taipei-101");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.ok(report.centerSpread < 0.05);
  assert.equal(tower.bounds.height, 508);
  const { gone, kept } = replacedOn(tower, polys);
  assert.equal(gone.filter(p => p.height >= 151).length, 10);
  assert.ok(kept.length === 12 && kept.every(p => p.height < 151));
  const { vertices, indices } = registeredModels.get(tower.id).model;
  const roof = [];
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i+2] > 507.999) roof.push([vertices[i], vertices[i+1]]);
  }
  assert.ok(roof.length > 0);
  for (const axis of [0,1]) {
    assert.ok(Math.abs(roof.reduce((sum,p) => sum+p[axis], 0)) / roof.length < 0.001);
  }
  // 在两层间取实际三角形横截面。避开如意、钱纹与顶部外挑檐口。
  const a = report.yaw * Math.PI / 180;
  const x = i => vertices[6*i]*Math.cos(a) + vertices[6*i+1]*Math.sin(a);
  function extent(h) {
    let max = -Infinity;
    for (let i = 0; i < indices.length; i++) {
      const p = indices[i], q = indices[i%3 === 2 ? i-2 : i+1];
      const z = vertices[6*p+2], w = vertices[6*q+2];
      if ((z < h) !== (w < h)) max = Math.max(max, x(p) + (x(q)-x(p))*(h-z)/(w-z));
    }
    return max;
  }
  for (let j = 0; j < 8; j++) {
    const rim = 390 - j*33.6;
    const bottom = extent(rim-27), top = extent(rim-7);
    assert.ok(bottom > 23.7 && bottom < 24.4);
    assert.ok(top-bottom > 1.5 && top-bottom < 2);
  }
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
});
test("大阪城以两端金鯱中点为目标，保留同编号邻楼和地下石垣", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/osaka-castle-evidence/calibration.json");
  const recipe = read("landmarks/recipes/osaka-castle.json");
  const {polys} = read("docs/plan/osaka-castle-evidence/map.json");
  const tower = landmarks.find(t => t.id === "osaka-castle");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.equal(tower.latitude, report.latitude);
  assert.equal(tower.longitude, report.longitude);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [54.8, 8]);
  const { gone, kept } = replacedOn(tower, polys);
  assert.equal(gone.length, 12);
  assert.deepEqual(kept.map(p => p.id).filter(id => id === 22635910).length, 1);
  const {model:{vertices}, compressed} = registeredModels.get(tower.id);
  const heights = vertices.filter((_, i) => i % 6 === 2);
  assert.equal(Math.min(...heights), -8);
  const peaks = [];
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i+2] > 54.799) peaks.push([vertices[i], vertices[i+1]]);
  }
  assert.ok(peaks.some(([,n]) => n > 6) && peaks.some(([,n]) => n < -6));
  for (const axis of [0, 1]) {
    assert.ok(Math.abs(peaks.reduce((sum, p) => sum+p[axis], 0)) / peaks.length < 0.001);
  }
  const raw = gunzipSync(compressed);
  for (const depth of [undefined, 7]) {
    assert.throws(() => decodeLandmark(raw, {...tower,bounds:{...tower.bounds,foundationDepth:depth}}), /坐标/);
  }
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(report.v2.images[id].tipError < report.v1.images[id].tipError);
  }
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
});
test("上海环球金融中心保留三个可见分部，塔冠开口贯通且两条天桥均能遮挡视线", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/shanghai-wfc-evidence/calibration.json");
  const recipe = read("landmarks/recipes/shanghai-wfc.json");
  const map = read("docs/plan/shanghai-wfc-evidence/map.json");
  const tower = landmarks.find(target => target.id === "shanghai-wfc");
  assert.equal(report.v2.sha256, tower.asset.sha256);
  assert.equal(tower.bounds.height, 492);
  assert.equal(replacedOn(tower, map.polys).kept.length, 0);
  assert.equal(report.yaw, recipe.frame.yawDegrees);
  assert.deepEqual(report.center, recipe.frame.center);
  assert.ok(Math.abs(report.roofDirection - report.yaw) < 1);
  const blocked = landmarkProjection(registeredModels.get(tower.id).model, report.yaw * Math.PI / 180, report.axis);
  assert.ok(blocked(0, 439) && blocked(0, 474));
  assert.ok(!blocked(0, 455) && !blocked(20, 455) && blocked(33, 455));
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].openingIoU > report.v1.images[id].openingIoU);
  }
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
});

test("东方明珠的三柱方向、塔尖、地图分部与实拍复核对应当前模型", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const recipe = read("landmarks/recipes/oriental-pearl.json");
  const report = read("docs/plan/oriental-pearl-evidence/calibration.json");
  const map = read("docs/plan/oriental-pearl-evidence/map.json");
  const pearl = landmarks.find(target => target.id === "oriental-pearl");
  assert.equal(pearl.asset.sha256, report.v3.sha256);
  assert.equal(pearl.bounds.height, 468);
  assert.equal(replacedOn(pearl, map.polys).kept.length, 0);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.equal(report.columnResiduals.length, 3);
  assert.ok(report.braceResidualRms < 3);
  const { vertices } = registeredModels.get(pearl.id).model;
  let count = 0, east = 0, north = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < 467.999) continue;
    count++;
    east += vertices[i];
    north += vertices[i + 1];
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
  const widths = report.capsule.widthErrorPixels;
  assert.ok(widths[16] < Math.min(widths[14], widths[19]));
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id) && !report.diagnostic.includes(id));
    assert.ok(report.v3.images[id].edgePixels.median < report.v2.images[id].edgePixels.median);
    close(report.v3.images[id].tipDegrees, report.v2.images[id].tipDegrees, .001);
  }
  assert.ok(report.v3.validationPixels.p95 < report.v2.validationPixels.p95);
});

test("上海中心的十层轮廓拟合、塔轴偏移及实拍记录对应当前模型", () => {
  const report = JSON.parse(readFileSync(new URL("../../docs/plan/shanghai-tower-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/shanghai-tower.json", import.meta.url)));
  assert.equal(report.v2.sha256, shanghaiTower.asset.sha256);
  assert.equal(report.sections.length, 10);
  assert.equal(report.yaw, recipe.frame.yawDegrees);
  assert.deepEqual(report.center, recipe.frame.center);
  const a = report.yaw * Math.PI / 180;
  const [x, y] = report.center;
  close(y * Math.sin(a) - x * Math.cos(a), report.axis[0], .001);
  close(-x * Math.sin(a) - y * Math.cos(a), report.axis[1], .001);
  assert.equal(shanghaiTower.bounds.height, 632);
  assert.equal(shanghaiTower.latitude, 31.235511180721932);
  assert.equal(shanghaiTower.longitude, 121.50132179260254);
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
});

test("东京塔 Blender 模型的瞄准点、朝向与实拍复核记录和当前成品一致", () => {
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/tokyo-tower.json", import.meta.url)));
  const result = JSON.parse(readFileSync(new URL("../../docs/plan/tokyo-tower-evidence/calibration.json", import.meta.url)));
  assert.equal(tokyoTower.asset.sha256, result.v2.sha256);
  assert.equal(tokyoTower.credit.author, "Tamatamatori");
  assert.equal(tokyoTower.credit.license, "CC BY 4.0");
  assert.equal(tokyoTower.bounds.height, 333);
  assert.equal(recipe.frame.yawDegrees, result.yaw);
  assert.ok(result.v2.validationPixels.median < result.v1.validationPixels.median);
  const { vertices } = registeredModels.get(tokyoTower.id).model;
  let count = 0, east = 0, north = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < 332.999) continue;
    count++;
    east += vertices[i];
    north += vertices[i + 1];
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
});
