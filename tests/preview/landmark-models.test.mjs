// The landmark models handed to the rendering library: which side is out, and which have windows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { landmarks, decodeLandmark } from "../../src/domain/buildings/landmarks.ts";
import { sceneLandmark } from "../../src/render/preview/landmark-models.ts";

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
