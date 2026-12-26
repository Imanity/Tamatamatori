import type { MapPoint } from "./map.ts";
import { isMapPosition } from "./map.ts";
import { normalizeLongitude } from "./plan.ts";

export const TERRAIN_ZOOM = 12;
export const DEFAULT_TERRAIN_URL = "https://tiles.mapterhorn.com/tilejson.json";
export const DEFAULT_WATER_URL = "https://tiles.openfreemap.org/planet";

export interface ElevationTile {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
}

export function terrainTile(point: MapPoint, zoom = TERRAIN_ZOOM) {
  if (!isMapPosition(point) || !Number.isInteger(zoom) || zoom < 0 || zoom > 22)
    throw new RangeError("机位或地形瓦片级别超出范围");
  const scale = 2 ** zoom;
  const worldX = ((normalizeLongitude(point.longitude) + 180) / 360) * scale;
  const latitude = (point.latitude * Math.PI) / 180;
  const worldY = Math.max(
    0,
    Math.min(
      scale - Number.EPSILON * scale,
      ((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2) * scale,
    ),
  );
  const x = Math.floor(worldX),
    y = Math.floor(worldY);
  return { z: zoom, x, y, u: worldX - x, v: worldY - y };
}

export function decodeTerrarium(
  red: number,
  green: number,
  blue: number,
  alpha = 255,
) {
  const value = red * 256 + green + blue / 256 - 32768;
  if (alpha === 0 || !Number.isFinite(value) || value < -12000 || value > 10000)
    throw new RangeError("地形像素缺失或高程无效");
  return value;
}

/** Every height of a tile, NaN where a pixel is missing. */
export function heightsOf({ pixels }: ElevationTile) {
  const heights = new Float32Array(pixels.length / 4);
  for (let index = 0; index < heights.length; index++) {
    const at = index * 4;
    heights[index] = pixels[at + 3] === 0 ? Number.NaN : decodeTerrarium(pixels[at], pixels[at + 1], pixels[at + 2]);
  }
  return heights;
}

/** Heights as Terrarium pixels, the reverse of `decodeTerrarium`; NaN becomes a transparent (missing) pixel. */
export function encodeTerrarium(heights: Float32Array) {
  const pixels = new Uint8ClampedArray(heights.length * 4);
  heights.forEach((height, index) => {
    if (Number.isNaN(height)) return;
    const value = Math.round((height + 32768) * 256);
    pixels.set([value >> 16, (value >> 8) & 255, value & 255, 255], index * 4);
  });
  return pixels;
}

export function sampleElevationTile(tile: ElevationTile, u: number, v: number) {
  if (
    !Number.isFinite(u) ||
    !Number.isFinite(v) ||
    u < 0 ||
    u > 1 ||
    v < 0 ||
    v > 1 ||
    tile.width < 1 ||
    tile.height < 1 ||
    tile.pixels.length !== tile.width * tile.height * 4
  )
    throw new RangeError("地形采样坐标或像素数据无效");
  const x = Math.max(0, Math.min(tile.width - 1, u * tile.width - 0.5));
  const y = Math.max(0, Math.min(tile.height - 1, v * tile.height - 0.5));
  const x0 = Math.floor(x),
    y0 = Math.floor(y),
    dx = x - x0,
    dy = y - y0;
  const heights = [
    [x0, y0, (1 - dx) * (1 - dy)],
    [Math.min(x0 + 1, tile.width - 1), y0, dx * (1 - dy)],
    [x0, Math.min(y0 + 1, tile.height - 1), (1 - dx) * dy],
    [
      Math.min(x0 + 1, tile.width - 1),
      Math.min(y0 + 1, tile.height - 1),
      dx * dy,
    ],
  ];
  let height = 0;
  for (const [px, py, weight] of heights) {
    if (!weight) continue;
    const index = (py * tile.width + px) * 4;
    height +=
      decodeTerrarium(
        tile.pixels[index],
        tile.pixels[index + 1],
        tile.pixels[index + 2],
        tile.pixels[index + 3],
      ) * weight;
  }
  return height;
}

/** Ground size of one pixel of a 512 px terrain tile at this zoom and latitude, metres. */
export const tilePixel = (zoom: number, latitude: number) => (40_075_016.686 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom / 512;

/** Key of a tile in `tileSampler` maps: "z/x/y". */
export const tileKey = (tile: { z: number; x: number; y: number }) => `${tile.z}/${tile.x}/${tile.y}`;

/**
 * Synchronous ground sampler over decoded tiles of one zoom (z12, or coarser
 * for a wide search; read from the keys): null outside the loaded tiles,
 * outside the source's latitude bounds or on invalid pixels. Shared by the
 * main thread and the 推算 worker.
 */
/**
 * A synchronous sampler over loaded tiles. The tiles may be of several zooms
 * (a search reads the ground near its target finer than far out): each point
 * uses the finest tile that covers it.
 */
export function tileSampler(tiles: ReadonlyMap<string, ElevationTile>, bounds?: readonly number[]) {
  const zooms = [...new Set([...tiles.keys()].map((key) => Number(key.split("/")[0])))].sort((a, b) => b - a);
  if (!zooms.length) zooms.push(TERRAIN_ZOOM);
  return (latitude: number, longitude: number) => {
    if (bounds && (latitude < bounds[1] || latitude > bounds[3])) return null;
    for (const zoom of zooms) {
      let position;
      try {
        position = terrainTile({ latitude, longitude }, zoom);
      } catch {
        return null;
      }
      const tile = tiles.get(tileKey(position));
      if (!tile) continue;
      try {
        return sampleElevationTile(tile, position.u, position.v);
      } catch {
        return null;
      }
    }
    return null;
  };
}
