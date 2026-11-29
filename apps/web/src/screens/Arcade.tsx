import { bestScores, MACHINES, PRIZES, type Prize } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MachineArt } from '../arcade/MachineArt';
import { useArcade } from '../app/arcade';
import { ARCADE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { gx } from '../app/settings';
import { HelpButton } from '../components/HelpButton';
import { Tour } from '../components/Tour';
import { WalletStars } from '../components/WalletStars';
import { NpcLine } from '../world/NpcLine';

/** The arcade: real machines paid in stars, paying out tickets for the prize counter. */
export function Arcade() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const arcade = useArcade();
  const best = bestScores(arcade.book);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const prizesRef = useRef<HTMLHeadingElement>(null);
  const tour = useTour('arcade', arcade.hasArcade);

  useEffect(() => {
    if (hash === '#prizes') prizesRef.current?.scrollIntoView({ block: 'start' });
  }, [hash]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const take = async (p: Prize) => {
    if (busy) return;
    if (p.once && arcade.owns(p)) return setToast('כבר יש לך את זה 🙂');
    if (p.level > arcade.level) return setToast(`יגיע לדלפק בארקייד ברמה ${p.level}`);
    if (arcade.tickets < p.tickets) return setToast(`חסרים עוד ${p.tickets - arcade.tickets} 🎟️`);
    setBusy(true);
    const ok = await arcade.redeem(p);
    setBusy(false);
    setToast(ok ? `${p.emoji} ${p.name} — שלך!` : 'משהו לא הסתדר, נסי שוב');
  };

  return (
    <div className="page venue arc">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate('/world')} aria-label="חזרה לעיר">
          <IconBack />
        </button>
        <h1 className="shop__title">הארקייד</h1>
        <span className="arc__tix" aria-label={`${arcade.tickets} כרטיסים`}>
          🎟️ {arcade.tickets}
        </span>
        <WalletStars />
        <HelpButton onClick={tour.start} />
      </header>

      {!arcade.hasArcade ? (
        <div className="arc__gate">
          <span style={{ fontSize: 48 }}>🕹️</span>
          <b>הארקייד עוד לא נבנה</b>
          <p>אפשר לקנות אותו בחנות של העיר (נפתח בעיר ברמה 3). אחרי שהוא עומד, המכונות כאן נדלקות.</p>
          <button className="k-btn k-btn--primary" onClick={() => navigate('/shop')}>
            לחנות
          </button>
        </div>
      ) : (
        <>
          <NpcLine who="max" text={gx(`[ברוכה|ברוך] הבא[ה|] לארקייד! כל מכונה עולה כמה כוכבים, ומה שמשחקים טוב יוצא בכרטיסים. ${arcade.level < 5 ? 'כשמשדרגים את הבניין בעיר, נדלקות כאן מכונות ופרסים חדשים.' : ''}`)} />
          <div className="arc__floor">
            {MACHINES.map((m) => {
              const locked = arcade.level < m.level;
              return (
                <button key={m.id} className={`arc__cab ${locked ? 'is-locked' : ''}`} style={{ ['--c' as string]: m.color }} onClick={() => navigate(`/arcade/${m.id}`)}>
                  {locked && <span className="arc__lock">🔒 רמה {m.level}</span>}
                  <MachineArt id={m.id} color={m.color} />
                  <b>{m.name}</b>
                  <small>{m.blurb}</small>
                  {best[m.id] ? <span className="arc__best">🏅 שיא {best[m.id]}</span> : null}
                  <span className="arc__price">⭐ {m.price}</span>
                </button>
              );
            })}
          </div>

          <h2 className="arc__h" id="prizes" ref={prizesRef}>
            דלפק הפרסים
          </h2>
          <div className="arc__prizes">
            {PRIZES.map((p) => {
              const owned = p.once && arcade.owns(p);
              const locked = p.level > arcade.level;
              const afford = !owned && !locked && arcade.tickets >= p.tickets;
              return (
                <button key={p.id} className={`arc__prize ${owned ? 'is-owned' : ''} ${locked ? 'is-locked' : ''} ${afford ? 'is-afford' : ''}`} onClick={() => take(p)} disabled={busy}>
                  <span>{p.emoji}</span>
                  <b>{p.name}</b>
                  <small>{owned ? '✓ שלך' : locked ? `🔒 רמה ${p.level}` : `🎟️ ${p.tickets}`}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
      {toast && (
        <div className="arc__toast" role="status">
          {toast}
        </div>
      )}
      <Tour steps={ARCADE_TOUR} open={tour.open} onClose={tour.close} />
    </div>
  );
}
