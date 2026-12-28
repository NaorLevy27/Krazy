import { CHAPTERS, city as rules, CITY, CITY_KINDS, district, type CityKind, type CityResource, type CityState, type CityTarget, type Theme } from '@krazy/economy';

/* What the city says in words: names, times, and what is still missing. */

const THEME_LABEL: Record<Theme, string> = { street: 'רחוב', square: 'כיכר', garden: 'גן', beach: 'חוף', meadow: 'אחו', forest: 'יער', lake: 'אגם', market: 'רובע השוק' };

export function districtName(k: number): string {
  const d = district(k);
  return d.chapter ? CHAPTERS.find((c) => c.id === d.chapter)!.name : `ה${THEME_LABEL[d.theme]}`;
}

/** 12,500: a whole number, easy to read. */
export const num = (n: number) => Math.round(n).toLocaleString('en-US');

/** The same where there is little room: 9,400, then 12.5K, 450K. */
export function brief(n: number): string {
  if (n < 10_000) return num(Math.floor(n));
  const k = Math.floor(n / 100) / 10;
  return `${k >= 100 ? Math.floor(k) : k}K`;
}

/** "+50", with the sign kept on its left inside Hebrew. */
export const plus = (n: number) => `\u2066+${num(n)}\u2069`;

export const RESOURCE: Record<CityResource, string> = { wood: 'עץ', stone: 'אבן' };

/** "2 ימים", "3 שע׳ 20 דק׳", "12 דק׳", "45 שנ׳". */
export function lasts(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s} שנ׳`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} דק׳`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} שע׳ ${m % 60} דק׳` : h === 1 ? 'שעה' : `${h} שע׳`;
}

/** A running clock: 1:04:09, 12:05. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

export const targetName = (t: CityTarget, level: number) => (t === 'land' ? districtName(level) : CITY.buildings[t].name);

/** "לבנות את המנסרה", "המנסרה לרמה 3", "לפתוח את הכיכר". */
export function workName(t: CityTarget, level: number): string {
  if (t === 'land') return `לפתוח את ${districtName(level)}`;
  const stage = CITY.buildings[t].stages?.[level - 1];
  if (stage && level > 1) return `${CITY.buildings[t].name}: ל${stage}`;
  return level === 1 ? `לבנות את ${CITY.buildings[t].name}` : `${CITY.buildings[t].name} לרמה ${level}`;
}

/** What is still needed besides stars and materials, in words. */
export function conditions(s: CityState, t: CityTarget): { text: string; met: boolean; target: CityKind }[] {
  const p = rules.priceOf(t, rules.nextLevel(s, t));
  if (!p) return [];
  const out: { text: string; met: boolean; target: CityKind }[] = [];
  if (p.hall > 1 && t !== 'hall') out.push({ text: `עירייה ברמה ${p.hall}`, met: rules.levelOf(s, 'hall') >= p.hall, target: 'hall' });
  for (const [k, n] of Object.entries(p.needs ?? {}) as [CityKind, number][]) out.push({ text: n === 1 ? CITY.buildings[k].name : `${CITY.buildings[k].name} ברמה ${n}`, met: rules.levelOf(s, k) >= n, target: k });
  return out;
}

/** What a town hall level opens. */
export function opensAt(hall: number): string[] {
  const out = CITY_KINDS.filter((k) => k !== 'hall' && CITY.buildings[k].levels[0]!.hall === hall).map((k) => CITY.buildings[k].name);
  CITY.land.forEach((l, i) => l.hall === hall && i < 3 && out.push(districtName(i + 1)));
  if (hall === 4) out.push('עוד שכונות', 'פועל שלישי');
  if (hall === 5) out.push('שכונות בלי סוף');
  return out;
}

/** What the next level changes, as "now → then". */
export function gains(s: CityState, k: CityKind): string | null {
  const b = CITY.buildings[k];
  const level = rules.levelOf(s, k);
  const [a, z] = [b.gives?.[level - 1], b.gives?.[level]];
  if (z === undefined) return null;
  switch (b.type) {
    case 'producer':
      return level ? `${num(rules.rateOf(s, k))} ← ${num(rules.rateOf(s, k, CITY, level + 1))} ${RESOURCE[b.makes!]} לשעה` : `${num(rules.rateOf(s, k, CITY, 1))} ${RESOURCE[b.makes!]} לשעה`;
    case 'storage':
      return a ? `עוד מקום ל־${num(a)} ← ${num(z)}` : `עוד מקום ל־${num(z)}`;
    case 'workers':
      return `${a ?? CITY.baseWorkers} ← ${z} פועלים`;
    case 'boost':
      if (b.people) return `${b.people[level]} דיירים, ייצור +${z}%`;
    // falls through
    case 'special':
      return `ייצור בכל העיר: ${a ? `${a}% ← ` : ''}${z}%+`;
    case 'market':
      return `עד ${num(z)} ליום, ${Math.round(b.rate![level]! * 100)}%`;
    default:
      return null;
  }
}
