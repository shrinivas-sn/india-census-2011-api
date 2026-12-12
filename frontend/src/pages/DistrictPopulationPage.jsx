import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import popData from '../generated/district-wise-population.json';

function csvCell(val) {
  const s = val == null ? '' : String(val);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function DistrictPopulationPage() {
  const [selectedState, setSelectedState] = useState('ALL');
  const [queryText, setQueryText] = useState('');

  const visibleDistricts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return popData.districts.filter((d) => {
      if (selectedState !== 'ALL' && d.state_code !== selectedState) return false;
      if (q && !`${d.name} ${d.state_name} ${d.district_code}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [selectedState, queryText]);

  function handleDownloadCsv() {
    const headers = [
      'district_code',
      'state_code',
      'state_name',
      'district_name',
      'total_population',
      'rural_population',
      'urban_population',
      'effective_literacy_rate_pct',
      'sex_ratio',
    ];
    const lines = [
      headers.join(','),
      ...visibleDistricts.map((d) =>
        [
          d.district_code,
          d.state_code,
          d.state_name,
          d.name,
          d.total_pop,
          d.rural_pop,
          d.urban_pop,
          d.literacy_pct,
          d.sex_ratio,
        ]
          .map(csvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`${lines.join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `census-2011-districts-${selectedState.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="container page-stack">
      <section className="atlas-masthead">
        <div className="masthead-copy">
          <h1>Census 2011 district wise population data</h1>
          <p className="hero-lead">
            Population, rural/urban split, effective literacy rate, and sex ratio for all{' '}
            {popData.meta.counts.districts} districts across {popData.meta.counts.states} States and Union Territories from{' '}
            {popData.meta.authority} ({popData.meta.census_year} Census PCA). Village-level data, town data, and
            districts created after 2011 are not included.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginTop: 14 }}>
            <label>
              <span>State / UT</span>
              <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
                <option value="ALL">All States / UTs ({popData.meta.counts.districts} districts)</option>
                {popData.states.map((s) => (
                  <option key={s.state_code} value={s.state_code}>
                    {s.name} ({s.district_count})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Filter district name</span>
              <input
                type="search"
                className="text-input"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="e.g. Pune, Bengaluru, Kupwara"
              />
            </label>
            <button type="button" className="btn btn-primary" onClick={handleDownloadCsv}>
              Download CSV ({visibleDistricts.length})
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <p className="muted-text">
          Showing {visibleDistricts.length} of {popData.districts.length} Census 2011 districts.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>District</th>
                <th>State / UT</th>
                <th>Total Population</th>
                <th>Rural Population</th>
                <th>Urban Population</th>
                <th>Literacy (%)</th>
                <th>Sex Ratio</th>
              </tr>
            </thead>
            <tbody>
              {visibleDistricts.map((d) => (
                <tr key={d.district_code}>
                  <td>{d.district_code}</td>
                  <td>{d.name}</td>
                  <td>{d.state_name}</td>
                  <td>{d.total_pop != null ? d.total_pop.toLocaleString('en-IN') : '—'}</td>
                  <td>{d.rural_pop != null ? d.rural_pop.toLocaleString('en-IN') : '—'}</td>
                  <td>{d.urban_pop != null ? d.urban_pop.toLocaleString('en-IN') : '—'}</td>
                  <td>{d.literacy_pct != null ? `${d.literacy_pct.toFixed(2)}%` : '—'}</td>
                  <td>{d.sex_ratio != null ? d.sex_ratio : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Use this as an API</h2>
        <p>Fetch state or district Primary Census Abstract tables in JSON without an API key.</p>
        <pre>
          <code>curl &quot;https://india-census-2011-api.vercel.app/v1/states/27/districts&quot;</code>
        </pre>
        <p>
          <Link to="/docs">Read /v1/states &amp; /v1/districts documentation</Link>
        </p>
      </section>
    </div>
  );
}
