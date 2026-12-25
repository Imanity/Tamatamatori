// The map's own sources and layers over the base map: the view cone, body
// azimuth lines and their labels, the eclipse band, aurora and tide marks, and
// the 推算 targets and results. MapPanel adds them once the style loads and
// updates them on every draw.
import type { Map as MapLibreMap, GeoJSONSource } from "maplibre-gl";
import { getLocale, t, generated } from "../../domain/i18n/locale";
import type { ShootingPlan } from "../../domain/core/plan";
import { lineLabels } from "../../domain/sun-moon/body-lines";
import type { BodyLine } from "../../domain/sun-moon/body-lines";
import { unwrap } from "../../domain/sun-moon/eclipses";
import type { CentralPath } from "../../domain/sun-moon/eclipses";
import { destination, isMapPosition, nearbyLongitude, viewGeometry, viewRadiusMeters, VIEW_REACH_PX } from "../../domain/core/map";

export const viewSourceId = "tamatamatori-view";
const linesSourceId = "tamatamatori-body-lines";
const labelSourceId = "tamatamatori-line-labels";
const eclipseSourceId = "tamatamatori-eclipse";
const environmentSourceId = "tamatamatori-environment";
const alignmentSourceId = "tamatamatori-alignment";
export const emptyFeatures: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
export type EclipseMap = { kind: CentralPath["kind"]; path: CentralPath; footprint: [number, number][] | null } | null;

/** Central eclipse band (both edges), its centre line and the umbra at the shooting instant. */
function eclipseGeometry(eclipse: EclipseMap): GeoJSON.FeatureCollection {
  if (!eclipse) return { type: "FeatureCollection", features: [] };
  const features: GeoJSON.Feature[] = [];
  const side = (index: 0 | 1) => eclipse.path.samples.map((sample) => sample.edges[index]).filter((point): point is [number, number] => !!point);
  const ring = unwrap([...side(0), ...side(1).reverse()]);
  if (ring.length >= 4) features.push({ type: "Feature", properties: { kind: "band" }, geometry: { type: "Polygon", coordinates: [[...ring, ring[0]]] } });
  const centre = unwrap(eclipse.path.samples.map((sample) => sample.centre));
  if (centre.length >= 2) features.push({ type: "Feature", properties: { kind: "centre" }, geometry: { type: "LineString", coordinates: centre } });
  if (eclipse.footprint) {
    const outline = unwrap(eclipse.footprint);
    features.push({ type: "Feature", properties: { kind: "umbra" }, geometry: { type: "Polygon", coordinates: [[...outline, outline[0]]] } });
  }
  return { type: "FeatureCollection", features };
}
export const bodyNames = { sun: "太阳", moon: "月亮", core: "银心" } as const;
export const bodyColors = { sun: "#ffb454", moon: "#a9c0ff", core: "#c79bff" } as const;
/** Alignment lines by the kind of body: the Sun and the Moon as their azimuth lines; fixed bodies by kind. */
const alignmentColor = (kind: string) =>
  kind === "sun" || kind === "moon" || kind === "core" ? bodyColors[kind] : kind === "deepSky" ? "#f0a0d0" : "#8fd0e8";

/** Shorter on a small map, so that the lines and the names at their ends stay on it. */
export function viewReach(map: MapLibreMap) {
  const { clientWidth, clientHeight } = map.getContainer();
  return Math.min(VIEW_REACH_PX, Math.max(64, 0.27 * Math.min(clientWidth || Infinity, clientHeight || Infinity)));
}
const radiusOn = (map: MapLibreMap, plan: ShootingPlan) => viewRadiusMeters(plan, map.getZoom(), viewReach(map));
/** Body azimuth lines from the camera, as long as the view cone at this zoom. */
function lineGeometry(plan: ShootingPlan, lines: BodyLine[], radius: number): GeoJSON.FeatureCollection {
  if (radius < 1 || !isMapPosition(plan)) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: lines.map((line) => {
      const end = destination(plan, line.azimuth, radius * (line.kind === "now" ? 1.4 : 1.15));
      return {
        type: "Feature",
        properties: { body: line.body, kind: line.kind, above: line.above },
        geometry: { type: "LineString", coordinates: [[plan.longitude, plan.latitude], [nearbyLongitude(end.longitude, plan.longitude), end.latitude]] },
      };
    }),
  };
}
/** The text anchor that puts a label outside the end of a line pointing `angle` (degrees clockwise from screen up). */
function outward(angle: number) {
  const anchors = ["bottom", "bottom-left", "left", "top-left", "top", "top-right", "right", "bottom-right"] as const;
  return anchors[Math.round((((angle % 360) + 360) % 360) / 45) % 8];
}
/** Names at the ends of the body lines (rises and sets with their times) and of the shooting direction. */
function labelGeometry(plan: ShootingPlan, lines: BodyLine[], radius: number, bearing: number): GeoJSON.FeatureCollection {
  if (radius < 1 || !isMapPosition(plan)) return { type: "FeatureCollection", features: [] };
  const point = (azimuth: number, distance: number, properties: { text: string; color: string; offset: number; rank: number }): GeoJSON.Feature => {
    const end = destination(plan, azimuth, distance);
    return {
      type: "Feature",
      properties: { ...properties, anchor: outward(azimuth - bearing) },
      geometry: { type: "Point", coordinates: [nearbyLongitude(end.longitude, plan.longitude), end.latitude] },
    };
  };
  return {
    type: "FeatureCollection",
    features: [
      ...lineLabels(lines, plan.timeZone).map((label) =>
        point(label.azimuth, radius * (label.ring === "now" ? 1.4 : 1.15), { text: generated(label.text), color: label.body ? bodyColors[label.body] : "#ccd7f0", offset: 0.4, rank: label.ring === "now" ? 1 : 2 })),
      // Clear of the direction handle at the end of that line.
      point(plan.azimuth, radius, { text: t("拍摄方向"), color: "#7fe3c0", offset: 1.4, rank: 0 }),
    ],
  };
}

/** What the overlays show; MapPanel keeps the latest in a ref. */
export type OverlayData = {
  plan: ShootingPlan;
  lines: BodyLine[];
  eclipse: EclipseMap;
  environment: GeoJSON.FeatureCollection;
  alignmentFeatures: GeoJSON.FeatureCollection;
  /** The kind of the 推算 body (sun, moon, core, star, deepSky), for the line colour. */
  alignmentKind: string;
};
/** What was last written to the map, so that unchanged data is not written again. */
export type DrawnOverlays = {
  lines: string;
  labels: string;
  eclipse?: EclipseMap;
  environment?: GeoJSON.FeatureCollection;
  alignment?: GeoJSON.FeatureCollection;
  kind: string;
};
export const drawnOverlays = (): DrawnOverlays => ({ lines: "", labels: "", kind: "" });

/** Adds the sources and layers, in drawing order, with the current data. */
export function addOverlays(map: MapLibreMap, data: OverlayData, drawn: DrawnOverlays) {
  map.addSource(viewSourceId, {
    type: "geojson",
    data: viewGeometry(data.plan, map.getZoom(), viewReach(map)),
  });
  map.addLayer({
    id: "tamatamatori-field",
    type: "fill",
    source: viewSourceId,
    filter: ["==", ["get", "kind"], "field"],
    paint: {
      "fill-color": "#7fe3c0",
      "fill-opacity": 0.16,
      "fill-outline-color": "#7fe3c0",
    },
  });
  // Aurora nowcast, oval edge and view line; the tide cell.
  map.addSource(environmentSourceId, { type: "geojson", data: data.environment });
  drawn.environment = data.environment;
  map.addLayer({
    id: "tamatamatori-aurora-cells", type: "fill", source: environmentSourceId,
    filter: ["==", ["get", "kind"], "aurora-cell"],
    paint: { "fill-color": "#3fd08a", "fill-opacity": ["match", ["get", "band"], 3, 0.5, 2, 0.32, 0.16] },
  });
  map.addLayer({
    id: "tamatamatori-aurora-edge", type: "line", source: environmentSourceId,
    filter: ["==", ["get", "kind"], "aurora-edge"],
    paint: { "line-color": "#3fd08a", "line-width": 1.8, "line-opacity": 0.85 },
  });
  map.addLayer({
    id: "tamatamatori-aurora-view", type: "line", source: environmentSourceId,
    filter: ["==", ["get", "kind"], "aurora-view"],
    paint: { "line-color": "#3fd08a", "line-width": 1.4, "line-opacity": 0.75, "line-dasharray": [4, 3] },
  });
  map.addLayer({
    id: "tamatamatori-tide-cell", type: "circle", source: environmentSourceId,
    filter: ["==", ["get", "kind"], "tide-cell"],
    paint: { "circle-radius": 6, "circle-color": "#7db4ea", "circle-opacity": 0.85, "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 },
  });
  // Eclipse band under everything else drawn for the shot.
  map.addSource(eclipseSourceId, { type: "geojson", data: eclipseGeometry(data.eclipse) });
  drawn.eclipse = data.eclipse;
  map.addLayer({
    id: "tamatamatori-eclipse-band", type: "fill", source: eclipseSourceId,
    filter: ["==", ["get", "kind"], "band"],
    paint: { "fill-color": "#9a7bd0", "fill-opacity": 0.2 },
  });
  map.addLayer({
    id: "tamatamatori-eclipse-edge", type: "line", source: eclipseSourceId,
    filter: ["==", ["get", "kind"], "band"],
    paint: { "line-color": "#c3a8f0", "line-width": 1.2, "line-opacity": 0.8 },
  });
  map.addLayer({
    id: "tamatamatori-eclipse-centre", type: "line", source: eclipseSourceId,
    filter: ["==", ["get", "kind"], "centre"],
    paint: { "line-color": "#c3a8f0", "line-width": 1, "line-opacity": 0.7, "line-dasharray": [3, 3] },
  });
  map.addLayer({
    id: "tamatamatori-eclipse-umbra", type: "fill", source: eclipseSourceId,
    filter: ["==", ["get", "kind"], "umbra"],
    paint: { "fill-color": "#05030a", "fill-opacity": 0.6, "fill-outline-color": "#c3a8f0" },
  });
  // Body azimuth lines under the view cone's direction line.
  map.addSource(linesSourceId, { type: "geojson", data: lineGeometry(data.plan, data.lines, radiusOn(map, data.plan)) });
  const lineColor = ["match", ["get", "body"], "sun", bodyColors.sun, "moon", bodyColors.moon, bodyColors.core] as unknown as string;
  map.addLayer({
    id: "tamatamatori-body-riseset",
    type: "line",
    source: linesSourceId,
    filter: ["!=", ["get", "kind"], "now"],
    paint: { "line-color": lineColor, "line-width": 1.5, "line-opacity": 0.65, "line-dasharray": [4, 2] },
  });
  map.addLayer({
    id: "tamatamatori-body-below",
    type: "line",
    source: linesSourceId,
    filter: ["all", ["==", ["get", "kind"], "now"], ["!", ["get", "above"]]],
    paint: { "line-color": lineColor, "line-width": 2.5, "line-opacity": 0.6, "line-dasharray": [1, 1.5] },
  });
  map.addLayer({
    id: "tamatamatori-body-now",
    type: "line",
    source: linesSourceId,
    filter: ["all", ["==", ["get", "kind"], "now"], ["get", "above"]],
    paint: { "line-color": lineColor, "line-width": 3, "line-opacity": 0.9 },
  });
  // 推算 · 找机位: the stretches of line where the body sits on the target (sight not cut by the terrain).
  map.addSource(alignmentSourceId, { type: "geojson", data: data.alignmentFeatures });
  drawn.alignment = data.alignmentFeatures;
  drawn.kind = data.alignmentKind;
  const lineColor_ = alignmentColor(drawn.kind);
  map.addLayer({
    id: "tamatamatori-alignment-sector", type: "fill", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "sector"],
    paint: { "fill-color": lineColor_, "fill-opacity": 0.1 },
  });
  // Two ground points: the ground around each camera place where the second point stays within tolerance.
  map.addLayer({
    id: "tamatamatori-alignment-area", type: "fill", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "area"],
    paint: { "fill-color": "#ff6b5e", "fill-opacity": ["case", ["get", "selected"], 0.3, 0.16], "fill-outline-color": "#ff6b5e" },
  });
  map.addLayer({
    id: "tamatamatori-alignment-ring", type: "line", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "ring"],
    paint: { "line-color": "#ccd7f0", "line-width": 1.2, "line-opacity": 0.6, "line-dasharray": [3, 3] },
  });
  map.addLayer({
    id: "tamatamatori-alignment-segment", type: "line", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "segment"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["interpolate", ["linear"], ["get", "order"], 0, "#ffe6b8", 1, "#ff7a45"],
      "line-width": ["case", ["get", "selected"], 6, 3.5],
      "line-opacity": 0.9,
    },
  });
  map.addLayer({
    id: "tamatamatori-alignment-segment-dot", type: "circle", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "segment-dot"],
    paint: { "circle-radius": ["case", ["get", "selected"], 5, 3.5], "circle-color": ["interpolate", ["linear"], ["get", "order"], 0, "#ffe6b8", 1, "#ff7a45"] },
  });
  map.addLayer({
    id: "tamatamatori-alignment-casing", type: "line", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "line"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#10172a", "line-width": ["case", ["get", "selected"], 8.5, 6], "line-opacity": 0.8 },
  });
  map.addLayer({
    id: "tamatamatori-alignment-clear", type: "line", source: alignmentSourceId,
    filter: ["all", ["==", ["get", "kind"], "line"], ["==", ["get", "sight"], "clear"]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": lineColor_, "line-width": ["case", ["get", "selected"], 5.5, 3.5] },
  });
  map.addLayer({
    id: "tamatamatori-alignment-blocked", type: "line", source: alignmentSourceId,
    filter: ["all", ["==", ["get", "kind"], "line"], ["!=", ["get", "sight"], "clear"]],
    // Only "terrain data missing somewhere" is listed besides a clear sight: dotted.
    paint: { "line-color": lineColor_, "line-width": ["case", ["get", "selected"], 4.5, 3], "line-opacity": 0.55, "line-dasharray": [0.6, 1.4] },
  });
  map.addLayer({
    id: "tamatamatori-alignment-dot", type: "circle", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "dot"],
    paint: { "circle-radius": ["case", ["get", "selected"], 5, 3.5], "circle-color": lineColor_, "circle-stroke-color": "#ffffff", "circle-stroke-width": 1 },
  });
  map.addLayer({
    id: "tamatamatori-alignment-labels", type: "symbol", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "label"],
    layout: {
      "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 11,
      "text-offset": [0, -1.1], "text-allow-overlap": false, "symbol-sort-key": 1,
    },
    paint: { "text-color": "#ccd7f0", "text-halo-color": "#10172a", "text-halo-width": 1.6 },
  });
  map.addLayer({
    id: "tamatamatori-alignment-target", type: "circle", source: alignmentSourceId,
    filter: ["==", ["get", "kind"], "target"],
    paint: { "circle-radius": 7, "circle-color": "#ff6b5e", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 },
  });
  map.addLayer({
    id: "tamatamatori-direction",
    type: "line",
    source: viewSourceId,
    filter: ["==", ["get", "kind"], "direction"],
    paint: {
      "line-color": "#7fe3c0",
      "line-width": 2,
      "line-dasharray": [3, 2],
    },
  });
  // What each line from the camera is: on top, ahead of the base map's labels.
  map.addSource(labelSourceId, { type: "geojson", data: labelGeometry(data.plan, data.lines, radiusOn(map, data.plan), map.getBearing()) });
  map.addLayer({
    id: "tamatamatori-line-labels", type: "symbol", source: labelSourceId,
    layout: {
      "text-field": ["get", "text"], "text-font": ["Noto Sans Regular"], "text-size": 12,
      "text-anchor": ["get", "anchor"], "text-radial-offset": ["get", "offset"],
      // Now comes before rises and sets where they meet; the timeline names those too.
      "text-allow-overlap": false, "symbol-sort-key": ["get", "rank"],
    },
    paint: { "text-color": ["get", "color"], "text-halo-color": "#10172a", "text-halo-width": 1.8 },
  });
}

/** Writes changed data to the sources; `viewKey` changes with the camera, lens and zoom. */
export function updateOverlays(map: MapLibreMap, data: OverlayData, drawn: DrawnOverlays, viewKey: string) {
  const lineSource = map.getSource(linesSourceId) as GeoJSONSource | undefined;
  const nextLinesKey = `${viewKey}/${JSON.stringify(data.lines)}`;
  if (lineSource && nextLinesKey !== drawn.lines) {
    lineSource.setData(lineGeometry(data.plan, data.lines, radiusOn(map, data.plan)));
    drawn.lines = nextLinesKey;
  }
  // Labels turn with the map so they stay outside the line ends.
  const labelSource = map.getSource(labelSourceId) as GeoJSONSource | undefined;
  const nextLabelsKey = `${nextLinesKey}/${data.plan.timeZone}/${Math.round(map.getBearing() / 15)}/${getLocale()}`;
  if (labelSource && nextLabelsKey !== drawn.labels) {
    labelSource.setData(labelGeometry(data.plan, data.lines, radiusOn(map, data.plan), map.getBearing()));
    drawn.labels = nextLabelsKey;
  }
  const eclipseSource = map.getSource(eclipseSourceId) as GeoJSONSource | undefined;
  if (eclipseSource && data.eclipse !== drawn.eclipse) {
    eclipseSource.setData(eclipseGeometry(data.eclipse));
    drawn.eclipse = data.eclipse;
  }
  const environmentSource = map.getSource(environmentSourceId) as GeoJSONSource | undefined;
  if (environmentSource && data.environment !== drawn.environment) {
    environmentSource.setData(data.environment);
    drawn.environment = data.environment;
  }
  const alignmentSource = map.getSource(alignmentSourceId) as GeoJSONSource | undefined;
  if (alignmentSource && data.alignmentFeatures !== drawn.alignment) {
    alignmentSource.setData(data.alignmentFeatures);
    drawn.alignment = data.alignmentFeatures;
  }
  if (alignmentSource && data.alignmentKind !== drawn.kind) {
    drawn.kind = data.alignmentKind;
    const color = alignmentColor(drawn.kind);
    for (const id of ["tamatamatori-alignment-clear", "tamatamatori-alignment-blocked", "tamatamatori-alignment-dot", "tamatamatori-alignment-sector"])
      map.setPaintProperty(id, id.endsWith("dot") ? "circle-color" : id.endsWith("sector") ? "fill-color" : "line-color", color);
  }
}
