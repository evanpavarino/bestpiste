import { SCORING as C } from '../config/scoring.ts';
import type { HourInput } from './score.ts';
import type { DayWeather } from './types.ts';

/** Hourly values from Open-Meteo. Times are local Swiss time. */
export interface Hourly {
  time: string[];
  temperature_2m: (number | null)[];
  wind_gusts_10m: (number | null)[];
  wind_speed_10m: (number | null)[];
  sunshine_duration: (number | null)[];
  rain: (number | null)[];
  snowfall: (number | null)[];
}

const key = (date: string, hour: number) => `${date}T${String(hour).padStart(2, '0')}:00`;

function at(h: Hourly, field: Exclude<keyof Hourly, 'time'>, i: number): number {
  const v = h[field][i];
  if (v === null || v === undefined) throw new Error(`No ${field} value for ${h.time[i] ?? `index ${i}`}`);
  return v;
}

/**
 * The model has no gust value for the first hour of each run and reports 0.
 * Real gusts are never below the average wind, so treat that as a gap and
 * use the neighbouring hours instead.
 */
export function gust(h: Hourly, i: number): number {
  const valid = (n: number) => {
    const g = h.wind_gusts_10m[n];
    return g != null && (g > 0 || h.wind_speed_10m[n] === 0) ? g : null;
  };
  const own = valid(i);
  if (own !== null) return own;
  const near = [valid(i - 1), valid(i + 1)].filter((g) => g !== null);
  if (!near.length) throw new Error(`No gust value for ${h.time[i] ?? `index ${i}`}`);
  return near.reduce((a, b) => a + b, 0) / near.length;
}

/**
 * Snowfall, rain, sunshine and gusts cover the hour BEFORE each timestamp,
 * so the hour 09:00-10:00 is read from the 10:00 entry.
 */
export function dayWeather(mid: Hourly, top: Hourly, date: string): DayWeather {
  const start = mid.time.indexOf(key(date, C.day.from));
  const end = mid.time.indexOf(key(date, C.day.to));
  if (start < 72 || end < 0) throw new Error(`The forecast does not cover ${date}`);
  const before = (n: number) => Array.from({ length: n }, (_, i) => start - n + 1 + i);
  const during = Array.from({ length: end - start }, (_, i) => start + 1 + i);
  const sum = (ix: number[], f: (i: number) => number) => ix.reduce((s, i) => s + f(i), 0);
  return {
    fresh72Cm: round1(sum(before(72), (i) => at(mid, 'snowfall', i))),
    sunHours: round1(sum(during, (i) => at(mid, 'sunshine_duration', i)) / 3600),
    gustKmh: Math.round(Math.max(...during.map((i) => gust(top, i)))),
    tempC: round1(sum(during, (i) => at(mid, 'temperature_2m', i)) / during.length),
    rainMm: round1(sum(during, (i) => at(mid, 'rain', i))),
    snowDepthCm: null, // only set from a measured report, see scripts/update-data.ts
  };
}

export function dayHours(mid: Hourly, top: Hourly, date: string): HourInput[] {
  const hours: HourInput[] = [];
  for (let hour: number = C.hourly.from; hour < C.hourly.to; hour++) {
    const i = mid.time.indexOf(key(date, hour));
    hours.push({
      hour,
      sunMin: at(mid, 'sunshine_duration', i + 1) / 60,
      gustKmh: gust(top, i + 1),
      tempC: at(mid, 'temperature_2m', i),
      rainMm: at(mid, 'rain', i + 1),
    });
  }
  return hours;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
