// What a camera adds to the picture: exposure and white balance. The choices are
// those of the sister application HoshizoraMieru, with whole stops in daylight too.

export interface Exposure {
  /** By the three values below instead of the metered brightness. */
  manual: boolean;
  /** Stops added to the metered exposure. */
  compensation: number;
  /** Seconds. */
  shutter: number;
  aperture: number;
  iso: number;
}

export const shutterSpeeds = [
  ...[8000, 4000, 2000, 1000, 500, 250, 125, 60, 30, 15, 8, 4, 2].map((part) => 1 / part),
  1, 2, 4, 6, 8, 10, 13, 15, 20, 25, 30, 60, 120, 240,
];
export const apertures = [1.2, 1.4, 1.8, 2, 2.8, 3.5, 4, 5.6, 8, 11, 16];
export const isos = [100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600];
/** Kelvin. */
export const whiteBalances = [3200, 3800, 4200, 4800, 5500, 6500];

export const exposureLimits = {
  compensation: [-5, 5],
  shutter: [1 / 8000, 3600],
  aperture: [0.7, 64],
  iso: [25, 409600],
  whiteBalance: [2000, 12000],
} as const;

export const initialExposure: Exposure = { manual: false, compensation: 0, shutter: 20, aperture: 2.8, iso: 6400 };

export const shutterText = (seconds: number) =>
  seconds < 1 ? `1/${Math.round(1 / seconds)} s` : `${Number(seconds.toFixed(1))} s`;

/** Usual settings by the Sun's elevation, degrees: full sun by the "sunny 16" rule, down to a night sky. */
const usual: [above: number, settings: Pick<Exposure, "shutter" | "aperture" | "iso">][] = [
  [15, { shutter: 1 / 500, aperture: 8, iso: 100 }],
  [4, { shutter: 1 / 125, aperture: 8, iso: 100 }],
  [-1, { shutter: 1 / 60, aperture: 5.6, iso: 100 }],
  [-4, { shutter: 1 / 15, aperture: 4, iso: 200 }],
  [-7, { shutter: 1 / 2, aperture: 4, iso: 400 }],
  [-11, { shutter: 4, aperture: 2.8, iso: 800 }],
  [-90, { shutter: 20, aperture: 2.8, iso: 6400 }],
];
/** Where manual exposure starts, so that the first picture is neither white nor black. */
export const usualExposure = (sunElevation: number) =>
  (usual.find(([above]) => sunElevation >= above) ?? usual[usual.length - 1])[1];
