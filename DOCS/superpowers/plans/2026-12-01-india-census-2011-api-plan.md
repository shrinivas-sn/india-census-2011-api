# India Census 2011 Demographics API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `india-census-2011-api` GODL-licensed ingestion pipeline, Express 5 `/v1` REST API backend, and React 18 + Vite 5 SSG Statistical Atlas developer portal per `DOCS/superpowers/specs/2026-12-01-india-census-2011-api-design.md`.

**Architecture:** Python (`xlrd` for BIFF8 `.xls`) ingestion pipeline (`ingest/`) downloads and SHA-256 verifies all 36 MDDS `.xls` files (Catalogs `90296` & `95694`) plus Manipur CD Block `PCA_CDB_1401_F_Census.xls` (Catalog `166243`), reconciles Senapati (`14`/`272`), computes 6 derived demographic ratios (`null` on zero denominator), and emits normalized JSON under `data/census/`. Node 22 + Express 5 loads `data/census/*.json` into in-memory `Map` indexes (`backend/src/census-service.js`) behind `/v1` routes (`backend/src/app.js`). A React 18 + Vite 5 portal (`frontend/`) prerenders all pages, `404.html`, `og-image.png`, `sitemap.xml`, and `robots.txt`.

**Tech Stack:** Python 3.13 + `xlrd` (`ingest/`), Node.js >=22 + Express 5 + `cors` + `express-rate-limit` (`backend/`, `api/`), React 18 + Vite 5 + `react-router-dom@^6.28.0` (`frontend/`).

**Spec:** `DOCS/superpowers/specs/2026-12-01-india-census-2011-api-design.md`

## Global Constraints

- Follow `api-projects/CONVENTIONS.md` (`/v1` prefix, `{ success, data, meta }` / `{ success, error }` envelopes, CORS `*`, 100 req/15 min/IP rate limit, 400 on invalid params, 404 with valid list on unknown enum-like params).
- Follow `DOCS/SEO-AND-INDEXING-GUIDE.md` (`react-router-dom@^6.28.0`, SSG prerender + `404.html`, `sitemap.xml`, `robots.txt`, `vercel.json` with `"framework": "vite"` and zero wildcard page catch-all).
- Source exclusively from GODL-India (`data.gov.in` catalogs `90296`, `95694`, `166243`), preserve `null` for zero-denominator derived ratios (never `0`), verify `SUM(states) === India` and `SUM(state districts) === state` across all 85 raw indicators, and state the 2011 boundary & district-level v1 scope limits in `/v1/meta`, `/docs`, and `README.md`.
- Light-mode only Demographic Cartography & Statistical Atlas palette (`#F4F6F8` survey-linen canvas, `#1B3B6F` Prussian Cartographic Cobalt primary, `#B44B1E` copper-terracotta secondary, `#0F6B66` survey verdigris, `Spectral` + `Manrope` + `JetBrains Mono`), zero eyebrow labels.

---

### Task 1: GODL `.xls` Ingestion Pipeline & Senapati Reconciliation (`@census-ingest`)
**Files:**
- Create: `ingest/requirements.txt`, `ingest/parse_census_xls.py`, `ingest/ingest.js`
- Create: `ingest/test/ingest.test.js`
- Output: `data/census/india.json`, `data/census/states.json`, `data/census/districts.json`, `data/census/indicators.json`, `data/census/sources.json`, `data/census/meta.json`

- [ ] Write unit and integrity tests in `ingest/test/ingest.test.js` covering:
  - Exact counts: `1` national (`india.json`), `35` States/UTs (`states.json`), `640` Districts (`districts.json`), `91` indicators (`85` raw + `6` derived), `37` source files (`sources.json`).
  - Accounting identity across all 85 raw indicators (`Total = Rural + Urban` for every entity; `SUM(35 states) === India`; `SUM(state districts) === state`).
  - Senapati (`272`), Manipur (`14`), and India (`00`) reconciliation (`India = 1,210,854,977`, `Manipur = 2,855,794`, `Senapati = 479,148`, `senapati_reconciled: true`).
  - Zero-denominator null safety on all 9 `100_percent_urban` districts and 3 `100_percent_rural` districts (`derived.* === null`, never `0`).
  - Global uniqueness of district `slug` and `district_code` (`"001"`..`"640"`), plus `source_url` and `source_sha256` on every state/district record.
- [ ] Implement `ingest/parse_census_xls.py` and `ingest/ingest.js` (supporting live download / `--raw-dir` / `--check-only`, SHA-256 verification, and contract-compliant JSON emission).
- [ ] Run `npm run ingest` and `node --test ingest/test/ingest.test.js` -> PASS.

### Task 2: Express 5 Service & `/v1` API Backend
**Files:**
- Create: `backend/src/census-service.js`
- Create: `backend/src/app.js`
- Create: `backend/src/index.js`
- Create: `backend/test/api.test.js`

- [ ] Write failing API integration tests in `backend/test/api.test.js` covering:
  - `GET /` and `GET /health` (`200`, CORS `*`, `Cache-Control: no-store` on `/health`, counts, scope summary, GODL attribution).
  - `GET /v1/districts` (`?q=`, `?state=`, `?tru=total|rural|urban|all`, `?urbanization=`, `?min_pop=`, `?max_pop=`, `?min_literacy=`, `?sort_by=`, `?order=`, `?limit=`, `?offset=`; `400 INVALID_PARAM` on bad query/array/range; `404` with valid values on unknown `state`, `tru`, `urbanization`, or `sort_by`).
  - `GET /v1/districts/:code` (`"521"`, `"001"`, `"1"`, `"pune"`, `"272"` Senapati reconciled, `"094"` New Delhi `rural.derived.sex_ratio === null`, `404 NOT_FOUND`).
  - `GET /v1/states`, `GET /v1/states/:code`, and `GET /v1/states/:code/districts` (`"27"`, `"maharashtra"`, `"14"` Manipur reconciled, `404 UNKNOWN_STATE` listing valid state codes `"01"`..`"35"`).
  - `GET /v1/indicators` (`?kind=raw|derived`, `?group=`, `?q=`), `GET /v1/sources` (`?state_code=`, `?catalog_id=`), `GET /v1/meta` (`india.json` national totals, scope boundary, GODL license URLs).
  - `GET /v1` and `GET /v1/does-not-exist` returning JSON `404`, never HTML.
- [ ] Implement `CensusService` (`backend/src/census-service.js`), `createApp` (`backend/src/app.js`), and `backend/src/index.js`.
- [ ] Run `npm test` -> PASS.
- [ ] Commit backend + tests.

### Task 3: Frontend Portal with Statistical Atlas Design & SSG/SEO
**Files:**
- Create: `frontend/package.json`, `frontend/index.html`, `frontend/vite.config.js`
- Create: `frontend/scripts/build-snapshot.mjs`, `frontend/scripts/og-image.mjs`, `frontend/scripts/prerender.mjs`, `frontend/scripts/site-url.mjs`, `frontend/scripts/verify-seo.mjs`
- Create: `frontend/scripts/snapshot.test.mjs`, `frontend/scripts/ssr.test.mjs`, `frontend/scripts/after-build/dist.test.mjs`, `frontend/src/content/guides.test.mjs`
- Create: `frontend/src/content/site.js`, `frontend/src/content/pageMeta.js`, `frontend/src/content/guidesData.js`
- Create: `frontend/src/lib/site.jsx`, `frontend/src/components/{Navbar,Footer,JsonViewer,CodeSnippet,StatusBadge,CustomSelect,ErrorBoundary}.jsx`
- Create: `frontend/src/pages/{HomePage,PlaygroundPage,DocsPage,GuidesPage,StatusPage,NotFoundPage}.jsx`
- Create: `frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/index.css`
- Update: `README.md` (with verified dataset counts and GODL attribution)

- [ ] Install frontend dependencies (`react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `vite@^5.4.11`, `@vitejs/plugin-react@^4.3.4`), write `snapshot.test.mjs`, `ssr.test.mjs`, `guides.test.mjs`, `dist.test.mjs`, and `verify-seo.mjs`.
- [ ] Implement Demographic Cartography & Statistical Atlas design system (`#F4F6F8`, `#1B3B6F`, `#B44B1E`, `#0F6B66`, `Spectral` + `Manrope` + `JetBrains Mono`), components, all 6 routes, `build-snapshot.mjs`, `og-image.png`, `prerender.mjs`, and `README.md`.
- [ ] Run `npm run verify` -> PASS (`0 errors, 0 warnings`).
- [ ] Commit frontend + README updates.

### Task 4: Quality Gates, Real-Data Gate & Runtime Verification (§4d & §4e)
- [ ] Run `manifest.js validate`, `portal-routing-config`, `real-data-gate.js`, `no-ai-slop` audit, `no-ai-slop-writing` audit, `security-review`, and `prod-bug-auditor`. Fix any findings and re-verify (max 2 attempts per gate, logged in `DOCS/DECISIONS.md`).
- [ ] Start live local Express server serving `frontend/dist` + `/v1/*`; run HTTP `curl` protocol probes (`200`, `CORS=*`, no auth, JSON 404 on `/v1/*`, HTML 404 on unknown portal paths), spot-check 3+ non-first districts directly against raw `.xls` cells, and run Playwright headless Chromium verification across desktop (`1280x800`) and mobile (`390x844`).
- [ ] Update `E:\OSC\api-projects\IDEA-LOG.md` Status -> `prod-audit-passed` (stop before live deploy/external PR per §5).
