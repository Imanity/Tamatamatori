// The shooting plan in the library's terms: radians, UTC milliseconds, its layers.
import { RAD } from "keshiki-engine/core/math/vec3";
import type { Aim, CameraSetup } from "keshiki-engine/core/optics/camera";
import { toSqm } from "keshiki-engine/core/photometry/light-pollution";
import type { Outlook } from "keshiki-engine/core/terrain/skyline";
import type { LayerId, NamedId, Place, SceneState } from "keshiki-engine/state/scene";
import { fieldOfView, sensorSize } from "../../domain/core/plan.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { Locale } from "../../domain/i18n/locale.ts";

const cameraBodies = { stock: "stock", "ha-modified": "modified", narrowband: "narrowband" } as const;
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
  const { layers, labels } = plan, buildings = !!layers.buildings, comets = !!layers.comets;
  return {
    sun: layers.sun, moon: layers.moon, stars: layers.stars, milkyWay: layers.milkyWay,
    survey: layers.deepSky, comets, buildings, models: buildings, forest: !!layers.forest,
    weather: has.weather, lightPollution: has.lightPollution, aurora: !!layers.aurora, meteors: !!layers.meteorDensity && !!layers.meteors,
    // Radiants stay with the application, whose shower list is longer.
    labels: true, compass: labels.compass, constellations: layers.stars && layers.constellations, starNames: layers.stars && labels.stars,
    solarSystem: true, sunPath: layers.sun && !!layers.sunPath, moonPath: layers.moon && !!layers.moonPath,
    stations: layers.stations, deepSky: layers.deepSky && labels.deepSky, radiants: false,
    galacticCenter: layers.milkyWay && labels.milkyWay, galacticPlane: false,
    rainbow: !!layers.rainbow, halo: !!layers.halo,
  };
}

/** Which bodies are named. A space station without a name shows no track either. */
export const namesOf = ({ labels }: Pick<ShootingPlan, "labels">): Record<NamedId, boolean> =>
  ({ sun: labels.sun, moon: labels.moon, planets: labels.stars, comets: labels.comets, stations: labels.stations });

/** What follows from the plan alone; the place is set apart, since moving starts every download. */
export function sceneOf(plan: ShootingPlan, language: Locale, artificialMcd?: number) {
  const fov = fieldOfView(plan), { azimuth, altitude } = aimOf(plan), camera = plan.viewing === "camera";
  return {
    timeMs: Date.parse(plan.instant),
    pointing: { azimuth, altitude, fov: Math.max(fov.horizontal, fov.vertical) * RAD },
    names: namesOf(plan),
    viewing: plan.viewing,
    cameraBody: cameraBodies[plan.cameraResponse],
    manualExposure: plan.exposure.manual,
    // The eye adapts by itself, to brightness and to colour alike.
    exposureEv: camera ? plan.exposure.compensation : 0,
    cameraSettings: { shutterS: plan.exposure.shutter, aperture: plan.exposure.aperture, iso: plan.exposure.iso },
    whiteBalanceK: camera ? plan.whiteBalance : null,
    language: languages[language],
    timeZone: plan.timeZone,
    hiddenHours: true,
    // The zenith is as bright as the readout says; the library's atlas only shares it out over the sky.
    skyQuality: artificialMcd === undefined ? null : toSqm(artificialMcd / 1000),
  } satisfies Partial<SceneState>;
}
