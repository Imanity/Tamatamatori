// Walking: the picture follows at once, the plan only when the photographer stands still,
// so that weather, tides and the rest are not asked for at every step.
import { groundTrack } from "keshiki-engine/core/terrain/geodesy";
import { moveTo } from "keshiki-engine/state/scene";
import type { SceneStore } from "keshiki-engine/state/scene";
import { isMapPosition } from "../../domain/core/map.ts";
import { nextMotion } from "../../domain/core/walk.ts";
import type { Motion, Stride } from "../../domain/core/walk.ts";

const DEGREES = 180 / Math.PI;
/** A frame that took longer than this does not become a leap, ms. */
const LONGEST_STEP = 250;

export class Stroll {
  private readonly scene: SceneStore;
  /** Where the camera points, radians. */
  private readonly azimuth: () => number;
  private readonly onRest: (position: { latitude: number; longitude: number }) => void;
  private stride: Stride | null = null;
  private motion: Motion = { east: 0, north: 0 };
  private request = 0;
  private last = 0;

  constructor(scene: SceneStore, azimuth: () => number, onRest: Stroll["onRest"]) {
    this.scene = scene;
    this.azimuth = azimuth;
    this.onRest = onRest;
  }

  head(stride: Stride | null) {
    this.stride = stride;
    if (!stride || this.request) return;
    this.last = performance.now();
    this.request = requestAnimationFrame(this.step);
  }

  stop() {
    cancelAnimationFrame(this.request);
    this.request = 0;
    this.stride = null;
    this.motion = { east: 0, north: 0 };
  }

  private readonly step = (now: number) => {
    const elapsed = Math.min(LONGEST_STEP, Math.max(0, now - this.last));
    this.last = now;
    const { place } = this.scene.getState();
    const motion = nextMotion(this.motion, this.stride, this.azimuth(), elapsed);
    if (!motion) {
      this.stop();
      this.onRest({ latitude: place.latitude * DEGREES, longitude: place.longitude * DEGREES });
      return;
    }
    this.motion = motion;
    const metres = Math.hypot(motion.east, motion.north) * elapsed / 1000;
    const [latitude, longitude] = groundTrack(place, Math.atan2(motion.east, motion.north))(metres);
    if (isMapPosition({ latitude: latitude * DEGREES, longitude: longitude * DEGREES }))
      moveTo(this.scene, { ...place, latitude, longitude }, true);
    this.request = requestAnimationFrame(this.step);
  };
}
