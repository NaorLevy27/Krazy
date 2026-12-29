import { DIFFICULTIES, type Difficulty } from '@krazy/game-sdk';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { AccountForm } from '../components/AccountForm';
import { TabBar } from '../components/TabBar';
import { sayError, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { inviteToTable, TABLES, tableOf, type TableKind } from '../online/table';
import '../styles/tables.css';

const LAST = 'krazy.table';
interface Choice {
  readonly kind: TableKind;
  readonly level: Difficulty;
}
function lastChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem(LAST) ?? '') as Choice;
    if (TABLES.some((t) => t.kind === c.kind) && DIFFICULTIES.includes(c.level)) return c;
  } catch {
    // The usual one below.
  }
  return { kind: 'pairs', level: 2 };
}

/** Games that are played by two at one table. A friend, a game, and go. */
export function VersusTables() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { session, social } = useOnline();
  const friends = [...(social?.friends ?? [])].sort((a, b) => Number(b.online) - Number(a.online));
  const [picked, setPicked] = useState<string | null>(params.get('friend'));
  const friend = friends.find((f) => f.id === picked) ?? friends[0];
  const [choice, setChoice] = useState(lastChoice);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const game = TABLES.find((t) => t.kind === choice.kind)!;
  const running = social?.duels.find((d) => tableOf(d) && (d.status === 'playing' || (d.status === 'invited' && (d.mine || !!d.acceptedAt))));
  const start = async () => {
    if (!friend || busy) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(LAST, JSON.stringify(choice));
      navigate(`/table/${(await inviteToTable(friend.id, choice.kind, choice.level)).id}`);
    } catch (e) {
      setError(sayError(e));
      setBusy(false);
    }
  };
  return (
    <div className="page page--tabs battle">
      <header className="guide__top">
        <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="guide__title">אחד על אחד</h1>
      </header>
      {!session ? (
        <div className="battle__in">
          <AccountForm onDone={(mode) => mode === 'in' && window.location.reload()} />
        </div>
      ) : !social ? (
        <p className="fr-empty">טוענים…</p>
      ) : !friend ? (
        <div className="battle__in">
          <p>כדי לשחק צריך חבר או חברה.</p>
          <button className="k-btn k-btn--primary fr-go" onClick={() => navigate('/friends')}>
            להוסיף חברים
          </button>
        </div>
      ) : (
        <div className="battle__in">
          {running && (
            <button className="k-btn k-btn--secondary" onClick={() => navigate(duelPath(running))}>
              לחזור לשולחן מול {iso(running.rival.name)}
            </button>
          )}
          <h2>מול מי?</h2>
          <div className="fr-crew" role="radiogroup" aria-label="מול מי">
            {friends.map((f) => (
              <button key={f.id} role="radio" aria-checked={f.id === friend.id} className={f.id === friend.id ? 'is-on' : ''} onClick={() => setPicked(f.id)}>
                <span className="fr-table__face">
                  <Face avatar={f.avatar} />
                  {f.online && <i />}
                </span>
                <b dir="auto">{f.name}</b>
              </button>
            ))}
          </div>
          <h2>במה משחקים?</h2>
          <div className="fr-formats" role="radiogroup" aria-label="המשחק">
            {TABLES.map((t) => (
              <button key={t.kind} role="radio" aria-checked={t.kind === choice.kind} className={t.kind === choice.kind ? 'is-on' : ''} onClick={() => setChoice({ ...choice, kind: t.kind })}>
                <span aria-hidden="true">{t.icon}</span>
                <b>{t.name}</b>
                <small>{t.line}</small>
              </button>
            ))}
          </div>
          <p className="battle__rule">{game.how}</p>
          {game.levels[0] && (
            <>
              <div className="fr-levels" role="radiogroup" aria-label="רמה">
                {DIFFICULTIES.map((d) => (
                  <button key={d} role="radio" aria-checked={choice.level === d} className={choice.level === d ? 'is-on' : ''} onClick={() => setChoice({ ...choice, level: d })}>
                    {DIFFICULTY_LABEL[d]}
                  </button>
                ))}
              </div>
              <p className="tb__note">{game.levels[choice.level - 1]}</p>
            </>
          )}
          {error && (
            <p className="fr-error" role="alert">
              {error}
            </p>
          )}
          <button className="k-btn k-btn--primary fr-go" disabled={busy} onClick={() => void start()}>
            {busy ? 'רגע…' : `להזמין את ${iso(friend.name)}`}
          </button>
        </div>
      )}
      <TabBar />
    </div>
  );
}
