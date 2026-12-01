import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE_SPECS, buildDataset } from './lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USER_AGENT = 'india-census-2011-api-ingest/1.0';

async function fetchWithRetry(url, options = {}, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: { 'User-Agent': USER_AGENT, Connection: 'close', ...(options.headers || {}) },
      });
      if (!res.ok && res.status >= 500 && i < attempts - 1) {
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        // real-data-gate: allow retry backoff on transient network reset
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

function findPython() {
  if (process.env.PYTHON_BIN && fs.existsSync(process.env.PYTHON_BIN)) return process.env.PYTHON_BIN;
  const candidates = [
    path.join(rootDir, 'ingest', '.venv', 'Scripts', 'python.exe'),
    path.join(rootDir, 'ingest', '.venv', 'bin', 'python'),
    path.join(rootDir, '.venv', 'Scripts', 'python.exe'),
    path.join(rootDir, '.venv', 'bin', 'python'),
    'C:\\Users\\Dell\\.gemini\\antigravity-cli\\brain\\6a964d30-f182-4f46-8e62-2ee8ece15eab\\scratch\\.venv\\Scripts\\python.exe',
    'python',
    'python3',
  ];
  for (const c of candidates) {
    if (c.includes(path.sep) ? fs.existsSync(c) : true) {
      try {
        execFileSync(c, ['-c', 'import xlrd'], { stdio: 'pipe' });
        return c;
      } catch {
        // try next
      }
    }
  }
  throw new Error('No Python interpreter with xlrd installed found. Set PYTHON_BIN or install ingest/requirements.txt.');
}

function parseArgs(argv) {
  const out = {
    rawDir: null,
    outDir: path.join(rootDir, 'data', 'census'),
    checkOnly: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw-dir' && argv[i + 1]) out.rawDir = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) out.outDir = path.resolve(argv[++i]);
    else if (argv[i] === '--check-only') out.checkOnly = true;
  }
  return out;
}

async function resolveSources(rawDir) {
  const targetDir = rawDir || path.join(rootDir, 'ingest', 'raw');
  fs.mkdirSync(targetDir, { recursive: true });

  const manifests = {};
  if (rawDir) {
    for (const spec of SOURCE_SPECS) {
      const fpath = path.join(rawDir, spec.filename);
      if (!fs.existsSync(fpath)) {
        throw new Error(`Missing ${spec.filename} in --raw-dir ${rawDir}`);
      }
      const buf = fs.readFileSync(fpath);
      manifests[spec.filename] = {
        download_url: spec.download_url,
        bytes: buf.length,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      };
    }
    return { rawDir: targetDir, manifests };
  }

  for (const spec of SOURCE_SPECS) {
    const res = await fetchWithRetry(spec.download_url);
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${spec.download_url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(path.join(targetDir, spec.filename), buf);
    manifests[spec.filename] = {
      download_url: spec.download_url,
      bytes: buf.length,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      last_modified: res.headers.get('last-modified') || null,
      etag: res.headers.get('etag') || null,
    };
  }

  fs.writeFileSync(
    path.join(targetDir, 'manifest.json'),
    `${JSON.stringify({ fetched_at: new Date().toISOString(), files: manifests }, null, 2)}\n`,
    'utf8',
  );
  return { rawDir: targetDir, manifests };
}

async function checkOnly(outDir) {
  const sourcesPath = path.join(outDir, 'sources.json');
  const existing = fs.existsSync(sourcesPath) ? JSON.parse(fs.readFileSync(sourcesPath, 'utf8')) : [];
  const byId = new Map(existing.map((s) => [s.id, s]));

  const checks = [];
  let unchanged = existing.length === SOURCE_SPECS.length;
  for (const spec of SOURCE_SPECS) {
    const head = await fetchWithRetry(spec.download_url, { method: 'HEAD' });
    if (!head.ok) throw new Error(`HEAD ${spec.download_url} returned HTTP ${head.status}`);
    const contentLength = head.headers.get('content-length');
    const remoteBytes = contentLength ? Number.parseInt(contentLength, 10) : null;
    const prev = byId.get(spec.id);
    const same = Boolean(prev) && (remoteBytes === null || prev.bytes === remoteBytes);
    if (!same) unchanged = false;
    checks.push({
      id: spec.id,
      url: spec.download_url,
      status: head.status,
      remote_bytes: remoteBytes,
      unchanged: same,
    });
  }
  console.log(JSON.stringify({ unchanged, total: checks.length, checks }, null, 2));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.checkOnly) {
    await checkOnly(args.outDir);
    return;
  }

  const { rawDir, manifests } = await resolveSources(args.rawDir);
  const python = findPython();
  const parserScript = path.join(rootDir, 'ingest', 'parse_census_xls.py');
  const tmpJson = path.join(rootDir, 'ingest', `.tmp-census-${process.pid}.json`);

  let parsed;
  try {
    execFileSync(python, [parserScript, rawDir, tmpJson], { stdio: 'inherit' });
    parsed = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
  } finally {
    fs.rmSync(tmpJson, { force: true });
  }

  const fetchedAt = new Date().toISOString();
  const dataset = buildDataset({ parsed, fileManifests: manifests, fetchedAt });

  fs.mkdirSync(args.outDir, { recursive: true });
  const writeJson = (name, value) =>
    fs.writeFileSync(path.join(args.outDir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');

  writeJson('india.json', dataset.india);
  writeJson('states.json', dataset.states);
  writeJson('districts.json', dataset.districts);
  writeJson('indicators.json', dataset.indicators);
  writeJson('sources.json', dataset.sources);
  writeJson('meta.json', dataset.meta);

  console.log('[ingest] Wrote Census 2011 dataset:', JSON.stringify(dataset.meta.counts));
}

main().catch((err) => {
  console.error('[ingest] Failed:', err);
  process.exit(1);
});
