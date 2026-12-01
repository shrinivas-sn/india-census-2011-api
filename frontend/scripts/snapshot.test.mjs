import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const snapshotPath = path.resolve(scriptsDir, '..', 'src', 'generated', 'snapshot.json');

test('build-snapshot generates verified Census 2011 counts, Senapati reconciliation, and null zero-denominators', () => {
  execFileSync(process.execPath, ['build-snapshot.mjs'], { cwd: scriptsDir, stdio: 'pipe' });
  const snap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  assert.equal(snap.states.length, 35);
  assert.equal(snap.sources.length, 37);
  assert.equal(snap.indicators.length, 91);
  assert.equal(snap.india.strata.total.population.persons, 1210854977);
  assert.equal(snap.meta.counts.districts, 640);

  const senapati = snap.featured_districts.find((d) => d.district_code === '272');
  assert.ok(senapati, 'Senapati (272) must be in featured_districts');
  assert.equal(senapati.senapati_reconciled, true);
  assert.equal(senapati.strata.total.population.persons, 479148);

  const urbanOnly = snap.featured_districts.filter((d) => d.urbanization_class === '100_percent_urban');
  assert.equal(urbanOnly.length, 9);
  for (const d of urbanOnly) {
    assert.equal(d.strata.rural.population.persons, 0);
    for (const [k, v] of Object.entries(d.strata.rural.derived)) {
      assert.equal(v, null, `${d.district_code} (${d.name}) rural.derived.${k} must be null, not 0`);
    }
  }

  const ruralOnly = snap.featured_districts.filter((d) => d.urbanization_class === '100_percent_rural');
  assert.equal(ruralOnly.length, 3);
  for (const d of ruralOnly) {
    assert.equal(d.strata.urban.population.persons, 0);
    for (const [k, v] of Object.entries(d.strata.urban.derived)) {
      assert.equal(v, null, `${d.district_code} (${d.name}) urban.derived.${k} must be null, not 0`);
    }
  }
});
