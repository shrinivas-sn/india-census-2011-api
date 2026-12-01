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
