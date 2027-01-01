import { effectiveTime, type AnyGameModule, type Difficulty, type GameResult, type Seed } from '@krazy/game-sdk';
import { formatClock, formatDuration, Heart, IconShare, IconStar, krazyBoxUrl, Sparkle } from '@krazy/ui';
import type { Reward } from '../app/rewards';
import { useEffect, useRef, useState } from 'react';
import { registry } from '../app/games';
import { useBuddy } from '../arcade/Buddy';
import type { Race } from '../app/ghosts';
import { recordText, type GameRecord } from '../app/records';
import { BOX_COLOR } from '../arcade/colors';
import { KrazykPic } from '../arcade/KrazykPic';
import { COINS_PER_STAR, doesAsMuchAs, GAME_DUST, krazykAt, noMastery } from '@krazy/economy';
import { howFar, usePass } from '../screens/Trail';
import { useNavigate } from 'react-router-dom';
import { Coins } from './Coin';
import { StarMeter } from './StarMeter';
import { challengeUrl } from '../session/challenge';
import { DIFFICULTY_LABEL, toName } from '../app/labels';
import { Sheet } from './Sheet';
import { GameIcon } from './GameIcon';
import type { DailyChoice } from '../app/dailyLevel';
import { HeatGain } from './Heat';
import { LeagueLine } from './League';
import { useWallet } from '../app/wallet';

interface Props {
  open: boolean;
  game: AnyGameModule;
  seed: Seed;
  difficulty: Difficulty;
  result: GameResult;
  reward: Reward | null;
  /** Stars actually added: a replayed stage pays only what it improved. */
  paid?: number | null;
  /** Star balance before and after this game, when it just earned stars. */
  balance?: { from: number; to: number } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  puzzle: any;
  rival: GameResult | null;
  /** The ghost this was a race against. */
  race?: Race | null;
  /** The best at this level before this game; undefined when it does not count here. */
  before?: GameRecord | null;
  onAgain(): void;
  /** Button text for onAgain, e.g. the next stage. */
  againLabel?: string;
  /** Games to choose the next one from, instead of the one button. */
  choices?: readonly DailyChoice[];
  onChoose?(c: DailyChoice): void;
  /** A station of the journey: what it asked for, and whether it was done. */
  goal?: { readonly line: string; readonly met: boolean };
  /** Play a new board of a stage already solved. */
  onReplay?(): void;
  onBack(): void;
  backLabel: string;
  onClose(): void;
}

export function CompletionSheet({ open, game, seed, difficulty, result, reward, paid, balance, puzzle, rival, race, before, onAgain, againLabel, choices, onChoose, goal, onReplay, onBack, backLabel, onClose }: Props) {
  const { heat, shelf, badges, badgesTold } = useWallet();
  useEffect(() => () => badgesTold(), [badgesTold]);
  const navigate = useNavigate(), pal = useBuddy();
  const earned = heat.events.find((e) => e.id === seed);
  const [copied, setCopied] = useState(false);
  const [more, setMore] = useState(false);
  const gainRef = useRef<HTMLParagraphElement>(null);
  const verdict = rival ? game.competition.compare(result, rival) : null;
  const byAttempts = result.attempts !== undefined;
  const timed = game.competition.rule === 'first-to-solve';

  const share = async () => {
    const url = challengeUrl({ gameId: game.meta.id, seed, difficulty, result });
    const text = byAttempts
      ? `פתרתי ${game.meta.name} ב${result.attempts === 1 ? 'ניסיון אחד' : `-${result.attempts} ניסיונות`}. נראה אותך.`
      : `פתרתי ${game.meta.name} ב-${formatClock(result.timeMs)}. נראה אותך.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Krazy', text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the user closed the share sheet */
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label="סיום המשחק">
      <div className="done">
        {balance && (
          <div className="done__meter">
            <span>המטבעות שלך</span>
            <StarMeter from={balance.from} to={balance.to} source={gainRef} start={open} />
            {pal && doesAsMuchAs(pal.i, 'epic') && (
              <span className="done__catch">
                <KrazykPic machine={pal.series} i={pal.i} how={pal.how} size={46} face="happy" mute />
              </span>
            )}
          </div>
        )}
        {reward && reward.rating > 0 && (
          <div className="done__reward" aria-label={`${reward.rating} מתוך 3 כוכבים, ${reward.stars * COINS_PER_STAR} מטבעות נוספו`}>
            <Sparkle size={12} className="done__spark done__spark--a" />
            <Heart size={12} filled color="var(--blush)" className="done__spark done__spark--b" />
            <div className="done__stars">
              {[1, 2, 3].map((i) => (
                <IconStar key={i} size={i === 2 ? 40 : 32} filled={i <= reward.rating} className={`done__star ${i <= reward.rating ? 'is-on' : ''}`} style={{ animationDelay: `${i * 140}ms` }} />
              ))}
            </div>
            <p className="done__formula" aria-label={`${reward.rating} כוכבים כפול ${reward.multiplier}, רמה ${DIFFICULTY_LABEL[difficulty]}`}>
              <span>
                {reward.rating} <IconStar size={13} filled />
              </span>
              <span className="done__times">×</span>
              <span>
                {reward.multiplier} <small>רמה {DIFFICULTY_LABEL[difficulty]}</small>
              </span>
              <span className="done__times">=</span>
            </p>
            <p className="done__gain" ref={gainRef}>
              {paid === 0 ? 'אותה תוצאה כמו קודם' : <Coins n={(paid ?? reward.stars) * COINS_PER_STAR} sign="+" size={20} />}
            </p>
            {paid !== null && paid !== undefined && paid < reward.stars && <p className="done__par">על שלב שכבר נפתר מקבלים רק את ההפרש מהתוצאה הקודמת</p>}
            {reward.parMs && <p className="done__par">זמן יעד לשלושה כוכבים: {formatClock(reward.parMs)}</p>}
            {reward.why.map((line) => (
              <p key={line} className="done__par">
                {line}
              </p>
            ))}
          </div>
        )}
        {goal && <p className={`done__badge ${goal.met ? '' : 'is-missed'}`}>{goal.met ? '💡 התחנה עברה, עוד נורה נדלקה!' : `היעד היה: ${goal.line}. יש עוד ניסיון, על לוח חדש`}</p>}
        {result.solved && before !== undefined && <RecordLine game={game} result={result} before={before} level={DIFFICULTY_LABEL[difficulty]} />}
        {race && (
          <p className={`done__badge ${result.solved && result.timeMs < race.ms ? '' : 'is-missed'}`}>
            {result.solved && result.timeMs < race.ms ? `👻 ניצחת את הרפא! ${formatDuration(race.ms - result.timeMs)} לפני ${race.who}` : `👻 הרפא היה מהיר יותר: ${formatClock(race.ms)}. עוד סיבוב?`}
          </p>
        )}
        {badges.map((b) => (
          <p key={b.game + b.step.id} className="done__badge">
            {b.step.icon} תג {b.step.name} ב{registry.get(b.game).meta.name}! <Coins n={b.step.coins} sign="+" size={16} />
            {b.step.id === 'bronze' && <> · 🕹️ ומכונה חדשה בארקייד שלך</>}
          </p>
        ))}
        {before !== undefined && paid !== null && paid !== undefined && <MasteryLine game={game.meta.id} got={result.solved ? paid : 0} />}
        {earned && <HeatGain event={earned} total={heat.total} open={open} />}
        {earned && <LeagueLine />}
        <Brought />
        <PassGain seed={seed} solved={result.solved} />
        <p className="done__eyebrow">{verdictTitle(verdict, result.solved)}</p>
        {byAttempts ? (
          <p className="done__time">
            {result.solved ? (
              <>
                {result.attempts}
                <small className="done__unit">{result.attempts === 1 ? 'ניסיון' : 'ניסיונות'}</small>
              </>
            ) : (
              formatClock(result.timeMs)
            )}
          </p>
        ) : (
          <p className="done__time">{formatClock(result.timeMs)}</p>
        )}

        {!result.solved && game.describeSolution && (
          <div className="done__answer">
            <span>התשובה הייתה</span>
            <strong className={game.describeSolution(puzzle).length > 16 ? 'is-long' : ''}>{game.describeSolution(puzzle)}</strong>
          </div>
        )}

        {rival && verdict !== null && (
          <p className={`done__versus ${verdict === -1 ? 'is-win' : ''}`}>
            {verdict === -1 && (byAttempts ? 'פחות ניסיונות מהאתגר' : `ניצחת ב-${formatDuration(effectiveTime(rival) - effectiveTime(result))}`)}
            {verdict === 1 && (byAttempts ? `האתגר: ${rival.attempts} ניסיונות` : `הזמן לנצח, כולל קנסות: ${formatClock(effectiveTime(rival))}`)}
            {verdict === 0 && 'שוויון מושלם'}
          </p>
        )}
        {rival && timed && (result.hintsUsed > 0 || result.mistakes > 0) && (
          <p className="done__penalty">
            בתחרות: {formatClock(effectiveTime(result))}, כולל 30 שנ׳ לרמז ו-10 שנ׳ לטעות
          </p>
        )}


        <div className="done__actions">
          {result.solved && shelf.pulls === 0 && (
            <button className="done__claw" onClick={() => navigate('/arcade/claw')}>
              <img className="kzk" src={krazyBoxUrl(BOX_COLOR)} width={52} height={52} alt="" />
              <span>
                <b>מחכה לך קופסה ראשונה!</b>
                <small>משיכה חינם במכונת המנוף, ובטוח תופסת</small>
              </span>
            </button>
          )}
          {/* One thing next. The first box ever is it, for whoever has not opened one. */}
          {!(result.solved && shelf.pulls === 0) && choices && (
            <div className="done__choose" role="group" aria-label="מה הבא להיום?">
              <p>מה הבא להיום?</p>
              {choices.map((c) => (
                <button key={c.id} className="k-btn k-btn--accent" onClick={() => onChoose?.(c)}>
                  <GameIcon id={c.id} size={34} /> {c.name}
                </button>
              ))}
            </div>
          )}
          {!(result.solved && shelf.pulls === 0) && !choices && (
            <button className="k-btn k-btn--accent k-btn--block done__next" onClick={onAgain}>
              {againLabel ?? 'עוד אחד'}
            </button>
          )}
          <div className="done__quiet">
            <button onClick={onBack}>{backLabel}</button>
            <button aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'פחות' : 'פרטים ושיתוף'}
            </button>
          </div>
          {more && (
            <>
        <dl className="done__stats">
          {byAttempts ? (
            <div>
              <dt>זמן</dt>
              <dd>{formatClock(result.timeMs)}</dd>
            </div>
          ) : (
            <div>
              <dt>טעויות</dt>
              <dd>{result.mistakes}</dd>
            </div>
          )}
          <div>
            <dt>רמזים</dt>
            <dd>{result.hintsUsed}</dd>
          </div>
          <div>
            <dt>{byAttempts ? 'טעויות' : 'מהלכים'}</dt>
            <dd>{byAttempts ? result.mistakes : result.moves}</dd>
          </div>
        </dl>
              <div className="done__row">
                {result.solved && (
                  <button className="k-btn k-btn--ghost" onClick={share}>
                    <IconShare size={18} />
                    {copied ? 'הקישור הועתק' : 'שליחת אתגר'}
                  </button>
                )}
                {onReplay && (
                  <button className="k-btn k-btn--ghost" onClick={onReplay}>
                    לשחק שוב
                  </button>
                )}
                {result.solved && shelf.pulls === 0 && (
                  <button className="k-btn k-btn--ghost" onClick={onAgain}>
                    {againLabel ?? 'עוד אחד'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/** The rank in this game, by the same count as on its card and its stages. */
function MasteryLine({ game, got }: { game: string; got: number }) {
  const m = useWallet().mastery.get(game) ?? noMastery;
  return (
    <p className="done__mastery">
      <b>{m.step ? `${m.step.icon} דרגת ${m.step.name}` : 'שליטה'}</b>
      <span>
        {m.next ? `${m.points}/${m.next.at} ⭐ ${toName(m.next.name)}` : `${m.points} ⭐, הפסגה`}
        {got > 0 && <> <bdi dir="ltr">(+{got})</bdi></>}
      </span>
    </p>
  );
}

/** One line about one's own record, whatever it is. */
function RecordLine({ game, result, before, level }: { game: AnyGameModule; result: GameResult; before: GameRecord | null; level: string }) {
  if (result.hintsUsed) return before && <p className="done__record">🏁 השיא שלך ברמה הזאת: {recordText(before.result)}. פתרון עם רמז לא נספר לשיא</p>;
  if (!before) return <p className="done__record is-new">🏁 שיא ראשון ברמת {level}: {recordText(result)}</p>;
  if (game.competition.compare(result, before.result) === -1) return <p className="done__record is-new">🏁 שיא אישי חדש! הקודם היה {recordText(before.result)}</p>;
  return <p className="done__record">🏁 השיא שלך ברמת {level}: {recordText(before.result)}</p>;
}

/** What an epic companion dragged in from the hall. */
function Brought() {
  const { brought, broughtTold } = useWallet(), k = useBuddy();
  useEffect(() => () => broughtTold(), [broughtTold]);
  if (!brought || !k) return null;
  return (
    <p className="done__pal">
      <KrazykPic machine={k.series} i={k.i} how={k.how} size={44} face="happy" mute />
      <span>
        {krazykAt(k.series, k.i).name} מביא לך משהו מהאולם: {brought.coins > 0 ? <Coins n={brought.coins} sign="+" size={15} /> : <b>+{brought.tickets} 🎟️</b>}
      </span>
    </p>
  );
}

/** The same game, everywhere it counts: the pass and the shelf, in one line. */
function PassGain({ seed, solved }: { seed: Seed; solved: boolean }) {
  const { results } = useWallet();
  const pass = usePass();
  if (seed.startsWith('duel:') || !results.some((r) => r.seed === seed)) return null;
  return (
    <p className="done__pass">
      <b>קרייזי פס:</b> {pass.waits ? 'פרס מחכה לך!' : `${howFar(pass)} לפרס הבא`}
      <small>
        <bdi dir="ltr">+{solved ? GAME_DUST.solved : GAME_DUST.finished}</bdi> ✨ אבקת צ׳ילי לאוסף
      </small>
    </p>
  );
}

function verdictTitle(verdict: -1 | 0 | 1 | null, solved: boolean): string {
  if (verdict === -1) return 'ניצחת את האתגר';
  if (verdict === 1) return 'הפעם האתגר ניצח';
  if (verdict === 0) return 'תיקו';
  if (solved) return 'פתרת!';
  return 'הפעם לא. עוד ניסיון?';
}
