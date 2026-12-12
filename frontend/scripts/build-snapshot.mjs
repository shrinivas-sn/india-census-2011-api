import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(frontendDir, '..', 'data', 'census');
const outPath = path.join(frontendDir, 'src', 'generated', 'snapshot.json');

const [meta, india, states, districts, indicators, sources] = await Promise.all([
  fs.readFile(path.join(dataDir, 'meta.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'india.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'states.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'districts.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'indicators.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'sources.json'), 'utf8').then(JSON.parse),
]);

const pinnedCodes = new Set([
  '521', // Pune, Maharashtra
  '272', // Senapati, Manipur (reconciled)
  '094', // New Delhi, NCT of Delhi (100% urban)
  '518', // Mumbai Suburban, Maharashtra (100% urban)
  '519', // Mumbai, Maharashtra (100% urban)
  '603', // Chennai, Tamil Nadu (100% urban)
  '342', // Kolkata, West Bengal (100% urban)
  '536', // Hyderabad, Andhra Pradesh (100% urban)
  '025', // Lahul & Spiti, Himachal Pradesh (100% rural)
  '034', // Kinnaur, Himachal Pradesh (100% rural)
  '638', // Nicobars, A & N Islands (100% rural)
  '572', // Bengaluru, Karnataka
  '474', // Ahmadabad, Gujarat
  '110', // Jaipur, Rajasthan
  '157', // Lucknow, Uttar Pradesh
  '230', // Patna, Bihar
  '446', // Bhopal, Madhya Pradesh
  '316', // Kamrup Metropolitan, Assam
  '595', // Thiruvananthapuram, Kerala
  '382', // Khordha, Odisha
  '001', // Kupwara, Jammu & Kashmir
  '035', // Gurdaspur, Punjab
]);

const selected = new Map();

// Include all 100%-urban and 100%-rural districts plus pinned districts
for (const d of districts) {
  if (
    pinnedCodes.has(d.district_code) ||
    d.urbanization_class === '100_percent_urban' ||
    d.urbanization_class === '100_percent_rural' ||
    d.senapati_reconciled
  ) {
    selected.set(d.district_code, d);
  }
}

// Top populous districts across remaining states so initial table shows broad geographic reach
const sortedByPop = [...districts].sort(
  (a, b) => (b.strata?.total?.population?.persons || 0) - (a.strata?.total?.population?.persons || 0),
);
for (const d of sortedByPop) {
  if (selected.size >= 40) break;
  if (!selected.has(d.district_code)) {
    selected.set(d.district_code, d);
  }
}

const featuredDistricts = [...selected.values()].sort((a, b) =>
  a.district_code.localeCompare(b.district_code),
);
const sampleDetail =
  districts.find((d) => d.district_code === '521' || d.slug === 'pune') ||
  featuredDistricts[0] ||
  null;

const snapshot = {
  meta,
  india,
  states,
  indicators,
  sources,
  featured_districts: featuredDistricts,
  sample_detail: sampleDetail,
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);

const fullList = {
  meta: {
    census_year: meta.census_year,
    authority: meta.authority,
    counts: {
      states: states.length,
      districts: districts.length,
    },
  },
  states: states.map((s) => ({
    state_code: s.state_code,
    name: s.name,
    district_count: s.district_count,
  })),
  districts: districts.map((d) => ({
    district_code: d.district_code,
    state_code: d.state_code,
    state_name: d.state_name,
    name: d.name,
    total_pop: d.strata?.total?.population?.persons ?? null,
    rural_pop: d.strata?.rural?.population?.persons ?? null,
    urban_pop: d.strata?.urban?.population?.persons ?? null,
    literacy_pct: d.strata?.total?.derived?.effective_literacy_rate_pct ?? null,
    sex_ratio: d.strata?.total?.derived?.sex_ratio ?? null,
  })),
};

await fs.writeFile(
  path.join(frontendDir, 'src', 'generated', 'district-wise-population.json'),
  `${JSON.stringify(fullList, null, 2)}\n`,
);
console.log(
  `[snapshot] Wrote ${states.length} states, ${sources.length} sources, ${indicators.length} indicators, ${featuredDistricts.length} featured districts (${districts.length} total).`,
);
