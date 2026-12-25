// The shooting plan in the library's terms: radians, UTC milliseconds, its layers.
import { RAD } from "keshiki-engine/core/math/vec3";
import type { Aim, CameraSetup } from "keshiki-engine/core/optics/camera";
import { toSqm } from "keshiki-engine/core/photometry/light-pollution";
import type { Outlook } from "keshiki-engine/core/terrain/skyline";
import type { LayerId, Place, SceneState } from "keshiki-engine/state/scene";
import { fieldOfView, sensorSize } from "../../domain/core/plan.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { Locale } from "../../domain/i18n/locale.ts";

const languages = { "zh-CN": "zh", en: "en", ja: "ja" } as const;
/** Straight up or down the azimuth is undefined; stop a hair short of it. */
const STEEPEST = 89.999;

export const placeOf = (plan: Pick<ShootingPlan, "latitude" | "longitude">): Place =>
  ({ name: "", latitude: plan.latitude * RAD, longitude: plan.longitude * RAD });

export const outlookOf = (plan: Pick<ShootingPlan, "cameraHeight" | "refraction">): Outlook =>
  ({ eyeHeightM: plan.cameraHeight, refraction: plan.refraction !== "none" });

export function cameraOf(plan: ShootingPlan): CameraSetup {
  const { width, height } = sensorSize(plan);
  return {
    // The pixel count only matters to shutter advice, which this application does not show.
    sensor: { widthMm: width, heightMm: height, megapixels: 24 },
    aspect: plan.aspectRatio,
    focalLengthMm: plan.focalLength,
    portrait: plan.orientation === "portrait",
  };
}

export const aimOf = (plan: Pick<ShootingPlan, "azimuth" | "pitch">): Aim =>
  ({ azimuth: plan.azimuth * RAD, altitude: Math.max(-STEEPEST, Math.min(STEEPEST, plan.pitch)) * RAD, roll: 0 });

/** Everything the plan's switches decide; terrain, snow and water are always drawn. */
export function layersOf(plan: ShootingPlan, has: { weather: boolean; lightPollution: boolean }): Partial<Record<LayerId, boolean>> {
  const { layers } = plan, buildings = !!layers.buildings, comets = !!layers.comets;
  return {
    sun: layers.sun, moon: layers.moon, stars: layers.stars, milkyWay: layers.milkyWay,
    survey: layers.deepSky, comets, buildings, models: buildings,
    weather: has.weather, lightPollution: has.lightPollution, meteors: !!layers.meteorDensity && !!layers.meteors,
    // Names go with what they name. Radiants stay with the application, whose shower list is longer.
    labels: true, compass: false, constellations: layers.constellations, starNames: layers.stars,
    solarSystem: layers.sun || layers.moon || layers.stars || comets,
    sunPath: layers.sun && !!layers.sunPath, moonPath: layers.moon && !!layers.moonPath,
    stations: layers.stations, deepSky: layers.deepSky, radiants: false, galacticCenter: layers.milkyWay, galacticPlane: false,
    rainbow: !!layers.rainbow, halo: !!layers.halo,
  };
}

/** What follows from the plan alone; the place is set apart, since moving starts every download. */
export function sceneOf(plan: ShootingPlan, language: Locale, artificialMcd?: number) {
  const fov = fieldOfView(plan), { azimuth, altitude } = aimOf(plan);
  return {
    timeMs: Date.parse(plan.instant),
    pointing: { azimuth, altitude, fov: Math.max(fov.horizontal, fov.vertical) * RAD },
    cameraBody: plan.cameraResponse === "ha-modified" ? "modified" : "stock",
    milkyWayGain: plan.milkyWayContrast / 100,
    language: languages[language],
    timeZone: plan.timeZone,
    hiddenHours: true,
    // The zenith is as bright as the readout says; the library's atlas only shares it out over the sky.
    skyQuality: artificialMcd === undefined ? null : toSqm(artificialMcd / 1000),
  } satisfies Partial<SceneState>;
}
