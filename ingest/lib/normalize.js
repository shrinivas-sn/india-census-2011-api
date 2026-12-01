/**
 * Normalization, Senapati CD-Block reconciliation, accounting verification, and
 * canonical JSON dataset assembly for India Census 2011 PCA (GODL-India).
 */

export const LICENSE_NAME = 'Government Open Data License - India (GODL)';
export const LICENSE_SHORT = 'GODL-India';
export const LICENSE_URL = 'https://www.data.gov.in/government-open-data-license-india';
export const GAZETTE_PDF_URL = 'https://www.data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf';

export const AUTHORITY =
  'Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs, Government of India';

export const ATTRIBUTION =
  'Source: Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs, Government of India, published via Open Government Data Platform India (data.gov.in catalogs 90296, 95694, 166243) under the Government Open Data License - India (GODL).';

export const CATALOGS = {
  '90296': {
    id: '90296',
    url: 'https://www.data.gov.in/catalog/primary-census-abstract-2011-india-and-states-0',
    title: 'Primary Census Abstract 2011 - India and States',
  },
  '95694': {
    id: '95694',
    url: 'https://www.data.gov.in/catalog/primary-census-abstract',
    title: 'Primary Census Abstract (Himachal Pradesh 2011)',
  },
  '166243': {
    id: '166243',
    url: 'https://www.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-manipur',
    title: 'Village/Town-wise Primary Census Abstract, 2011 - MANIPUR',
  },
};

export const SCOPE =
  'Covers India national aggregate (1), all 35 States/UTs, and all 640 Districts from the 2011 Census Primary Census Abstract (PCA) across Total, Rural, and Urban strata (2,028 rows, 85 raw indicators + 6 derived ratios). Excludes sub-districts, towns, wards, 600,000+ villages, and post-2011 boundary changes.';

export const NOT_PROVIDED = [
  'Sub-district (Tehsil/Taluk/CD Block), town, ward, or 600,000+ village-level PCA records (v1 is scoped to National, State/UT, and District totals)',
  'Post-2011 administrative reorganizations (e.g. Telangana 2014, Ladakh 2019, or newly carved districts after 2011 Census)',
  'Non-PCA Census tables (B-series migration, C-series religion/mother tongue/age single-year, H-series houselisting amenities)',
];

const STATE_FILE_TITLES = {
  '00': 'India',
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Orissa',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman and Diu',
  '26': 'Dadra and Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Pondicherry',
  '35': 'Andaman and Nicobar Islands',
};

export const SOURCE_SPECS = [
  ...Object.entries(STATE_FILE_TITLES).map(([stateCode, label]) => {
    const catalogId = stateCode === '02' ? '95694' : '90296';
    const filename = `PCA${stateCode}00_2011_MDDS.xls`;
    return {
      id: `pca-${stateCode}-mdds`,
      filename,
      catalog_id: catalogId,
      catalog_url: CATALOGS[catalogId].url,
      title: `Primary Census Abstract 2011 - ${label}`,
      state_code: stateCode,
      download_url: `https://censusindia.gov.in/datagov/${filename}`,
    };
  }),
  {
    id: 'pca-14-senapati-cdb',
    filename: 'PCA_CDB_1401_F_Census.xls',
    catalog_id: '166243',
    catalog_url: CATALOGS['166243'].url,
    title: 'Village/Town-wise Primary Census Abstract, 2011 - Senapati District of MANIPUR',
    state_code: '14',
    download_url: 'https://censusindia.gov.in/datagov/CDB_PCA_Census/PCA_CDB_1401_F_Census.xls',
  },
];

export function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

export function slugifyName(name) {
  return cleanText(name)
    .replace(/\./g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const pmf = (vec, idx) => ({
  persons: vec[idx],
  males: vec[idx + 1],
  females: vec[idx + 2],
});

const sectorGroup = (vec, startIdx) => ({
  total: pmf(vec, startIdx),
  cultivators: pmf(vec, startIdx + 3),
  agricultural_labourers: pmf(vec, startIdx + 6),
  household_industry: pmf(vec, startIdx + 9),
  other: pmf(vec, startIdx + 12),
});

function safeRatio(numerator, denominator, multiplier) {
  if (!Number.isFinite(denominator) || denominator <= 0) return null;
  const val = (numerator / denominator) * multiplier;
  if (!Number.isFinite(val)) return null;
  return Math.round(val * 100) / 100;
}

/**
 * Compute the 6 derived demographic ratios from the 85-element raw PCA count vector.
 * Strictly returns null (never 0) whenever the denominator is 0.
 */
export function computeDerivedMetrics(vec) {
  const totP = vec[1];
  const totM = vec[2];
  const totF = vec[3];
  const p06 = vec[4];
  const m06 = vec[5];
  const f06 = vec[6];
  const pLit = vec[13];
  const mLit = vec[14];
  const fLit = vec[15];
  const totWorkP = vec[19];

  return {
    sex_ratio: safeRatio(totF, totM, 1000),
    child_sex_ratio_0_6: safeRatio(f06, m06, 1000),
    effective_literacy_rate_pct: safeRatio(pLit, totP - p06, 100),
    male_literacy_rate_pct: safeRatio(mLit, totM - m06, 100),
    female_literacy_rate_pct: safeRatio(fLit, totF - f06, 100),
    worker_participation_rate_pct: safeRatio(totWorkP, totP, 100),
  };
}

/**
 * Build a complete <MetricsBlock> from an 85-element raw PCA integer vector.
 */
export function buildMetricsBlock(vec) {
  if (!Array.isArray(vec) || vec.length !== 85) {
    throw new Error(`Expected 85 raw PCA metrics, got ${vec?.length}`);
  }
  return {
    households: vec[0],
    population: pmf(vec, 1),
    population_0_6: pmf(vec, 4),
    scheduled_castes: pmf(vec, 7),
    scheduled_tribes: pmf(vec, 10),
    literates: pmf(vec, 13),
    illiterates: pmf(vec, 16),
    workers: {
      total: pmf(vec, 19),
      main: sectorGroup(vec, 22),
      marginal: {
        ...sectorGroup(vec, 37),
        worked_3_to_6_months: sectorGroup(vec, 52),
        worked_0_to_3_months: sectorGroup(vec, 67),
      },
      non_workers: pmf(vec, 82),
    },
    derived: computeDerivedMetrics(vec),
  };
}

/**
 * Extract all 85 raw counts back out of a MetricsBlock in exact PCA column order.
 */
export function extractRaw85FromBlock(b) {
  const pushPmf = (arr, g) => arr.push(g.persons, g.males, g.females);
  const pushSec = (arr, s) => {
    pushPmf(arr, s.total);
    pushPmf(arr, s.cultivators);
    pushPmf(arr, s.agricultural_labourers);
    pushPmf(arr, s.household_industry);
    pushPmf(arr, s.other);
  };
  const out = [b.households];
  pushPmf(out, b.population);
  pushPmf(out, b.population_0_6);
  pushPmf(out, b.scheduled_castes);
  pushPmf(out, b.scheduled_tribes);
  pushPmf(out, b.literates);
  pushPmf(out, b.illiterates);
  pushPmf(out, b.workers.total);
  pushSec(out, b.workers.main);
  pushSec(out, b.workers.marginal);
  pushSec(out, b.workers.marginal.worked_3_to_6_months);
  pushSec(out, b.workers.marginal.worked_0_to_3_months);
  pushPmf(out, b.workers.non_workers);
  return out;
}

const RAW_GROUPS = [
  { prefix: 'population', group: 'population', label: 'Total Population', pcaBase: 'TOT', idx: 1 },
  { prefix: 'population_0_6', group: 'population', label: 'Population (Age 0-6)', pcaBase: '06', idx: 4, suffixed: true },
  { prefix: 'scheduled_castes', group: 'social_category', label: 'Scheduled Castes Population', pcaBase: 'SC', idx: 7, suffixed: true },
  { prefix: 'scheduled_tribes', group: 'social_category', label: 'Scheduled Tribes Population', pcaBase: 'ST', idx: 10, suffixed: true },
  { prefix: 'literates', group: 'literacy', label: 'Literates', pcaBase: 'LIT', idx: 13, suffixed: true },
  { prefix: 'illiterates', group: 'literacy', label: 'Illiterates', pcaBase: 'ILL', idx: 16, suffixed: true },
  { prefix: 'workers.total', group: 'workers', label: 'Total Workers', pcaBase: 'TOT_WORK', idx: 19 },
];

const WORKER_BUCKETS = [
  { pathPrefix: 'workers.main', group: 'workers_main', labelPrefix: 'Main Workers', pcaPrefix: 'MAIN', totalPca: 'MAINWORK', startIdx: 22 },
  { pathPrefix: 'workers.marginal', group: 'workers_marginal', labelPrefix: 'Marginal Workers', pcaPrefix: 'MARG', totalPca: 'MARGWORK', startIdx: 37 },
  { pathPrefix: 'workers.marginal.worked_3_to_6_months', group: 'workers_marginal_3_6', labelPrefix: 'Marginal Workers (3-6 months)', pcaPrefix: 'MARG', totalPca: 'MARGWORK_3_6', suffix: '_3_6', startIdx: 52 },
  { pathPrefix: 'workers.marginal.worked_0_to_3_months', group: 'workers_marginal_0_3', labelPrefix: 'Marginal Workers (0-3 months)', pcaPrefix: 'MARG', totalPca: 'MARGWORK_0_3', suffix: '_0_3', startIdx: 67 },
];

const WORKER_SECTORS = [
  { key: 'cultivators', label: 'Cultivators', pca: 'CL' },
  { key: 'agricultural_labourers', label: 'Agricultural Labourers', pca: 'AL' },
  { key: 'household_industry', label: 'Household Industry Workers', pca: 'HH' },
  { key: 'other', label: 'Other Workers', pca: 'OT' },
];

const SEX_SPECS = [
  { key: 'persons', label: 'Persons', pca: 'P' },
  { key: 'males', label: 'Males', pca: 'M' },
  { key: 'females', label: 'Females', pca: 'F' },
];

function buildRawIndicatorSpecs() {
  const rawNullRule = 'Verbatim Census 2011 integer count; never null in GODL MDDS/CDB source tables.';
  const specs = [
    {
      id: 'households',
      path: 'households',
      group: 'households',
      label: 'Number of Households',
      pca_column_names: ['No_HH', 'No of Households'],
      unit: 'households',
      kind: 'raw',
      formula: null,
      null_rule: rawNullRule,
    },
  ];

  const pushTriplet = (pathPrefix, group, labelPrefix, pcaFn) => {
    for (const sx of SEX_SPECS) {
      const p = `${pathPrefix}.${sx.key}`;
      specs.push({
        id: p.replace(/\./g, '_'),
        path: p,
        group,
        label: `${labelPrefix} (${sx.label})`,
        pca_column_names: pcaFn(sx.pca),
        unit: 'persons',
        kind: 'raw',
        formula: null,
        null_rule: rawNullRule,
      });
    }
  };

  for (const g of RAW_GROUPS) {
    pushTriplet(g.prefix, g.group, g.label, (p) => [
      g.suffixed ? `${p}_${g.pcaBase}` : `${g.pcaBase}_${p}`,
    ]);
  }

  for (const b of WORKER_BUCKETS) {
    pushTriplet(`${b.pathPrefix}.total`, b.group, `${b.labelPrefix} - Total`, (p) => [`${b.totalPca}_${p}`]);
    for (const sec of WORKER_SECTORS) {
      pushTriplet(
        `${b.pathPrefix}.${sec.key}`,
        b.group,
        `${b.labelPrefix} - ${sec.label}`,
        (p) => [`${b.pcaPrefix}_${sec.pca}${b.suffix || ''}_${p}`],
      );
    }
  }

  pushTriplet('workers.non_workers', 'workers', 'Non-Workers', (p) => [`NON_WORK_${p}`]);
  return specs;
}

export const RAW_INDICATOR_SPECS = buildRawIndicatorSpecs();

export const DERIVED_INDICATOR_SPECS = [
  {
    id: 'derived_sex_ratio',
    path: 'derived.sex_ratio',
    group: 'derived',
    label: 'Sex Ratio (Females per 1,000 Males)',
    pca_column_names: ['TOT_F', 'TOT_M'],
    unit: 'females_per_1000_males',
    kind: 'derived',
    formula: 'round((population.females / population.males) * 1000, 2)',
    null_rule: 'Strictly null when population.males === 0 (never 0).',
  },
  {
    id: 'derived_child_sex_ratio_0_6',
    path: 'derived.child_sex_ratio_0_6',
    group: 'derived',
    label: 'Child Sex Ratio 0-6 Years (Females per 1,000 Males)',
    pca_column_names: ['F_06', 'M_06'],
    unit: 'females_per_1000_males',
    kind: 'derived',
    formula: 'round((population_0_6.females / population_0_6.males) * 1000, 2)',
    null_rule: 'Strictly null when population_0_6.males === 0 (never 0).',
  },
  {
    id: 'derived_effective_literacy_rate_pct',
    path: 'derived.effective_literacy_rate_pct',
    group: 'derived',
    label: 'Effective Literacy Rate (Age 7+ Persons %)',
    pca_column_names: ['P_LIT', 'TOT_P', 'P_06'],
    unit: 'percent',
    kind: 'derived',
    formula: 'round((literates.persons / (population.persons - population_0_6.persons)) * 100, 2)',
    null_rule: 'Strictly null when (population.persons - population_0_6.persons) === 0 (never 0).',
  },
  {
    id: 'derived_male_literacy_rate_pct',
    path: 'derived.male_literacy_rate_pct',
    group: 'derived',
    label: 'Effective Male Literacy Rate (Age 7+ Males %)',
    pca_column_names: ['M_LIT', 'TOT_M', 'M_06'],
    unit: 'percent',
    kind: 'derived',
    formula: 'round((literates.males / (population.males - population_0_6.males)) * 100, 2)',
    null_rule: 'Strictly null when (population.males - population_0_6.males) === 0 (never 0).',
  },
  {
    id: 'derived_female_literacy_rate_pct',
    path: 'derived.female_literacy_rate_pct',
    group: 'derived',
    label: 'Effective Female Literacy Rate (Age 7+ Females %)',
    pca_column_names: ['F_LIT', 'TOT_F', 'F_06'],
    unit: 'percent',
    kind: 'derived',
    formula: 'round((literates.females / (population.females - population_0_6.females)) * 100, 2)',
    null_rule: 'Strictly null when (population.females - population_0_6.females) === 0 (never 0).',
  },
  {
    id: 'derived_worker_participation_rate_pct',
    path: 'derived.worker_participation_rate_pct',
    group: 'derived',
    label: 'Worker Participation Rate (Total Workers / Total Population %)',
    pca_column_names: ['TOT_WORK_P', 'TOT_P'],
    unit: 'percent',
    kind: 'derived',
    formula: 'round((workers.total.persons / population.persons) * 100, 2)',
    null_rule: 'Strictly null when population.persons === 0 (never 0).',
  },
];

export const ALL_INDICATOR_SPECS = [...RAW_INDICATOR_SPECS, ...DERIVED_INDICATOR_SPECS];

/**
 * Apply the Manipur Senapati (14/272) CD Block reconciliation delta across Senapati,
 * Manipur state, and India national rows in place.
 */
export function reconcileSenapati({ indiaRows, stateRows, cdbSums }) {
  const delta = {};
  const senapatiMddsPop = {};
  const senapatiReconciledPop = {};

  for (const tru of ['Total', 'Rural', 'Urban']) {
    const senRow = stateRows.find(
      (r) => r.level === 'DISTRICT' && r.state_code === '14' && r.district_code === '272' && r.tru === tru,
    );
    const manRow = stateRows.find(
      (r) => r.level === 'STATE' && r.state_code === '14' && r.tru === tru,
    );
    const indRow = indiaRows.find(
      (r) => r.level === 'India' && r.tru === tru,
    );
    if (!senRow || !manRow || !indRow) {
      throw new Error(`Missing Senapati/Manipur/India row for TRU=${tru}`);
    }

    const cdbVec = cdbSums[tru];
    const dVec = new Array(85);
    senapatiMddsPop[tru.toLowerCase()] = senRow.values[1];
    senapatiReconciledPop[tru.toLowerCase()] = cdbVec[1];

    for (let i = 0; i < 85; i++) {
      dVec[i] = cdbVec[i] - senRow.values[i];
      senRow.values[i] += dVec[i];
      manRow.values[i] += dVec[i];
      indRow.values[i] += dVec[i];
    }
    delta[tru] = dVec;
  }

  return { delta, senapatiMddsPop, senapatiReconciledPop };
}

function groupByTru(rows) {
  const out = {};
  for (const r of rows) {
    out[r.tru.toLowerCase()] = r;
  }
  if (!out.total || !out.rural || !out.urban) {
    throw new Error(`Incomplete TRU strata for ${rows[0]?.name || 'unknown'}`);
  }
  return out;
}

function assertAccountingIdentities(india, states, districts) {
  const checkTotalEqSum = (entity) => {
    const t = extractRaw85FromBlock(entity.strata.total);
    const r = extractRaw85FromBlock(entity.strata.rural);
    const u = extractRaw85FromBlock(entity.strata.urban);
    for (let i = 0; i < 85; i++) {
      if (t[i] !== r[i] + u[i]) {
        throw new Error(`Accounting check failed (Total != Rural+Urban) for ${entity.name} metric[${i}]`);
      }
    }
  };

  checkTotalEqSum(india);
  for (const st of states) checkTotalEqSum(st);
  for (const d of districts) checkTotalEqSum(d);

  for (const tru of ['total', 'rural', 'urban']) {
    const indVec = extractRaw85FromBlock(india.strata[tru]);
    const stSum = new Array(85).fill(0);
    for (const st of states) {
      const v = extractRaw85FromBlock(st.strata[tru]);
      for (let i = 0; i < 85; i++) stSum[i] += v[i];
    }
    for (let i = 0; i < 85; i++) {
      if (stSum[i] !== indVec[i]) {
        throw new Error(`Accounting check failed (SUM(states) != India) on ${tru} metric[${i}]: ${stSum[i]} vs ${indVec[i]}`);
      }
    }

    for (const st of states) {
      const stVec = extractRaw85FromBlock(st.strata[tru]);
      const dSum = new Array(85).fill(0);
      const stDists = districts.filter((d) => d.state_code === st.state_code);
      for (const d of stDists) {
        const v = extractRaw85FromBlock(d.strata[tru]);
        for (let i = 0; i < 85; i++) dSum[i] += v[i];
      }
      for (let i = 0; i < 85; i++) {
        if (dSum[i] !== stVec[i]) {
          throw new Error(
            `Accounting check failed (SUM(districts) != ${st.name}) on ${tru} metric[${i}]: ${dSum[i]} vs ${stVec[i]}`,
          );
        }
      }
    }
  }
}

export function buildDataset({ parsed, fileManifests, fetchedAt }) {
  const indiaRows = parsed.india_file.rows.filter((r) => r.level === 'India');
  const allStateFileRows = Object.values(parsed.state_files).flatMap((sf) => sf.rows);

  const reconciliation = reconcileSenapati({
    indiaRows,
    stateRows: allStateFileRows,
    cdbSums: parsed.senapati_cdb.cd_block_sums,
  });

  const senapatiNote =
    'Reconciled across all 85 PCA indicators from GODL Catalog 166243 (PCA_CDB_1401_F_Census.xls) to include the 3 Senapati subdivisions (Mao Maram, Paomata, Purul; +285,404 persons) omitted from the initial 2013 MDDS release.';

  const indManifest = fileManifests['PCA0000_2011_MDDS.xls'];
  const indTru = groupByTru(indiaRows);
  const india = {
    code: '00',
    name: 'India',
    level: 'INDIA',
    census_year: 2011,
    senapati_reconciled: true,
    data_note: senapatiNote,
    strata: {
      total: buildMetricsBlock(indTru.total.values),
      rural: buildMetricsBlock(indTru.rural.values),
      urban: buildMetricsBlock(indTru.urban.values),
    },
    source_url: indManifest.download_url,
    source_sha256: indManifest.sha256,
  };

  const states = [];
  const rawDistricts = [];

  for (let codeNum = 1; codeNum <= 35; codeNum++) {
    const stateCode = String(codeNum).padStart(2, '0');
    const sf = parsed.state_files[stateCode];
    const manifest = fileManifests[`PCA${stateCode}00_2011_MDDS.xls`];
    const stRows = sf.rows.filter((r) => r.level === 'STATE');
    const stTru = groupByTru(stRows);
    const stateName = cleanText(stTru.total.name);
    const stateSlug = slugifyName(stateName);

    const distMap = new Map();
    for (const r of sf.rows.filter((x) => x.level === 'DISTRICT')) {
      if (!distMap.has(r.district_code)) distMap.set(r.district_code, []);
      distMap.get(r.district_code).push(r);
    }

    const isManipur = stateCode === '14';
    states.push({
      state_code: stateCode,
      mdds_state_code: stTru.total.mdds_state_code,
      name: stateName,
      slug: stateSlug,
      level: 'STATE',
      district_count: distMap.size,
      census_year: 2011,
      senapati_reconciled: isManipur,
      data_note: isManipur ? senapatiNote : null,
      strata: {
        total: buildMetricsBlock(stTru.total.values),
        rural: buildMetricsBlock(stTru.rural.values),
        urban: buildMetricsBlock(stTru.urban.values),
      },
      source_url: manifest.download_url,
      source_sha256: manifest.sha256,
    });

    for (const [distCode, dRows] of distMap.entries()) {
      const dTru = groupByTru(dRows);
      const distName = cleanText(dTru.total.name);
      const ruralBlock = buildMetricsBlock(dTru.rural.values);
      const urbanBlock = buildMetricsBlock(dTru.urban.values);
      let urbanizationClass = 'mixed';
      if (ruralBlock.population.persons === 0) urbanizationClass = '100_percent_urban';
      else if (urbanBlock.population.persons === 0) urbanizationClass = '100_percent_rural';

      const isSenapati = stateCode === '14' && distCode === '272';
      rawDistricts.push({
        district_code: distCode,
        mdds_district_code: dTru.total.mdds_district_code,
        state_code: stateCode,
        state_name: stateName,
        state_slug: stateSlug,
        name: distName,
        base_slug: slugifyName(distName),
        level: 'DISTRICT',
        urbanization_class: urbanizationClass,
        census_year: 2011,
        senapati_reconciled: isSenapati,
        data_note: isSenapati ? senapatiNote : null,
        strata: {
          total: buildMetricsBlock(dTru.total.values),
          rural: ruralBlock,
          urban: urbanBlock,
        },
        source_url: manifest.download_url,
        source_sha256: manifest.sha256,
      });
    }
  }

  // Disambiguate duplicate district slugs globally
  const slugCounts = new Map();
  for (const d of rawDistricts) {
    slugCounts.set(d.base_slug, (slugCounts.get(d.base_slug) || 0) + 1);
  }
  const districts = rawDistricts
    .map(({ base_slug, ...rest }) => ({
      ...rest,
      slug: slugCounts.get(base_slug) > 1 ? `${base_slug}-${rest.state_slug}` : base_slug,
    }))
    .sort((a, b) => a.district_code.localeCompare(b.district_code));

  states.sort((a, b) => a.state_code.localeCompare(b.state_code));

  assertAccountingIdentities(india, states, districts);

  const sources = SOURCE_SPECS.map((spec) => {
    const m = fileManifests[spec.filename];
    const rowCount =
      spec.id === 'pca-14-senapati-cdb'
        ? parsed.senapati_cdb.row_count
        : spec.state_code === '00'
          ? parsed.india_file.row_count
          : parsed.state_files[spec.state_code].row_count;
    return {
      id: spec.id,
      catalog_id: spec.catalog_id,
      catalog_url: spec.catalog_url,
      title: spec.title,
      state_code: spec.state_code,
      download_url: spec.download_url,
      license_name: LICENSE_NAME,
      license_url: LICENSE_URL,
      gazette_pdf_url: GAZETTE_PDF_URL,
      sha256: m.sha256,
      bytes: m.bytes,
      row_count: rowCount,
      fetched_at: fetchedAt,
    };
  });

  const meta = {
    dataset: 'india-census-2011-pca',
    census_year: 2011,
    scope: SCOPE,
    not_provided: NOT_PROVIDED,
    authority: AUTHORITY,
    license: {
      name: LICENSE_NAME,
      short: LICENSE_SHORT,
      url: LICENSE_URL,
      gazette_pdf_url: GAZETTE_PDF_URL,
      catalogs: Object.values(CATALOGS),
    },
    attribution: ATTRIBUTION,
    senapati_reconciliation: {
      applied: true,
      state_code: '14',
      district_code: '272',
      district_name: 'Senapati',
      cdb_source_url: SOURCE_SPECS.find((s) => s.id === 'pca-14-senapati-cdb').download_url,
      cdb_source_sha256: fileManifests['PCA_CDB_1401_F_Census.xls'].sha256,
      mdds_population_persons: reconciliation.senapatiMddsPop,
      reconciled_population_persons: reconciliation.senapatiReconciledPop,
      delta_population_persons: {
        total: reconciliation.delta.Total[1],
        rural: reconciliation.delta.Rural[1],
        urban: reconciliation.delta.Urban[1],
      },
      cd_blocks: parsed.senapati_cdb.cd_blocks,
    },
    counts: {
      national: 1,
      states: states.length,
      districts: districts.length,
      indicators: ALL_INDICATOR_SPECS.length,
      raw_indicators: RAW_INDICATOR_SPECS.length,
      derived_indicators: DERIVED_INDICATOR_SPECS.length,
      sources: sources.length,
      urban_only_districts: districts.filter((d) => d.urbanization_class === '100_percent_urban').length,
      rural_only_districts: districts.filter((d) => d.urbanization_class === '100_percent_rural').length,
    },
    national_totals: {
      households: india.strata.total.households,
      population_persons: india.strata.total.population.persons,
      population_males: india.strata.total.population.males,
      population_females: india.strata.total.population.females,
      rural_population_persons: india.strata.rural.population.persons,
      urban_population_persons: india.strata.urban.population.persons,
      sex_ratio: india.strata.total.derived.sex_ratio,
      effective_literacy_rate_pct: india.strata.total.derived.effective_literacy_rate_pct,
    },
    fetched_at: fetchedAt,
  };

  return {
    india,
    states,
    districts,
    indicators: ALL_INDICATOR_SPECS,
    sources,
    meta,
  };
}
