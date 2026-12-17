// Research only. For each line "title<TAB>answer<TAB>clue" in research/verify/*.txt, fetches the
// full plain text of the Hebrew Wikipedia article and reports which words of the clue (and the
// answer) appear in it, with a short snippet around each, so a clue's fact can be checked
// against the whole article and not just its first lines. Writes out/verify.jsonl.
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const UA = 'KrazyClueResearch/0.1 (https://github.com/NaorLevy27/Krazy; read-only fact checking)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => s.replace(/[\u0591-\u05C7]/g, '').replace(/[״"׳']/g, '');
const STOP = new Set(['של', 'את', 'על', 'עם', 'או', 'גם', 'כמו', 'למשל', 'בלשון', 'לפי', 'מן', 'עד', 'אל', 'כי', 'בו', 'בה', 'לו', 'לה', 'שם', 'זה', 'זו', 'היה', 'הייתה', 'ר״ת', 'רת']);
const forms = (w) => { const out = new Set([w]); let x = w; for (let i = 0; i < 2 && x.length > 3 && 'הובלמשכ'.includes(x[0]); i++) { x = x.slice(1); out.add(x); } return [...out]; };

async function article(title, depth = 0) {
  const url = `https://he.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(title.replace(/^\?/, ''))}`;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (res.status === 429 || res.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      const j = await res.json();
      const p = Object.values(j?.query?.pages ?? {})[0];
      if (p?.extract) return { title: p.title, text: strip(p.extract) };
      if (depth > 0) return null;
      if (!title.startsWith('?')) return article('?' + title, 0);
      const q = await fetch(`https://he.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&srsearch=${encodeURIComponent(title.slice(1))}`, { headers: { 'user-agent': UA } }).then((r) => r.json()).catch(() => null);
      const t = q?.query?.search?.[0]?.title;
      return t ? article(t, 1) : null;
    } catch { await sleep(1000 * (i + 1)); }
  }
  return null;
}

const dir = new URL('./verify/', import.meta.url);
const active = (() => { try { return readFileSync(new URL('ACTIVE', dir), 'utf8').split(/\s+/).filter(Boolean); } catch { return null; } })();
const lines = readdirSync(dir).filter((f) => f.endsWith('.txt') && (!active || active.includes(f))).flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n')).map((l) => l.split('\t')).filter((p) => p.length >= 3);
const cache = new Map();
const out = [];
for (const [title, answer, clue] of lines) {
  if (!cache.has(title)) { cache.set(title, await article(title)); await sleep(200); }
  const a = cache.get(title);
  if (!a) { out.push({ title, answer, clue, found: false }); continue; }
  const words = strip(clue).split(/[\s,־()\-–]+/).filter((w) => w.length > 1 && !STOP.has(w));
  const hits = {};
  for (const w of [...words, strip(answer).replace(/ /g, '')]) {
    const f = forms(w).find((x) => a.text.includes(x));
    if (f) { const i = a.text.indexOf(f); hits[w] = a.text.slice(Math.max(0, i - 60), i + 80).replace(/\s+/g, ' '); }
  }
  out.push({ title, resolved: a.title, answer, clue, found: true, words: words.length, matched: Object.keys(hits).filter((k) => words.includes(k)).length, hits });
}
mkdirSync('out/texts', { recursive: true });
for (const [t, a] of cache) if (a) writeFileSync(`out/texts/${t.replace(/[\/?"]/g, '_')}.txt`, `${a.title}\n\n${a.text}`);
writeFileSync('out/verify.jsonl', out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(`checked ${out.length}, articles found ${out.filter((o) => o.found).length}`);
