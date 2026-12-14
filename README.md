# BestPiste

Where to ski in Valais and the Vaud Alps each day: a 1 to 5 star score per resort. The full plan is in [SPEC.md](SPEC.md).

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the site on this computer at http://localhost:4321 |
| `npm run update-data` | Fetches fresh weather, lift and avalanche data and recalculates the scores |
| `npm test` | Checks the scoring rules |
| `npm run check` | Looks for mistakes in the code and missing translations |
| `npm run build` | Builds the finished site into `dist/` |

Where to change things:

- Site name: `src/config/site.ts`
- Weights and limits: `src/config/scoring.ts`
- Resorts: `src/data/resorts.json` (set `active` to `true` or `false` to show or hide one)
- Day ticket prices and parking (once per season): `dayTicket` and `parking` in `src/data/resorts.json`
- Season passes (once per season): prices in `src/config/passes.ts`, which resorts they cover in `passes` in `src/data/resorts.json`
- School holidays (once per season): `src/data/holidays.json`
- Texts: `src/i18n/`
