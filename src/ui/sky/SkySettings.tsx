import { t } from "../../domain/i18n/locale";
// Settings under the 星空 group heading.
import type { ShootingPlan } from "../../domain/core/plan";

type Props = { plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void };

/** Constellation names and lines, under the stars. */
export function ConstellationSwitch({ plan, update }: Props) {
  return (
    <label className="subsetting-toggle layer-toggle">
      <span>{t("星座名称与连线")}</span>
      <input
        type="checkbox"
        role="switch"
        aria-label={t("显示星座名称与连线")}
        checked={plan.layers.constellations}
        disabled={!plan.layers.stars}
        onChange={() =>
          update({
            layers: {
              ...plan.layers,
              constellations: !plan.layers.constellations,
            },
          })
        }
      />
    </label>
  );
}
