// Collects real install numbers and writes them to prototype/files/stats.json.
//   Android: the install count Google Play embeds in the public listing (behind the rounded "1K+").
//   Windows: download counts of the installer assets on GitHub Releases.
// Run daily by .github/workflows/stats.yml. Node 18+, no dependencies.
// rating, activeUsers and countries in the same file are set separately and preserved here.
import { readFile, writeFile } from 'node:fs/promises';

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

// Fields this script doesn't collect (rating, activeUsers, countries) are kept as they are in the file.
const previous = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const [android, windows] = await Promise.all([playInstalls(), windowsDownloads()]);
const stats = { ...previous, android, windows, total: android + windows, updatedAt: new Date().toISOString() };
await writeFile(OUT, JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
