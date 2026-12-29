import { COINS_PER_STAR } from '@krazy/economy';
import { Coins } from '../components/Coin';
import { iso } from '../online/names';
import { DIFFICULTIES, type Difficulty } from '@krazy/game-sdk';
import { heatLevel } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { AccountForm } from '../components/AccountForm';
import { GameIcon } from '../components/GameIcon';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { refreshSocial, sayError, useOnline } from '../online/account';
import { canPlay, challenge, duelPath, FORMATS, formatOf, gamesLine, outcomeOf, resultPair, spread, type FormatId, type GamePick } from '../online/duel';
import { formatRule } from '../online/DuelStage';
import { Face } from '../online/faces';
import { usePush } from '../online/push';

const PICKS: readonly { id: GamePick; icon: string; name: string; line: string }[] = [
  { id: 'draw', icon: '🎲', name: 'הגרלה', line: 'כולם בתורות' },
  { id: 'strike', icon: '✂️', name: 'מבטלים', line: 'כל אחד מבטל אחד' },
  { id: 'choose', icon: '👆', name: 'בוחרים', line: 'לפי הסדר שלך' },
];

const LAST = 'krazy.match';
interface Choice {
  readonly format: FormatId;
  readonly pick: GamePick;
  readonly games: readonly string[];
  readonly level: Difficulty;
}
/** What was played last, offered again. */
function lastChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem(LAST) ?? '') as Choice;
    if (FORMATS.some((f) => f.id === c.format) && DIFFICULTIES.includes(c.level) && Array.isArray(c.games)) {
      const games = c.games.filter((g) => registry.has(g));
      return { ...c, games, pick: PICKS.some((p) => p.id === c.pick) ? c.pick : games.length ? 'choose' : 'strike' };
    }
  } catch {
    // The usual one below.
  }
  return { format: 'three', pick: 'strike', games: [], level: 2 };
}

/** A battle, on one screen: against whom, what kind, and go. Games and level are settled already, and open for a change. */
export function Battle() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { session, social } = useOnline();
  const push = usePush();
  const [picked, setPicked] = useState<string | null>(params.get('friend'));
  const [choice, setChoice] = useState(lastChoice);
  const [changing, setChanging] = useState(false);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void (session && refreshSocial().catch((e: unknown) => setError(sayError(e)))), [session]);

  const friends = [...(social?.friends ?? [])].sort((a, b) => Number(b.online) - Number(a.online));
  const friend = friends.find((f) => f.id === picked) ?? friends[0];
  const format = FORMATS.find((f) => f.id === choice.format)!;
  const games = choice.games.slice(0, format.rounds);
  const running = social?.duels.find((d) => canPlay(d) && (d.status === 'playing' || (d.status === 'invited' && (d.mine || !!d.acceptedAt))));
  const past = (social?.duels ?? []).filter((d) => d.status === 'done' && canPlay(d) && Object.values(d.players).some((p) => p.rounds)).slice(0, 8);
  const toggle = (id: string) => {
    const has = games.includes(id);
    // Full: the newest choice takes the last place.
    setChoice({ ...choice, games: has ? games.filter((g) => g !== id) : [...games.slice(0, format.rounds - 1), id] });
  };
  const start = async () => {
    if (!friend || busy) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(LAST, JSON.stringify({ ...choice, games }));
      navigate(duelPath(await challenge(friend.id, choice.pick === 'choose' && !games.length ? 'draw' : choice.pick, games, choice.level, format.rounds)));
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
        <h1 className="guide__title">קרב נגד חברים</h1>
        {past.length > 0 && (
          <button className="battle__past" onClick={() => setHistory(true)}>
            קרבות אחרונים
          </button>
        )}
      </header>

      {!session ? (
        <div className="battle__in">
          <AccountForm onDone={(mode) => mode === 'in' && window.location.reload()} />
        </div>
      ) : !social ? (
        <p className="fr-empty">{error ?? 'טוענים…'}</p>
      ) : !friend ? (
        <div className="battle__in">
          <p>כדי להילחם צריך חבר או חברה.</p>
          <button className="k-btn k-btn--primary fr-go" onClick={() => navigate('/friends')}>
            להוסיף חברים
          </button>
        </div>
      ) : (
        <div className="battle__in">
          {running && (
            <button className="k-btn k-btn--secondary" onClick={() => navigate(duelPath(running))}>
              לחזור לחדר מול {iso(running.rival.name)}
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
                {f.heat !== undefined && <small className="heat-tag">{heatLevel(f.heat).title}</small>}
              </button>
            ))}
          </div>
          <h2>איזה קרב?</h2>
          <div className="fr-formats" role="radiogroup" aria-label="סוג הקרב">
            {FORMATS.map((f) => (
              <button key={f.id} role="radio" aria-checked={f.id === format.id} className={f.id === format.id ? 'is-on' : ''} onClick={() => setChoice({ ...choice, format: f.id as FormatId })}>
                <span aria-hidden="true">{f.icon}</span>
                <b>{f.name}</b>
                <small>{f.line}</small>
              </button>
            ))}
          </div>
          <h2>אילו משחקונים?</h2>
          <div className="fr-formats" role="radiogroup" aria-label="איך נקבעים המשחקונים">
            {PICKS.map((p) => (
              <button key={p.id} role="radio" aria-checked={p.id === choice.pick} className={p.id === choice.pick ? 'is-on' : ''} onClick={() => (setChoice({ ...choice, pick: p.id }), p.id === 'choose' && setChanging(true))}>
                <span aria-hidden="true">{p.icon}</span>
                <b>{p.name}</b>
                <small>{p.id === 'choose' && choice.pick === 'choose' && games.length ? [...new Set(games)].map((g) => registry.get(g).meta.name).join(', ') : p.line}</small>
              </button>
            ))}
          </div>
          <div className="fr-levels" role="radiogroup" aria-label="רמה">
            {DIFFICULTIES.map((d) => (
              <button key={d} role="radio" aria-checked={choice.level === d} className={choice.level === d ? 'is-on' : ''} onClick={() => setChoice({ ...choice, level: d })}>
                {DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
          {error && (
            <p className="fr-error" role="alert">
              {error}
            </p>
          )}
          <button className="k-btn k-btn--primary fr-go" disabled={busy} onClick={() => void start()}>
            {busy ? 'מכינים לוחות…' : `להזמין את ${iso(friend.name)}`}
          </button>
          <p className="battle__rule">{formatRule(format)}</p>
          {push === 'off' && (
            <button className="welcome__skip" onClick={() => navigate('/settings?s=alerts')}>
              🔔 להפעיל התראות, כדי לדעת כשמזמינים אותך
            </button>
          )}
        </div>
      )}

      <Sheet open={changing} onClose={() => setChanging(false)} label="בחירת משחקונים">
        <div className="fr-pick">
          <h2 className="levels__title">{format.rounds > 1 ? `עד ${format.rounds} משחקונים, לפי הסדר` : 'איזה משחקון?'}</h2>
          <div className="fr-games">
            {registry.list().map((g) => {
              const place = games.indexOf(g.meta.id);
              return (
                <button key={g.meta.id} aria-pressed={place >= 0} className={place >= 0 ? 'is-on' : ''} onClick={() => toggle(g.meta.id)}>
                  <GameIcon id={g.meta.id} size={36} />
                  <span>{g.meta.name}</span>
                  {place >= 0 && <i aria-hidden="true">{place + 1}</i>}
                </button>
              );
            })}
          </div>
          <div className="fr-start">
            <button className="k-btn k-btn--primary fr-go" disabled={!games.length} onClick={() => setChanging(false)}>
              זהו
            </button>
          </div>
        </div>
      </Sheet>

      <Sheet open={history} onClose={() => setHistory(false)} label="קרבות אחרונים">
        <div className="fr-pick">
          <h2 className="levels__title">קרבות אחרונים</h2>
          {social &&
            past.map((d) => {
              const o = outcomeOf(d, social.me.id), [my, their] = resultPair(d, social.me.id);
              return (
                <button key={d.id} className="fr-row" onClick={() => navigate(duelPath(d))}>
                  <span className={`fr-tag ${o.mine === 'won' ? 'is-won' : ''}`}>{o.mine === 'won' ? 'ניצחון' : o.mine === 'lost' ? 'הפסד' : 'תיקו'}</span>
                  <span className="fr-row__main">
                    <b>
                      אני {my}, {iso(d.rival.name)} {their}
                    </b>
                    <small>
                      {formatOf(d).name} · {gamesLine(d)} · <Coins n={o.stars * COINS_PER_STAR} sign="+" />
                    </small>
                  </span>
                </button>
              );
            })}
        </div>
      </Sheet>
      <TabBar />
    </div>
  );
}
