import { t } from "../../domain/i18n/locale";
import type { ShootingPlan } from "../../domain/core/plan";
import { haloNote, rainbowNote } from "../../domain/environment/sky-arcs";
import type { SunMoonElevations } from "../../domain/environment/sky-arcs";
import { Icon } from "../common/Icon";

const arcs = [
  { id: "rainbow", name: "彩虹的位置", label: "标出彩虹的位置", note: rainbowNote },
  { id: "halo", name: "日晕与月晕的位置", label: "标出日晕与月晕的位置", note: haloNote },
] as const;

/** Where a rainbow and the 22° halo would be. They follow the Sun and Moon alone, so neither waits for the weather. */
export function SkyArcs({ plan, update, elevations }: {
  plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void; elevations: SunMoonElevations | null;
}) {
  return arcs.map(({ id, name, label, note }) => <div className="environment-row" key={id}>
    <label className="subsetting-toggle layer-toggle">
      <span><Icon name={id} size={15} />{t(name)}</span>
      <input type="checkbox" role="switch" aria-label={t(label)} checked={!!plan.layers[id]}
        onChange={() => update({ layers: { ...plan.layers, [id]: !plan.layers[id] } })} />
    </label>
    {plan.layers[id] && elevations && <p className="arc-note" data-arc={id}>{t(note(elevations))}</p>}
  </div>);
}
