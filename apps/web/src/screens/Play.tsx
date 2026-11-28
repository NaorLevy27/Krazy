import { randomSeed, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { formatClock, IconBack } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { views } from '../app/views';
import { CompletionSheet } from '../components/CompletionSheet';
import { decodeResult, playPath } from '../session/challenge';
import { useGameSession } from '../session/useGameSession';
import { useWallet } from '../app/wallet';

export function Play() {
  const { gameId = '' } = useParams();
  const [params] = useSearchParams();
  if (!registry.has(gameId) || !views[gameId]) return <Navigate to="/" replace />;

  const d = Number(params.get('d') ?? 3);
  const difficulty = (d >= 1 && d <= 5 ? d : 3) as Difficulty;
  const seed = params.get('seed');
  if (!seed) return <Navigate to={playPath(gameId, randomSeed(gameId), difficulty)} replace />;
  // Keyed by seed so a new puzzle always starts from a clean session.
  return <PlaySession key={seed} game={registry.get(gameId)} seed={seed} difficulty={difficulty} vs={params.get('vs')} />;
}

interface SessionProps {
  game: AnyGameModule;
  seed: string;
  difficulty: Difficulty;
  vs: string | null;
}

function PlaySession({ game, seed, difficulty, vs }: SessionProps) {
  const navigate = useNavigate();
  const wallet = useWallet();
  const session = useGameSession(game, seed, difficulty, wallet.refresh);
  const rival = useMemo(() => decodeResult(vs), [vs]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const View = views[game.meta.id]!;

  useEffect(() => {
    if (session.phase !== 'solved') return;
    const t = window.setTimeout(() => setSheetOpen(true), 900);
    return () => window.clearTimeout(t);
  }, [session.phase]);

  return (
    <div className="page page--play">
      <header className="playbar">
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="חזרה">
          <IconBack />
        </button>
        <div className="playbar__title">
          <span className="playbar__name">{game.meta.name}</span>
          <span className="playbar__level">{DIFFICULTY_LABEL[difficulty]}</span>
        </div>
        <span className="playbar__clock" aria-label="זמן">
          {formatClock(session.elapsedMs)}
        </span>
      </header>

      {rival && (
        <div className="rival">
          <span>האתגר: לפתור מתחת ל-{formatClock(rival.timeMs)}</span>
          <span className="rival__track">
            <span className="rival__fill" style={{ width: `${Math.round(session.progress * 100)}%` }} />
          </span>
        </div>
      )}

      {session.phase === 'loading' || !session.puzzle || !session.state ? (
        <div className="loading" aria-live="polite">
          <span className="loading__dot" />
          <span className="loading__dot" />
          <span className="loading__dot" />
        </div>
      ) : (
        <View
          puzzle={session.puzzle}
          state={session.state}
          onMove={session.dispatch}
          disabled={session.phase !== 'playing'}
          solved={session.phase === 'solved'}
          controls={{ undo: session.undo, canUndo: session.canUndo, hint: session.hint, canHint: session.canHint }}
        />
      )}

      {session.phase === 'solved' && !sheetOpen && session.result && (
        <button className="k-btn k-btn--primary reopen" onClick={() => setSheetOpen(true)}>
          פתרת ב-{formatClock(session.result.timeMs)}
        </button>
      )}

      {session.result && (
        <CompletionSheet
          open={sheetOpen}
          game={game}
          seed={seed}
          difficulty={difficulty}
          result={session.result}
          reward={session.reward}
          puzzle={session.puzzle}
          rival={rival}
          onClose={() => setSheetOpen(false)}
          onHome={() => navigate('/')}
          onAgain={() => navigate(playPath(game.meta.id, randomSeed(game.meta.id), difficulty), { replace: true })}
        />
      )}
    </div>
  );
}
