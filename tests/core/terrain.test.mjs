import test from "node:test";
import assert from "node:assert/strict";
import { decodeTerrarium, encodeTerrarium, sampleElevationTile, terrainTile } from "../../src/domain/core/terrain.ts";

function rgba(height, alpha = 255) {
  const encoded = height + 32768;
  return [
    Math.floor(encoded / 256),
    Math.floor(encoded) % 256,
    Math.round((encoded % 1) * 256),
    alpha,
  ];
}

test("Terrarium 解码区分有效海平面、负高程与缺失像素", () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0);
  assert.equal(decodeTerrarium(131, 232, 0), 1000);
  assert.equal(decodeTerrarium(127, 255, 128), -0.5);
  assert.throws(() => decodeTerrarium(128, 0, 0, 0), RangeError);
  assert.throws(() => decodeTerrarium(0, 0, 0), RangeError);
});

test("双线性高程采样正确处理像素中心、边缘和透明数据", () => {
  const tile = {
    width: 2,
    height: 2,
    pixels: new Uint8ClampedArray(
      [1000, 1100, 1200, 1300].flatMap((height) => rgba(height)),
    ),
  };
  assert.equal(sampleElevationTile(tile, 0.5, 0.5), 1150);
  assert.equal(sampleElevationTile(tile, 0.25, 0.25), 1000);
  assert.equal(sampleElevationTile(tile, 1, 1), 1300);
  tile.pixels[3] = 0;
  assert.throws(() => sampleElevationTile(tile, 0.5, 0.5), RangeError);
  assert.throws(() => sampleElevationTile(tile, -0.1, 0), RangeError);
});

test("高程瓦片坐标在赤道、日期变更线和覆盖边界内有效", () => {
  assert.deepEqual(terrainTile({ longitude: 0, latitude: 0 }, 1), {
    z: 1,
    x: 1,
    y: 1,
    u: 0,
    v: 0,
  });
  assert.equal(terrainTile({ longitude: 180, latitude: 0 }, 1).x, 0);
  for (const latitude of [-85.05, 85.05]) {
    const tile = terrainTile({ longitude: 179.999, latitude });
    assert.ok(tile.x >= 0 && tile.x < 4096 && tile.y >= 0 && tile.y < 4096);
    assert.ok(tile.u >= 0 && tile.u < 1 && tile.v >= 0 && tile.v < 1);
  }
  assert.throws(() => terrainTile({ longitude: 0, latitude: 90 }), RangeError);
});

test("Terrarium 编码与解码互逆，缺失的高程仍为缺失", () => {
  const heights = Float32Array.of(0, 3776.5, -430.25, 8848.86, NaN);
  const pixels = encodeTerrarium(heights);
  heights.forEach((height, index) => {
    const [r, g, b, a] = pixels.subarray(4 * index, 4 * index + 4);
    if (Number.isNaN(height)) assert.throws(() => decodeTerrarium(r, g, b, a), RangeError);
    else assert.ok(Math.abs(decodeTerrarium(r, g, b, a) - height) <= 1 / 512, `${height}`);
  });
});
