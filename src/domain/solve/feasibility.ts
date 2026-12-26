import { TYPICAL_HEIGHT_M } from "keshiki-engine/core/forest/canopy";
import { travel } from "./position-alignment.ts";
import type { ResultItem } from "./composition.ts";

/**
 * "检查机位": is a solved camera position on water, inside a building
 * outline, or looking into woodland or a building within the first stretch of
 * its sight line? Pure geometry over decoded maps and a DEM sampler.
 */
export const CHECK_RADIUS = 2000;
/** Positions checked against buildings, and vector tiles read, by one check. */
export const CHECK_LIMIT = 300;
export const CHECK_TILE_LIMIT = 40;
export const CHECK_ZOOM = 14;
const EARTH = 6_371_008.8;
const degrees = Math.PI / 180;
// Points along each sight line whose tiles are read, metres apart.
const SIGHT_STEP = 250;

export type Coordinate = { latitude: number; longitude: number };
/** One polygon: the outer ring first, holes after (rings need not be closed). */
export interface Area {
  rings: Coordinate[][];
}
export interface Footprint extends Area {
  /** Top and bottom above the ground, metres (render_height, render_min_height). */
  height: number;
  base: number;
}
export interface Features {
  water: Area[];
  buildings: Footprint[];
}
export interface CheckTarget {
  key: string;
  /** The minute the camera stands there. */
  time: number;
  latitude: number;
  longitude: number;
  /** DEM ground under the camera when the solver knows it; sampled otherwise. */
  ground?: number;
  cameraHeight: number;
  /** Direction of the sight line (to the body), degrees. */
  azimuth: number;
  elevation: number;
}
export interface PlaceCheck {
  water: boolean;
  inside: boolean;
  /** The nearest building that rises above the sight line within CHECK_RADIUS. */
  blocked: { distance: number; above: number; height: number } | null;
  /** No DEM ground for the camera: the sight line could not be placed. */
  unknown: boolean;
}

type Point = { x: number; y: number };
/** Local east/north metres around an origin (enough within a few kilometres). */
export function projector(origin: Coordinate) {
  const scale = Math.cos(origin.latitude * degrees);
  return (point: Coordinate): Point => ({
    x: (point.longitude - origin.longitude) * degrees * EARTH * scale,
    y: (point.latitude - origin.latitude) * degrees * EARTH,
  });
}

/** Even-odd rule over all rings, so holes count. */
export function insideRings(rings: readonly (readonly Point[])[], point: Point) {
  let inside = false;
  for (const ring of rings)
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
      const a = ring[index], b = ring[previous];
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  return inside;
}

/** Distances along the ray from the origin (unit `direction`) where it crosses the rings' edges, up to `limit`, sorted. */
export function rayCrossings(rings: readonly (readonly Point[])[], direction: Point, limit: number) {
  const found: number[] = [];
  for (const ring of rings)
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
      const a = ring[previous], b = ring[index];
      const edge = { x: b.x - a.x, y: b.y - a.y };
      const denominator = direction.x * edge.y - direction.y * edge.x;
      if (Math.abs(denominator) < 1e-12) continue;
      // origin + t·direction = a + s·edge
      const t = (a.x * edge.y - a.y * edge.x) / denominator;
      const s = (a.x * direction.y - a.y * direction.x) / denominator;
      if (t > 0 && t <= limit && s >= 0 && s < 1) found.push(t);
    }
  return found.sort((a, b) => a - b);
}

/** Height of the straight sight line above the reference sphere's surface at a ground distance: rises with the angle and with the curve. */
export const sightHeight = (eye: number, distance: number, elevation: number) =>
  eye + distance * Math.tan(elevation * degrees) + (distance * distance) / (2 * EARTH);

/** Where the tiles of a check come from: the camera and points along its sight line. */
export function checkPoints(target: CheckTarget) {
  const points: Coordinate[] = [{ latitude: target.latitude, longitude: target.longitude }];
  for (let distance = SIGHT_STEP; distance <= CHECK_RADIUS; distance += SIGHT_STEP) points.push(travel(target, target.azimuth, distance));
  return points;
}

const boundsOf = (area: Area) => {
  let south = Infinity, north = -Infinity, west = Infinity, east = -Infinity;
  for (const point of area.rings[0] ?? []) {
    south = Math.min(south, point.latitude); north = Math.max(north, point.latitude);
    west = Math.min(west, point.longitude); east = Math.max(east, point.longitude);
  }
  return { south, north, west, east };
};
/** Bounds once per feature, for the quick rejection of far ones. */
export function indexFeatures(features: Features) {
  return {
    water: features.water.map((area) => ({ area, bounds: boundsOf(area) })),
    buildings: features.buildings.map((area) => ({ area, bounds: boundsOf(area) })),
  };
}
type Indexed = ReturnType<typeof indexFeatures>;

export function checkPlace(target: CheckTarget, features: Indexed, ground: (latitude: number, longitude: number) => number | null): PlaceCheck {
  const project = projector(target);
  const origin = { x: 0, y: 0 };
  const contains = (bounds: ReturnType<typeof boundsOf>) =>
    target.latitude >= bounds.south && target.latitude <= bounds.north && target.longitude >= bounds.west && target.longitude <= bounds.east;
  const water = features.water.some(({ area, bounds }) => contains(bounds) && insideRings(area.rings.map((ring) => ring.map(project)), origin));
  const cameraGround = target.ground ?? ground(target.latitude, target.longitude);
  const direction = { x: Math.sin(target.azimuth * degrees), y: Math.cos(target.azimuth * degrees) };
  let inside = false;
  let blocked: PlaceCheck["blocked"] = null;
  for (const { area, bounds } of features.buildings) {
    // Quick rejection: the outline's box must reach the sight line's first CHECK_RADIUS metres.
    const corners = [project({ latitude: bounds.south, longitude: bounds.west }), project({ latitude: bounds.north, longitude: bounds.east })];
    const centre = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
    const reach = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y) / 2;
    const along = centre.x * direction.x + centre.y * direction.y;
    const across = Math.abs(centre.x * direction.y - centre.y * direction.x);
    const atCamera = Math.hypot(centre.x, centre.y) <= reach;
    if (!atCamera && (across > reach || along < -reach || along > CHECK_RADIUS + reach)) continue;
    const rings = area.rings.map((ring) => ring.map(project));
    if (insideRings(rings, origin)) {
      // The camera's own outline: reported, not counted as an obstruction.
      inside = true;
      continue;
    }
    if (cameraGround === null) continue;
    const crossings = rayCrossings(rings, direction, CHECK_RADIUS);
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const enter = crossings[index], leave = crossings[index + 1];
      if (blocked && enter >= blocked.distance) break;
      const point = travel(target, target.azimuth, enter);
      const base = ground(point.latitude, point.longitude) ?? cameraGround;
      const eye = cameraGround + target.cameraHeight;
      const low = Math.min(sightHeight(eye, enter, target.elevation), sightHeight(eye, leave, target.elevation));
      const high = Math.max(sightHeight(eye, enter, target.elevation), sightHeight(eye, leave, target.elevation));
      const top = base + area.height, bottom = base + area.base;
      if (low < top && high > bottom) {
        blocked = { distance: Math.round(enter), above: Math.round(top - sightHeight(eye, enter, target.elevation)), height: area.height };
        break;
      }
    }
  }
  return { water, inside, blocked, unknown: cameraGround === null };
}

/** Is there woodland at a place? Null where the map was not read. */
export type Woodland = (latitude: number, longitude: number) => boolean | null;
export interface TreesAhead {
  distance: number;
  /** How far the crowns rise above the sight line, metres. */
  above: number;
}
/** What was found for a result. */
export interface ResultCheck {
  /** The minute whose camera was judged: the one to try out. */
  time: number;
  /** Null where the woodland leaves the view open; undefined when its map could not be read. */
  trees: TreesAhead | null | undefined;
  /** Water and buildings; null when only the woodland was looked at. */
  place: PlaceCheck | null;
}
/** A result with the camera places it offers, the one nearest its middle first. */
export interface CheckItem {
  key: string;
  day: string;
  places: CheckTarget[];
}

export function checkItems(items: readonly ResultItem[], camera: { cameraHeight: number; azimuth: number; pitch: number }): CheckItem[] {
  const { cameraHeight } = camera;
  return items.map(({ key, day, best, points, camera: at, aim }) => {
    if (!points) return { key, day, places: [{ key, time: best, latitude: at.latitude, longitude: at.longitude, cameraHeight, azimuth: aim?.azimuth ?? camera.azimuth, elevation: aim?.pitch ?? camera.pitch }] };
    const places = [...points].sort((a, b) => Math.abs(a.time - best) - Math.abs(b.time - best))
      .map(({ time, latitude, longitude, cameraGround, azimuth, elevation }) => ({ key, time, latitude, longitude, ground: cameraGround, cameraHeight, azimuth, elevation }));
    return { key, day, places };
  });
}

// Trees matter most close by: steps of a map cell there, wider further out.
const TREE_STEPS: number[] = [];
for (let distance = 10; distance <= CHECK_RADIUS; distance += Math.max(10, distance / 20)) TREE_STEPS.push(distance);
/**
 * The nearest woodland whose crowns rise above the sight line. How high they
 * stand is not in the map, so a common height is taken: a hint, not a verdict.
 */
export function treesAhead(target: CheckTarget, woodland: Woodland, ground: (latitude: number, longitude: number) => number | null): TreesAhead | null {
  const cameraGround = target.ground ?? ground(target.latitude, target.longitude);
  if (cameraGround === null) return null;
  const north = Math.cos(target.azimuth * degrees) / (EARTH * degrees);
  const east = Math.sin(target.azimuth * degrees) / (EARTH * degrees * Math.cos(target.latitude * degrees));
  for (const distance of TREE_STEPS) {
    const latitude = target.latitude + north * distance, longitude = target.longitude + east * distance;
    if (!woodland(latitude, longitude)) continue;
    const top = (ground(latitude, longitude) ?? cameraGround) + TYPICAL_HEIGHT_M;
    const above = top - sightHeight(cameraGround + target.cameraHeight, distance, target.elevation);
    if (above > 0) return { distance: Math.round(distance), above: Math.round(above) };
  }
  return null;
}

export interface PlacePick {
  key: string;
  day: string;
  place: CheckTarget;
  trees: ResultCheck["trees"];
}
/** For each result the place to try out: the one nearest its middle that the woodland leaves open. */
export function pickPlaces(items: readonly CheckItem[], woodland: Woodland | null, ground: (latitude: number, longitude: number) => number | null): PlacePick[] {
  return items.map(({ key, day, places }) => {
    if (!woodland) return { key, day, place: places[0], trees: undefined };
    const trees = treesAhead(places[0], woodland, ground);
    const open = trees && places.slice(1).find((place) => !treesAhead(place, woodland, ground));
    return open ? { key, day, place: open, trees: null } : { key, day, place: places[0], trees };
  });
}
/** Whose buildings to read first, as not all may fit: one open view of every day, then a second one, and so on. */
export function buildingOrder(picks: readonly PlacePick[]) {
  const seen = new Map<string, number>();
  return picks.filter((pick) => !pick.trees)
    .map(({ day, place }) => {
      const rank = seen.get(day) ?? 0;
      seen.set(day, rank + 1);
      return { rank, place };
    })
    .sort((a, b) => a.rank - b.rank).map(({ place }) => place);
}

/** 0: an open view; 1: not known; 2: something in the way. The list goes by it. */
export function obstruction(check: ResultCheck | null) {
  if (check?.trees) return 2;
  if (!check?.place || check.place.unknown) return 1;
  return check.place.water || check.place.inside || check.place.blocked ? 2 : 0;
}

/** Short label for a result row. */
export function checkLabel({ trees, place: check }: ResultCheck) {
  // One or two cells of the map away: in the wood, or at its edge.
  if (trees) return trees.distance <= 20 ? "在林中或紧挨树林，可能被树挡住" : `可能被 ${trees.distance} m 外的树挡住`;
  if (!check) return "未见树遮挡，水面与建筑未查";
  const parts: string[] = [];
  if (check.water) parts.push("机位在水面");
  if (check.inside) parts.push("机位在建筑轮廓内");
  if (check.unknown) parts.push("机位处地形数据不全，未查遮挡");
  else if (check.blocked) parts.push(`${check.blocked.distance < 1 ? "紧邻的" : `${check.blocked.distance} m 处`}建筑高出视线 ${Math.max(1, check.blocked.above)} m`);
  else parts.push(`${CHECK_RADIUS / 1000} km 内未见${trees === null ? "树与" : ""}建筑遮挡`);
  return parts.join(" · ");
}

/** Targets that fit one check, the first ones first: at most CHECK_LIMIT positions and CHECK_TILE_LIMIT z14 tiles. */
export function fitTargets(targets: readonly CheckTarget[], tileOf: (point: Coordinate) => string) {
  const chosen: CheckTarget[] = [];
  const tiles = new Set<string>();
  for (const target of targets) {
    if (chosen.length === CHECK_LIMIT) break;
    const own = new Set(checkPoints(target).map(tileOf));
    const added = [...own].filter((key) => !tiles.has(key));
    // A later one may still lie on tiles already chosen.
    if (tiles.size + added.length > CHECK_TILE_LIMIT) continue;
    for (const key of added) tiles.add(key);
    chosen.push(target);
  }
  return { targets: chosen, tiles: tiles.size };
}
