export type ResortType = 'big' | 'mid' | 'local';
export interface Point { lat: number; lon: number; elevation: number }
export interface Resort {
  id: string;
  /** false = kept in the list but not shown on the site. */
  active: boolean;
  region: 'valais' | 'vaud';
  name: string;
  area: string | null;
  villages: string[];
  type: ResortType;
  base: Point;
  mid: Point;
  top: Point & { name: string };
  trainStation: string;
  trainHub: string;
  website: string;
  webcams: string[];
  liftRadarIds: string[];
  avalancheRegion: string;
}

export type Part = 'snow' | 'sun' | 'wind' | 'temp' | 'crowd';
export type ReasonKey =
  | 'freshSnow' | 'littleSnow' | 'sunny' | 'cloudy' | 'calm' | 'windy'
  | 'goodTemp' | 'cold' | 'warm' | 'quiet' | 'busy' | 'busyHolidays' | 'moderateCrowd'
  | 'liftsMayClose' | 'rain' | 'lowSnow' | 'mixedSun' | 'breezy';
export interface Reason { key: ReasonKey; good: boolean; value?: number }

/** open: confirmed today. expected: should be open. unknown: not confirmed. */
export type OpenState = 'open' | 'expected' | 'unknown' | 'closed';

/** Which weather picture to show. */
export type WeatherKind = 'sunny' | 'partly' | 'cloudy' | 'snow' | 'rain';

export interface DayWeather {
  fresh72Cm: number;
  sunHours: number;
  gustKmh: number;
  tempC: number;
  rainMm: number;
  /** Measured depth; null when no report is available. */
  snowDepthCm: number | null;
}
export interface DayScore extends DayWeather {
  date: string;
  state: OpenState;
  weather: WeatherKind;
  score: number | null;
  stars: number | null;
  crowd: number;
  reasons: Reason[];
}
export interface HourScore { hour: number; stars: number; score: number; gustKmh: number; weather: WeatherKind; tempC: number }
export type WindowNote = 'windAfter' | 'rainAfter' | 'cloudAfter';
export interface BestWindow { from: number; to: number; allDay: boolean; note: WindowNote | null; noteHour: number | null }
export interface HourlyDay { date: string; hours: HourScore[]; best: BestWindow | null }
export interface Lifts { open: number; total: number; checkedAt: string }
export interface Avalanche { level: number; regionName: string; validUntil: string }

export interface ResortScores {
  id: string;
  days: DayScore[];
  hourly: HourlyDay[];
  lifts: Lifts | null;
  avalanche: Avalanche | null;
}
export interface ScoresFile { updatedAt: string; resorts: ResortScores[] }
