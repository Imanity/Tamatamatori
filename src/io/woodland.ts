import { COVER_TILE_SIZE, landCover, TREE_CLASSES } from "keshiki-engine/data/forest-tiles";
import type { Coordinate, Woodland } from "../domain/solve/feasibility.ts";
import { clearedOn } from "./landmark-grounds.ts";

/**
 * Where there is woodland, from the same ESA WorldCover 2021 map the preview
 * plants its trees by. Its cells are 10 m; z13 comes close to that.
 */
const ZOOM = 13;
/** Tiles read for one check; a wider one takes the next coarser zoom. */
const TILE_LIMIT = 64;
const cache = new Map<string, Promise<Uint8Array | null>>();

/** Whether each cell of a tile is woodland, 1 or 0; null at sea, where the map has no tile. */
async function decode(zoom: number, x: number, y: number) {
  const pixels = await landCover(zoom)(x, y);
  return pixels && woodlandOf(pixels, zoom, x, y);
}
export function woodlandOf(pixels: ArrayLike<number>, zoom: number, x: number, y: number) {
  const isCleared = clearedOn(zoom, x, y);
  const share = (cell: number) => (cell + 0.5) / COVER_TILE_SIZE;
  return Uint8Array.from({ length: COVER_TILE_SIZE ** 2 }, (_, index) => Number(TREE_CLASSES.includes(pixels[4 * index])
    && !isCleared(share(index % COVER_TILE_SIZE), share(Math.floor(index / COVER_TILE_SIZE)))));
}
function tile(zoom: number, x: number, y: number) {
  const key = `${zoom}/${x}/${y}`;
  const known = cache.get(key);
  if (known) return known;
  const loading = decode(zoom, x, y);
  // A failed tile is asked for again next time.
  loading.catch(() => cache.delete(key));
  cache.set(key, loading);
  if (cache.size > 2 * TILE_LIMIT) cache.delete(cache.keys().next().value!);
  return loading;
}

/** Position on the map of a zoom, in tiles. */
function position({ latitude, longitude }: Coordinate, zoom: number) {
  const scale = 2 ** zoom, phi = (latitude * Math.PI) / 180;
  return { x: ((longitude + 180) / 360) * scale, y: ((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * scale };
}
function tilesUnder(points: readonly Coordinate[], zoom: number) {
  const tiles = new Map<string, { x: number; y: number }>();
  for (const point of points) {
    const at = position(point, zoom), x = Math.floor(at.x), y = Math.floor(at.y);
    tiles.set(`${x}/${y}`, { x, y });
  }
  return tiles;
}

/** Reads the map under the points; the answer is null where it was not read. */
export async function loadWoodland(points: readonly Coordinate[], signal: AbortSignal, onProgress?: (done: number, total: number) => void): Promise<Woodland> {
  let zoom = ZOOM, tiles = tilesUnder(points, zoom);
  while (tiles.size > TILE_LIMIT) tiles = tilesUnder(points, --zoom);
  const cells = new Map<string, Uint8Array | null>();
  const queue = [...tiles];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      signal.throwIfAborted();
      const [key, { x, y }] = next;
      cells.set(key, await tile(zoom, x, y));
      onProgress?.(cells.size, tiles.size);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  signal.throwIfAborted();
  return (latitude, longitude) => {
    const at = position({ latitude, longitude }, zoom), x = Math.floor(at.x), y = Math.floor(at.y);
    const found = cells.get(`${x}/${y}`);
    if (!found) return found === null ? false : null;
    return found[Math.floor((at.y - y) * COVER_TILE_SIZE) * COVER_TILE_SIZE + Math.floor((at.x - x) * COVER_TILE_SIZE)] === 1;
  };
}
