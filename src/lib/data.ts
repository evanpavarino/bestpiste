import resortsJson from '../data/resorts.json';
import scoresJson from '../data/scores.json';
import { SCORING } from '../config/scoring.ts';
import type { DayScore, Resort, ResortScores, ScoresFile } from './types.ts';

export const resorts = (resortsJson as Resort[]).filter((r) => r.active);
const scores = scoresJson as ScoresFile;
export const updatedAt = scores.updatedAt;
export const dates = scores.resorts[0]!.days.map((d) => d.date);

const byId = new Map(scores.resorts.map((s) => [s.id, s]));
export function scoresFor(id: string): ResortScores {
  const s = byId.get(id);
  if (!s) throw new Error(`No scores for ${id}. Run "npm run update-data".`);
  return s;
}

export interface Ranked { resort: Resort; day: DayScore }
/** Open resorts for one day, best first, plus the closed ones. */
export function ranking(dayIndex: number) {
  const all: Ranked[] = resorts.map((resort) => ({ resort, day: scoresFor(resort.id).days[dayIndex]! }));
  const open = all
    .filter((r) => r.day.stars !== null)
    .sort((a, b) => b.day.stars! - a.day.stars! || b.day.score! - a.day.score! || a.resort.name.localeCompare(b.resort.name));
  const avoid = open.filter((r) => r.day.stars! <= SCORING.avoidMaxStars);
  return {
    open,
    avoid,
    // Never recommend a resort we cannot confirm is running.
    best: open.filter((r) => r.day.state !== 'unknown' && r.day.stars! > SCORING.avoidMaxStars).slice(0, 3),
    closed: all.filter((r) => r.day.stars === null),
  };
}

/** Colour step for a number of stars, 1 (poor) to 5 (excellent). */
export const level = (stars: number) => (stars < 2 ? 1 : stars < 3 ? 2 : stars < 3.5 ? 3 : stars < 4.5 ? 4 : 5);
