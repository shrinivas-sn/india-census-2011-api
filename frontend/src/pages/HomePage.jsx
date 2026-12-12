import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CustomSelect from '../components/CustomSelect.jsx';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const counts = snapshot.meta?.counts || {};
const states = snapshot.states || [];
const nationalTotal = snapshot.india?.strata?.total || {};

const QUICK_STATE_CODES = ['09', '27', '10', '19', '33', '14', '07', '02'];
const QUICK_STATES = QUICK_STATE_CODES.map((code) => states.find((s) => s.state_code === code)).filter(Boolean);

function fmtInt(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Unavailable';
  }
  return Number(value).toLocaleString('en-IN');
}

function nullReasonLabel(stratumKey, district) {
  if (stratumKey === 'rural' && district?.urbanization_class === '100_percent_urban') {
    return 'N/A (0 Rural pop)';
  }
  if (stratumKey === 'urban' && district?.urbanization_class === '100_percent_rural') {
    return 'N/A (0 Urban pop)';
  }
  return 'Unavailable';
}

function formatRatio(value, suffix, stratumKey, district) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return { isNull: true, text: nullReasonLabel(stratumKey, district) };
  }
  return { isNull: false, text: `${Number(value).toFixed(2).replace(/\.00$/, '')}${suffix}` };
}

function urbanizationLabel(cls) {
  if (cls === '100_percent_urban') return '100% Urban';
  if (cls === '100_percent_rural') return '100% Rural';
  return 'Mixed Urban/Rural';
}

function sortLocalDistricts(items, sortMode, stratumKey) {
  const [sortBy, order] = sortMode.split(':');
  const dir = order === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const sa = a.strata?.[stratumKey];
    const sb = b.strata?.[stratumKey];
    let va;
    let vb;
    if (sortBy === 'population') {
      va = sa?.population?.persons ?? null;
      vb = sb?.population?.persons ?? null;
    } else if (sortBy === 'literacy_rate') {
      va = sa?.derived?.effective_literacy_rate_pct ?? null;
      vb = sb?.derived?.effective_literacy_rate_pct ?? null;
    } else if (sortBy === 'sex_ratio') {
      va = sa?.derived?.sex_ratio ?? null;
      vb = sb?.derived?.sex_ratio ?? null;
    } else {
      va = a.district_code;
      vb = b.district_code;
    }

    if (va === null && vb === null) return a.district_code.localeCompare(b.district_code);
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp =
      typeof va === 'number' && typeof vb === 'number'
        ? (va - vb) * dir
        : String(va).localeCompare(String(vb)) * dir;
    return cmp !== 0 ? cmp : a.district_code.localeCompare(b.district_code);
  });
}

export default function HomePage() {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [urbanFilter, setUrbanFilter] = useState('');
  const [tru, setTru] = useState('total');
  const [sortMode, setSortMode] = useState('code:asc');

  const [rows, setRows] = useState(() => snapshot.featured_districts);
  const [selectedCode, setSelectedCode] = useState(() => snapshot.sample_detail?.district_code || '521');
  const [detail, setDetail] = useState(() => snapshot.sample_detail || snapshot.featured_districts[0] || null);
  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const isDefault = !debouncedQ && !stateFilter && !urbanFilter && sortMode === 'code:asc';
    if (isDefault) {
      setRows(snapshot.featured_districts);
      setListError('');
      setListLoading(false);
      return;
    }

    const [sortBy, order] = sortMode.split(':');
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      limit: '60',
      tru,
      sort_by: sortBy,
      order,
    });
    if (debouncedQ) params.set('q', debouncedQ);
    if (stateFilter) params.set('state', stateFilter);
    if (urbanFilter) params.set('urbanization', urbanFilter);

    setListLoading(true);
    setListError('');
    fetch(`/v1/districts?${params.toString()}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setRows(json.data);
        if (json.data.length > 0 && !json.data.some((item) => item.district_code === selectedCode)) {
          setSelectedCode(json.data[0].district_code);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setListError(err.message || 'Failed to query /v1/districts.');
          const localFiltered = snapshot.featured_districts.filter((d) => {
            if (stateFilter && d.state_code !== stateFilter) return false;
            if (urbanFilter && d.urbanization_class !== urbanFilter) return false;
            if (debouncedQ) {
              const hay = `${d.district_code} ${d.name} ${d.state_name} ${d.slug}`.toLowerCase();
              if (!hay.includes(debouncedQ.toLowerCase())) return false;
            }
            return true;
          });
          setRows(sortLocalDistricts(localFiltered, sortMode, tru));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setListLoading(false);
      });

    return () => ctrl.abort();
  }, [debouncedQ, stateFilter, urbanFilter, tru, sortMode]);

  useEffect(() => {
    if (!selectedCode) return;
    const snapMatch = snapshot.featured_districts.find((d) => d.district_code === selectedCode);
    const rowMatch = rows.find((d) => d.district_code === selectedCode);
    const hasAllStrata = (item) => Boolean(item?.strata?.total && item?.strata?.rural && item?.strata?.urban);

    if (hasAllStrata(snapMatch)) {
      setDetail(snapMatch);
      setDetailError('');
      setDetailLoading(false);
      return;
    }
    if (hasAllStrata(rowMatch)) {
      setDetail(rowMatch);
      setDetailError('');
      setDetailLoading(false);
      return;
    }

    const ctrl = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    fetch(`/v1/districts/${encodeURIComponent(selectedCode)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setDetail(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setDetailError(err.message || 'Failed to load district dossier.');
          if (rowMatch) setDetail(rowMatch);
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDetailLoading(false);
      });

    return () => ctrl.abort();
  }, [selectedCode, rows]);

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setStateFilter('');
    setUrbanFilter('');
    setTru('total');
    setSortMode('code:asc');
    setRows(snapshot.featured_districts);
    setSelectedCode(snapshot.sample_detail?.district_code || '521');
    setDetail(snapshot.sample_detail || snapshot.featured_districts[0] || null);
    setListError('');
  };

  const activeMetrics = detail?.strata?.[tru] || detail?.strata?.total || null;
  const activeDerived = activeMetrics?.derived || {};
  const isZeroStratum = activeMetrics?.population?.persons === 0;

  return (
    <div className="container page-stack">
      <section className="atlas-masthead">
        <div className="masthead-copy">
          <h1>India Census 2011 Population API (states and districts)</h1>
          <p className="hero-lead">
            Keyless JSON access to India&apos;s 2011 Primary Census Abstract (PCA) across National, 35 State/UT, and
            640 District records for Total, Rural, and Urban strata under GODL-India.
          </p>
          <div className="hero-actions">
            <Link to="/district-wise-population" className="btn btn-primary">
              Census 2011 district wise population data
            </Link>
            <Link to="/playground" className="btn btn-secondary">
              Open API Playground
            </Link>
            <Link to="/docs" className="btn btn-secondary">
              Read Endpoint Docs
            </Link>
          </div>
        </div>
        <div className="atlas-metrics" aria-label="Census 2011 coverage">
          <div className="metric-cell">
            <span className="metric-num">{fmtInt(nationalTotal.population?.persons)}</span>
            <span className="metric-label">Reconciled India Population</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">
              {counts.states ?? 35} / {counts.districts ?? 640}
            </span>
            <span className="metric-label">States/UTs &amp; Districts</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">
              {counts.indicators ?? 91} ({counts.raw_indicators ?? 85}+{counts.derived_indicators ?? 6})
            </span>
            <span className="metric-label">Raw + Derived PCA Indicators</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">2011 PCA</span>
            <span className="metric-label">GODL-India (37 .xls Sources)</span>
          </div>
        </div>
      </section>

      <section className="atlas-workbench" aria-label="2011 District and State Demographics Explorer">
        <div className="workbench-head">
          <div>
            <h2>2011 District &amp; State Demographics Explorer</h2>
            <p className="muted-text">
              Inspect population, households, SC/ST counts, effective literacy, sex ratio, and worker cohorts by Total,
              Rural, or Urban stratum.
            </p>
          </div>
          <div className="workbench-controls">
            <div className="stratum-toggle" role="group" aria-label="Stratum selector">
              {['total', 'rural', 'urban'].map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`stratum-btn${tru === key ? ' active' : ''}`}
                  aria-pressed={tru === key}
                  onClick={() => setTru(key)}
                >
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="filter-bar">
          <div className="input-wrap">
            <label className="field-label" htmlFor="district-search">
              Search District, State, or Code
            </label>
            <input
              id="district-search"
              type="search"
              className="text-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. pune, senapati, 272, new-delhi, lahul"
            />
          </div>
          <CustomSelect
            id="state-select"
            label="State / Union Territory"
            value={stateFilter}
            onChange={setStateFilter}
            options={states.map((s) => ({
              value: s.state_code,
              label: `${s.state_code} — ${s.name} (${s.district_count})`,
            }))}
            placeholder="All 35 States/UTs"
          />
          <CustomSelect
            id="urban-select"
            label="Urbanization Class"
            value={urbanFilter}
            onChange={setUrbanFilter}
            options={[
              { value: 'mixed', label: 'Mixed Urban/Rural (628)' },
              { value: '100_percent_urban', label: '100% Urban (9)' },
              { value: '100_percent_rural', label: '100% Rural (3)' },
            ]}
            placeholder="All 640 districts"
          />
          <CustomSelect
            id="sort-select"
            label="Sort Order"
            value={sortMode}
            onChange={setSortMode}
            allowEmpty={false}
            options={[
              { value: 'code:asc', label: 'Census Code (001..640)' },
              { value: 'population:desc', label: 'Population (High to Low)' },
              { value: 'literacy_rate:desc', label: 'Effective Literacy (High)' },
              { value: 'sex_ratio:desc', label: 'Sex Ratio (High to Low)' },
            ]}
          />
        </div>

        {listError ? (
          <div className="alert-banner alert-warn" role="alert">
            {listError}
          </div>
        ) : null}

        <div className="atlas-grid">
          <div className="atlas-left">
            {listLoading ? <p className="muted-text">Querying /v1/districts…</p> : null}
            {rows.length === 0 && !listLoading ? (
              <div className="empty-box">
                <p>No Census 2011 districts matched those filters.</p>
                <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>District &amp; State</th>
                      <th className="num-col">Population</th>
                      <th className="num-col">Literacy</th>
                      <th className="num-col">Sex Ratio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => {
                      const st = item.strata?.[tru] || item.strata?.total;
                      const lit = formatRatio(st?.derived?.effective_literacy_rate_pct, '%', tru, item);
                      const sex = formatRatio(st?.derived?.sex_ratio, '', tru, item);
                      return (
                        <tr
                          key={item.district_code}
                          tabIndex={0}
                          className={selectedCode === item.district_code ? 'selected-row' : ''}
                          onClick={() => setSelectedCode(item.district_code)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedCode(item.district_code);
                            }
                          }}
                        >
                          <td className="mono-cell">{item.district_code}</td>
                          <td>
                            <span className="row-title">
                              {item.name}
                              {item.senapati_reconciled ? ' (Reconciled)' : ''}
                            </span>
                            <span className="row-sub">
                              {item.state_name} • {urbanizationLabel(item.urbanization_class)}
                            </span>
                          </td>
                          <td className="mono-cell num-col">{fmtInt(st?.population?.persons)}</td>
                          <td className="mono-cell num-col">
                            {lit.isNull ? <span className="pill pill-terracotta">{lit.text}</span> : lit.text}
                          </td>
                          <td className="mono-cell num-col">
                            {sex.isNull ? <span className="pill pill-terracotta">{sex.text}</span> : sex.text}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="atlas-right">
            {detailLoading ? <p className="muted-text">Loading district {selectedCode}…</p> : null}
            {detailError ? (
              <div className="alert-banner alert-warn" role="alert">
                {detailError}
              </div>
            ) : null}
            {detail && activeMetrics ? (
              <div className="detail-card">
                <div className="detail-head">
                  <div>
                    <span className="code-badge">
                      DISTRICT {detail.district_code} • STATE {detail.state_code}
                    </span>
                    <h3>{detail.name}</h3>
                    <p className="muted-text">
                      {detail.state_name} • Slug: <code>{detail.slug}</code>
                    </p>
                  </div>
                  <div className="detail-badges">
                    <span
                      className={`pill ${
                        detail.urbanization_class === 'mixed' ? 'pill-cobalt' : 'pill-terracotta'
                      }`}
                    >
                      {urbanizationLabel(detail.urbanization_class)}
                    </span>
                    {detail.senapati_reconciled ? (
                      <span className="pill pill-terracotta">Senapati Reconciled</span>
                    ) : null}
                  </div>
                </div>

                <div className="stratum-callout">
                  <div>
                    <span className="callout-figure">{fmtInt(activeMetrics.population?.persons)}</span>
                    <span className="callout-sub">
                      {tru.toUpperCase()} persons ({fmtInt(activeMetrics.population?.males)} M /{' '}
                      {fmtInt(activeMetrics.population?.females)} F)
                    </span>
                  </div>
                  <span className="pill pill-verdigris">{fmtInt(activeMetrics.households)} households</span>
                </div>

                {detail.senapati_reconciled && detail.data_note ? (
                  <p className="notice-line notice-caution">{detail.data_note}</p>
                ) : null}

                {isZeroStratum ? (
                  <p className="notice-line notice-caution">
                    {nullReasonLabel(tru, detail)} — this district has zero {tru} population, so derived ratios are
                    strictly <code>null</code> and never coerced to <code>0</code>.
                  </p>
                ) : null}

                <div className="ratios-grid" aria-label="Derived demographic ratios">
                  {[
                    ['Sex Ratio (F/1,000M)', activeDerived.sex_ratio, ''],
                    ['Child Sex Ratio (0–6)', activeDerived.child_sex_ratio_0_6, ''],
                    ['Effective Literacy (7+)', activeDerived.effective_literacy_rate_pct, '%'],
                    ['Male Literacy (7+)', activeDerived.male_literacy_rate_pct, '%'],
                    ['Female Literacy (7+)', activeDerived.female_literacy_rate_pct, '%'],
                    ['Worker Participation', activeDerived.worker_participation_rate_pct, '%'],
                  ].map(([label, val, suffix]) => {
                    const formatted = formatRatio(val, suffix, tru, detail);
                    return (
                      <div key={label} className="ratio-cell">
                        <span className="ratio-label">{label}</span>
                        <span className="ratio-val">
                          {formatted.isNull ? (
                            <span className="pill pill-terracotta">{formatted.text}</span>
                          ) : (
                            formatted.text
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <dl className="kv-list">
                  <div>
                    <dt>0–6 Child Population</dt>
                    <dd className="mono-cell">{fmtInt(activeMetrics.population_0_6?.persons)}</dd>
                  </div>
                  <div>
                    <dt>Scheduled Castes (SC)</dt>
                    <dd className="mono-cell">{fmtInt(activeMetrics.scheduled_castes?.persons)}</dd>
                  </div>
                  <div>
                    <dt>Scheduled Tribes (ST)</dt>
                    <dd className="mono-cell">{fmtInt(activeMetrics.scheduled_tribes?.persons)}</dd>
                  </div>
                  <div>
                    <dt>Literates / Illiterates</dt>
                    <dd className="mono-cell">
                      {fmtInt(activeMetrics.literates?.persons)} / {fmtInt(activeMetrics.illiterates?.persons)}
                    </dd>
                  </div>
                  <div>
                    <dt>Total / Main / Marginal Workers</dt>
                    <dd className="mono-cell">
                      {fmtInt(activeMetrics.workers?.total?.persons)} ({fmtInt(activeMetrics.workers?.main?.total?.persons)}{' '}
                      main, {fmtInt(activeMetrics.workers?.marginal?.total?.persons)} marginal)
                    </dd>
                  </div>
                  <div>
                    <dt>Non-Workers</dt>
                    <dd className="mono-cell">{fmtInt(activeMetrics.workers?.non_workers?.persons)}</dd>
                  </div>
                  <div>
                    <dt>API Resource</dt>
                    <dd className="mono-cell">/v1/districts/{detail.district_code}</dd>
                  </div>
                  <div>
                    <dt>Source SHA-256</dt>
                    <dd className="mono-cell break-all">{detail.source_sha256}</dd>
                  </div>
                </dl>

                <div className="dossier-links">
                  <a href={detail.source_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                    Download Source .xls (GODL)
                  </a>
                  <Link to="/playground" className="btn btn-secondary">
                    Inspect JSON in Playground
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="states-overview" aria-label="State and UT quick filters">
        <div className="workbench-head">
          <div>
            <h2>State &amp; UT Quick-Filter Index</h2>
            <p className="muted-text">
              Select a State/UT plate below to filter the 640-district explorer, or query all {states.length} States/UTs
              via <code>/v1/states</code>.
            </p>
          </div>
          {stateFilter ? (
            <button type="button" className="btn btn-secondary" onClick={() => setStateFilter('')}>
              Show All States
            </button>
          ) : null}
        </div>
        <div className="state-grid">
          {QUICK_STATES.map((st) => (
            <button
              key={st.state_code}
              type="button"
              className={`state-tile${stateFilter === st.state_code ? ' active-tile' : ''}`}
              onClick={() => setStateFilter(stateFilter === st.state_code ? '' : st.state_code)}
            >
              <span className="mono-cell tile-code">
                STATE {st.state_code} • {st.district_count} districts
              </span>
              <span className="tile-name">
                {st.name}
                {st.senapati_reconciled ? ' (Reconciled)' : ''}
              </span>
              <span className="tile-meta">Pop: {fmtInt(st.strata?.total?.population?.persons)}</span>
              <span className="tile-proof">
                Lit: {st.strata?.total?.derived?.effective_literacy_rate_pct}% • Sex Ratio:{' '}
                {st.strata?.total?.derived?.sex_ratio}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="scope-banner" aria-label="GODL-India attribution and 2011 boundary notice">
        <h3>GODL-India Attribution &amp; 2011 Administrative Boundary Notice</h3>
        <p>{snapshot.meta?.attribution}</p>
        <p className="muted-text">{snapshot.meta?.scope}</p>
      </section>
    </div>
  );
}
