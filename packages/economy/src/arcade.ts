/*
 * The arcade: real arcade machines, paid for in stars, paying out in tickets. Tickets are a
 * small side currency for the arcade's own prize counter only; stars stay the city's money.
 * Puzzles earn stars, the arcade is one of the places to spend some of them for fun.
 */

export type MachineId = 'whack' | 'hoops' | 'claw' | 'reaction' | 'tetris' | 'hockey' | 'pusher' | 'pinball';

export interface Machine {
  readonly id: MachineId;
  readonly name: string;
  readonly blurb: string;
  /** Stars per play. */
  readonly price: number;
  /** The arcade building's upgrade level it needs. */
  readonly level: number;
  readonly color: string;
  readonly howTo: string;
}

export const MACHINES: readonly Machine[] = [
  { id: 'whack', name: 'הכה בחפרפרת', blurb: '30 שניות של חפרפרות', price: 3, level: 1, color: '#9DBE9A', howTo: 'נוגעים בחפרפרת לפני שהיא נעלמת. חפרפרת זהב שווה 3, ואת החתול לא מכים.' },
  { id: 'hoops', name: 'קליעה לסל', blurb: 'כמה סלים בחצי דקה?', price: 3, level: 1, color: '#E6967A', howTo: 'מחליקים את הכדור למעלה, לכיוון הסל. ככל שקולעים, הסל מתחיל לזוז.' },
  { id: 'claw', name: 'מכונת המנוף', blurb: 'לתפוס בובה', price: 4, level: 1, color: '#E9A3AE', howTo: 'מחזיקים את הכפתור כדי להזיז את המנוף, ומשחררים כדי להוריד אותו. מכוונים בדיוק מעל הבובה.' },
  { id: 'reaction', name: 'עצור את האור', blurb: 'עשרה סיבובים, אור אחד', price: 2, level: 1, color: '#F0CF8E', howTo: 'האור רץ במעגל. נוגעים ברגע שהוא על הנורה המסומנת. כל סיבוב מהיר יותר.' },
  { id: 'tetris', name: 'טטריס', blurb: 'הקלאסיקה', price: 4, level: 2, color: '#8FAFCB', howTo: 'מסדרים את הצורות לשורות מלאות. כפתורים להזזה, סיבוב והפלה.' },
  { id: 'pusher', name: 'דוחף המטבעות', blurb: 'עשרה מטבעות, ומה שנופל שלך', price: 3, level: 2, color: '#E8B74E', howTo: 'נוגעים למעלה כדי להפיל מטבע. המדף זז קדימה ואחורה ודוחף את המטבעות. כל מטבע שנופל מהקצה התחתון נספר לך.' },
  { id: 'pinball', name: 'פינבול', blurb: 'שלושה כדורים, הרבה אורות', price: 4, level: 4, color: '#7FC4C0', howTo: 'נוגעים בצד ימין או שמאל של המסך כדי להרים את הכנף שבאותו צד. כל פגיעה בפטריות ובנורות שווה נקודות. שלושה כדורים למשחק.' },
  { id: 'hockey', name: 'הוקי שולחן', blurb: 'מול המחשב, עד 5', price: 4, level: 3, color: '#B9A3D6', howTo: 'גוררים את המחבט בחצי שלך ומכים בדיסקית לשער שלמעלה. הראשון ל־5 מנצח.' },
];

export const machineById = (id: string) => MACHINES.find((m) => m.id === id);

/** Tickets for a score: roughly a ticket per few seconds of good play. */
export function ticketsFor(id: MachineId, score: number, won = false): number {
  switch (id) {
    case 'whack':
      return Math.floor(score / 3);
    case 'hoops':
      return score;
    case 'claw':
      return won ? 4 : 1;
    case 'reaction':
      return Math.floor(score / 10);
    case 'tetris':
      return Math.floor(score / 2);
    case 'hockey':
      return score * 2 + (won ? 10 : 0);
    case 'pusher':
      return score;
    case 'pinball':
      return Math.floor(score / 500);
  }
}

export type PrizeKind = 'plush' | 'city' | 'wear' | 'furniture' | 'stars';

export interface Prize {
  readonly id: string;
  readonly name: string;
  readonly kind: PrizeKind;
  readonly tickets: number;
  /** What it gives: a city item, wear or furniture id, or a star amount. */
  readonly gives: string;
  readonly emoji: string;
  /** The arcade's upgrade level that puts it on the counter. */
  readonly level: number;
  readonly once: boolean;
}

export const PRIZES: readonly Prize[] = [
  { id: 'plush-bear', name: 'דובי', kind: 'plush', tickets: 25, gives: 'bear', emoji: '🧸', level: 1, once: true },
  { id: 'plush-bunny', name: 'ארנבונה', kind: 'plush', tickets: 35, gives: 'bunny', emoji: '🐰', level: 1, once: true },
  { id: 'plush-cat', name: 'חתלתול', kind: 'plush', tickets: 45, gives: 'cat', emoji: '🐱', level: 2, once: true },
  { id: 'plush-dino', name: 'דינוזאור', kind: 'plush', tickets: 60, gives: 'dino', emoji: '🦕', level: 3, once: true },
  { id: 'plush-unicorn', name: 'חד קרן', kind: 'plush', tickets: 120, gives: 'unicorn', emoji: '🦄', level: 4, once: true },
  { id: 'gumball', name: 'מכונת מסטיק לעיר', kind: 'city', tickets: 40, gives: 'gumball', emoji: '🍬', level: 1, once: false },
  { id: 'cabinet', name: 'מכונת ארקייד לעיר', kind: 'city', tickets: 90, gives: 'cabinet', emoji: '🕹️', level: 3, once: false },
  { id: 'headphones', name: 'אוזניות לדמות', kind: 'wear', tickets: 50, gives: 'headphones', emoji: '🎧', level: 2, once: true },
  { id: 'star-glasses', name: 'משקפי כוכב לדמות', kind: 'wear', tickets: 70, gives: 'star-glasses', emoji: '⭐', level: 3, once: true },
  { id: 'home-cabinet', name: 'מכונת ארקייד לבית', kind: 'furniture', tickets: 100, gives: 'arcade', emoji: '👾', level: 4, once: true },
  { id: 'stars-10', name: 'שקית כוכבים', kind: 'stars', tickets: 80, gives: '10', emoji: '✨', level: 1, once: false },
  { id: 'trophy', name: 'גביע הארקייד הזהב', kind: 'plush', tickets: 250, gives: 'trophy', emoji: '🏆', level: 5, once: true },
];

export const PLUSH_PREFIX = 'plush:';

export interface ArcadeLedger {
  /** Plays: id → tickets won (an id is paid once and paid out once). */
  readonly plays: Readonly<Record<string, { m: MachineId; score: number; tickets: number; at: number }>>;
  /** Prizes taken: redemption id → prize id and tickets. */
  readonly spent: Readonly<Record<string, { prize: string; tickets: number; at: number }>>;
}

export const EMPTY_LEDGER: ArcadeLedger = { plays: {}, spent: {} };

export function ticketBalance(l: ArcadeLedger): number {
  const won = Object.values(l.plays).reduce((n, p) => n + p.tickets, 0);
  const used = Object.values(l.spent).reduce((n, s) => n + s.tickets, 0);
  return won - used;
}

export function bestScores(l: ArcadeLedger): Partial<Record<MachineId, number>> {
  const out: Partial<Record<MachineId, number>> = {};
  for (const p of Object.values(l.plays)) out[p.m] = Math.max(out[p.m] ?? 0, p.score);
  return out;
}
