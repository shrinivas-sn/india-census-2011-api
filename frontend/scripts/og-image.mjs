import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(frontendDir, '..', 'data', 'census');
const meta = JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8'));
const india = JSON.parse(fs.readFileSync(path.join(dataDir, 'india.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const c = meta.counts || {};
const total = india.strata.total;
const fmt = (n) => Number(n).toLocaleString('en-IN');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F4F6F8;
        color: #111827;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 44px 52px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background: linear-gradient(180deg, #F4F6F8 0%, #E8EEF3 100%);
        border: 2px solid #D1DBE5;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1.5px solid #D1DBE5;
        padding-bottom: 18px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 22px;
        font-weight: 700;
        color: #111827;
      }
      .seal {
        padding: 6px 12px;
        border-radius: 5px;
        background: #1B3B6F;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #F4F6F8;
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .badge {
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 600;
        color: #0F6B66;
        border: 1.5px solid #0F6B66;
        padding: 6px 14px;
        border-radius: 4px;
        background: #FFFFFF;
      }
      .main {
        display: grid;
        grid-template-columns: 1.12fr 0.88fr;
        gap: 36px;
        align-items: center;
      }
      h1 {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 46px;
        line-height: 1.1;
        color: #111827;
        margin-bottom: 16px;
        letter-spacing: -0.015em;
      }
      p {
        font-size: 21px;
        line-height: 1.45;
        color: #4B5563;
      }
      .atlas-card {
        background: #FFFFFF;
        border: 1.5px solid #D1DBE5;
        border-top: 4px solid #1B3B6F;
        border-radius: 6px;
        padding: 22px 24px;
      }
      .atlas-title {
        font-family: Consolas, monospace;
        font-size: 13.5px;
        color: #1B3B6F;
        margin-bottom: 14px;
        font-weight: 700;
      }
      .atlas-row {
        display: flex;
        justify-content: space-between;
        padding: 9px 0;
        border-top: 1px solid #E4EAF0;
        font-size: 16.5px;
      }
      .atlas-row strong {
        font-family: Consolas, monospace;
        color: #111827;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1.5px solid #D1DBE5;
        padding-top: 16px;
        font-size: 15.5px;
        color: #4B5563;
      }
      .mono {
        font-family: Consolas, monospace;
        color: #1B3B6F;
        font-weight: 600;
      }
    </style>
  </head>
  <body>
    <div class="frame">
      <div class="top">
        <div class="brand">
          <span class="seal">PCA 2011</span>
          <span>India Census 2011 Demographics API</span>
        </div>
        <div class="badge">KEYLESS • CORS * • GODL-INDIA</div>
      </div>

      <div class="main">
        <div>
          <h1>Statistical Atlas of India&apos;s 2011 Census PCA</h1>
          <p>Query ${c.districts ?? 640} districts and ${c.states ?? 35} States/UTs across Total, Rural, and Urban strata with SHA-256 source provenance.</p>
        </div>

        <div class="atlas-card">
          <div class="atlas-title">GET /v1/meta • Census 2011 Primary Census Abstract</div>
          <div class="atlas-row"><span>India Population (Reconciled)</span><strong>${fmt(total.population.persons)}</strong></div>
          <div class="atlas-row"><span>States / UTs &amp; Districts</span><strong>${c.states ?? 35} / ${c.districts ?? 640}</strong></div>
          <div class="atlas-row"><span>Effective Literacy Rate</span><strong>${total.derived.effective_literacy_rate_pct}%</strong></div>
          <div class="atlas-row"><span>Overall Sex Ratio</span><strong>${total.derived.sex_ratio} F/1000M</strong></div>
          <div class="atlas-row"><span>PCA Indicators (Raw + Derived)</span><strong>${c.indicators ?? 91}</strong></div>
        </div>
      </div>

      <div class="footer">
        <span>Source: ORGI via data.gov.in (Catalogs 90296, 95694, 166243) • GODL-India</span>
        <span class="mono">/v1/districts • /v1/states • /v1/indicators</span>
      </div>
    </div>
  </body>
</html>`;

await fs.promises.mkdir(publicDir, { recursive: true });
await fs.promises.writeFile(tempHtml, html);

try {
  execFileSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${outPng}`,
      `file:///${tempHtml.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  const stat = await fs.promises.stat(outPng);
  console.log(`[og-image] Generated ${outPng} (${(stat.size / 1024).toFixed(1)} KB)`);
} finally {
  await fs.promises.rm(tempHtml, { force: true });
}
