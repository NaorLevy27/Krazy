import { ANSWERS, bearing, byId, CASPIAN_ONLY, ENCLAVED_BY, FEATURES_OF, LANDLOCKED, regionKeyOf, SEAS_OF, SHARED_ISLANDS, type Feature, type RegionKey, type Sea } from '@krazy/geo';
import { describe, expect, it } from 'vitest';
import { bordle } from './index';
import { bordleHint, hintFocus, namesAny } from './hints';

const sector = (deg: number) => Math.round(deg / 45) % 8;
const he = (id: string) => byId.get(id)!.he;

/** Every puzzle, at three moments: nothing found, about half found, all but one found. */
function states() {
  const out: { t: string; found: string[] }[] = [];
  for (const c of ANSWERS) {
    const n = c.neighbors;
    if (!n.length) continue;
    out.push({ t: c.id, found: [] });
    if (n.length > 2) out.push({ t: c.id, found: n.slice(0, Math.floor(n.length / 2)) });
    if (n.length > 1) out.push({ t: c.id, found: [...n].sort((a, b) => byId.get(b)!.area - byId.get(a)!.area).slice(0, n.length - 1) });
  }
  return out;
}

/** Re-checks the fact a hint claims against the data, independently of how it was chosen. */
function holds(key: string, t: string, focus: string, found: readonly string[]): boolean {
  const m = byId.get(focus)!, c = byId.get(t)!;
  const [kind, arg = ''] = key.split(':');
  switch (kind) {
    case 'dir': return sector(bearing(c, m)) === Number(arg);
    case 'region': return regionKeyOf(focus) === (arg as RegionKey);
    case 'sea': return (SEAS_OF.get(focus) ?? []).includes(arg as Sea);
    case 'seas': return arg.split(',').every((s) => (SEAS_OF.get(focus) ?? []).includes(s as Sea));
    case 'landlocked': return LANDLOCKED.has(focus) && !CASPIAN_ONLY.has(focus);
    case 'caspian-only': return CASPIAN_ONLY.has(focus);
    case 'feature': return (FEATURES_OF.get(focus) ?? []).includes(arg as Feature);
    case 'enclave': return ENCLAVED_BY[focus] === t;
    case 'touches': return m.neighbors.includes(arg) && found.includes(arg);
    case 'between': return arg.split(',').every((id) => m.neighbors.includes(id) && found.includes(id));
    case 'beyond': return m.neighbors.includes(arg) && arg !== t && !c.neighbors.includes(arg);
    case 'count': return m.neighbors.length === Number(arg);
    case 'smallest': case 'largest': {
      const near = c.neighbors.map((id) => byId.get(id)!).sort((a, b) => a.area - b.area);
      return (kind === 'smallest' ? near[0] : near[near.length - 1])!.id === focus;
    }
    case 'island': return (SHARED_ISLANDS[arg]?.ids ?? []).includes(focus) && (SHARED_ISLANDS[arg]?.ids ?? []).includes(t);
    case 'letter': return [...m.he].find((ch) => /[א-ת]/.test(ch)) === arg;
    default: return false;
  }
}

const VAGUE = ['בגודל בינוני', 'גדולה מאוד', 'יש לה כמה שכנות', 'undefined', 'null', 'NaN'];

describe('bordle hints', () => {
  const all = states();

  it('spots a name only as a word of its own', () => {
    const gr = [byId.get('300')!];
    expect(namesAny('כיוון ראשון: שם', 'טורקיה', gr)).toBe(false);
    expect(namesAny('היא גובלת ביוון.', 'טורקיה', gr)).toBe(true);
    expect(namesAny('השכנה של דרום סודאן', 'דרום סודאן', [byId.get('729')!])).toBe(false);
  });

  it('covers every puzzle', () => {
    expect(all.length).toBeGreaterThan(300);
  });

  it('is always about a neighbour that is still missing, and every fact is true', () => {
    const bad: string[] = [];
    for (const { t, found } of all)
      for (let lv = 0; lv < 4; lv++) {
        const h = bordleHint({ answer: t, found, wrong: [] }, lv)!;
        if (!byId.get(t)!.neighbors.includes(h.focus) || found.includes(h.focus)) bad.push(`${he(t)} ${lv}: focus ${he(h.focus)}`);
        if (!holds(h.key, t, h.focus, found)) bad.push(`${he(t)} ${lv}: ${h.key} is false for ${he(h.focus)}`);
      }
    expect(bad).toEqual([]);
  });

  it('never names a missing neighbour, and never describes a found one as missing', () => {
    const bad: string[] = [];
    for (const { t, found } of all) {
      const missing = byId.get(t)!.neighbors.filter((id) => !found.includes(id));
      for (let lv = 0; lv < 4; lv++) {
        const h = bordleHint({ answer: t, found, wrong: [] }, lv)!;
        if (namesAny(h.text, he(t), missing.map((id) => byId.get(id)!))) bad.push(`${he(t)} ${lv}: names a missing neighbour: ${h.text}`);
        if (found.includes(h.focus)) bad.push(`${he(t)} ${lv}: about found ${he(h.focus)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('climbs: three different facts, then the letters, never the same clue twice', () => {
    const bad: string[] = [];
    for (const { t, found } of all) {
      const keys = [0, 1, 2, 3].map((lv) => bordleHint({ answer: t, found, wrong: [] }, lv)!.key);
      if (new Set(keys).size !== 4) bad.push(`${he(t)} [${found.length}]: ${keys.join(' | ')}`);
      if (!keys[3]!.startsWith('letter:')) bad.push(`${he(t)}: last step ${keys[3]}`);
    }
    // Only a puzzle with almost nothing to say may repeat (none today).
    expect(bad).toEqual([]);
  });

  it('every clue before the letters narrows the field', () => {
    for (const { t, found } of all)
      for (let lv = 0; lv < 3; lv++) expect(bordleHint({ answer: t, found, wrong: [] }, lv)!.narrows, `${he(t)} ${lv}`).toBeGreaterThan(0);
  });

  it('reads as finished Hebrew: no vague filler, no placeholders, one sentence end', () => {
    const bad: string[] = [];
    for (const { t, found } of all)
      for (let lv = 0; lv < 4; lv++) {
        const { text } = bordleHint({ answer: t, found, wrong: [] }, lv)!;
        if (VAGUE.some((v) => text.includes(v)) || /\s{2}/.test(text) || !text.endsWith('.') || /[a-z]/i.test(text)) bad.push(text);
        if (/להה|בהה|לה(?=רפובליקה|וותיקן|פיליפינים|איים)/.test(text)) bad.push(`article: ${text}`);
      }
    expect(bad).toEqual([]);
  });

  it('follows her progress: found neighbours change the hint', () => {
    // Spain: Andorra is the one the hints are about; once France is found, they lean on it.
    const before = bordleHint({ answer: '724', found: [], wrong: [] }, 2)!;
    const after = bordleHint({ answer: '724', found: ['250'], wrong: [] }, 2)!;
    expect(before.focus).toBe('020');
    expect(after.focus).toBe('020');
    expect(after.key).toBe('touches:250');
  });

  it('wrong guesses leave the field of candidates', () => {
    const a = bordleHint({ answer: '724', found: ['250', '620'], wrong: [] }, 0)!;
    const b = bordleHint({ answer: '724', found: ['250', '620'], wrong: ['504', '012', '788'] }, 0)!;
    expect(b.narrows).not.toBe(a.narrows);
  });

  it('reveals the very neighbour the hints were about', () => {
    const p = { answer: '380', difficulty: 3 as const };
    const s = bordle.createState(p);
    const h = bordleHint({ answer: '380', found: [], wrong: [] }, 0)!;
    const next = bordle.applyMove(p, s, { kind: 'hint' });
    expect(next.given).toEqual([h.focus]);
    expect(hintFocus(byId.get('380')!.neighbors, [])).toBe(h.focus);
  });

  it('handles enclaves, Caspian shores and landlocked countries', () => {
    expect(bordleHint({ answer: '710', found: ['516', '072', '716', '508', '748'], wrong: [] }, 2)!.text).toContain('מובלעת');
    const kz = bordleHint({ answer: '643', found: byId.get('643')!.neighbors.filter((id) => id !== '398' && id !== '031'), wrong: [] }, 1)!;
    expect(kz.text).not.toContain('בלי מוצא לים');
  });
});
