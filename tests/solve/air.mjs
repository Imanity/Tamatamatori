// What the air does to a sight line, written independently of src/domain/core/sight.ts.
import { ellipsoidalRay } from "../../src/domain/core/geodesy.ts";

/** Standard air at sea level. */
export const standardAir = { refraction: "standard" };

/**
 * Direction in which an eye sees a point through standard air. The sight line is
 * a circular arc of 0.13 of the Earth's curvature: at its end it stands above the
 * chord by half the angle it turns through.
 */
export function bentRay(eye, point) {
  const [east, north, up] = ellipsoidalRay(eye, point);
  const level = Math.hypot(east, north), length = Math.hypot(level, up);
  const elevation = Math.atan2(up, level) + (0.13 * length) / 6_371_000 / 2;
  return [(length * Math.cos(elevation) * east) / level, (length * Math.cos(elevation) * north) / level, length * Math.sin(elevation)];
}
