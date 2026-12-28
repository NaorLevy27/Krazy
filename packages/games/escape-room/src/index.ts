import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ladderLexicon, LETTERS, normalize, THEMES, wordleLexicon } from '@krazy/lexicon';

/*
 * Escape room (חדר בריחה): a themed room locked by five puzzles in a row: a cipher, an
 * anagram, a number sequence, symbol equations and, at the door, a three-digit code worked out
 * from clues. Every room is generated, and each lock has exactly one answer.
 */

export type LockKind = 'cipher' | 'anagram' | 'sequence' | 'symbols' | 'riddle' | 'code';

export interface Lock {
  readonly kind: LockKind;
  /** Where the puzzle is found in the room. */
  readonly scene: string;
  readonly prompt: string;
  /** Lines of puzzle content: a cipher, terms of a sequence, equations, clues. */
  readonly lines: readonly string[];
  readonly answer: string;
  /** Other answers that also open the lock (riddles can have more than one). */
  readonly also?: readonly string[];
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
  riddle: ['על המראה כתובה חידה בשפתון', 'קול מוקלט מתנגן מהרמקול', 'פתק מקופל מתחת לכרית'],
  code: ['ליד היציאה מנעול קוד', 'על הדלת לוח מקשים', 'מנעול ברזל עם גלגלי ספרות'],
};

const words = (min: number, max: number) =>
  THEMES.flatMap((t) => t.words.map((w) => ({ word: normalize(w), theme: t.name }))).filter((w) => w.word.length >= min && w.word.length <= max);

function cipher(rng: Rng, d: Difficulty): Lock {
  const { word } = dealOne('escape-cipher', words(d <= 2 ? 3 : d <= 3 ? 4 : 5, d <= 2 ? 4 : d <= 3 ? 6 : 8), d, rng);
  // From level 5 the cipher is אתב״ש (א↔ת, ב↔ש...), named but not explained.
  if (d >= 5 && rng.next() < 0.5) {
    const enc = [...word].map((ch) => LETTERS[LETTERS.length - 1 - LETTERS.indexOf(ch)]!).join('');
    return { kind: 'cipher', scene: rng.pick(SCENES.cipher), prompt: 'צופן אתב״ש. מה המילה המקורית?', lines: [enc], answer: word, input: 'letters' };
  }
  const shift = d <= 2 ? 1 : rng.int(2, d >= 4 ? 7 : 3);
  const enc = [...word].map((ch) => LETTERS[(LETTERS.indexOf(ch) + shift) % LETTERS.length]!).join('');
  const key =
    d <= 2
      ? 'כל אות הוחלפה באות שבאה מיד אחריה באלף־בית.'
      : d === 3
        ? `כל אות הוחלפה באות שבאה ${shift} מקומות אחריה באלף־בית.`
        : d === 4
          ? `רמז: א הפכה ל־${LETTERS[shift]}.`
          : 'כל האותיות זזו באותו מספר מקומות. כמה? את זה צריך לגלות.';
  return { kind: 'cipher', scene: rng.pick(SCENES.cipher), prompt: key, lines: [enc], answer: word, input: 'letters' };
}

let twinCache: Set<string> | null = null;
/** Words whose letters also spell another everyday word: they'd have two right answers. */
function twins(): Set<string> {
  if (twinCache) return twinCache;
  const sorted = (w: string) => [...w].sort().join('');
  const by = new Map<string, Set<string>>();
  for (const w of [...words(4, 8).map((x) => x.word), ...ladderLexicon().common, ...wordleLexicon().answers]) by.set(sorted(w), (by.get(sorted(w)) ?? new Set()).add(w));
  return (twinCache = new Set([...by.values()].filter((s) => s.size > 1).flatMap((s) => [...s])));
}

function anagram(rng: Rng, d: Difficulty): Lock {
  const pool = words(d <= 2 ? 4 : d <= 3 ? 5 : 6, d <= 2 ? 5 : d <= 3 ? 7 : 8).filter((w) => new Set(w.word).size > 3 && !twins().has(w.word));
  const { word, theme } = dealOne('escape-anagram', pool, d, rng);
  let mixed = word;
  for (let i = 0; i < 20 && mixed === word; i++) mixed = rng.shuffle([...word]).join('');
  // The top level gives no topic.
  const prompt = d >= 5 ? '[סדרי|סדר] את האותיות למילה אחת.' : `[סדרי|סדר] את האותיות למילה מהנושא ״${theme}״.`;
  return { kind: 'anagram', scene: rng.pick(SCENES.anagram), prompt, lines: [[...mixed].join(' ')], answer: word, input: 'letters' };
}

function sequence(rng: Rng, d: Difficulty): Lock {
  const kinds =
    d <= 1 ? ['add', 'mul'] : d <= 2 ? ['add', 'mul', 'square', 'fib'] : d <= 3 ? ['square', 'fib', 'alt', 'grow'] : ['grow2', 'double', 'mix', 'prime', 'trib', 'alt'];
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
  } else if (kind === 'grow2') {
    // Differences that themselves grow by a step bigger than one.
    const a = rng.int(2, 12), first = rng.int(1, 5), step = rng.int(2, 4);
    terms = [a];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + first + step * (terms.length - 1));
  } else if (kind === 'double') {
    // Times two, plus a constant.
    const a = rng.int(1, 5), c = rng.pick([-1, 1, 2, 3]);
    terms = [a];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! * 2 + c);
  } else if (kind === 'mix') {
    // Two sequences taking turns.
    const a = rng.int(1, 9), b = rng.int(20, 40), s1 = rng.int(2, 5), s2 = rng.int(2, 6);
    terms = Array.from({ length: 6 }, (_, i) => (i % 2 === 0 ? a + s1 * (i / 2) : b - s2 * ((i - 1) / 2)));
  } else if (kind === 'prime') {
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43];
    const at = rng.int(0, primes.length - 6);
    terms = primes.slice(at, at + 6);
  } else if (kind === 'trib') {
    // Each term is the sum of the three before it.
    terms = [rng.int(0, 2), rng.int(1, 3), rng.int(1, 4)];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + terms[terms.length - 2]! + terms[terms.length - 3]!);
  } else {
    // Differences that grow by one each time.
    const a = rng.int(1, 10), first = rng.int(1, 4);
    terms = [a];
    while (terms.length < 6) terms.push(terms[terms.length - 1]! + first + terms.length - 1);
  }
  // Five terms that another simple rule continues differently would have two fair answers.
  if (nextBy(terms.slice(0, 5)).some((n) => n !== terms[5])) return sequence(rng.fork('again'), d);
  return {
    kind: 'sequence',
    scene: rng.pick(SCENES.sequence),
    prompt: 'איזה מספר בא אחר כך?',
    lines: [`${terms.slice(0, 5).join(' , ')} , ?`],
    answer: String(terms[5]),
    input: 'digits',
  };
}

/** What each familiar rule says comes after these five terms. */
function nextBy(t: readonly number[]): number[] {
  const [a, b, c, d, e] = t as [number, number, number, number, number];
  const out: number[] = [];
  const diff = [b - a, c - b, d - c, e - d] as const;
  const second = [diff[1] - diff[0], diff[2] - diff[1], diff[3] - diff[2]] as const;
  if (second.every((x) => x === second[0])) out.push(e + diff[3] + second[0]);
  if (c === a + b && d === b + c && e === c + d) out.push(d + e);
  if (d === a + b + c && e === b + c + d) out.push(c + d + e);
  if (b !== a && (c - b) % (b - a) === 0) {
    const r = (c - b) / (b - a), k = b - a * r;
    if (d === c * r + k && e === d * r + k) out.push(e * r + k);
  }
  if (diff[0] === diff[2] && diff[1] === diff[3]) out.push(e + diff[0]);
  if (c - a === e - c) out.push(d + (d - b));
  return [...new Set(out)];
}

const SYMBOLS = ['🍎', '🍌', '🍇', '🍓', '⭐', '🌙', '🎈', '🌸'];

function symbols(rng: Rng, d: Difficulty): Lock {
  const [a, b, c, e] = rng.shuffle(SYMBOLS).slice(0, 4) as [string, string, string, string];
  const va = rng.int(2, 9), vb = rng.int(2, 9), vc = rng.int(1, vb - 1), ve = rng.int(2, 6);
  if (d <= 2) {
    const lines = [`${a} + ${a} + ${a} = ${3 * va}`, `${a} + ${b} + ${b} = ${va + 2 * vb}`, `${b} − ${c} = ${vb - vc}`, `${c} + ${a} = ?`];
    return { kind: 'symbols', scene: rng.pick(SCENES.symbols), prompt: 'כל ציור הוא מספר. כמה יוצא?', lines, answer: String(vc + va), input: 'digits' };
  }
  if (d <= 3) {
    const lines = [`${a} + ${a} + ${a} = ${3 * va}`, `${a} + ${b} + ${b} = ${va + 2 * vb}`, `${b} − ${c} = ${vb - vc}`, `${c} + ${a} × ${b} = ?`];
    return { kind: 'symbols', scene: rng.pick(SCENES.symbols), prompt: 'כל ציור הוא מספר. זוכרים: כפל לפני חיבור.', lines, answer: String(vc + va * vb), input: 'digits' };
  }
  // Four symbols, no single-symbol equation to start from.
  const lines = [
    `${a} + ${b} = ${va + vb}`,
    `${a} × ${b} = ${va * vb}`,
    `${b} + ${c} + ${c} = ${vb + 2 * vc}`,
    `${e} × ${e} − ${c} = ${ve * ve - vc}`,
    `${a} × ${c} + ${e} − ${b} = ?`,
  ];
  // a and b swap freely in the first two lines, so they must be told apart by the third.
  const unique = va !== vb;
  if (!unique) return symbols(rng.fork('again'), d);
  return { kind: 'symbols', scene: rng.pick(SCENES.symbols), prompt: 'ארבעה ציורים, ארבעה מספרים שלמים וחיוביים. כמה יוצא?', lines, answer: String(va * vc + ve - vb), input: 'digits' };
}

const RIDDLES: readonly { q: string; a: string; also?: string[] }[] = [
  { q: 'נעשית רטובה יותר ככל שהיא מייבשת.', a: 'מגבת' },
  { q: 'יש לו צוואר, אבל אין לו ראש.', a: 'בקבוק' },
  { q: 'יש לו שיניים, והוא אף פעם לא נושך.', a: 'מסרק', also: ['מזלג'] },
  { q: 'מה מלא חורים ובכל זאת מחזיק מים?', a: 'ספוג' },
  { q: 'צריך לשבור אותה לפני שמשתמשים בה.', a: 'ביצה' },
  { q: 'ככל שלוקחים ממנו יותר, הוא נעשה גדול יותר.', a: 'בור', also: ['חור'] },
  { q: 'שייך לך, אבל אחרים משתמשים בו הרבה יותר ממך.', a: 'שם' },
  { q: 'יש לו ראש וזנב, אבל אין לו גוף.', a: 'מטבע' },
  { q: 'רץ כל הזמן, ואין לו רגליים.', a: 'נהר', also: ['מים', 'זמן', 'נחל', 'שעון', 'ברז'] },
  { q: 'תמיד לפנייך, ואי אפשר לראות אותו.', a: 'עתיד' },
  { q: 'מספיק להגיד את השם שלו, והוא נשבר.', a: 'שקט' },
  { q: 'קלה כנוצה, ואפילו החזק ביותר לא יחזיק אותה יותר מכמה דקות.', a: 'נשימה' },
  { q: 'עולה ואף פעם לא יורד.', a: 'גיל' },
  { q: 'יש לו מיטה, ואף פעם הוא לא ישן.', a: 'נהר' },
  { q: 'הולך כל היום ולא זז ממקומו.', a: 'שעון', also: ['מחוג', 'הליכון'] },
  { q: 'יש בה ערים בלי בתים, יערות בלי עצים וימים בלי מים.', a: 'מפה' },
  { q: 'אפשר לתפוס אותה, אבל לא לזרוק אותה.', a: 'הצטננות', also: ['שפעת', 'נזלת', 'צינון'] },
  { q: 'יש לה הרבה מקשים, והיא לא מנגנת.', a: 'מקלדת' },
  { q: 'שומעים אותו ולא רואים אותו, והוא עונה רק כשמדברים אליו.', a: 'הד' },
  { q: 'ככל שיש ממנו יותר, רואים פחות.', a: 'חושך', also: ['ערפל'] },
  { q: 'יש לו עין אחת, והוא לא רואה כלום.', a: 'מחט' },
  { q: 'עולות ויורדות כל היום, ולא זזות ממקומן.', a: 'מדרגות' },
  { q: 'יש לו כתר, והוא לא מלך.', a: 'אננס', also: ['שן', 'תרנגול', 'רימון', 'עץ'] },
  { q: 'יש לו עלים, והוא לא עץ.', a: 'ספר', also: ['שיח', 'פרח', 'כרוב', 'צמח', 'חסה'] },
  { q: 'בבוקר הולך על ארבע, בצהריים על שתיים ובערב על שלוש.', a: 'אדם', also: ['בןאדם', 'איש', 'אנוש'] },
  { q: 'נכנס יבש ויוצא רטוב, וככל שהוא נשאר יותר הוא חזק יותר.', a: 'תה', also: ['שקיק'] },
  { q: 'נולד מהמים, וכשהוא חוזר למים הוא נעלם.', a: 'מלח', also: ['קרח'] },
  { q: 'יש לה צוואר ושני שרוולים, אבל אין לה ראש.', a: 'חולצה', also: ['שמלה', 'גלימה'] },
  { q: 'עובר דרך הזכוכית בלי לשבור אותה.', a: 'אור', also: ['קרן', 'מבט', 'שמש'] },
  { q: 'תמיד רעבה, וכל מה שהיא נוגעת בו מאדים.', a: 'אש', also: ['להבה', 'שלהבת', 'מדורה'] },
  { q: 'עולה כשהגשם יורד, ויורדת כשהוא נגמר.', a: 'מטרייה' },
  { q: 'כולם עוברים עליו, ואף אחד לא עובר אותו.', a: 'גשר', also: ['כביש', 'שביל', 'דרך', 'מעבר'] },
  { q: 'אפשר להחזיק אותו ביד שמאל, אבל אף פעם לא ביד ימין.', a: 'מרפק' },
  { q: 'יש לו טבעות, ואין לו אצבעות.', a: 'עץ', also: ['שבתאי'] },
  { q: 'יש לו ידיים ואין לו אצבעות, יש לו פנים ואין לו עיניים.', a: 'שעון' },
  { q: 'מתקצר ככל שהוא בוער.', a: 'נר', also: ['גפרור'] },
  { q: 'יש לו ארבע רגליים, והוא אף פעם לא הולך.', a: 'שולחן', also: ['כיסא', 'ספסל', 'שרפרף', 'מיטה'] },
  { q: 'אפשר לחלוק אותו עם חבר, ואחרי שחולקים אותו הוא כבר לא קיים.', a: 'סוד' },
  { q: 'צריך לתת אותה כדי לשמור עליה.', a: 'מילה', also: ['הבטחה'] },
  { q: 'יש לו לב, והוא לא פועם.', a: 'ארטישוק', also: ['חסה'] },
  { q: 'השורשים שלו נסתרים, הוא גבוה מכל עץ, ועולה מעלה מעלה בלי לגדול.', a: 'הר' },
  { q: 'בוכה בלי קול, מרחף בלי כנפיים, נושך בלי שיניים.', a: 'רוח' },
  { q: 'קופסה בלי צירים, בלי מפתח ובלי מכסה, ובתוכה אוצר זהוב.', a: 'ביצה' },
  { q: 'חי בלי לנשום, קר כמוות, שותה ואף פעם לא צמא.', a: 'דג' },
  { q: 'טורף ציפור, חיה, עץ ופרח, כוסס ברזל ונושך פלדה.', a: 'זמן' },
  { q: 'גדלה כשמאכילים אותה, ומתה כשמשקים אותה.', a: 'אש' },
  { q: 'כשאני צעיר אני גבוה, וכשאני זקן אני נמוך.', a: 'נר' },
  { q: 'אפשר לשבור אותה בלי לגעת בה בכלל.', a: 'הבטחה', also: ['שתיקה', 'שקט'] },
  { q: 'מצלמת אותך בכל פעם שאת עומדת מולה, ולא שומרת אף תמונה.', a: 'מראה' },
  { q: 'נוסע בכל העולם, ונשאר כל הזמן בפינה.', a: 'בול' },
  { q: 'נכנס לבית דרך חור המנעול.', a: 'מפתח' },
  { q: 'יש לו שדרה, ואין לו עצמות.', a: 'ספר' },
  { q: 'רואים אותו בלילה, ובבוקר הוא נעלם בלי שגנבו אותו.', a: 'כוכב', also: ['ירח', 'כוכבים'] },
  { q: 'תמיד בדרך, ואף פעם לא מגיע.', a: 'מחר' },
  { q: 'שייך לכולם, ואף אחד לא יכול למכור אותו.', a: 'אוויר', also: ['זמן'] },
  { q: 'לבן כשהוא מלוכלך, ושחור כשהוא נקי.', a: 'לוח' },
  { q: 'עובר בין ערים ושדות, ולא זז ממקומו.', a: 'כביש', also: ['דרך'] },
  { q: 'גדלה רק כשמחלקים אותה עם אחרים.', a: 'שמחה', also: ['אהבה'] },
  { q: 'אין לו רגליים, והוא מטפס על הקיר.', a: 'קיסוס', also: ['גפן'] },
  { q: 'שותה כל היום, ואין לה פה.', a: 'אדמה', also: ['ספוג', 'צמח'] },
  { q: 'הדבר המהיר ביותר בעולם.', a: 'מחשבה', also: ['אור'] },
  { q: 'יש לו מסך ומקשים, ואפשר לשים אותו בכיס.', a: 'טלפון', also: ['סמארטפון', 'נייד', 'סלולרי', 'סלולר', 'פלאפון', 'מחשבון'] },
  { q: 'יש לו בטן ואין לו טבור, ומנגנים עליו.', a: 'תוף', also: ['גיטרה', 'כינור'] },
  { q: 'יש לו שוליים ואין לו רגליים, ושמים אותו על הראש.', a: 'כובע', also: ['מגבעת'] },
  { q: 'נופל בחורף ולא נפגע, ובאביב נעלם.', a: 'שלג' },
  { q: 'יש לו שיניים ולב של פלדה, והוא פותח את כל מה שנסגר.', a: 'מפתח' },
  { q: 'הולכים אחריו כל היום, ובלילה הוא נעלם.', a: 'צל' },
  { q: 'יש לה שש פאות ואין לה פנים, ומזל בכל זריקה.', a: 'קובייה' },
  { q: 'קמה בבוקר, שוקעת בערב, ואף פעם לא ישנה.', a: 'שמש' },
  { q: 'יש לו כנפיים ואינו ציפור, יש לו גלגלים ואינו מכונית.', a: 'מטוס' },
  { q: 'מתחיל בטיפה, נגמר בים.', a: 'נהר', also: ['נחל'] },
  { q: 'כולם רוצים אותו, וכשמקבלים אותו מחכים לעוד אחד.', a: 'סופשבוע', also: ['חופש', 'כסף'] },
  { q: 'אפשר לראות אותו פעם בחודש מלא, ופעם אחרת לא רואים אותו בכלל.', a: 'ירח' },
  { q: 'שערות ארוכות על מקל, ועובר בכל פינה בבית.', a: 'מטאטא', also: ['מגב', 'סמרטוט'] },
  { q: 'יש לו מים בלי דגים, יבשה בלי אדמה ושמיים בלי ציפורים.', a: 'גלובוס', also: ['מפה'] },
  { q: 'תמיד רעבה לנייר, ומה שנכנס אליה יוצא רצועות.', a: 'מגרסה', also: ['מדפסת'] },
  { q: 'יש לו חוט ואין לו מחט, והוא עף בלי כנפיים.', a: 'עפיפון' },
];

function riddle(rng: Rng, d: Difficulty): Lock {
  const r = dealOne('escape-riddle', RIDDLES, d, rng);
  return { kind: 'riddle', scene: rng.pick(SCENES.riddle), prompt: 'מה התשובה? מילה אחת.', lines: [r.q], answer: normalize(r.a), also: r.also?.map(normalize), input: 'letters' };
}

/** Right digits in the right place, and right digits elsewhere. */
function score(code: string, guess: string): [number, number] {
  let place = 0, other = 0;
  for (let i = 0; i < code.length; i++) {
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

const codesCache = new Map<number, string[]>();
function allCodes(digits: number): string[] {
  const hit = codesCache.get(digits);
  if (hit) return hit;
  const out: string[] = [];
  for (let n = 0; n < 10 ** digits; n++) {
    const s = String(n).padStart(digits, '0');
    if (new Set(s).size === digits) out.push(s);
  }
  codesCache.set(digits, out);
  return out;
}

function code(rng: Rng, d: Difficulty): Lock {
  const digits = d >= 5 ? 4 : 3;
  const ALL_CODES = allCodes(digits);
  const maxClues = digits === 4 ? 7 : 5;
  for (;;) {
    const secret = rng.pick(ALL_CODES);
    const clues: [string, [number, number]][] = [];
    let left = ALL_CODES;
    for (let k = 0; k < maxClues + 1 && left.length > 1; k++) {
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
    if (left.length !== 1 || clues.length > maxClues) continue;
    return {
      kind: 'code',
      scene: rng.pick(SCENES.code),
      prompt: `קוד של ${digits} ספרות שונות. מה הקוד?`,
      lines: clues.map(([g, fb]) => `${g}  ·  ${describe(fb)}`),
      answer: secret,
      input: 'digits',
    };
  }
}

function generate(rng: Rng, difficulty: Difficulty): EscapePuzzle {
  const room = dealOne('escape-room', ROOMS, difficulty, rng.fork('room'));
  // Harder rooms have more locks: riddles join from level 3, and the top level doubles up.
  const kinds: ((r: Rng, d: Difficulty) => Lock)[] = [cipher, anagram, sequence, symbols];
  if (difficulty >= 3) kinds.push(riddle);
  if (difficulty >= 5) kinds.push(sequence, cipher);
  const count = { 1: 3, 2: 4, 3: 4, 4: 5, 5: 6 }[difficulty];
  const middle = rng.shuffle(kinds).slice(0, count);
  const locks = [...middle.map((make, i) => make(rng.fork(`lock${i}`), difficulty)), code(rng.fork('door'), difficulty)];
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
  // "השעון" is as good as "שעון".
  const forms = lock.kind === 'riddle' && text.startsWith('ה') ? [text, text.slice(1)] : [text];
  if (forms.some((f) => f === lock.answer || lock.also?.includes(f))) return { ...s, at: s.at + 1, revealed: 0, wrong: false, moves: s.moves + 1 };
  return { ...s, wrong: true, moves: s.moves + 1, mistakes: s.mistakes + 1 };
}

export const escapeRoom: GameModule<EscapePuzzle, EscapeState, EscapeMove> = {
  meta: {
    id: 'escape-room',
    name: 'חדר בריחה',
    tagline: 'מנעול אחרי מנעול, עד החופש',
    howTo: [
      'נכנסת לחדר נעול. כדי לצאת צריך לפתוח את כל המנעולים, אחד אחרי השני. ככל שהרמה קשה יותר, יש יותר מנעולים.',
      'בכל מנעול יש חידה: צופן, אותיות מבולגנות, סדרת מספרים, משוואות בציורים, חידות מילים, ובסוף קוד ליציאה.',
      'מקלידים את התשובה ולוחצים ״לפתוח״. תשובה שגויה נחשבת טעות.',
      'הרמז מסביר איך לחשוב על המנעול שלפניך.',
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
  nudge: (p, s, lv) => escapeNudge(p, s, lv),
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

/** How to think about the lock, by its kind, closer each time; the answer itself stays hidden. */
const ESCAPE_NUDGE: Record<LockKind, (l: Lock) => readonly [string, string, string]> = {
  cipher: (l) => {
    const n = LETTERS.length, step = (LETTERS.indexOf([...l.lines[0]!][0]!) - LETTERS.indexOf([...l.answer][0]!) + n) % n;
    const mirror = l.prompt.includes('אתב״ש');
    return [
      mirror ? 'באתב״ש האות הראשונה באלף־בית מתחלפת עם האחרונה, השנייה עם זו שלפניה, וכן הלאה.' : 'כל אות זזה אותו מספר מקומות באלף־בית. כדי לפענח חוזרים אחורה.',
      mirror ? 'א היא ת, ב היא ש, ג היא ר, ד היא ק.' : step === 1 ? 'חוזרים אות אחת אחורה: ב היא א, ג היא ב.' : `חוזרים ${step} אותיות אחורה: ${LETTERS[step]} היא א.`,
      `המילה מתחילה ב־${[...l.answer][0]}.`,
    ];
  },
  anagram: (l) => [`אותן אותיות, בסדר אחר: מילה אחת של ${[...l.answer].length} אותיות.`, `המילה מסתיימת ב־${[...l.answer].at(-1)}.`, `היא מתחילה ב־${[...l.answer].slice(0, 2).join('')}.`],
  sequence: (l) => {
    const t = l.lines[0]!.split(' , ').slice(0, 5).map(Number);
    const gaps = t.slice(1).map((v, i) => v - t[i]!);
    return ['כדאי לכתוב את ההפרש בין כל שני מספרים צמודים.', `ההפרשים הם ${gaps.join(', ')}. מה החוק שלהם?`, `ההפרש הבא הוא ${Number(l.answer) - t[4]!}.`];
  },
  symbols: (l) =>
    l.lines.length > 4
      ? ['שתי השורות הראשונות הן סכום ומכפלה של אותם שני ציורים. אילו שני מספרים מתאימים?', 'יש שתי אפשרויות לשני הציורים הראשונים. השורה השלישית מכריעה מי מהם מי.', `התוצאה היא ${Number(l.answer) % 2 ? 'אי־זוגית' : 'זוגית'}, ו${Number(l.answer) > 20 ? 'גדולה' : 'לא גדולה'} מ־20.`]
      : ['כדאי להתחיל מהשורה שיש בה רק ציור אחד: שלושה כאלה יחד נותנים את התוצאה.', 'אחרי הציור הראשון, מציבים אותו בשורה השנייה ומגלים את השני. משם לשלישית.', `התוצאה היא ${Number(l.answer) % 2 ? 'אי־זוגית' : 'זוגית'}.`],
  riddle: (l) => [`יש בחידה משמעות כפולה. התשובה: ${[...l.answer].length} אותיות.`, `התשובה מתחילה ב־${[...l.answer][0]}.`, `היא מתחילה ב־${[...l.answer][0]} ומסתיימת ב־${[...l.answer].at(-1)}.`],
  code: (l) => ['כדאי להתחיל מהרמז שפוסל הכי הרבה ספרות, ולמחוק אותן מכל השאר.', `אחת הספרות בקוד היא ${[...l.answer].at(-1)}.`, `הספרה הראשונה היא ${[...l.answer][0]}.`],
};

export function escapeNudge(p: EscapePuzzle, s: EscapeState, level = 0): string | null {
  const lock = p.locks[s.at];
  return lock ? ESCAPE_NUDGE[lock.kind](lock)[Math.min(level, 2)]! : null;
}
