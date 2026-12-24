// Searches aim at the summits the preview shows: both raise them to the surveyed elevation.
import test from "node:test";
import assert from "node:assert/strict";
import { encodeTerrarium, terrainTile, tileKey, tileSampler } from "../../src/domain/core/terrain.ts";
import { raiseSummits } from "../../src/io/summits.ts";

// 槍ヶ岳: the terrain source stands 48 m short of the surveyed 3180 m.
const summit = { latitude: 36.342, longitude: 137.6476 }, SURVEYED = 3180, CUT = 3132;
const centre = terrainTile(summit, 12);
const metresPerPixel = 40_075_016.7 * Math.cos(summit.latitude * Math.PI / 180) / 512 / 2 ** 12;

/** The mountain as the source has it: a cone with its tip cut, on the tiles around the summit. */
function mountain() {
  const tiles = new Map(), top = [(centre.x + centre.u) * 512, (centre.y + centre.v) * 512];
  for (let x = centre.x - 1; x <= centre.x + 1; x++)
    for (let y = centre.y - 1; y <= centre.y + 1; y++) {
      const heights = Float32Array.from({ length: 512 * 512 }, (_, index) => {
        const distance = Math.hypot(x * 512 + index % 512 + 0.5 - top[0], y * 512 + Math.floor(index / 512) + 0.5 - top[1]) * metresPerPixel;
        return Math.max(1500, CUT - 0.8 * distance);
      });
      tiles.set(tileKey({ z: 12, x, y }), { width: 512, height: 512, pixels: encodeTerrarium(heights) });
    }
  return tiles;
}

// A vector tile with one point in the mountain_peak layer, written by hand (Mapbox Vector Tile 2.1).
const varint = (value) => value < 128 ? [value] : [(value & 127) | 128, ...varint(Math.floor(value / 128))];
const number = (field, value) => [...varint(field << 3), ...varint(value)];
const bytes = (field, content) => [...varint((field << 3) | 2), ...varint(content.length), ...content];
const text = (field, value) => bytes(field, [...new TextEncoder().encode(value)]);
const peakTile = (elevation) => new Uint8Array(bytes(3, [
  ...text(1, "mountain_peak"),
  ...bytes(2, [...bytes(2, [0, 0, 1, 1]), ...number(3, 1), ...bytes(4, [9, ...varint(2 * Math.round(centre.u * 4096)), ...varint(2 * Math.round(centre.v * 4096))])]),
  ...text(3, "class"), ...text(3, "ele"), ...bytes(4, text(1, "peak")), ...bytes(4, number(4, elevation)),
  ...number(5, 4096), ...number(15, 2),
]));

const summitTile = `/12/${centre.x}/${centre.y}.pbf`;
const answer = (elevation) => async (url) => String(url).endsWith("/planet")
  ? Response.json({ tiles: ["https://tiles.test/{z}/{x}/{y}.pbf"] })
  : new Response(String(url).endsWith(summitTile) && elevation ? peakTile(elevation) : new Uint8Array());

test("测绘海拔读不到时地形保持原样并如实返回，不当作没有山峰", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("offline"); });
  const tiles = mountain(), before = new Map(tiles);
  assert.equal(await raiseSummits(tiles, [summit]), null);
  for (const [key, tile] of before) assert.equal(tiles.get(key), tile);
});

test("峰顶抬到测绘海拔，山腰与远处不变，读入的原瓦片不被改写", async (t) => {
  t.mock.method(globalThis, "fetch", answer(SURVEYED));
  const tiles = mountain(), before = new Map(tiles), original = tileSampler(before);
  assert.ok(Math.abs(original(summit.latitude, summit.longitude) - CUT) < 12);
  assert.equal(await raiseSummits(tiles, [summit]), 1);
  const raised = tileSampler(tiles);
  assert.ok(Math.abs(raised(summit.latitude, summit.longitude) - SURVEYED) < 12, `${raised(summit.latitude, summit.longitude)}`);
  for (const [north, east] of [[0.004, 0], [0, -0.006], [0.02, 0.02]])
    assert.ok(Math.abs(raised(summit.latitude + north, summit.longitude + east) - original(summit.latitude + north, summit.longitude + east)) < 0.01);
  assert.ok(Math.abs(tileSampler(before)(summit.latitude, summit.longitude) - CUT) < 12);
});

test("附近没有山峰，或海拔差得太多时，地形不变", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", answer(0));
  const tiles = mountain(), before = new Map(tiles);
  assert.equal(await raiseSummits(tiles, [summit]), 0);
  fetch.mock.mockImplementation(answer(4500));
  assert.equal(await raiseSummits(tiles, [summit]), 0);
  const sampler = tileSampler(tiles), original = tileSampler(before);
  assert.equal(sampler(summit.latitude, summit.longitude), original(summit.latitude, summit.longitude));
});
