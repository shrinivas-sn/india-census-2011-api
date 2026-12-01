# Data Notes: India Census 2011 Demographics API

Fetched at: `2026-12-01T09:08:24.676Z`
Census Year: `2011`
Authority: Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs, Government of India
License: [Government Open Data License - India (GODL)](https://www.data.gov.in/government-open-data-license-india) ([Gazette Notification PDF](https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf))

## 1. Authoritative GODL-India Catalogs

| Catalog ID | Title | URL |
|---|---|---|
| `90296` | Primary Census Abstract 2011 - India and States | https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0 |
| `95694` | Primary Census Abstract (Himachal Pradesh 2011) | https://www.data.gov.in/catalog/primary-census-abstract |
| `166243` | Village/Town-wise Primary Census Abstract, 2011 - MANIPUR | https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur |

## 2. Verified Dataset Counts

- **National aggregate (`data/census/india.json`):** `1` record (`1,210,854,977` persons: `833,748,852` rural, `377,106,125` urban; `249,501,663` households; sex ratio `942.74`; effective literacy `72.98%`)
- **States/UTs (`data/census/states.json`):** `35` records (`105` STATE strata rows across `Total`, `Rural`, `Urban`)
- **Districts (`data/census/districts.json`):** `640` records (`1,920` DISTRICT strata rows across `Total`, `Rural`, `Urban`; `1,920 + 105 + 3 = 2,028` total MDDS strata rows)
  - `9` `100_percent_urban` districts (zero rural population; rural derived ratios are `null`)
  - `3` `100_percent_rural` districts (zero urban population; urban derived ratios are `null`)
- **Indicators (`data/census/indicators.json`):** `91` (`85` raw PCA counts + `6` derived ratios)
- **Source files (`data/census/sources.json`):** `37` verified BIFF8 `.xls` workbooks

## 3. Manipur Senapati Reconciliation (Catalog `166243`)

The initial 2013 MDDS release (`PCA1400_2011_MDDS.xls`) omitted three subdivisions of Senapati district (`state_code: "14"`, `district_code: "272"`), reporting `193,744` instead of `479,148`. Under the same GODL-India license, Catalog `166243` publishes `PCA_CDB_1401_F_Census.xls` (SHA-256 `e70a69f3376f0f0777cea3d754fbbc47e0632dc34de1245bf94d7aa5a7cdd2c9`), whose 6 CD Blocks sum Senapati to `479,148` (`+285,404` rural persons, `0` urban delta):

- **CD Blocks summed:** Mao Maram (`0001`: `163,380`), Paomata (`0002`: `53,901`), Purul (`0003`: `68,123`), Kangpokpi (`0004`: `71,844`), Saitu Gamphazol (`0005`: `58,536`), Saikul (`0006`: `63,364`)
- **Reconciled Totals:** Senapati `479,148` (`471,672` rural, `7,476` urban), Manipur `2,855,794`, India `1,210,854,977`.
- **Cross-check identities:** `Total = Rural + Urban` for every entity, `SUM(35 states) === India`, and `SUM(state districts) === State` across all 85 raw indicators.

## 4. Source Workbooks & SHA-256 Digests (`37` files)

| ID | State | Catalog | Download URL | SHA-256 | Bytes | Raw Rows |
|---|---|---|---|---|---|---|
| `pca-00-mdds` | `00` | 90296 | `https://censusindia.gov.in/datagov/PCA0000_2011_MDDS.xls` | `27c582ceaab6b45b77ab0ec7f40a012bc550a03c5ce5899c52c3f066e0f08108` | 110592 | 108 |
| `pca-01-mdds` | `01` | 90296 | `https://censusindia.gov.in/datagov/PCA0100_2011_MDDS.xls` | `3c08c4fb0df014284c9858c9de924403cea328569b14ab97d4a9708cb95e41ce` | 82432 | 69 |
| `pca-02-mdds` | `02` | 95694 | `https://censusindia.gov.in/datagov/PCA0200_2011_MDDS.xls` | `0d930804f6e5e54b01642aadf7f771c434f229e0f080ed286456160c63fdcc9e` | 51712 | 39 |
| `pca-03-mdds` | `03` | 90296 | `https://censusindia.gov.in/datagov/PCA0300_2011_MDDS.xls` | `5fa1166548ec5f9d352b8d31b1c9b9b57535fbf6c16b6f7c465afaae93d72050` | 69632 | 63 |
| `pca-04-mdds` | `04` | 90296 | `https://censusindia.gov.in/datagov/PCA0400_2011_MDDS.xls` | `939bf567cbe3d3efeb5a29e016242a5c338236f4f24721a240b284f3ce53cc31` | 35840 | 6 |
| `pca-05-mdds` | `05` | 90296 | `https://censusindia.gov.in/datagov/PCA0500_2011_MDDS.xls` | `4b960b138de338367d768ba470b5ebcdc88e6c6653e6bda1ba5f1c3f42b40f59` | 53760 | 42 |
| `pca-06-mdds` | `06` | 90296 | `https://censusindia.gov.in/datagov/PCA0600_2011_MDDS.xls` | `db52df8d225ba193f24c6fd00140a7daedadcb9d37beb1fef28dec2f3c5db54e` | 80384 | 66 |
| `pca-07-mdds` | `07` | 90296 | `https://censusindia.gov.in/datagov/PCA0700_2011_MDDS.xls` | `44919bf971c5dd650c8a601d0b48e82f79307f70b1ecc1b45f2ec10fe97c26d0` | 45056 | 30 |
| `pca-08-mdds` | `08` | 90296 | `https://censusindia.gov.in/datagov/PCA0800_2011_MDDS.xls` | `01a2ef0349c3045ddef1a44d7f8acb42c77d26c3f143209dd5b852bdf169d535` | 98304 | 102 |
| `pca-09-mdds` | `09` | 90296 | `https://censusindia.gov.in/datagov/PCA0900_2011_MDDS.xls` | `2aa8f96e8b62a9006f15beee1f8c7990951c77d30b56a6d8b4725accd87c74b0` | 182272 | 216 |
| `pca-10-mdds` | `10` | 90296 | `https://censusindia.gov.in/datagov/PCA1000_2011_MDDS.xls` | `d332b6f6680a9bc7bff95716cd511c068e1e5a852f70b15493f9702d13b7d17b` | 109056 | 117 |
| `pca-11-mdds` | `11` | 90296 | `https://censusindia.gov.in/datagov/PCA1100_2011_MDDS.xls` | `79e0ba51136fab13709f9035f5ba39cc58bbaed1a1ed63c4cf5bfc3a421bc6d7` | 33792 | 15 |
| `pca-12-mdds` | `12` | 90296 | `https://censusindia.gov.in/datagov/PCA1200_2011_MDDS.xls` | `b114b88167fca769eedd3e74fcf05f6a9584c542967265e6a731923a57a6f9b4` | 60416 | 51 |
| `pca-13-mdds` | `13` | 90296 | `https://censusindia.gov.in/datagov/PCA1300_2011_MDDS.xls` | `7c86832278676c8598a1a842bad27428b611065b5229cd909fd4e5d6c1403a15` | 49152 | 36 |
| `pca-14-mdds` | `14` | 90296 | `https://censusindia.gov.in/datagov/PCA1400_2011_MDDS.xls` | `98fa7014c9441bd9eed3ee465b5be26551c3e740570b7b8b26b619fe11f0ac0d` | 45056 | 30 |
| `pca-14-senapati-cdb` | `14` | 166243 | `https://censusindia.gov.in/datagov/CDB_PCA_Census/PCA_CDB_1401_F_Census.xls` | `e70a69f3376f0f0777cea3d754fbbc47e0632dc34de1245bf94d7aa5a7cdd2c9` | 538624 | 705 |
| `pca-15-mdds` | `15` | 90296 | `https://censusindia.gov.in/datagov/PCA1500_2011_MDDS.xls` | `2f20d5bd5a416da475221da1b521e100151473b652be5ee166487209d81f3c3b` | 43008 | 27 |
| `pca-16-mdds` | `16` | 90296 | `https://censusindia.gov.in/datagov/PCA1600_2011_MDDS.xls` | `7e306b5f1f5231a4a9b1a353592150fb4fa40dd0c311238de44fb0ee4199fe33` | 33792 | 15 |
| `pca-17-mdds` | `17` | 90296 | `https://censusindia.gov.in/datagov/PCA1700_2011_MDDS.xls` | `2851562e96bf51354c94107abaa182035325a1572abc15c9bb46afaba2744188` | 40448 | 24 |
| `pca-18-mdds` | `18` | 90296 | `https://censusindia.gov.in/datagov/PCA1800_2011_MDDS.xls` | `7e981175e9adcd1af3b668ebf2d2257e19e3cf70f173550605fd91e88a2ce46a` | 84992 | 84 |
| `pca-19-mdds` | `19` | 90296 | `https://censusindia.gov.in/datagov/PCA1900_2011_MDDS.xls` | `654be8821824016bedb5c1e9ef429fa4cf046900321828a143732620b65b60e7` | 67584 | 60 |
| `pca-20-mdds` | `20` | 90296 | `https://censusindia.gov.in/datagov/PCA2000_2011_MDDS.xls` | `a8a9a120e7318e142da2f1b6ed013c87d22452acfe5fb9bd5658dc025ebc3662` | 78336 | 75 |
| `pca-21-mdds` | `21` | 90296 | `https://censusindia.gov.in/datagov/PCA2100_2011_MDDS.xls` | `ae598035f5f057ac635574368c535ba6e59069b4daaffb9ac660c90ac8ea0c56` | 91648 | 93 |
| `pca-22-mdds` | `22` | 90296 | `https://censusindia.gov.in/datagov/PCA2200_2011_MDDS.xls` | `6b5f96b1252308a5f71aee6db6a6712009e8b2c71391e033c9d63dd74a3543f3` | 65024 | 57 |
| `pca-23-mdds` | `23` | 90296 | `https://censusindia.gov.in/datagov/PCA2300_2011_MDDS.xls` | `6e555dbe37d58f2265f79c7aea949d7160310f7091236e455d968d26c11d0438` | 136192 | 153 |
| `pca-24-mdds` | `24` | 90296 | `https://censusindia.gov.in/datagov/PCA2400_2011_MDDS.xls` | `d886c35003a94783e0247ed7a151743d0d7cf218816986f57664fa155bd430a9` | 82944 | 81 |
| `pca-25-mdds` | `25` | 90296 | `https://censusindia.gov.in/datagov/PCA2500_2011_MDDS.xls` | `9c064cf8566d622f12c81af81dd00642a268db02c456c7162aabba12661f2741` | 29696 | 9 |
| `pca-26-mdds` | `26` | 90296 | `https://censusindia.gov.in/datagov/PCA2600_2011_MDDS.xls` | `da3ea512aa8efcebb8e466a997e0e06c14839d7fd5d5417f90af0871cfdfe684` | 27648 | 6 |
| `pca-27-mdds` | `27` | 90296 | `https://censusindia.gov.in/datagov/PCA2700_2011_MDDS.xls` | `1b8539605c309750c37688fc77911a2705427269936b71c1874699a06d365088` | 102400 | 108 |
| `pca-28-mdds` | `28` | 90296 | `https://censusindia.gov.in/datagov/PCA2800_2011_MDDS.xls` | `de5d9b760b31158189604576c18b978a00062f61770cea29d854ac92d939034e` | 76288 | 72 |
| `pca-29-mdds` | `29` | 90296 | `https://censusindia.gov.in/datagov/PCA2900_2011_MDDS.xls` | `007854b7137b4d261e544f8b136769d955de894decaf04f6178dde1f804e86ac` | 91648 | 93 |
| `pca-30-mdds` | `30` | 90296 | `https://censusindia.gov.in/datagov/PCA3000_2011_MDDS.xls` | `2e1bc41b64be5d6d5acd30e1c3a2cb44d58616bb9a1e1343b1906cb34f236502` | 29696 | 9 |
| `pca-31-mdds` | `31` | 90296 | `https://censusindia.gov.in/datagov/PCA3100_2011_MDDS.xls` | `953d39b805f6c5cc673758c95bc0d4afd2e56547b25e94752cdf078306130a93` | 27648 | 6 |
| `pca-32-mdds` | `32` | 90296 | `https://censusindia.gov.in/datagov/PCA3200_2011_MDDS.xls` | `6e691c6140fa6219aaaed41a486df93ddefd697503943ef0e9f0ed97113e0d4c` | 55808 | 45 |
| `pca-33-mdds` | `33` | 90296 | `https://censusindia.gov.in/datagov/PCA3300_2011_MDDS.xls` | `233805129c38e9bc97977b2f0a7e91b8d8e0ebe3c6aa3659ccf59c72a93ad488` | 104448 | 99 |
| `pca-34-mdds` | `34` | 90296 | `https://censusindia.gov.in/datagov/PCA3400_2011_MDDS.xls` | `87730ea45b4e340d0b1ef5a15d227a143654d5fe329875503cf857c6b393ee78` | 33792 | 15 |
| `pca-35-mdds` | `35` | 90296 | `https://censusindia.gov.in/datagov/PCA3500_2011_MDDS.xls` | `fd090f07a63d7aa3cea2ba345b069eb84f81ad643074600f847bb715e84cf4d5` | 31744 | 12 |
