import { What } from '../components/What';
import { COINS_PER_STAR, heatLevel, HEAT_ICON } from '@krazy/economy';
import { useEffect, useMemo, useState } from 'react';
import { IconBack } from '@krazy/ui';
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
import { KrazykPic } from '../arcade/KrazykPic';
import { Purse } from '../components/Purse';
import { useOnline } from '../online/account';
import { AvatarArt } from '../world/AvatarArt';
import { registry } from '../app/games';

interface Tile { to: string; emoji: string; title: string; meta: string; badge?: number }

/** "Me": who she is in Krazy, and every door that leads to something of hers. */
export function Profile() {
  const navigate = useNavigate();
  const settings = useSettings();
  const avatar = useAvatar();
  const wallet = useWallet();
  const { session } = useOnline();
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
  const days = wallet.row.days;
  const recent = [...wallet.results].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 12);

  const tiles: Tile[] = [
    { to: '/gifts', emoji: '🎁', title: 'המתנות שלי', meta: 'מחברים ומהמשחק' },
    { to: '/me', emoji: '👗', title: 'המלתחה', meta: 'הדמות והבגדים' },
    { to: '/achievements', emoji: '🏆', title: 'הישגים', meta: ach ? `${ach.done} מתוך ${ach.all}` : '…' },
    { to: '/arcade/mine', emoji: '🕹️', title: 'הארקייד שלי', meta: 'המכונות והעיצוב' },
    { to: '/arcade/mine?dolls', emoji: '🏅', title: 'מדף הבובות', meta: 'מה הושג ומה נשאר' },
    { to: '/visit/me', emoji: '👁️', title: 'בעיני חברים', meta: 'מה רואים כשמבקרים אצלך' },
    { to: '/settings', emoji: '⚙️', title: 'הגדרות', meta: 'חשבון, צליל, מראה' },
  ];

  return (
    <div className="page prof">
      <header className="shop__head">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/')} aria-label="חזרה">
            <IconBack />
          </button>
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
          <div className="prof__level" role="link" tabIndex={0} onClick={() => navigate('/levels')}>
            <span>
              רמה {level.level}
            </span>
            <HeatBar total={wallet.heat.total} />
            <small>
              {heatNumber(wallet.heat.total)} {HEAT_ICON}
              {level.to !== null && ` · עוד ${heatNumber(level.to - wallet.heat.total)} לרמה ${level.level + 1} ‹`}
            </small>
          </div>
        </div>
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
        <div>
          <b>{days}</b>
          <span>ימים ברצף</span>
        </div>
      </section>

      <LeagueCard />
      <MasteryCard />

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
      {!session && (
        <button className="fr-code" onClick={() => navigate('/settings?s=account')}>
          ☁️ <b>ההתקדמות שמורה רק בטלפון הזה</b> <small>לשמור גם בענן ›</small>
        </button>
      )}
      <footer className="prof__foot">
        <button onClick={() => navigate('/guide')}>📖 איך משחקים</button>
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
