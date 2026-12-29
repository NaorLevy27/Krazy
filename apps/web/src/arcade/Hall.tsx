import { EVERY, EVERY_TICKETS, FUN, heatLevel, krazykAt, PULL_PRICE, readKrazyk, SPARKS_FOR_NIGHT, WAVES } from '@krazy/economy';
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
import { BOX_COLORS } from './colors';
import { KrazykPic } from './KrazykPic';

const HELLO = ['יאללה, למנוף!', 'היום זה היום של הקופסה הטובה', 'ראית את הקפסולה הזהובה?', 'עוד משיכה אחת ודי. אולי שתיים', 'מי שמייצב את המנוף, מנצח'];

/** The arcade: a lit room of machines, the player in it, and everything a tap away. */
export function Hall() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { shelf, freePulls, tickets } = wallet;
  const avatar = useAvatar(), buddy = useBuddy();
  const level = heatLevel(wallet.heat.total).level;
  const [night, setNight] = useState(false);
  const tour = useTour('arcade', true);
  /** The room is lit by how hot the player is. */
  const light = level >= WAVES[2]!.level ? 'gold' : level >= WAVES[1]!.level ? 'neon' : 'small';
  /** What the character says when it is tapped. */
  const [hello, setHello] = useState('');
  const greet = () => (setHello(HELLO[Math.floor(Math.random() * HELLO.length)]!), setCheer(true));
  const mine = useMemo(() => [...shelf.count.keys()].reverse().slice(0, 9), [shelf]);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!cheer) return;
    const t = window.setTimeout(() => setCheer(false), 1400);
    return () => window.clearTimeout(t);
  }, [cheer]);
  const ready = shelf.sparks >= SPARKS_FOR_NIGHT;
  return (
    <div className={`page page--tabs hall is-${light}`}>
      <header className="hall__top">
        <h1>
          <span>אולם</span> הארקייד
        </h1>
        <span className="head-end">
          <WalletCoins />
          <HelpButton onClick={tour.start} />
        </span>
      </header>

      <section className="hall__room" aria-label="האולם">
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
          <Hero free={freePulls} night={!!shelf.night} onOpen={() => (sfx.coinIn(), navigate('/arcade/claw'))} />
        </div>
        <div className="hall__floor">
          <button className="hall__me" onClick={greet} aria-label="הדמות שלי">
            <svg viewBox="-36 -80 72 86" aria-hidden="true">
              <AvatarArt a={avatar} cheer={cheer} wave={!cheer} />
            </svg>
          </button>
          {buddy && (
            <button className={`hall__buddy ${cheer ? 'is-hop' : ''}`} onClick={greet} aria-label={`${krazykAt(buddy.series, buddy.i).name}, המלווה`}>
              <KrazykPic machine={buddy.series} i={buddy.i} size={52} face={cheer ? 'happy' : ''} mute />
            </button>
          )}
          <p className="hall__say">
            {cheer ? (
              hello
            ) : shelf.pulls === 0 ? (
              'המשיכה הראשונה חינם, ובטוח תופסת!'
            ) : freePulls > 0 ? (
              freePulls > 1 ? `יש לך ${freePulls} משיכות חינם!` : 'יש לך משיכה חינם!'
            ) : (
              `עוד ${EVERY - (shelf.count.size % EVERY)} קרייזיקים חדשים ל־${EVERY_TICKETS} 🎟️`
            )}
          </p>
        </div>
      </section>

      <button className={`hall__night ${ready || shelf.night ? 'is-ready' : ''}`} onClick={() => (shelf.night ? navigate('/arcade/claw') : setNight(true))}>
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
          <p>כל יום שמושכים בו נותן ניצוץ, ועם תפיסה שניים. עם {SPARKS_FOR_NIGHT} ניצוצות האורות כבים, הזכוכית נפתחת, והאגדי שלך: אחרי 3 החמצות המנוף מהודק ובטוח תופס.</p>
          <button className="nightly__box" disabled={!ready} onClick={() => void wallet.openNight().then((ok) => ok && navigate('/arcade/claw'))}>
            <img className="kzk" src={krazyBoxUrl('#ffc21a')} width={104} height={104} alt="" />
            <b>{ready ? 'לכבות את האורות' : 'מי בפנים? רק בלילה ההוא'}</b>
          </button>
          {!ready && <p className="nightly__left">עוד {SPARKS_FOR_NIGHT - shelf.sparks} ניצוצות</p>}
        </div>
      </Sheet>
      <TabBar />
      <Tour open={tour.open} steps={tour.first ? FIRST.arcade : ARCADE_TOUR} onClose={tour.close} />
    </div>
  );
}

const PILE = [
  [4, 0], [27, 1], [50, 2], [73, 3], [15, 4], [38, 5], [61, 6], [28, 7], [50, 8],
] as const;
/** The one claw machine, as it stands in the hall: lit, moving, and full of closed boxes. */
function Hero({ free, night, onOpen }: { free: number; night: boolean; onOpen(): void }) {
  return (
    <button className={`cab hall__star is-hero ${night ? 'is-gold' : ''}`} style={{ '--c': night ? '#ffc21a' : '#ff5ca8' } as React.CSSProperties} onClick={onOpen} aria-label={`מכונת המנוף. ${free ? 'משיכה חינם' : `${PULL_PRICE} מטבעות`}`}>
      <span className="cab__sign">{night ? 'ליל האגדי' : 'KRAZYIKS'}</span>
      <span className="cab__glass" aria-hidden="true">
        <span className="cab__claw">
          <i />
        </span>
        {PILE.map(([x, n]) => (
          <span key={n} className={`cab__spot is-row${n < 4 ? 0 : n < 7 ? 1 : 2}`} style={{ insetInlineStart: `${x}%` }}>
            {n === 5 || n === 2 ? <i className="cab__ball" style={{ '--b': n === 5 ? '#ffc21a' : '#a855ff' } as React.CSSProperties} /> : <img className="kzk" src={krazyBoxUrl(night ? '#ffc21a' : BOX_COLORS[n % BOX_COLORS.length]!)} width={46} height={46} alt="" />}
          </span>
        ))}
      </span>
      <span className="cab__panel">
        <b>מכונת המנוף</b>
        <small>{free ? (free > 1 ? `${free} משיכות חינם!` : 'משיכה חינם!') : <Coins n={PULL_PRICE} size={13} />}</small>
      </span>
    </button>
  );
}
