// The base map: the page's own colours, place names in the page's language, hills.
import test from "node:test";
import assert from "node:assert/strict";
import { dressBaseMap, renameBaseMap } from "../../src/ui/map/base-map.ts";

const style = () => ({
  version: 8, sources: { openmaptiles: { type: "vector" } },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#000" } },
    { id: "water", type: "fill", source: "openmaptiles", paint: { "fill-color": "#000", "fill-antialias": false } },
    { id: "highway_minor", type: "line", source: "openmaptiles", paint: { "line-color": "#111" } },
    { id: "highway_motorway_inner", type: "line", source: "openmaptiles", paint: { "line-color": "#111" } },
    { id: "place_city", type: "symbol", source: "openmaptiles", layout: { "text-field": ["get", "name_en"], "icon-image": "dot" }, paint: {} },
    { id: "road_oneway", type: "symbol", source: "openmaptiles", layout: { "icon-image": "oneway" }, paint: {} },
  ],
});
const layer = ({ layers }, id) => layers.find((entry) => entry.id === id);

test("底图：按图层换色并保留其余样式，山影垫在道路之下，不改动原样式", () => {
  const original = style(), dressed = dressBaseMap(original, "zh-CN");
  assert.deepEqual(original, style());
  assert.deepEqual(layer(dressed, "water").paint, { "fill-color": "#0c1a36", "fill-antialias": false });
  assert.notEqual(layer(dressed, "highway_minor").paint["line-color"], layer(dressed, "highway_motorway_inner").paint["line-color"]);
  const ids = dressed.layers.map(({ id }) => id);
  assert.equal(ids.indexOf("tamatamatori-hillshade"), ids.indexOf("water") + 1); assert.ok(ids.indexOf("tamatamatori-hillshade") < ids.indexOf("highway_minor"));
  assert.equal(dressed.sources["tamatamatori-terrain"].encoding, "terrarium"); assert.ok(dressed.sources.openmaptiles);
});

test("底图地名随界面语言，切换语言时就地改名；没有地名的图层不动", () => {
  const field = (locale) => JSON.stringify(layer(dressBaseMap(style(), locale), "place_city").layout["text-field"]);
  assert.match(field("zh-CN"), /^\["coalesce",\["get","name:zh-Hans"\].*\["get","name"\]\]$/);
  assert.match(field("ja"), /name:ja/); assert.match(field("en"), /name:en/);
  assert.equal(layer(dressBaseMap(style(), "ja"), "road_oneway").layout["icon-image"], "oneway");
  const renamed = [];
  renameBaseMap({ getStyle: () => dressBaseMap(style(), "zh-CN"), setLayoutProperty: (...change) => renamed.push(change) }, "ja");
  assert.deepEqual(renamed.map(([id, property]) => [id, property]), [["place_city", "text-field"]]);
  assert.match(JSON.stringify(renamed[0][2]), /name:ja/);
});
