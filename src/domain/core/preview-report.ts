// What the preview tells the rest of the page about the scene it has drawn.
import { emptyBuildings } from "../buildings/buildings.ts";
import type { BuildingStatus } from "../buildings/buildings.ts";
import { emptyHorizon } from "./visibility.ts";
import type { Horizon } from "./visibility.ts";

export interface ImageStatus { phase: "off" | "loading" | "ready" | "error"; message?: string }
/** Snow the forecast adds to the satellite image: since when (UTC ms), and above which height, m, it covers half of the ground; null for a thin layer. */
export interface FreshSnow { since: number; line: number | null }
/** How much of some data is here, 0–1; null while nobody can tell. */
export type Share = number | null;
/** What the picture is still waiting for; absent once it is there. */
export interface PreviewLoading {
  /** Terrain with its photographs, snow and water. */
  ground?: number;
  buildings?: number;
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
  milkyWay: ImageStatus;
  deepSky: ImageStatus;
  /** Null when there is none, or nothing to tell it from. */
  freshSnow: FreshSnow | null;
  loading: PreviewLoading;
  /** What is still loading or has failed; null when the picture is complete. */
  notice: { phase: "loading" | "error"; message: string } | null;
  /** The picture still shows the terrain of the last place. */
  retained: boolean;
}
export const emptyReport: PreviewReport = {
  ground: null, horizon: emptyHorizon, buildings: emptyBuildings,
  milkyWay: { phase: "loading" }, deepSky: { phase: "loading" }, freshSnow: null,
  loading: { ground: 0, stars: null, milkyWay: null }, notice: null, retained: false,
};
