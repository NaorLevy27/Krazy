import { COINS_PER_STAR, HEAT_ICON, HEAT_TITLES, heatAt, heatLevel, levelStars, passAt, TOP_LEVEL, WAVES, exclusiveOf, goalOf, STATION_COINS, STATIONS, trailAt, trailsUntil, wearById, type Station, type TrailTask } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { buzz } from '../app/haptics';
import { DIFFICULTY_LABEL } from '../app/labels';
import { sfx } from '../app/sound';
import { useWallet, type Gift } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Confetti } from '../components/Confetti';
import { HeatBar, heatNumber } from '../components/Heat';
import { GameIcon } from '../components/GameIcon';
import { WalletCoins } from '../components/WalletCoins';
import { AvatarArt } from '../world/AvatarArt';
import { Season } from './Season';
import '../styles/trail.css';

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const trailName = (id: string) => `שביל ${MONTHS[Number(id.slice(5)) - 1]}`;
const PRIZE: Readonly<Record<Station['prize'], { icon: string; line: string }>> = {
  coins: { icon: '', line: '' },
  capsule: { icon: '🔮', line: 'קפסולה אפית' },
  pack: { icon: '🎁', line: 'חבילת כסף' },
  exclusive: { icon: '👑', line: 'פריט בלעדי' },
};

/** A task in words. Games are named, levels too, and a count only when it is more than one. */
export function taskLine(t: TrailTask): string {
  const more = (n: number) => (n > 1 ? `, ${n} פעמים` : '');
  switch (t.kind) {
    case 'solve':
      return `${registry.has(t.game) ? registry.get(t.game).meta.name : t.game}${t.level > 1 ? ` ברמה ${DIFFICULTY_LABEL[t.level]}${t.level < 5 ? ' ומעלה' : ''}` : ''}${t.clean ? ', בלי רמזים' : ''}${more(t.times)}`;
    case 'variety':
      return `לפתור ${t.times} משחקים שונים`;
    case 'daily':
      return t.times > 1 ? `לסיים את שלושת היומיים, ${t.times} ימים` : 'לסיים את שלושת היומיים';
    case 'stars':
      return `${t.times} פעמים שלושה כוכבים${t.level > 1 ? `, ברמה ${DIFFICULTY_LABEL[t.level]} ומעלה` : ''}`;
    case 'duel':
      return `לשחק ${t.times > 1 ? `${t.times} משחקים` : 'משחק'} עם חבר, או ${t.times * 3} משחקים ברמה Krazy`;
  }
}
export const whereTo = (t: TrailTask) => (t.kind === 'solve' ? `/games?open=${t.game}` : t.kind === 'daily' ? '/daily' : t.kind === 'duel' ? '/together' : '/games');
const ICON = { variety: '🎲', daily: '📅', stars: '⭐', duel: '⚔️' } as const;

/** The month's trail on one screen: the way, where you stand, and what the station asks. */
export function Trail() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const at = params.get('t') ?? 'road', month = at === 'month', season = at === 'season';
  const ready = useTrailLine();
  return (
    <div className="page trail">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>השביל</h1>
        <WalletCoins />
      </header>
      <div className="fr-tabs trail__months" role="tablist" aria-label="השביל">
        <button role="tab" aria-selected={!month && !season} className={month || season ? '' : 'is-on'} onClick={() => setParams({}, { replace: true })}>
          הרמות
        </button>
        <button role="tab" aria-selected={month} className={month ? 'is-on' : ''} onClick={() => setParams({ t: 'month' }, { replace: true })}>
          {trailName(trailAt(Date.now()))}
          {ready.month && ' 🎁'}
        </button>
        <button role="tab" aria-selected={season} className={season ? 'is-on' : ''} onClick={() => setParams({ t: 'season' }, { replace: true })}>
          העונה{ready.season && ' 🎁'}
        </button>
      </div>
      {season ? <Season /> : month ? <Month /> : <Road />}
    </div>
  );
}

/** What a level is worth stopping at, beside its coins. */
const STOPS: Readonly<Record<number, string>> = {
  1: 'ארקייד, יחד ומלתחה פתוחים',
  [WAVES[1]!.level]: 'אגף הניאון, ו־21 קרייזיקים מצטרפים למנוף',
  [WAVES[2]!.level]: 'אגף הזהב, ו־21 קרייזיקים מצטרפים למנוף',
};
/** The way up, level by level: the next few one by one, and further on only what is worth waiting for. */
function Road() {
  const { heat } = useWallet();
  const avatar = useAvatar();
  const l = heatLevel(heat.total);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => void here.current?.scrollIntoView({ block: 'center' }), []);
  const big = new Set([...HEAT_TITLES.map((t) => t.level), ...Object.keys(STOPS).map(Number)]);
  const levels = Array.from({ length: TOP_LEVEL }, (_, i) => i + 1).filter((n) => big.has(n) || (n >= l.level - 1 && n <= l.level + 5));
  return (
    <ol className="road">
      {levels.reverse().map((n) => {
        const title = HEAT_TITLES.find((t) => t.level === n)?.title, done = n < l.level, now = n === l.level;
        return (
          <li key={n} ref={now ? here : undefined} className={`${done ? 'is-done' : now ? 'is-here' : ''} ${big.has(n) ? 'is-big' : ''}`}>
            <span className="road__node">{done ? '✓' : n}</span>
            {now && (
              <svg className="road__me" viewBox="-36 -80 72 86" aria-hidden="true">
                <AvatarArt a={avatar} wave />
              </svg>
            )}
            <span className="road__card">
              <b>{title ? `${HEAT_ICON} ${title}` : `רמה ${n}`}</b>
              {STOPS[n] && <small>{STOPS[n]}</small>}
              {now && l.to !== null && (
                <>
                  <HeatBar total={heat.total} />
                  <small>
                    עוד {heatNumber(l.to - heat.total)} {HEAT_ICON} לרמה {n + 1}
                  </small>
                </>
              )}
              {n > l.level && !STOPS[n] && <small>עוד {heatNumber(heatAt(n) - heat.total)} {HEAT_ICON}</small>}
            </span>
            {n > 1 && <span className="road__gift">{done || now ? 'נלקח' : <Coins n={levelStars(n) * COINS_PER_STAR} sign="+" size={13} />}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** The month's tasks. */
function Month() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar();
  const all = useMemo(() => [...trailsUntil(Date.now())].reverse(), []);
  const [id, setId] = useState(() => trailAt(Date.now()));
  const [gift, setGift] = useState<Gift | null>(null);
  const t = useMemo(() => wallet.trail(id), [wallet.trail, id]);
  const station = t.stations[t.passed];
  const last = wearById(exclusiveOf(id))!;
  const take = async () => {
    const g = await wallet.takeStation(id);
    if (!g) return;
    setGift(g);
    sfx.reveal(g.wear.length ? 'epic' : 'rare');
    buzz([20, 30, 60]);
  };
  return (
    <>
      {all.length > 1 && (
        <div className="fr-tabs trail__months" role="tablist" aria-label="שבילים">
          {all.slice(0, 3).map((x) => (
            <button key={x} role="tab" aria-selected={x === id} className={x === id ? 'is-on' : ''} onClick={() => setId(x)}>
              {trailName(x)}
            </button>
          ))}
        </div>
      )}
      <ol className="trail__way" aria-label={`תחנה ${Math.min(t.passed + 1, STATIONS)} מתוך ${STATIONS}`}>
        {t.stations.map((s, i) => {
          const row = Math.floor(i / 5), col = row % 2 ? 4 - (i % 5) : i % 5;
          return (
            <li key={s.n} className={`${i < t.passed ? 'is-done' : i === t.passed ? 'is-here' : ''} is-${s.prize} ${i % 5 === 4 && i < STATIONS - 1 ? 'is-turn' : ''}`} style={{ gridRow: row + 1, gridColumn: col + 1 }}>
              <span>{i < t.passed ? '✓' : PRIZE[s.prize].icon || s.n}</span>
              {i === t.passed && (
                <svg className="trail__me" viewBox="-36 -80 72 86" aria-hidden="true">
                  <AvatarArt a={avatar} wave={!t.ready} cheer={t.ready} />
                </svg>
              )}
            </li>
          );
        })}
      </ol>

      {t.over || !station ? (
        <section className="trail__card is-over">
          <h2>סיימת את השביל!</h2>
          <p>{last.name} שלך, ואין אותו בשום מקום אחר. בתחילת החודש הבא נפתח שביל חדש.</p>
          <button className="k-btn k-btn--primary" onClick={() => navigate('/me')}>
            לארון
          </button>
        </section>
      ) : (
        <section className="trail__card">
          <h2>
            תחנה {station.n}
            <small>
              <Coins n={STATION_COINS} sign="+" size={14} />
              {station.prize !== 'coins' && ` · ${PRIZE[station.prize].icon} ${PRIZE[station.prize].line}`}
            </small>
          </h2>
          <ul>
            {station.tasks.map((task, i) => {
              const n = t.progress[i]!, goal = goalOf(task), done = n >= goal;
              return (
                <li key={i} className={done ? 'is-done' : ''}>
                  <button disabled={done} onClick={() => navigate(whereTo(task))}>
                    {task.kind === 'solve' ? <GameIcon id={task.game} size={30} /> : <span className="trail__icon" aria-hidden="true">{ICON[task.kind]}</span>}
                    <span>{taskLine(task)}</span>
                    <b>{done ? '✓' : goal > 1 ? <bdi dir="ltr">{n}/{goal}</bdi> : '‹'}</b>
                  </button>
                </li>
              );
            })}
          </ul>
          {t.ready ? (
            <button className="k-btn k-btn--primary trail__take" onClick={() => void take()}>
              לקחת את הפרס
            </button>
          ) : (
            <p className="trail__goal">
              {station.n < STATIONS ? (
                <>
                  בסוף השביל: <b>{last.name}</b>, רק כאן
                </>
              ) : (
                <>
                  כאן מחכה <b>{last.name}</b>!
                </>
              )}
              <svg viewBox="-22 -90 44 56" aria-hidden="true">
                <AvatarArt a={{ ...avatar, hat: last.id, aura: null, pet: null, extra: null }} mayor={false} />
              </svg>
            </p>
          )}
        </section>
      )}
      {gift && createPortal(<Taken g={gift} onClose={() => setGift(null)} />, document.body)}
    </>
  );
}

export function Taken({ g, onClose, title = 'עברת תחנה!', next = 'לתחנה הבאה' }: { g: Gift; onClose(): void; title?: string; next?: string }) {
  const avatar = useAvatar();
  return (
    <div className="reveal trail__taken is-at-open is-epic" role="dialog" aria-modal="true" aria-label="הפרס של התחנה">
      <div className="reveal__glow" aria-hidden="true" />
      <Confetti pieces={24} balloons={0} />
      <div className="reveal__card">
        <p className="reveal__top">{title}</p>
        {g.wear.length > 0 && (
          <div className="trail__got">
            {g.wear.map((w) => (
              <span key={w.id} className={`is-${w.rarity}`}>
                <svg viewBox="-42 -90 84 96" aria-hidden="true">
                  <AvatarArt a={{ ...avatar, [w.slot]: w.id }} />
                </svg>
                <b>{w.name}</b>
              </span>
            ))}
          </div>
        )}
        <p className="drop__got">
          {g.coins > 0 && <Coins n={g.coins} sign="+" size={26} />}
          {g.tickets ? <span>+{g.tickets} 🎟️</span> : null}
          {g.dust ? <span>+{g.dust} ✨</span> : null}
        </p>
        <button className="k-btn k-btn--primary" onClick={onClose}>
          {next}
        </button>
      </div>
    </div>
  );
}

/** For the home screen: does a prize wait on the trail, and on which part of it. */
export function useTrailLine(): { month: boolean; season: boolean; to: string | null } {
  const { trail, pass } = useWallet();
  return useMemo(() => {
    const now = Date.now(), n = passAt(now);
    const month = trail(trailAt(now)).ready, season = pass(n).open.length > 0 || (n > 1 && pass(n - 1).open.length > 0);
    return { month, season, to: month ? '/trail?t=month' : season ? '/trail?t=season' : null };
  }, [trail, pass]);
}
