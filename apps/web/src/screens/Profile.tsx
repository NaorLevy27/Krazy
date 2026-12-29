import { IconGear } from '@krazy/ui';
import { collectionStatus, heatLevel, HEAT_ICON } from '@krazy/economy';
import { streak } from '@krazy/storage';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { useAvatar } from '../app/avatar';
import { cityName } from '../app/cityName';
import { gx, useSettings } from '../app/settings';
import { useWallet } from '../app/wallet';
import { HeatBar, heatNumber, HeatRadar } from '../components/Heat';
import { TabBar } from '../components/TabBar';
import { HelpButton } from '../components/HelpButton';
import { Sheet } from '../components/Sheet';
import { Tour } from '../components/Tour';
import { FIRST, PROFILE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { WalletStars } from '../components/WalletStars';
import { AvatarArt } from '../world/AvatarArt';
import { registry } from '../app/games';

interface Tile { to: string; emoji: string; title: string; meta: string; badge?: number }

/** "Me": who she is in Krazy, and every door that leads to something of hers. */
export function Profile() {
  const navigate = useNavigate();
  const settings = useSettings();
  const avatar = useAvatar();
  const wallet = useWallet();
  const level = heatLevel(wallet.heat.total);
  const tour = useTour('profile', true);
  const [history, setHistory] = useState(false);
  const [ach, setAch] = useState<{ done: number; all: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void loadAchievements().then((list) => alive && setAch({ done: list.filter((a) => a.done).length, all: list.length }));
    return () => {
      alive = false;
    };
  }, [wallet.results]);

  const name = settings.name.trim();
  const solved = wallet.results.filter((r) => r.result.solved).length;
  const fromGames = wallet.results.reduce((s, r) => s + r.stars, 0);
  const days = streak(wallet.results);
  const cols = useMemo(() => collectionStatus(wallet.owned, wallet.bonusIds), [wallet.owned, wallet.bonusIds]);
  const colsDone = cols.filter((c) => c.done).length;
  const recent = [...wallet.results].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 12);

  // Only what is about her: places of the city (house, wardrobe, arcade, museum) open from
  // the city's places menu; settings from the gear.
  const tiles: Tile[] = [
    { to: '/achievements', emoji: '🏆', title: 'הישגים', meta: ach ? `${ach.done} מתוך ${ach.all}` : '…' },
    { to: '/museum', emoji: '✨', title: 'אוספים', meta: `${colsDone} מתוך ${cols.length} הושלמו` },
  ];



  return (
    <div className="page prof">
      <header className="shop__head">
        <h1 className="shop__title">אני</h1>
        <span className="head-end">
          <WalletStars />
          <button className="icon-btn" onClick={() => navigate('/settings')} aria-label="הגדרות">
            <IconGear size={20} />
          </button>
          <HelpButton onClick={tour.start} />
        </span>
      </header>

      <section className="prof__card">
        <button className="prof__avatar" onClick={() => navigate('/me')} aria-label="לעצב את הדמות">
          <svg viewBox="-44 -88 88 96" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
        </button>
        <div className="prof__who">
          <h2>{name || gx('[השחקנית|השחקן] שלנו')}</h2>
          <p className="prof__title">👑 ראש העיר של {cityName()}</p>
          <div className="prof__level">
            <span>
              רמה {level.level} · {level.title}
            </span>
            <HeatBar total={wallet.heat.total} />
            <small>
              {heatNumber(wallet.heat.total)} {HEAT_ICON}
              {level.to !== null && ` · עוד ${heatNumber(level.to - wallet.heat.total)} לרמה ${level.level + 1}`}
            </small>
          </div>
        </div>
      </section>

      <section className="prof__stats" aria-label="סטטיסטיקה">
        <button onClick={() => setHistory(true)} disabled={!recent.length}>
          <b>{solved}</b>
          <span>פאזלים נפתרו{recent.length > 0 && ' ‹'}</span>
        </button>
        <div>
          <b>{heatNumber(wallet.lifetime)}</b>
          <span>כוכבים שהרווחת</span>
        </div>
        <div>
          <b>{days}</b>
          <span>ימים ברצף</span>
        </div>
        {/* The same stars as the counter above: where they came from, and where they went. */}
        {wallet.lifetime > 0 && (
          <p className="prof__sum">
            {fromGames} ממשחקים + {wallet.lifetime - fromGames} מבונוסים − {wallet.lifetime - wallet.stars} שהוצאת = <b>{wallet.stars} ★ בארנק</b>
          </p>
        )}
      </section>

      <HeatRadar events={wallet.heat.events} />

      <section className="prof__grid">
        {tiles.map((t) => (
          <button key={t.to} className="prof__tile" onClick={() => navigate(t.to)}>
            <span className="prof__emoji" aria-hidden="true">
              {t.emoji}
            </span>
            <span className="prof__text">
              <b>{t.title}</b>
              <small>{t.meta}</small>
            </span>
            {t.badge ? <i className="prof__badge">{t.badge}</i> : null}
          </button>
        ))}
      </section>
      <Sheet open={history} onClose={() => setHistory(false)} label="לאחרונה">
        <section className="prof__recent">
          <h2 className="store-sheet__title">לאחרונה</h2>
          <ul>
            {recent.map((r) => (
              <li key={`${r.gameId}-${r.finishedAt}`}>
                <span>{registry.get(r.gameId)?.meta.name ?? r.gameId}</span>
                <b>{r.stars ? `+${r.stars} ★` : r.result.solved ? '✓' : '—'}</b>
                <time>{ago(r.finishedAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      </Sheet>
      <TabBar />
      <Tour steps={tour.first ? FIRST.profile : PROFILE_TOUR} open={tour.open} onClose={tour.close} />
    </div>
  );
}

/** "5 דק׳", "3 שע׳", "אתמול", or a date: when it happened, in a few letters. */
function ago(at: number): string {
  const min = Math.round((Date.now() - at) / 60_000);
  if (min < 1) return 'עכשיו';
  if (min < 60) return `לפני ${min} דק׳`;
  const h = Math.round(min / 60);
  if (h < 24) return `לפני ${h} שע׳`;
  if (h < 48) return 'אתמול';
  return new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
}
