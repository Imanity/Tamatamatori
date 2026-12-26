import { message, t } from "../../domain/i18n/locale";
import type { Stride } from "../../domain/core/walk";

/** How to walk, shown for a moment when the pointer comes in; the pace while walking. */
export function WalkHint({ stride }: { stride: Stride | null }) {
  return (
    <p className={`walk-hint ${stride ? "is-walking" : ""}`} aria-hidden="true">
      <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>
      {stride ? message("行走 {0} m/s", [Math.round(stride.speed)]) : t("行走 · Shift 加速")}
    </p>
  );
}
