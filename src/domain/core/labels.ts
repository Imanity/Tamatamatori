// The switches for names and lines over the picture.
import { labelKeys } from "./plan.ts";
import type { LabelKey, ShootingPlan } from "./plan.ts";

/** Lines that go with a group's names. They follow its switch and can still be set apart inside the group. */
const lines = { sun: "sunPath", moon: "moonPath", stars: "constellations" } as const;
const isDrawn = (plan: ShootingPlan, key: LabelKey) => key === "compass" || !!plan.layers[key];
type Marks = Pick<ShootingPlan, "labels" | "layers">;

export function withLabel(plan: ShootingPlan, key: LabelKey, on: boolean): Marks {
  const line = key in lines ? lines[key as keyof typeof lines] : null;
  return {
    labels: { ...plan.labels, [key]: on },
    layers: line ? { ...plan.layers, [line]: on && isDrawn(plan, key) } : plan.layers,
  };
}

/** Names nothing that is not drawn; switching off leaves the bare picture. */
export function withAllLabels(plan: ShootingPlan, on: boolean): Marks {
  const marks = labelKeys.reduce<ShootingPlan>((next, key) => ({ ...next, ...withLabel(next, key, on) }), plan);
  return { labels: marks.labels, layers: on ? marks.layers : { ...marks.layers, rainbow: false, halo: false } };
}

export const hasLabels = ({ labels, layers }: ShootingPlan) =>
  labelKeys.some((key) => labels[key]) || !!(layers.sunPath || layers.moonPath || layers.constellations || layers.rainbow || layers.halo);

/** A layer switched on or off, with the lines that belong to it. */
export function withLayer(plan: ShootingPlan, id: Exclude<LabelKey, "compass"> | "forest" | "aurora" | "tides", on: boolean): ShootingPlan["layers"] {
  const layers = { ...plan.layers, [id]: on };
  if (id in lines) layers[lines[id as keyof typeof lines]] = on && plan.labels[id as LabelKey];
  if (id === "meteors" && !on) layers.meteorDensity = false;
  return layers;
}
