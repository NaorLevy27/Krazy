import { bestScores, machineById, PLUSH_PREFIX, type Machine } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Claw, CLAW_TOYS } from '../arcade/Claw';
import { Hockey } from '../arcade/Hockey';
import { Hoops } from '../arcade/Hoops';
import { MachineArt } from '../arcade/MachineArt';
import { Reaction } from '../arcade/Reaction';
import { Tetris } from '../arcade/Tetris';
import { Pusher } from '../arcade/Pusher';
import { Pinball } from '../arcade/Pinball';
import { Whack } from '../arcade/Whack';
import { useArcade } from '../app/arcade';
import { gx } from '../app/settings';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';

type Step = 'intro' | 'confirm' | 'paying' | 'play' | 'result';
interface Result { score: number; won: boolean; tickets: number; record: boolean; toy?: { emoji: string; fresh: boolean } }

/** One machine: what it is, pay (after a yes), play, and the tickets that come out. */
export function ArcadeMachine() {
  const { machine: mid = '' } = useParams();
  const m = machineById(mid);
  if (!m) return <Navigate to="/arcade" replace />;
  return <MachineRoom key={m.id} m={m} />;
}

function MachineRoom({ m }: { m: Machine }) {
  const navigate = useNavigate();
  const wallet = useWallet();
  const arcade = useArcade();
  const [step, setStep] = useState<Step>('intro');
  const [missing, setMissing] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const play = useRef<string | null>(null);
  const toy = useRef<{ gives: string; emoji: string; fresh: boolean } | null>(null);
  const best = bestScores(arcade.book)[m.id] ?? 0;
  const locked = !arcade.hasArcade || arcade.level < m.level;
  const finishRef = useRef(arcade.finish);
  finishRef.current = arcade.finish;

  // Leaving mid-game still closes the play (it was paid for), so nothing is left half-open.
  useEffect(
    () => () => {
      if (play.current) finishRef.current(play.current, m.id, 0);
    },
    [m.id],
  );

  // A ref, not state: two quick taps land before a re-render, and must still pay once.
  const paying = useRef(false);
  const start = async () => {
    if (step !== 'confirm' || paying.current) return;
    paying.current = true;
    setStep('paying');
    const r = await arcade.pay(m);
    paying.current = false;
    if (!r.ok) {
      setMissing(r.missing);
      setStep('intro');
      return;
    }
    play.current = r.id;
    toy.current = null;
    setRound((n) => n + 1);
    setStep('play');
  };

  const end = async (score: number, won = false) => {
    const id = play.current;
    if (!id) return;
    play.current = null;
    let extra = 0;
    let shown: Result['toy'];
    if (m.id === 'claw' && toy.current) {
      const t = toy.current;
      const r = await wallet.buyOnce(`${PLUSH_PREFIX}${t.gives}`, 0);
      t.fresh = r.ok;
      // A plush she already has turns into tickets.
      if (!r.ok) extra = 6;
      shown = { emoji: t.emoji, fresh: t.fresh };
    }
    const tickets = arcade.finish(id, m.id, score, won, extra);
    // A short beat so the last moment of the game is seen before the card.
    window.setTimeout(() => {
      setResult({ score, won, tickets, record: score > best && score > 0, toy: shown });
      setStep('result');
    }, 700);
  };

  const stars = wallet.stars;
  const short = Math.max(0, m.price - stars);

  return (
    <div className="mach" style={{ ['--c' as string]: m.color }}>
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate('/arcade', { replace: true })} aria-label="חזרה לארקייד">
          <IconBack />
        </button>
        <h1 className="shop__title">{m.name}</h1>
        {step === 'play' ? <span className="arc__tix">🎟️ {arcade.tickets}</span> : <WalletStars />}
      </header>
      <div className="mach__body">
        {(step === 'intro' || step === 'confirm' || step === 'paying') && (
          <div className="mach__card">
            <MachineArt id={m.id} color={m.color} />
            <h2>{m.name}</h2>
            <p>{m.howTo}</p>
            <div className="mach__meta">
              <span>⭐ {m.price} למשחק</span>
              <span>🏅 שיא: {best}</span>
              <span>🎟️ {arcade.tickets} כרטיסים</span>
            </div>
            {locked ? (
              <p className="mach__short">{!arcade.hasArcade ? 'קודם צריך לבנות את הארקייד בעיר.' : `המכונה הזאת נפתחת בארקייד ברמה ${m.level}. משדרגים את הבניין בעיר.`}</p>
            ) : step === 'intro' ? (
              <>
                {(missing > 0 || short > 0) && (
                  <p className="mach__short">
                    {gx(`חסרים עוד ${missing || short} ⭐ למשחק הזה. פאזל אחד או שניים, ואת[ ה|ה] כאן שוב!`)}
                  </p>
                )}
                <button className="mach__pay" disabled={short > 0} onClick={() => (setMissing(0), setStep('confirm'))}>
                  לשחק · ⭐ {m.price}
                </button>
              </>
            ) : (
              <>
                <p className="mach__short">
                  לשלם {m.price} ⭐ ולהתחיל? יישארו לך {stars - m.price} ⭐.
                </p>
                <button className="mach__pay" disabled={step === 'paying'} onClick={start}>
                  {step === 'paying' ? 'רגע…' : `כן, לשלם ${m.price} ⭐`}
                </button>
                <button className="mach__ghost" disabled={step === 'paying'} onClick={() => setStep('intro')}>
                  לא עכשיו
                </button>
              </>
            )}
          </div>
        )}

        {step === 'play' && (
          <div key={round}>
            {m.id === 'whack' && <Whack onEnd={end} />}
            {m.id === 'hoops' && <Hoops onEnd={end} />}
            {m.id === 'reaction' && <Reaction onEnd={end} />}
            {m.id === 'tetris' && <Tetris onEnd={end} />}
            {m.id === 'hockey' && <Hockey onEnd={end} />}
            {m.id === 'pusher' && <Pusher onEnd={end} />}
            {m.id === 'pinball' && <Pinball onEnd={end} />}
            {m.id === 'claw' && (
              <Claw
                onEnd={end}
                onToy={(gives) => {
                  const t = CLAW_TOYS.find((c) => c.gives === gives);
                  toy.current = { gives, emoji: t?.emoji ?? '🧸', fresh: false };
                }}
              />
            )}
          </div>
        )}

        {step === 'result' && result && (
          <div className="mach__card">
            {result.toy ? (
              <>
                <span style={{ fontSize: 64 }}>{result.toy.emoji}</span>
                <h2>{result.toy.fresh ? 'תפסת בובה!' : 'שוב הבובה הזאת!'}</h2>
                <p>{result.toy.fresh ? 'היא כבר מחכה לך בבית, על המדף.' : 'כבר יש לך אחת כזאת, אז קיבלת כרטיסים במקומה.'}</p>
              </>
            ) : (
              <>
                <span className="mach__result">{m.id === 'claw' ? '😅' : result.score}</span>
                <h2>{m.id === 'claw' ? 'הפעם זה חמק' : m.id === 'hockey' ? (result.won ? 'ניצחת את המכונה!' : 'המכונה ניצחה הפעם') : 'נגמר הזמן!'}</h2>
                {result.record && <span className="mach__new">שיא חדש!</span>}
              </>
            )}
            <span className="mach__tix">+{result.tickets} 🎟️</span>
            <p>יש לך עכשיו {arcade.tickets} כרטיסים.</p>
            {short > 0 ? (
              <p className="mach__short">{gx(`לעוד משחק חסרים ${short} ⭐. פאזל אחד וחוזרים.`)}</p>
            ) : (
              <button className="mach__pay" onClick={() => setStep('confirm')}>
                עוד משחק · ⭐ {m.price}
              </button>
            )}
            <button className="mach__ghost" onClick={() => navigate('/arcade#prizes', { replace: true })}>
              לדלפק הפרסים
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
