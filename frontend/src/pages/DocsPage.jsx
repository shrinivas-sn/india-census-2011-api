import React from 'react';
import CodeSnippet from '../components/CodeSnippet.jsx';
import {
  AUTHORITY_LABEL,
  CATALOG_166243_URL,
  CATALOG_90296_URL,
  CATALOG_95694_URL,
  GODL_GAZETTE_URL,
  GODL_LICENSE_URL,
} from '../content/site.js';
import snapshot from '../generated/snapshot.json' with { type: 'json' };
import { useOrigin } from '../lib/site.jsx';

const ROUTES = [
  {
    method: 'GET',
    path: '/health',
    summary: 'Service status, dataset counts, scope limits, national totals, and GODL attribution. Mirrored at GET /.',
    params: 'None',
  },
  {
    method: 'GET',
    path: '/v1/districts',
    summary: 'Search and filter all 640 Census 2011 districts across Total, Rural, and Urban strata.',
    params:
      'q, state, tru (total|rural|urban|all), urbanization (mixed|100_percent_urban|100_percent_rural), min_pop, max_pop, min_literacy, sort_by (code|name|population|literacy_rate|sex_ratio), order (asc|desc), limit (1-640, default 50), offset',
  },
  {
    method: 'GET',
    path: '/v1/districts/:code',
    summary: 'Single district record with complete Total, Rural, and Urban strata (85 raw counts + 6 derived ratios).',
    params: ':code (3-digit Census code e.g. 521, unpadded 1, or unique slug e.g. pune, senapati)',
  },
  {
    method: 'GET',
    path: '/v1/states',
    summary: 'List all 35 States and Union Territories from the 2011 Census.',
    params: 'q, tru (total|rural|urban|all), sort_by (code|name|population|literacy_rate|sex_ratio|districts), order (asc|desc)',
  },
  {
    method: 'GET',
    path: '/v1/states/:code',
    summary: 'Single State/UT record with Total, Rural, and Urban strata and Senapati reconciliation metadata where applicable.',
    params: ':code (2-digit Census code e.g. 27, 14, or slug e.g. maharashtra, manipur)',
  },
  {
    method: 'GET',
    path: '/v1/states/:code/districts',
    summary: 'List districts belonging to a specific State/UT with the same filter, sort, and pagination parameters.',
    params: ':code (State/UT code or slug), plus /v1/districts query filters',
  },
  {
    method: 'GET',
    path: '/v1/indicators',
    summary: 'Catalog of all 91 PCA indicators (85 raw counts + 6 derived ratios) with PCA column mappings and null rules.',
    params: 'kind (raw|derived), group, q',
  },
  {
    method: 'GET',
    path: '/v1/sources',
    summary: 'GODL-India catalog and source .xls file manifests (37 files) with SHA-256 digests and row counts.',
    params: 'state_code (00..35), catalog_id (90296 | 95694 | 166243)',
  },
  {
    method: 'GET',
    path: '/v1/meta',
    summary: 'National aggregate (india.json), v1 scope limits, Senapati reconciliation summary, and GODL license URLs.',
    params: 'None',
  },
];

const DERIVED_INDICATORS = (snapshot.indicators || []).filter((ind) => ind.kind === 'derived');

export default function DocsPage() {
  const origin = useOrigin();

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>API Documentation</h1>
        <p className="hero-lead">
          Free, keyless, CORS-enabled REST JSON endpoints for India&apos;s 2011 Census Primary Census Abstract (PCA).
          No API key or authentication header is required.
        </p>
      </div>

      <section className="doc-section">
        <h2>Endpoints</h2>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Query / Path Parameters</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map((r) => (
                <tr key={r.path}>
                  <td className="mono-cell">{r.method}</td>
                  <td className="mono-cell">{r.path}</td>
                  <td>{r.params}</td>
                  <td>{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-section">
        <h2>Quickstart Examples</h2>
        <div className="snippets-stack">
          <CodeSnippet label="cURL — Pune District (521)" code={`curl "${origin}/v1/districts/521"`} />
          <CodeSnippet
            label="JavaScript (fetch) — Top Districts in Maharashtra by Population"
            code={`const res = await fetch('${origin}/v1/states/27/districts?sort_by=population&order=desc&limit=5');\nconst { data, meta } = await res.json();\nconsole.log(data[0].name, data[0].strata.total.population.persons, meta.license);`}
          />
          <CodeSnippet
            label="Python (requests) — Inspect Zero-Denominator Urban Districts"
            code={`import requests\nr = requests.get("${origin}/v1/districts", params={"urbanization": "100_percent_urban"})\nfor d in r.json()["data"]:\n    print(d["district_code"], d["name"], d["strata"]["rural"]["derived"]["sex_ratio"])`}
          />
        </div>
      </section>

      <section className="doc-section">
        <h2>Derived Metric Formulas &amp; Zero-Denominator Null Rule</h2>
        <p className="muted-text">
          All 6 derived ratios are rounded to 2 decimal places and emitted as <code>null</code> whenever their
          denominator is <code>0</code> (such as Rural strata for the 9 <code>100_percent_urban</code> districts and
          Urban strata for the 3 <code>100_percent_rural</code> districts) — never <code>0</code>.
        </p>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Field Path</th>
                <th>Formula</th>
                <th>Null Rule</th>
              </tr>
            </thead>
            <tbody>
              {DERIVED_INDICATORS.map((ind) => (
                <tr key={ind.id}>
                  <td className="mono-cell">{ind.path}</td>
                  <td className="mono-cell">{ind.formula}</td>
                  <td>{ind.null_rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-section">
        <h2>Response Envelope, Errors &amp; Rate Limit</h2>
        <ul className="plain-list">
          <li>
            <strong>Success (200):</strong>{' '}
            <code>{`{ "success": true, "data": ..., "meta": { "attribution": "...", "license": "GODL-India", "census_year": 2011, "latest_fetched_at": "..." } }`}</code>
          </li>
          <li>
            <strong>Error (400 / 404 / 429):</strong>{' '}
            <code>{`{ "success": false, "error": { "code": "...", "message": "..." } }`}</code>
          </li>
          <li>
            <strong>Validation:</strong> Invalid numeric, range, or array query parameters return{' '}
            <code>400 INVALID_PARAM</code>. Unknown district codes return <code>404 NOT_FOUND</code>; unknown{' '}
            <code>state</code>, <code>tru</code>, <code>urbanization</code>, <code>sort_by</code>,{' '}
            <code>kind</code>, <code>group</code>, or <code>catalog_id</code> values return <code>404</code> listing
            all valid values. Unknown <code>/v1/*</code> paths always return JSON <code>404</code>.
          </li>
          <li>
            <strong>Rate limit:</strong> 100 requests per 15 minutes per IP address on each server instance (HTTP 429{' '}
            <code>RATE_LIMITED</code>).
          </li>
        </ul>
      </section>

      <section className="doc-section">
        <h2>Scope Boundaries, Senapati Reconciliation &amp; GODL Attribution</h2>
        <ul className="plain-list">
          <li>
            <strong>v1 Coverage:</strong> Covers India (<code>00</code>), all 35 States/UTs (<code>01..35</code>), and
            all 640 Districts (<code>001..640</code>) from the 2011 Census Primary Census Abstract across Total, Rural,
            and Urban strata. Sub-districts, towns, wards, 600,000+ villages, post-2011 reorganizations (Telangana 2014,
            Ladakh 2019), and B/C/H-series Census tables are excluded.
          </li>
          <li>
            <strong>Manipur Senapati Reconciliation:</strong> The initial 2013 MDDS file omitted 3 subdivisions of
            Senapati (<code>272</code>). Ingestion reconciles Senapati across all 85 raw columns from GODL Catalog{' '}
            <code>166243</code> (<code>PCA_CDB_1401_F_Census.xls</code>), restoring Senapati to <code>479,148</code>,
            Manipur to <code>2,855,794</code>, and India to <code>1,210,854,977</code>, tagged with{' '}
            <code>senapati_reconciled: true</code>.
          </li>
          <li>
            <strong>Attribution:</strong> Sourced from {AUTHORITY_LABEL} via{' '}
            <a href={CATALOG_90296_URL} target="_blank" rel="noopener noreferrer">
              Catalog 90296
            </a>
            ,{' '}
            <a href={CATALOG_95694_URL} target="_blank" rel="noopener noreferrer">
              Catalog 95694
            </a>
            , and{' '}
            <a href={CATALOG_166243_URL} target="_blank" rel="noopener noreferrer">
              Catalog 166243
            </a>{' '}
            under the{' '}
            <a href={GODL_LICENSE_URL} target="_blank" rel="noopener noreferrer">
              Government Open Data License - India (GODL)
            </a>{' '}
            (
            <a href={GODL_GAZETTE_URL} target="_blank" rel="noopener noreferrer">
              Gazette Notification
            </a>
            ).
          </li>
        </ul>
      </section>
      <section className="panel">
        <h2>Machine-Readable Specifications</h2>
        <p>
          Download the <a href="/openapi.json">OpenAPI 3.1 specification</a> (<code>/openapi.json</code>) or the{' '}
          <a href="/llms.txt">LLMs index</a> (<code>/llms.txt</code>).
        </p>
      </section>
    </div>
  );
}
