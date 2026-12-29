import { PASS_PRICE, PASS_STEP, PASS_STEPS, passAt, passBonus, passDaysLeft, passPrize, passTheme, TASK_POINTS, wearById, type PassPrize, type PassRow } from '@krazy/economy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet, type Gift } from '../app/wallet';
import { Coins, coinsText, IconCoin } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { Sheet } from '../components/Sheet';
import { AvatarArt } from '../world/AvatarArt';
import { Taken, taskLine, whereTo } from './Trail';
import '../styles/season.css';

const RARE = { rare: 'נדירה', epic: 'אפית', legendary: 'אגדית' } as const;
const prizeName = (p: PassPrize) => (p.kind === 'wear' ? wearById(p.id)!.name : p.kind === 'capsule' ? `קפסולה ${RARE[p.rarity]}` : p.kind === 'coins' ? `${coinsText(p.n)} מטבעות` : p.kind === 'tickets' ? `${p.n} כרטיסים` : `${p.n} אבקת צ׳ילי`);

/** The season: two rows of prizes that heat opens, three tasks for this week, and one button for all that waits. */
export function Season() {
  const navigate = useNavigate();
  const wallet = useWallet(), avatar = useAvatar();
  const now = Date.now(), current = passAt(now);
  // What was left in the season before is still there to take.
  const before = useMemo(() => (current > 1 ? wallet.pass(current - 1) : null), [wallet.pass, current]);
  const s = useMemo(() => wallet.pass(current), [wallet.pass, current]);
  const theme = passTheme(current), mid = wearById(theme.mid)!, last = wearById(theme.last)!;
  const [gift, setGift] = useState<Gift | null>(null);
  const [gold, setGold] = useState(false);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => void here.current?.scrollIntoView({ inline: 'center', block: 'nearest' }), []);
  const waits = s.open.length + (before?.open.length ?? 0);
  const take = async () => {
    const a = before?.open.length ? await wallet.takePass(current - 1) : null, b = await wallet.takePass(current);
    const all = [a, b].filter((g) => g !== null);
    if (!all.length) return;
    setGift({ coins: all.reduce((n, g) => n + g.coins, 0), tickets: all.reduce((n, g) => n + (g.tickets ?? 0), 0), dust: all.reduce((n, g) => n + (g.dust ?? 0), 0), wear: all.flatMap((g) => g.wear) });
    sfx.reveal('epic');
    buzz([20, 30, 60]);
  };
  const cell = (row: PassRow, step: number) => {
    const p = passPrize(current, step, row), got = wallet.bonusIds.has(passBonus(current, row, step)), open = step <= s.step && (row === 'free' || s.gold);
    return (
      <span className={`ps__prize is-${p.kind} ${got ? 'is-got' : open ? 'is-open' : ''} ${row === 'gold' && !s.gold ? 'is-shut' : ''}`} aria-label={`${prizeName(p)}${got ? ', נלקח' : open ? ', מחכה' : ''}`}>
        {p.kind === 'wear' ? (
          <svg viewBox="-42 -86 84 92" aria-hidden="true">
            <AvatarArt a={{ ...avatar, aura: null, extra: null, pet: null, [wearById(p.id)!.slot]: p.id }} />
          </svg>
        ) : p.kind === 'coins' ? (
          <IconCoin size={26} />
        ) : (
          <i className={p.kind === 'capsule' ? `is-${p.rarity}` : ''}>{p.kind === 'tickets' ? '🎟️' : p.kind === 'dust' ? '✨' : '🔮'}</i>
        )}
        <small>{got ? '✓' : 'n' in p ? coinsText(p.n) : ''}</small>
      </span>
    );
  };
  return (
    <>
      <header className="ps__top">
        <h2>
          {theme.icon} {theme.name}
        </h2>
        <span>עוד {passDaysLeft(now)} ימים</span>
        <p>
          מדרגה {s.step}/{PASS_STEPS}
          <i>
            <i style={{ transform: `scaleX(${s.step >= PASS_STEPS ? 1 : (s.points % PASS_STEP) / PASS_STEP})` }} />
          </i>
          <small>{s.step >= PASS_STEPS ? 'הושלם!' : `עוד ${PASS_STEP - (s.points % PASS_STEP)} 🌶️`}</small>
        </p>
      </header>

      <div className="ps__track">
        <div className="ps__names" aria-hidden="true">
          <b>חינם</b>
          <span />
          <b>זהב</b>
        </div>
        <ol>
          {Array.from({ length: PASS_STEPS }, (_, i) => i + 1).map((n) => (
            <li key={n} ref={n === Math.min(PASS_STEPS, s.step + 1) ? here : undefined} className={n <= s.step ? 'is-past' : ''}>
              {cell('free', n)}
              <b>{n}</b>
              {cell('gold', n)}
            </li>
          ))}
        </ol>
      </div>

      {waits > 0 ? (
        <button className="k-btn k-btn--primary trail__take" onClick={() => void take()}>
          לקחת {waits === 1 ? 'פרס' : `${waits} פרסים`}
        </button>
      ) : !s.gold ? (
        <button className="ps__gold" onClick={() => setGold(true)}>
          <svg viewBox="-42 -86 84 92" aria-hidden="true">
            <AvatarArt a={{ ...avatar, aura: null, extra: null, pet: null, [last.slot]: last.id }} />
          </svg>
          <span>
            <b>לפתוח את שורת הזהב</b>
            <small>ובסוף: {last.name}</small>
          </span>
          <Coins n={PASS_PRICE} />
        </button>
      ) : (
        <p className="trail__goal">
          בסוף שורת הזהב: <b>{last.name}</b>
        </p>
      )}

      <section className="trail__card">
        <h2>
          השבוע <small>כל משימה שווה {TASK_POINTS} 🌶️ לעונה</small>
        </h2>
        <ul>
          {s.tasks.map(({ task, done }, i) => {
            const full = done >= task.times;
            return (
              <li key={i} className={full ? 'is-done' : ''}>
                <button disabled={full} onClick={() => navigate(whereTo(task))}>
                  {task.kind === 'solve' ? <GameIcon id={task.game} size={30} /> : <span className="trail__icon" aria-hidden="true">📅</span>}
                  <span>{taskLine(task)}</span>
                  <b>{full ? '✓' : <bdi dir="ltr">{done}/{task.times}</bdi>}</b>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Sheet open={gold} onClose={() => setGold(false)} label="שורת הזהב">
        <div className="packs__open">
          <span className="shopx__big is-legendary">
            <svg viewBox="-42 -86 84 92" aria-hidden="true">
              <AvatarArt a={{ ...avatar, aura: mid.id, extra: last.id }} />
            </svg>
          </span>
          <h2>שורת הזהב</h2>
          <p>20 פרסים נוספים, ובסוף {last.name}, שיש רק בעונה הזאת. גם המדרגות שכבר עברת נפתחות. רק מראה, מטבעות וכרטיסים, בלי שום יתרון במשחק.</p>
          <button className="k-btn k-btn--primary fr-go" disabled={wallet.coins < PASS_PRICE} onClick={() => void wallet.openGold(current).then((ok) => ok && (setGold(false), sfx.win()))}>
            {wallet.coins < PASS_PRICE ? <>חסרים <Coins n={PASS_PRICE - wallet.coins} /></> : <>לפתוח ב־<Coins n={PASS_PRICE} /></>}
          </button>
          <small className="shopx__have">
            יש לך <Coins n={wallet.coins} />
          </small>
        </div>
      </Sheet>
      {gift && createPortal(<Taken g={gift} title="פרסי העונה!" next="יופי!" onClose={() => setGift(null)} />, document.body)}
    </>
  );
}
