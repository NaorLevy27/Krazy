import { weekOf } from '@krazy/economy';
import { DIFFICULTIES, type Difficulty } from '@krazy/game-sdk';
import { IconStar } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { countOf, DIFFICULTY_LABEL } from '../app/labels';
import { GameIcon } from '../components/GameIcon';
import { AccountBox } from '../components/AccountBox';
import { AccountPerks } from '../components/AccountForm';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { callPush, online, refreshSocial, rpc, sayError, syncNow, useOnline, type Friend, type Person } from '../online/account';
import { canPlay, challenge, duelPath, FORMATS, formatOf, gamesLine, outcomeOf, resultPair, spread, type FormatId } from '../online/duel';
import { PushCard } from '../online/PushCard';
import { Face } from '../online/faces';
import { invitedBy, shareInvite } from '../online/invite';

/** Friends: an account, the friends' table, and head-to-head races. */
export function Friends() {
  const { session } = useOnline();
  return (
    <div className="page page--tabs">
      <header className="page__head">
        <h1 className="page__title">חברים</h1>
        <p className="page__sub">{session ? `החשבון: ${session.name}` : 'משחקים אחד נגד השני, על אותו לוח'}</p>
      </header>
      {session ? <Circle /> : (
        <section className="section">
          <AccountPerks />
          <AccountBox />
        </section>
      )}
      <TabBar />
    </div>
  );
}

/* ---------- signed in ---------- */

type Board = 'week' | 'all' | 'duels';

function Circle() {
  const navigate = useNavigate();
  const { social, session, sync } = useOnline();
  const [board, setBoard] = useState<Board>('week');
  const [rival, setRival] = useState<Friend | null>(null);
  const [adding, setAdding] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => void refreshSocial().catch((e: unknown) => setNote(sayError(e))), []);

  const act = async (f: () => Promise<unknown>) => {
    try {
      await f();
      await refreshSocial();
    } catch (e) {
      setNote(sayError(e));
    }
  };
  // Opened from a friend's link: one tap adds them.
  const [params, setParams] = useSearchParams();
  const from = params.has('add') ? invitedBy() : null;
  const add = (who: string) => {
    if (!who) return;
    void act(async () => {
      const r = await rpc<string>('kz_friend_ask', { p_username: who });
      setNote({ asked: `הבקשה נשלחה ל${who}`, friends: `עכשיו אתם חברים: ${who}`, unknown: 'אין שחקן בשם הזה. כדאי לבדוק את האיות.', self: 'זה השם שלך 🙂', too_many: 'יש כבר הרבה בקשות פתוחות.' }[r] ?? null);
      if (r === 'asked' || r === 'friends') setAdding('');
      if (r === 'asked')
        void refreshSocial()
          .then(() => online().social?.asking.find((a) => a.mine && a.name.toLowerCase() === who.toLowerCase()))
          .then((a) => a && callPush('friend', a.id))
          .catch(() => undefined);
      setParams({}, { replace: true });
    });
  };

  if (!social)
    return (
      <section className="section">
        <p className="fr-empty">{note ?? 'טוענים…'}</p>
      </section>
    );

  const incoming = social.asking.filter((a) => !a.mine), sent = social.asking.filter((a) => a.mine);
  const running = social.duels.find((d) => canPlay(d) && (d.status === 'playing' || (d.status === 'invited' && (d.mine || !!d.acceptedAt))));
  const invite = () => void shareInvite(social.me.name).then((r) => setNote(r === 'copied' ? 'הקישור הועתק. שולחים אותו בוואטסאפ, ומשחקים.' : r === 'failed' ? `לא הצלחנו לשתף. אפשר להגיד לחברים לחפש את השם ${social.me.name}.` : null));
  const past = social.duels.filter((d) => d.status === 'done' && canPlay(d) && Object.values(d.players).some((p) => p.rounds)).slice(0, 5);

  return (
    <>
      {from && !social.friends.some((f) => f.name === from) && from !== social.me.name && (
        <section className="section">
          <div className="fr-card fr-hello">
            <h2>הזמנה לשחק מ{from}</h2>
            <button className="k-btn k-btn--primary" onClick={() => add(from)}>
              להוסיף לחברים
            </button>
          </div>
        </section>
      )}

      <section className="section fr-stage" aria-label="לשחק עם חברים">
        {social.friends.length > 0 ? (
          <>
            <div className="fr-crew">
              {[...social.friends].sort((a, b) => Number(b.online) - Number(a.online)).map((f) => (
                <button key={f.id} onClick={() => setRival(f)} aria-label={`לשחק מול ${f.name}`}>
                  <span className="fr-table__face">
                    <Face avatar={f.avatar} />
                    {f.online && <i />}
                  </span>
                  <b>{f.name}</b>
                </button>
              ))}
              <button onClick={invite} aria-label="להזמין עוד חבר">
                <span className="fr-table__face fr-plus">+</span>
                <b>להזמין</b>
              </button>
            </div>
            <button className="k-btn k-btn--primary fr-go" onClick={() => setRival(social.friends.find((f) => f.online) ?? social.friends[0]!)}>
              ⚔️ לשחק עכשיו
            </button>
          </>
        ) : (
          <>
            <h2>עם מי משחקים?</h2>
            <p>שולחים קישור, והצד השני מצטרף בלחיצה.</p>
            <button className="k-btn k-btn--primary fr-go" onClick={invite}>
              💌 להזמין חבר או חברה
            </button>
          </>
        )}
      </section>

      {running && (
        <section className="section">
          <button className="k-btn k-btn--primary fr-go" onClick={() => navigate(duelPath(running))}>
            לחזור לחדר מול {running.rival.name}
          </button>
        </section>
      )}

      {social.friends.length > 0 && (
        <section className="section fr-push">
          <PushCard />
        </section>
      )}

      {incoming.length > 0 && (
        <section className="section" aria-label="בקשות חברות">
          {incoming.map((a) => (
            <div key={a.id} className="fr-row">
              <span className="fr-row__main">
                <b>{a.name}</b>
                <small>בקשת חברות</small>
              </span>
              <button className="k-btn k-btn--primary" onClick={() => void act(() => rpc('kz_friend_set', { p_other: a.id, p_accept: true }))}>
                לאשר
              </button>
              <button className="fr-x" aria-label={`לדחות את ${a.name}`} onClick={() => void act(() => rpc('kz_friend_set', { p_other: a.id, p_accept: false }))}>
                ✕
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="section">
        <div className="fr-tabs" role="tablist" aria-label="הטבלה">
          {(
            [
              ['week', 'השבוע'],
              ['all', 'כל הזמנים'],
              ['duels', 'ניצחונות'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={board === id} className={board === id ? 'is-on' : ''} onClick={() => setBoard(id)}>
              {label}
            </button>
          ))}
        </div>
        <Table board={board} me={social.me} friends={social.friends} onPick={setRival} />
        {!social.friends.length && <p className="fr-empty">הטבלה תתמלא כשיצטרפו חברים.</p>}
      </section>

      <section className="section">
        <form className="fr-add" onSubmit={(e) => (e.preventDefault(), add(adding.trim()))}>
          <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="שם משתמש של חבר או חברה" aria-label="שם משתמש להוספה" maxLength={20} />
          <button className="k-btn k-btn--primary" disabled={adding.trim().length < 2}>
            להוסיף
          </button>
        </form>
        {note && (
          <p className="fr-note" role="status">
            {note}
          </p>
        )}
        {sent.map((a) => (
          <p key={a.id} className="fr-sent">
            מחכים לאישור של {a.name}
            <button onClick={() => void act(() => rpc('kz_friend_set', { p_other: a.id, p_accept: false }))}>לבטל</button>
          </p>
        ))}
      </section>

      {past.length > 0 && (
        <section className="section">
          <h2 className="section__title">משחקים אחרונים</h2>
          {past.map((d) => {
            const o = outcomeOf(d, social.me.id), [my, their] = resultPair(d, social.me.id);
            return (
              <div key={d.id} className="fr-row">
                <span className={`fr-tag ${o.mine === 'won' ? 'is-won' : ''}`}>{o.mine === 'won' ? 'ניצחון' : o.mine === 'lost' ? 'הפסד' : 'תיקו'}</span>
                <button className="fr-row__main fr-row__open" onClick={() => navigate(duelPath(d))}>
                  <b>
                    אני {my}, {d.rival.name} {their}
                  </b>
                  <small>
                    {formatOf(d).name} · {gamesLine(d)} · <bdi dir="ltr">+{o.stars} ★</bdi>
                  </small>
                </button>
                <button className="fr-fight" aria-label={`עוד תחרות מול ${d.rival.name}`} onClick={() => setRival(social.friends.find((f) => f.id === d.rival.id) ?? null)}>
                  ↻
                </button>
              </div>
            );
          })}
        </section>
      )}

      <section className="section fr-account">
        <p>
          {sync === 'busy' ? 'שומרים בענן…' : sync === 'offline' ? 'אין חיבור. הכול שמור במכשיר ויעלה כשיחזור.' : sync === 'error' ? 'השמירה בענן לא הצליחה. ננסה שוב בקרוב.' : 'ההתקדמות שמורה בענן ✓'}
          {sync !== 'busy' && sync !== 'idle' && <button onClick={() => void syncNow()}>לנסות עכשיו</button>}
        </p>
        <button onClick={() => setMenu(true)}>החשבון שלי</button>
      </section>

      <ChallengeSheet friend={rival} onClose={() => setRival(null)} />
      <AccountSheet open={menu} onClose={() => setMenu(false)} />
    </>
  );
}

function Table({ board, me, friends, onPick }: { board: Board; me: Person; friends: readonly Friend[]; onPick(f: Friend): void }) {
  const week = weekOf(Date.now()).key;
  const rows = useMemo(() => {
    const value = (p: Person) => (board === 'week' ? (p.weekKey === week ? p.weekStars : 0) : p.stars);
    if (board === 'duels') return [...friends].sort((a, b) => b.wins + b.losses - (a.wins + a.losses)).map((f) => ({ p: f as Person, f, n: 0 }));
    return [{ p: me, f: null as Friend | null, n: value(me) }, ...friends.map((f) => ({ p: f as Person, f: f as Friend | null, n: value(f) }))].sort((a, b) => b.n - a.n);
  }, [board, me, friends, week]);
  return (
    <ol className="fr-table">
      {rows.map(({ p, f, n }) => {
        // Equal stars share a place.
        const place = rows.findIndex((r) => r.n === n) + 1;
        return (
          <li key={p.id} className={f ? '' : 'is-me'}>
            {board !== 'duels' && <span className="fr-table__place">{['🥇', '🥈', '🥉'][place - 1] ?? place}</span>}
            <span className="fr-table__face" aria-hidden="true">
              <Face avatar={p.avatar} />
              {f && p.online && <i />}
            </span>
            <span className="fr-table__name">
              <b>{f ? p.name : 'אני'}</b>
              <small>{board === 'duels' && f ? `${countOf(f.wins, 'ניצחון אחד', 'ניצחונות')} · ${countOf(f.losses, 'הפסד אחד', 'הפסדים')}` : p.streak > 1 ? `${p.streak} ימים ברצף 🔥` : countOf(p.solved, 'פאזל אחד', 'פאזלים')}</small>
            </span>
            {board !== 'duels' && (
              <span className="fr-table__stars">
                {n} <IconStar size={14} />
              </span>
            )}
            {f && (
              <button className="fr-fight" onClick={() => onPick(f)} aria-label={`דו־קרב נגד ${p.name}`}>
                ⚔️
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const LAST = 'krazy.match';
interface Choice {
  readonly format: FormatId;
  readonly games: readonly string[];
  readonly level: Difficulty;
}
/** What was played last, offered again. */
function lastChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem(LAST) ?? '') as Choice;
    if (FORMATS.some((f) => f.id === c.format) && DIFFICULTIES.includes(c.level) && Array.isArray(c.games)) return { ...c, games: c.games.filter((g) => registry.has(g)) };
  } catch {
    // The usual one below.
  }
  return { format: 'three', games: [], level: 2 };
}

/** A match against one friend, now. The kind is the one question; the rest is settled, and opens for a change. */
function ChallengeSheet({ friend, onClose }: { friend: Friend | null; onClose(): void }) {
  const navigate = useNavigate();
  const [choice, setChoice] = useState(lastChoice);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  if ((friend?.id ?? null) !== who) {
    // Another friend (or a fresh opening): start over.
    setWho(friend?.id ?? null);
    setChoice(lastChoice());
    setChanging(false);
    setError(null);
    setBusy(false);
  }
  const format = FORMATS.find((f) => f.id === choice.format)!;
  const games = choice.games.slice(0, format.rounds);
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
      navigate(duelPath(await challenge(friend.id, games, choice.level, format.rounds)));
    } catch (e) {
      setError(sayError(e));
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!friend || !window.confirm(`להסיר את ${friend.name} מהחברים?`)) return;
    await rpc('kz_friend_set', { p_other: friend.id, p_accept: false }).catch(() => undefined);
    await refreshSocial().catch(() => undefined);
    onClose();
  };
  return (
    <Sheet open={friend !== null} onClose={onClose} label="תחרות מול חבר">
      {friend && (
        <div className="fr-pick">
          <div className="fr-vs">
            <Face avatar={friend.avatar} />
            <div>
              <h2 className="levels__title">מול {friend.name}</h2>
              <p className="levels__sub">
                {friend.online ? '🟢 באפליקציה עכשיו' : 'נשלח התראה לטלפון'} · אני {friend.wins}, {friend.name} {friend.losses}
              </p>
            </div>
          </div>

          <div className="fr-formats" role="radiogroup" aria-label="סוג התחרות">
            {FORMATS.map((f) => (
              <button key={f.id} role="radio" aria-checked={f.id === format.id} className={f.id === format.id ? 'is-on' : ''} onClick={() => setChoice({ ...choice, format: f.id as FormatId })}>
                <span aria-hidden="true">{f.icon}</span>
                <b>{f.name}</b>
                <small>{f.line}</small>
              </button>
            ))}
          </div>

          <button className="fr-more" aria-expanded={changing} onClick={() => setChanging(!changing)}>
            <span>
              {games.length ? [...new Set(spread(games, format.rounds))].map((g) => registry.get(g).meta.name).join(', ') : '🎲 משחקונים בהגרלה'} · {DIFFICULTY_LABEL[choice.level]}
            </span>
            <b>{changing ? 'סגירה' : 'לשנות'}</b>
          </button>

          {changing && (
            <>
              <h3 className="shop-kind__name">רמה</h3>
              <div className="fr-levels" role="radiogroup" aria-label="רמה">
                {DIFFICULTIES.map((d) => (
                  <button key={d} role="radio" aria-checked={choice.level === d} className={choice.level === d ? 'is-on' : ''} onClick={() => setChoice({ ...choice, level: d })}>
                    {DIFFICULTY_LABEL[d]}
                  </button>
                ))}
              </div>
              <h3 className="shop-kind__name">משחקונים</h3>
              <button className={`k-btn k-btn--${games.length ? 'secondary' : 'primary'}`} onClick={() => setChoice({ ...choice, games: [] })}>
                🎲 הגרלה
              </button>
              <div className="fr-games">
                {registry.list().map((g) => {
                  const place = games.indexOf(g.meta.id);
                  return (
                    <button key={g.meta.id} aria-pressed={place >= 0} className={place >= 0 ? 'is-on' : ''} onClick={() => toggle(g.meta.id)}>
                      <GameIcon id={g.meta.id} size={40} />
                      <span>{g.meta.name}</span>
                      {place >= 0 && <i aria-hidden="true">{place + 1}</i>}
                    </button>
                  );
                })}
              </div>
              <button className="fr-remove" onClick={() => void remove()}>
                להסיר את {friend.name} מהחברים
              </button>
            </>
          )}

          <div className="fr-start">
            {error && (
              <p className="fr-error" role="alert">
                {error}
              </p>
            )}
            <button className="k-btn k-btn--primary fr-go" disabled={busy} onClick={() => void start()}>
              {busy ? 'מכינים לוחות…' : 'להזמין עכשיו'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function AccountSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Sheet open={open} onClose={onClose} label="החשבון שלי">
      <div className="fr-pick">
        <h2 className="levels__title">החשבון שלי</h2>
        <AccountBox />
      </div>
    </Sheet>
  );
}
