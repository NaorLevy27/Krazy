import { chapterFriend, HEAT_ICON, heatAt, heatLevel, krazykAt, readKrazyk, SKIP_PRICE, skipItem, STATIONS, STORY, storyPrizes, stationLevel, TRIES } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { KrazykPic } from '../arcade/KrazykPic';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { heatNumber } from '../components/Heat';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { GOAL, stationPath } from '../session/story';
import { AvatarArt } from '../world/AvatarArt';
import { PrizePic, prizeName, Taken, usePass } from './Trail';
import '../styles/story.css';

/** The journey: one chapter on one screen, its story, its ten bulbs, and the station to play now. */
export function Story() {
  const navigate = useNavigate();
  const wallet = useWallet(), avatar = useAvatar(), pass = usePass();
  const { story } = wallet, level = heatLevel(wallet.heat.total).level;
  const now = story.next?.chapter ?? story.waits ?? STORY.length - 1;
  const [turned, setTurned] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const c = turned ?? now, chapter = STORY[c]!, passed = story.passed[c]!, done = passed >= STATIONS, here = story.next?.chapter === c;
  const who = readKrazyk(chapterFriend(c))!, name = krazykAt(who.series, who.i).name;
  const heatShort = Math.max(0, heatAt(chapter.heat) - wallet.heat.total), at = story.next?.station ?? 0;
  const line = done ? chapter.outro : here ? (passed ? chapter.intro[Math.min(2, Math.floor(passed / 3.4))]! : chapter.intro.join(' ')) : 'הפרק הזה עוד מחכה.';
  const go = async () => {
    if (!story.next || busy) return;
    setBusy(true);
    navigate(await stationPath(c, at, level));
  };
  const s = chapter.stations[Math.min(at, STATIONS - 1)]!;
  const look = open === null ? null : chapter.stations[open]!;
  return (
    <div className="page page--tabs st">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">המסע</h1>
        </span>
        <Purse />
      </header>
      <div className="st__head">
        <button onClick={() => setTurned(c - 1)} disabled={c === 0} aria-label="לפרק הקודם">
          ›
        </button>
        <h2>
          <small>
            פרק {c + 1} מתוך {STORY.length}
          </small>
          {chapter.name}
        </h2>
        <button onClick={() => setTurned(c + 1)} disabled={c === STORY.length - 1} aria-label="לפרק הבא">
          ‹
        </button>
      </div>

      <section className={`st__say ${done || here ? '' : 'is-shut'}`}>
        <KrazykPic machine={who.series} i={who.i} size={64} mute />
        <p>
          <b>{done || here ? name : '???'}</b>
          {line}
        </p>
      </section>

      <ol className={`st__way ${done || here ? '' : 'is-shut'}`} aria-label={`${passed} מתוך ${STATIONS} תחנות`}>
        {chapter.stations.map((x, i) => {
          const row = Math.floor(i / 5), col = row % 2 ? 4 - (i % 5) : i % 5, lit = i < passed, skipped = story.skipped.has(skipItem(c, i)) && !wallet.bonusIds.has(`story:${c}:${i}`);
          return (
            <li key={i} style={{ gridRow: row + 1, gridColumn: col + 1 }} className={`${lit ? 'is-lit' : ''} ${skipped ? 'is-skipped' : ''} ${here && i === at ? 'is-here' : ''} ${i === 4 ? 'is-turn' : ''}`}>
              <button onClick={() => setOpen(i)} aria-label={`תחנה ${i + 1}: ${registry.get(x.game).meta.name}${lit ? ', עברת' : ''}`}>
                {i === STATIONS - 1 && !lit ? <span className="st__end">🎁</span> : <GameIcon id={x.game} size={34} />}
                <small>{lit ? (skipped ? '↷' : '💡') : i + 1}</small>
              </button>
              {here && i === at && (
                <svg viewBox="-36 -80 72 86" aria-hidden="true">
                  <AvatarArt a={avatar} wave />
                </svg>
              )}
            </li>
          );
        })}
      </ol>

      {here ? (
        <section className="st__now">
          <GameIcon id={s.game} size={48} />
          <span>
            <b>
              תחנה {at + 1}: {registry.get(s.game).meta.name}
            </b>
            <small>
              {DIFFICULTY_LABEL[stationLevel(c, at, level)]} · היעד: {GOAL[s.goal]}
            </small>
            <span className="st__prize">
              <PrizePic p={storyPrizes(c, at)[0]!} size={17} /> {prizeName(storyPrizes(c, at)[0]!)}
            </span>
          </span>
          <button className="k-btn k-btn--primary" disabled={busy} onClick={() => void go()}>
            {story.tries ? 'לנסות שוב' : 'לשחק'}
          </button>
          {story.tries >= TRIES && (
            <button className="st__skip" disabled={wallet.coins < SKIP_PRICE} onClick={() => void wallet.skipStation(c, at)}>
              לדלג על התחנה, בלי הפרס: <Coins n={SKIP_PRICE} size={14} />
            </button>
          )}
        </section>
      ) : done ? (
        <button className="k-btn k-btn--primary" onClick={() => (story.over ? navigate('/games/free') : setTurned(null))} disabled={!story.over && c === now}>
          {story.over ? 'המסע הושלם! לפריסטייל' : 'להמשיך במסע'}
        </button>
      ) : (
        <section className="st__lock">
          <b>
            נפתח ברמת חריפות {chapter.heat} {HEAT_ICON}
          </b>
          <small>
            {heatShort > 0 ? `יש לך רמה ${level}. עוד ${heatNumber(heatShort)} חריפות, וכל משחק מוסיף.` : `מסיימים קודם את ״${STORY[c - 1]!.name}״.`}
          </small>
          {heatShort > 0 && c === now ? (
            <button className="k-btn k-btn--primary" onClick={() => navigate('/games/free')}>
              לצבור חריפות בפריסטייל
            </button>
          ) : (
            <button className="k-btn k-btn--secondary" onClick={() => setTurned(null)}>
              לתחנה שלי
            </button>
          )}
        </section>
      )}

      <button className={`st__pass ${pass.waits ? 'is-hot' : ''}`} onClick={() => navigate('/trail')}>
        🎁 <b>קרייזי פס</b> {pass.waits ? 'פרסים מחכים לך' : `${pass.step}/30`} <span>‹</span>
      </button>

      <Sheet open={look !== null} onClose={() => setOpen(null)} label="תחנה">
        {look && open !== null && (
          <div className="cp__sheet">
            <h2>
              תחנה {open + 1}: {registry.get(look.game).meta.name}
            </h2>
            <p>
              {DIFFICULTY_LABEL[stationLevel(c, open, level)]} · היעד: {GOAL[look.goal]}
            </p>
            <div className="cp__pick">
              {storyPrizes(c, open).map((p, i) => (
                <button key={i} disabled>
                  <PrizePic p={p} size={44} />
                  <b>{prizeName(p)}</b>
                </button>
              ))}
            </div>
            {here && open === at ? (
              <button className="k-btn k-btn--primary" onClick={() => void go()}>
                לשחק
              </button>
            ) : (
              <p>{open < passed ? 'כבר עברת כאן.' : 'נפתחת אחרי התחנות שלפניה.'}</p>
            )}
          </div>
        )}
      </Sheet>
      {wallet.storyGift && createPortal(<Taken g={wallet.storyGift} title={wallet.storyGift.krazyks?.length ? 'סוף הפרק!' : 'עוד נורה נדלקה!'} next="ממשיכים" onClose={wallet.storyTold} />, document.body)}
      <TabBar />
    </div>
  );
}
