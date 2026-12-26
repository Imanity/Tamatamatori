import { message } from "../../domain/i18n/locale";
import type { CSSProperties } from "react";
import type { Share } from "../../domain/core/preview-report";

/** How far the data behind a heading is. Quick loads never show, and the end stays a moment (sidebar.css). */
export function LoadBar({ share, name }: { share?: Share; name: string }) {
  if (share === undefined) return <div className="load-bar" />;
  return (
    <div
      className="load-bar is-loading"
      role="progressbar"
      aria-label={message("{0}加载进度", [name])}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share === null ? undefined : Math.round(share * 100)}
      data-unknown={share === null}
      style={{ "--share": share ?? undefined } as CSSProperties}
    />
  );
}
