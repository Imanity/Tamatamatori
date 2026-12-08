import decodeWebp, { init as initWebp } from '@jsquash/webp/decode.js';
import wasm from '@jsquash/webp/codec/dec/webp_dec.wasm';
import { elevationTiles } from '../../src/io/elevation.ts';
import { sampleLightPollution, lightPollutionAtlas } from '../../src/io/light-pollution.ts';
import { DEFAULT_TERRAIN_URL } from '../../src/domain/core/terrain.ts';

let ready;
/** No filesystem or runtime WASM compilation: Workers supplies a compiled module. */
export async function decodeTile(blob) {
  globalThis.ImageData ??= class ImageData {
    constructor(data, width, height) { Object.assign(this, { data, width, height }); }
  };
  await (ready ??= initWebp(wasm));
  const image = await decodeWebp(await blob.arrayBuffer());
  if (image.width !== 512 || image.height !== 512) throw new Error('无法解码 512 像素地形瓦片');
  return { width: image.width, height: image.height, pixels: image.data };
}

export function workerEnvironment(assets) {
  const cache = new Map();
  let decoded = 0;
  return {
    terrain: (points, signal, progress, focus) => elevationTiles(points, DEFAULT_TERRAIN_URL, signal, progress, async (blob) => {
      if (++decoded > 64) throw new Error('云端本轮地形解码超过 64 张预算，请缩小范围或日期。');
      return decodeTile(blob);
    }, focus, { cache, cacheLimit: 8, tileLimit: 40, concurrency: 2 }),
    lightPollution: (place, signal) => sampleLightPollution(place, signal, async (file) => {
      const response = await assets.fetch(new Request(`https://assets.local/${lightPollutionAtlas.directory}${file}`, { signal }));
      if (!response.ok) throw new Error('光污染资源读取失败');
      return response.arrayBuffer();
    }),
  };
}
