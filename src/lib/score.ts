import { SCORING as C } from '../config/scoring.ts';
import type {
  BestWindow, DayWeather, HourScore, Part, Reason, ResortType, WindowNote,
} from './types.ts';

export interface HolidayRange { from: string; to: string }
export interface Holidays {
  christmasPeak: HolidayRange;
  swissSportsHolidays: HolidayRange[];
  foreignHolidays: HolidayRange[];
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const inRange = (date: string, r: HolidayRange) => date >= r.from && date <= r.to;

export function partScores(w: DayWeather, crowd: number): Record<Part, number> {
  const t = C.temp;
  const temp =
    w.tempC < t.idealMin ? (w.tempC - t.zeroCold) / (t.idealMin - t.zeroCold)
    : w.tempC > t.idealMax ? (t.zeroWarm - w.tempC) / (t.zeroWarm - t.idealMax)
    : 1;
  return {
    snow: clamp(C.snow.floor + (w.fresh72Cm / C.snow.fullCm) * (100 - C.snow.floor), 0, 100),
    sun: clamp((w.sunHours / C.sun.fullHours) * 100, 0, 100),
    wind: clamp(((C.wind.strong - w.gustKmh) / (C.wind.strong - C.wind.calm)) * 100, 0, 100),
    temp: clamp(temp * 100, 0, 100),
    crowd: clamp(((5 - crowd) / 4) * 100, 0, 100),
  };
}

/** Score divided by 20, to the nearest half star, at least 1. */
export const toStars = (score: number) => clamp(Math.round((score / 20) * 2) / 2, 1, 5);

export interface CrowdInput {
  date: string;
  type: ResortType;
  weather: Pick<DayWeather, 'fresh72Cm' | 'sunHours' | 'gustKmh'>;
  holidays: Holidays;
}
export function isHoliday({ date, type, holidays: h }: Pick<CrowdInput, 'date' | 'type' | 'holidays'>) {
  return inRange(date, h.christmasPeak)
    || h.swissSportsHolidays.some((r) => inRange(date, r))
    || (type === 'big' && h.foreignHolidays.some((r) => inRange(date, r)));
}
export function estimateCrowd({ date, type, weather: w, holidays: h }: CrowdInput): number {
  const c = C.crowd;
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  let level: number = c.weekday[weekday]!;
  if (inRange(date, h.christmasPeak)) level += c.christmas;
  if (h.swissSportsHolidays.some((r) => inRange(date, r))) level += c.swissHolidays;
  if (type === 'big' && h.foreignHolidays.some((r) => inRange(date, r))) level += c.foreignHolidays;
  if (weekend && w.sunHours >= c.powderWeekend.minSunHours && w.fresh72Cm >= c.powderWeekend.minFreshCm) {
    level += c.powderWeekend.add;
  }
  if (w.gustKmh >= c.badWeather.gustsKmh || w.sunHours <= c.badWeather.maxSunHours) level -= c.badWeather.subtract;
  return clamp(level, 1, 5);
}

function partReason(part: Part, w: DayWeather, crowd: number, holiday: boolean): Reason {
  const r = Math.round;
  switch (part) {
    case 'snow':
      return w.fresh72Cm >= 5 ? { key: 'freshSnow', good: true, value: r(w.fresh72Cm) } : { key: 'littleSnow', good: false };
    case 'sun':
      return w.sunHours >= 4 ? { key: 'sunny', good: true, value: r(w.sunHours) }
        : w.sunHours >= 1.5 ? { key: 'mixedSun', good: true, value: r(w.sunHours) }
        : { key: 'cloudy', good: false };
    case 'wind':
      return w.gustKmh >= 50 ? { key: 'windy', good: false, value: r(w.gustKmh) }
        : w.gustKmh > C.wind.calm ? { key: 'breezy', good: true, value: r(w.gustKmh) }
        : { key: 'calm', good: true };
    case 'temp':
      return w.tempC < C.temp.idealMin ? { key: 'cold', good: false, value: r(w.tempC) }
        : w.tempC > C.temp.idealMax ? { key: 'warm', good: false, value: r(w.tempC) }
        : { key: 'goodTemp', good: true, value: r(w.tempC) };
    case 'crowd':
      return crowd >= 4 ? { key: holiday ? 'busyHolidays' : 'busy', good: false }
        : crowd === 3 ? { key: 'moderateCrowd', good: false }
        : { key: 'quiet', good: true };
  }
}

export interface Rating { score: number; stars: number; reasons: Reason[] }

export function rate(w: DayWeather, crowd: number, holiday = false): Rating {
  const parts = partScores(w, crowd);
  const names = Object.keys(C.weights) as Part[];
  const score = names.reduce((sum, p) => sum + C.weights[p] * parts[p], 0);

  let stars = toStars(score);
  const capReasons: Reason[] = [];
  const used = new Set<Part>();
  if (w.gustKmh > C.caps.gusts.overKmh) {
    stars = Math.min(stars, C.caps.gusts.maxStars);
    capReasons.push({ key: 'liftsMayClose', good: false, value: Math.round(w.gustKmh) });
    used.add('wind');
  }
  if (w.rainMm >= C.caps.rain.fromMm) {
    stars = Math.min(stars, C.caps.rain.maxStars);
    capReasons.push({ key: 'rain', good: false });
  }
  if (w.snowDepthCm !== null && w.snowDepthCm < C.caps.snowDepth.underCm) {
    stars = Math.min(stars, C.caps.snowDepth.maxStars);
    capReasons.push({ key: 'lowSnow', good: false, value: Math.round(w.snowDepthCm) });
  }

  // Strongest = the parts that push the score furthest from the middle.
  const ranked = names
    .filter((p) => !used.has(p))
    .map((p) => ({ push: C.weights[p] * (parts[p] - 50), reason: partReason(p, w, crowd, holiday) }))
    // Skip a part whose wording would contradict its effect on the score.
    .filter(({ push, reason }) => (push >= 0) === reason.good)
    .sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
  let reasons = [...capReasons, ...ranked.map((r) => r.reason)];
  // A place on the Avoid list must lead with what is wrong.
  if (stars <= C.avoidMaxStars) reasons = [...reasons.filter((r) => !r.good), ...reasons.filter((r) => r.good)];
  return { score: Math.round(score), stars, reasons: reasons.slice(0, 2) };
}

export interface HourInput { hour: number; sunMin: number; gustKmh: number; tempC: number; rainMm: number }

export function rateHours(hours: HourInput[], day: DayWeather, crowd: number): HourScore[] {
  return hours.map((h) => {
    const r = rate({
      ...day,
      sunHours: (h.sunMin / 60) * C.sun.dayHours,
      gustKmh: h.gustKmh,
      tempC: h.tempC,
      rainMm: h.rainMm >= 0.1 ? C.caps.rain.fromMm : 0,
    }, crowd);
    return { hour: h.hour, stars: r.stars, score: r.score, gustKmh: Math.round(h.gustKmh), sunMin: Math.round(h.sunMin), tempC: Math.round(h.tempC) };
  });
}

/** The best run of hours, and what changes after it. */
export function bestWindow(scores: HourScore[], input: HourInput[]): BestWindow | null {
  if (scores.length < 2) return null;
  // Caps lower the stars but not the score, so compare on both.
  const value = scores.map((s) => Math.min(s.score, s.stars * 20 + 5));
  // Start from the best two hours in a row, then add neighbours that are nearly as good.
  let a = 0;
  for (let i = 1; i < value.length - 1; i++) {
    if (value[i]! + value[i + 1]! > value[a]! + value[a + 1]!) a = i;
  }
  let b = a + 1;
  const limit = Math.max(value[a]!, value[b]!) - C.windowTolerance;
  while (a > 0 && value[a - 1]! >= limit) a--;
  while (b < value.length - 1 && value[b + 1]! >= limit) b++;
  const inside = input.slice(a, b + 1);
  const maxGust = Math.max(...inside.map((h) => h.gustKmh));
  const meanSun = inside.reduce((s, h) => s + h.sunMin, 0) / inside.length;
  let note: WindowNote | null = null;
  let noteHour: number | null = null;
  const after = input.slice(b + 1);
  for (const [i, h] of after.entries()) {
    // Only mention clouds if the sun stays away, and not when it is simply evening.
    const staysGrey = h.hour < 15 && after.slice(i).every((x) => x.sunMin <= 15);
    if (h.rainMm >= 0.1) note = 'rainAfter';
    else if (h.gustKmh >= 40 && h.gustKmh >= maxGust + 10) note = 'windAfter';
    else if (meanSun >= 30 && staysGrey) note = 'cloudAfter';
    if (note) { noteHour = h.hour; break; }
  }
  return { from: scores[a]!.hour, to: scores[b]!.hour + 1, allDay: a === 0 && b === scores.length - 1, note, noteHour };
}
