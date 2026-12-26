// What the preview tells the rest of the page about the scene it has drawn.
import { emptyBuildings } from "../buildings/buildings.ts";
import type { BuildingStatus } from "../buildings/buildings.ts";
import { emptyHorizon } from "./visibility.ts";
import type { Horizon } from "./visibility.ts";

export interface ImageStatus { phase: "off" | "loading" | "ready" | "error"; message?: string }
/** Snow the forecast adds to the satellite image: since when (UTC ms), and above which height, m, it covers half of the ground; null for a thin layer. */
export interface FreshSnow { since: number; line: number | null }
/** The snow of the picture around the camera, with the part no image has seen. */
export interface SnowReport {
  /** Of the ground around, 0–1. */
  share: number;
  /** The latest image, ms; null when none has seen the ground. */
  seen: number | null;
  /** The day has no image yet: that of an earlier year stands in. */
  past: boolean;
}
/** The satellite images the colour of the ground follows, ms. */
export interface SeasonReport {
  first: number;
  last: number;
  /** The day has no image yet: those of an earlier year stand in. */
  past: boolean;
}
/** The swell from far away in the picture, as forecast for the open sea nearby. */
export interface SwellReport {
  height: number;
  period: number;
  /** Where it comes from, degrees. */
  from: number;
}
/** The woodland around the camera. */
export interface ForestStatus extends ImageStatus {
  /** Height of the trees nearby, m; null when there are none. */
  height: number | null;
  /** The height was derived from elevation data here, rather than assumed. */
  measured: boolean;
}
/** How much of some data is here, 0–1; null while nobody can tell. */
export type Share = number | null;
/** What the picture is still waiting for; absent once it is there. */
export interface PreviewLoading {
  /** Terrain with its photographs, snow and water. */
  ground?: number;
  buildings?: number;
  /** Waits for the terrain and the buildings. */
  forest?: Share;
  stars?: Share;
  milkyWay?: Share;
  /** Photographs of the deep sky. */
  deepSky?: number;
}
export interface PreviewReport {
  /** Elevation of the ground under the camera, m; null until the terrain is loaded. */
  ground: number | null;
  horizon: Horizon;
  buildings: BuildingStatus;
  forest: ForestStatus;
  milkyWay: ImageStatus;
  deepSky: ImageStatus;
  /** Null when there is none, or nothing to tell it from. */
  freshSnow: FreshSnow | null;
  /** Null when there is none around, or its change since the image is unknown. */
  snow: SnowReport | null;
  /** Null while the ground keeps the colours of its yearly mosaic. */
  season: SeasonReport | null;
  /** Null away from the sea, without a forecast and on a flat sea. */
  swell: SwellReport | null;
  loading: PreviewLoading;
  /** What is still loading or has failed; null when the picture is complete. */
  notice: { phase: "loading" | "error"; message: string } | null;
  /** The picture still shows the terrain of the last place. */
  retained: boolean;
}
export const emptyReport: PreviewReport = {
  ground: null, horizon: emptyHorizon, buildings: emptyBuildings, forest: { phase: "loading", height: null, measured: false },
  milkyWay: { phase: "loading" }, deepSky: { phase: "loading" }, freshSnow: null, snow: null, season: null, swell: null,
  loading: { ground: 0, forest: null, stars: null, milkyWay: null }, notice: null, retained: false,
};
