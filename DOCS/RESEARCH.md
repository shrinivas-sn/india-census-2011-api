# Candidate: India Census 2011 Demographics API

Date: 2026-10-15
Researched by: api-idea-scout (discovery mode)

## Idea

A keyless REST API serving India's 2011 Census demographic data at the district,
sub-district, town, and village level — population, literacy, sex ratio, SC/ST population,
worker categories, and household counts for all 640 districts and 600,000+ villages.

## Data source

- Census of India (`censusindia.gov.in`): Primary Census Abstract (PCA) with 85+
  demographic indicators down to village and ward level. Available as bulk Excel/CSV
  downloads.
- data.gov.in: Hosts census-derived datasets under GODL (requires API key for programmatic
  access).
- SHRUG (`devdatalab.org`): Academic platform with geocoded census data.
- DataMeet community: Static CSV archives of census tables on GitHub.

## License findings

**censusindia.gov.in standard NIC copyright policy:**
> "Material featured on this site may be reproduced free of charge in any format or media
> without requiring specific permission."

**data.gov.in GODL-India:** Permits redistribution.

Criterion 1: **pass** — government copyright policy and GODL both permit redistribution.

## Duplication check

- **No free keyless REST API** exists for Indian census demographics. This is confirmed.
- data.gov.in requires an API key for programmatic access.
- `censusindia.gov.in` only provides bulk Excel/CSV downloads and PDF tables, no REST API.
- IndiaDataProject.org has some aggregate endpoints but incomplete village-level coverage.
- GitHub repos only have static CSV/JSON dumps, not hosted APIs.

Criterion 2: **pass** — no developer-facing keyless REST API serves this data.

## Update cadence

The 2011 Census is a static historical dataset. No updates until Census 2031 (Census 2021
was indefinitely postponed due to COVID). Perfect for a one-time ingest with no refresh
needed.

Criterion 3: **pass** — static dataset, no refresh needed.

## Scope sketch

WARNING: This is potentially a scope concern.

Data volume: 640 districts, 5,500+ sub-districts, 8,000+ towns, 600,000+ villages.
At village level with 85 indicators, the dataset exceeds 100 MB.

A trimmed v1 scoped to district-level data (~640 records) with the core indicators
(population, literacy, sex ratio, SC/ST, workers) is feasible as a 5-endpoint API:

- `GET /v1/districts` — List all districts with core demographics
- `GET /v1/districts/{code}` — Detailed record for a district
- `GET /v1/states/{code}/districts` — Districts within a state
- `GET /v1/search?q=pune` — Search by name
- `GET /v1/indicators` — Metadata listing available indicators

But the real demand is village-level granularity, which pushes scope well beyond
calendar-api/mandi-api territory (600K+ records, complex hierarchical queries).

Criterion 4: **caution** — district-level v1 is buildable; village-level is not a v1.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Data source exists & legally redistributable | **pass** — NIC copyright + GODL |
| 2 | Not already well-served | **pass** — no free keyless API exists |
| 3 | Sane update cadence | **pass** — static 2011 dataset |
| 4 | Buildable v1 scope | **caution** — district-level fits; village-level does not |
| 5 | Awesome-list submission fit | **pass** — keyless, CORS, HTTPS, no auth |

## Verdict: go

Criteria 1, 2, 5 pass cleanly. The scope concern (criterion 4) is manageable if v1 is
scoped to district level (~640 records) rather than attempting village-level granularity.
Strong developer demand — census demographics are the most-requested Indian dataset
on Reddit/StackOverflow threads where developers complain about lack of API access.

## Criterion 1 Re-Verification (2026-12-01)

Live inspection during pipeline build preparation (`@census-ingest`, 2026-12-01) surfaced an important licensing distinction:

- **`censusindia.gov.in` Website Policy (`https://censusindia.gov.in/census.website/en/node/286`):** Currently states *"The material displayed on this portal may be reproduced free of charge after taking proper permission by sending a mail to us."* Therefore, `censusindia.gov.in` direct portal terms cannot serve as the standalone open redistribution basis.
- **`data.gov.in` GODL-India catalogs (verified live, HTTP 200):** The exact same official Census 2011 Primary Census Abstract (PCA) MDDS `.xls` files (India + all 35 States/UTs + 640 Districts) and Manipur CD Block PCA `.xls` file are published via `data.gov.in` under the **Government Open Data License - India (GODL)** (`https://www.data.gov.in/government-open-data-license-india`, Gazette PDF `https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf`):
  - Catalog `90296`: `https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0` (India + 34 States/UTs)
  - Catalog `95694`: `https://www.data.gov.in/catalog/primary-census-abstract` (Himachal Pradesh)
  - Catalog `166243`: `https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur` (Manipur CD Block PCA `PCA_CDB_1401_F_Census.xls` — reconciles the 3 missing Senapati subdivisions present in initial 2013 `PCA1400_2011_MDDS.xls`, restoring Senapati to `479,148`, Manipur to `2,855,794`, and India to `1,210,854,977`)
- **GODL Clause 3 & 4 compliance:** Grants a worldwide, royalty-free, non-exclusive license to use, adapt, publish, and create derivative works (including commercial and non-commercial products and services), subject to prominent attribution and dataset URLs/URIs.

Criterion 1 remains **pass** exclusively on the **data.gov.in GODL-India** catalog basis.
