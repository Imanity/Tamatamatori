// Aurora chances: the oval, the Kp products and the magnetic coordinates come from the
// rendering library, which draws the preview with them; here they are in degrees, joined by
// the OVATION nowcast, the times worth waiting for and the lines on the map.
import { geographic, magneticLocalTime } from "keshiki-engine/core/aurora/geomagnetism";
import { kpAt } from "keshiki-engine/core/aurora/kp";
import type { KpKind, KpSpan } from "keshiki-engine/core/aurora/kp";
import { auroraView as viewOf, ovalBoundary, viewArc, VISIBLE_ALTITUDE } from "keshiki-engine/core/aurora/oval";
import type { AuroraKind } from "keshiki-engine/core/aurora/oval";
import type { MapPoint } from "../core/map.ts";
import { degrees, sunPosition } from "../core/ephemeris.ts";

export { kpAt, kpLabel } from "keshiki-engine/core/aurora/kp";
export type { KpKind, KpSpan } from "keshiki-engine/core/aurora/kp";

export interface AuroraView {
  kp: number;
  magneticLatitude: number;
  mlt: number;
  /** Equatorward edge of the oval at this MLT, magnetic latitude (absolute). */
  boundary: number;
  kind: AuroraKind;
  /** Elevation of the aurora top, degrees (90 when overhead). */
  top: number;
  /** Bearing towards this hemisphere's geomagnetic pole. */
  bearing: number;
  /** Smallest Kp (thirds) that brings the top 5° above the horizon here; null if none up to 9. */
  neededKp: number | null;
}

export function auroraView(point: MapPoint, instant: string, kp: number): AuroraView {
  const place = { latitude: point.latitude * degrees, longitude: point.longitude * degrees };
  const { magneticLatitude, boundary, top, azimuth, ...rest } = viewOf(place, Date.parse(instant), kp);
  return {
    ...rest, kp, magneticLatitude: magneticLatitude / degrees, boundary: boundary / degrees,
    top: top / degrees, bearing: azimuth / degrees,
  };
}

/* ---- OVATION nowcast --------------------------------------------------------------------- */

export interface Ovation { observed: number; forecast: number; values: Uint8Array }
/** `ovation_aurora_latest.json`: [longitude 0—359, latitude −90—90, probability %]. */
export function parseOvation(value: unknown): Ovation {
  const record = value as { "Observation Time"?: unknown; "Forecast Time"?: unknown; coordinates?: unknown };
  const observed = Date.parse(String(record?.["Observation Time"])), forecast = Date.parse(String(record?.["Forecast Time"]));
  if (!Number.isFinite(observed) || !Number.isFinite(forecast) || !Array.isArray(record.coordinates))
    throw new Error("极光临近预报格式无法识别");
  const values = new Uint8Array(360 * 181);
  for (const entry of record.coordinates) {
    if (!Array.isArray(entry) || entry.length < 3) continue;
    const [lon, lat, chance] = entry as number[];
    if (!Number.isInteger(lon) || !Number.isInteger(lat) || lon < 0 || lon > 359 || lat < -90 || lat > 90) continue;
    values[(lat + 90) * 360 + lon] = Math.max(0, Math.min(100, Math.round(chance)));
  }
  return { observed, forecast, values };
}
export function ovationAt(ovation: Ovation, point: MapPoint) {
  const lon = ((Math.round(point.longitude) % 360) + 360) % 360, lat = Math.max(-90, Math.min(90, Math.round(point.latitude)));
  return ovation.values[(lat + 90) * 360 + lon];
}
/** The nowcast applies within 45 minutes of its forecast time. */
export const ovationApplies = (ovation: Ovation | null, time: number) =>
  !!ovation && Math.abs(time - ovation.forecast) <= 45 * 60_000;

/* ---- Timeline and map -------------------------------------------------------------------- */

export interface AuroraChance { from: number; to: number; best: AuroraView; kind: KpKind }
/**
 * Runs inside the span where the sky is dark (Sun below −12°) and the aurora
 * could be seen, sampled every 30 minutes.
 */
export function auroraChances(point: MapPoint, span: { start: string; end: string }, activity: KpSpan[]) {
  const runs: AuroraChance[] = [];
  let current: AuroraChance | null = null;
  for (let time = Date.parse(span.start); time < Date.parse(span.end); time += 1_800_000) {
    const expected = kpAt(activity, time), instant = new Date(time).toISOString();
    const dark = sunPosition({ ...point, instant }).elevation < -12;
    const view = expected && dark ? auroraView(point, instant, expected.kp) : null;
    if (view && view.kind !== "none") {
      if (!current) current = { from: time, to: time + 1_800_000, best: view, kind: expected!.kind };
      else {
        current.to = time + 1_800_000;
        if (view.top > current.best.top) current.best = view;
      }
    } else if (current) { runs.push(current); current = null; }
  }
  if (current) runs.push(current);
  return runs;
}

/** Equatorward edge and the line where the top stands 5° above the horizon, both hemispheres, [lon, lat] lines. */
export function auroraLines(instant: string, kp: number) {
  // Magnetic local time runs evenly with magnetic longitude, an hour to 15°.
  const atZero = magneticLocalTime(geographic({ latitude: 0, longitude: 0 }), Date.parse(instant));
  const lines: { kind: "edge" | "view"; coordinates: [number, number][] }[] = [];
  for (const hemisphere of [1, -1])
    for (const kind of ["edge", "view"] as const) {
      const coordinates: [number, number][] = [];
      for (let magnetic = -180; magnetic <= 180; magnetic += 3) {
        const latitude = ovalBoundary(kp, atZero + magnetic / 15) - (kind === "view" ? viewArc(VISIBLE_ALTITUDE) : 0);
        const place = geographic({ latitude: hemisphere * latitude, longitude: magnetic * degrees });
        const last = coordinates.at(-1);
        let longitude = place.longitude / degrees;
        if (last) while (longitude - last[0] > 180) longitude -= 360;
        if (last) while (longitude - last[0] < -180) longitude += 360;
        coordinates.push([longitude, place.latitude / degrees]);
      }
      lines.push({ kind, coordinates });
    }
  return lines;
}

/** Nowcast cells of at least 10 %, merged along each latitude row by band (10/30/60 %). */
export function ovationCells(ovation: Ovation) {
  const band = (value: number) => (value >= 60 ? 3 : value >= 30 ? 2 : value >= 10 ? 1 : 0);
  const cells: { band: number; ring: [number, number][] }[] = [];
  for (let lat = -90; lat <= 90; lat++) {
    let start = -1, level = 0;
    for (let lon = 0; lon <= 360; lon++) {
      const current = lon < 360 ? band(ovation.values[(lat + 90) * 360 + lon]) : 0;
      if (current !== level) {
        if (level > 0) {
          const west = start - 0.5 > 180 ? start - 0.5 - 360 : start - 0.5, east = west + (lon - start);
          cells.push({ band: level, ring: [[west, lat - 0.5], [east, lat - 0.5], [east, lat + 0.5], [west, lat + 0.5], [west, lat - 0.5]] });
        }
        start = lon; level = current;
      }
    }
  }
  return cells;
}
