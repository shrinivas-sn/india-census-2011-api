# Decisions Log

Decisions for `india-census-2011-api`. Written before the code that follows them.

## 2026-12-01 — Scaffold & Criterion 1 Re-Verification

- **Project location:** `E:\OSC\api-projects\projects\india-census-2011-api\` (slug `india-census-2011`), standalone git repo on `main`, matching sibling repos inside `E:\OSC\api-projects\`.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `DOCS/SEO-AND-INDEXING-GUIDE.md`.
- **Vercel routing & preset:** `vercel.json` pins `"framework": "vite"`, `"regions": ["bom1"]`, bundles `data/census/**` into `api/index.js`, and declares explicit page rewrites (`/docs`, `/playground`, `/status`, `/guides`, `/guides/:id`) with zero wildcard page catch-all (`portal-routing-config` compliant).
- **Criterion 1 Re-Verification (`data.gov.in` GODL vs `censusindia.gov.in` Website Policy):**
  - Live check of `https://censusindia.gov.in/census.website/en/node/286` shows `censusindia.gov.in` requires prior email permission (*"after taking proper permission by sending a mail to us"*), so `censusindia.gov.in` direct portal terms are NOT used as the redistribution license basis.
  - Instead, all v1 data is sourced exclusively through **data.gov.in** catalogs published under the **Government Open Data License - India (GODL)** (`https://www.data.gov.in/government-open-data-license-india`, Gazette PDF `https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf`):
    - Catalog `90296` (`https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0`): India (`PCA0000_2011_MDDS.xls`) + 34 States/UTs
    - Catalog `95694` (`https://www.data.gov.in/catalog/primary-census-abstract`): Himachal Pradesh (`PCA0200_2011_MDDS.xls`)
    - Catalog `166243` (`https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur`): Manipur CD Block PCA (`PCA_CDB_1401_F_Census.xls`)
  - GODL Clause 3 permits worldwide, royalty-free, non-exclusive derivative products and services; Clause 4 requires prominent attribution and dataset URLs/URIs.
- **Manifest (`api.json`):** `deploy.*` is `null`, `repo` is `null`, `routes` is `[]`, and `submission.targets` is `[]` pre-deploy.

## 2026-12-01 — Design & Data Contract Decisions (Stage 4a)

- **Manipur Senapati Reconciliation (GODL Catalog `166243`):**
  - Initial 2013 MDDS file `PCA1400_2011_MDDS.xls` excluded 3 subdivisions of Senapati (`14`/`272`), giving `193,744` instead of `479,148` (and India `1,210,569,573` instead of final `1,210,854,977`).
  - Rather than serving the incomplete 2013 Senapati figure, `ingest/` reconciles Senapati (`Total`, `Rural`, `Urban`) by summing all 6 Senapati CD Blocks from GODL Catalog `166243` (`PCA_CDB_1401_F_Census.xls`), applies the exact delta across all 85 raw indicators to Senapati (`272`), Manipur (`14`), and India (`00`), verifies `SUM(states) === India` and `SUM(state districts) === state` for all 85 columns, and sets `senapati_reconciled: true` + `data_note` on affected records and `meta.json`.
- **Zero-Denominator & Missing-Value Safety Invariant:**
  - Derived ratios (`sex_ratio`, `child_sex_ratio_0_6`, `effective_literacy_rate_pct`, `male_literacy_rate_pct`, `female_literacy_rate_pct`, `worker_participation_rate_pct`) are strictly `null` whenever their denominator is `0` (such as `rural` stratum of the 9 `100_percent_urban` districts and `urban` stratum of the 3 `100_percent_rural` districts) — never coerced to `0`.
  - Duplicate district names across states (`Aurangabad`, `Hamirpur`, `Bilaspur`, `Pratapgarh`, `Balrampur`, `Bijapur`, etc.) receive globally unique slugs (`<district>-<state-slug>`) while preserving `district_code` (`"001"`..`"640"`) as the canonical primary identifier.
- **Canonical Data Contract (`data/census/*.json`):**
  - Six normalized JSON files: `india.json` (1 national record), `states.json` (35 State/UT records), `districts.json` (640 District records), `indicators.json` (91 indicator metadata entries: 85 raw + 6 derived), `sources.json` (37 `.xls` file manifests with GODL catalog URLs & SHA-256 digests), and `meta.json` (national summary, scope limits, GODL attribution, counts).
- **Storage Choice (Committed Normalized JSON + In-Memory `Map` Indexes):**
  - Chosen over SQLite (`better-sqlite3`) and external Postgres: ~3.2 MB static 2011 dataset loads in `<20 ms`, requires zero external DB or native ABI compilation on Vercel Serverless (`bom1`), and guarantees deterministic immutable responses.
- **API Endpoints (`/v1`):**
  - `GET /`, `GET /health`
  - `GET /v1/districts` (`?q=`, `?state=`, `?tru=`, `?urbanization=`, `?min_pop=`, `?max_pop=`, `?min_literacy=`, `?sort_by=`, `?order=`, `?limit=`, `?offset=`)
  - `GET /v1/districts/:code`
  - `GET /v1/states` (`?q=`, `?tru=`, `?sort_by=`, `?order=`)
  - `GET /v1/states/:code`
  - `GET /v1/states/:code/districts`
  - `GET /v1/indicators` (`?kind=`, `?group=`, `?q=`)
  - `GET /v1/sources` (`?state_code=`, `?catalog_id=`)
  - `GET /v1/meta`
- **Visual Identity (Demographic Cartography & Statistical Atlas):**
  - Differentiated from all 11 existing portals: survey-linen canvas (`#F4F6F8`), crisp plate white (`#FFFFFF`), recessed legend band (`#E8EEF3`), survey charcoal ink (`#111827`), Prussian Cartographic Cobalt primary (`#1B3B6F`), Cartographic Copper-Terracotta secondary (`#B44B1E`), Survey Verdigris (`#0F6B66`), hairline grid borders (`#D1DBE5`).
  - Typography: `Spectral` (headings), `Manrope` (body), `JetBrains Mono` (`tabular-nums` numbers, Census codes, SHA-256 hashes, JSON). Light-mode only, zero eyebrow labels, zero centered hero stack, zero emoji icons, max 120ms CSS transitions disabled under `prefers-reduced-motion`.
- **Implementation Workflow Choice (Stage 4b/4c):** Executing via a parallel swarm build (`@census-ingest` for `ingest/` + `data/census/`, `@census-backend` for `backend/`, `@census-frontend` for `frontend/`) using TDD (`superpowers:test-driven-development`) with an independent `@census-verifier` running quality gates (`real-data-gate`, `no-ai-slop`, `no-ai-slop-writing`, `security-review`, `prod-bug-auditor`, `portal-routing-config`, `verify:seo`) and live protocol/Playwright browser verification before final `DOCS` sign-off.

## 2026-12-01 — Quality Gates & Verification Audit (Stage 4d & 4e)

- **`no-ai-slop` attempt 1: PASS** (fixed `57px` mobile horizontal overflow on `/` at `390x844` in `frontend/src/index.css` by adding `min-width: 0` on `.masthead-copy, .atlas-metrics, .atlas-left, .atlas-right, .guide-article, .detail-card`, `max-width: 100%` on `.table-scroll`, `.kv-list .mono-cell { white-space: normal; overflow-wrap: anywhere; }`, and stacking `.atlas-metrics` below `600px`).
- **`no-ai-slop-writing` attempt 1: PASS** (audited `README.md`, `DOCS/DATA-NOTES.md`, `frontend/src/content/guidesData.js`, `frontend/src/content/pageMeta.js`, and `frontend/src/pages/DocsPage.jsx`; zero banned phrases, active voice, concrete dataset counts and GODL attribution).
- **`security-review` attempt 1: PASS** (`app.disable('x-powered-by')`, `X-Content-Type-Options: nosniff`, `cors({ origin: '*' })`, `express-rate-limit` `100 req / 15 min / IP`, `Cache-Control: no-store` on `/health`/429/500, `/guides/:id` regex guard `^[a-z0-9-]+$`, `PlaygroundPage` `sanitizeRelativePath` blocks protocol-relative URLs, `ingest.js` uses `execFileSync` with no shell interpolation, zero secrets committed).
- **`prod-bug-auditor` attempt 1: PASS** (8-dimension scorecard: Security Pass, Error Handling & Resilience Pass, Observability Pass, Test Coverage & CI Pass, Scalability/Performance Pass, Deployment Hygiene Pass, Data Integrity Pass, Docs/Operability Pass; 0 CONFIRMED/PLAUSIBLE defects after CSS overflow fix).
- **Verification & Pipeline Probes:**
  - `npm run verify`: PASS (`18/18` JS tests across 5 ingest+backend suites, `4/4` frontend tests, `1/1` dist build test, `verify:seo` `8 pages from the sitemap, 0 errors, 0 warnings`).
  - `ingest\.venv\Scripts\python.exe -m unittest discover -s ingest/test -v`: `2/2` PASS.
  - `manifest.js validate`: `valid: E:\OSC\api-projects\projects\india-census-2011-api\api.json`.
  - Offline/local probes: `portal-routing-config` PASS, `docs-route-parity` PASS (`11` documented paths match `8` routes), `guide-claims` PASS, `guides-present` PASS (`3` guides), `unknown-path-json-404` PASS, `api-never-html` PASS (`9` API routes).
- **Live Local Runtime & Chromium Playwright (`§4e`):**
  - Protocol checks: `GET /` (`200` JSON or HTML by `Accept`, `CORS *`, `nosniff`), `GET /health` (`200`, `Cache-Control: no-store`), `GET /v1/districts?limit=9999` (`400 INVALID_PARAM`), `GET /v1/states/99` (`404 UNKNOWN_STATE`), `GET /v1/nonexistent` (`404` JSON `NOT_FOUND`), `GET /__missing_portal_page__` (`404` HTML), Senapati `272` (`479,148`, `senapati_reconciled: true`), New Delhi `094` (`rural.derived.sex_ratio: null`), plus `9/9` guide API paths (`200` JSON).
  - Headless Chromium Playwright (`1280x800` desktop & `390x844` mobile) across all 8 routes + 404: `0px` horizontal overflow everywhere, `0` console/page/HTTP errors, interactive flows verified on `/` (Senapati search + `100_percent_urban` Rural `N/A (0 Rural pop)` pill), `/playground` (`New Delhi 094` JSON), `/guides` navigation, and `/status` (`Operational`, `37` source rows).
- **Pending (Stage 5+):** Live deployment (Vercel), post-deploy `run-checks.js --stage production` + `prod-site-auditor`, `firecrawl-monitor`, and `public-apis` PR submission (stopped at `prod-audit-passed` per `api-idea-scout` §5).

## 2026-12-01 — Live Deployment & `public-apis` Submission (Stage 5)

- **GitHub & CI:** Created public repo `https://github.com/shrinivas-sn/india-census-2011-api`, pushed `main`, verified GitHub Actions `ci.yml` (`46629931405`) **PASS**.
- **Vercel Production (`bom1`):** Deployed via `vercel --prod --yes` (`dpl_2gyvB8ByFBjZ2Qz3yasvFduyn5H3`) to `https://india-census-2011-api.vercel.app`.
- **Live Verification:** `run-checks.js --stage production` **13/14 PASS** (only `gsc-file` deferred awaiting owner Search Console token post-PR merge), `verify-seo.mjs --live https://india-census-2011-api.vercel.app` (`8` pages, `0 errors, 0 warnings`), and live `prod-site-auditor` HTTP probes (`200`, `CORS *`, `nosniff`, `Cache-Control: no-store` on `/health`, `400`/`404` envelopes, real `404` on unknown portal paths) **PASS**.
- **`public-apis` Submission:** `run-checks.js --stage pre-pr --target public-apis/public-apis` **8/8 PASS**; opened PR [#9712](https://github.com/public-apis/public-apis/pull/9712) (`shrinivas-sn:add-india-census-2011-api` -> `public-apis:master`).

