import { ElevationGrid } from "keshiki-engine/core/terrain/elevation-grid";
import type { Peak } from "keshiki-engine/core/terrain/elevation-grid";
import { loadPeakTile } from "keshiki-engine/data/peaks";
import { degrees } from "../domain/core/ephemeris.ts";
import type { MapPoint } from "../domain/core/map.ts";
import { decodeTerrarium, encodeTerrarium, terrainTile, tileKey } from "../domain/core/terrain.ts";
import type { ElevationTile } from "../domain/core/terrain.ts";
import { groundDistance, SKYLINE_RADIUS, travel } from "../domain/solve/position-alignment.ts";

/**
 * The terrain source cuts sharp summits (槍ヶ岳 by 48 m), and the preview raises
 * them to their surveyed elevation. A search aims at the same summits, so it
 * raises them the same way (docs/plan/reverse-planning.md).
 */
const PEAK_ZOOM = 12;
/** How far the raising of one summit reaches at most, metres (ElevationGrid.raise). */
const LIFT_REACH = 1000;

const around = (point: MapPoint, radius: number) =>
  [point, ...[0, 45, 90, 135, 180, 225, 270, 315].map((bearing) => travel(point, bearing, radius))];
const tilesAround = (points: readonly MapPoint[], radius: number, zoom: number) =>
  new Map(points.flatMap((point) => around(point, radius)).map((point) => terrainTile(point, zoom)).map((tile) => [tileKey(tile), tile]));

/** Surveyed summits an eye could aim at around the targets. */
async function summitsNear(targets: readonly MapPoint[]): Promise<Peak[]> {
  const tiles = [...tilesAround(targets, SKYLINE_RADIUS, PEAK_ZOOM).values()];
  const peaks = (await Promise.all(tiles.map((tile) => loadPeakTile(tile.z, tile.x, tile.y)))).flat();
  return peaks.filter((peak) => targets.some((target) =>
    groundDistance(target, { latitude: peak.latitude / degrees, longitude: peak.longitude / degrees }) <= SKYLINE_RADIUS));
}

const elevationsOf = ({ pixels }: ElevationTile) => {
  const heights = new Float32Array(pixels.length / 4);
  for (let index = 0; index < heights.length; index++) {
    const at = index * 4;
    heights[index] = pixels[at + 3] === 0 ? Number.NaN : decodeTerrarium(pixels[at], pixels[at + 1], pixels[at + 2]);
  }
  return heights;
};

/**
 * Raises the summits near the targets in the loaded tiles, replacing the
 * changed ones (the originals stay as read). Returns how many were raised, or
 * null when the surveyed elevations could not be read.
 */
export async function raiseSummits(tiles: Map<string, ElevationTile>, targets: readonly MapPoint[]): Promise<number | null> {
  let peaks: Peak[];
  try {
    peaks = await summitsNear(targets);
  } catch {
    return null;
  }
  if (!peaks.length) return 0;
  const raised = new Set<Peak>();
  for (const zoom of new Set([...tiles.keys()].map((key) => Number(key.split("/")[0])))) {
    const grid = new ElevationGrid(zoom), heights = new Map<string, Float32Array>();
    for (const [key, { x, y }] of tilesAround(targets, SKYLINE_RADIUS + LIFT_REACH, zoom)) {
      const tile = tiles.get(key);
      if (!tile) continue;
      const own = elevationsOf(tile);
      heights.set(key, own);
      await grid.load(x, y, async () => own);
    }
    for (const peak of peaks) if (grid.raise(peak)) raised.add(peak);
    for (const [key, own] of heights) tiles.set(key, { width: 512, height: 512, pixels: encodeTerrarium(own) });
  }
  return raised.size;
}
