import { t, message } from "../../domain/i18n/locale";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { LoadBar } from "./LoadBar";
import type { Share } from "../../domain/core/preview-report";

export type InfoGroupId =
  | "buildings"
  | "forest"
  | "global"
  | "sun"
  | "moon"
  | "stars"
  | "milkyWay"
  | "deepSky"
  | "stations"
  | "meteors"
  | "comets"
  | "aurora"
  | "tides";
export interface GroupSwitch {
  /** What it shows, e.g. "太阳". */
  name: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

/**
 * A collapsible group of the information panel. Its heading row carries a
 * one-line summary and, beside (not inside) the expand button, the switches for
 * the names over the picture and for the layer itself.
 */
export function InfoGroup({
  id,
  title,
  icon,
  open,
  toggle,
  summary,
  loading,
  label,
  layer,
  children,
}: {
  id: InfoGroupId;
  title: string;
  icon: IconName;
  open: boolean;
  toggle: () => void;
  summary?: string;
  /** How far its data is; absent when none is on its way. */
  loading?: Share;
  label?: GroupSwitch;
  layer?: GroupSwitch;
  children: ReactNode;
}) {
  return (
    <section className="info-group" data-info-group={id}>
      <div className="info-group-header">
        <h2>
          <button
            id={`info-${id}`}
            aria-expanded={open}
            aria-controls={`info-${id}-body`}
            onClick={toggle}
          >
            <Icon name="chevron" size={13} />
            <Icon name={icon} size={16} />
            <span className="info-group-title">{t(title)}</span>
            {summary && <span className="info-group-summary" title={t(summary)} data-summary={id}>{t(summary)}</span>}
          </button>
        </h2>
        {label ? (
          <button
            type="button"
            role="switch"
            className="label-switch"
            aria-checked={label.checked}
            aria-label={message("标注{0}", [t(label.name)])}
            title={message("标注{0}", [t(label.name)])}
            disabled={label.disabled}
            onClick={label.onToggle}
          >
            <Icon name="tag" size={15} />
          </button>
        ) : <span className="label-switch-gap" />}
        {layer ? (
          <input
            type="checkbox"
            role="switch"
            className="info-group-switch"
            aria-label={message("显示{0}", [t(layer.name)])}
            title={message("显示{0}", [t(layer.name)])}
            checked={layer.checked}
            onChange={layer.onToggle}
          />
        ) : <span className="info-group-switch-gap" />}
        <LoadBar share={loading} name={t(title)} />
      </div>
      <div id={`info-${id}-body`} className="info-group-body" hidden={!open} aria-labelledby={`info-${id}`}>
        {children}
      </div>
    </section>
  );
}
