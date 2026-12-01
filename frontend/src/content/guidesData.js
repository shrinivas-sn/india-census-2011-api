import snapshot from '../generated/snapshot.json' with { type: 'json' };

const counts = snapshot.meta?.counts || { states: 35, districts: 640, indicators: 91, sources: 37 };
const totalPop = snapshot.india?.strata?.total?.population?.persons ?? 1210854977;
const totalLit = snapshot.india?.strata?.total?.derived?.effective_literacy_rate_pct ?? 72.98;
const totalSexRatio = snapshot.india?.strata?.total?.derived?.sex_ratio ?? 943;
const fmt = (n) => Number(n).toLocaleString('en-IN');

export const GUIDES = [
  {
    id: 'census-2011-effective-literacy-and-sex-ratios',
    title: 'How Census 2011 Effective Literacy and Sex Ratios Are Computed',
    seoTitle: 'Effective Literacy & Sex Ratios — Census 2011 API',
    summary: `Formulas and scope boundaries across ${counts.districts} districts, ${counts.states} States/UTs, and ${counts.indicators} Primary Census Abstract indicators.`,
    readTime: '5 min read',
    category: 'Demographic Formulas',
    date: '2026-12-01',
    keywords: ['India Census 2011', 'effective literacy rate', 'sex ratio formula', 'Primary Census Abstract'],
    sections: [
      {
        heading: 'Effective Literacy Excludes Children Aged 0–6',
        content: `The 2011 Primary Census Abstract (PCA) spreadsheets publish 85 raw integer counts per stratum (Total, Rural, Urban) and do not store precomputed percentages. In Census of India methodology, effective literacy rate divides literates by the population aged 7 and above: literates / (population - population_0_6) * 100, rounded to two decimal places. Nationally across ${fmt(totalPop)} people, this yields ${totalLit}% effective literacy rather than a crude percentage of total population. Overall sex ratio equals females / males * 1000 (${totalSexRatio} females per 1,000 males nationally), while child sex ratio uses the 0–6 cohort (population_0_6.females / population_0_6.males * 1000).`,
        code: 'curl "https://india-census-2011-api.vercel.app/v1/indicators?kind=derived"',
      },
      {
        heading: 'Explicit v1 Scope Boundaries (What This API Excludes)',
        content: `This v1 API is strictly scoped to India, ${counts.states} States/UTs, and ${counts.districts} Districts and does not include sub-district (Tehsil/Taluk/CD Block), town, ward, or 600,000+ village-level PCA records. Post-2011 administrative reorganizations (such as Telangana 2014, Ladakh 2019, or newly carved districts after the 2011 Census) are not included, so every code aligns directly with the 2011 PCA tables. Non-PCA Census tables — including B-series migration, C-series religion, mother tongue, or single-year age, and H-series houselisting amenities — are also excluded from v1.`,
        code: 'curl "https://india-census-2011-api.vercel.app/v1/meta"',
      },
      {
        heading: 'Querying Raw Counts Alongside Derived Ratios',
        content:
          'Every /v1/districts/:code and /v1/states/:code response nests all 85 raw counts and 6 derived ratios inside strata.total, strata.rural, and strata.urban. Downstream analytics can inspect Pune (district_code 521) or any state/district by code or slug while retaining source_url and source_sha256 for GODL-India attribution.',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/districts/521"',
      },
    ],
  },
  {
    id: 'zero-denominator-urban-and-rural-districts',
    title: 'Handling 100%-Urban and 100%-Rural Districts Safely',
    seoTitle: 'Zero-Denominator Null Safety — Census 2011 API',
    summary:
      'Why 9 fully urban districts and 3 fully rural districts emit null for zero-population stratum ratios instead of 0.',
    readTime: '4 min read',
    category: 'Data Integrity',
    date: '2026-12-01',
    keywords: ['zero denominator null', '100 percent urban districts India', '100 percent rural districts India'],
    sections: [
      {
        heading: 'Nine 100%-Urban and Three 100%-Rural Districts',
        content:
          'Across the 640 Census 2011 districts, 9 districts are classified as 100_percent_urban with zero rural population (New Delhi, Central, Kolkata, Mumbai Suburban, Mumbai, Hyderabad, Chennai, Yanam, and Mahe), and 3 districts are classified as 100_percent_rural with zero urban population (Lahul & Spiti, Kinnaur, and Nicobars). In those zero-population strata, raw counts are legitimately 0, so every derived ratio denominator (males, 0–6 males, population aged 7+, total population) is 0.',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/districts?urbanization=100_percent_urban"',
      },
      {
        heading: 'Null-Safe Contract: Never Coerce Missing Denominators to Zero',
        content:
          'Substituting 0 for an undefined division corrupts state/district charts, making a fully urban district like New Delhi (094) appear to have 0% rural literacy or 0 females per 1,000 males. Whenever a stratum denominator is 0, this API emits null across all six derived keys under strata.rural.derived or strata.urban.derived and tags urbanization_class accordingly.',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/districts/094"',
      },
      {
        heading: 'Safe Frontend Formatting Rules',
        content:
          'Client applications must check value !== null before formatting percentages or ratios. In the Statistical Atlas portal, zero-population strata display "N/A (0 Rural pop)" or "N/A (0 Urban pop)" rather than 0, and numeric filters such as ?min_literacy= exclude strata whose derived value is null.',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/districts?urbanization=100_percent_rural"',
      },
    ],
  },
  {
    id: 'manipur-senapati-reconciliation-under-godl',
    title: 'Reconciling the 2011 Manipur Senapati PCA Counts Under GODL',
    seoTitle: 'Senapati PCA Reconciliation — Census 2011 API',
    summary:
      'How GODL-India Catalog 166243 reconciles 3 missing Senapati subdivisions to restore India to 1,210,854,977.',
    readTime: '5 min read',
    category: 'Provenance & GODL',
    date: '2026-12-01',
    keywords: ['GODL-India', 'Senapati 2011 Census reconciliation', 'Manipur PCA 166243', 'data.gov.in'],
    sections: [
      {
        heading: 'The 2013 MDDS Omission in Senapati (14 / 272)',
        content:
          'The initial 2013 MDDS district release (PCA1400_2011_MDDS.xls under data.gov.in Catalog 90296) omitted three subdivisions of Senapati district in Manipur (district_code 272), reporting 193,744 residents instead of the final Census 2011 count of 479,148 — which left India at 1,210,569,573 instead of 1,210,854,977. Notice that direct censusindia.gov.in portal terms require prior emailed permission, so all redistribution here relies exclusively on data.gov.in catalogs published under the Government Open Data License - India (GODL).',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/districts/272"',
      },
      {
        heading: 'Summing Six CD Blocks from GODL Catalog 166243',
        content:
          'Under the exact same GODL-India license, data.gov.in Catalog 166243 publishes PCA_CDB_1401_F_Census.xls containing all six Community Development (CD) Blocks of Senapati. Summing those six CD Blocks across Total, Rural, and Urban strata yields 479,148 for Senapati (272), 2,855,794 for Manipur (14), and 1,210,854,977 for India (00).',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/states/14"',
      },
      {
        heading: 'Verifying Accounting Identities and SHA-256 Manifests',
        content:
          'Every ingestion run applies the exact 85-column Senapati delta consistently across Senapati, Manipur, and India, asserts Total = Rural + Urban for all 2,028 rows, and verifies SUM(35 States/UTs) === India across every raw indicator. Affected records carry senapati_reconciled: true and data_note, and /v1/sources exposes SHA-256 digests for all 37 source .xls files across Catalogs 90296, 95694, and 166243.',
        code: 'curl "https://india-census-2011-api.vercel.app/v1/sources?catalog_id=166243"',
      },
    ],
  },
];
