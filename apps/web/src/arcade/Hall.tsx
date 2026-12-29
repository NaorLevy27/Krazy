import { FUN, HALLS, hasKrazyk, heatLevel, inSet, isSeason, krazykAt, LEGEND, nightChoices, pullPrice, readKrazyk, seasonAt, seriesById, SET, SPARKS_FOR_NIGHT } from '@krazy/economy';
import { krazyBoxUrl } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { sfx } from '../app/sound';
import { ARCADE_TOUR, FIRST } from '../app/tours';
import { useTour } from '../app/useTour';
import { ALL_KRAZYKS, useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { HelpButton } from '../components/HelpButton';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { WalletCoins } from '../components/WalletCoins';
import { AvatarArt } from '../world/AvatarArt';
import { useBuddy } from './Buddy';
import { KrazykPic } from './KrazykPic';
import { nextMissing } from './next';

/** The arcade: a lit room of machines, the player in it, and everything a tap away. */
export function Hall() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { shelf, freePulls, tickets } = wallet;
  const avatar = useAvatar(), buddy = useBuddy();
  const level = heatLevel(wallet.heat.total).level;
  const [at, setAt] = useState(0);
  const [night, setNight] = useState(false);
  const tour = useTour('arcade', true);
  const season = seasonAt(Date.now());
  const hall = HALLS[at]!, locked = hall.level > level;
  const machines = at === 0 ? [season.id, ...hall.machines] : hall.machines;
  const goal = nextMissing(shelf, wallet.machines);
  const mine = useMemo(() => [...shelf.count.keys()].reverse().slice(0, 9), [shelf]);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!cheer) return;
    const t = window.setTimeout(() => setCheer(false), 1400);
    return () => window.clearTimeout(t);
  }, [cheer]);
  const ready = shelf.sparks >= SPARKS_FOR_NIGHT;
  return (
    <div className={`page page--tabs hall is-${hall.id}`}>
      <header className="hall__top">
        <h1>
          <span>אולם</span> הארקייד
        </h1>
        <span className="head-end">
          <WalletCoins />
          <HelpButton onClick={tour.start} />
        </span>
      </header>

      <nav className="hall__tabs" aria-label="אולמות">
        {HALLS.map((h, i) => (
          <button key={h.id} className={i === at ? 'is-on' : ''} aria-pressed={i === at} onClick={() => setAt(i)}>
            {h.level > level ? '🔒 ' : ''}
            {h.name}
          </button>
        ))}
      </nav>

      <section className={`hall__room ${locked ? 'is-locked' : ''}`} aria-label={hall.name}>
        <div className="hall__lamps" aria-hidden="true" />
        <button className="hall__ledge" onClick={() => navigate('/arcade/shelf')} aria-label="למדף שלי">
          {mine.length ? (
            mine.map((k, n) => {
              const r = readKrazyk(k)!;
              return <KrazykPic key={k} machine={r.series} i={r.i} size={34} how={shelf.shining.has(k) ? 'shine' : ''} className={`is-bob n${n % 3}`} mute />;
            })
          ) : (
            <small>כאן יעמדו הקרייזיקים שלך</small>
          )}
        </button>
        <div className="hall__row">
          {machines.map((m) => (
            <Cabinet key={m} id={m} locked={locked} have={inSet(shelf, m)} legend={hasKrazyk(shelf, m, LEGEND)} free={freePulls > 0} star={m === (goal?.series ?? season.id)} days={isSeason(m) ? season.daysLeft : null} onOpen={() => (sfx.coinIn(), navigate(`/arcade/${m}`))} />
          ))}
        </div>
        <div className="hall__floor">
          <button className="hall__me" onClick={() => setCheer(true)} aria-label="הדמות שלי">
            <svg viewBox="-36 -80 72 86" aria-hidden="true">
              <AvatarArt a={avatar} cheer={cheer} wave={!cheer} />
            </svg>
          </button>
          {buddy && (
            <button className={`hall__buddy ${cheer ? 'is-hop' : ''}`} onClick={() => setCheer(true)} aria-label={`${krazykAt(buddy.series, buddy.i).name}, המלווה`}>
              <KrazykPic machine={buddy.series} i={buddy.i} size={52} face={cheer ? 'happy' : ''} mute />
            </button>
          )}
          <p className="hall__say">
            {locked ? (
              <>נפתח ברמת חריפות {hall.level} 🌶️. עכשיו רמה {level}</>
            ) : shelf.pulls === 0 ? (
              'המשיכה הראשונה חינם, ובטוח תופסת!'
            ) : freePulls > 0 ? (
              freePulls > 1 ? `יש לך ${freePulls} משיכות חינם!` : 'יש לך משיכה חינם!'
            ) : goal ? (
              <>
                {goal.have ? `עוד ${SET.length - goal.have} לסדרה` : 'סדרה חדשה'}: {seriesById(goal.series)!.name}
              </>
            ) : (
              'כל הסדרות כאן שלמות. איזה אוסף!'
            )}
          </p>
        </div>
      </section>

      <button className={`hall__night ${ready || shelf.night ? 'is-ready' : ''}`} onClick={() => (shelf.night ? navigate(`/arcade/${shelf.night.machine}`) : setNight(true))}>
        <span aria-hidden="true">🌙</span>
        <span>
          <b>{shelf.night ? 'ליל האגדי פתוח עכשיו!' : ready ? 'אפשר לפתוח את ליל האגדי!' : 'ליל האגדי'}</b>
          <i role="meter" aria-valuemin={0} aria-valuemax={SPARKS_FOR_NIGHT} aria-valuenow={Math.min(shelf.sparks, SPARKS_FOR_NIGHT)} aria-label="ניצוצות">
            <i style={{ transform: `scaleX(${shelf.night ? 1 : Math.min(1, shelf.sparks / SPARKS_FOR_NIGHT)})` }} />
          </i>
        </span>
        <small>{shelf.night ? 'להיכנס' : `${Math.min(shelf.sparks, SPARKS_FOR_NIGHT)}/${SPARKS_FOR_NIGHT} ✨`}</small>
      </button>

      <section className="hall__fun" aria-label="מכונות כרטיסים">
        {FUN.map((f) => (
          <button key={f.id} className={`is-${f.id}`} onClick={() => navigate(`/arcade/${f.id}`)}>
            <span aria-hidden="true">{f.icon}</span>
            <b>{f.name}</b>
            <small>
              <Coins n={f.price} size={12} /> · {f.hard}
            </small>
          </button>
        ))}
      </section>

      <nav className="hall__doors" aria-label="עוד באולם">
        <button onClick={() => navigate('/arcade/shelf')}>
          <span aria-hidden="true">👾</span>
          <b>המדף שלי</b>
          <small>
            {shelf.count.size}/{ALL_KRAZYKS}
          </small>
        </button>
        <button onClick={() => navigate('/arcade/prizes')}>
          <span aria-hidden="true">🎟️</span>
          <b>דלפק הפרסים</b>
          <small>{tickets} כרטיסים</small>
        </button>
      </nav>

      <Sheet open={night} onClose={() => setNight(false)} label="ליל האגדי">
        <div className="nightly">
          <h2 className="store-sheet__title">🌙 ליל האגדי</h2>
          <p>כל יום שמושכים בו נותן ניצוץ, ועם תפיסה שניים. עם {SPARKS_FOR_NIGHT} ניצוצות האורות כבים, הזכוכית נפתחת, והאגדי שלך: תוך 5 ניסיונות הוא בטוח נתפס.</p>
          <div className="nightly__pick">
            {nightChoices(shelf, wallet.machines).map((m) => (
              <button key={m} disabled={!ready} onClick={() => void wallet.openNight(m).then((ok) => ok && navigate(`/arcade/${m}`))}>
                <KrazykPic machine={m} i={LEGEND} how={ready ? '' : 'shadow'} size={72} />
                <b>{ready ? krazykAt(m, LEGEND).name : seriesById(m)!.label}</b>
              </button>
            ))}
          </div>
          {!ready && <p className="nightly__left">עוד {SPARKS_FOR_NIGHT - shelf.sparks} ניצוצות</p>}
        </div>
      </Sheet>
      <TabBar />
      <Tour open={tour.open} steps={tour.first ? FIRST.arcade : ARCADE_TOUR} onClose={tour.close} />
    </div>
  );
}

const PILE = [
  [2, 0], [26, 1], [50, 2], [14, 3], [38, 4],
] as const;
/** A claw machine as it stands in the hall: lit, moving, full of closed boxes. */
function Cabinet({ id, have, legend, locked, free, star, days, onOpen }: { id: string; have: number; legend: boolean; locked: boolean; free: boolean; star: boolean; days: number | null; onOpen(): void }) {
  const s = seriesById(id)!;
  return (
    <button className={`cab ${star ? 'hall__star' : ''} ${legend ? 'is-gold' : ''}`} style={{ '--c': s.color } as React.CSSProperties} onClick={onOpen} disabled={locked} aria-label={`${s.label}, ${s.name}. ${have} מתוך ${SET.length}. ${locked ? 'נעול' : free ? 'משיכה חינם' : `${pullPrice(id)} מטבעות`}`}>
      <span className="cab__sign">{s.label}</span>
      <span className="cab__glass" aria-hidden="true">
        <span className="cab__claw">
          <i />
        </span>
        <KrazykPic machine={id} i={LEGEND} how={locked || !legend ? 'shadow' : 'shine'} size={30} className="cab__legend" mute />
        {PILE.map(([x, n]) => (
          <span key={n} className={`cab__spot ${n > 2 ? 'is-up' : ''}`} style={{ insetInlineStart: `${x}%` }}>
            <img className="kzk" src={krazyBoxUrl(s.color)} width={34} height={34} alt="" />
          </span>
        ))}
      </span>
      <span className="cab__panel">
        <b>{s.name}</b>
        <span className="cab__dots" aria-hidden="true">
          {SET.map((_, i) => (
            <i key={i} className={i < have ? 'is-on' : ''} />
          ))}
        </span>
        <small>{locked ? '🔒' : free ? 'חינם!' : <Coins n={pullPrice(id)} size={11} />}</small>
      </span>
      {days !== null && <em className="cab__days">עוד {days} ימים</em>}
    </button>
  );
}
