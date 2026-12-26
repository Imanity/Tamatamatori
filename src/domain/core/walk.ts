// Walking through the preview: which keys or which pull of the thumb, which way, how fast.

/** Where the feet should go in the frame's own terms: ahead and to the right, in any unit, and how fast in m/s. */
export interface Stride {
  ahead: number;
  right: number;
  speed: number;
}
/** With the keys, plain and with Shift, m/s. Even the slower one is a run: mountains hardly change at walking pace. */
const RUN = 6, RUSH = 30;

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
  return ahead || right ? { ahead, right, speed: brisk ? RUSH : RUN } : null;
}

/** How far the thumb stick goes from its middle, px, and how much of that is still standing. */
export const STICK_REACH = 40;
const STICK_SLACK = 7;
/** Its slowest, m/s: fine enough to step out from behind a tree. */
const STEP = 1.5;

/** The thumb pulled `x` px to the right and `y` px down: the further, the faster, gently at first. */
export function strideOfPull(x: number, y: number): Stride | null {
  const pull = (Math.hypot(x, y) - STICK_SLACK) / (STICK_REACH - STICK_SLACK);
  return pull > 0 ? { ahead: -y, right: x, speed: STEP + (RUSH - STEP) * Math.min(1, pull) ** 2 } : null;
}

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
    const { ahead, right } = stride, scale = stride.speed / Math.hypot(ahead, right);
    east = scale * (ahead * Math.sin(azimuth) + right * Math.cos(azimuth));
    north = scale * (ahead * Math.cos(azimuth) - right * Math.sin(azimuth));
  }
  const kept = Math.exp(-elapsed / EASE);
  const next = { east: east + (motion.east - east) * kept, north: north + (motion.north - north) * kept };
  return stride || Math.hypot(next.east, next.north) > REST ? next : null;
}
