import { pairs, type PairsPuzzle } from '@krazy/game-pairs';
import { createRng, randomSeed } from '@krazy/game-sdk';
import { LETTERS, normalize } from '@krazy/lexicon';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sfx } from '../app/sound';
import { Confetti } from '../components/Confetti';
import { Balloons } from '../games/hangman/Balloons';
import { HiddenWord, LetterBoard } from '../games/hangman/LetterBoard';
import { PairsTable } from '../games/tables/PairsTable';
import type { PairsTable as Board } from '../online/table';
import { iso } from '../online/names';
import '../games/crossword/crossword.css';
import '../games/hangman/hangman.css';
import '../styles/tables.css';
import '../styles/together.css';
import '../styles/story.css';
import '../styles/local.css';

type Who = 0 | 1;
type Names = readonly [string, string];
type Kind = 'pairs' | 'hangman';
const other = (w: Who): Who => (w ? 0 : 1);
const KEPT = 'krazy.local';
const kept = (): Names => {
  try {
    const n = JSON.parse(localStorage.getItem(KEPT) ?? '[]') as unknown[];
    return typeof n[0] === 'string' && typeof n[1] === 'string' ? [n[0], n[1]] : ['', ''];
  } catch {
    return ['', ''];
  }
};

/** Two on one phone, passed from hand to hand: no account, no network, nothing at stake. */
export function Local() {
  const navigate = useNavigate();
  const [names, setNames] = useState<Names>(kept);
  const [wins, setWins] = useState<readonly [number, number]>([0, 0]);
  const [game, setGame] = useState<{ kind: Kind; n: number; first: Who } | null>(null);
  const said: Names = [names[0].trim() || 'שחקן 1', names[1].trim() || 'שחקן 2'];
  const [end, setEnd] = useState<{ won: Who | null; line: string } | null>(null);
  const begin = (kind: Kind) => {
    try {
      localStorage.setItem(KEPT, JSON.stringify(names));
    } catch {
      // Then they are typed again next time.
    }
    setEnd(null);
    setGame((g) => ({ kind, n: (g?.n ?? 0) + 1, first: g ? other(g.first) : 0 }));
  };
  const finish = (won: Who | null, line: string) => {
    if (won !== null) setWins((w) => (won ? [w[0], w[1] + 1] : [w[0] + 1, w[1]]));
    sfx.win();
    setEnd({ won, line });
  };
  if (!game)
    return (
      <div className="page together lc">
        <header className="guide__top">
          <span className="sub__back">
            <button className="icon-btn" onClick={() => navigate('/together')} aria-label="חזרה">
              <IconBack />
            </button>
            <h1 className="page__title">על אותו טלפון</h1>
          </span>
        </header>
        <p className="lc__how">שניים, טלפון אחד. כותבים שמות, בוחרים משחק ומעבירים מיד ליד.</p>
        <div className="lc__names">
          {([0, 1] as const).map((w) => (
            <input key={w} value={names[w]} onChange={(e) => setNames(w ? [names[0], e.target.value] : [e.target.value, names[1]])} maxLength={14} placeholder={`שחקן ${w + 1}`} aria-label={`השם של שחקן ${w + 1}`} autoComplete="off" />
          ))}
        </div>
        <button className="pmode is-together" onClick={() => begin('pairs')}>
          <i aria-hidden="true">🃏</i>
          <span>
            <b>זיכרון בתורות</b>
            <small>מצאתם זוג? עוד תור. מי שאוסף יותר זוגות מנצח</small>
          </span>
        </button>
        <button className="pmode is-story" onClick={() => begin('hangman')}>
          <i aria-hidden="true">🎈</i>
          <span>
            <b>איש תלוי</b>
            <small>כל אחד כותב מילה סודית לשני. מי שטועה פחות מנצח</small>
          </span>
        </button>
      </div>
    );
  return (
    <div className="page tb">
      <header className="playbar">
        <button className="icon-btn" onClick={() => (end || window.confirm('לצאת מהמשחק?')) && setGame(null)} aria-label="יציאה">
          <IconBack />
        </button>
        <div className="playbar__title">
          <span className="playbar__name">{game.kind === 'pairs' ? 'זיכרון בתורות' : 'איש תלוי'}</span>
          <span className="playbar__level">
            {iso(said[0])} {wins[0]} · {wins[1]} {iso(said[1])}
          </span>
        </div>
        <div className="playbar__end" />
      </header>
      {game.kind === 'pairs' ? <LocalPairs key={game.n} names={said} first={game.first} onEnd={finish} /> : <LocalHangman key={game.n} names={said} first={game.first} onEnd={finish} />}
      {end && (
        <div className="duel-end is-won" role="dialog" aria-label="תוצאת המשחק">
          <Confetti pieces={24} balloons={0} />
          <div className="duel-end__card">
            <h2>{end.won === null ? 'תיקו!' : `${iso(said[end.won])} מנצח את הסיבוב! 🏆`}</h2>
            <p>{end.line}</p>
            <p className="tb__final">
              {iso(said[0])} {wins[0]} · {wins[1]} {iso(said[1])}
            </p>
            <button className="k-btn k-btn--primary" onClick={() => begin(game.kind)}>
              עוד משחק
            </button>
            <button className="k-btn k-btn--secondary" onClick={() => setGame(null)}>
              לבחור משחק אחר
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function LocalPairs({ names, first, onEnd }: { names: Names; first: Who; onEnd(won: Who | null, line: string): void }) {
  const [cards] = useState(() => (pairs.generate(createRng(randomSeed('pairs')), 2) as PairsPuzzle).cards);
  const id = (w: Who) => String(w);
  const [t, setT] = useState<Board>(() => ({ kind: 'pairs', until: 0, n: cards.length, turn: id(first), owners: {}, open: [], faces: {}, last: null, seq: 0 }));
  const have = (b: Board, w: Who) => Object.values(b.owners).filter((o) => o === id(w)).length / 2;
  const move = async ({ flip }: { flip?: number }) => {
    if (flip === undefined || t.faces[flip] || t.owners[flip]) return;
    const face = cards[flip]!, a = t.open[0];
    if (a === undefined) return setT({ ...t, open: [flip], faces: { ...t.faces, [flip]: face }, last: null });
    const hit = cards[a] === face, faces: Record<string, string> = { ...t.faces, [flip]: face };
    const last = { cells: [a, flip] as const, faces: [cards[a]!, face] as const, hit, by: t.turn, seq: t.seq + 1 };
    if (!hit) {
      delete faces[a];
      delete faces[flip];
      return setT({ ...t, open: [], faces, last, seq: t.seq + 1, turn: id(other(Number(t.turn) as Who)) });
    }
    const next: Board = { ...t, open: [], faces, owners: { ...t.owners, [a]: t.turn, [flip]: t.turn }, last, seq: t.seq + 1 };
    sfx.pop();
    setT(next);
    if (Object.keys(next.owners).length === cards.length) {
      const [x, y] = [have(next, 0), have(next, 1)];
      onEnd(x === y ? null : x > y ? 0 : 1, `${iso(names[0])}: ${x} זוגות, ${iso(names[1])}: ${y}`);
    }
  };
  const now = Number(t.turn) as Who;
  return (
    <>
      <p className="tb__score">
        <span className="is-mine">
          {iso(names[0])} <b>{have(t, 0)}</b>
        </span>
        <span className="is-theirs">
          <b>{have(t, 1)}</b> {iso(names[1])}
        </span>
      </p>
      <div className="tb__board">
        <PairsTable t={t} me={id(0)} rival={names[1]} live turnOf={iso(names[now])} onMove={(m) => move(m as { flip?: number })} />
      </div>
    </>
  );
}

const LIVES = 8;
type Part = { readonly word: string; readonly guessed: readonly string[] };
const missesIn = (p: Part) => p.guessed.filter((l) => !normalize(p.word).includes(l)).length;
const lettersIn = (word: string) => new Set([...normalize(word)].filter((c) => LETTERS.includes(c)));
const foundIn = (p: Part) => [...lettersIn(p.word)].every((l) => p.guessed.includes(l));

/** Each in turn: one writes while the other looks away, then the phone goes over and the other guesses. */
function LocalHangman({ names, first, onEnd }: { names: Names; first: Who; onEnd(won: Who | null, line: string): void }) {
  const [writer, setWriter] = useState<Who>(first);
  const [step, setStep] = useState<'write' | 'pass' | 'guess' | 'after'>('write');
  const [text, setText] = useState('');
  const [part, setPart] = useState<Part>({ word: '', guessed: [] });
  const [before, setBefore] = useState<{ misses: number; found: boolean } | null>(null);
  const guesser = other(writer), misses = missesIn(part), found = part.word !== '' && foundIn(part), over = found || misses >= LIVES;
  const need = lettersIn(text).size;
  const pick = (letter: string) => {
    if (over || part.guessed.includes(letter)) return;
    const p = { ...part, guessed: [...part.guessed, letter] };
    setPart(p);
    if (foundIn(p) || missesIn(p) >= LIVES) setStep('after');
  };
  const goOn = () => {
    const mine = { misses, found };
    if (!before) {
      setBefore(mine);
      setWriter(guesser);
      setText('');
      setPart({ word: '', guessed: [] });
      return setStep('write');
    }
    // The first to guess was the one who writes now.
    const a = before, b = mine, score = (x: { misses: number; found: boolean }) => (x.found ? x.misses : LIVES + 1);
    onEnd(score(a) === score(b) ? null : score(a) < score(b) ? writer : guesser, `${iso(names[writer])}: ${a.found ? `${a.misses} טעויות` : 'לא נמצאה'}, ${iso(names[guesser])}: ${b.found ? `${b.misses} טעויות` : 'לא נמצאה'}`);
  };
  if (step === 'write')
    return (
      <form className="tb__write lc__write" onSubmit={(e) => (e.preventDefault(), need >= 2 && (setPart({ word: text.trim(), guessed: [] }), setStep('pass')))}>
        <h2>
          {iso(names[writer])}, מילה סודית בשביל {iso(names[guesser])}
        </h2>
        <p className="tb__note">{iso(names[guesser])}, לא להציץ עכשיו 🙈</p>
        <input value={text} onChange={(e) => setText(e.target.value.replace(/[^א-ת ׳־'-]/g, '').replace(/'/g, '׳'))} maxLength={18} placeholder="מילה או צירוף" aria-label="המילה הסודית" autoComplete="off" autoCorrect="off" />
        <button className="k-btn k-btn--primary" disabled={need < 2}>
          להסתיר את המילה
        </button>
      </form>
    );
  if (step === 'pass')
    return (
      <div className="tb__write lc__write">
        <h2>מעבירים את הטלפון אל {iso(names[guesser])} 📱</h2>
        <button className="k-btn k-btn--primary" onClick={() => setStep('guess')}>
          זה אצלי, מתחילים
        </button>
      </div>
    );
  const inWord = lettersIn(part.word);
  return (
    <div className="tb__board">
      <div className="hg tb__hang">
        <p className="hg__kind">
          <b>{iso(names[guesser])}</b>, איזו מילה הסתירו לך?
        </p>
        <div className="pz__stage">
          <Balloons left={Math.max(0, LIVES - misses)} all={LIVES} happy={found} />
        </div>
        <HiddenWord word={part.word} open={new Set(part.guessed.filter((l) => inWord.has(l)))} over={over} />
        {over ? (
          <button className="k-btn k-btn--primary" onClick={goOn}>
            {found ? 'נמצאה! ' : 'הבלונים נגמרו. '}
            {before ? 'לתוצאה' : 'מתחלפים'}
          </button>
        ) : (
          <LetterBoard hit={new Set(part.guessed.filter((l) => inWord.has(l)))} miss={new Set(part.guessed.filter((l) => !inWord.has(l)))} disabled={over} onPick={pick} />
        )}
      </div>
    </div>
  );
}
