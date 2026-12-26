// Pressure levels, hPa: height, m, and cloud, %. The low cloud is around 850 hPa.
const levels = { 1000: [110, 0], 975: [320, 0], 950: [540, 0], 925: [760, 0], 900: [990, 0], 850: [1460, 40], 800: [1950, 0], 700: [3010, 0], 600: [4200, 25], 500: [5570, 0] };
const aloft = { 850: 8, 500: 20, 300: 35 };

export function weatherResponse(start = Date.UTC(2026, 10, 4), length = 168) {
  const values = {
    cloud_cover: [60, "%"], cloud_cover_low: [40, "%"], cloud_cover_mid: [25, "%"], cloud_cover_high: [20, "%"],
    precipitation: [1, "mm"], precipitation_probability: [40, "%"], rain: [0.8, "mm"], showers: [0.2, "mm"],
    snowfall: [0, "cm"], visibility: [10000, "m"], wind_speed_10m: [3, "m/s"], wind_direction_10m: [350, "°"],
    relative_humidity_2m: [70, "%"], weather_code: [3, "wmo code"],
    ...Object.fromEntries(Object.entries(aloft).flatMap(([level, speed]) => [[`wind_speed_${level}hPa`, [speed, "m/s"]], [`wind_direction_${level}hPa`, [270, "°"]]])),
    ...Object.fromEntries(Object.entries(levels).flatMap(([level, [height, cover]]) => [[`geopotential_height_${level}hPa`, [height, "m"]], [`cloud_cover_${level}hPa`, [cover, "%"]]])),
  };
  return reply(values, start, length);
}

/** Haze of which a third is dust. */
export function airResponse(start = Date.UTC(2026, 10, 4), length = 168) {
  return reply({ aerosol_optical_depth: [0.6, ""], dust: [50, "μg/m³"], pm2_5: [55, "μg/m³"] }, start, length);
}

/** The air quality answers by itself, so `handler` sees only the forecast requests. */
export const onForecast = (handler) => async (url, options) =>
  String(url).includes("air-quality") ? Response.json(airResponse()) : handler(url, options);

/** Dry and mild for the 38 days from `start`. */
export function groundResponse(start = Date.UTC(2026, 9, 4), length = 912) {
  return reply({ rain: [0, "mm"], showers: [0, "mm"], snowfall: [0, "cm"], temperature_2m: [10, "°C"],
    freezing_level_height: [2500, "m"], et0_fao_evapotranspiration: [0.05, "mm"] }, start, length);
}

function reply(values, start, length) {
  return { latitude: 35.4, longitude: 138.875, elevation: 800, utc_offset_seconds: 0,
    hourly_units: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value[1]])),
    hourly: { time: Array.from({ length }, (_, index) => start / 1000 + index * 3600),
      ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Array(length).fill(value[0])])) } };
}
