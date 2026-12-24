import { useEffect, useRef } from "react";
import type { WeatherSample } from "../../domain/environment/weather";

/** One drop per cell of this many square pixels at the heaviest; the shares below thin them out. */
const RAIN_CELL = 19 * 31, SNOW_CELL = 67.5 ** 2, FULLEST = 0.75;
const RAIN_SPEED = 260, SNOW_SPEED = 42;
const share = (amount: number, full: number) => Math.min(FULLEST, amount / full);
const fraction = (value: number) => value - Math.floor(value);

/** Positions of `count` falling things after `seconds`, spread evenly and the same every time. */
function* falling(count: number, width: number, height: number, speed: number, slant: number, seconds: number) {
  for (let index = 1; index <= count; index++) {
    const fallen = fraction(index * 0.7548776662 + (seconds * speed) / height) * height;
    yield { x: fraction(index * 0.5698402910 + (fallen * slant) / width) * width, y: fallen, phase: index };
  }
}

function draw(context: CanvasRenderingContext2D, width: number, height: number, sample: WeatherSample, slant: number, seconds: number) {
  const rain = sample.rain + sample.showers, area = width * height;
  context.clearRect(0, 0, width, height);
  context.strokeStyle = context.fillStyle = "rgb(199 217 232)";
  context.globalAlpha = 0.32 * Math.min(1, rain);
  context.beginPath();
  for (const { x, y } of falling((area / RAIN_CELL) * share(rain, 7), width, height, RAIN_SPEED, slant, seconds)) {
    context.moveTo(x, y);
    context.lineTo(x + 20 * slant, y + 20);
  }
  context.stroke();
  context.globalAlpha = 0.32 * Math.min(1, sample.snow * 10);
  context.beginPath();
  for (const { x, y, phase } of falling((area / SNOW_CELL) * share(sample.snow, 2.5), width, height, SNOW_SPEED, slant, seconds)) {
    const drift = x + Math.sin(phase + seconds * 0.8) * 5;
    context.moveTo(drift + 3, y);
    context.arc(drift, y, 3, 0, 2 * Math.PI);
  }
  context.fill();
}

/** A drawn hint of rain or snow over the picture. The library shows their clouds and haze, not what falls. */
export function Precipitation({ sample, azimuth }: { sample: WeatherSample; azimuth: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const falls = sample.rain + sample.showers + sample.snow > 0;
  useEffect(() => {
    const element = canvas.current, context = element?.getContext("2d");
    if (!element || !context) return;
    // Wind across the view leans the streaks; the wind blows from its direction.
    const across = Math.sin(((sample.windDirection - azimuth) * Math.PI) / 180) * sample.windSpeed;
    const slant = -Math.max(-0.45, Math.min(0.45, across / 40));
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let frame = 0;
    const paint = (time: number) => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width && height) {
        if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
        draw(context, width, height, sample, slant, still ? 0 : time / 1000);
      }
      if (!still) frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [falls, sample, azimuth]);
  return falls ? <canvas className="precipitation" ref={canvas} aria-hidden="true" /> : null;
}
