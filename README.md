# India Census 2011 Demographics API

Free, keyless REST API and developer portal for India's **2011 Census Primary Census Abstract (PCA)** across **India, 35 States/UTs, and 640 Districts** (`Total`, `Rural`, and `Urban` strata).

> **Scope & License Notice:** v1 covers India (`1`), States/UTs (`35`), and Districts (`640`) using official **data.gov.in** datasets published under the **Government Open Data License - India (GODL)**. Sub-districts, towns, wards, and 600,000+ villages are out of scope in v1. Codes and boundaries reflect the **2011 Census** (before post-2011 reorganizations such as Telangana 2014 or Ladakh 2019). Derived ratios with zero denominators (such as `rural` ratios in 100%-urban districts) are returned as `null`, never `0`.

## Data Source & Attribution

- **Authority:** Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs, Government of India — published via [data.gov.in](https://www.data.gov.in/).
- **Catalogs:**
  - `90296`: `https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0`
  - `95694`: `https://www.data.gov.in/catalog/primary-census-abstract` (Himachal Pradesh)
  - `166243`: `https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur` (Manipur Senapati CD Block reconciliation)
- **License:** [Government Open Data License - India (GODL)](https://www.data.gov.in/government-open-data-license-india) ([Gazette Notification](https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf)).

## Endpoints (`/v1`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` (and `/`) | Service health, dataset counts, scope boundary, and GODL attribution |
| `GET` | `/v1/districts` | Search & filter all 640 districts (`?q=`, `?state=`, `?tru=total\|rural\|urban\|all`, `?urbanization=`, `?min_pop=`, `?max_pop=`, `?min_literacy=`, `?sort_by=`, `?order=`, `?limit=`, `?offset=`) |
| `GET` | `/v1/districts/:code` | Full district record by 3-digit Census code (`521`) or unique slug (`pune`) with `total`, `rural`, and `urban` strata |
| `GET` | `/v1/states` | All 35 States/UTs (`?q=`, `?tru=`, `?sort_by=`, `?order=`) |
| `GET` | `/v1/states/:code` | Single State/UT record by 2-digit Census code (`27`) or slug (`maharashtra`) |
| `GET` | `/v1/states/:code/districts` | Districts within a State/UT with filter, sort, and pagination params |
| `GET` | `/v1/indicators` | Metadata for all 85 raw PCA count columns and 6 derived demographic ratios |
| `GET` | `/v1/sources` | GODL catalog manifests and SHA-256 digests for all 37 source `.xls` files |
| `GET` | `/v1/meta` | National totals (`india.json`), scope boundary, Senapati reconciliation note, and GODL URLs |

## Development & Verification

```bash
npm install
npm test
npm run test:frontend
npm run build
npm --prefix frontend run test:build
npm --prefix frontend run verify:seo
```

## Licence

Code: MIT (see LICENSE). Data: Government Open Data License - India (GODL, data.gov.in/government-open-data-license-india): worldwide, royalty-free reuse and derivative services with dataset URI attribution

Attribution: Source: Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs, Government of India, published via Open Government Data Platform India (data.gov.in catalogs 90296, 95694, 166243) under the Government Open Data License - India (GODL).

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-census-2011-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-census-2011-api.vercel.app/about#more-apis).
<!-- identity:end -->
