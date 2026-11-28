import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { LETTERS, normalize, THEMES } from '@krazy/lexicon';

/*
 * Escape room (חדר בריחה): a themed room locked by five puzzles in a row: a cipher, an
 * anagram, a number sequence, symbol equations and, at the door, a three-digit code worked out
 * from clues. Every room is generated, and each lock has exactly one answer.
 */

export type LockKind = 'cipher' | 'anagram' | 'sequence' | 'symbols' | 'code';

export interface Lock {
  readonly kind: LockKind;
  /** Where the puzzle is found in the room. */
  readonly scene: string;
  readonly prompt: string;
  /** Lines of puzzle content: a cipher, terms of a sequence, equations, clues. */
  readonly lines: readonly string[];
  readonly answer: string;
  readonly input: 'letters' | 'digits';
}

export interface EscapePuzzle {
  readonly room: string;
  readonly intro: string;
  readonly outro: string;
  readonly locks: readonly Lock[];
  readonly difficulty: Difficulty;
}

export interface EscapeState {
  /** Index of the lock being worked on; equals locks.length once out. */
  readonly at: number;
  /** Characters of the current answer shown by hints. */
  readonly revealed: number;
  readonly wrong: boolean;
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type EscapeMove = { readonly kind: 'answer'; readonly text: string } | { readonly kind: 'hint' };

const ROOMS: readonly { name: string; intro: string; outro: string }[] = [
  { name: 'המעבדה הנעולה', intro: 'הדלת נטרקה מאחורייך. על השולחנות מבחנות, פתקים ומחשב ישן שעוד דולק.', outro: 'המנעול האחרון נפתח באנחת רווחה. יצאת מהמעבדה!' },
  { name: 'הספרייה הסודית', intro: 'מדף זז הצידה וגילה חדר נסתר מלא ספרים עתיקים. המדף נסגר. מישהו השאיר רמזים.', outro: 'המדף זז שוב, והאור של הספרייה הרגילה מחכה בחוץ.' },
  { name: 'חדר השעונים', intro: 'עשרות שעונים מתקתקים יחד. אחד מהם עצר, ומתחתיו מגירה נעולה.', outro: 'כל השעונים צלצלו ביחד, והדלת נפתחה.' },
  { name: 'תא הקפטן', intro: 'הספינה מתנדנדת. בתא של הקפטן מפה, מצפן ותיבה עם מנעול.', outro: 'הצוהר נפתח לאוויר הים. ברחת מתא הקפטן!' },
  { name: 'עליית הגג', intro: 'בעליית הגג של סבתא יש ארגזים ישנים, מראה גדולה וסולם שנעלם.', outro: 'הסולם ירד בחריקה. את חופשייה!' },
  { name: 'הקרקס הנטוש', intro: 'האורות של האוהל הגדול נדלקים לבד. ליצן מצויר על הקיר מחייך אלייך.', outro: 'וילון האוהל נפתח, ומוזיקת קרקס מלווה אותך החוצה.' },
  { name: 'חדר 214 במלון', intro: 'הכרטיס המגנטי הפסיק לעבוד. על השידה מחכה מעטפה עם השם שלך.', outro: 'הנורית על הדלת הפכה ירוקה. צ׳ק־אאוט מוצלח!' },
  { name: 'המצפה בלילה', intro: 'בתוך המצפה שקט וחשוך. הטלסקופ מכוון לכוכב אחד, וליד הדלת לוח מקשים.', outro: 'הכיפה נפתחה לשמי הלילה. יצאת מהמצפה.' },
];

const SCENES: Record<LockKind, readonly string[]> = {
  cipher: ['על הקיר מישהו כתב מילה מוזרה', 'בתוך ספר מצאת פתק מוצפן', 'על המסך מהבהבות אותיות'],
  anagram: ['על המגנטים במקרר אותיות מבולגנות', 'קוביות עם אותיות מפוזרות על השטיח', 'מכונת כתיבה הקלידה אותיות בערבוביה'],
  sequence: ['על הלוח כתובים מספרים, ואחד חסר', 'כספת קטנה עם סדרת מספרים', 'השעון מצלצל במספרים קבועים'],
  symbols: ['על השולחן ציור משונה של משוואות', 'בתחתית הקופסה מצויר חידון', 'על הדלת של הארון חרוטות משוואות'],
  code: ['ליד היציאה מנעול של שלוש ספרות', 'על הדלת לוח קוד עם שלוש ספרות', 'מנעול ברזל עם שלושה גלגלים'],
};

const words = (min: number, max: number) =>
  THEMES.flatMap((t) => t.words.map((w) => ({ word: normalize(w), theme: t.name }))).filter((w) => w.word.length >= min && w.word.length <= max);

function cipher(rng: Rng, d: Difficulty): Lock {
  const { word } = rng.pick(words(3, d <= 2 ? 4 : 6));
  const shift = d <= 2 ? 1 : rng.int(1, 3);
  const enc = [...word].map((ch) => LETTERS[(LETTERS.indexOf(ch) + shift) % LETTERS.length]!).join('');
  const key = d <= 3 ? `כל אות הוחלפה באות שבאה ${shift === 1 ? 'מיד אחריה' : `${shift} מקומות אחריה`} באלף־בית.` : `רמז: א הפכה ל־${LETTERS[shift]}.`;
  return { kind: 'cipher', scene: rng.pick(SCENES.cipher), prompt: key, lines: [enc], answer: word, input: 'letters' };
}

function anagram(rng: Rng, d: Difficulty): Lock {
  const { word, theme } = rng.pick(words(d <= 2 ? 4 : 5, d <= 2 ? 5 : 8).filter((w) => new Set(w.word).size > 2));
  let mixed = word;
  for (let i = 0; i < 20 && mixed === word; i++) mixed = rng.shuffle([...word]).join('');
  return { kind: 'anagram', scene: rng.pick(SCENES.anagram), prompt: `סדרי את האותיות למילה מהנושא ״${theme}״.`, lines: [[...mixed].join(' ')], answer: word, input: 'letters' };
}

function sequence(rng: Rng, d: Difficulty): Lock {
  const kinds = d <= 1 ? ['add'] : d <= 2 ? ['add', 'mul'] : ['add', 'mul', 'square', 'fib', 'alt', 'grow'];
  const kind = rng.pick(kinds);
  let terms: number[];
  if (kind === 'add') {
    const a = rng.int(1, 20), step = rng.int(2, 9);
    terms = Array.from({ length: 6 }, (_, i) => a + step * i);
  } else if (kind === 'mul') {
    const a = rng.int(1, 4), r = rng.int(2, 3);
    terms = Array.from({ length: 6 }, (_, i) => a * r ** i);
  } else if (kind === 'square') {
    const c = rng.int(0, 5), s = rng.int(1, 3);
    terms = Array.from({ length: 6 }, (_, i) => (i + s) ** 2 + c);
  } else if (kind === 'fib') {
    const a = rng.int(1, 4), b = rng.int(a, 6);
    terms = [a, b];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + terms[terms.length - 2]!);
  } else if (kind === 'alt') {
    const a = rng.int(10, 30), up = rng.int(3, 9), down = rng.int(1, up - 1);
    terms = [a];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + (terms.length % 2 ? up : -down));
  } else {
    // Differences that grow by one each time.
    const a = rng.int(1, 10), first = rng.int(1, 4);
    terms = [a];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + first + terms.length - 1);
  }
  return {
    kind: 'sequence',
    scene: rng.pick(SCENES.sequence),
    prompt: 'איזה מספר בא אחר כך?',
    lines: [`${terms.slice(0, 5).join(' , ')} , ?`],
    answer: String(terms[5]),
    input: 'digits',
  };
}

const SYMBOLS = ['🍎', '🍌', '🍇', '🍓', '⭐', '🌙', '🎈', '🌸'];

function symbols(rng: Rng, d: Difficulty): Lock {
  const [a, b, c] = rng.shuffle(SYMBOLS).slice(0, 3) as [string, string, string];
  const va = rng.int(2, 9), vb = rng.int(2, 9), vc = rng.int(1, vb - 1);
  const lines = [`${a} + ${a} + ${a} = ${3 * va}`, `${a} + ${b} + ${b} = ${va + 2 * vb}`, `${b} − ${c} = ${vb - vc}`];
  const ask = d <= 2 ? { text: `${c} + ${a} = ?`, value: vc + va } : { text: `${c} + ${a} × ${b} = ?`, value: vc + va * vb };
  return { kind: 'symbols', scene: rng.pick(SCENES.symbols), prompt: 'כל ציור הוא מספר. כמה יוצא?', lines: [...lines, ask.text], answer: String(ask.value), input: 'digits' };
}

/** Right digits in the right place, and right digits elsewhere. */
function score(code: string, guess: string): [number, number] {
  let place = 0, other = 0;
  for (let i = 0; i < 3; i++) {
    if (guess[i] === code[i]) place++;
    else if (code.includes(guess[i]!)) other++;
  }
  return [place, other];
}

function describe([place, other]: [number, number]): string {
  if (!place && !other) return 'אף ספרה לא נכונה';
  const parts: string[] = [];
  if (place) parts.push(place === 1 ? 'ספרה אחת נכונה ובמקום' : `${place} ספרות נכונות ובמקום`);
  if (other) parts.push(other === 1 ? 'ספרה אחת נכונה אבל לא במקום' : `${other} ספרות נכונות אבל לא במקום`);
  return parts.join(', ');
}

const ALL_CODES = (() => {
  const out: string[] = [];
  for (let n = 0; n < 1000; n++) {
    const s = String(n).padStart(3, '0');
    if (new Set(s).size === 3) out.push(s);
  }
  return out;
})();

function code(rng: Rng): Lock {
  for (;;) {
    const secret = rng.pick(ALL_CODES);
    const clues: [string, [number, number]][] = [];
    let left = ALL_CODES;
    for (let k = 0; k < 6 && left.length > 1; k++) {
      // Pick the guess that narrows the field most, from a few random ones, so clues stay few.
      const tries = Array.from({ length: 12 }, () => rng.pick(ALL_CODES)).filter((g) => g !== secret);
      let best = tries[0]!, bestLeft = left;
      for (const g of tries) {
        const fb = score(secret, g);
        const rest = left.filter((c) => score(c, g).join() === fb.join());
        if (rest.length < bestLeft.length) (best = g), (bestLeft = rest);
      }
      clues.push([best, score(secret, best)]);
      left = bestLeft;
    }
    if (left.length !== 1 || clues.length > 5) continue;
    return {
      kind: 'code',
      scene: rng.pick(SCENES.code),
      prompt: 'כל ספרה מופיעה פעם אחת. מה הקוד?',
      lines: clues.map(([g, fb]) => `${g}  ·  ${describe(fb)}`),
      answer: secret,
      input: 'digits',
    };
  }
}

function generate(rng: Rng, difficulty: Difficulty): EscapePuzzle {
  const room = rng.pick(ROOMS);
  const middle = rng.shuffle([cipher, anagram, sequence, symbols]);
  const locks = [...middle.map((make, i) => make(rng.fork(`lock${i}`), difficulty)), code(rng.fork('door'))];
  return { room: room.name, intro: room.intro, outro: room.outro, locks, difficulty };
}

const isSolved = (p: EscapePuzzle, s: EscapeState) => s.at >= p.locks.length;

function applyMove(p: EscapePuzzle, s: EscapeState, move: EscapeMove): EscapeState {
  const lock = p.locks[s.at];
  if (!lock) return s;
  if (move.kind === 'hint') {
    if (s.revealed >= lock.answer.length) return s;
    return { ...s, revealed: s.revealed + 1, wrong: false, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const text = lock.input === 'letters' ? normalize(move.text.replace(/\s/g, '')) : move.text.replace(/\D/g, '');
  if (!text) return s;
  if (text === lock.answer) return { ...s, at: s.at + 1, revealed: 0, wrong: false, moves: s.moves + 1 };
  return { ...s, wrong: true, moves: s.moves + 1, mistakes: s.mistakes + 1 };
}

export const escapeRoom: GameModule<EscapePuzzle, EscapeState, EscapeMove> = {
  meta: {
    id: 'escape-room',
    name: 'חדר בריחה',
    tagline: 'חמישה מנעולים בין הדלת לחופש',
    howTo: [
      'נכנסת לחדר נעול. כדי לצאת צריך לפתוח חמישה מנעולים, אחד אחרי השני.',
      'בכל מנעול יש חידה: צופן, אותיות מבולגנות, סדרת מספרים, משוואות בציורים, ובסוף קוד של שלוש ספרות.',
      'מקלידים את התשובה ולוחצים ״לפתוח״. תשובה שגויה נחשבת טעות.',
      'רמז חושף עוד תו מהתשובה של המנעול הנוכחי.',
    ],
    category: 'challenges',
    minutes: 8,
    parMs: { 1: 180_000, 2: 260_000, 3: 360_000, 4: 480_000, 5: 600_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.at / p.locks.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ at: 0, revealed: 0, wrong: false, moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => {
    const lock = p.locks[s.at];
    if (!lock) return null;
    // Once every character is shown, the hint gives the answer itself.
    return s.revealed >= lock.answer.length ? { kind: 'answer', text: lock.answer } : { kind: 'hint' };
  },
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as EscapePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as EscapeState,
};
