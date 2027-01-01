import { NeedsNet } from '../components/Net';
import { COINS_PER_STAR } from '@krazy/economy';
import { DIFFICULTIES, type Difficulty } from '@krazy/game-sdk';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRooms } from '../app/modes';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { Sheet } from '../components/Sheet';
import { Purse } from '../components/Purse';
import { IconBack } from '@krazy/ui';
import { TabBar } from '../components/TabBar';
import { calledBack, refreshSocial, ringing, sayError, useOnline, type Duel, type Social } from '../online/account';
import { answerDuel, duelPath, formatOf, FORMATS, gamesLine, outcomeOf, resultPair, SHARED, spread, type GamePick } from '../online/duel';
import { Face } from '../online/faces';
import { inviteDuo, SAY, usePartyNews, callLine } from '../online/party';
import { drawMinutes, LENGTHS, lengthOf, minutesOf, minutesText, seriesMinutes } from '../online/length';
import { iso } from '../online/names';
import { usePush } from '../online/push';
import { stateOf, STATE_LINE } from '../online/state';
import { inviteToTable, TABLES, tableOf, type TableKind } from '../online/table';
import '../styles/together.css';

const PICKS: readonly { id: GamePick; name: string; line: string }[] = [
  { id: 'strike', name: 'הגרלה והעפה', line: 'בכל סבב שלושה משחקים, וכל אחד מעיף אחד' },
  { id: 'choose', name: 'בוחרים', line: 'אתם קובעים אילו משחקים ובאיזה סדר' },
];
/** The tables stand for their game: one entry each, so there is a single ארץ עיר and a single איש תלוי. */
const TABLED = ['places', 'hangman'];
const SINGLES: readonly { id: string; name: string; table?: TableKind }[] = [
  ...TABLES.map((t) => ({ id: `table:${t.kind}`, name: t.name, table: t.kind })),
  ...registry.list().filter((g) => SHARED(g.meta.id) && !TABLED.includes(g.meta.id)).map((g) => ({ id: g.meta.id, name: g.meta.name })),
];

const LAST = 'krazy.together';
interface Choice {
  readonly kind: 'series' | 'single';
  readonly rounds: 3 | 5;
  readonly pick: GamePick;
  /** Of a series, by hand. */
  readonly games: readonly string[];
  readonly single: string;
  readonly level: Difficulty;
}
const USUAL: Choice = { kind: 'series', rounds: 5, pick: 'strike', games: [], single: 'table:pairs', level: 2 };
/** What was played last, offered again. */
function lastChoice(): Choice {
  try {
    const c = { ...USUAL, ...(JSON.parse(localStorage.getItem(LAST) ?? '{}') as Partial<Choice>) };
    const ok = DIFFICULTIES.includes(c.level) && SINGLES.some((s) => s.id === c.single);
    return ok ? { ...c, rounds: c.rounds === 3 ? 3 : 5, pick: c.pick === 'choose' ? 'choose' : 'strike', kind: c.kind === 'single' ? 'single' : 'series', games: c.games.filter(SHARED) } : USUAL;
  } catch {
    return USUAL;
  }
}

/** Everything that is played with a friend, in one place: what waits, a new game, and what was. */
export function Together() {
  const navigate = useNavigate();
  const { session, social } = useOnline(), rooms = useRooms();
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  useEffect(() => void (session && refreshSocial().catch((e: unknown) => setError(sayError(e)))), [session]);
  return (
    <div className="page page--tabs together">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">יחד</h1>
        </span>
        {social && social.duels.some((d) => stateOf(d, social.me.id, Date.parse(social.now)).past) ? (
          <button className="tg__past" onClick={() => setHistory(true)}>
            היסטוריה
          </button>
        ) : (
          <Purse />
        )}
      </header>
      <NeedsNet />
      {!session ? (
        <Peek />
      ) : !social ? (
        <p className="fr-empty">{error ?? 'טוענים…'}</p>
      ) : (
        <>
          <Live social={social} onError={setError} />
          {social.friends.length ? <NewGame social={social} /> : <NoFriends />}
          {error && (
            <p className="fr-error" role="alert">
              {error}
            </p>
          )}
          <Sheet open={history} onClose={() => setHistory(false)} label="היסטוריה">
            <History social={social} />
          </Sheet>
        </>
      )}
      {rooms && (
        <button className="tg__local" onClick={() => navigate('/party')}>
          <span aria-hidden="true">👥</span>
          <span>
            <b>חדר</b>
            <small>2–4 שחקנים, כולם נגד כולם או בקבוצות</small>
          </span>
          <i aria-hidden="true">‹</i>
        </button>
      )}
      <button className="tg__local" onClick={() => navigate('/local')}>
        <span aria-hidden="true">📱</span>
        <span>
          <b>על אותו טלפון</b>
          <small>שניים, טלפון אחד, בלי חשבון</small>
        </span>
        <i aria-hidden="true">‹</i>
      </button>
      <TabBar />
    </div>
  );
}

/** For someone without an account: what is here, before anything is asked. */
function Peek() {
  const navigate = useNavigate();
  return (
    <div className="tg__peek">
      <ul>
        <li>
          <b>🏆 סדרה</b>
          <span>בכל סבב מוגרלים שלושה משחקים וכל אחד מעיף אחד. מי שפותר ראשון לוקח. הטוב מ־3 או מ־5.</span>
        </li>
        <li>
          <b>🃏 משחק יחיד</b>
          <span>זיכרון בתורות, ארץ עיר, איש תלוי ועוד, על שולחן אחד.</span>
        </li>
        <li>
          <b>📊 מאזן</b>
          <span>מי ניצח כמה פעמים, מול כל חבר וחברה.</span>
        </li>
      </ul>
      <div className="tg__strip" aria-label={`${SINGLES.length} משחקים לשניים`}>
        {SINGLES.slice(0, 12).map((s) => (
          <span key={s.id}>
            <SingleIcon id={s.id} size={34} />
            <small>{s.name}</small>
          </span>
        ))}
      </div>
      <button className="k-btn k-btn--primary fr-go" onClick={() => navigate('/friends')}>
        💌 להזמין חבר או חברה
      </button>
      <p>רואים קודם איך ההזמנה נראית. שם משתמש בוחרים רק כששולחים.</p>
    </div>
  );
}

function NoFriends() {
  const navigate = useNavigate();
  return (
    <div className="tg__peek">
      <p>עוד אין כאן חברים. שולחים קישור, והצד השני מצטרף בלחיצה.</p>
      <button className="k-btn k-btn--primary fr-go" onClick={() => navigate('/friends')}>
        להוסיף חבר או חברה
      </button>
    </div>
  );
}

/** What is open now, each with the one thing to do about it. */
export function Live({ social, onError }: { social: Social; onError(e: string): void }) {
  const navigate = useNavigate();
  const now = Date.parse(social.now);
  const open = social.duels.filter((d) => stateOf(d, social.me.id, now).open), { calls } = usePartyNews();
  const answer = (d: Duel, yes: boolean) =>
    void answerDuel(d.id, yes)
      .then(() => (yes ? navigate(duelPath(d)) : refreshSocial()))
      .catch((e: unknown) => onError(sayError(e)));
  if (!open.length && !calls.length) return null;
  return (
    <section className="tg__live" aria-label="פתוח עכשיו">
      {calls.map((c) => (
        <div key={c.id} className="fr-row">
          <span className="fr-row__main">
            <b>{iso(c.name)}</b>
            <small>
              <em className="fr-tag">מחכה לך</em> {callLine(c)}
            </small>
          </span>
          <button className="k-btn k-btn--primary" onClick={() => navigate(`/party/${c.code}`)}>
            לשחק
          </button>
        </div>
      ))}
      {open.map((d) => (
        <div key={d.id} className="fr-row">
          <span className="fr-row__main">
            <b>{iso(d.rival.name)}</b>
            <small>
              <em className="fr-tag">{STATE_LINE[stateOf(d, social.me.id, now).state]}</em> {nameOf(d)}
            </small>
          </span>
          {ringing(d) ? (
            <>
              <button className="k-btn k-btn--primary" onClick={() => answer(d, true)}>
                לשחק
              </button>
              <button className="fr-x" aria-label={`לדחות את ההזמנה של ${iso(d.rival.name)}`} onClick={() => answer(d, false)}>
                ✕
              </button>
            </>
          ) : (
            <button className={`k-btn ${calledBack(d) || d.status === 'playing' ? 'k-btn--primary' : 'k-btn--secondary'}`} onClick={() => navigate(duelPath(d))}>
              לחדר
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
const nameOf = (d: Duel) => tableOf(d)?.name ?? (d.total === 1 ? gamesLine(d) : `${formatOf(d).name} · ${gamesLine(d)}`);

function NewGame({ social }: { social: Social }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const push = usePush();
  const [picked, setPicked] = useState<string | null>(params.get('friend'));
  const [choice, setChoice] = useState(lastChoice);
  const [sheet, setSheet] = useState<'series' | 'single' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const friends = [...social.friends].sort((a, b) => Number(b.online) - Number(a.online));
  const friend = friends.find((f) => f.id === picked) ?? friends[0]!;
  const series = choice.kind === 'series';
  const single = SINGLES.find((s) => s.id === choice.single)!;
  const table = TABLES.find((t) => t.kind === single.table);
  const games = choice.games.slice(0, choice.rounds);
  const pick = PICKS.find((p) => p.id === choice.pick)!;
  const set = (c: Partial<Choice>) => setChoice({ ...choice, ...c });
  // What it will take, as near as can be said before it starts.
  const byHand = series ? (choice.pick === 'choose' && games.length ? spread(games, choice.rounds) : []) : table ? [] : [single.id];
  const longs = [...new Set(byHand)].filter((g) => lengthOf(g) === 'long');
  const time = byHand.length ? seriesMinutes(byHand, choice.level) : series ? drawMinutes(choice.rounds, choice.level) : minutesOf(single.id, choice.level);
  const levels = series || !table || Boolean(table.levels[0]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(LAST, JSON.stringify({ ...choice, games }));
      if (!series && table) return navigate(duelPath(await inviteToTable(friend.id, table.kind, choice.level)));
      const p = await inviteDuo(friend.id, choice.level, series ? choice.rounds : 1, series ? (choice.pick === 'choose' && games.length ? games : null) : [single.id]);
      navigate(`/party/${p.id}`);
    } catch (e) {
      setError(SAY[(e as { code?: string }).code ?? ''] ?? sayError(e));
      setBusy(false);
    }
  };

  return (
    <section className="tg__new" aria-label="משחק חדש">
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
      <p className="tg__score">
        {friend.wins + friend.losses ? (
          <>
            המאזן מול <bdi>{friend.name}</bdi>: אני <b>{friend.wins}</b>, <bdi>{friend.name}</bdi> <b>{friend.losses}</b>
          </>
        ) : (
          <>
            עוד לא שיחקתם. מי ייקח את הראשון?
          </>
        )}
      </p>

      <div className="tg__kinds is-three" role="radiogroup" aria-label="סדרה או משחק יחיד">
        {([3, 5] as const).map((n) => (
          <button key={n} role="radio" aria-checked={series && choice.rounds === n} className={series && choice.rounds === n ? 'is-on' : ''} onClick={() => set({ kind: 'series', rounds: n })}>
            🏆 הטוב מ־{n}
          </button>
        ))}
        <button role="radio" aria-checked={!series} className={series ? '' : 'is-on'} onClick={() => set({ kind: 'single' })}>
          🃏 יחיד
        </button>
      </div>

      <button className="tg__sum" onClick={() => setSheet(choice.kind)}>
        {series ? (
          <span className="tg__sum-icon" aria-hidden="true">
            🏆
          </span>
        ) : (
          <SingleIcon id={single.id} size={46} />
        )}
        <span>
          <b>{series ? FORMATS.find((f) => f.rounds === choice.rounds)!.name : single.name}</b>
          <small>{series ? (choice.pick === 'choose' && games.length ? [...new Set(games)].map((g) => registry.get(g).meta.name).join(', ') : pick.line) : table ? table.how : 'אותו לוח לשניכם. מי שפותר ראשון מנצח.'}</small>
        </span>
        <em>לשנות</em>
      </button>
      <p className={`tg__time ${longs.length ? 'is-long' : ''}`}>
        {longs.length ? `⏳ ${longs.length === 1 ? `${registry.get(longs[0]!).meta.name} הוא משחק ארוך` : `${longs.map((g) => registry.get(g).meta.name).join(' ו')} הם משחקים ארוכים`}. צפוי לקחת ${minutesText(time)}` : `⏱️ ${minutesText(time)}${series ? ' אם מגיעים לסבב האחרון' : ''}`}
      </p>

      {levels && (
        <div className="fr-levels" role="radiogroup" aria-label="רמה">
          {DIFFICULTIES.map((d) => (
            <button key={d} role="radio" aria-checked={choice.level === d} className={choice.level === d ? 'is-on' : ''} onClick={() => set({ level: d })}>
              {DIFFICULTY_LABEL[d]}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="fr-error" role="alert">
          {error}
        </p>
      )}
      <button className="k-btn k-btn--primary fr-go" disabled={busy} onClick={() => void start()}>
        {busy ? 'שולחים הזמנה…' : `להזמין את ${iso(friend.name)}`}
      </button>
      {push === 'off' && (
        <button className="welcome__skip" onClick={() => navigate('/settings?s=alerts')}>
          🔔 להפעיל התראות, כדי לדעת כשמזמינים אותך
        </button>
      )}

      <Sheet open={sheet === 'single'} onClose={() => setSheet(null)} label="בחירת משחק">
        <div className="fr-pick">
          <h2 className="levels__title">איזה משחק?</h2>
          <ByLength
            ids={SINGLES.map((s) => s.id)}
            tile={(id) => (
              <button key={id} aria-pressed={id === single.id} className={id === single.id ? 'is-on' : ''} onClick={() => (set({ single: id }), setSheet(null))}>
                <SingleIcon id={id} size={36} />
                <span>{SINGLES.find((s) => s.id === id)!.name}</span>
                <small>{minutesText(minutesOf(id, choice.level))}</small>
              </button>
            )}
          />
        </div>
      </Sheet>

      <Sheet open={sheet === 'series'} onClose={() => setSheet(null)} label="הסדרה">
        <div className="fr-pick">
          <h2 className="levels__title">איזו סדרה?</h2>
          <div className="tg__picks" role="radiogroup" aria-label="איך נקבעים המשחקים">
            {PICKS.map((p) => (
              <button key={p.id} role="radio" aria-checked={p.id === choice.pick} className={p.id === choice.pick ? 'is-on' : ''} onClick={() => set({ pick: p.id })}>
                <b>{p.name}</b>
                <small>{p.line}</small>
              </button>
            ))}
          </div>
          {choice.pick === 'choose' && (
            <ByLength
              ids={registry.list().map((g) => g.meta.id)}
              tile={(id) => {
                const place = games.indexOf(id);
                return (
                  // Full: the newest choice takes the last place.
                  <button key={id} aria-pressed={place >= 0} className={place >= 0 ? 'is-on' : ''} onClick={() => set({ games: place >= 0 ? games.filter((x) => x !== id) : [...games.slice(0, choice.rounds - 1), id] })}>
                    <GameIcon id={id} size={36} />
                    <span>{registry.get(id).meta.name}</span>
                    <small>{minutesText(minutesOf(id, choice.level))}</small>
                    {place >= 0 && <i aria-hidden="true">{place + 1}</i>}
                  </button>
                );
              }}
            />
          )}
          <div className="fr-start">
            <button className="k-btn k-btn--primary fr-go" onClick={() => setSheet(null)}>
              זהו
            </button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}

/** The games in three groups by how long they take, the long ones last. */
export function ByLength({ ids, tile }: { ids: readonly string[]; tile(id: string): React.ReactNode }) {
  return (
    <>
      {LENGTHS.map((l) => (
        <section key={l.id} className="tg__len" aria-label={l.title}>
          <h3>
            {l.title} <small>{l.line}</small>
          </h3>
          <div className="fr-games">{ids.filter((id) => lengthOf(id) === l.id).map(tile)}</div>
        </section>
      ))}
    </>
  );
}
function SingleIcon({ id, size }: { id: string; size: number }) {
  const s = SINGLES.find((x) => x.id === id)!;
  return <GameIcon id={s.table ?? s.id} size={size} />;
}

function History({ social }: { social: Social }) {
  const navigate = useNavigate();
  const now = Date.parse(social.now);
  const past = social.duels.filter((d) => stateOf(d, social.me.id, now).past).slice(0, 12);
  return (
    <div className="fr-pick">
      <h2 className="levels__title">היסטוריה</h2>
      {past.map((d) => {
        const { state } = stateOf(d, social.me.id, now);
        if (state !== 'done')
          return (
            <div key={d.id} className="fr-row is-waiting">
              <span className="fr-tag">{STATE_LINE[state]}</span>
              <span className="fr-row__main">
                <b>{iso(d.rival.name)}</b>
                <small>{nameOf(d)}</small>
              </span>
            </div>
          );
        const o = outcomeOf(d, social.me.id), [my, their] = resultPair(d, social.me.id);
        return (
          <button key={d.id} className="fr-row" onClick={() => navigate(duelPath(d))}>
            <span className={`fr-tag ${o.mine === 'won' ? 'is-won' : ''}`}>{o.mine === 'won' ? 'ניצחון' : o.mine === 'lost' ? 'הפסד' : 'תיקו'}</span>
            <span className="fr-row__main">
              <b>{tableOf(d) ? iso(d.rival.name) : `אני ${my}, ${iso(d.rival.name)} ${their}`}</b>
              <small>
                {nameOf(d)} · <Coins n={o.stars * COINS_PER_STAR} sign="+" />
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
