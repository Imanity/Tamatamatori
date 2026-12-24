import test from "node:test";
import assert from "node:assert/strict";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { elevationTiles } from "../../src/io/elevation.ts";

function imageEnvironment(t, { transparent = false } = {}) {
  const pixels = new Uint8ClampedArray(512 * 512 * 4);
  for (let index = 0; index < pixels.length; index += 4)
    pixels.set([131, 232, 0, transparent ? 0 : 255], index);
  let closed = 0;
  const originals = ["document", "createImageBitmap"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]);
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        getContext: () => ({
          drawImage() {},
          getImageData: () => ({ data: pixels }),
        }),
      }),
    },
  });
  Object.defineProperty(globalThis, "createImageBitmap", {
    configurable: true,
    value: async () => ({
      width: 512,
      height: 512,
      close() {
        closed++;
      },
    }),
  });
  t.after(() => {
    for (const [name, original] of originals) {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    }
  });
  return { closed: () => closed };
}
function metadata(id, encoding = "terrarium") {
  return {
    encoding,
    scheme: "xyz",
    tiles: [`https://terrain.test/${id}/{z}/{x}/{y}.webp`],
    bounds: [-180, -85.05, 180, 85.05],
  };
}

const tileOf = (id, change = {}) => async (url) => String(url).endsWith(".json")
  ? Response.json({ ...metadata(id), ...change })
  : new Response(new Blob([new Uint8Array([1])]));
const signal = () => new AbortController().signal;

test("沿线高程按瓦片读取并缓存，进度从零到齐，释放位图资源", async (t) => {
  const image = imageEnvironment(t), url = "https://terrain.test/cache.json";
  const fetch = t.mock.method(globalThis, "fetch", tileOf("cache"));
  const progress = [];
  const sampler = await elevationTiles([initialPlan], url, signal(), (done, total) => progress.push([done, total]));
  assert.ok(Math.abs(sampler(initialPlan.latitude, initialPlan.longitude) - 1000) < 1e-8);
  assert.equal(sampler.zoom, 12); assert.equal(sampler.raised, 0);
  assert.deepEqual(progress, [[0, 1], [1, 1]]);
  assert.ok(String(fetch.mock.calls[1].arguments[0]).includes("/12/"));
  await elevationTiles([initialPlan], url, signal());
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(image.closed(), 1);
  // Outside the loaded tiles there is no elevation to report.
  assert.equal(sampler(0, 0), null);
});

test("地形请求已取消时不发出请求，覆盖外和编码错误不会伪造高程", async (t) => {
  imageEnvironment(t);
  const controller = new AbortController();
  controller.abort();
  const fetch = t.mock.method(globalThis, "fetch", async (url) =>
    tileOf("bounds", String(url).includes("wrong") ? { encoding: "mapbox" } : {})(url));
  await assert.rejects(elevationTiles([initialPlan], "https://terrain.test/canceled.json", controller.signal), { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(elevationTiles([initialPlan], "https://terrain.test/wrong.json", signal()), /Terrarium/);
  const pole = { longitude: 0, latitude: 89 };
  const sampler = await elevationTiles([pole], "https://terrain.test/bounds.json", signal());
  assert.equal(sampler(pole.latitude, pole.longitude), null);
});

test("元数据返回后检查取消状态，不继续下载过期范围的瓦片", async (t) => {
  let resolveMetadata;
  const fetch = t.mock.method(globalThis, "fetch", () => new Promise((resolve) => { resolveMetadata = resolve; }));
  const controller = new AbortController();
  const result = elevationTiles([initialPlan], "https://terrain.test/inflight.json", controller.signal);
  controller.abort();
  resolveMetadata(Response.json(metadata("inflight")));
  await assert.rejects(result, { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 1);
});

test("透明高程不作为海平面，失败的瓦片可在重试时重新下载", async (t) => {
  imageEnvironment(t, { transparent: true });
  let broken = true;
  const url = "https://terrain.test/missing.json", answer = tileOf("missing");
  t.mock.method(globalThis, "fetch", async (address) =>
    broken && String(address).endsWith(".webp") ? new Response("", { status: 503 }) : answer(address));
  await assert.rejects(elevationTiles([initialPlan], url, signal()), /503/);
  broken = false;
  assert.equal((await elevationTiles([initialPlan], url, signal()))(initialPlan.latitude, initialPlan.longitude), null);
});
