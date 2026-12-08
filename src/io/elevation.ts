import { sampleElevationTile, terrainTile, tileSampler, TERRAIN_ZOOM } from "../domain/core/terrain.ts";
import type { ElevationTile } from "../domain/core/terrain.ts";
import type { MapPoint } from "../domain/core/map.ts";
import { groundDistance } from "../domain/solve/position-alignment.ts";

interface Metadata {
  tiles: string[];
  bounds?: number[];
}
const metadataCache = new Map<string, Promise<Metadata>>();
const tileCache = new Map<string, ElevationTile>();

function checkAbort(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("请求已取消", "AbortError");
}

async function request<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  signal?: AbortSignal,
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 15000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`地形数据请求失败（${response.status}）`);
    return await read(response);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function metadata(url: string) {
  let pending = metadataCache.get(url);
  if (!pending) {
    pending = request(url, (response) => response.json())
      .then((data: Record<string, unknown>) => {
        if (
          data.encoding !== "terrarium" ||
          (data.scheme && data.scheme !== "xyz") ||
          !Array.isArray(data.tiles) ||
          !data.tiles.length ||
          !data.tiles.every(
            (tile) =>
              typeof tile === "string" &&
              tile.includes("{z}") &&
              tile.includes("{x}") &&
              tile.includes("{y}"),
          )
        )
          throw new Error("地形源需为 xyz / Terrarium 瓦片");
        return {
          tiles: data.tiles as string[],
          bounds: Array.isArray(data.bounds)
            ? (data.bounds as number[])
            : undefined,
        };
      })
      .catch((error) => {
        metadataCache.delete(url);
        throw error;
      });
    metadataCache.set(url, pending);
  }
  return pending;
}

/** Turns a fetched terrain tile into RGBA pixels: the browser's own decoder here, a WebP decoder on the command line. */
export type TileDecoder = (blob: Blob) => Promise<ElevationTile>;

async function decodeImage(blob: Blob): Promise<ElevationTile> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob, {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
  } catch {
    throw new Error("地形瓦片图像无法解码，请重试。");
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context || bitmap.width !== 512 || bitmap.height !== 512)
      throw new Error("无法解码 512 像素地形瓦片");
    context.drawImage(bitmap, 0, 0);
    return {
      width: bitmap.width,
      height: bitmap.height,
      pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data,
    };
  } finally {
    bitmap.close();
  }
}

export async function groundElevation(
  point: MapPoint,
  url: string,
  signal: AbortSignal,
  zoom = TERRAIN_ZOOM,
) {
  checkAbort(signal);
  if (!Number.isInteger(zoom) || zoom < 0 || zoom > TERRAIN_ZOOM)
    throw new RangeError("地形采样级别超出当前来源范围");
  const info = await metadata(url);
  checkAbort(signal);
  if (
    info.bounds &&
    (point.latitude < info.bounds[1] || point.latitude > info.bounds[3])
  )
    throw new RangeError("当前机位超出地形数据覆盖范围");
  const position = terrainTile(point, zoom);
  const tileUrl = info.tiles[0]
    .replace("{z}", String(position.z))
    .replace("{x}", String(position.x))
    .replace("{y}", String(position.y));
  let tile = tileCache.get(tileUrl);
  if (!tile) {
    const blob = await request(tileUrl, (response) => response.blob(), signal);
    tile = await decodeImage(blob);
    checkAbort(signal);
    tileCache.set(tileUrl, tile);
    if (tileCache.size > 8) tileCache.delete(tileCache.keys().next().value!);
  } else {
    tileCache.delete(tileUrl);
    tileCache.set(tileUrl, tile);
  }
  try {
    return {
      height: sampleElevationTile(tile, position.u, position.v),
      zoom: position.z,
    };
  } catch (error) {
    tileCache.delete(tileUrl);
    throw error;
  }
}

// Decoded tiles kept for line sampling (推算 · 找机位); each is 1 MiB of RGBA.
const lineCache = new Map<string, ElevationTile>();
/** Tiles of one tier: the whole read, or the near or far part around a focus. */
export const LINE_TILE_LIMIT = 40;
/** Coarsest zoom a wide search may fall back to. */
export const LINE_MIN_ZOOM = 10;
/** Beyond LINE_NEAR_DISTANCE of the focus, one zoom coarser still (about 120 m pixels at 35°): a whole 100 km disc fits. */
export const LINE_FAR_MIN_ZOOM = 9;
/**
 * Around a focus (the ground target), points within this distance keep the
 * terrain a 30 km search reads; the rest is read coarser (docs/plan/limits.md).
 */
export const LINE_NEAR_DISTANCE = 30_000;

type TileKeys = Map<string, { z: number; x: number; y: number }>;
/** The finest zoom (z12 down to `lowest`) whose tiles under the points stay within LINE_TILE_LIMIT, or the count at `lowest`. */
function tier(points: readonly MapPoint[], lowest = LINE_MIN_ZOOM): { zoom: number; keys: TileKeys } | { over: number } {
  let keys: TileKeys = new Map();
  for (let zoom = TERRAIN_ZOOM; zoom >= lowest; zoom--) {
    keys = new Map();
    for (const point of points) {
      const tile = terrainTile(point, zoom);
      keys.set(`${tile.z}/${tile.x}/${tile.y}`, tile);
    }
    if (keys.size <= LINE_TILE_LIMIT) return { zoom, keys };
  }
  return { over: keys.size };
}

/**
 * The tiles under the points: z12 when they fit within LINE_TILE_LIMIT, else
 * a coarser zoom down to z10. With a `focus` and a read wider than z12 allows,
 * the points within LINE_NEAR_DISTANCE of it keep their own tier (as fine as a
 * 30 km search) and the rest gets another; `zoom` is the finest of `zooms`.
 */
export function lineTiles(points: readonly MapPoint[], inside: (point: MapPoint) => boolean = () => true, focus?: MapPoint) {
  const usable = points.filter(inside);
  const whole = tier(usable);
  // The solver's own distance (it places the points with the same sphere), with 1 m for rounding:
  // a search within 30 km has no far points and reads exactly as before.
  const isNear = (point: MapPoint) => !focus || groundDistance(point, focus) <= LINE_NEAR_DISTANCE + 1;
  const far = focus ? usable.filter((point) => !isNear(point)) : [];
  if ("zoom" in whole && (whole.zoom === TERRAIN_ZOOM || !far.length)) return { ...whole, zooms: [whole.zoom] };
  if (far.length) {
    const fine = tier(usable.filter(isNear)), coarse = tier(far, LINE_FAR_MIN_ZOOM);
    if ("zoom" in fine && "zoom" in coarse)
      return { zoom: fine.zoom, zooms: [...new Set([fine.zoom, coarse.zoom])], keys: new Map([...coarse.keys, ...fine.keys]) };
  }
  if ("zoom" in whole) return { ...whole, zooms: [whole.zoom] };
  throw new RangeError(`推算范围经过 ${whole.over} 块地形瓦片，超过单次 ${LINE_TILE_LIMIT} 块的上限，请缩小最远距离。`);
}

/**
 * Loads every tile under the given points (z12, or a coarser zoom when z12
 * would need more than LINE_TILE_LIMIT tiles) and returns a synchronous
 * sampler (null outside the loaded tiles, the source bounds or valid pixels).
 */
export async function elevationTiles(
  points: readonly MapPoint[],
  url: string,
  signal: AbortSignal,
  onProgress?: (done: number, total: number) => void,
  decode: TileDecoder = decodeImage,
  /** The ground target: the terrain within LINE_NEAR_DISTANCE of it stays fine in a wide read. */
  focus?: MapPoint,
  /** Runtime-specific budgets; browser callers retain the original shared cache. */
  options: { cache?: Map<string, ElevationTile>; cacheLimit?: number; tileLimit?: number; concurrency?: number } = {},
) {
  checkAbort(signal);
  const info = await metadata(url);
  checkAbort(signal);
  const inside = (point: MapPoint) =>
    !info.bounds || (point.latitude >= info.bounds[1] && point.latitude <= info.bounds[3]);
  const { zoom, zooms, keys } = lineTiles(points, inside, focus);
  if (keys.size > (options.tileLimit ?? Infinity))
    throw new RangeError(`云端单次地形读取需要 ${keys.size} 块，超过 ${options.tileLimit} 块预算；请缩小范围或日期。`);
  const cache = options.cache ?? lineCache;
  const loaded = new Map<string, ElevationTile>();
  let done = 0;
  onProgress?.(0, keys.size);
  const queue = [...keys];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [key, tile] = next;
      const tileUrl = info.tiles[0].replace("{z}", String(tile.z)).replace("{x}", String(tile.x)).replace("{y}", String(tile.y));
      let decoded = cache.get(tileUrl);
      if (!decoded) {
        const blob = await request(tileUrl, (response) => response.blob(), signal);
        decoded = await decode(blob);
        checkAbort(signal);
        cache.set(tileUrl, decoded);
        if (cache.size > (options.cacheLimit ?? 2 * LINE_TILE_LIMIT + 8)) cache.delete(cache.keys().next().value!);
      }
      loaded.set(key, decoded);
      onProgress?.(++done, keys.size);
    }
  };
  await Promise.all(Array.from({ length: options.concurrency ?? 4 }, worker));
  // The tiles travel with the sampler so a worker can rebuild it (structured clone).
  return Object.assign(tileSampler(loaded, info.bounds), { tiles: loaded as ReadonlyMap<string, ElevationTile>, bounds: info.bounds, zoom, zooms });
}
