import { t, message } from "../../domain/i18n/locale";

/** Composition guides over the frame: rule-of-thirds lines and the centre mark. */
export function FrameGuides({ fov }: { fov: { horizontal: number; vertical: number } }) {
  return (
    <svg
      className="frame-guides"
      viewBox="0 0 600 400"
      preserveAspectRatio="none"
      role="img"
      aria-label={message("取景辅助线，水平视场 {0} 度，垂直视场 {1} 度。", [t(fov.horizontal.toFixed(1)), t(fov.vertical.toFixed(1))])}
    >
      <path className="frame-thirds" d="M200 0V400M400 0V400M0 133.33H600M0 266.67H600" />
      <path className="frame-centre" d="M290 200h20m-10-10v20" />
    </svg>
  );
}
