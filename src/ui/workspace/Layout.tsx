import { t, message } from "../../domain/i18n/locale";
// Workspace layout pieces: the planning column (map, position and time) and the
// preview, the divider between them, and the narrow-layout switch.
import { useEffect, useState } from "react";
import type { ReactNode, RefObject } from "react";

type PanelId = "map" | "preview";
const panelNames: Record<PanelId, string> = { map: "地图与时间", preview: "拍摄预览" };
// Must match the narrow-layout media queries (max-width: 1099px) in src/styles/.
const narrowQuery = "(max-width: 1099px)";
// Must match the phone portrait media query in src/styles/compact.css.
const phoneQuery = "(max-width: 599px) and (orientation: portrait)";
function useMediaQuery(text: string) {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(text).matches,
  );
  useEffect(() => {
    const query = window.matchMedia?.(text);
    if (!query) return;
    const sync = () => setMatches(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [text]);
  return matches;
}
/** True on narrow screens, where the lens controls move to their own tab. */
export const useNarrowLayout = () => useMediaQuery(narrowQuery);
/** True on a phone held upright, where the preview and timeline become a tab of their own. */
export const usePhonePortrait = () => useMediaQuery(phoneQuery);
export function Divider({
  axis,
  value,
  min,
  max,
  container,
  onChange,
  onResize,
}: {
  axis: "x" | "y";
  value: number;
  min: number;
  max: number;
  container: RefObject<HTMLDivElement | null>;
  onChange: (value: number) => void;
  onResize: (value: boolean) => void;
}) {
  const clamp = (number: number) => Math.max(min, Math.min(max, number));
  return (
    <div
      className={`divider divider-${axis}`}
      role="separator"
      tabIndex={0}
      aria-label={t(axis === "x" ? "调整地图与预览宽度" : "调整面板高度")}
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={message("{0}%", [t(Math.round(value))])}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        onResize(true);
      }}
      onPointerMove={(event) => {
        if (
          !event.currentTarget.hasPointerCapture(event.pointerId) ||
          !container.current
        )
          return;
        const bounds = container.current.getBoundingClientRect();
        const length = axis === "x" ? bounds.width : bounds.height;
        const offset =
          axis === "x"
            ? event.clientX - bounds.left
            : event.clientY - bounds.top;
        onChange(clamp(((offset - 6) / (length - 12)) * 100));
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
        onResize(false);
      }}
      onPointerCancel={() => onResize(false)}
      onLostPointerCapture={() => onResize(false)}
      onKeyDown={(event) => {
        const decrease = axis === "x" ? "ArrowLeft" : "ArrowUp";
        const increase = axis === "x" ? "ArrowRight" : "ArrowDown";
        if (![decrease, increase, "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        onChange(
          event.key === "Home"
            ? min
            : event.key === "End"
              ? max
              : clamp(
                  value +
                    (event.key === increase ? 1 : -1) *
                      (event.shiftKey ? 5 : 1),
                ),
        );
      }}
    >
      <span />
    </div>
  );
}
export function Panel({ id, children }: { id: PanelId; children: ReactNode }) {
  return <section className={`panel panel-${id}`} aria-label={t(panelNames[id])}>{children}</section>;
}
