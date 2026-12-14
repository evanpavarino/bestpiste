// Every weight and limit behind the star rating. Change numbers here to tune it.
export const SCORING = {
  /** How much each part counts. Must add up to 1. */
  weights: { snow: 0.3, sun: 0.25, wind: 0.15, temp: 0.1, crowd: 0.2 },

  /** Fresh snow over 72 hours: `floor` points at 0 cm, 100 points at `fullCm`. */
  snow: { floor: 20, fullCm: 20 },
  /** Sun between 09:00 and 16:00: 100 points at this many hours. */
  sun: { fullHours: 6, dayHours: 7 },
  /** Gusts at the top in km/h: 100 points below `calm`, 0 points above `strong`. */
  wind: { calm: 30, strong: 70 },
  /** Temperature at mid-mountain in °C: 100 points between idealMin and idealMax. */
  temp: { zeroCold: -18, idealMin: -12, idealMax: 0, zeroWarm: 5 },

  /** Hard rules applied after the formula (maximum stars). */
  caps: {
    gusts: { overKmh: 80, maxStars: 1.5 },
    rain: { fromMm: 0.5, maxStars: 2 },
    snowDepth: { underCm: 30, maxStars: 2.5 },
  },
  /** Resorts with this many stars or fewer go on the Avoid list. */
  avoidMaxStars: 2,

  crowd: {
    /** Sunday to Saturday. */
    weekday: [3, 1, 1, 1, 1, 2, 3],
    christmas: 2,
    swissHolidays: 1,
    foreignHolidays: 1,
    powderWeekend: { add: 1, minSunHours: 4, minFreshCm: 10 },
    badWeather: { subtract: 1, gustsKmh: 60, maxSunHours: 0.5 },
  },

  /** Skiing hours used for the daily score, and for the hourly bar. */
  day: { from: 9, to: 16 },
  hourly: { from: 8, to: 17 },
  /** Hours within this many points of the best hour join the best time window. */
  windowTolerance: 8,
} as const;
