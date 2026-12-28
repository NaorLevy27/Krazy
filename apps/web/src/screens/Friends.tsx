import { cleanAvatar, weekOf } from '@krazy/economy';
import { DIFFICULTIES, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { IconStar } from '@krazy/ui';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { countOf, DIFFICULTY_LABEL } from '../app/labels';
import { GameIcon } from '../components/GameIcon';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { deleteAccount, enter, leave, refreshSocial, rpc, sayError, syncNow, takeOver, useOnline, type Friend, type Person } from '../online/account';
import { answerDuel, challenge, duelPath } from '../online/duel';
import { AvatarArt } from '../world/AvatarArt';

/** Friends: an account, the friends' table, and head-to-head races. */
export function Friends() {
  const { session } = useOnline();
  return (
    <div className="page page--tabs">
      <header className="page__head">
        <h1 className="page__title">חברים</h1>
        <p className="page__sub">{session ? `החשבון: ${session.name}` : 'משחקים אחד נגד השני, על אותו לוח'}</p>
      </header>
      {session ? <Circle /> : <Entrance />}
      <TabBar />
    </div>
  );
}

/* ---------- signing in ---------- */

function Entrance() {
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if ((await enter(mode, name, password)) === 'conflict') setConflict(true);
    } catch (err) {
      setError(sayError(err));
    }
    setBusy(false);
  };

  if (conflict)
    return (
      <section className="section fr-card" role="alertdialog" aria-label="התקדמות של מישהו אחר">
        <h2>במכשיר הזה שמור משחק של חשבון אחר</h2>
        <p>כדי שהמשחקים לא יתערבבו, ההתקדמות שעל המכשיר תוחלף בזו של {name.trim()}. מה שהחשבון הקודם שמר בענן נשאר שם.</p>
        <button className="k-btn k-btn--primary" disabled={busy} onClick={() => (setBusy(true), void takeOver().then(() => window.location.reload()))}>
          להחליף ולהמשיך
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => setConflict(false)}>
          לא, להשאיר
        </button>
      </section>
    );

  return (
    <section className="section">
      <ul className="fr-why">
        <li>⚔️ דו־קרב בכל אחד מהמשחקים: מי פותר ראשון</li>
        <li>🏅 טבלת כוכבים בינך לבין החברים</li>
        <li>☁️ ההתקדמות נשמרת, גם אם מחליפים טלפון</li>
      </ul>
      <form className="fr-card" onSubmit={(e) => void submit(e)}>
        <div className="fr-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'is-on' : ''} onClick={() => setMode('up')}>
            חשבון חדש
          </button>
          <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'is-on' : ''} onClick={() => setMode('in')}>
            יש לי חשבון
          </button>
        </div>
        <label>
          שם משתמש
          <input value={name} onChange={(e) => setName(e.target.value)} name="username" autoComplete="username" maxLength={20} required />
        </label>
        <label>
          סיסמה
          <input value={password} onChange={(e) => setPassword(e.target.value)} name="password" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={8} required dir="ltr" />
        </label>
        {mode === 'up' && <small>8 תווים לפחות. אין שחזור סיסמה במייל, אז כדאי לשמור אותה בטלפון.</small>}
        {error && (
          <p className="fr-error" role="alert">
            {error}
          </p>
        )}
        <button className="k-btn k-btn--primary" disabled={busy || name.trim().length < 2 || password.length < 8}>
          {busy ? 'רגע…' : mode === 'up' ? 'לפתוח חשבון' : 'להתחבר'}
        </button>
        <small>מה שכבר צברת במכשיר הזה יעבור לחשבון.</small>
      </form>
    </section>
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
  const add = (e: FormEvent) => {
    e.preventDefault();
    const who = adding.trim();
    if (!who) return;
    void act(async () => {
      const r = await rpc<string>('kz_friend_ask', { p_username: who });
      setNote({ asked: `הבקשה נשלחה ל${who}`, friends: `עכשיו אתם חברים: ${who}`, unknown: 'אין שחקן בשם הזה. כדאי לבדוק את האיות.', self: 'זה השם שלך 🙂', too_many: 'יש כבר הרבה בקשות פתוחות.' }[r] ?? null);
      if (r === 'asked' || r === 'friends') setAdding('');
    });
  };

  if (!social)
    return (
      <section className="section">
        <p className="fr-empty">{note ?? 'טוענים…'}</p>
      </section>
    );

  const incoming = social.asking.filter((a) => !a.mine), sent = social.asking.filter((a) => a.mine);
  const open = social.duels.filter((d) => d.status === 'invited' || d.status === 'playing').filter((d) => registry.has(d.gameId));
  const past = social.duels.filter((d) => d.status === 'done' && registry.has(d.gameId)).slice(0, 5);

  return (
    <>
      {(open.length > 0 || incoming.length > 0) && (
        <section className="section" aria-label="מחכה לך">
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
          {open.map((d) => (
            <div key={d.id} className="fr-row is-duel">
              <GameIcon id={d.gameId} size={36} />
              <span className="fr-row__main">
                <b>{d.rival.name}</b>
                <small>
                  {registry.get(d.gameId).meta.name} · {DIFFICULTY_LABEL[d.difficulty]} · {d.status === 'playing' ? 'המירוץ התחיל' : d.mine ? 'מחכים לתשובה' : 'הזמנה לדו־קרב'}
                </small>
              </span>
              <button
                className="k-btn k-btn--primary"
                onClick={() => void act(async () => (d.status === 'invited' && !d.mine && (await answerDuel(d.id, true)), navigate(duelPath(d))))}
              >
                {d.status === 'playing' ? 'להמשיך' : d.mine ? 'לחדר' : 'יאללה'}
              </button>
              {d.status === 'invited' && (
                <button className="fr-x" aria-label="לבטל" onClick={() => void act(() => answerDuel(d.id, false))}>
                  ✕
                </button>
              )}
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
              ['duels', 'דו־קרב'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={board === id} className={board === id ? 'is-on' : ''} onClick={() => setBoard(id)}>
              {label}
            </button>
          ))}
        </div>
        <Table board={board} me={social.me} friends={social.friends} onPick={setRival} />
        {!social.friends.length && <p className="fr-empty">עוד אין חברים ברשימה. מוסיפים לפי שם המשתמש שלהם:</p>}
      </section>

      <section className="section">
        <form className="fr-add" onSubmit={add}>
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
          <h2 className="section__title">דו־קרבות אחרונים</h2>
          {past.map((d) => (
            <div key={d.id} className="fr-row">
              <GameIcon id={d.gameId} size={32} />
              <span className="fr-row__main">
                <b>{registry.get(d.gameId).meta.name}</b>
                <small>נגד {d.rival.name}</small>
              </span>
              <span className={`fr-tag ${d.winner === session?.id ? 'is-won' : ''}`}>{d.winner === session?.id ? 'ניצחון' : d.winner ? 'הפסד' : 'תיקו'}</span>
            </div>
          ))}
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
      <AccountSheet open={menu} onClose={() => setMenu(false)} name={social.me.name} />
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
              <svg viewBox="-20 -80 40 40">
                <AvatarArt a={cleanAvatar(p.avatar as never, ALL_WEAR)} />
              </svg>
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

/** Friends' outfits are theirs: shown whatever is owned here. */
const ALL_WEAR = { has: () => true } as unknown as ReadonlySet<string>;

function ChallengeSheet({ friend, onClose }: { friend: Friend | null; onClose(): void }) {
  const navigate = useNavigate();
  const [game, setGame] = useState<AnyGameModule | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setGame(null);
    setError(null);
    setBusy(false);
  }, [friend]);
  const start = async (d: Difficulty) => {
    if (!friend || !game || busy) return;
    setBusy(true);
    setError(null);
    try {
      navigate(duelPath(await challenge(friend.id, game.meta.id, d)));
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
    <Sheet open={friend !== null} onClose={onClose} label="הזמנה לדו־קרב">
      {friend && (
        <div className="fr-pick">
          <h2 className="levels__title">{game ? game.meta.name : `דו־קרב נגד ${friend.name}`}</h2>
          <p className="levels__sub">{game ? 'באיזו רמה?' : 'על מה מתחרים?'}</p>
          {error && (
            <p className="fr-error" role="alert">
              {error}
            </p>
          )}
          {game ? (
            <div className="levels__list">
              {DIFFICULTIES.map((d) => (
                <button key={d} className="level" disabled={busy} onClick={() => void start(d)}>
                  <span className="level__dots" aria-hidden="true">
                    {DIFFICULTIES.map((i) => (
                      <i key={i} className={i <= d ? 'on' : ''} />
                    ))}
                  </span>
                  <span className="level__name">{DIFFICULTY_LABEL[d]}</span>
                </button>
              ))}
              <button className="k-btn k-btn--secondary" onClick={() => setGame(null)}>
                משחק אחר
              </button>
            </div>
          ) : (
            <>
              <div className="fr-games">
                {registry.list().map((g) => (
                  <button key={g.meta.id} onClick={() => setGame(g)}>
                    <GameIcon id={g.meta.id} size={40} />
                    <span>{g.meta.name}</span>
                  </button>
                ))}
              </div>
              <button className="fr-remove" onClick={() => void remove()}>
                להסיר מהחברים
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

function AccountSheet({ open, onClose, name }: { open: boolean; onClose(): void; name: string }) {
  const [error, setError] = useState<string | null>(null);
  const erase = async () => {
    if (!window.confirm('למחוק את החשבון ואת כל מה שנשמר בענן? אי אפשר לשחזר. מה שעל המכשיר הזה נשאר.')) return;
    await deleteAccount().catch((e: unknown) => setError(sayError(e)));
  };
  return (
    <Sheet open={open} onClose={onClose} label="החשבון שלי">
      <div className="fr-pick">
        <h2 className="levels__title">{name}</h2>
        <p className="levels__sub">זה השם שחברים מחפשים כדי להוסיף אותך.</p>
        {error && <p className="fr-error">{error}</p>}
        <button className="k-btn k-btn--secondary" onClick={() => void leave()}>
          להתנתק
        </button>
        <button className="fr-remove" onClick={() => void erase()}>
          למחוק את החשבון
        </button>
      </div>
    </Sheet>
  );
}
