# Ski conditions website – build spec

Dec 14, 2026 · @Evan

## How to use this spec

Give this doc to Claude Code and build the site one step at a time, using the prompts in the Build plan section.

1. Install Claude Code by following Anthropic's setup guide at [docs.claude.com](https://docs.claude.com).
2. Make an empty folder on your computer, for example `ski-site`.
3. Export this doc as Markdown and save it in that folder as `SPEC.md`.
4. Open a terminal in the folder, start Claude Code, and paste the first prompt from the Build plan.
5. Do one step per session. Open the site in your browser after each step to check it works.

Tips for a first project:

- Ask Claude Code to explain any command before it runs it.
- Save your work to GitHub after every step, so you can always go back.
- If something breaks, paste the error message into Claude Code and ask it to fix it.

## What we're building

A free website that tells skiers where to ski in Valais each day, with a 1 to 5 star score per resort that combines snow, weather and crowds.

- **Working name:** none yet. Use `[Site name]` as a placeholder everywhere so it is easy to replace.
- **Who it's for:** day and weekend skiers in Switzerland, plus holiday visitors to Valais, deciding where to go today, tomorrow or this weekend.
- **What makes it different:** one simple score per resort per day, an estimate of how busy each resort will be, an "avoid" list with reasons, and four languages.
- **Money:** none in version 1. Everything must stay free to run.
- **Not in version 1:** user accounts, payments, ads, a phone app, and regions outside Valais.
- **Version 1 is done when:** the site is live, updates itself every few hours, covers 15 to 20 resorts, and gives a useful answer for a real weekend.

## First resorts: Valais

Start with these 20 Valais resorts, a mix of big destinations and smaller local areas. Claude Code should check each one and store it in `src/data/resorts.json` with coordinates, base and top elevation, and the official website.

| Resort | Main villages | Type |
| --- | --- | --- |
| Zermatt | Zermatt | Big destination |
| Saas-Fee | Saas-Fee | Big destination |
| Saas-Grund | Saas-Grund | Local |
| Verbier (4 Vallées) | Verbier, Le Châble | Big destination |
| Nendaz / Veysonnaz / Thyon (4 Vallées) | Haute-Nendaz, Veysonnaz, Thyon | Big destination |
| Crans-Montana | Crans, Montana | Big destination |
| Aletsch Arena | Riederalp, Bettmeralp, Fiesch | Big destination |
| Grimentz-Zinal | Grimentz, Zinal | Mid-size |
| Saint-Luc / Chandolin | Saint-Luc, Chandolin | Mid-size |
| Anzère | Anzère | Local |
| Leukerbad | Leukerbad | Mid-size |
| Belalp | Blatten bei Naters | Local |
| Lauchernalp (Lötschental) | Wiler | Local |
| Grächen | Grächen | Mid-size |
| Champéry (Portes du Soleil) | Champéry | Big destination |
| Morgins (Portes du Soleil) | Morgins | Mid-size |
| Ovronnaz | Ovronnaz | Local |
| Bellwald | Bellwald | Local |
| Les Marécottes | Les Marécottes | Local |
| Torgon (Portes du Soleil) | Torgon | Local |

For each resort, also store the nearest train station. It is used later for the train-based crowd signal.

The "Type" column matters for the crowd estimate: big destinations fill up in foreign school holidays, local areas mostly on Swiss weekends.

Open question: add or remove resorts before step 2 of the Build plan.

## Data sources

Every source below is free for a non-commercial site, so version 1 costs nothing to run. Each one requires a visible credit on the site.

| Data | Source | Cost and licence | Notes |
| --- | --- | --- | --- |
| Weather forecast: snowfall, sun, wind, cloud, temperature, freezing level | [Open-Meteo, MeteoSwiss ICON-CH models](https://open-meteo.com/en/docs/meteoswiss-api) | Free for non-commercial use, under 10,000 calls a day, credit required ([terms](https://open-meteo.com/en/terms)) | No API key. ICON-CH1 is about 1 km and 33 hours ahead; ICON-CH2 is about 2 km and 120 hours ahead. Check the exact model names in the docs. |
| Official Swiss weather data (backup) | [MeteoSwiss open data](https://www.meteoswiss.admin.ch/services-and-publications/service/open-data.html) | Free, credit "Source: MeteoSwiss" | Point forecasts for about 6,000 places in Switzerland. Harder to use than Open-Meteo. |
| Avalanche danger | [SLF avalanche bulletin API](https://aws.slf.ch/api/bulletin/caaml) | Free, CC BY 4.0, visible link to SLF ([terms](https://www.slf.ch/en/services-and-products/slf-data-service/)) | Show the danger level for each resort's region and link to the full bulletin. |
| Lifts open and measured snow depth | [LiftRadar](https://freepublicapis.com/liftradar) | Free, no key | Updates twice a day. Check that it covers these Valais resorts and read its terms before relying on it. |
| Train occupancy forecast (crowd signal, step 7) | [opentransportdata.swiss](https://opendata.swiss/en/dataset/occupancy-forecast-json-dataset) | Free, needs a free API key | Predicted occupancy of trains and buses at future times. |
| School holidays | Cantonal and foreign school calendars | Free | Typed once per season into `src/data/holidays.json` from official calendars. |

If LiftRadar does not work for a resort, fall back to the resort's season dates and show "Lift status not available".

Webcams: store links to each resort's own public webcam pages in `resorts.json`. Link to them, or embed them only where the resort's terms allow it. Never copy or re-host webcam images.

## The star rating

Each resort gets a score from 0 to 100 for each of the next 5 days, shown as 1 to 5 stars in half-star steps. Weather values are taken at mid-mountain for snow and temperature and at the top for wind, between 09:00 and 16:00.

| Part | Weight | 100 points when | Low points when |
| --- | --- | --- | --- |
| Fresh snow | 30% | 20 cm or more in the last 72 hours | 0 cm (groomed pistes still score 20) |
| Sun and visibility | 25% | 6 hours of sun or more | Fully cloudy or snowing all day |
| Wind at the top | 15% | Gusts under 30 km/h | Gusts over 70 km/h |
| Temperature | 10% | Between -12 and 0 °C | Below -18 °C or above +5 °C (slush) |
| Crowds | 20% | Very quiet | Very busy |

```latex
\text{Score} = 0.30\,S_{snow} + 0.25\,S_{sun} + 0.15\,S_{wind} + 0.10\,S_{temp} + 0.20\,S_{crowd}
```

Stars = score divided by 20, rounded to the nearest half star, with a minimum of 1 star.

Hard rules apply after the formula:

- Resort closed: no stars, show "Closed".
- Gusts over 80 km/h at the top: maximum 1.5 stars, reason "Lifts may close".
- Rain at mid-mountain: maximum 2 stars.
- Snow depth under 30 cm: maximum 2.5 stars.

Every score shows its two strongest reasons in plain words, for example "18 cm fresh snow" or "Very busy: school holidays". Resorts at 2 stars or less go on the "Avoid" list with their main reason.

Each resort also gets an hourly score from 08:00 to 17:00 for today and tomorrow, using the same formula with that hour's weather. The site uses it to show the best time window, for example "Best 10:00–13:00, wind picks up after 14:00".

All weights and limits live in one file, `src/config/scoring.ts`, so they can be tuned after testing on real weekends.

## Crowd estimate

Crowds are estimated on a 1 to 5 scale from the calendar and the weather, and always labelled "Estimated" on the site.

1. Start from the day of the week: Monday to Thursday = 1, Friday = 2, Saturday and Sunday = 3.
2. Add 2 between Christmas and New Year.
3. Add 1 when large Swiss cantons are on their winter sports holidays that week.
4. Add 1 at big destinations only when major foreign school holidays fall that week (for example UK half-term, French winter holiday zones, German and Dutch carnival week).
5. Add 1 for a sunny weekend day right after fresh snow.
6. Subtract 1 for a day with strong wind or no sun.
7. Keep the result between 1 and 5.

| Level | Label |
| --- | --- |
| 1 | Very quiet |
| 2 | Quiet |
| 3 | Moderate |
| 4 | Busy |
| 5 | Very busy |

Step 7 of the Build plan adds the train signal: when trains towards Visp, Brig, Sierre, Martigny or Le Châble are forecast to be very full on a morning, add 1 for the resorts they serve.

After launch, a simple "How busy was it?" button on each resort page can collect real reports to check and tune the estimate.

## Pages and features for version 1

Version 1 has four pages, designed for phones first because most people will check it on the way to the mountain.

1. **Home: "Where to ski"**
   - Day switcher: Today, Tomorrow, and the next 3 days.
   - "Best today": the top 3 resorts as large cards.
   - Full ranked list of resorts, each card showing stars, two reasons, fresh snow (cm), sun hours, wind and crowd label.
   - "Avoid" section: resorts at 2 stars or less, with the main reason.
2. **Compare**
   - Pick 2 to 4 resorts and see them side by side for the next 5 days: stars, fresh snow, sun hours, wind and crowd label.
   - A table on a computer, swipeable cards on a phone.
   - The browser remembers the last resorts picked, so a user's favourites appear straight away next time.
3. **Resort page**
   - 5-day forecast with daily stars and the numbers behind them.
   - Hourly ratings for today and tomorrow, 08:00 to 17:00, as a coloured bar with the best time window highlighted.
   - Webcams: links to the resort's live webcams, or embedded views where the resort allows it.
   - Avalanche danger level for the region, with a link to the full SLF bulletin.
   - Link to the resort's official website.
4. **How it works**
   - The scoring explained in plain words.
   - Data credits for Open-Meteo, MeteoSwiss, SLF and any other source used.
   - Disclaimer: "Scores are estimates. Check the resort and the SLF avalanche bulletin before you go, especially off-piste."

On every page:

- A language switcher in the header.
- A "Last updated" time, so users know the data is fresh.
- Fast loading and a clean design, with clear colours for the star levels.

## Four languages

The whole site works in English, German, French and Italian, each at its own address: `/en/`, `/de/`, `/fr/`, `/it/`.

- On a first visit, pick the language from the browser settings. Fall back to English.
- All interface text lives in one file per language, for example `src/i18n/de.json`. No text is written directly into the pages.
- Reasons are built from templates with blanks, for example `"{cm} cm fresh snow"`, so they translate cleanly.
- Resort and village names stay as they are locally. The region name is translated: Valais, Wallis, Vallese.
- Dates and numbers follow each language's format. Units are always metric: cm, km/h, °C.
- Claude Code writes the first translations. A native speaker should check the German and Italian before launch.

## Tech stack and free hosting

The site is a static website rebuilt automatically every few hours, so there is no server or database to run and nothing to pay for.

| Part | Choice | Why |
| --- | --- | --- |
| Website | [Astro](https://docs.astro.build/en/guides/internationalization/) with TypeScript | Fast static pages, with language routing built in |
| Data job | A script, `scripts/update-data.ts` | Fetches all sources, calculates scores, writes `src/data/scores.json` |
| Schedule | GitHub Actions | Runs the data job and rebuilds the site every 3 hours, 06:00 to 21:00 |
| Hosting | GitHub Pages or Cloudflare Pages | Free for a site this size |
| Domain | Optional, later | A `.ch` address can be added once the site works |

How one update works:

1. GitHub Actions starts the data script on schedule.
2. The script fetches the forecast, avalanche and lift data for each resort.
3. It calculates the star rating and crowd estimate, and saves them to `scores.json`.
4. Astro builds the pages in four languages from that file.
5. The new version goes live on the hosting service.

With 20 resorts and 6 updates a day, the site makes a few hundred Open-Meteo calls a day, far under the 10,000 limit.

What you need: a free GitHub account and Node.js installed on your computer. Claude Code can walk you through both.

## Build plan: prompts for Claude Code

Build in 9 steps, one per session. Copy each prompt into Claude Code, then check the result in your browser before moving on.

**Step 1: Set up the project**

```text
Read SPEC.md. I'm a complete beginner and this is my first coding project. Set up a new Astro project with TypeScript in this folder. Explain each command before you run it, then show me how to open the site on my computer.
```

**Step 2: Add the resorts**

```text
Create src/data/resorts.json from the "First resorts" table in SPEC.md. For each resort, look up and verify the coordinates, base and top elevation, nearest train station, official website and public webcam pages. List any value you could not verify.
```

**Step 3: Fetch the weather**

```text
Write scripts/update-data.ts to fetch the Open-Meteo forecast with the MeteoSwiss models for each resort, at mid-mountain and top elevation. Check the current Open-Meteo docs for the exact model and variable names first. Save the raw results and show me one resort's data.
```

**Step 4: Calculate the scores**

```text
Implement the daily and hourly star rating and the crowd estimate from SPEC.md in src/lib/score.ts, with all weights in src/config/scoring.ts. Create src/data/holidays.json for this season from official school calendars. Add tests with a few example days and explain the results to me.
```

**Step 5: Build the pages**

```text
Build the Home, Compare, Resort and How it works pages from the "Pages and features" section of SPEC.md. Design for phones first. Use the data in src/data/scores.json.
```

**Step 6: Add the four languages**

```text
Add English, German, French and Italian using Astro's i18n routing, following the "Four languages" section of SPEC.md. Check the current Astro docs first. Translate all interface text and reason templates.
```

**Step 7: Add avalanche, lift and train data**

```text
Add the SLF avalanche danger level for each resort's region. Then test whether LiftRadar covers our Valais resorts and add lift status where it does. Finally, help me get a free opentransportdata.swiss API key and add the train occupancy crowd signal from SPEC.md.
```

**Step 8: Put it online and automate it**

```text
Put this project on GitHub and set up a GitHub Actions workflow that runs the data script every 3 hours from 06:00 to 21:00 Swiss time and deploys the site for free. Walk me through every click.
```

**Step 9: Check everything**

```text
Review the whole project for bugs. Check that all data credits are visible, that every page works in all four languages, and that it looks right on a phone-sized screen. Fix what you find and tell me what changed.
```

After step 9, use the site yourself for two weekends and compare its stars with what you actually find on the mountain. Then tune the weights in `src/config/scoring.ts`.

## Later ideas

These come after version 1 works and people use it.

- Filters on the home page, all in one place: day ticket price, season pass (Magic Pass, Snowpass Valais) and others. The data is already collected.
- A "How busy was it?" button to collect real crowd reports and calibrate the estimate.
- More regions: Bernese Oberland and Graubünden next, then Austria and France.
- Powder alerts by email or push notification for favourite resorts.
- Weekly "best places to ski this weekend" posts on Instagram and TikTok to grow the audience.
- Money, once there is steady traffic: affiliate links for lift passes, rentals and hotels, or partnerships with resorts and tourism offices. From that point the site is commercial, so Open-Meteo needs a paid plan and every other source's terms must be checked again.

## Sources

- [Open-Meteo: MeteoSwiss API docs](https://open-meteo.com/en/docs/meteoswiss-api)
- [Open-Meteo: terms of use](https://open-meteo.com/en/terms)
- [MeteoSwiss: open data](https://www.meteoswiss.admin.ch/services-and-publications/service/open-data.html)
- [SLF: data service and licence](https://www.slf.ch/en/services-and-products/slf-data-service/)
- [SLF: avalanche bulletin API](https://aws.slf.ch/api/bulletin/caaml)
- [LiftRadar listing](https://freepublicapis.com/liftradar)
- [opentransportdata.swiss: occupancy forecast dataset](https://opendata.swiss/en/dataset/occupancy-forecast-json-dataset)
- [Astro: internationalization routing](https://docs.astro.build/en/guides/internationalization/)
