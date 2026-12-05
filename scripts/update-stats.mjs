// Collects real install numbers and writes them to prototype/files/stats.json.
//   Android: the install count Google Play embeds in the public listing (behind the rounded "1K+").
//   Windows: download counts of the installer assets on GitHub Releases.
//   Active users (last 30 days) and countries: the app's Firebase Analytics (GA4 Data API), when
//   GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT (the service account's JSON key) are set. Skipped otherwise.
// Run daily by .github/workflows/stats.yml. Node 18+, no dependencies.
// rating (and activeUsers/countries when analytics isn't configured) are preserved from the existing file.
import { readFile, writeFile } from 'node:fs/promises';
import { createSign } from 'node:crypto';

const PLAY_ID = 'com.eazycam.app';
const REPO = 'eazycam/home';
const OUT = new URL('../prototype/files/stats.json', import.meta.url);

async function playInstalls() {
  const res = await fetch(`https://play.google.com/store/apps/details?id=${PLAY_ID}&hl=en&gl=US`, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`Play listing: HTTP ${res.status}`);
  // Listing data contains e.g. "1,000+",1000,3297,"1K+" -> [label, min, actual, short]
  const m = (await res.text()).match(/"[\d,]+\+",(\d+),(\d+),"[\dKMB.]+\+"/);
  if (!m) throw new Error('Play listing: install count not found');
  return Number(m[2]);
}

async function windowsDownloads() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`, { headers: { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) } });
  if (!res.ok) throw new Error(`GitHub releases: HTTP ${res.status}`);
  return (await res.json()).flatMap(r => r.assets).filter(a => /\.(exe|msi|zip)$/i.test(a.name)).reduce((n, a) => n + a.download_count, 0);
}

// Service-account login: sign a JWT, swap it for an access token. No SDK needed.
async function googleToken(key, scope) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }) });
  if (!res.ok) throw new Error(`Google token: HTTP ${res.status}`);
  return (await res.json()).access_token;
}

async function analytics() {
  const { GA4_PROPERTY_ID: property, GA4_SERVICE_ACCOUNT: keyJson } = process.env;
  if (!property || !keyJson) return {};
  const token = await googleToken(JSON.parse(keyJson), 'https://www.googleapis.com/auth/analytics.readonly');
  const report = body => fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }], ...body }) })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(`GA4: HTTP ${r.status}`)));
  const [users, byCountry] = await Promise.all([
    report({ metrics: [{ name: 'activeUsers' }] }),
    report({ dimensions: [{ name: 'country' }], metrics: [{ name: 'activeUsers' }], limit: 300 }),
  ]);
  return {
    activeUsers: Number(users.rows?.[0]?.metricValues?.[0]?.value ?? 0),
    countries: (byCountry.rows || []).filter(r => r.dimensionValues[0].value !== '(not set)').length,
  };
}

// Fields this script doesn't collect (rating, activeUsers, countries) are kept as they are in the file.
const previous = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const [android, windows, usage] = await Promise.all([playInstalls(), windowsDownloads(), analytics()]);
const stats = { ...previous, ...usage, android, windows, total: android + windows, updatedAt: new Date().toISOString() };
await writeFile(OUT, JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
