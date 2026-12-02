import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const names = { ps5: 'PS5', playstation5: 'PS5', xboxseriesx: 'Xbox Series', switch2: 'Switch 2' };
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const dayOf = value => value ? new Date(value * 1000).toISOString().slice(0, 10) : null;
export function normalize(mod) {
  const tags = (mod.tags || []).map(tag => tag.name);
  const consoleFiles = (mod.platforms || []).filter(p => names[String(p.platform).toLowerCase()] && Number(p.modfile_live) > 0).map(p => [names[String(p.platform).toLowerCase()], p.modfile_live]).sort((a,b) => a[0].localeCompare(b[0]));
  const platforms = [...new Set(consoleFiles.map(p => p[0]))];
  if (!platforms.length && !tags.some(t => t.toLowerCase() === 'available on consoles')) return null;
  return {
    id: mod.id, title: mod.name, author: mod.submitted_by?.username || 'Unknown creator',
    summary: mod.summary || '', url: `https://mod.io/g/cyberpunk-2077/m/${mod.name_id}`,
    publishedAt: dayOf(mod.date_live), platforms,
    image: mod.logo?.thumb_640x360 || mod.logo?.thumb_320x180 || null,
    category: tags.find(t => !['Available on Consoles','English'].includes(t)) || 'Other',
    fingerprint: hash(consoleFiles)
  };
}
export function mergeSnapshot(previous, current, now) {
  const date = now.slice(0, 10);
  const baseline = !previous || previous.mode !== 'tracked';
  const old = new Map((baseline ? [] : previous.mods).map(m => [m.id, m]));
  const days = baseline ? [] : structuredClone(previous.days);
  let day = days.find(d => d.date === date);
  if (!day) { day = { date, ...(baseline ? { baseline: true } : {}), new: [], updated: [] }; }
  for (const mod of current) {
    const before = old.get(mod.id);
    if ((baseline || !before || before.available === false) && !day.new.includes(mod.id)) day.new.push(mod.id);
    if (!baseline && before && before.available !== false && before.fingerprint !== mod.fingerprint && !day.updated.includes(mod.id) && !day.new.includes(mod.id)) day.updated.push(mod.id);
  }
  if (!days.includes(day) && (baseline || day.new.length || day.updated.length)) days.push(day);
  // Retain removed listings for historical event references, marking current availability.
  const active = new Set(current.map(m => m.id));
  const mods = [...current.map(m => ({ ...m, available: true })), ...[...old.values()].filter(m => !active.has(m.id)).map(m => ({ ...m, available: false }))];
  return { checkedAt: now, mode: 'tracked', sourceNote: 'Console catalog checked through the mod.io API. New and updated dates are first observed UTC dates, not guaranteed release dates. The first successful check is a baseline.', mods, days: days.sort((a,b) => b.date.localeCompare(a.date)) };
}
async function api(endpoint, query, key, platform) {
  const url = new URL(`https://api.mod.io/v1/${endpoint}`);
  url.search = new URLSearchParams({ ...query, api_key: key });
  const response = await fetch(url, { signal: AbortSignal.timeout(30000), headers: platform ? { 'X-Modio-Platform': platform } : {} });
  if (!response.ok) throw new Error(`mod.io request failed: HTTP ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body.data)) throw new Error('Unexpected mod.io response; retaining previous data.');
  return body;
}
async function main() {
  const key = process.env.MODIO_API_KEY;
  if (!key) throw new Error('Set MODIO_API_KEY to your own read-only mod.io API key. No data changed.');
  const games = await api('games', { name_id: 'cyberpunk-2077' }, key);
  const game = games.data.find(g => g.name_id === 'cyberpunk-2077');
  if (!game) throw new Error('Cyberpunk 2077 game ID could not be resolved.');
  const byId = new Map();
  // Query each console explicitly: an omitted platform header can default to Windows.
  for (const platform of ['ps5', 'xboxseriesx', 'switch2']) {
    for (let offset = 0; ; ) {
      const page = await api(`games/${game.id}/mods`, { _limit: '100', _offset: String(offset), _sort: 'id' }, key, platform);
      for (const mod of page.data) {
        const existing = byId.get(mod.id);
        const files = new Map([...(existing?.platforms || []), ...(mod.platforms || [])].map(p => [p.platform, p]));
        byId.set(mod.id, { ...mod, platforms: [...files.values()] });
      }
      offset += page.data.length;
      if (offset >= page.result_total) break;
      if (!page.data.length) throw new Error('Incomplete pagination; retaining previous data.');
    }
  }
  const raw = [...byId.values()];
  const current = raw.map(normalize).filter(Boolean);
  if (!current.length) throw new Error('No console listings returned; retaining previous data.');
  let previous = null;
  try { previous = JSON.parse(await readFile(path.join(root, 'dist/data.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const now = new Date().toISOString();
  const result = mergeSnapshot(previous, current, now);
  await mkdir(path.join(root, 'snapshots'), { recursive: true });
  await writeFile(path.join(root, `snapshots/${now.slice(0,10)}.json`), JSON.stringify({ checkedAt: now, mods: current }, null, 2) + '\n');
  await writeFile(path.join(root, 'dist/data.json.tmp'), JSON.stringify(result, null, 2) + '\n');
  await rename(path.join(root, 'dist/data.json.tmp'), path.join(root, 'dist/data.json'));
  console.log(`Checked ${current.length} console listings. ${previous?.mode === 'tracked' ? 'Daily changes recorded.' : 'Initial baseline recorded; no historical releases inferred.'}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
