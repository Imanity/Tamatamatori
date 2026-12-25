import { useMemo } from "react";
import { t } from "../../domain/i18n/locale";

/** Colours of the band by the Sun's elevation, degrees: night, the three twilights, low sun, day. */
const skyColors: readonly (readonly [elevation: number, color: readonly [number, number, number]])[] = [
  [-18, [7, 11, 24]],
  [-12, [18, 28, 61]],
  [-6, [47, 63, 117]],
  [-0.8, [196, 120, 90]],
  [4, [90, 123, 166]],
  [20, [106, 144, 189]],
];
export function skyColor(elevation: number) {
  const above = skyColors.findIndex(([limit]) => elevation < limit);
  if (above === 0) return `rgb(${skyColors[0][1].join(", ")})`;
  if (above < 0) return `rgb(${skyColors[skyColors.length - 1][1].join(", ")})`;
  const [low, from] = skyColors[above - 1], [high, to] = skyColors[above], share = (elevation - low) / (high - low);
  return `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * share)).join(", ")})`;
}

const DAY = 1440, HEIGHT = 100;
type Sample = { minute: number; elevation: number };

/** What the sky does over the span: daylight as colour, the Moon's height as a curve, cloud cover as a strip below. */
export function SkyTrack({ sun, moon, clouds, hours }: {
  sun: Sample[];
  /** Empty while the Moon is off. */
  moon: Sample[];
  /** Hourly total cover, 0—1, from the minute it starts. */
  clouds: { minute: number; cover: number }[];
  hours: { minute: number; label: string; date?: boolean }[];
}) {
  const band = useMemo(() => sun.map(({ minute, elevation }) => `${skyColor(elevation)} ${((minute / DAY) * 100).toFixed(2)}%`).join(", "), [sun]);
  const curve = useMemo(() => moon.map(({ minute, elevation }) => `${minute},${(HEIGHT * (1 - Math.max(0, elevation) / 90)).toFixed(1)}`).join(" L"), [moon]);
  const strip = clouds.flatMap(({ minute, cover }) => {
    const color = `rgb(222 230 246 / ${(cover * 0.85).toFixed(3)})`;
    return [`${color} ${((minute / DAY) * 100).toFixed(2)}%`, `${color} ${(Math.min(1, (minute + 60) / DAY) * 100).toFixed(2)}%`];
  }).join(", ");
  return (
    <span className="sky-track" aria-hidden="true" style={band ? { background: `linear-gradient(90deg, ${band})` } : undefined}>
      {curve && (
        <svg className="moon-curve" viewBox={`0 0 ${DAY} ${HEIGHT}`} preserveAspectRatio="none">
          <path d={`M0,${HEIGHT} L${curve} L${DAY},${HEIGHT} Z`} />
        </svg>
      )}
      {strip && <span className="cloud-band" style={{ background: `linear-gradient(90deg, ${strip})` }} />}
      {hours.map(({ minute, label, date }) => (
        <span key={minute} className={`track-hour ${date ? "is-date" : ""}`} style={{ left: `${(minute / DAY) * 100}%` }}>{t(label)}</span>
      ))}
    </span>
  );
}
