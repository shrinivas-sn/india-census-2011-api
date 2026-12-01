import React, { useEffect, useRef, useState } from 'react';
import CodeSnippet from '../components/CodeSnippet.jsx';
import CustomSelect from '../components/CustomSelect.jsx';
import JsonViewer from '../components/JsonViewer.jsx';
import { useOrigin } from '../lib/site.jsx';

const ENDPOINT_PRESETS = [
  { value: '/v1/districts/521', label: 'GET /v1/districts/:code (521 Pune)' },
  { value: '/v1/districts/272', label: 'GET /v1/districts/:code (272 Senapati reconciled)' },
  { value: '/v1/districts/094', label: 'GET /v1/districts/:code (094 New Delhi — 100% Urban null rural)' },
  {
    value: '/v1/districts?state=27&sort_by=population&order=desc&limit=10',
    label: 'GET /v1/districts?state=27&sort_by=population&order=desc',
  },
  {
    value: '/v1/districts?urbanization=100_percent_rural',
    label: 'GET /v1/districts?urbanization=100_percent_rural',
  },
  { value: '/v1/states', label: 'GET /v1/states (All 35 States/UTs)' },
  { value: '/v1/states/14', label: 'GET /v1/states/14 (Manipur reconciled)' },
  { value: '/v1/states/27/districts?limit=10', label: 'GET /v1/states/27/districts (Maharashtra)' },
  { value: '/v1/indicators?kind=derived', label: 'GET /v1/indicators?kind=derived (6 formulas)' },
  { value: '/v1/sources?catalog_id=166243', label: 'GET /v1/sources?catalog_id=166243 (Senapati CDB)' },
  { value: '/v1/meta', label: 'GET /v1/meta (National totals & scope)' },
  { value: '/health', label: 'GET /health' },
];

function sanitizeRelativePath(raw) {
  return `/${String(raw || '').trim().replace(/^\/+/, '')}`;
}

export default function PlaygroundPage() {
  const origin = useOrigin();
  const [selectedPreset, setSelectedPreset] = useState(ENDPOINT_PRESETS[0].value);
  const [pathInput, setPathInput] = useState(ENDPOINT_PRESETS[0].value);
  const [loading, setLoading] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);
  const reqCtrlRef = useRef(null);

  const runRequest = async (targetPath) => {
    const cleanPath = sanitizeRelativePath(targetPath);
    if (reqCtrlRef.current) reqCtrlRef.current.abort();
    const ctrl = new AbortController();
    reqCtrlRef.current = ctrl;

    setLoading(true);
    setErrorMsg('');
    const t0 = performance.now();
    try {
      const res = await fetch(cleanPath, { signal: ctrl.signal });
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      setStatusLine(`HTTP ${res.status} • ${elapsed} ms`);
      try {
        setPayload(JSON.parse(text));
      } catch {
        setPayload({
          non_json_response: true,
          status: res.status,
          content_type: res.headers.get('content-type'),
          body_preview: text.slice(0, 500),
        });
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorMsg(err.message || 'Request failed.');
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    runRequest(pathInput);
    return () => {
      if (reqCtrlRef.current) reqCtrlRef.current.abort();
    };
  }, []);

  const handlePresetChange = (val) => {
    setSelectedPreset(val);
    setPathInput(val);
    runRequest(val);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = sanitizeRelativePath(pathInput);
    setPathInput(clean);
    runRequest(clean);
  };

  const fullUrl = `${origin}${sanitizeRelativePath(pathInput)}`;

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Execute live keyless GET requests against the India Census 2011 Demographics API and inspect the exact JSON
          envelope.
        </p>
      </div>

      <form className="playground-form" onSubmit={handleSubmit}>
        <CustomSelect
          id="pg-preset"
          label="Endpoint Preset"
          value={selectedPreset}
          onChange={handlePresetChange}
          options={ENDPOINT_PRESETS}
          allowEmpty={false}
          ariaLabel="Endpoint preset"
        />
        <div className="input-wrap grow">
          <label className="field-label" htmlFor="pg-path">
            Request Path
          </label>
          <input
            id="pg-path"
            type="text"
            className="text-input mono-input"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
          />
        </div>
        <div className="pg-btn-wrap">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Running…' : 'Send Request'}
          </button>
        </div>
      </form>

      {statusLine ? <p className="mono-status">{statusLine}</p> : null}
      {errorMsg ? (
        <div className="alert-banner alert-warn" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <div className="playground-outputs">
        <CodeSnippet code={`curl "${fullUrl}"`} language="curl" label="cURL" />
        <JsonViewer data={payload ?? { info: 'Run a request to view the JSON response.' }} title="Response Payload" />
      </div>
    </div>
  );
}
