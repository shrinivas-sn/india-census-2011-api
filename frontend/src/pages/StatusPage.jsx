import React, { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge.jsx';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function StatusPage() {
  const [healthState, setHealthState] = useState('operational');
  const [meta, setMeta] = useState(snapshot.meta);
  const [sources, setSources] = useState(snapshot.sources);
  const [probeError, setProbeError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    setHealthState('checking');
    Promise.all([
      fetch('/health', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /health returned ${r.status}`);
        return r.json();
      }),
      fetch('/v1/meta', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /v1/meta returned ${r.status}`);
        return r.json();
      }),
      fetch('/v1/sources', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /v1/sources returned ${r.status}`);
        return r.json();
      }),
    ])
      .then(([hJson, mJson, sJson]) => {
        setHealthState(hJson?.data?.status === 'operational' ? 'operational' : 'degraded');
        if (mJson?.data) setMeta(mJson.data);
        if (Array.isArray(sJson?.data)) setSources(sJson.data);
        setProbeError('');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setHealthState('degraded');
          setProbeError(err.message || 'Health probe failed.');
        }
      });
    return () => ctrl.abort();
  }, []);

  const c = meta.counts || {};
  const nt = meta.national_totals || {};
  const sr = meta.senapati_reconciliation || {};
  const catalogs = meta.license?.catalogs || [];

  return (
    <div className="container page-stack">
      <div className="status-top">
        <div>
          <h1>Service Status &amp; Provenance</h1>
          <p className="hero-lead">
            Live /health, /v1/meta, and /v1/sources verification against the 37 GODL-India Census 2011 .xls files.
          </p>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '4px 0 0' }}>{`Last updated: ${formatDisplayDate(meta.fetched_at)}`}</p>
        </div>
        <StatusBadge status={healthState} />
      </div>

      {probeError ? (
        <div className="alert-banner alert-warn" role="alert">
          {probeError}
        </div>
      ) : null}

      <div className="provenance-grid">
        <div className="detail-card">
          <h2>Dataset Coverage &amp; Reconciliation</h2>
          <dl className="kv-list">
            <div>
              <dt>Authority</dt>
              <dd>ORGI via Open Government Data Platform India (data.gov.in)</dd>
            </div>
            <div>
              <dt>Census Year &amp; Dataset</dt>
              <dd className="mono-cell">
                {meta.census_year} • {meta.dataset}
              </dd>
            </div>
            <div>
              <dt>India Population (Reconciled)</dt>
              <dd className="mono-cell">{Number(nt.population_persons || 0).toLocaleString('en-IN')}</dd>
            </div>
            <div>
              <dt>States/UTs &amp; Districts</dt>
              <dd className="mono-cell">
                {c.states} States/UTs • {c.districts} Districts
              </dd>
            </div>
            <div>
              <dt>100% Urban / 100% Rural Districts</dt>
              <dd className="mono-cell">
                {c.urban_only_districts} / {c.rural_only_districts} (null zero-denominator ratios)
              </dd>
            </div>
            <div>
              <dt>Indicators (Raw + Derived)</dt>
              <dd className="mono-cell">
                {c.indicators} ({c.raw_indicators} + {c.derived_indicators})
              </dd>
            </div>
            <div>
              <dt>Senapati (14 / 272) Reconciliation</dt>
              <dd className="mono-cell">
                {sr.mdds_population_persons?.total?.toLocaleString('en-IN')} →{' '}
                {sr.reconciled_population_persons?.total?.toLocaleString('en-IN')} (+
                {sr.delta_population_persons?.total?.toLocaleString('en-IN')})
              </dd>
            </div>
            <div>
              <dt>Last Fetched</dt>
              <dd className="mono-cell">{meta.fetched_at}</dd>
            </div>
          </dl>
        </div>

        <div className="detail-card">
          <h2>GODL-India Catalogs &amp; Scope Notice</h2>
          <p>{meta.attribution}</p>
          <p className="muted-text">{meta.scope}</p>
          {catalogs.length ? (
            <ul className="plain-list">
              {catalogs.map((cat) => (
                <li key={cat.id}>
                  <strong>Catalog {cat.id}:</strong>{' '}
                  <a href={cat.url} target="_blank" rel="noopener noreferrer">
                    {cat.title}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <section className="doc-section">
        <h2>GODL-India Source Spreadsheet Manifests ({sources.length})</h2>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Catalog</th>
                <th>State</th>
                <th>Source Title</th>
                <th className="num-col">Rows</th>
                <th className="num-col">Bytes</th>
                <th>SHA-256 Digest</th>
                <th>File</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id}>
                  <td className="mono-cell">
                    <a href={src.catalog_url} target="_blank" rel="noopener noreferrer">
                      {src.catalog_id}
                    </a>
                  </td>
                  <td className="mono-cell">{src.state_code}</td>
                  <td>{src.title}</td>
                  <td className="mono-cell num-col">{src.row_count}</td>
                  <td className="mono-cell num-col">{Number(src.bytes).toLocaleString('en-IN')}</td>
                  <td className="mono-cell break-all">{src.sha256}</td>
                  <td>
                    <a href={src.download_url} target="_blank" rel="noopener noreferrer">
                      .xls
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
