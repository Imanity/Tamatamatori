import type { IconName } from "./Icon";
import type { ShootingPlan } from "../../domain/core/plan";

type LayerKey = "buildings" | "forest" | "sun" | "moon" | "stars" | "milkyWay" | "deepSky" | "stations" | "meteors" | "comets" | "aurora" | "tides";

/** Layers switched from the heading of their information group, in panel order; `names` is what its label switch puts over the picture. */
export const layerGroups: readonly { id: LayerKey & keyof ShootingPlan["layers"]; name: string; icon: IconName; names?: string }[] = [
  { id: "buildings", name: "建筑", icon: "building", names: "地标名称" },
  { id: "forest", name: "树林", icon: "tree" },
  { id: "sun", name: "太阳", icon: "sun", names: "太阳的位置与轨迹" },
  { id: "moon", name: "月亮", icon: "moon", names: "月亮的位置与轨迹" },
  { id: "stars", name: "星空", icon: "stars", names: "恒星、行星与星座" },
  { id: "milkyWay", name: "银河", icon: "orbit", names: "银心" },
  { id: "deepSky", name: "深空天体", icon: "orbit", names: "深空天体名称" },
  { id: "stations", name: "空间站", icon: "satellite", names: "空间站与过境轨迹" },
  { id: "meteors", name: "流星雨", icon: "meteor", names: "流星雨辐射点" },
  { id: "comets", name: "彗星", icon: "comet", names: "彗星名称" },
  { id: "aurora", name: "极光", icon: "aurora" },
  { id: "tides", name: "潮汐", icon: "tide" },
];
export type LayerGroupId = LayerKey;
