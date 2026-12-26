import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import { STICK_REACH, strideOfPull } from "../../domain/core/walk";
import type { Stride } from "../../domain/core/walk";
import { Icon } from "../common/Icon";

/**
 * W A S D for a thumb: hold and pull towards where to go, the further the
 * faster; letting go stops. Another finger on the frame turns the camera
 * meanwhile. Shown on touch screens only (preview.css).
 */
export function WalkStick({ lead }: { lead: (stride: Stride | null) => void }) {
  const holding = useRef<number | null>(null);
  const [pull, setPull] = useState<{ x: number; y: number } | null>(null);
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left - width / 2, y = event.clientY - top - height / 2;
    const reach = Math.min(1, STICK_REACH / Math.hypot(x, y));
    setPull({ x: x * reach, y: y * reach });
    lead(strideOfPull(x, y));
  };
  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    if (holding.current !== event.pointerId) return;
    holding.current = null;
    setPull(null);
    lead(null);
  };
  return (
    <div
      className={`walk-stick ${pull ? "is-held" : ""}`}
      aria-hidden="true"
      onPointerDown={(event) => {
        // Not a finger on the picture, which would turn it or pinch it.
        event.stopPropagation();
        if (event.button !== 0 || holding.current !== null) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        holding.current = event.pointerId;
        follow(event);
      }}
      onPointerMove={(event) => { if (holding.current === event.pointerId) follow(event); }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="walk-knob" style={pull ? { transform: `translate(${pull.x}px, ${pull.y}px)` } : undefined}>
        <Icon name="move" size={22} />
      </span>
    </div>
  );
}
