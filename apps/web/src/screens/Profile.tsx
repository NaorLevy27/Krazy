import { What } from '../components/What';
import { COINS_PER_STAR, heatLevel, HEAT_ICON, krazykAt, SETS } from '@krazy/economy';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { useAvatar } from '../app/avatar';
import { gx, useSettings } from '../app/settings';
import { useWallet } from '../app/wallet';
import { HeatBar, heatNumber } from '../components/Heat';
import { LeagueCard } from '../components/League';
import { MasteryCard } from '../components/Mastery';
import { TabBar } from '../components/TabBar';
import { VersionChip } from '../components/VersionChip';
import { Sheet } from '../components/Sheet';
import { Coins } from '../components/Coin';
import { useBuddy } from '../arcade/Buddy';
import { useMyRoom, useWhole } from '../app/room';
import { firstDolls } from '../arcade/Dolls';
import { DollPic } from '../arcade/DollPic';
import { Purse } from '../components/Purse';
import { useOnline } from '../online/account';
import { usePartyNews } from '../online/party';
import { HeatCard } from '../components/HeatCard';
import { Days } from '../components/Days';
import { useKept } from '../app/net';
import { waitingFor } from '../online/account';
import { howFar, usePass } from './Trail';
import { AvatarArt } from '../world/AvatarArt';
import { registry } from '../app/games';

interface Tile { to: string; emoji: ReactNode; title: string; meta?: string; badge?: number }

/** "Me": everything about the player in one place, friends and settings too. */
export function Profile() {
  const navigate = useNavigate();
  const settings = useSettings();
  const avatar = useAvatar();
  const wallet = useWallet();
  const { session, social, sync } = useOnline(), { flames } = usePartyNews(), pass = usePass(), kept = useKept();
  const whole = useWhole().length, { dolls, look } = useMyRoom();
  const [hot, setHot] = useState(false);
  const level = heatLevel(wallet.heat.total);
  const [history, setHistory] = useState(false);
  const [money, setMoney] = useState(false);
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
  const fromGames = wallet.results.reduce((s, r) => s + r.stars, 0) * COINS_PER_STAR;
  const recent = [...wallet.results].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 12);

  const buddy = useBuddy();
  const tiles: Tile[] = [
    { to: '/me', emoji: '👗', title: 'המלתחה' },
    { to: '/achievements', emoji: '🏆', title: 'הישגים', ...(ach ? { meta: `${ach.done}/${ach.all}` } : {}) },
    { to: '/gifts', emoji: '🎁', title: 'המתנות שלי' },
    { to: '/arcade/sets', emoji: '🧩', title: 'סטים', meta: `${whole}/${SETS.length}` },
    { to: '/trail', emoji: '🗓️', title: 'קרייזי פס', badge: pass.waits, meta: pass.waits ? '' : howFar(pass) },
    { to: '/settings?s=sound', emoji: settings.muted ? '🔇' : '🎵', title: 'סאונד' },
    { to: '/settings', emoji: '⚙️', title: 'הגדרות' },
    { to: '/arcade/mine?dolls', emoji: firstDolls(dolls, look.order, buddy).length ? firstDolls(dolls, look.order, buddy).map((d) => <DollPic key={d.id} d={d} size={26} />) : '🏅', title: 'מדף הבובות', meta: String(dolls.length) },
    { to: '/shelf', emoji: '👾', title: 'המלווה שלי', meta: buddy ? krazykAt(buddy.series, buddy.i).name : 'לבחור' },
  ];

  return (
    <div className="page prof">
      <header className="shop__head">
        <span className="sub__back">
          <h1 className="shop__title">אני</h1>
        </span>
        <span className="head-end">
          <Purse />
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
          <What id="heat" className="prof__title">{HEAT_ICON} {level.title}</What>
          <button className="prof__level" onClick={() => setHot(true)} aria-haspopup="dialog">
            <span>
              רמה {level.level}
            </span>
            <HeatBar total={wallet.heat.total} />
            <small>
              {heatNumber(wallet.heat.total)} {HEAT_ICON}
              {level.to !== null && ` · עוד ${heatNumber(level.to - wallet.heat.total)} לרמה ${level.level + 1} ‹`}
            </small>
          </button>
        </div>
        {flames > 0 && <b className="prof__flames">🔥 {flames}</b>}
      </section>

      <section className="prof__stats" aria-label="סטטיסטיקה">
        <button onClick={() => setHistory(true)} disabled={!recent.length}>
          <b>{solved}</b>
          <span>פאזלים נפתרו{recent.length > 0 && ' ‹'}</span>
        </button>
        <button onClick={() => setMoney(true)} disabled={!wallet.lifetime}>
          <b>{heatNumber(wallet.lifetime)}</b>
          <span>מטבעות שהרווחת{wallet.lifetime > 0 && ' ‹'}</span>
        </button>
        <Days cell />
      </section>

      <LeagueCard />
      <MasteryCard />

      <section className="prof__grid">
        {tiles.map((t) => (
          <button key={t.to} className="prof__tile" onClick={() => navigate(t.to)}>
            <span className="prof__emoji" aria-hidden="true">
              {t.emoji}
            </span>
            <b>{t.title}</b>
            {t.meta && <small>{t.meta}</small>}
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
                <b>{r.stars ? <Coins n={r.stars * COINS_PER_STAR} sign="+" /> : r.result.solved ? '✓' : '—'}</b>
                <time>{ago(r.finishedAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      </Sheet>
      <Sheet open={money} onClose={() => setMoney(false)} label="המטבעות שלי">
        {/* The same coins as the counter: where they came from, and where they went. */}
        <section className="prof__recent">
          <h2 className="store-sheet__title">המטבעות שלי</h2>
          <ul>
            {([['ממשחקים', <Coins n={fromGames} sign="+" />], ['מבונוסים ומתנות', <Coins n={wallet.lifetime - fromGames} sign="+" />], ['הוצאת', <Coins n={wallet.lifetime - wallet.coins} sign="−" />], ['בארנק עכשיו', <Coins n={wallet.coins} />]] as const).map(([what, n]) => (
              <li key={what}>
                <span>{what}</span>
                <b>{n}</b>
              </li>
            ))}
          </ul>
        </section>
      </Sheet>
      <button className={`prof__acc ${session ? '' : 'is-guest'}`} onClick={() => navigate('/settings?s=account')}>
        <span aria-hidden="true">🔑</span>
        <span>
          <b>החשבון שלי</b>
          <small>{!session ? 'ההתקדמות שמורה רק בטלפון הזה. לפתוח חשבון' : <><bdi>{session.name}</bdi> · {sync === 'offline' || sync === 'error' ? 'ממתין לחיבור' : 'שמור בענן ✓'}</>}</small>
        </span>
        <i aria-hidden="true">‹</i>
      </button>
      <HeatCard open={hot} onClose={() => setHot(false)} />
      <footer className="prof__foot">
        <button onClick={() => navigate('/guide')}>📖 איך משחקים</button>
        {kept && <button onClick={() => navigate('/settings?s=app')}>✈️ מוכן לאופליין</button>}
        <VersionChip />
      </footer>
      <TabBar />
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
