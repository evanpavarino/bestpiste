import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayHours, dayKind, dayWeather, gust, type Hourly } from '../src/lib/forecast.ts';

function make(fill: Partial<Record<Exclude<keyof Hourly, 'time'>, number>> = {}): Hourly {
  const time: string[] = [];
  for (let d = 11; d < 19; d++) for (let h = 0; h < 24; h++) time.push(`2026-12-${d}T${String(h).padStart(2, '0')}:00`);
  const col = (v = 0) => time.map(() => v);
  return {
    time,
    temperature_2m: col(fill.temperature_2m), wind_gusts_10m: col(fill.wind_gusts_10m), wind_speed_10m: col(fill.wind_speed_10m),
    sunshine_duration: col(fill.sunshine_duration), cloud_cover: col(fill.cloud_cover), rain: col(fill.rain), snowfall: col(fill.snowfall),
  };
}

test('a 0 gust in a storm is a gap, not calm air', () => {
  const h = make({ wind_gusts_10m: 90, wind_speed_10m: 50 });
  h.wind_gusts_10m[85] = 0;
  assert.equal(gust(h, 85), 90);
  assert.equal(gust(make(), 85), 0); // truly calm
});
test('fresh snow counts exactly 72 hours up to 09:00', () => {
  const mid = make({ snowfall: 0.1 });
  assert.equal(dayWeather(mid, make(), '2026-12-14').fresh72Cm, 7.2);
  mid.snowfall[mid.time.indexOf('2026-12-14T10:00')] = 50; // falls after 09:00
  assert.equal(dayWeather(mid, make(), '2026-12-14').fresh72Cm, 7.2);
});
test('sun is counted from 09:00 to 16:00 only', () => {
  assert.equal(dayWeather(make({ sunshine_duration: 3600 }), make(), '2026-12-15').sunHours, 7);
});
test('hourly slots run from 08:00 to 17:00', () => {
  assert.deepEqual(dayHours(make(), make(), '2026-12-14').map((h) => h.hour), [8, 9, 10, 11, 12, 13, 14, 15, 16]);
});
test('a day outside the forecast is an error, not a silent zero', () => {
  assert.throws(() => dayWeather(make(), make(), '2026-12-25'));
});
test('weather pictures match the day', () => {
  const kind = (fill: Parameters<typeof make>[0]) => {
    const mid = make(fill);
    return dayKind(mid, '2026-12-15', dayWeather(mid, make(), '2026-12-15'));
  };
  assert.equal(kind({ sunshine_duration: 3600 }), 'sunny');
  assert.equal(kind({ sunshine_duration: 1200 }), 'partly');
  assert.equal(kind({}), 'cloudy');
  assert.equal(kind({ snowfall: 0.5 }), 'snow');
  assert.equal(kind({ rain: 0.5, snowfall: 0.5 }), 'rain');
});
test('a clear hour before the sun reaches the slope is not shown as cloudy', () => {
  assert.equal(dayHours(make({ cloud_cover: 5 }), make(), '2026-12-15')[0]!.weather, 'sunny');
  assert.equal(dayHours(make({ cloud_cover: 95 }), make(), '2026-12-15')[0]!.weather, 'cloudy');
});
