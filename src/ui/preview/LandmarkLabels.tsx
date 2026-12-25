import { useMemo } from "react";
import { t } from "../../domain/i18n/locale";
import type { BuildingStatus } from "../../domain/buildings/buildings";
import { landmarkRay, landmarksInRange } from "../../domain/buildings/landmarks";
import { projectDirection } from "../../domain/core/celestial-projection";
import { unit } from "../../domain/core/ephemeris";
import type { ShootingPlan } from "../../domain/core/plan";
import { occlusionOf } from "../../domain/core/visibility";
import type { Horizon } from "../../domain/core/visibility";

/** Just above the top, which must not count as hidden behind itself. */
const ABOVE = 1.01;
/** Names closer than this, in shares of half the frame, would overlap; the nearer landmark keeps its name. */
const APART = { x: 0.2, y: 0.08 };

/** Names of the landmark models over their tops, unless something stands in front. */
export function LandmarkLabels({ plan, status, cameraGround, horizon }: {
  plan: ShootingPlan; status: BuildingStatus; cameraGround: number | null; horizon: Horizon;
}) {
  const nearby = useMemo(() => landmarksInRange(plan), [plan.longitude, plan.latitude]);
  const shown: { id: string; name: string; x: number; y: number }[] = [];
  for (const { target } of nearby) {
    const drawn = status.landmarks.find(({ id }) => id === target.id);
    if (!drawn) continue;
    const ray = unit(landmarkRay(plan, target, cameraGround, drawn.ground, ABOVE)), at = projectDirection(plan, ray);
    if (!at || Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || occlusionOf(horizon, plan, ray) !== "clear") continue;
    if (shown.some(({ x, y }) => Math.abs(x - at.x) < APART.x && Math.abs(y - at.y) < APART.y)) continue;
    shown.push({ id: target.id, name: target.name, x: at.x, y: at.y });
  }
  return shown.map(({ id, name, x, y }) => (
    <span key={id} className="sky-label landmark-label" data-landmark-label={id}
      style={{ left: `${(x + 1) * 50}%`, top: `calc(${(y + 1) * 50}% - 4px)` }}>
      {t(name)}
    </span>
  ));
}
