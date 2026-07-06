# StreetPricer 🏡

**Guess the price. Price the block.**

StreetPricer is a gamified, crowd-sourced home price prediction app for "Zillow
scrollers." Players are shown a residential property via Google Street View plus
a few public-record facts, then guess its value from a smart, skill-adaptive
price range. Guesses are scored against real sale prices, players are ranked by
accuracy, and their predictions are aggregated into a **weighted crowd estimate**
for every property.

The long-term mission: build a grassroots, human-powered pricing-intelligence
layer from **public records + Google Street View only** — no MLS, no Zillow/Redfin
scraping, no owner personal data.

> Estimates produced here are **crowd predictions / pricing signals**, not
> appraisals, broker price opinions, or MLS valuations.

---

## Table of contents

- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Google Street View setup](#google-street-view-setup)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [How the algorithms work](#how-the-algorithms-work)
- [CSV property ingestion](#csv-property-ingestion)
- [Game modes](#game-modes)
- [API reference](#api-reference)
- [Testing](#testing)
- [Roadmap](#roadmap)

---

## Tech stack

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **Tailwind CSS** for styling
- **Prisma** ORM with **SQLite** for zero-config local dev (swap to Postgres/
  Supabase by changing one line — see below)
- **Vitest** for unit tests
- Server-side **route handlers** for data, scoring, and aggregation
- **Google Street View Static API** with a graceful placeholder fallback

Why SQLite? It runs with no external service so you can clone → seed → play in
under a minute. To move to Postgres/Supabase later, set `DATABASE_URL` to your
Postgres URL and change `provider = "sqlite"` to `provider = "postgresql"` in
`prisma/schema.prisma`. The schema is written to be portable.

## Quick start

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Create your env file
cp .env.example .env
# (the defaults work out of the box — SQLite + Street View placeholders)

# 3. Create the database and load seed data (properties + demo gameplay)
npm run db:reset

# 4. Start the app
npm run dev
# → http://localhost:3000
```

That's it. Without a Google API key the game renders deterministic Street View
placeholders so it's fully playable. Add a key later for real imagery.

### Useful scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (runs `prisma generate` first) |
| `npm run start` | Start the production server |
| `npm run test` | Run the unit tests once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:push` | Sync the Prisma schema to the database |
| `npm run db:seed` | Seed properties + demo players/predictions |
| `npm run db:reset` | Wipe + re-create + re-seed the database |

## Environment variables

See [`.env.example`](./.env.example). Summary:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | DB connection. Default: `file:./dev.db` (SQLite) |
| `GOOGLE_MAPS_API_KEY` | No | Server-side Street View Static API key |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | No | Browser key for embedded Street View |
| Supabase keys | No | Only if you migrate auth/DB to Supabase |

The app works with **no** Google key (placeholder imagery). All price/scoring
logic is independent of the imagery source.

## Google Street View setup

1. Create a project in the [Google Cloud Console](https://console.cloud.google.com/).
2. Enable **Street View Static API** (and **Maps JavaScript API** if you want the
   interactive embed).
3. Create an API key and restrict it to those APIs and your domain/referrers.
4. Put the key in `.env` as `GOOGLE_MAPS_API_KEY`.

Image URLs are built in [`src/lib/streetview.ts`](./src/lib/streetview.ts). When
no key is present it points at `/api/streetview-placeholder`, which renders a
deterministic SVG "house" so gameplay/UX is unaffected. The free Street View
**metadata** endpoint can be used to check imagery availability before scoring.

## Project structure

```
prisma/
  schema.prisma        # DB schema (SQLite)
  seed.ts              # Seeds properties + simulated gameplay
  seed-data.ts         # Development property records
src/
  app/
    page.tsx           # Home / mission / leaderboard preview
    play/              # The game (client)
    leaderboard/       # Global / accuracy / volume / market boards
    profile/           # User stats, history, badges, markets
    property/[id]/     # Property detail + crowd estimate + distribution
    admin/             # CSV ingestion UI
    api/               # Route handlers (see API reference)
  components/          # StreetViewImage, PriceSelector, Feedback
  lib/
    algorithms/        # Pure, tested logic (see below)
    services.ts        # Recompute stats/aggregates (DB + algorithms)
    streetview.ts      # Street View URLs + placeholder
    session.ts         # Cookie-based guest/anon users
    csv.ts             # CSV parser + property mapper
data/
  example-properties.csv
tests/                 # Vitest unit tests
```

## Data model

Prisma models (see [`prisma/schema.prisma`](./prisma/schema.prisma)):

- **User** — display name, guest flag, denormalized accuracy metrics
  (`averagePercentageError`, `medianPercentageError`, `weightedAccuracyScore`),
  gamification (`level`, `currentStreak`/`bestStreak`, `badges`, `totalScore`).
- **Property** — address, geo, county/city/state/zip, type, beds/baths/sqft/lot/
  year, `lastSalePrice`/`lastSaleDate`, `assessedValue`, `publicRecordSource`,
  optional Street View metadata.
- **Prediction** — the guess plus **the exact range shown** (`rangeMinShown`,
  `rangeMaxShown`, `rangeStep`) and the **baseline estimate used**, so every guess
  can be evaluated fairly. Stores errors, score, `beatCrowd`, optional confidence
  and time-to-guess, and the market it counted toward.
- **PropertyAggregate** — simple/median/weighted crowd estimates, best-predictor
  estimate, number of predictions, average predictor skill, confidence, and a
  JSON prediction distribution histogram.
- **UserMarketSkill** — per-market accuracy + rank (for "best local pricers").

## How the algorithms work

All core logic lives in [`src/lib/algorithms/`](./src/lib/algorithms) as **pure
functions** with unit tests. They use simple, readable formulas first; each file
has `IMPROVE LATER` notes for where to make them smarter.

### 1. Baseline estimate — `baseline.ts`

The app's cheap best-guess of value **from public records only**, used to center
the range (never leaks the actual price). Priority:

1. **Last sale price**, grown by an annual appreciation assumption (5%/yr default).
2. Else **assessed value**, grossed up by an assessment ratio (~0.85).
3. Else **price-per-sqft** heuristic × square footage.
4. Else a **broad market default**.

Each source carries a `confidence` (0–1) that widens the range when low.

### 2. Dynamic range — `range.ts`

The range shown adapts to the player so the game stays engaging but data stays
useful:

- **New users** → widest (±50%).
- More accurate users → narrower (`spread = 0.50 − skill/100 × 0.40`, i.e. ±10%
  at elite skill).
- Strong **local** accuracy tightens the range further in that market (blended
  60% local / 40% global once the user has local history).
- Low baseline confidence widens the range so the true price stays in-bounds.
- Options snap to human-friendly increments; the exact range is stored per guess.

### 3. Scoring — `scoring.ts`

Driven by **percentage error** with smooth exponential decay
(`100·e^(−8·pctError)`), plus bonuses:

- **Tight-range bonus** — reward accuracy on narrower (harder) ranges.
- **Difficulty bonus** — reward accuracy when the actual price is far from the
  baseline (a "surprising" property).
- **Beat-the-crowd bonus** — +10 if you're closer than the current crowd estimate.

Accuracy bands: `<2%` elite, `<5%` excellent, `<10%` good, `<20%` average, else low.

### 4. User skill weighting — `weighting.ts`

Each prediction's weight for crowd aggregation:

```
weight = minTrust(0.2)
       + globalAccuracy × historyTrust        (up to +1.5)
       + localAccuracy  × localTrust           (up to +1.5)
       + recency (exp decay, ~60-day half-life)(up to +0.3)
```

Trust ramps up with history so newcomers don't swing the crowd, and each user's
weight is **capped** (3.0) so no single elite user can dominate.

### 5. Crowd aggregation — `aggregate.ts`

Produces simple average, **median** (outlier-resistant), **weighted average**,
best-predictor estimate, a distribution histogram, and a 0–100 **confidence**
score (grows with sample size + predictor skill). Tiny samples are flagged
(`lowSampleFlag`). Only the **latest prediction per user** counts toward a
property's aggregate, so replays can't distort it.

### Stats & leveling — `stats.ts`

Recomputes user + market metrics from source rows (keeps medians correct),
converts blended error into a 0–100 accuracy score, and derives an XP-style level
from total score.

## CSV property ingestion

Upload assessor/recorder-style records at **/admin** (or `POST /api/admin/ingest`).

- **Validate/preview** first — see valid vs. invalid rows and per-row errors.
- **Import** commits valid rows and initializes their aggregates.
- Header row required; only **`address`** is mandatory. Recognized columns:

```
address, latitude, longitude, county, city, state, zip, property_type,
bedroom_count, bathroom_count, square_footage, lot_size, year_built,
last_sale_date, last_sale_price, assessed_value
```

A ready-to-try file is at [`data/example-properties.csv`](./data/example-properties.csv).
Prices may include `$` and commas. Only public-record fields are stored — never
owner names or contact info.

## Game modes

- **Quick Play** — random property with facts (default).
- **Recently Sold** — only homes with a known sale price (instant scoring).
- **Blind Mode** — Street View only, no facts.
- **Public Records** — Street View + all facts we have.
- **Local Expert** — focus a single market (via `?market=STATE/City`).

## API reference

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/next-property` | GET | Next playable property + adaptive range (creates a guest user) |
| `/api/predict` | POST | Submit a guess → score, update stats + aggregate, feedback |
| `/api/leaderboard` | GET | `?type=global\|accuracy\|volume\|market` |
| `/api/property/[id]` | GET | Property detail + aggregate + recent predictions |
| `/api/admin/ingest` | POST | Validate (`commit:false`) or import (`commit:true`) CSV |
| `/api/streetview-placeholder` | GET | SVG fallback image |

## Testing

```bash
npm test
```

Covers scoring, dynamic range generation, weighted aggregation, weighting caps,
user/market stat updates, baseline estimation, and CSV parsing/validation.

## Roadmap

- **Phase 2 (partly here):** CSV ingestion ✅, dynamic range ✅, weighted crowd
  estimate ✅, market rankings ✅, property detail ✅.
- **Phase 3:** address geocoding on ingest, richer badges, confidence model,
  more modes, a hedonic pricing model, mobile-first polish, and real user auth
  (upgrade guests to accounts).

Search the code for `IMPROVE LATER` / `TODO` for concrete next steps.
