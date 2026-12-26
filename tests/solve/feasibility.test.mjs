import test from "node:test";
import assert from "node:assert/strict";
import { PbfWriter } from "pbf";
import {
  buildingOrder, CHECK_LIMIT, CHECK_TILE_LIMIT, checkItems, checkLabel, checkPlace, checkPoints, fitTargets, indexFeatures, insideRings, obstruction, pickPlaces, projector, rayCrossings, sightHeight, treesAhead,
} from "../../src/domain/solve/feasibility.ts";
import { travel } from "../../src/domain/solve/position-alignment.ts";
import { terrainTile } from "../../src/domain/core/terrain.ts";
import { decodeFeatures, featureTiles } from "../../src/io/feasibility.ts";

const square = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const camera = { latitude: 35.7, longitude: 139.8 };
/** A square outline of `size` metres centred `distance` metres from the camera towards `bearing`. */
function block(distance, bearing, size) {
  const centre = travel(camera, bearing, distance);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([east, north]) => {
    const moved = travel(centre, 90, (east * size) / 2);
    return travel(moved, 0, (north * size) / 2);
  });
  return [corners];
}
const target = (overrides = {}) => ({ key: "a", time: 0, ...camera, ground: 0, cameraHeight: 1.6, azimuth: 90, elevation: 1, ...overrides });
const flat = () => 0;

test("几何：带洞多边形的内外、射线与轮廓的交点（穿过、截断、起点在内、平行）、含曲率的视线高度", () => {
  const rings = [square(0, 0, 100, 100), square(40, 40, 60, 60)];
  assert.equal(insideRings(rings, { x: 10, y: 10 }), true);
  assert.equal(insideRings(rings, { x: 50, y: 50 }), false, "inside the hole");
  assert.equal(insideRings(rings, { x: 150, y: 50 }), false);
  const box = [square(100, -50, 200, 50)];
  assert.deepEqual(rayCrossings(box, { x: 1, y: 0 }, 2000).map(Math.round), [100, 200]);
  assert.deepEqual(rayCrossings(box, { x: 1, y: 0 }, 150).map(Math.round), [100]);
  assert.deepEqual(rayCrossings(box, { x: 0, y: 1 }, 2000), []);
  assert.deepEqual(rayCrossings([square(-10, -10, 10, 10)], { x: 1, y: 0 }, 2000).map(Math.round), [10], "from inside, only the way out");
  assert.ok(Math.abs(sightHeight(10, 1000, 0) - (10 + 1000 ** 2 / (2 * 6_371_008.8))) < 1e-9);
  assert.ok(Math.abs(sightHeight(10, 1000, 1) - sightHeight(10, 1000, 0) - 1000 * Math.tan(Math.PI / 180)) < 1e-9);
  const project = projector(camera);
  const east = project(travel(camera, 90, 1000));
  assert.ok(Math.abs(east.x - 1000) < 1 && Math.abs(east.y) < 1);
});

test("机位检查：前方高于视线的建筑挡住、略低的不挡；身后、2 km 外与视线下方悬空的部分不计；机位在轮廓内与水面分别报告", () => {
  const sight = (distance) => sightHeight(1.6, distance, 1);
  const enter = 490; // the 20 m square 500 m east starts 10 m earlier
  const check = (buildings, water = [], overrides = {}) => checkPlace(target(overrides), indexFeatures({ water, buildings }), flat);
  const tall = check([{ rings: block(500, 90, 20), height: 30, base: 0 }]);
  assert.equal(tall.blocked.distance, enter);
  assert.ok(Math.abs(tall.blocked.above - (30 - sight(enter))) <= 1);
  assert.equal(check([{ rings: block(500, 90, 20), height: sight(enter) - 0.2, base: 0 }]).blocked, null, "just below the sight line");
  assert.ok(check([{ rings: block(500, 90, 20), height: sight(enter) + 0.2, base: 0 }]).blocked, "just above it");
  assert.equal(check([{ rings: block(500, 270, 20), height: 300, base: 0 }]).blocked, null, "behind the camera");
  assert.equal(check([{ rings: block(2500, 90, 20), height: 300, base: 0 }]).blocked, null, "beyond 2 km");
  assert.equal(check([{ rings: block(500, 90, 20), height: 60, base: 20 }]).blocked, null, "the line passes under a raised part");
  // The nearest of two counts.
  assert.equal(check([{ rings: block(900, 90, 20), height: 100, base: 0 }, { rings: block(300, 90, 20), height: 100, base: 0 }]).blocked.distance, 290);
  const inside = check([{ rings: block(0, 0, 30), height: 50, base: 0 }]);
  assert.deepEqual({ inside: inside.inside, blocked: inside.blocked }, { inside: true, blocked: null }, "the camera's own outline is not an obstruction");
  const lake = { rings: block(0, 0, 400) };
  assert.equal(check([], [lake]).water, true);
  assert.equal(check([], [{ rings: [...block(0, 0, 400), ...block(0, 0, 50)] }]).water, false, "an island in the lake");
  // No ground for the camera: the line cannot be placed.
  const unknown = checkPlace(target({ ground: undefined }), indexFeatures({ water: [], buildings: [{ rings: block(500, 90, 20), height: 300, base: 0 }] }), () => null);
  assert.deepEqual({ unknown: unknown.unknown, blocked: unknown.blocked }, { unknown: true, blocked: null });
  const result = (place, trees = null) => ({ time: 0, trees, place });
  const label = (place, trees) => checkLabel(result(place, trees));
  assert.equal(label(unknown), "机位处地形数据不全，未查遮挡");
  assert.equal(label(tall), `490 m 处建筑高出视线 ${tall.blocked.above} m`);
  const open = { water: false, inside: false, blocked: null, unknown: false };
  assert.equal(label({ ...open, water: true }), "机位在水面 · 2 km 内未见树与建筑遮挡");
  assert.equal(label({ ...open, blocked: { distance: 0, above: 6, height: 20 } }), "紧邻的建筑高出视线 6 m");
  assert.equal(checkLabel({ time: 0, trees: undefined, place: open }), "2 km 内未见建筑遮挡", "without the woodland map");
  assert.equal(label(null), "未见树遮挡，水面与建筑未查");
  assert.equal(label(null, { distance: 120, above: 8 }), "可能被 120 m 外的树挡住");
  assert.equal(label(null, { distance: 10, above: 18 }), "在林中或紧挨树林，可能被树挡住");
  assert.deepEqual([null, result(open), result(null), result(unknown), result(tall), result({ ...open, water: true }), result(open, { distance: 10, above: 9 })].map(obstruction), [1, 0, 1, 1, 2, 2, 2]);
});

test("树林：高出视线的林冠才挡，仰角够高或在身后的不挡；坡上的树更高；每段换到看得见的一分钟，建筑先查每天的第一段", () => {
  // Woodland east of the camera from `from` metres on.
  const eastOf = (from, to = Infinity) => (_, longitude) => {
    const east = (longitude - camera.longitude) * 111_195 * Math.cos((camera.latitude * Math.PI) / 180);
    return east >= from && east <= to;
  };
  // Crowns of 20 m stand above a line of 10° up to 104 m away.
  const steep = target({ elevation: 10 });
  assert.equal(treesAhead(steep, eastOf(59), flat).distance, 60);
  assert.equal(treesAhead(steep, eastOf(115), flat), null);
  assert.equal(treesAhead(target({ elevation: 10, azimuth: 270 }), eastOf(20), flat), null, "behind the camera");
  assert.ok(treesAhead(steep, eastOf(115), (_, longitude) => (longitude > camera.longitude ? 60 : 0)), "on a slope they reach higher");
  assert.equal(treesAhead(target({ ground: undefined }), eastOf(10), () => null), null);

  const minute = (time, east) => ({ time, ...travel(camera, 90, east), cameraGround: 0, azimuth: 90, elevation: 10 });
  const row = (key, day, ...places) => ({ key, day, best: 1, camera, aim: null, points: places.map((east, time) => minute(time, east)) });
  const rows = [row("wood", "a", 0, 50, 100), row("edge", "a", 0, 50, 400), row("open", "a", 500, 500, 500), row("next", "b", 600, 600)];
  const items = checkItems(rows, { cameraHeight: 1.6, azimuth: 0, pitch: 0 });
  assert.deepEqual(items[0].places.map(({ time }) => time), [1, 0, 2], "the middle first");
  const picks = pickPlaces(items, eastOf(60, 300), flat);
  assert.deepEqual(picks.map(({ place, trees }) => [place.time, !!trees]), [[1, true], [2, false], [1, false], [1, false]]);
  assert.deepEqual(buildingOrder(picks).map(({ key }) => key), ["edge", "next", "open"], "one of every day before a second");
  assert.ok(pickPlaces(items, null, flat).every(({ trees }) => trees === undefined));
  // A still camera looks where the plan does.
  assert.deepEqual(checkItems([{ key: "still", day: "a", best: 7, points: null, camera, aim: null }], { cameraHeight: 2, azimuth: 30, pitch: 5 })[0].places,
    [{ key: "still", time: 7, ...camera, cameraHeight: 2, azimuth: 30, elevation: 5 }]);
});

test("检查范围：每个机位读取机位与视线 2 km 内的瓦片；最多 300 个机位、40 块瓦片，前面的优先，后面的只取已在其中的", () => {
  const points = checkPoints(target());
  assert.equal(points.length, 9);
  assert.ok(Math.abs(points.at(-1).longitude - travel(camera, 90, 2000).longitude) < 1e-12);
  const tileOf = (point) => { const tile = terrainTile(point, 14); return `${tile.x}/${tile.y}`; };
  const same = Array.from({ length: CHECK_LIMIT + 10 }, (_, index) => target({ key: `${index}` }));
  assert.equal(fitTargets(same, tileOf).targets.length, CHECK_LIMIT);
  // Places 5 km apart each need their own tiles.
  const spread = Array.from({ length: 30 }, (_, index) => target({ key: `${index}`, ...travel(camera, 0, index * 5000) }));
  const fitted = fitTargets(spread, tileOf);
  assert.ok(fitted.targets.length < spread.length && fitted.tiles <= CHECK_TILE_LIMIT);
  assert.deepEqual(fitted.targets.map((item) => item.key), spread.slice(0, fitted.targets.length).map((item) => item.key));
  const again = fitTargets([...spread, target({ key: "near the first" })], tileOf);
  assert.equal(again.targets.at(-1).key, "near the first");
  assert.equal(again.tiles, fitted.tiles);
  assert.equal(featureTiles(points).size, new Set(points.map(tileOf)).size);
});

// A hand-written z14 vector tile: one water square and one building with render heights.
function encodeTile() {
  const command = (id, count) => (id & 7) | (count << 3);
  const zigzag = (value) => (value << 1) ^ (value >> 31);
  const squareGeometry = (x, y, size) => [command(1, 1), zigzag(x), zigzag(y), command(2, 3), zigzag(size), 0, 0, zigzag(size), zigzag(-size), 0, command(7, 1)];
  const writer = new PbfWriter();
  const layer = (name, features, keys, values) => writer.writeMessage(3, (_, pbf) => {
    pbf.writeVarintField(15, 2);
    pbf.writeStringField(1, name);
    for (const feature of features) pbf.writeMessage(2, (__, out) => {
      if (feature.tags.length) out.writePackedVarint(2, feature.tags);
      out.writeVarintField(3, 3);
      out.writePackedVarint(4, feature.geometry);
    });
    for (const key of keys) pbf.writeStringField(3, key);
    for (const value of values) pbf.writeMessage(4, (___, out) => out.writeDoubleField(3, value));
    pbf.writeVarintField(5, 4096);
  });
  layer("water", [{ tags: [], geometry: squareGeometry(0, 0, 2048) }], [], []);
  layer("building", [{ tags: [0, 0, 1, 1], geometry: squareGeometry(2048, 2048, 100) }], ["render_height", "render_min_height"], [45, 0]);
  return writer.finish();
}

test("矢量瓦片解码：水体面与带高度的建筑轮廓换算为经纬度", () => {
  const tile = { z: 14, ...(({ x, y }) => ({ x, y }))(terrainTile(camera, 14)) };
  const features = decodeFeatures(encodeTile(), tile);
  assert.equal(features.water.length, 1);
  assert.equal(features.buildings.length, 1);
  const n = 2 ** 14;
  const corner = features.water[0].rings[0][0];
  assert.ok(Math.abs(corner.longitude - ((tile.x / n) * 360 - 180)) < 1e-9, "tile origin is the north-west corner");
  assert.ok(Math.abs(corner.latitude - Math.atan(Math.sinh(Math.PI * (1 - (2 * tile.y) / n))) * 180 / Math.PI) < 1e-9);
  assert.deepEqual({ height: features.buildings[0].height, base: features.buildings[0].base }, { height: 45, base: 0 });
  // The water square covers the tile's north-west quarter.
  const index = indexFeatures(features);
  const inQuarter = { latitude: (corner.latitude + features.water[0].rings[0][2].latitude) / 2, longitude: (corner.longitude + features.water[0].rings[0][2].longitude) / 2 };
  assert.equal(checkPlace(target({ ...inQuarter }), index, flat).water, true);
});
