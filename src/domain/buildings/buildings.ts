import type { ShootingPlan } from "../core/plan.ts";

/** The buildings in the preview, as the rendering library loaded them. */
export interface BuildingStatus {
  /** The place they belong to (`buildingKey`). */
  key: string;
  phase: "off" | "loading" | "ready" | "empty" | "error";
  progress?: BuildingProgress;
  /** Buildings within `reach` metres, and how many of them stand at an estimated height. */
  count: number;
  estimated: number;
  reach: number;
  /** Tall buildings drawn beyond that. */
  distant: number;
  /** Buildings replaced by a measured city model. */
  surveyed: number;
  landmarks: LandmarkStatus[];
}
export interface BuildingProgress { stage: "map" | "models"; share: number }
/** `ground` is the elevation the model stands on, m. */
export interface LandmarkStatus { id: string; phase: "loading" | "applied" | "failed"; ground?: number }

export const emptyBuildings: BuildingStatus = {
  key: "", phase: "off", count: 0, estimated: 0, reach: 0, distant: 0, surveyed: 0, landmarks: [],
};
export const buildingKey = (plan: Pick<ShootingPlan, "longitude" | "latitude">) => `${plan.longitude}/${plan.latitude}`;
