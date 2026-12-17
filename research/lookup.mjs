// Research only, never part of the game. For every term in research/terms/*.txt, reads
// reference facts from Hebrew Wikipedia (lead summary), Wikidata (labels, descriptions and a
// few key statements) and Hebrew Wiktionary (definition lines), and writes them to
// out/results.jsonl. Read-only requests, a few workers, polite User-Agent, retries on 429.
// The facts are used to check clues written by hand; no source text is copied into the game.
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const UA = 'KrazyClueResearch/0.1 (https://github.com/NaorLevy27/Krazy; read-only fact checking)';
const WORKERS = 4;
const PROPS = {
  P31: 'מופע של', P279: 'תת־מחלקה של', P17: 'מדינה', P131: 'נמצא ב', P30: 'יבשת', P36: 'בירה',
  P19: 'מקום לידה', P20: 'מקום פטירה', P569: 'תאריך לידה', P570: 'תאריך פטירה', P106: 'עיסוק',
  P27: 'אזרחות', P50: 'מחבר', P170: 'יוצר', P57: 'במאי', P175: 'מבצע', P136: 'סוגה', P2044: 'גובה מעל פני הים',
  P2043: 'אורך', P2046: 'שטח', P1082: 'אוכלוסייה', P403: 'נשפך אל', P885: 'מקור הנהר', P4552: 'רכס',
  P800: 'יצירה בולטת', P166: 'פרס', P361: 'חלק מ', P138: 'נקרא על שם', P571: 'הקמה', P140: 'דת',
  P26: 'בן זוג', P22: 'אב', P25: 'אם', P40: 'ילד', P3373: 'אח', P206: 'שוכן לחוף', P610: 'הנקודה הגבוהה',
  P1376: 'בירה של', P150: 'מחולק ל', P39: 'תפקיד', P101: 'תחום', P921: 'נושא', P577: 'תאריך פרסום',
  P495: 'ארץ מוצא', P407: 'שפה', P86: 'מלחין', P135: 'זרם', P2067: 'מסה', P274: 'נוסחה כימית',
  P1086: 'מספר אטומי', P246: 'סמל כימי', P171: 'טקסון אב', P225: 'שם מדעי', P1843: 'שם עממי',
  P551: 'מקום מגורים', P119: 'מקום קבורה', P61: 'מגלה', P575: 'תאריך גילוי', P937: 'מקום עבודה', P793: 'אירוע משמעותי', P1344: 'השתתף ב',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, 'api-user-agent': UA } });
      if (res.status === 429 || res.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      if (res.status === 404) return null;
      return await res.json();
    } catch { await sleep(1000 * (i + 1)); }
  }
  return { error: 'failed' };
}
const enc = encodeURIComponent;

async function wikipedia(term) {
  const j = await getJson(`https://he.wikipedia.org/api/rest_v1/page/summary/${enc(term.replace(/ /g, '_'))}`);
  if (!j || j.error || !j.extract) return null;
  return { title: j.title, type: j.type, description: j.description ?? null, extract: j.extract.slice(0, 700), qid: j.wikibase_item ?? null };
}
async function wikidataSearch(term) {
  const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${enc(term)}&language=he&uselang=he&limit=3&format=json&maxlag=5`);
  return (j?.search ?? []).map((e) => ({ id: e.id, label: e.label, description: e.description ?? null }));
}
async function wiktionary(term) {
  const j = await getJson(`https://he.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${enc(term)}`);
  const page = Object.values(j?.query?.pages ?? {})[0];
  const text = page?.revisions?.[0]?.slots?.main?.['*'];
  if (!text) return null;
  const lines = text.split('\n');
  const defs = lines.filter((l) => /^#[^:*]/.test(l)).map((l) => l.replace(/^#+\s*/, '').trim()).slice(0, 12);
  const heads = lines.filter((l) => /^==[^=]/.test(l)).map((l) => l.replace(/=/g, '').trim()).slice(0, 6);
  const syn = [];
  let inSyn = false;
  for (const l of lines) {
    if (/^=+\s*מילים נרדפות/.test(l)) { inSyn = true; continue; }
    if (/^=/.test(l)) inSyn = false;
    else if (inSyn && l.trim().startsWith('*')) syn.push(l.replace(/^\*+\s*/, '').trim());
  }
  return { title: page.title, heads, defs, synonyms: syn.slice(0, 10) };
}

async function entities(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join('|')}&props=labels|descriptions|aliases|claims&languages=he|en&format=json&maxlag=5`);
    Object.assign(out, j?.entities ?? {});
    await sleep(300);
  }
  return out;
}
async function labels(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join('|')}&props=labels&languages=he|en&format=json&maxlag=5`);
    for (const [id, e] of Object.entries(j?.entities ?? {})) out[id] = e.labels?.he?.value ?? e.labels?.en?.value ?? id;
    await sleep(300);
  }
  return out;
}
function claimValue(snak) {
  const v = snak?.datavalue?.value;
  if (v == null) return null;
  if (typeof v === 'string') return v;
  if (v.id) return { q: v.id };
  if (v.time) return v.time.replace(/^\+/, '').replace(/T.*/, '').replace(/-00-00$|-00$/, '');
  if (v.amount) return `${v.amount.replace(/^\+/, '')}${v.unit && v.unit !== '1' ? ' ' + v.unit.split('/').pop() : ''}`;
  if (v.text) return v.text;
  return null;
}

const dir = new URL('./terms/', import.meta.url);
// research/terms/ACTIVE names the term files to look up this run (one per line); all when absent.
let active = null;
try { active = readFileSync(new URL('ACTIVE', dir), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean); } catch {}
const terms = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.txt') && (!active || active.includes(f))).flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)))];
console.log(`terms: ${terms.length}`);

const rows = new Array(terms.length);
let next = 0;
async function worker() {
  while (next < terms.length) {
    const i = next++;
    const term = terms[i];
    if (/^Q\d+$/.test(term)) { rows[i] = { term, wikipedia: null, wiktionary: null, search: [], qid: term }; continue; }
    const [wp, wikt] = await Promise.all([wikipedia(term), wiktionary(term)]);
    const search = wp?.qid ? [] : await wikidataSearch(term);
    rows[i] = { term, wikipedia: wp, wiktionary: wikt, search, qid: wp?.qid ?? search[0]?.id ?? null };
    if (i % 100 === 0) console.log(`${i}/${terms.length} ${term}`);
    await sleep(150);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));

const qids = [...new Set(rows.map((r) => r.qid).filter(Boolean))];
console.log(`entities: ${qids.length}`);
const ents = await entities(qids);
const valueIds = new Set();
const picked = {};
for (const [id, e] of Object.entries(ents)) {
  const claims = {};
  for (const [p, name] of Object.entries(PROPS)) {
    const vals = (e.claims?.[p] ?? []).filter((c) => c.rank !== 'deprecated').map((c) => claimValue(c.mainsnak)).filter((v) => v != null).slice(0, 6);
    if (vals.length) { claims[name] = vals; for (const v of vals) if (v?.q) valueIds.add(v.q); }
  }
  picked[id] = {
    label: e.labels?.he?.value ?? null, labelEn: e.labels?.en?.value ?? null,
    description: e.descriptions?.he?.value ?? null, descriptionEn: e.descriptions?.en?.value ?? null,
    aliases: (e.aliases?.he ?? []).map((a) => a.value).slice(0, 8), claims,
  };
}
console.log(`value labels: ${valueIds.size}`);
const names = await labels([...valueIds]);
for (const p of Object.values(picked)) for (const k of Object.keys(p.claims)) p.claims[k] = p.claims[k].map((v) => (v?.q ? names[v.q] ?? v.q : v));

mkdirSync('out', { recursive: true });
writeFileSync('out/results.jsonl', rows.map((r) => JSON.stringify({ ...r, wikidata: r.qid ? picked[r.qid] ?? null : null })).join('\n') + '\n');
const found = (k) => rows.filter((r) => r[k]).length;
console.log(`done: wikipedia ${found('wikipedia')}, wiktionary ${found('wiktionary')}, wikidata ${rows.filter((r) => r.qid).length} of ${rows.length}`);
