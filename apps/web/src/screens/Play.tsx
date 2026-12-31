import { COINS_PER_STAR, doesAsMuchAs, trickOf } from '@krazy/economy';
import { Buddy, useBuddy } from '../arcade/Buddy';
import { Finish } from '../arcade/Finish';
import { Coins } from '../components/Coin';
import { randomSeed, stageDifficulty, stageOf, STAGE_COUNT, type AnyGameModule, type Difficulty, type GameResult } from '@krazy/game-sdk';
import { formatClock, IconBack } from '@krazy/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { attachPinchZoom } from '../games/shared/pinchZoom';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { ENDING_MS, views } from '../app/views';
import { LevelUpCard } from '../components/Heat';
import { CompletionSheet } from '../components/CompletionSheet';
import { achievementStars } from '@krazy/economy';
import { newlyUnlocked } from '../app/achievements';
import { store } from '../app/store';
import { Tour } from '../components/Tour';
import { usePhoneKeyboard } from '../app/phoneKeyboard';
import { gx, useSettings } from '../app/settings';
import { MuteButton } from '../components/Music';
import { HelpButton } from '../components/HelpButton';
import { gameTour, quickTour } from '../app/tours';
import { offerLook } from './Onboarding';
import { decodeResult, playPath } from '../session/challenge';
import { ghostAt, keepGhost } from '../app/ghosts';
import { recordAt, useRecords, type GameRecord } from '../app/records';
import { GhostClock, GhostSheet, useGhost } from '../components/Ghost';
import { originOr } from '../app/places';
import { backFrom, stagePath } from '../session/stages';
import { storyOf } from '../session/story';
import { freshSeed } from '../worker/client';
import { useGameSession } from '../session/useGameSession';
import { useWallet } from '../app/wallet';
import { SceneBack } from '../components/Scenes';
import { frameHue, useFrame } from '../app/frames';
import '../styles/season.css';
import { useOnline } from '../online/account';
import { HOLD_MS, holdsOnMistake } from '../online/score';
import { duelId, leaveRoom, useDuel, type DuelView } from '../online/duel';
import { DuelBar, DuelLobby, DuelResult, RoundCard, useRematch } from '../online/DuelStage';

export function Play() {
  usePhoneKeyboard();
  const { gameId = '' } = useParams();
  const [params] = useSearchParams();
  if (!registry.has(gameId) || !views[gameId]) return <Navigate to="/" replace />;

  const d = Number(params.get('d') ?? 3);
  const seed = params.get('seed');
  // A stage's level is the stage's, whatever the address says.
  const stage = seed ? stageOf(seed) : null;
  const asked = Number.isInteger(d) && d >= 1 && d <= 5 ? d : 3;
  const difficulty = (stage !== null ? stageDifficulty(stage) : asked) as Difficulty;
  if (duelId(seed)) return <DuelSession key={seed} seed={seed!} difficulty={difficulty} />;
  if (!seed) return <FreshSeed gameId={gameId} difficulty={difficulty} />;
  // Keyed by game, seed and level so a new puzzle always starts from a clean session (two games
  // can share a seed, the daily date for one).
  return <PlaySession key={`${gameId}:${seed}:${difficulty}`} game={registry.get(gameId)} seed={seed} difficulty={difficulty} vs={params.get('vs')} />;
}

/** A new free game: picks a seed whose puzzle wasn't just played, then goes there. */
function FreshSeed({ gameId, difficulty }: { gameId: string; difficulty: Difficulty }) {
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    void freshSeed(gameId, difficulty).then(
      (seed) => live && navigate(playPath(gameId, seed, difficulty), { replace: true }),
      () => live && navigate(playPath(gameId, randomSeed(gameId), difficulty), { replace: true }),
    );
    return () => {
      live = false;
    };
  }, [gameId, difficulty, navigate]);
  return null;
}

/** A race against a friend: the lobby first, then the ordinary play screen with both bars above the board. */
function DuelSession({ seed, difficulty }: { seed: string; difficulty: Difficulty }) {
  const view = useDuel(duelId(seed));
  const { session } = useOnline();
  useRematch(view);
  // Leaving after the match, by any way out, tells the other side; going on to the next one together does not.
  const room = useRef<string | null>(null);
  room.current = view.duel?.status === 'done' && !view.duel.again?.accepted ? view.duel.id : null;
  useEffect(() => () => void (room.current && leaveRoom(room.current).catch(() => undefined)), []);
  if (!session) return <Navigate to="/friends" replace />;
  const off = view.duel?.status === 'declined' || view.duel?.status === 'cancelled';
  if (view.startsIn !== 0 || !view.boardReady || off || !view.game) {
    return (
      <div className="page page--play">
        <DuelLobby view={view} />
      </div>
    );
  }
  return <PlaySession key={view.board} game={view.game} seed={view.board} difficulty={difficulty} vs={null} duel={view} />;
}

/** How long the finite animations on the page still have to run, in ms. */
function stillMoving(el: HTMLElement | null): number {
  if (!el?.getAnimations) return 0;
  const left = el.getAnimations({ subtree: true }).map((a) => {
    const t = a.effect?.getComputedTiming();
    const end = Number(t?.endTime ?? 0);
    return a.playState === 'running' && Number.isFinite(end) ? end - Number(a.currentTime ?? 0) : 0;
  });
  return Math.max(0, ...left);
}

const SIDEWAYS = '(orientation: landscape) and (max-height: 430px) and (pointer: coarse)';
function useSideways(): boolean {
  const [on, setOn] = useState(() => window.matchMedia(SIDEWAYS).matches);
  useEffect(() => {
    const m = window.matchMedia(SIDEWAYS);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return on;
}

/** A game with others that is not a duel: what the board tells it, and what it lays around the board. */
export interface Match {
  readonly label: string;
  /** This round is over for me, or for everyone. */
  readonly stopped: boolean;
  readonly won: boolean | null;
  readonly bar: React.ReactNode;
  /** Over the board, once its own ending was seen. */
  readonly card: React.ReactNode;
  report(result: GameResult, progress: number): void;
  finish(result: GameResult, progress: number): void;
  leave(): void;
}
interface SessionProps {
  game: AnyGameModule;
  seed: string;
  difficulty: Difficulty;
  vs: string | null;
  duel?: DuelView;
  match?: Match;
}

export function PlaySession({ game, seed, difficulty, vs, duel, match }: SessionProps) {
  const navigate = useNavigate();
  const wallet = useWallet();
  const frame = useFrame(game.meta.id, wallet.mastery.get(game.meta.id));
  const [rulesOpen, setRulesOpen] = useState(false);
  const [unlocked, setUnlocked] = useState<{ icon: string; name: string; more: number; stars: number } | null>(null);
  const onRecorded = useCallback(() => {
    wallet.refresh();
    void newlyUnlocked().then((fresh) => {
      const first = fresh[0];
      if (!first) return;
      void wallet.refresh();
      const stars = fresh.reduce((n, a) => n + achievementStars(a.achievement.id), 0);
      setUnlocked({ icon: first.achievement.icon, name: gx(first.achievement.name), more: fresh.length - 1, stars });
      window.setTimeout(() => setUnlocked(null), 3600);
    });
  }, [wallet]);
  /** Until we know whether the rules open by themselves, nothing timed may start. */
  const [ready, setReady] = useState(false);
  // Turned on its side the phone shows only "turn me back", so the clock waits too.
  const sideways = useSideways();
  // A rare companion gives the first hint: only in games alone, and it is said where it counts.
  const buddy = useBuddy(), spare = !duel && !match && buddy !== null && doesAsMuchAs(buddy.i, 'rare');
  // Racing a ghost: set off at a machine, and on for as long as the same game goes on.
  const [ghostOpen, setGhostOpen] = useState(false), over = useRef(false);
  const { race, on: ghostOn } = useGhost(game.meta.id, difficulty, !!duel || !!match, over.current);
  const paused = rulesOpen || ghostOpen || !ready || sideways || !!duel?.between || !!duel?.through || !!match?.stopped;
  const session = useGameSession(game, seed, difficulty, { onRecorded, paused, spare });
  // The record as it was before this game, for the summary.
  const records = useRecords(), before = useRef<GameRecord | null>(null);
  over.current = session.phase === 'solved';
  if (!over.current) before.current = recordAt(records, game.meta.id, difficulty);
  const back = originOr(backFrom(game.meta.id, seed));
  const rival = useMemo(() => decodeResult(vs), [vs]);
  const stage = stageOf(seed);
  const tale = useMemo(() => storyOf(seed, game.meta.id), [seed, game.meta.id]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const View = views[game.meta.id]!;

  const { finish: bought } = useSettings();
  // The king brings his own ending, unless another was picked at the counter.
  const finish = bought && wallet.perks.has(bought) ? bought : buddy && trickOf(buddy.series, buddy.i) === 'king' ? 'gold' : '';
  const pageRef = useRef<HTMLDivElement>(null);
  const racing = duel !== undefined || match !== undefined;
  const loadedOnce = session.phase === 'playing' || session.phase === 'solved';
  // The board's own ending plays out before a card covers it. One cut short by the clock has none.
  const seen = shown || session.phase !== 'solved';
  const decided = duel ? duel.through && seen : false;
  const stopped = duel ? duel.between || duel.through : (match?.stopped ?? false);
  // In a match a mistake never ends the game. It only holds the board for a moment, so guessing at random doesn't pay.
  const holds = racing && holdsOnMistake(game.meta.id);
  const [held, setHeld] = useState(false);
  const mistakes = holds && session.puzzle && session.state ? game.competition.result(session.puzzle, session.state, 0).mistakes : 0;
  const known = useRef<number | null>(null);
  useEffect(() => {
    if (!holds || !loadedOnce) return;
    const before = known.current;
    known.current = mistakes;
    if (before === null || mistakes <= before) return;
    setHeld(true);
  }, [holds, mistakes, loadedOnce]);
  // On its own, so nothing that changes meanwhile can leave the board held for good.
  useEffect(() => {
    if (!held) return;
    const t = window.setTimeout(() => setHeld(false), HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  // In a match by points a hint is allowed, and each press of it costs.
  const paidHints = duel?.duel?.format === 'points', asked = useRef(0), noHints = racing && !paidHints;
  const reportProgress = duel?.report ?? match?.report, reportEnd = duel?.finish ?? match?.finish;
  useEffect(() => {
    if (session.phase !== 'playing' || !session.puzzle || !session.state) return;
    const r = game.competition.result(session.puzzle, session.state, 0);
    reportProgress?.(asked.current ? { ...r, hintsUsed: Math.max(r.hintsUsed, asked.current) } : r, session.progress);
  }, [reportProgress, game, session.phase, session.puzzle, session.state, session.progress]);
  useEffect(() => {
    if (session.phase === 'solved' && session.result) reportEnd?.(asked.current ? { ...session.result, hintsUsed: Math.max(session.result.hintsUsed, asked.current) } : session.result, session.progress);
  }, [reportEnd, session.phase, session.result, session.progress]);
  const leaving = async () => {
    if (match) return match.leave();
    // A turn waits: the board is kept as it is and can be finished later.
    if (duel && duel.duel?.status !== 'done' && !duel.through) {
      if (!window.confirm('לצאת מהדו־קרב? זה ייחשב כפרישה.')) return;
      await duel.giveUp().catch(() => undefined);
    }
    navigate(back, { replace: true });
  };

  const loaded = session.phase === 'playing' || session.phase === 'solved';
  // First time with a game: one card says what to do, before the clock starts. The whole walk is a tap away.
  const [quick, setQuick] = useState(false);
  const tour = useMemo(() => (quick ? quickTour(game.meta) : gameTour(game.meta, true)), [game.meta, quick]);
  useEffect(() => {
    if (!loaded) return;
    // In a race the rules were in the lobby, and the clock is already running.
    if (racing) return setReady(true);
    let live = true;
    const key = `howto:${game.meta.id}`;
    void store
      .seen(key)
      .then((seen) => {
        if (!live || seen) return;
        setQuick(true);
        setRulesOpen(true);
        void store.markSeen(key);
      })
      .catch(() => undefined)
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [game.meta.id, loaded, racing]);

  // How it goes is kept as it goes: the best at each level becomes the ghost to race.
  const pace = useRef<[number, number][]>([]);
  useEffect(() => {
    if (session.phase === 'playing' && session.progress > 0) pace.current.push([session.elapsedMs, session.progress]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.progress]);
  const ended = session.phase === 'solved' && session.fresh ? session.result : null;
  useEffect(() => {
    if (ended?.solved && !ended.hintsUsed && !racing) keepGhost(game.meta.id, difficulty, ended.timeMs, pace.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);

  // A game finished together brings the two closer.
  const pal = buddy ? `${buddy.series}:${buddy.i}` : null, { playedWith } = wallet, finished = session.phase === 'solved' && session.fresh;
  useEffect(() => {
    if (finished && pal) playedWith(pal);
  }, [finished, pal, playedWith]);

  // The balance the moment this game ends, before its stars land: the sheet counts up from it.
  const [balanceBefore, setBalanceBefore] = useState<number | null>(null);
  useEffect(() => {
    if (session.phase === 'solved' && session.fresh && balanceBefore === null) setBalanceBefore(wallet.coins);
  }, [session.phase, session.fresh, balanceBefore, wallet.coins]);

  useEffect(() => {
    if (session.phase !== 'solved') return;
    const ending = ENDING_MS[game.meta.id];
    // A game restored already finished has nothing left to show.
    const wait = ending && session.fresh ? (session.result?.solved ? ending.win : ending.loss) : 900;
    let t = window.setTimeout(() => {
      // Whatever the game is still playing out on the board gets to end first, within reason.
      const rest = session.fresh ? Math.min(2600, stillMoving(pageRef.current)) : 0;
      t = window.setTimeout(() => {
        setSheetOpen(true);
        setShown(true);
      }, rest);
    }, wait);
    return () => window.clearTimeout(t);
  }, [session.phase, session.fresh, session.result?.solved, game.meta.id]);

  // A new level is celebrated once the result has been seen, never over a board.
  const summed = sheetOpen || (!!duel && decided && duel.cardOpen);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (!summed) return setCelebrate(false);
    const t = window.setTimeout(() => setCelebrate(true), 2400);
    return () => window.clearTimeout(t);
  }, [summed]);

  useEffect(() => (pageRef.current ? attachPinchZoom(pageRef.current) : undefined), []);

  return (
    <div className={`page page--play ${held ? 'is-held' : ''}`} ref={pageRef}>
      <SceneBack />
      {frame && <i className={`board-frame is-${frame}`} style={{ '--hue': frameHue(game.meta.id) } as React.CSSProperties} aria-hidden="true" />}
      <header className="playbar">
        <span className="playbar__start">
          <button className="icon-btn" onClick={() => void leaving()} aria-label="חזרה">
            <IconBack />
          </button>
          {loaded && (
            <Buddy
              mistakes={session.puzzle && session.state ? game.competition.result(session.puzzle, session.state, 0).mistakes : 0}
              progress={session.progress}
              hinted={!!session.nudgeText}
              won={match ? match.won : duel ? (decided && duel.duel?.status === 'done' ? duel.duel.winner === duel.me : null) : session.phase === 'solved' && session.fresh ? !!session.result?.solved : null}
            />
          )}
        </span>
        <div className="playbar__title">
          <span className="playbar__name">{game.meta.name}</span>
          <span className="playbar__level">{match ? match.label : duel?.deciding ? 'סבב ההכרעה' : duel?.duel && (duel.duel.total ?? 1) > 1 ? duel.parts > 1 ? `סבב ${duel.at + 1}/${duel.duel.total} · לוח ${Math.min(duel.part + 1, duel.parts)}/${duel.parts}` : `סבב ${duel.at + 1} מתוך ${duel.duel.total}` : tale ? `המסע, תחנה ${tale.station + 1} · ${tale.line}` : stage !== null ? `שלב ${stage} · ${DIFFICULTY_LABEL[difficulty]}` : DIFFICULTY_LABEL[difficulty]}</span>
        </div>
        <div className="playbar__end">
          {racing ? (
            // By points a round has its own clock, and it runs down.
            <span className={`playbar__clock ${duel?.clock != null ? `is-down ${duel.clock < 15_000 ? 'is-short' : ''}` : ''}`} role="timer" aria-label={duel?.clock != null ? 'זמן שנשאר לסבב' : 'זמן'}>
              {formatClock(duel?.clock != null ? Math.ceil(duel.clock / 1000) * 1000 : session.elapsedMs)}
            </span>
          ) : (
            <GhostClock clock={formatClock(session.elapsedMs)} on={ghostOn} race={race !== null} onOpen={() => setGhostOpen(true)} />
          )}
          <MuteButton className="playbar__mute" />
          <HelpButton onClick={() => (setQuick(false), setRulesOpen(true))} label="איך משחקים" />
        </div>
      </header>

      {match?.bar}
      {duel && <DuelBar view={duel} />}
      {duel?.between && seen && <RoundCard view={duel} />}
      {held && (
        <p className="duel-next is-miss" role="status">
          טעות! הלוח עצור לרגע
          <i style={{ animationDuration: `${HOLD_MS}ms` }} />
        </p>
      )}

      {race && (
        <div className="ghost" role="img" aria-label={`מרוץ מול הרפא: ${race.who}`}>
          <span>
            <b>אני</b>
            <i>
              <i style={{ width: `${Math.round((ended?.solved ? 1 : session.progress) * 100)}%` }} />
            </i>
          </span>
          <span className="is-ghost">
            <bdi>👻 {race.who}</bdi>
            <i>
              <i style={{ width: `${Math.round(ghostAt(race, session.elapsedMs) * 100)}%` }} />
            </i>
          </span>
        </div>
      )}

      {rival && (
        <div className="rival">
          <span>האתגר: לפתור מתחת ל-{formatClock(rival.timeMs)}</span>
          <span className="rival__track">
            <span className="rival__fill" style={{ width: `${Math.round(session.progress * 100)}%` }} />
          </span>
        </div>
      )}

      {session.phase === 'error' ? (
        <div className="load-error" role="alert">
          <span aria-hidden="true">🧩</span>
          <h2>הפאזל לא נטען</h2>
          <p>
            {session.failure === 'offline'
              ? 'אין חיבור לאינטרנט, והמשחק הזה עוד לא נשמר על המכשיר. כשיחזור החיבור, מנסים שוב.'
              : session.failure === 'slow'
                ? 'הכנת הלוח ארכה יותר מדי. בדרך כלל ניסיון נוסף עובד.'
                : 'משהו השתבש בהכנת הלוח. בדרך כלל ניסיון נוסף עובד.'}{' '}
            מה ששמור לא נמחק.
          </p>
          <button className="k-btn k-btn--primary" onClick={session.retry}>
            לנסות שוב
          </button>
          <button className="k-btn k-btn--secondary" onClick={() => navigate(back, { replace: true })}>
            לבחור משחק אחר
          </button>
        </div>
      ) : session.phase === 'loading' || !session.puzzle || !session.state ? (
        <div className="loading" aria-live="polite">
          <span className="loading__dot" />
          <span className="loading__dot" />
          <span className="loading__dot" />
          <p className="loading__text">טוענים פאזל…</p>
        </div>
      ) : (
        <View
          puzzle={session.puzzle}
          state={session.state}
          onMove={held || stopped ? () => undefined : session.dispatch}
          disabled={session.phase !== 'playing' || stopped}
          solved={session.phase === 'solved'}
          won={session.phase === 'solved' && Boolean(session.result?.solved)}
          paused={paused}
          controls={{ undo: session.undo, canUndo: session.canUndo, hint: noHints ? () => undefined : () => (asked.current++, session.hint()), canHint: !noHints && !stopped && session.canHint, showNudge: noHints ? () => undefined : (((...a: Parameters<typeof session.showNudge>) => (a[2] || asked.current++, session.showNudge(...a))) as never) }}
        />
      )}

      {match && (seen || session.phase !== 'solved') && match.card}
      {duel && decided && duel.cardOpen && <DuelResult view={duel} onClose={() => duel.showCard(false)} />}
      {duel && duel.through && decided && !duel.cardOpen && (
        <button className="k-btn k-btn--primary reopen" onClick={() => duel.showCard(true)}>
          לתוצאה
        </button>
      )}

      {!racing && session.phase === 'solved' && shown && !sheetOpen && session.result && (
        <button className="k-btn k-btn--primary reopen" onClick={() => setSheetOpen(true)}>
          {session.result.solved ? `פתרת ב-${formatClock(session.result.timeMs)}` : 'הפעם לא, לסיכום'}
        </button>
      )}

      {unlocked && (
        <div className="ach-toast" role="status">
          <b aria-hidden="true">{unlocked.icon}</b>
          <span>
            הישג חדש: <strong>{unlocked.name}</strong>
            {unlocked.more > 0 && ` ועוד ${unlocked.more}`} · <Coins n={unlocked.stars * COINS_PER_STAR} sign="+" />
          </span>
        </div>
      )}

      {session.nudgeText && session.phase === 'playing' && (
        <div className="nudge" role="status" aria-label="רמז">
          <span className="nudge__bulb" aria-hidden="true">
            💡
          </span>
          <p className="nudge__text">{gx(session.nudgeText)}</p>
          <div className="nudge__row">
            <button className="nudge__ok" onClick={session.closeNudge}>
              הבנתי
            </button>
            {session.canReveal ? (
              <button className="nudge__more" onClick={() => (asked.current++, session.reveal())}>
                להראות לי
              </button>
            ) : (
              <button className="nudge__more" onClick={() => (asked.current++, session.moreHint())}>
                עוד רמז
              </button>
            )}
          </div>
        </div>
      )}

      {finish && session.phase === 'solved' && session.fresh && session.result?.solved && !racing && <Finish kind={finish} mine={[...wallet.shelf.count.keys()]} />}

      {celebrate && <LevelUpCard />}

      <Tour key={quick ? 'quick' : 'full'} open={rulesOpen} steps={tour} onClose={() => setRulesOpen(false)} start={quick ? 'מתחילים' : undefined} finish={quick ? { label: 'עוד הסבר', onClick: () => (setQuick(false), setRulesOpen(true)) } : undefined} />

      {!racing && <GhostSheet open={ghostOpen} onClose={() => setGhostOpen(false)} game={game.meta.id} d={difficulty} />}

      {!racing && session.result && (
        <CompletionSheet
          open={sheetOpen}
          game={game}
          seed={seed}
          difficulty={difficulty}
          result={session.result}
          reward={session.reward}
          paid={session.paid}
          balance={balanceBefore !== null && session.paid ? { from: balanceBefore, to: balanceBefore + session.paid * COINS_PER_STAR } : null}
          puzzle={session.puzzle}
          rival={rival}
          race={race}
          before={session.fresh ? before.current : undefined}
          onClose={() => setSheetOpen(false)}
          onBack={() => (navigate(back, { replace: true }), offerLook())}
          backLabel={tale ? 'למסע' : stage !== null ? 'לכל השלבים' : seed.startsWith('daily:') ? 'לאתגר היומי' : 'למשחקים'}
          onReplay={stage !== null && session.result.solved ? () => void stagePath(game.meta.id, stage, true).then((to) => navigate(to, { replace: true })) : undefined}
          goal={tale && session.reward ? { line: tale.line, met: tale.met({ rating: session.reward.rating, result: session.result }) } : undefined}
          againLabel={tale ? 'להמשיך במסע' : stage === null ? 'עוד אחד' : session.result.solved ? (stage < STAGE_COUNT ? `לשלב ${stage + 1}` : 'לכל השלבים') : 'לנסות שוב'}
          onAgain={() => {
            offerLook();
            // On the journey it leads to the map: the next station, or the same one again.
            if (tale) return navigate('/story', { replace: true });
            // From a stage, "again" is the next stage once this one is solved.
            if (stage !== null) {
              // After a loss it's the same stage with a new board.
              const next = session.result?.solved ? stage + 1 : stage;
              if (next > STAGE_COUNT) return navigate(back, { replace: true });
              return void stagePath(game.meta.id, next).then((to) => navigate(to, { replace: true }));
            }
            void freshSeed(game.meta.id, difficulty).then((seed) => navigate(playPath(game.meta.id, seed, difficulty), { replace: true }));
          }}
        />
      )}
    </div>
  );
}
