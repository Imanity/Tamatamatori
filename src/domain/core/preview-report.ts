// What the preview tells the rest of the page about the scene it has drawn.
import { emptyBuildings } from "../buildings/buildings.ts";
import type { BuildingStatus } from "../buildings/buildings.ts";
import { emptyHorizon } from "./visibility.ts";
import type { Horizon } from "./visibility.ts";

export interface ImageStatus { phase: "off" | "loading" | "ready" | "error"; message?: string }
export interface PreviewReport {
  /** Elevation of the ground under the camera, m; null until the terrain is loaded. */
  ground: number | null;
  horizon: Horizon;
  buildings: BuildingStatus;
  milkyWay: ImageStatus;
  deepSky: ImageStatus;
  /** What is still loading or has failed; null when the picture is complete. */
  notice: { phase: "loading" | "error"; message: string } | null;
  /** The picture still shows the terrain of the last place. */
  retained: boolean;
}
export const emptyReport: PreviewReport = {
  ground: null, horizon: emptyHorizon, buildings: emptyBuildings,
  milkyWay: { phase: "loading" }, deepSky: { phase: "loading" }, notice: null, retained: false,
};
