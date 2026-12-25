// The landmark models handed to the rendering library: which side is out, and which have windows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ModelBuilder, solidsOf } from "keshiki-engine/core/buildings/model-mesh";
import { landmarks, decodeLandmark } from "../../src/domain/buildings/landmarks.ts";
import { sceneLandmark, sceneSurfaces } from "../../src/render/preview/landmark-models.ts";

const models = landmarks.map((target) => {
  const geometry = decodeLandmark(gunzipSync(readFileSync(new URL("../../public/landmarks/" + target.asset.file, import.meta.url))), target);
  return { target, geometry, model: sceneLandmark(target, geometry, target.name) };
});

test("精模逐座交给渲染库：位置、顶点与三角形数不变", () => {
  for (const { target, geometry, model } of models) {
    assert.equal(model.id, target.id);
    assert.ok(Math.abs(model.latitude * 180 / Math.PI - target.latitude) < 1e-9 && Math.abs(model.longitude * 180 / Math.PI - target.longitude) < 1e-9);
    assert.equal(model.positions.length * 2, geometry.vertices.length);
    assert.equal(model.indices.length, geometry.indices.length);
    assert.deepEqual([...model.positions.subarray(-3)], [...geometry.vertices.subarray(-6, -3)]);
  }
});

test("纽约和芝加哥六座大厦按外观分组，顶点、绕向、锚点与单件一致", () => {
  for (const {target, model} of models) {
    const parts = sceneSurfaces(target, model);
    const count = {"chrysler-building": 3, "empire-state-building": 4, "metlife-building": 6, "one-world-trade-center": 5, "three-world-trade-center": 5, "willis-tower": 6}[target.id] ?? 1;
    if (count === 1) {
      assert.deepEqual(parts, [model]);
      continue;
    }
    assert.equal(parts.length, count);
    const spire = parts.find(p => p.id === target.id);
    assert.ok(spire.positions.some((v, i) => i % 3 === 2 && Math.abs(v - target.bounds.height) < 0.001));
    assert.equal(new Set(parts.map(p => p.id)).size, count);
    assert.equal(new Set(parts.map(p => p.looks.facade_color)).size, count);
    let vertex = 0, index = 0;
    for (const part of parts) {
      assert.equal(part.looks.class, "roof");
      assert.deepEqual([part.name, part.latitude, part.longitude], [model.name, model.latitude, model.longitude]);
      // 末尾的三个顶点是各组共用的地下基准面，不属于下载的模型。
      const positions = part.positions.subarray(0, -9), indices = part.indices.subarray(0, -3);
      assert.deepEqual(positions, model.positions.subarray(3 * vertex, 3 * vertex + positions.length));
      assert.ok(indices.every((i, j) => i < positions.length / 3 && i + vertex === model.indices[index + j]));
      vertex += positions.length / 3;
      index += indices.length;
    }
    assert.deepEqual([vertex * 3, index], [model.positions.length, model.indices.length]);
    const changed = {...target, asset: {...target.asset, decodedSha256: "0".repeat(64)}};
    assert.deepEqual(sceneSurfaces(changed, model), [model]);
  }
});

test("引擎接地后，帝国大厦的横档、雨篷、克莱斯勒大厦的鹰饰和大都会人寿大厦的标识仍然悬空", () => {
  for (const {target, model} of models) {
    const parts = sceneSurfaces(target, model);
    if (parts.length === 1) continue;
    for (const {positions, indices, id} of parts) {
      const mesh = {positions, indices, uvs: null, features: new Uint8Array(positions.length / 3)};
      const [{bottom}] = solidsOf([mesh]);
      assert.equal(bottom, -target.bounds.foundationDepth, id);
      const shape = new ModelBuilder();
      const tint = [0,0,0,0];
      shape.add(mesh, [{baseM: bottom, groundM: 0, raiseM: 0, center: [0,0],
        floorM: 3, bayM: 2, seed: 0, tint, roofTint: tint, owner: 0}]);
      const minimum = v => v.reduce((z, a, i) => i % 3 === 2 ? Math.min(z, a) : z, Infinity);
      const original = minimum(positions.subarray(0, -9));
      // 地下基准面不参与绘制，地上可见部分的最低点不应被拉到地面。
      if (original > 0) assert.equal(minimum(shape.finish().positions), original, id);
    }
  }
});

test("每个三角形的绕向都与源模型的法线同侧，库据此判断内外", () => {
  for (const { target, geometry: { vertices }, model: { positions, indices } } of models) {
    let against = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.subarray(i, i + 3);
      const u = [0, 1, 2].map((k) => positions[b * 3 + k] - positions[a * 3 + k]), v = [0, 1, 2].map((k) => positions[c * 3 + k] - positions[a * 3 + k]);
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const normal = [3, 4, 5].map((k) => vertices[a * 6 + k] + vertices[b * 6 + k] + vertices[c * 6 + k]);
      if (face.reduce((sum, value, k) => sum + value * normal[k], 0) < -1e-9) against++;
    }
    assert.equal(against, 0, target.name);
  }
});

test("铁塔、壳体与石砌的没有窗，其余按普通高楼", () => {
  const plain = (id) => models.find(({ target }) => target.id === id).model.looks.class === "roof";
  for (const id of ["tokyo-tower", "tokyo-skytree", "sydney-opera-house", "osaka-castle"]) assert.ok(plain(id), id);
  for (const id of ["shanghai-tower", "burj-khalifa"]) assert.ok(!plain(id), id);
});
