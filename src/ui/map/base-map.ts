// The base map in the page's own dark blues: OpenFreeMap's dark style is nearly
// black, so it is brightened by kind of layer, and hill shading shows the terrain.
// The colours are those of the sister application HoshizoraMieru.
import type { ExpressionSpecification, LayerSpecification, Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import type { Locale } from "../../domain/i18n/locale.ts";
import { DEFAULT_TERRAIN_URL } from "../../domain/core/terrain.ts";

export const BASE_MAP_URL = "https://tiles.openfreemap.org/styles/dark";

const names: Record<Locale, string[]> = {
  "zh-CN": ["name:zh-Hans", "name:zh", "name"],
  en: ["name:en", "name_en", "name:latin", "name"],
  ja: ["name:ja", "name"],
};
const placeName = (locale: Locale) => ["coalesce", ...names[locale].map((key) => ["get", key])] as ExpressionSpecification;

function recolor(layer: LayerSpecification, locale: Locale): LayerSpecification {
  const paint = (values: object) => ({ ...layer, paint: { ...layer.paint, ...values } }) as LayerSpecification;
  if (layer.type === "background") return paint({ "background-color": "#1b2438" });
  if (layer.id === "water") return paint({ "fill-color": "#0c1a36" });
  if (layer.id === "waterway") return paint({ "line-color": "#2c5488" });
  // The original asks for a pattern its sprite does not have.
  if (layer.id === "landcover_wood") return { ...layer, paint: { "fill-color": "#1f3034", "fill-opacity": 0.6 } } as LayerSpecification;
  if (layer.id === "landuse_park") return paint({ "fill-color": "#1d2c34" });
  if (layer.id === "landcover_glacier") return paint({ "fill-color": "#3a4a68" });
  if (layer.type === "line" && layer.id.startsWith("highway"))
    // Streets stay behind the lines drawn over the map; the main roads give the bearings.
    return paint({ "line-color": layer.id.endsWith("casing") ? "#1b2438" : /major_inner|motorway/.test(layer.id) ? "#6d7fa6" : "#3d4b69" });
  // The style draws both nearly black.
  if (layer.id.startsWith("aeroway")) return layer.type === "line" ? paint({ "line-color": "#33405e" }) : paint({ "fill-color": "#222d45" });
  if (layer.id === "highway_name_motorway") return paint({ "text-color": "#9fadc9", "text-halo-color": "#10172a", "text-halo-width": 1 });
  if (layer.type === "symbol" && JSON.stringify(layer.layout?.["text-field"])?.includes("name"))
    return {
      ...paint({ "text-color": "#ccd7f0", "text-halo-color": "#10172a" }),
      // The dots of the cities are missing from the sprite too.
      layout: { ...layer.layout, "text-field": placeName(locale), "icon-image": "" },
    } as LayerSpecification;
  return layer;
}

export function dressBaseMap(style: StyleSpecification, locale: Locale): StyleSpecification {
  const layers = style.layers.map((layer) => recolor(layer, locale));
  const firstLine = layers.findIndex(({ type }) => type === "line");
  layers.splice(firstLine < 0 ? layers.length : firstLine, 0, {
    id: "tamatamatori-hillshade", type: "hillshade", source: "tamatamatori-terrain",
    paint: {
      "hillshade-exaggeration": 0.5, "hillshade-shadow-color": "#060a14",
      "hillshade-highlight-color": "#7f93bd", "hillshade-accent-color": "#0c1322",
    },
  });
  return {
    ...style,
    layers,
    sources: { ...style.sources, "tamatamatori-terrain": { type: "raster-dem", url: DEFAULT_TERRAIN_URL, encoding: "terrarium", tileSize: 512 } },
  };
}

/** Place names after a change of language, without loading the map again. */
export function renameBaseMap(map: MapLibreMap, locale: Locale) {
  for (const layer of map.getStyle()?.layers ?? [])
    if (layer.type === "symbol" && !layer.id.startsWith("tamatamatori") && JSON.stringify(layer.layout?.["text-field"])?.includes("name"))
      map.setLayoutProperty(layer.id, "text-field", placeName(locale));
}
