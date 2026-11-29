import { collectionStatus, prestigeRank } from '@krazy/economy';
import { streak } from '@krazy/storage';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { useArcade } from '../app/arcade';
import { useAvatar } from '../app/avatar';
import { cityName } from '../app/cityName';
import { useQuests } from '../app/quests';
import { gx, useSettings } from '../app/settings';
import { useWallet } from '../app/wallet';
import { TabBar } from '../components/TabBar';
import { HelpButton } from '../components/HelpButton';
import { Tour } from '../components/Tour';
import { PROFILE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { WalletStars } from '../components/WalletStars';
import { AvatarArt } from '../world/AvatarArt';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';

interface Tile { to: string; emoji: string; title: string; meta: string; badge?: number }

/** "Me": who she is in Krazy, and every door that leads to something of hers. */
export function Profile() {
  const navigate = useNavigate();
  const settings = useSettings();
  const avatar = useAvatar();
  const wallet = useWallet();
  const arcade = useArcade();
  const quests = useQuests();
  const tour = useTour('profile', true);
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
  const earned = wallet.results.reduce((s, r) => s + r.stars, 0);
  const days = streak(wallet.results);
  const games = new Set(wallet.results.filter((r) => r.result.solved).map((r) => r.gameId)).size;
  const cols = useMemo(() => collectionStatus(wallet.owned, wallet.bonusIds), [wallet.owned, wallet.bonusIds]);
  const colsDone = cols.filter((c) => c.done).length;
  const rank = prestigeRank(wallet.city.level);
  const recent = [...wallet.results].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 5);

  const tiles: Tile[] = [
    { to: '/me', emoji: '👗', title: 'הדמות שלי', meta: 'בגדים, שיער וכובעים' },
    { to: '/house', emoji: '🏡', title: 'הבית שלי', meta: 'רהיטים, בובות וגביעים' },
    { to: '/achievements', emoji: '🏆', title: 'הישגים', meta: ach ? `${ach.done} מתוך ${ach.all}` : '…' },
    { to: '/museum', emoji: '🖼️', title: 'אוספים', meta: `${colsDone} מתוך ${cols.length} הושלמו` },
    { to: '/quests', emoji: '📜', title: 'משימות', meta: quests.ready ? `${quests.ready} מחכות לאיסוף` : 'פרויקטים ואבני דרך', badge: quests.ready || undefined },
    { to: '/progress', emoji: '📈', title: 'התקדמות העיר', meta: `רמה ${wallet.city.level}${rank ? ` · דרגה ${rank}` : ''}` },
    { to: '/arcade', emoji: '🕹️', title: 'הארקייד', meta: arcade.hasArcade ? `${arcade.tickets} כרטיסים` : 'עוד לא נבנה' },
    { to: '/settings', emoji: '⚙️', title: 'הגדרות', meta: 'מראה, צליל, גיבוי' },
    { to: '/guide', emoji: '📖', title: 'המדריך', meta: 'איך הכול עובד' },
  ];

  return (
    <div className="page prof">
      <header className="shop__head">
        <h1 className="shop__title">אני</h1>
        <WalletStars />
        <HelpButton onClick={tour.start} />
      </header>

      <section className="prof__card">
        <button className="prof__avatar" onClick={() => navigate('/me')} aria-label="לעצב את הדמות">
          <svg viewBox="-36 -80 72 86" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
        </button>
        <div className="prof__who">
          <h2>{name || gx('[השחקנית|השחקן] שלנו')}</h2>
          <p className="prof__title">👑 ראש העיר של {cityName()}</p>
          <button className="prof__level" onClick={() => navigate('/progress')}>
            <span>רמה {wallet.city.level}</span>
            <span className="prof__xp">
              <span style={{ width: `${Math.round(wallet.city.progress * 100)}%` }} />
            </span>
          </button>
        </div>
      </section>

      <section className="prof__stats" aria-label="סטטיסטיקה">
        <div>
          <b>{solved}</b>
          <span>פאזלים נפתרו</span>
        </div>
        <div>
          <b>{games}</b>
          <span>משחקים שונים</span>
        </div>
        <div>
          <b>{earned}</b>
          <span>כוכבים שהרווחת</span>
        </div>
        <div>
          <b>{days}</b>
          <span>ימים ברצף</span>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="prof__recent" aria-label="פעילות אחרונה">
          <h2 className="arc__h">פעילות אחרונה</h2>
          <ul>
            {recent.map((r) => (
              <li key={`${r.gameId}-${r.finishedAt}`}>
                <span>{registry.get(r.gameId)?.meta.name ?? r.gameId}</span>
                <small>{r.result.solved ? `נפתר · ${DIFFICULTY_LABEL[r.difficulty as 1] ?? ''}` : 'לא הפעם'}</small>
                <b>{r.stars ? `+${r.stars} ★` : ''}</b>
                <time>{ago(r.finishedAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}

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
      <TabBar />
      <Tour steps={PROFILE_TOUR} open={tour.open} onClose={tour.close} />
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
