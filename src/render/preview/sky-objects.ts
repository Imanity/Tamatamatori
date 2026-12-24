// The application's own comets, stations, meteors and forecast in the library's terms,
// so the picture and the readouts rest on the same data.
import type { OMMJsonObject } from "satellite.js";
import { cometOf } from "keshiki-engine/core/astro/comet";
import type { Comet as SceneComet } from "keshiki-engine/core/astro/comet";
import { parseStations } from "keshiki-engine/core/astro/station";
import { RAD } from "keshiki-engine/core/math/vec3";
import type { Vec3 } from "keshiki-engine/core/math/vec3";
import type { Meteor } from "keshiki-engine/core/meteors/simulate";
import type { Forecast, Weather } from "keshiki-engine/core/weather/forecast";
import type { CometView } from "../../domain/comets/comets.ts";
import type { WeatherForecast, WeatherHour } from "../../domain/environment/weather.ts";
import type { ActiveShower, MeteorStreak } from "../../domain/sky/meteor-showers.ts";
import { add, dot, scale, unit } from "../../domain/core/ephemeris.ts";

const J2000 = 2451545;

/** A comet as bright as the readout says; its tail follows from that brightness. */
export function sceneComet({ comet, magnitude, delta }: CometView, name: string): SceneComet {
  const { q, e, tp, node, peri, incl } = comet.orbit;
  return cometOf(`${name} ${magnitude.toFixed(1)}`, {
    perihelionTime: tp - J2000, perihelionAu: q, eccentricity: e,
    argument: peri * RAD, node: node * RAD, inclination: incl * RAD,
    // Each entry is one apparition with elements of its own; the catalogue bounds their use.
    epochMs: null,
    // The observed law changes at perihelion and levels off outside the distances observed. It is
    // already applied for this instant, so nothing is left to vary with the distance from the Sun.
    absoluteMagnitude: magnitude - 5 * Math.log10(delta), slope: 0,
  });
}

export const sceneStations = (objects: readonly OMMJsonObject[]) => parseStations(JSON.stringify(objects));

/** Where along its trail a meteor is brightest; it fades quickly after. */
const BRIGHTEST = 0.7;
/** Meteors light up about this high, km. */
const METEOR_HEIGHT = 100;

/**
 * The streaks of the estimate as the library's meteors. The estimate decides
 * how many there are and where; colour, light curve and exact length are the library's.
 */
export function sceneMeteors(streaks: readonly MeteorStreak[], showers: readonly ActiveShower[]): Meteor[] {
  const active = new Map(showers.map((entry) => [entry.shower.code, entry]));
  return streaks.flatMap(({ code, start, end, along, magnitude, time }) => {
    const entry = active.get(code);
    if (!entry) return [];
    const { velocity, populationIndex } = entry.shower;
    // The great circle through the streak: `start`, and the direction it moves in there.
    const onward = unit(add(end, scale(start, -dot(start, end))));
    const turn = (angle: number) => unit(add(scale(start, Math.cos(angle)), scale(onward, Math.sin(angle))));
    // The streak may be only the part of the trail that fell inside the frame.
    const whole = Math.acos(Math.min(1, dot(start, end))) / (along[1] - along[0]);
    const direction = turn((BRIGHTEST - along[0]) * whole);
    // The point of that circle nearest the radiant keeps the drawn trail on the streak's line.
    const { direction: radiant } = entry.point;
    const back = turn(Math.atan2(dot(radiant, onward), dot(radiant, start)));
    const overhead = { direction: [...direction] as Vec3, radiant: [...back] as Vec3 };
    return [{
      shower: { id: code, names: [code, code, code], speed: velocity, r: populationIndex, peak: 0, zhr: 0, radiant: [0, 0], drift: [0, 0], activity: [] },
      timeMs: time, ...overhead, overhead, magnitude, seen: true, recorded: true,
      distance: METEOR_HEIGHT / Math.max(0.1, direction[2]),
    } satisfies Meteor];
  }).sort((a, b) => a.timeMs - b.timeMs);
}

const HOUR = 3_600_000;
/** m/s and the bearing it blows from → km per hour towards east and north. */
const towards = ({ windSpeed, windDirection }: WeatherHour): [number, number] | null => {
  if (windSpeed === null || windDirection === null) return null;
  const heading = (windDirection + 180) * RAD;
  return [windSpeed * Math.sin(heading), windSpeed * Math.cos(heading)];
};

/**
 * The point forecast in the library's terms. The clouds' shapes are
 * illustrative, and so is their motion: the request has no wind aloft, so
 * every layer drifts with the wind at the ground.
 */
export function sceneForecast({ hours, fetchedAt }: WeatherForecast): Forecast {
  let position: [number, number] = [0, 0];
  return {
    startMs: hours[0].time, loadedAtMs: fetchedAt,
    hours: hours.map((hour): Weather => {
      const wind = towards(hour), drift = position;
      if (wind) position = [drift[0] + (wind[0] * HOUR) / 1e6, drift[1] + (wind[1] * HOUR) / 1e6];
      return { cover: [hour.low ?? 0, hour.mid ?? 0, hour.high ?? 0], drift: [drift, drift, drift], wind,
        visibilityM: hour.visibility, aerosolDepth: null };
    }),
  };
}
