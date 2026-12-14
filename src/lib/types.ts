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
  /** Needed for every active resort. Check once a season. */
  passes?: PassId[];
  /** limited: the cheaper Snowpass allows 4 visits a season. exchange: swap it for a day ticket at the ticket office. */
  snowpassNote?: 'limited' | 'exchange' | null;
  parking?: Parking;
  dayTicket?: DayTicket;
}

/** Adult day ticket in the main winter season, in CHF. Check once a season. */
export interface DayTicket {
  /** Lowest price, usually online and booked early. */
  min: number;
  /** Highest price, usually at the ticket office. Same as min = fixed price, null = not published. */
  max: number | null;
  note: 'fourValleys' | 'noValleyLift' | null;
  /** false = we could not check it on the resort's own website. */
  official: boolean;
  /** YYYY-MM-DD */
  checked: string;
  url: string;
}


export type PassId = 'magic' | 'snowpass';
export interface Parking {
  /** The village is car-free: leave the car at one of these car parks. */
  carFree: boolean;
  /** Date of the last check, YYYY-MM-DD. */
  checked: string;
  lots: CarPark[];
}
export interface CarPark {
  name: string;
  spaces: number | null;
  /** Winter price in CHF for a ski day of about 8 hours. 0 = free, null = not known. */
  chf8h: number | null;
  access: 'lift' | 'walk' | 'train' | 'shuttle' | 'village' | 'centre' | 'centre15' | null;
  /** false = parking at night is forbidden. */
  overnight: boolean;
  covered: boolean;
  /** false = the details come from a parking directory, not from the resort. */
  official: boolean;
  /** [latitude, longitude] for the directions link, null = not known. */
  geo: [number, number] | null;
  url: string;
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
