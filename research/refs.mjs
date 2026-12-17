// Research only. Fetches the Hebrew text of every source reference in research/refs/*.txt
// (one Sefaria reference per line, e.g. "Genesis 4:17", "Mishnah Pesachim 1:1", "Eruvin 65a"),
// so a clue that quotes the Bible or the Mishnah can be checked against the text itself.
// Writes out/refs.jsonl. Read-only, one request at a time.
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const UA = 'KrazyClueResearch/0.1 (https://github.com/NaorLevy27/Krazy; read-only fact checking)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s).replace(/<[^>]+>/g, '').replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3\u05C6]/g, '').replace(/&nbsp;|&thinsp;/g, ' ').trim();
const flat = (t) => (Array.isArray(t) ? t.flat(Infinity).map(strip).join(' / ') : strip(t));

async function text(ref) {
  const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref.replace(/ /g, '_'))}?version=hebrew&return_format=text_only`;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (res.status === 429 || res.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      const j = await res.json();
      const v = j.versions?.[0];
      if (!v) return { ref, error: j.error ?? `status ${res.status}` };
      return { ref, he: j.heRef ?? null, text: flat(v.text).slice(0, 12000) };
    } catch (e) { await sleep(1000 * (i + 1)); }
  }
  return { ref, error: 'failed' };
}

const dir = new URL('./refs/', import.meta.url);
const refs = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.txt')).flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))))];
console.log(`refs: ${refs.length}`);
const out = [];
for (const r of refs) { out.push(await text(r)); await sleep(250); }
mkdirSync('out', { recursive: true });
writeFileSync('out/refs.jsonl', out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(`done: ${out.filter((o) => o.text).length} of ${out.length} found`);
