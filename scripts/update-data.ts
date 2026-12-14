// Fetches weather, lifts and avalanche danger, scores every resort,
// and writes src/data/scores.json. Run with: npm run update-data
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dayHours, dayKind, dayWeather, type Hourly } from '../src/lib/forecast.ts';
import { bestWindow, estimateCrowd, isHoliday, rate, rateHours, type Holidays } from '../src/lib/score.ts';
import type { Avalanche, DayScore, HourlyDay, Lifts, OpenState, Resort, ResortScores, ScoresFile } from '../src/lib/types.ts';

const root = new URL('../', import.meta.url);
const readJson = async <T>(path: string) => JSON.parse(await readFile(new URL(path, root), 'utf8')) as T;

async function getJson<T>(url: string, tries = 3): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      if (n >= tries) throw new Error(`${new URL(url).host}: ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, n * 2000));
    }
  }
}

// ---- Weather (required: without it there is nothing to score) ----
async function fetchWeather(resorts: Resort[]) {
  const points = resorts.flatMap((r) => [r.mid, r.top]);
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat).join(','),
    longitude: points.map((p) => p.lon).join(','),
    elevation: points.map((p) => p.elevation).join(','),
    hourly: 'temperature_2m,wind_gusts_10m,wind_speed_10m,sunshine_duration,cloud_cover,rain,snowfall',
    models: 'meteoswiss_icon_seamless',
    timezone: 'Europe/Zurich',
    past_days: '3',
    forecast_days: '5',
  });
  const all = await getJson<{ hourly: Hourly }[]>(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (all.length !== points.length) throw new Error(`Open-Meteo returned ${all.length} of ${points.length} places`);
  return new Map(resorts.map((r, i) => [r.id, { mid: all[i * 2]!.hourly, top: all[i * 2 + 1]!.hourly }]));
}

// ---- Lifts and snow depth (optional) ----
interface LiftRadar {
  status: string;
  fetched_at: string;
  snow: { mountain_cm: number | null; valley_cm: number | null } | null;
  lifts: { open: number | null; total: number | null } | null;
  season: { opens: { date: string } | null; closes: { date: string } | null } | null;
}
interface LiftInfo { status: 'open' | 'closed' | null; lifts: Lifts | null; depthCm: number | null; opens: string | null; closes: string | null }
const NO_LIFTS: LiftInfo = { status: null, lifts: null, depthCm: null, opens: null, closes: null };

async function fetchLifts(r: Resort): Promise<LiftInfo> {
  const found: LiftRadar[] = [];
  for (const id of r.liftRadarIds) {
    try {
      const d = await getJson<LiftRadar>(`https://liftradar.eu/json/ch/${id}.json`, 2);
      if (Date.now() - Date.parse(d.fetched_at) < 24 * 3600_000) found.push(d);
      else console.warn(`  ${r.name}: lift report is more than a day old, ignored`);
    } catch (err) {
      console.warn(`  ${r.name}: no lift report (${(err as Error).message})`);
    }
  }
  if (!found.length) return NO_LIFTS;
  // Some reports swap "mountain" and "valley"; the deeper value is the upper station.
  const depths = found
    .map((d) => Math.max(d.snow?.mountain_cm ?? -1, d.snow?.valley_cm ?? -1))
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);
  const counts = found.filter((d) => d.lifts?.total);
  const open = found.some((d) => d.status === 'open');
  const closed = found.every((d) => d.status === 'closed');
  return {
    status: open ? 'open' : closed ? 'closed' : null,
    lifts: counts.length ? {
      open: counts.reduce((s, d) => s + (d.lifts!.open ?? 0), 0),
      total: counts.reduce((s, d) => s + d.lifts!.total!, 0),
      checkedAt: found[0]!.fetched_at,
    } : null,
    depthCm: depths.length ? depths[Math.floor(depths.length / 2)]! : null,
    opens: found.map((d) => d.season?.opens?.date).filter((d) => d != null).sort()[0] ?? null,
    closes: found.map((d) => d.season?.closes?.date).filter((d) => d != null).sort().at(-1) ?? null,
  };
}

function openState(date: string, today: string, l: LiftInfo): OpenState {
  if (date === today && l.status) return l.status;
  if ((l.opens && date < l.opens) || (l.closes && date > l.closes)) return 'closed';
  if (l.status === 'open') return 'expected';
  // Closed now but opening later in the forecast, as announced by the resort.
  if (l.opens && l.opens > today && date >= l.opens) return 'expected';
  return 'unknown';
}

// ---- Avalanche danger (optional) ----
const LEVELS: Record<string, number> = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 };
interface Bulletin { validTime: { endTime: string }; regions: { regionID: string; name: string }[]; dangerRatings?: { mainValue: string }[] }

async function fetchAvalanche(): Promise<Map<string, Avalanche>> {
  const out = new Map<string, Avalanche>();
  try {
    const { bulletins } = await getJson<{ bulletins: Bulletin[] }>('https://aws.slf.ch/api/bulletin/caaml/en/json');
    for (const b of bulletins) {
      const level = Math.max(0, ...(b.dangerRatings ?? []).map((d) => LEVELS[d.mainValue] ?? 0));
      if (!level) continue;
      for (const region of b.regions) out.set(region.regionID, { level, regionName: region.name, validUntil: b.validTime.endTime });
    }
  } catch (err) {
    console.warn(`  No avalanche bulletin (${(err as Error).message})`);
  }
  return out;
}

// ---- Put it together ----
const resorts = (await readJson<Resort[]>('src/data/resorts.json')).filter((r) => r.active);
const holidays = await readJson<Holidays>('src/data/holidays.json');
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());
const dates = Array.from({ length: 5 }, (_, i) => {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  return d.toISOString().slice(0, 10);
});

console.log(`Updating ${resorts.length} resorts for ${dates[0]} to ${dates.at(-1)}`);
const [weather, avalanche] = await Promise.all([fetchWeather(resorts), fetchAvalanche()]);

const results: ResortScores[] = [];
for (const r of resorts) {
  const { mid, top } = weather.get(r.id)!;
  const l = await fetchLifts(r);
  const hourly: HourlyDay[] = [];
  const days = dates.map((date, i): DayScore => {
    const w = dayWeather(mid, top, date);
    w.snowDepthCm = l.depthCm;
    const crowd = estimateCrowd({ date, type: r.type, weather: w, holidays });
    const state = openState(date, today, l);
    if (state === 'closed') return { date, state, weather: dayKind(mid, date, w), ...w, crowd, score: null, stars: null, reasons: [] };
    if (i < 2) {
      const input = dayHours(mid, top, date);
      const hours = rateHours(input, w, crowd);
      hourly.push({ date, hours, best: bestWindow(hours, input) });
    }
    return { date, state, weather: dayKind(mid, date, w), ...w, crowd, ...rate(w, crowd, isHoliday({ date, type: r.type, holidays })) };
  });
  results.push({ id: r.id, days, hourly, lifts: l.lifts, avalanche: avalanche.get(r.avalancheRegion) ?? null });
}

const file: ScoresFile = { updatedAt: new Date().toISOString(), resorts: results };
await mkdir(new URL('data-raw/', root), { recursive: true });
await writeFile(new URL('data-raw/weather.json', root), JSON.stringify(Object.fromEntries(weather)));
// Write to a temporary file first, so a crash never leaves half a file behind.
const target = new URL('src/data/scores.json', root);
const temp = new URL('src/data/scores.json.tmp', root);
await writeFile(temp, `${JSON.stringify(file, null, 1)}\n`);
await rename(temp, target);

for (const r of results) console.log(r.id.padEnd(24), r.days.map((d) => (d.stars ?? 'closed') + (d.state === 'unknown' ? '?' : '')).join('  '));
