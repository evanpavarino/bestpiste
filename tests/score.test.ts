import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestWindow, estimateCrowd, partScores, rate, rateHours, toStars, type HourInput } from '../src/lib/score.ts';
import { SCORING } from '../src/config/scoring.ts';
import holidays from '../src/data/holidays.json' with { type: 'json' };
import type { DayWeather } from '../src/lib/types.ts';

const perfect: DayWeather = { fresh72Cm: 25, sunHours: 6.5, gustKmh: 15, tempC: -5, rainMm: 0, snowDepthCm: 120 };

test('weights add up to 1', () => {
  assert.ok(Math.abs(Object.values(SCORING.weights).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
test('a quiet powder day with sun gets 5 stars', () => {
  const r = rate(perfect, 1);
  assert.equal(r.score, 100);
  assert.equal(r.stars, 5);
  assert.deepEqual(r.reasons.map((x) => x.key), ['freshSnow', 'sunny']);
});
test('limits from the spec', () => {
  const p = partScores({ ...perfect, fresh72Cm: 0, gustKmh: 70, tempC: 5, sunHours: 0 }, 5);
  assert.deepEqual(p, { snow: 20, sun: 0, wind: 0, temp: 0, crowd: 0 });
  assert.equal(partScores({ ...perfect, tempC: -18 }, 1).temp, 0);
  assert.equal(partScores({ ...perfect, tempC: -12 }, 1).temp, 100);
});
test('stars use half steps with a minimum of 1', () => {
  assert.equal(toStars(0), 1);
  assert.equal(toStars(70), 3.5);
  assert.equal(toStars(100), 5);
});
test('storm, rain and thin snow cap the stars', () => {
  const storm = rate({ ...perfect, gustKmh: 95 }, 1);
  assert.equal(storm.stars, 1.5);
  assert.equal(storm.reasons[0]!.key, 'liftsMayClose');
  assert.equal(rate({ ...perfect, gustKmh: 80 }, 1).stars > 1.5, true);
  assert.equal(rate({ ...perfect, rainMm: 2 }, 1).stars, 2);
  assert.equal(rate({ ...perfect, snowDepthCm: 20 }, 1).stars, 2.5);
  assert.equal(rate({ ...perfect, snowDepthCm: 30 }, 1).stars, 5);
  assert.equal(rate({ ...perfect, snowDepthCm: null }, 1).stars, 5);
});
test('an Avoid resort leads with a negative reason', () => {
  const r = rate({ fresh72Cm: 2, sunHours: 0, gustKmh: 65, tempC: 3, rainMm: 0, snowDepthCm: 80 }, 3);
  assert.ok(r.stars <= 2);
  assert.equal(r.reasons[0]!.good, false);
});
test('crowds follow the calendar', () => {
  const normal = { fresh72Cm: 0, sunHours: 3, gustKmh: 20 };
  const at = (date: string, type: 'big' | 'local', weather = normal) => estimateCrowd({ date, type, weather, holidays });
  assert.equal(at('2027-01-13', 'big'), 1); // ordinary Wednesday
  assert.equal(at('2027-01-15', 'big'), 2); // Friday
  assert.equal(at('2027-01-16', 'big'), 3); // Saturday
  assert.equal(at('2027-01-16', 'big', { fresh72Cm: 15, sunHours: 5, gustKmh: 20 }), 4); // powder Saturday
  assert.equal(at('2027-01-16', 'big', { fresh72Cm: 0, sunHours: 0, gustKmh: 20 }), 2); // grey Saturday
  assert.equal(at('2026-12-29', 'local'), 3); // Christmas week
  assert.equal(at('2026-12-29', 'big'), 4);
  assert.equal(at('2027-02-20', 'big'), 5); // half-term Saturday
  assert.equal(at('2027-02-24', 'big'), 2); // foreign holidays only
  assert.equal(at('2027-02-24', 'local'), 1);
});
test('best window stops when the wind picks up', () => {
  const input: HourInput[] = [8, 9, 10, 11, 12, 13, 14, 15, 16].map((hour) => ({
    hour, sunMin: hour < 10 ? 5 : 60, gustKmh: hour >= 14 ? 70 : 20, tempC: -4, rainMm: 0, weather: 'sunny',
  }));
  const best = bestWindow(rateHours(input, perfect, 1), input);
  assert.deepEqual(best, { from: 10, to: 14, allDay: false, note: 'windAfter', noteHour: 14 });
});
test('best window prefers two good hours over one good hour beside a poor one', () => {
  const sun = [30, 60, 0, 25, 25, 58, 58, 0, 0];
  const input: HourInput[] = sun.map((sunMin, i) => ({ hour: 8 + i, sunMin, gustKmh: 30, tempC: -3, rainMm: 0, weather: 'sunny' }));
  const best = bestWindow(rateHours(input, perfect, 1), input)!;
  assert.deepEqual([best.from, best.to, best.note], [13, 15, null]);
});
