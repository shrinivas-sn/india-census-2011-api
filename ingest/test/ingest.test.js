import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RAW_INDICATOR_SPECS,
  DERIVED_INDICATOR_SPECS,
  buildMetricsBlock,
  computeDerivedMetrics,
  reconcileSenapati,
  slugifyName,
} from '../lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = path.join(rootDir, 'data', 'census');

describe('Census 2011 normalization & zero-denominator null safety', () => {
  it('slugifies names cleanly with whitespace and punctuation collapsed', () => {
    assert.equal(slugifyName('JAMMU & KASHMIR'), 'jammu-and-kashmir');
    assert.equal(slugifyName('North  & Middle Andaman'), 'north-and-middle-andaman');
    assert.equal(slugifyName('Leh(Ladakh)'), 'leh-ladakh');
    assert.equal(slugifyName('Y.S.R.'), 'ysr');
    assert.equal(slugifyName('Sant Ravidas Nagar (Bhadohi)'), 'sant-ravidas-nagar-bhadohi');
  });

  it('defines all 85 raw indicators and 6 derived indicators (91 total)', () => {
    assert.equal(RAW_INDICATOR_SPECS.length, 85);
    assert.equal(DERIVED_INDICATOR_SPECS.length, 6);
  });

  it('computes derived metrics accurately and returns null (never 0) on zero denominators', () => {
    const zeroVec = new Array(85).fill(0);
    const zeroDerived = computeDerivedMetrics(zeroVec);
    assert.deepEqual(zeroDerived, {
      sex_ratio: null,
      child_sex_ratio_0_6: null,
      effective_literacy_rate_pct: null,
      male_literacy_rate_pct: null,
      female_literacy_rate_pct: null,
      worker_participation_rate_pct: null,
    });

    // Synthetic district with known exact counts
    const vec = new Array(85).fill(0);
    vec[1] = 1000; // TOT_P
    vec[2] = 520;  // TOT_M
    vec[3] = 480;  // TOT_F
    vec[4] = 100;  // P_06
    vec[5] = 50;   // M_06
    vec[6] = 50;   // F_06
    vec[13] = 720; // P_LIT
    vec[14] = 400; // M_LIT
    vec[15] = 320; // F_LIT
    vec[19] = 450; // TOT_WORK_P
    const derived = computeDerivedMetrics(vec);
    assert.equal(derived.sex_ratio, 923.08);
    assert.equal(derived.child_sex_ratio_0_6, 1000);
    assert.equal(derived.effective_literacy_rate_pct, 80);
    assert.equal(derived.male_literacy_rate_pct, 85.11);
    assert.equal(derived.female_literacy_rate_pct, 74.42);
    assert.equal(derived.worker_participation_rate_pct, 45);
  });

  it('builds complete MetricsBlock structure matching the contract', () => {
    const vec = Array.from({ length: 85 }, (_, i) => (i === 0 ? 10 : i + 1));
    const block = buildMetricsBlock(vec);
    assert.equal(block.households, 10);
    assert.deepEqual(block.population, { persons: 2, males: 3, females: 4 });
    assert.deepEqual(block.workers.non_workers, { persons: 83, males: 84, females: 85 });
    assert.ok('worked_3_to_6_months' in block.workers.marginal);
    assert.ok('worked_0_to_3_months' in block.workers.marginal);
    assert.ok('derived' in block);
  });

  it('reconciles Senapati delta cleanly across district, state, and national totals', () => {
    const mkRow = (level, stateCode, distCode, name, tru, pop) => {
      const values = new Array(85).fill(0);
      values[1] = pop;
      return { level, state_code: stateCode, district_code: distCode, name, tru, values };
    };
    const stateRows = [
      mkRow('STATE', '14', '000', 'MANIPUR', 'Total', 200),
      mkRow('STATE', '14', '000', 'MANIPUR', 'Rural', 150),
      mkRow('STATE', '14', '000', 'MANIPUR', 'Urban', 50),
      mkRow('DISTRICT', '14', '272', 'Senapati', 'Total', 100),
      mkRow('DISTRICT', '14', '272', 'Senapati', 'Rural', 90),
      mkRow('DISTRICT', '14', '272', 'Senapati', 'Urban', 10),
    ];
    const indiaRows = [
      mkRow('India', '00', '000', 'India', 'Total', 1000),
      mkRow('India', '00', '000', 'India', 'Rural', 700),
      mkRow('India', '00', '000', 'India', 'Urban', 300),
    ];
    const cdbSums = {
      Total: [0, 250, ...new Array(83).fill(0)],
      Rural: [0, 240, ...new Array(83).fill(0)],
      Urban: [0, 10, ...new Array(83).fill(0)],
    };
    const rec = reconcileSenapati({ indiaRows, stateRows, cdbSums });
    assert.equal(rec.delta.Total[1], 150);
    assert.equal(rec.delta.Rural[1], 150);
    assert.equal(rec.delta.Urban[1], 0);
    assert.equal(indiaRows[0].values[1], 1150);
    assert.equal(stateRows[0].values[1], 350);
    assert.equal(stateRows[3].values[1], 250);
  });
});

describe('Ingested Census 2011 dataset integrity (data/census)', () => {
  it('contains all 6 JSON artifacts with exact counts, reconciled totals, accounting identities, and null safety', () => {
    for (const file of ['india.json', 'states.json', 'districts.json', 'indicators.json', 'sources.json', 'meta.json']) {
      assert.ok(fs.existsSync(path.join(dataDir, file)), `${file} must exist`);
    }

    const india = JSON.parse(fs.readFileSync(path.join(dataDir, 'india.json'), 'utf8'));
    const states = JSON.parse(fs.readFileSync(path.join(dataDir, 'states.json'), 'utf8'));
    const districts = JSON.parse(fs.readFileSync(path.join(dataDir, 'districts.json'), 'utf8'));
    const indicators = JSON.parse(fs.readFileSync(path.join(dataDir, 'indicators.json'), 'utf8'));
    const sources = JSON.parse(fs.readFileSync(path.join(dataDir, 'sources.json'), 'utf8'));
    const meta = JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8'));

    assert.equal(india.code, '00');
    assert.equal(india.census_year, 2011);
    assert.equal(india.senapati_reconciled, true);
    assert.equal(india.strata.total.population.persons, 1210854977);
    assert.equal(india.strata.rural.population.persons, 833748852);
    assert.equal(india.strata.urban.population.persons, 377106125);

    assert.equal(states.length, 35);
    assert.equal(districts.length, 640);
    assert.equal(indicators.length, 91);
    assert.equal(indicators.filter((i) => i.kind === 'raw').length, 85);
    assert.equal(indicators.filter((i) => i.kind === 'derived').length, 6);
    assert.equal(sources.length, 37);

    // State codes "01".."35", district codes "001".."640", unique slugs
    assert.deepEqual(
      states.map((s) => s.state_code),
      Array.from({ length: 35 }, (_, i) => String(i + 1).padStart(2, '0')),
    );
    assert.deepEqual(
      districts.map((d) => d.district_code),
      Array.from({ length: 640 }, (_, i) => String(i + 1).padStart(3, '0')),
    );

    const stateSlugs = new Set(states.map((s) => s.slug));
    const districtSlugs = new Set(districts.map((d) => d.slug));
    assert.equal(stateSlugs.size, 35);
    assert.equal(districtSlugs.size, 640);

    // Helper to flatten all 85 raw numeric values from a MetricsBlock
    const extractRaw85 = (b) => [
      b.households,
      b.population.persons, b.population.males, b.population.females,
      b.population_0_6.persons, b.population_0_6.males, b.population_0_6.females,
      b.scheduled_castes.persons, b.scheduled_castes.males, b.scheduled_castes.females,
      b.scheduled_tribes.persons, b.scheduled_tribes.males, b.scheduled_tribes.females,
      b.literates.persons, b.literates.males, b.literates.females,
      b.illiterates.persons, b.illiterates.males, b.illiterates.females,
      b.workers.total.persons, b.workers.total.males, b.workers.total.females,
      b.workers.main.total.persons, b.workers.main.total.males, b.workers.main.total.females,
      b.workers.main.cultivators.persons, b.workers.main.cultivators.males, b.workers.main.cultivators.females,
      b.workers.main.agricultural_labourers.persons, b.workers.main.agricultural_labourers.males, b.workers.main.agricultural_labourers.females,
      b.workers.main.household_industry.persons, b.workers.main.household_industry.males, b.workers.main.household_industry.females,
      b.workers.main.other.persons, b.workers.main.other.males, b.workers.main.other.females,
      b.workers.marginal.total.persons, b.workers.marginal.total.males, b.workers.marginal.total.females,
      b.workers.marginal.cultivators.persons, b.workers.marginal.cultivators.males, b.workers.marginal.cultivators.females,
      b.workers.marginal.agricultural_labourers.persons, b.workers.marginal.agricultural_labourers.males, b.workers.marginal.agricultural_labourers.females,
      b.workers.marginal.household_industry.persons, b.workers.marginal.household_industry.males, b.workers.marginal.household_industry.females,
      b.workers.marginal.other.persons, b.workers.marginal.other.males, b.workers.marginal.other.females,
      b.workers.marginal.worked_3_to_6_months.total.persons, b.workers.marginal.worked_3_to_6_months.total.males, b.workers.marginal.worked_3_to_6_months.total.females,
      b.workers.marginal.worked_3_to_6_months.cultivators.persons, b.workers.marginal.worked_3_to_6_months.cultivators.males, b.workers.marginal.worked_3_to_6_months.cultivators.females,
      b.workers.marginal.worked_3_to_6_months.agricultural_labourers.persons, b.workers.marginal.worked_3_to_6_months.agricultural_labourers.males, b.workers.marginal.worked_3_to_6_months.agricultural_labourers.females,
      b.workers.marginal.worked_3_to_6_months.household_industry.persons, b.workers.marginal.worked_3_to_6_months.household_industry.males, b.workers.marginal.worked_3_to_6_months.household_industry.females,
      b.workers.marginal.worked_3_to_6_months.other.persons, b.workers.marginal.worked_3_to_6_months.other.males, b.workers.marginal.worked_3_to_6_months.other.females,
      b.workers.marginal.worked_0_to_3_months.total.persons, b.workers.marginal.worked_0_to_3_months.total.males, b.workers.marginal.worked_0_to_3_months.total.females,
      b.workers.marginal.worked_0_to_3_months.cultivators.persons, b.workers.marginal.worked_0_to_3_months.cultivators.males, b.workers.marginal.worked_0_to_3_months.cultivators.females,
      b.workers.marginal.worked_0_to_3_months.agricultural_labourers.persons, b.workers.marginal.worked_0_to_3_months.agricultural_labourers.males, b.workers.marginal.worked_0_to_3_months.agricultural_labourers.females,
      b.workers.marginal.worked_0_to_3_months.household_industry.persons, b.workers.marginal.worked_0_to_3_months.household_industry.males, b.workers.marginal.worked_0_to_3_months.household_industry.females,
      b.workers.marginal.worked_0_to_3_months.other.persons, b.workers.marginal.worked_0_to_3_months.other.males, b.workers.marginal.worked_0_to_3_months.other.females,
      b.workers.non_workers.persons, b.workers.non_workers.males, b.workers.non_workers.females,
    ];

    // 1. Total = Rural + Urban across India, all 35 states, all 640 districts for all 85 raw indicators
    for (const entity of [india, ...states, ...districts]) {
      const tot = extractRaw85(entity.strata.total);
      const rur = extractRaw85(entity.strata.rural);
      const urb = extractRaw85(entity.strata.urban);
      for (let i = 0; i < 85; i++) {
        assert.equal(tot[i], rur[i] + urb[i], `${entity.name} raw[${i}] Total != Rural + Urban`);
      }
      assert.equal(entity.census_year, 2011);
      assert.match(entity.source_sha256, /^[0-9a-f]{64}$/);
      assert.ok(entity.source_url.startsWith('https://censusindia.gov.in/datagov/'));
    }

    // 2. SUM(35 states) === India across Total/Rural/Urban and all 85 raw indicators
    for (const tru of ['total', 'rural', 'urban']) {
      const indVec = extractRaw85(india.strata[tru]);
      const sumStates = new Array(85).fill(0);
      for (const st of states) {
        const v = extractRaw85(st.strata[tru]);
        for (let i = 0; i < 85; i++) sumStates[i] += v[i];
      }
      assert.deepEqual(sumStates, indVec, `SUM(states) !== India for ${tru}`);
    }

    // 3. SUM(districts in state) === State across all 35 states, 3 strata, and 85 raw indicators
    for (const st of states) {
      const stDistricts = districts.filter((d) => d.state_code === st.state_code);
      assert.equal(stDistricts.length, st.district_count);
      for (const tru of ['total', 'rural', 'urban']) {
        const stVec = extractRaw85(st.strata[tru]);
        const sumDists = new Array(85).fill(0);
        for (const d of stDistricts) {
          const v = extractRaw85(d.strata[tru]);
          for (let i = 0; i < 85; i++) sumDists[i] += v[i];
        }
        assert.deepEqual(sumDists, stVec, `SUM(districts) !== ${st.name} (${st.state_code}) for ${tru}`);
      }
    }

    // 4. Senapati reconciliation spot checks
    const manipur = states.find((s) => s.state_code === '14');
    const senapati = districts.find((d) => d.district_code === '272');
    assert.equal(manipur.senapati_reconciled, true);
    assert.equal(manipur.strata.total.population.persons, 2855794);
    assert.equal(senapati.senapati_reconciled, true);
    assert.equal(senapati.strata.total.population.persons, 479148);
    assert.equal(senapati.strata.rural.population.persons, 471672);
    assert.equal(senapati.strata.urban.population.persons, 7476);

    // 5. Zero-denominator null safety: 9 100%-urban districts & 3 100%-rural districts
    const urbanOnly = districts.filter((d) => d.urbanization_class === '100_percent_urban');
    const ruralOnly = districts.filter((d) => d.urbanization_class === '100_percent_rural');
    assert.equal(urbanOnly.length, 9);
    assert.equal(ruralOnly.length, 3);
    for (const d of urbanOnly) {
      assert.equal(d.strata.rural.population.persons, 0);
      for (const val of Object.values(d.strata.rural.derived)) {
        assert.equal(val, null, `${d.name} rural derived must be null`);
      }
    }
    for (const d of ruralOnly) {
      assert.equal(d.strata.urban.population.persons, 0);
      for (const val of Object.values(d.strata.urban.derived)) {
        assert.equal(val, null, `${d.name} urban derived must be null`);
      }
    }

    // 6. Verify meta.json
    assert.equal(meta.census_year, 2011);
    assert.equal(meta.counts.states, 35);
    assert.equal(meta.counts.districts, 640);
    assert.equal(meta.counts.indicators, 91);
    assert.equal(meta.counts.sources, 37);
    assert.equal(meta.national_totals.population_persons, 1210854977);
  });
});
