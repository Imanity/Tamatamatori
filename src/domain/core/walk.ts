// Walking through the preview: which keys, which way, how fast.

/** Where the feet should go in the frame's own terms: ahead and to the right, −1 to 1. */
export interface Stride {
  ahead: number;
  right: number;
  brisk: boolean;
}

/** Physical keys, so that the four stay together on any keyboard layout. */
const directions: Record<string, readonly [ahead: number, right: number]> = {
  KeyW: [1, 0], KeyS: [-1, 0], KeyA: [0, -1], KeyD: [0, 1],
};
export const isWalkKey = (code: string) => code in directions;

/** Null while the keys cancel out or none is down. */
export function strideOf(held: Iterable<string>, brisk: boolean): Stride | null {
  let ahead = 0, right = 0;
  for (const code of held) {
    const [forward, sideways] = directions[code];
    ahead += forward;
    right += sideways;
  }
  return ahead || right ? { ahead, right, brisk } : null;
}

/** Metres per second. Even the slower one is a run: mountains hardly change at walking pace. */
export const walkSpeed = (brisk: boolean) => (brisk ? 30 : 6);

export interface Motion {
  /** Metres per second. */
  east: number;
  north: number;
}
/** How long it takes to get going and to come to rest, ms. */
const EASE = 120;
/** Slower than this counts as standing still, m/s. */
const REST = 0.05;

/** The motion after `elapsed` ms; `azimuth` is where the camera points, radians. Null once at rest. */
export function nextMotion(motion: Motion, stride: Stride | null, azimuth: number, elapsed: number): Motion | null {
  let east = 0, north = 0;
  if (stride) {
    const { ahead, right, brisk } = stride, speed = walkSpeed(brisk) / Math.hypot(ahead, right);
    east = speed * (ahead * Math.sin(azimuth) + right * Math.cos(azimuth));
    north = speed * (ahead * Math.cos(azimuth) - right * Math.sin(azimuth));
  }
  const kept = Math.exp(-elapsed / EASE);
  const next = { east: east + (motion.east - east) * kept, north: north + (motion.north - north) * kept };
  return stride || Math.hypot(next.east, next.north) > REST ? next : null;
}
