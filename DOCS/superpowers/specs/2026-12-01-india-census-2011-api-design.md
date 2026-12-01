# Design Spec: India Census 2011 Demographics API

Date: 2026-12-01
Status: Approved (autonomous pipeline per `api-idea-scout` §4)
Research basis: `DOCS/RESEARCH.md`

## 1. Problem & Goal

Provide a free, keyless, CORS-enabled REST API and interactive Statistical Atlas developer portal for **India's 2011 Census Primary Census Abstract (PCA)** at the **National, State/UT (35), and District (640)** levels across `Total`, `Rural`, and `Urban` strata. Developers, civic-tech dashboards, journalism tools, and academic applications repeatedly seek programmatic access to 2011 district demographics (population, households, 0–6 child population, SC/ST counts, literacy, and 4-sector worker classifications), whereas `data.gov.in` publishes only 36+ un-joined BIFF8 `.xls` spreadsheets and `censusindia.gov.in` has no keyless REST API.

**Explicit v1 Scope Boundary:**
- v1 covers **India (1 aggregate) + 35 States/UTs + 640 Districts** (`2,028` strata rows across `Total`, `Rural`, `Urban`) with **85 raw PCA indicators + 6 derived demographic ratios**.
- v1 does **not** include sub-districts (tehsils/taluks/CD blocks), towns, wards, or 600,000+ villages.
- v1 reflects **2011 Census administrative boundaries and codes** (35 States/UTs, 640 Districts); post-2011 reorganizations (Telangana 2014, Ladakh 2019, newly formed districts) are out of scope.
- v1 covers only the Primary Census Abstract (PCA); B-series migration, C-series religion/mother tongue/age, and H-series houselisting tables are out of scope.

## 2. Authoritative Source, Licensing & Data Integrity (`ingest/`)

- **Criterion 1 Re-Verification (`data.gov.in` GODL-India):**
  - Direct `censusindia.gov.in` Website Policy (`https://censusindia.gov.in/census.website/en/node/286`) requires prior emailed permission, so it is **not** used as the license basis.
  - All data is ingested exclusively from official **data.gov.in** catalogs published under the **Government Open Data License - India (GODL)** (`https://www.data.gov.in/government-open-data-license-india`, Gazette PDF `https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf`):
    1. **Catalog `90296`** (`https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0`): India (`PCA0000_2011_MDDS.xls`) + 34 States/UTs (`PCA0100`..`PCA3500` excluding `02`).
    2. **Catalog `95694`** (`https://www.data.gov.in/catalog/primary-census-abstract`): Himachal Pradesh (`PCA0200_2011_MDDS.xls`).
    3. **Catalog `166243`** (`https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur`): Manipur CD Block PCA (`PCA_CDB_1401_F_Census.xls`).
- **Manipur Senapati Reconciliation:**
  - The initial 2013 MDDS file `PCA1400_2011_MDDS.xls` omitted 3 subdivisions of Senapati district (`state_code: "14"`, `district_code: "272"`), reporting `193,744` instead of `479,148` (and India `1,210,569,573` instead of the official final `1,210,854,977`).
  - Under the exact same GODL license, Catalog `166243` (`PCA_CDB_1401_F_Census.xls`) contains all 6 CD Blocks of Senapati summing cleanly across `Total`, `Rural`, and `Urban` strata to `479,148`.
  - Ingestion sums those 6 Senapati CD Blocks for `Total`, `Rural`, and `Urban`, applies the exact delta across all 85 raw columns to Senapati (`272`), Manipur (`14`), and India (`00`), verifies `SUM(state totals) === India total` and `SUM(district totals in state) === state total` across all 35 States/UTs and all 85 raw indicators, and tags `senapati_reconciled: true` + `data_note` on affected records and `meta.json`.
- **Zero-Denominator & Missing-Value Invariant:**
  - All 2,028 MDDS strata rows have `0` missing numeric cells across all 85 raw columns.
  - Derived ratios (`sex_ratio`, `child_sex_ratio_0_6`, `effective_literacy_rate_pct`, `male_literacy_rate_pct`, `female_literacy_rate_pct`, `worker_participation_rate_pct`) are rounded to 2 decimal places (`Math.round(x * 100) / 100`) and MUST be **`null` whenever their denominator is `0` — never `0`**.
  - Specifically, 9 districts are `100_percent_urban` (`rural.population.persons === 0`: New Delhi, Central, Kolkata, Mumbai Suburban, Mumbai, Hyderabad, Chennai, Yanam, Mahe) and 3 districts are `100_percent_rural` (`urban.population.persons === 0`: Lahul & Spiti, Kinnaur, Nicobars); their zero-population stratum ratios are `null`.

## 3. Canonical Data Contract (`data/census/*.json`)

Five normalized JSON artifacts under `data/census/`:

1. `data/census/india.json`: National aggregate (`code: "00"`, `name: "India"`, `level: "INDIA"`, `census_year: 2011`, `senapati_reconciled: true`, `data_note`, `strata: { total, rural, urban }`, `source_url`, `source_sha256`).
2. `data/census/states.json`: Array of 35 State/UT records sorted by `state_code` (`"01"`..`"35"`):
   - `state_code`, `mdds_state_code`, `name`, `slug`, `level: "STATE"`, `district_count`, `census_year: 2011`, `senapati_reconciled`, `data_note`, `strata: { total, rural, urban }`, `source_url`, `source_sha256`.
3. `data/census/districts.json`: Array of 640 District records sorted by `district_code` (`"001"`..`"640"`):
   - `district_code`, `mdds_district_code`, `state_code`, `state_name`, `state_slug`, `name`, `slug` (globally unique; duplicate district names across states are disambiguated with `-<state_slug>`), `level: "DISTRICT"`, `urbanization_class` (`"mixed" | "100_percent_urban" | "100_percent_rural"`), `census_year: 2011`, `senapati_reconciled`, `data_note`, `strata: { total, rural, urban }`, `source_url`, `source_sha256`.
4. `data/census/indicators.json`: Array of 91 indicator definitions (`85` raw + `6` derived) with `id`, `path`, `group`, `label`, `pca_column_names`, `unit`, `kind`, `formula`, `null_rule`.
5. `data/census/sources.json` & `data/census/meta.json`:
   - `sources.json`: Array of 37 source `.xls` file manifests (`id`, `catalog_id`, `catalog_url`, `title`, `state_code`, `download_url`, `license_name`, `license_url`, `gazette_pdf_url`, `sha256`, `bytes`, `row_count`, `fetched_at`).
   - `meta.json`: `dataset`, `census_year: 2011`, `scope`, `not_provided`, `authority`, `license`, `attribution`, `senapati_reconciliation`, `counts`, `national_totals`, `fetched_at`.

Every `<MetricsBlock>` inside `strata.{total,rural,urban}` contains:
- `households`, `population.{persons,males,females}`, `population_0_6.{persons,males,females}`, `scheduled_castes.{persons,males,females}`, `scheduled_tribes.{persons,males,females}`, `literates.{persons,males,females}`, `illiterates.{persons,males,females}`
- `workers.total.{persons,males,females}`, `workers.main.{total,cultivators,agricultural_labourers,household_industry,other}.{persons,males,females}`
- `workers.marginal.{total,cultivators,agricultural_labourers,household_industry,other,worked_3_to_6_months,worked_0_to_3_months}` (same 4 sectors × `{persons,males,females}` under `worked_3_to_6_months` and `worked_0_to_3_months`)
- `workers.non_workers.{persons,males,females}`
- `derived.{sex_ratio,child_sex_ratio_0_6,effective_literacy_rate_pct,male_literacy_rate_pct,female_literacy_rate_pct,worker_participation_rate_pct}`

- **Storage Choice:** Committed normalized JSON loaded into in-memory `Map` indexes (`~3.2 MB` total JSON, `<20 ms` cold load on Node 22 / Vercel `bom1`, zero external DB or native binary dependencies, immutable static historical 2011 dataset).

## 4. HTTP API Contract (`/v1`)

All responses follow `CONVENTIONS.md`:
- Success envelope: `{ "success": true, "data": ..., "meta": { ..., "attribution": "...", "license": "GODL-India", "census_year": 2011, "latest_fetched_at": "..." } }`
- Error envelope: `{ "success": false, "error": { "code": "...", "message": "..." } }`
- Rate limit: `express-rate-limit`, `100` req / `15` min / IP per server instance (`429 RATE_LIMITED`), `app.set('trust proxy', 1)`, `cors({ origin: '*' })`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` on `/health`, `429`, and `500`.
- Endpoints:
  - `GET /`, `GET /health`: Service info, dataset counts, scope boundary, national summary, endpoints list, GODL attribution, rate limit, `status: "operational"`.
  - `GET /v1/districts`: Search & filter all 640 districts (`?q=`, `?state=`, `?tru=total|rural|urban|all`, `?urbanization=mixed|100_percent_urban|100_percent_rural`, `?min_pop=`, `?max_pop=`, `?min_literacy=`, `?sort_by=code|name|population|literacy_rate|sex_ratio`, `?order=asc|desc`, `?limit=`, `?offset=`). Invalid numeric/array/range params return `400 INVALID_PARAM`; unknown `?state=`, `?tru=`, `?urbanization=`, or `?sort_by=` return `404` listing valid values.
  - `GET /v1/districts/:code`: Single district detail (accepts 3-digit Census code `"521"`, unpadded `"1"`, or unique slug `"pune"`), returning full `strata: { total, rural, urban }` (`404 NOT_FOUND` if unknown).
  - `GET /v1/states`: List all 35 States/UTs (`?q=`, `?tru=total|rural|urban|all`, `?sort_by=code|name|population|literacy_rate|sex_ratio|districts`, `?order=asc|desc`).
  - `GET /v1/states/:code`: Single State/UT detail with `strata: { total, rural, urban }` (`404 UNKNOWN_STATE` listing valid state codes if unknown).
  - `GET /v1/states/:code/districts`: Districts within a State/UT (same filter/sort/pagination params as `/v1/districts`, `404 UNKNOWN_STATE` listing valid state codes if unknown).
  - `GET /v1/indicators`: Metadata catalog of all 85 raw + 6 derived PCA indicators (`?kind=raw|derived`, `?group=`, `?q=`).
  - `GET /v1/sources`: GODL catalog & source `.xls` file manifests (`?state_code=`, `?catalog_id=`).
  - `GET /v1/meta`: National totals (`india.json`), scope limits, `not_provided`, Senapati reconciliation summary, GODL license URLs, counts, and `latest_fetched_at`.
  - Unknown `/v1` or `/v1/*` paths: always JSON `404 NOT_FOUND`, never HTML.

## 5. Portal, Visual Identity & SEO Architecture

- **Visual Identity (Demographic Cartography & Statistical Atlas):**
  - Differentiated from all 11 sibling portals (no warm parchment/vellum, no forest/harvest green, no burgundy, no dark mode).
  - Palette: Survey-linen canvas (`#F4F6F8`), crisp plate surface (`#FFFFFF`), recessed legend band (`#E8EEF3`), deep survey charcoal ink (`#111827`), graphite muted (`#4B5563`), Prussian Cartographic Cobalt primary (`#1B3B6F` / hover `#132B52` / soft `#EAF0F8`), Cartographic Copper-Terracotta secondary (`#B44B1E` / soft `#FDF1EC`) for Rural/Urban & reconciliation badges, Survey Verdigris (`#0F6B66` / soft `#E8F5F4`) for literacy/operational indicators, hairline grid border (`#D1DBE5`).
  - Typography: `Spectral` (headings), `Manrope` (body UI), `JetBrains Mono` (`tabular-nums` population/ratios, Census codes, SHA-256 digests, JSON). Light-mode only, zero eyebrow labels, zero centered hero stack, zero emoji icons, max 120ms CSS transitions disabled under `prefers-reduced-motion`.
- **Pages (`react-router-dom@^6.28.0`):**
  - `/` (`HomePage`): Left-aligned Statistical Atlas header + interactive **2011 District & State Demographics Explorer** (search by district/state, State/UT dropdown, `Total`/`Rural`/`Urban` stratum toggle, sort by population/literacy/sex ratio, tabular Indian-formatted figures, explicit `"N/A (100% Urban)"` / `"N/A (100% Rural)"` null badges — never `0`), National/State summary strip, and GODL-India attribution + 2011 boundary notice.
  - `/playground` (`PlaygroundPage`): Live `/v1` explorer using `CustomSelect`, `JsonViewer`, `CodeSnippet`.
  - `/docs` (`DocsPage`): Endpoint reference matching all backend routes, query parameters, error codes, derived metric formulas, rate limit, scope limits, and GODL attribution.
  - `/guides` & `/guides/:id` (`GuidesPage`): 3 fact-checked guides with verified counts from `data/census/*.json` (`How Census 2011 Effective Literacy & Sex Ratios Are Computed`, `Handling 100%-Urban and 100%-Rural Zero-Denominator Districts Safely`, `Reconciling the 2011 Manipur Senapati PCA Counts Under GODL-India`).
  - `/status` (`StatusPage`): Live `/health` + `/v1/meta` + `/v1/sources` probe via `StatusBadge`, showing all 3 GODL catalogs (`90296`, `95694`, `166243`), SHA-256 digests, and row counts.
  - `404.html` (`NotFoundPage`): Real 404 (`noindex`, no canonical).
- **SEO & Hosting (`vercel.json`):** `framework: "vite"`, `regions: ["bom1"]`, explicit page rewrites (zero wildcard page catch-all), `prerender.mjs` emitting `dist/**/index.html`, `dist/404.html`, `og-image.png`, `sitemap.xml`, `robots.txt`, and `verify-seo.mjs` passing with `0 errors, 0 warnings`.
