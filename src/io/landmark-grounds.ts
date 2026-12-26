import { clearedGrounds, groundsAround, settleGrounds } from "keshiki-engine/core/buildings/grounds";
import { fromMercator, metersPerPixel } from "keshiki-engine/core/terrain/mercator";
import { encodeTerrarium, heightsOf } from "../domain/core/terrain.ts";
import type { ElevationTile } from "../domain/core/terrain.ts";

/*
 * Around some landmarks the preview corrects its data: a sea stack replaces the
 * mound the terrain source has in its place, a flattened knoll is raised to its
 * surveyed elevation, and scrub mapped as woodland grows no trees. A search
 * aims at the same landmarks, so it corrects them the same way.
 */

const centreOf = (zoom: number, x: number, y: number) => {
  const [latitude, longitude] = fromMercator((x + 0.5) / 2 ** zoom, (y + 0.5) / 2 ** zoom);
  return { latitude, longitude };
};
/** Corrected grounds on a tile or within half a tile of it: they reach a few hundred metres, a tile spans kilometres. */
const groundsOn = (zoom: number, x: number, y: number) =>
  groundsAround(centreOf(zoom, x, y)).filter(({ outline }) =>
    outline.some(([east, south]) => Math.abs(east * 2 ** zoom - x - 0.5) < 1 && Math.abs(south * 2 ** zoom - y - 0.5) < 1));

/** Corrects the loaded terrain tiles, replacing the changed ones (the originals stay as read). */
export function settleLandmarks(tiles: Map<string, ElevationTile>) {
  for (const [key, tile] of [...tiles]) {
    const [zoom, x, y] = key.split("/").map(Number);
    const grounds = groundsOn(zoom, x, y);
    if (!grounds.length) continue;
    const { width: size, height } = tile, elevations = heightsOf(tile);
    const spacingM = metersPerPixel(centreOf(zoom, x, y).latitude, zoom);
    settleGrounds({ zoom, left: x * size, top: y * size, size, spacingM, elevations }, grounds);
    tiles.set(key, { width: size, height, pixels: encodeTerrarium(elevations) });
  }
}

/** Whether no trees grow at a place on a map tile, given in shares of the tile. */
export function clearedOn(zoom: number, x: number, y: number) {
  const isCleared = clearedGrounds(groundsOn(zoom, x, y));
  return (u: number, v: number) => isCleared((x + u) / 2 ** zoom, (y + v) / 2 ** zoom);
}
