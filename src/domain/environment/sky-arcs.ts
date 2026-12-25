import { haloSource, isBowUp } from "keshiki-engine/core/weather/sky-arcs";
import { degrees } from "../core/ephemeris.ts";

/** Apparent elevations, degrees. */
export interface SunMoonElevations { sun: number; moon: number }

/** The picture marks where a rainbow or halo would be; no forecast tells whether there is one. */
export const rainbowNote = ({ sun }: SunMoonElevations) => isBowUp(sun * degrees)
  ? "标出的是彩虹若出现会在哪里，是否出现无法预报。它总在太阳的正对面，须有雨落在那里，又有阳光照到雨上。"
  : "此刻没有彩虹可标：太阳须已升起，且低于 42°，彩虹才在地平线以上。";

const haloNotes = {
  Sun: "标出的是日晕若出现会在哪里，是否出现无法预报。须有薄而高的冰晶云。",
  Moon: "标出的是月晕若出现会在哪里，是否出现无法预报。须有薄而高的冰晶云，月光也要够亮。",
};
export function haloNote({ sun, moon }: SunMoonElevations) {
  const source = haloSource(sun * degrees, moon * degrees);
  return source ? haloNotes[source] : "此刻日月都在地平线以下，没有晕可标。";
}
