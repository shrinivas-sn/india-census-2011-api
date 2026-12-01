import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { CensusService, ApiError } from '../src/census-service.js';

const fixtureDir = fileURLToPath(new URL('./fixtures/census', import.meta.url));

describe('CensusService unit & safety invariants (fixture)', () => {
  const svc = new CensusService({ dataDir: fixtureDir });

  it('preserves null zero-denominator derived metrics and never coerces null to 0', () => {
    const newDelhi = svc.getDistrict('094');
    assert.equal(newDelhi.urbanization_class, '100_percent_urban');
    assert.equal(newDelhi.strata.rural.population.persons, 0);
    for (const val of Object.values(newDelhi.strata.rural.derived)) {
      assert.strictEqual(val, null, '100%-urban rural derived metric must be null, never 0');
    }

    const lahul = svc.getDistrict('lahul-and-spiti');
    assert.equal(lahul.district_code, '025');
    assert.equal(lahul.urbanization_class, '100_percent_rural');
    assert.equal(lahul.strata.urban.population.persons, 0);
    for (const val of Object.values(lahul.strata.urban.derived)) {
      assert.strictEqual(val, null, '100%-rural urban derived metric must be null, never 0');
    }

    // min_literacy=0 under tru=rural must NOT match 100_percent_urban districts with null literacy
    const ruralLitZero = svc.queryDistricts({ tru: 'rural', min_literacy: '0' });
    assert.ok(!ruralLitZero.items.some((d) => d.district_code === '094'));
    assert.ok(ruralLitZero.items.every((d) => d.strata.rural.derived.effective_literacy_rate_pct !== null));

    // Sorting by literacy_rate asc under tru=rural must keep null-literacy districts LAST (never treated as 0)
    const sortedRural = svc.queryDistricts({ tru: 'rural', sort_by: 'literacy_rate', order: 'asc' });
    assert.equal(sortedRural.items.at(-1).district_code, '094');
    assert.strictEqual(sortedRural.items.at(-1).strata.rural.derived.effective_literacy_rate_pct, null);
  });

  it('resolves districts by 3-digit code, unpadded integer code, and unique slug', () => {
    const byPadded = svc.getDistrict('521');
    const bySlug = svc.getDistrict('pune');
    assert.equal(byPadded.district_code, '521');
    assert.equal(bySlug.district_code, '521');

    const unpadded = svc.getDistrict('25');
    assert.equal(unpadded.district_code, '025');
    assert.equal(unpadded.name, 'Lahul & Spiti');

    const senapati = svc.getDistrict('272');
    assert.equal(senapati.senapati_reconciled, true);
    assert.equal(senapati.strata.total.population.persons, 479148);
  });

  it('filters and sorts districts and states cleanly', () => {
    const mh = svc.queryDistricts({ state: 'maharashtra', sort_by: 'population', order: 'desc' });
    assert.equal(mh.items.length, 2);
    assert.deepEqual(mh.items.map((d) => d.district_code), ['521', '515']);

    const byPopRange = svc.queryDistricts({ min_pop: '400000', max_pop: '500000' });
    assert.equal(byPopRange.items.length, 1);
    assert.equal(byPopRange.items[0].district_code, '272');

    const ruralOnly = svc.queryDistricts({ tru: 'rural', urbanization: '100_percent_rural' });
    assert.equal(ruralOnly.items.length, 1);
    assert.equal(ruralOnly.items[0].district_code, '025');
    assert.ok(ruralOnly.items[0].strata.rural);
    assert.equal(ruralOnly.items[0].strata.urban, undefined);

    const stateByCode = svc.getState('14');
    assert.equal(stateByCode.name, 'Manipur');
    assert.equal(stateByCode.senapati_reconciled, true);

    const stateUnpadded = svc.getState('2');
    assert.equal(stateUnpadded.state_code, '02');

    const stateBySlug = svc.getState('nct-of-delhi');
    assert.equal(stateBySlug.state_code, '07');

    const statesSorted = svc.queryStates({ sort_by: 'districts', order: 'desc' });
    assert.equal(statesSorted.items[0].state_code, '27');
  });

  it('validates query parameters strictly (400 INVALID_PARAM, 404 UNKNOWN_*)', () => {
    assert.throws(
      () => svc.queryDistricts({ limit: '0' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ limit: '999' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ limit: ['1', '2'] }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ min_pop: '-5' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ min_pop: '500', max_pop: '100' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ min_literacy: '105' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );
    assert.throws(
      () => svc.queryDistricts({ order: 'sideways' }),
      (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM',
    );

    assert.throws(
      () => svc.queryDistricts({ state: 'atlantis' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_STATE' && err.message.includes('27'),
    );
    assert.throws(
      () => svc.queryDistricts({ tru: 'suburban' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_STRATUM' && err.message.includes('rural'),
    );
    assert.throws(
      () => svc.queryDistricts({ urbanization: 'semi_urban' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_URBANIZATION' && err.message.includes('100_percent_urban'),
    );
    assert.throws(
      () => svc.queryDistricts({ sort_by: 'area' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_SORT_FIELD' && err.message.includes('population'),
    );
    assert.throws(
      () => svc.getState('99'),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_STATE' && err.message.includes('14'),
    );
    assert.throws(
      () => svc.getDistrict('999'),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'NOT_FOUND',
    );
    assert.throws(
      () => svc.queryIndicators({ kind: 'projected' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_INDICATOR_KIND' && err.message.includes('derived'),
    );
    assert.throws(
      () => svc.getSources({ catalog_id: '00000' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_CATALOG' && err.message.includes('166243'),
    );
  });
});

describe('HTTP API envelopes, headers, rate limit, and JSON 404s (fixture)', () => {
  let server;
  let baseUrl;

  before(async () => {
    const { app } = createApp({ dataDir: fixtureDir, rateLimitMax: 3, quiet: true });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('serves / and /health with CORS *, nosniff, no-store on /health, and enforces rate limit 429', async () => {
    const r0 = await fetch(`${baseUrl}/`);
    assert.equal(r0.status, 200);
    assert.equal(r0.headers.get('access-control-allow-origin'), '*');
    assert.equal(r0.headers.get('x-content-type-options'), 'nosniff');
    const b0 = await r0.json();
    assert.equal(b0.success, true);
    assert.equal(b0.data.status, 'operational');
    assert.equal(b0.meta.license, 'GODL-India');
    assert.equal(b0.meta.census_year, 2011);

    const r1 = await fetch(`${baseUrl}/health`);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('cache-control'), 'no-store');
    const b1 = await r1.json();
    assert.equal(b1.success, true);
    assert.equal(b1.data.status, 'operational');

    // Unknown /v1 route always returns JSON 404 even when Accept: text/html
    const r3 = await fetch(`${baseUrl}/v1/nope`, { headers: { Accept: 'text/html' } });
    assert.equal(r3.status, 404);
    assert.match(r3.headers.get('content-type'), /application\/json/);
    const b3 = await r3.json();
    assert.equal(b3.success, false);
    assert.equal(b3.error.code, 'NOT_FOUND');

    // 4th request hits rateLimitMax: 3
    const r4 = await fetch(`${baseUrl}/v1/meta`);
    assert.equal(r4.status, 429);
    assert.equal(r4.headers.get('cache-control'), 'no-store');
    const b4 = await r4.json();
    assert.equal(b4.success, false);
    assert.equal(b4.error.code, 'RATE_LIMITED');
  });

  it('supports CORS preflight OPTIONS, state districts, indicators, sources, meta, and 500 envelope', async () => {
    const { app: openApp } = createApp({ dataDir: fixtureDir, rateLimit: false, quiet: true });
    const openServer = http.createServer(openApp);
    await new Promise((resolve) => openServer.listen(0, '127.0.0.1', resolve));
    const openUrl = `http://127.0.0.1:${openServer.address().port}`;

    try {
      const optRes = await fetch(`${openUrl}/v1/districts`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://example.invalid', 'Access-Control-Request-Method': 'GET' },
      });
      assert.equal(optRes.status, 204);
      assert.equal(optRes.headers.get('access-control-allow-origin'), '*');

      const stateDist = await fetch(`${openUrl}/v1/states/27/districts?q=pune`);
      assert.equal(stateDist.status, 200);
      const stateDistBody = await stateDist.json();
      assert.equal(stateDistBody.data.length, 1);
      assert.equal(stateDistBody.data[0].district_code, '521');
      assert.equal(stateDistBody.meta.state_code, '27');

      const indRes = await fetch(`${openUrl}/v1/indicators?kind=derived`);
      assert.equal(indRes.status, 200);
      const indBody = await indRes.json();
      assert.equal(indBody.data.length, 2);

      const srcRes = await fetch(`${openUrl}/v1/sources?catalog_id=166243`);
      assert.equal(srcRes.status, 200);
      const srcBody = await srcRes.json();
      assert.equal(srcBody.data.length, 1);
      assert.equal(srcBody.data[0].state_code, '14');

      const indiaSrcRes = await fetch(`${openUrl}/v1/sources?state_code=00`);
      assert.equal(indiaSrcRes.status, 200);
      const indiaSrcBody = await indiaSrcRes.json();
      assert.equal(indiaSrcBody.data[0].id, 'PCA0000_2011_MDDS');

      const metaRes = await fetch(`${openUrl}/v1/meta`);
      assert.equal(metaRes.status, 200);
      const metaBody = await metaRes.json();
      assert.equal(metaBody.data.senapati_reconciliation.reconciled_population, 479148);
      assert.equal(metaBody.data.national.strata.total.population.persons, 1210854977);
    } finally {
      await new Promise((resolve) => openServer.close(resolve));
    }

    // Unexpected internal error returns 500 JSON with Cache-Control: no-store
    const brokenService = {
      meta: { fetched_at: '2026-12-01T00:00:00Z', attribution: 'ORGI', license: { short_name: 'GODL-India' } },
      coverage: () => ({}),
      provenance: () => ({}),
      queryDistricts: () => {
        throw new Error('boom');
      },
    };
    const { app: brokenApp } = createApp({ censusService: brokenService, rateLimit: false, quiet: true });
    const brokenServer = http.createServer(brokenApp);
    await new Promise((resolve) => brokenServer.listen(0, '127.0.0.1', resolve));
    const brokenUrl = `http://127.0.0.1:${brokenServer.address().port}`;
    try {
      const errRes = await fetch(`${brokenUrl}/v1/districts`);
      assert.equal(errRes.status, 500);
      assert.equal(errRes.headers.get('cache-control'), 'no-store');
      const errBody = await errRes.json();
      assert.equal(errBody.success, false);
      assert.equal(errBody.error.code, 'INTERNAL_ERROR');
    } finally {
      await new Promise((resolve) => brokenServer.close(resolve));
    }
  });

  it('serves prerendered HTML routes directly with 200 (no 301 redirect) and / returns JSON vs HTML by Accept header', async () => {
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'census-dist-'));
    fs.mkdirSync(path.join(tmpDist, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(tmpDist, 'playground'), { recursive: true });
    fs.mkdirSync(path.join(tmpDist, 'status'), { recursive: true });
    fs.mkdirSync(path.join(tmpDist, 'guides', 'senapati-reconciliation'), { recursive: true });
    fs.writeFileSync(path.join(tmpDist, 'index.html'), '<html>home-atlas</html>');
    fs.writeFileSync(path.join(tmpDist, 'docs', 'index.html'), '<html>docs</html>');
    fs.writeFileSync(path.join(tmpDist, 'playground', 'index.html'), '<html>playground</html>');
    fs.writeFileSync(path.join(tmpDist, 'status', 'index.html'), '<html>status</html>');
    fs.writeFileSync(path.join(tmpDist, 'guides', 'index.html'), '<html>guides</html>');
    fs.writeFileSync(path.join(tmpDist, 'guides', 'senapati-reconciliation', 'index.html'), '<html>senapati-guide</html>');
    fs.writeFileSync(path.join(tmpDist, '404.html'), '<html>404-atlas</html>');

    const { app: staticApp } = createApp({ dataDir: fixtureDir, distDir: tmpDist, rateLimit: false, quiet: true });
    const staticServer = http.createServer(staticApp);
    await new Promise((resolve) => staticServer.listen(0, '127.0.0.1', resolve));
    const staticUrl = `http://127.0.0.1:${staticServer.address().port}`;

    try {
      // Root / returns 200 HTML for Accept: text/html
      const rootHtml = await fetch(`${staticUrl}/`, { headers: { Accept: 'text/html' }, redirect: 'manual' });
      assert.equal(rootHtml.status, 200);
      assert.ok((await rootHtml.text()).includes('home-atlas'));

      // Root / returns 200 JSON for Accept: application/json or */*
      const rootJson = await fetch(`${staticUrl}/`, { headers: { Accept: 'application/json' } });
      assert.equal(rootJson.status, 200);
      assert.equal((await rootJson.json()).success, true);

      for (const [route, expected] of [
        ['/docs', 'docs'],
        ['/playground', 'playground'],
        ['/status', 'status'],
        ['/guides', 'guides'],
        ['/guides/senapati-reconciliation', 'senapati-guide'],
      ]) {
        const res = await fetch(`${staticUrl}${route}`, {
          headers: { Accept: 'text/html' },
          redirect: 'manual',
        });
        assert.equal(res.status, 200, `Expected 200 (no 301 redirect) for ${route}`);
        const html = await res.text();
        assert.ok(html.includes(expected));
      }

      // Unknown non-API HTML route returns 404 HTML
      const missingHtml = await fetch(`${staticUrl}/no-such-page`, { headers: { Accept: 'text/html' } });
      assert.equal(missingHtml.status, 404);
      assert.ok((await missingHtml.text()).includes('404-atlas'));
    } finally {
      await new Promise((resolve) => staticServer.close(resolve));
      fs.rmSync(tmpDist, { recursive: true, force: true });
    }
  });
});
