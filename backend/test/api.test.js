import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

async function getJson(pathname, headers = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    headers: { Origin: 'https://example.invalid', Accept: 'application/json', ...headers },
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

before(async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

describe('India Census 2011 Demographics API (real data)', () => {
  it('returns 200 JSON API info on / and /health with CORS *, nosniff, and no-store on /health', async () => {
    for (const route of ['/', '/health']) {
      const { status, headers, body } = await getJson(route);
      assert.equal(status, 200);
      assert.equal(headers.get('access-control-allow-origin'), '*');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.equal(body.success, true);
      assert.equal(body.data.status, 'operational');
      assert.equal(body.data.census_year, 2011);
      assert.equal(body.data.counts.states, 35);
      assert.equal(body.data.counts.districts, 640);
      assert.equal(body.data.counts.indicators, 91);
      assert.equal(body.data.counts.sources, 37);
      assert.ok(body.meta.attribution.includes('GODL') || body.meta.attribution.includes('data.gov.in'));
      assert.equal(body.meta.license, 'GODL-India');
      assert.equal(body.meta.census_year, 2011);
      assert.ok(body.meta.latest_fetched_at);
      if (route === '/health') {
        assert.equal(headers.get('cache-control'), 'no-store');
      }
    }
  });

  it('lists all 35 States/UTs summing to India (1,210,854,977), including reconciled Manipur (14)', async () => {
    const res = await getJson('/v1/states');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 35);

    const totalPop = res.body.data.reduce((sum, s) => sum + s.strata.total.population.persons, 0);
    assert.equal(totalPop, 1210854977);

    const manipur = await getJson('/v1/states/14');
    assert.equal(manipur.status, 200);
    assert.match(manipur.body.data.name, /^manipur$/i);
    assert.equal(manipur.body.data.senapati_reconciled, true);
    assert.equal(manipur.body.data.strata.total.population.persons, 2855794);

    const mh = await getJson('/v1/states/maharashtra');
    assert.equal(mh.status, 200);
    assert.equal(mh.body.data.state_code, '27');

    const mhDistricts = await getJson('/v1/states/27/districts');
    assert.equal(mhDistricts.status, 200);
    assert.equal(mhDistricts.body.meta.total_matched, mh.body.data.district_count);
    assert.ok(mhDistricts.body.data.every((d) => d.state_code === '27'));

    const badState = await getJson('/v1/states/99');
    assert.equal(badState.status, 404);
    assert.equal(badState.body.success, false);
    assert.equal(badState.body.error.code, 'UNKNOWN_STATE');
    assert.ok(badState.body.error.message.includes('01'));
    assert.ok(badState.body.error.message.includes('35'));
  });

  it('searches/filters all 640 districts and preserves null zero-denominator derived metrics', async () => {
    const allRes = await getJson('/v1/districts?limit=640');
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.data.length, 640);
    assert.equal(allRes.body.meta.total_matched, 640);

    const urbanOnly = allRes.body.data.filter((d) => d.urbanization_class === '100_percent_urban');
    const ruralOnly = allRes.body.data.filter((d) => d.urbanization_class === '100_percent_rural');
    assert.equal(urbanOnly.length, 9);
    assert.equal(ruralOnly.length, 3);

    for (const d of urbanOnly) {
      assert.equal(d.strata.rural.population.persons, 0);
      for (const [k, v] of Object.entries(d.strata.rural.derived)) {
        assert.strictEqual(v, null, `${d.name} rural.derived.${k} must be null, never 0`);
      }
    }
    for (const d of ruralOnly) {
      assert.equal(d.strata.urban.population.persons, 0);
      for (const [k, v] of Object.entries(d.strata.urban.derived)) {
        assert.strictEqual(v, null, `${d.name} urban.derived.${k} must be null, never 0`);
      }
    }

    const qRes = await getJson('/v1/districts?q=pune&tru=urban');
    assert.equal(qRes.status, 200);
    assert.ok(qRes.body.data.some((d) => d.slug === 'pune'));
    assert.ok(qRes.body.data[0].strata.urban);
    assert.equal(qRes.body.data[0].strata.rural, undefined);

    const litZero = await getJson('/v1/districts?tru=rural&min_literacy=0&limit=640');
    assert.equal(litZero.status, 200);
    assert.equal(litZero.body.meta.total_matched, 640 - 9);

    const badLimit = await getJson('/v1/districts?limit=999');
    assert.equal(badLimit.status, 400);
    assert.equal(badLimit.body.error.code, 'INVALID_PARAM');

    const badRange = await getJson('/v1/districts?min_pop=1000000&max_pop=100');
    assert.equal(badRange.status, 400);
    assert.equal(badRange.body.error.code, 'INVALID_PARAM');

    const badState = await getJson('/v1/districts?state=unknown-state');
    assert.equal(badState.status, 404);
    assert.equal(badState.body.error.code, 'UNKNOWN_STATE');

    const badTru = await getJson('/v1/districts?tru=suburban');
    assert.equal(badTru.status, 404);
    assert.equal(badTru.body.error.code, 'UNKNOWN_STRATUM');
    assert.ok(badTru.body.error.message.includes('rural'));

    const badUrb = await getJson('/v1/districts?urbanization=invalid');
    assert.equal(badUrb.status, 404);
    assert.equal(badUrb.body.error.code, 'UNKNOWN_URBANIZATION');

    const badSort = await getJson('/v1/districts?sort_by=area');
    assert.equal(badSort.status, 404);
    assert.equal(badSort.body.error.code, 'UNKNOWN_SORT_FIELD');
  });

  it('looks up individual districts by padded code, unpadded code, and unique slug', async () => {
    const pune = await getJson('/v1/districts/pune');
    assert.equal(pune.status, 200);
    assert.equal(pune.body.data.district_code, '521');

    const kupwaraUnpadded = await getJson('/v1/districts/1');
    assert.equal(kupwaraUnpadded.status, 200);
    assert.equal(kupwaraUnpadded.body.data.district_code, '001');

    const senapati = await getJson('/v1/districts/272');
    assert.equal(senapati.status, 200);
    assert.equal(senapati.body.data.senapati_reconciled, true);
    assert.equal(senapati.body.data.strata.total.population.persons, 479148);

    const newDelhi = await getJson('/v1/districts/094');
    assert.equal(newDelhi.status, 200);
    assert.strictEqual(newDelhi.body.data.strata.rural.derived.sex_ratio, null);

    const missing = await getJson('/v1/districts/999');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
  });

  it('serves /v1/indicators (91), /v1/sources (37), /v1/meta, and JSON 404 on unknown /v1 routes', async () => {
    const indicators = await getJson('/v1/indicators');
    assert.equal(indicators.status, 200);
    assert.equal(indicators.body.data.length, 91);

    const derivedInd = await getJson('/v1/indicators?kind=derived');
    assert.equal(derivedInd.status, 200);
    assert.equal(derivedInd.body.data.length, 6);

    const sources = await getJson('/v1/sources');
    assert.equal(sources.status, 200);
    assert.equal(sources.body.data.length, 37);
    for (const s of sources.body.data) {
      assert.match(s.sha256, /^[a-f0-9]{64}$/);
      assert.ok(s.license_url.includes('data.gov.in'));
    }

    const manipurSources = await getJson('/v1/sources?catalog_id=166243');
    assert.equal(manipurSources.status, 200);
    assert.equal(manipurSources.body.data.length, 1);
    assert.equal(manipurSources.body.data[0].state_code, '14');

    const meta = await getJson('/v1/meta');
    assert.equal(meta.status, 200);
    assert.equal(meta.body.data.census_year, 2011);
    assert.equal(meta.body.data.national.strata.total.population.persons, 1210854977);
    assert.ok(Array.isArray(meta.body.data.not_provided) && meta.body.data.not_provided.length >= 3);
    assert.ok(meta.body.data.senapati_reconciliation);

    for (const path of ['/v1', '/v1/does-not-exist']) {
      const notFound = await getJson(path, { Accept: 'text/html' });
      assert.equal(notFound.status, 404);
      assert.match(notFound.headers.get('content-type'), /application\/json/);
      assert.equal(notFound.body.success, false);
      assert.equal(notFound.body.error.code, 'NOT_FOUND');
    }
  });
});
