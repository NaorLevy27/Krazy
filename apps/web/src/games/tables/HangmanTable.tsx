import { LETTERS, normalize } from '@krazy/lexicon';
import { useState } from 'react';
import type { HangmanTable as State } from '../../online/table';
import { Balloons } from '../hangman/Balloons';
import { HiddenWord, LetterBoard } from '../hangman/LetterBoard';
import '../crossword/crossword.css';
import '../hangman/hangman.css';

const LIVES = 8;

export function HangmanTable({ t, me, rival, live, onMove }: { t: State; me: string; rival: string; live: boolean; onMove(m: object): Promise<unknown> }) {
  return t.phase === 'write' ? <Write t={t} rival={rival} live={live} onMove={onMove} /> : <Guess t={t} me={me} rival={rival} live={live} onMove={onMove} />;
}

function Write({ t, rival, live, onMove }: { t: State; rival: string; live: boolean; onMove(m: object): Promise<unknown> }) {
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [bad, setBad] = useState(false);
  const count = [...normalize(word)].filter((c) => LETTERS.includes(c)).length;
  if (t.wrote.me)
    return (
      <div className="tb__write">
        <p>
          המילה שלך ל{rival}: <b>{t.given}</b>
        </p>
        <p className="tb__turn">מחכים למילה מ{rival}…</p>
      </div>
    );
  return (
    <form
      className="tb__write"
      onSubmit={(e) => {
        e.preventDefault();
        setBad(false);
        void onMove({ word: word.trim(), hint: hint.trim() }).catch(() => setBad(true));
      }}
    >
      <h2>מילה סודית בשביל {rival}</h2>
      <input value={word} onChange={(e) => setWord(e.target.value.replace(/[^א-ת ׳־'-]/g, '').replace(/'/g, '׳'))} maxLength={18} placeholder="מילה או צירוף" aria-label="המילה הסודית" autoComplete="off" autoCorrect="off" />
      <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={30} placeholder="רמז קטן, אם רוצים" aria-label="רמז" autoComplete="off" />
      {bad && <p className="fr-error" role="alert">צריך מילה בעברית, מ־2 עד 18 אותיות</p>}
      <button className="k-btn k-btn--primary" disabled={!live || count < 2}>
        לשלוח את המילה
      </button>
      {t.wrote.them && <p className="tb__note">המילה שלך כבר מוכנה, מחכים רק לך</p>}
    </form>
  );
}

function Guess({ t, me, rival, live, onMove }: { t: State; me: string; rival: string; live: boolean; onMove(m: object): Promise<unknown> }) {
  const word = t.word ?? '', guessed = [...(t.guessed ?? '')];
  const ended = t.ended[me];
  const inWord = new Set([...normalize(word)]);
  const open = new Set(guessed.filter((l) => inWord.has(l)));
  const miss = new Set(guessed.filter((l) => !inWord.has(l)));
  // Tapped, and the answer is on its way: the key is taken at once.
  const [sent, setSent] = useState<string | null>(null);
  const pick = (letter: string) => {
    if (sent) return;
    setSent(letter);
    void onMove({ letter }).catch(() => undefined).finally(() => setSent(null));
  };
  const theirLeft = [...(t.rival?.word ?? '')].filter((c) => c === '_').length;
  return (
    <div className="hg tb__hang">
      <p className="hg__kind">{t.hint ? <>רמז: <b>{t.hint}</b></> : `המילה מ${rival}`}</p>
      <div className="pz__stage">
        <Balloons left={Math.max(0, LIVES - (t.misses ?? 0))} all={LIVES} happy={ended?.found} />
      </div>
      <HiddenWord word={word} open={ended && !ended.found ? open : new Set([...open, ...(ended?.found ? inWord : [])])} over={Boolean(ended)} />
      <p className="tb__rival" role="status">
        {rival}: {'🎈'.repeat(Math.max(0, LIVES - (t.rival?.misses ?? 0))) || '💦'} · {theirLeft ? `חסרות ${theirLeft} אותיות` : 'המילה נמצאה'}
      </p>
      {ended && t.phase !== 'done' ? <p className="tb__turn">{ended.found ? 'מצאת!' : 'הבלונים נגמרו.'} מחכים ל{rival}…</p> : <LetterBoard hit={open} miss={miss} disabled={!live || Boolean(ended) || Boolean(sent)} onPick={pick} />}
    </div>
  );
}
