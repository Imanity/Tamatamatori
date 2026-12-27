// Searches aim at the landmarks the preview shows: both correct the terrain and the woodland around them.
import test from "node:test";
import assert from "node:assert/strict";
import { landmarks } from "../../src/domain/buildings/landmarks.ts";
import { encodeTerrarium, terrainTile, tileKey, tileSampler } from "../../src/domain/core/terrain.ts";
import { settleLandmarks } from "../../src/io/landmark-grounds.ts";
import { woodlandOf } from "../../src/io/woodland.ts";

const placeOf = (id) => landmarks.find((landmark) => landmark.id === id);
/** The place itself, or some metres north and east of it. */
const near = ({ latitude, longitude }, north = 0, east = 0) =>
  [latitude + north / 111_200, longitude + east / (111_200 * Math.cos(latitude * Math.PI / 180))];
const plain = (elevation) => ({ width: 512, height: 512, pixels: encodeTerrarium(new Float32Array(512 * 512).fill(elevation)) });
const tilesUnder = (place, elevation, zoom = 12) => new Map([[tileKey(terrainTile(place, zoom)), plain(elevation)]]);

test("海中的礁石由模型代替，推算用的地形削到海面，远处与读入的原瓦片不变", () => {
  for (const id of ["senganmon", "wharariki"]) {
    const rock = placeOf(id), tiles = tilesUnder(rock, 40), before = new Map(tiles);
    settleLandmarks(tiles);
    const ground = tileSampler(tiles);
    assert.equal(ground(...near(rock)), 0, id);
    assert.equal(ground(...near(rock, 0, 1000)), 40, id);
    assert.equal(tileSampler(before)(...near(rock)), 40, id);
  }
});

test("灯台脚下抹平的小丘抬到实测的 23.2 m，粗一级的瓦片也一样", () => {
  const lighthouse = placeOf("tsumekizaki-lighthouse");
  // The sampler blends pixels tens of metres apart, which costs up to 0.2 m.
  for (const zoom of [12, 11, 10]) {
    const tiles = tilesUnder(lighthouse, 10, zoom);
    settleLandmarks(tiles);
    assert.ok(Math.abs(tileSampler(tiles)(...near(lighthouse)) - 23.2) < 0.3, `z${zoom}`);
    assert.equal(tileSampler(tiles)(...near(lighthouse, 1000)), 10, `z${zoom}`);
  }
});

test("二见浦的步道取实测的海拔，不照抹到岸边的山坡", () => {
  const rocks = placeOf("meoto-iwa"), tiles = tilesUnder(rocks, 40);
  settleLandmarks(tiles);
  const ground = tileSampler(tiles);
  assert.equal(ground(...near(rocks)), 0);
  // Surveyed at 2–4 m; the sampler blends pixels tens of metres apart.
  const promenade = ground(...near(rocks, -55, -55));
  assert.ok(promenade > 1 && promenade < 6, `${promenade}`);
  assert.equal(ground(...near(rocks, 0, 1000)), 40);
});

test("没有登记占地的地标不改动瓦片", () => {
  const tiles = tilesUnder(placeOf("tokyo-tower"), 25), before = new Map(tiles);
  settleLandmarks(tiles);
  for (const [key, tile] of before) assert.equal(tiles.get(key), tile);
});

test("灯台四周误判的树林不计入遮挡，再远的照旧", () => {
  const lighthouse = placeOf("tsumekizaki-lighthouse"), { x, y } = terrainTile(lighthouse, 13);
  const forest = new Uint8ClampedArray(512 * 512 * 4).fill(10);
  const woods = woodlandOf(forest, 13, x, y);
  const at = (north) => {
    const [latitude, longitude] = near(lighthouse, north), { u, v } = terrainTile({ latitude, longitude }, 13);
    return woods[Math.floor(v * 512) * 512 + Math.floor(u * 512)];
  };
  assert.deepEqual([at(0), at(100), at(-150), at(300)], [0, 0, 0, 1]);
});
