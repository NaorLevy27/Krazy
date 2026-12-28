import { weekOf } from '@krazy/economy';
import { DIFFICULTIES, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { IconStar } from '@krazy/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { countOf, DIFFICULTY_LABEL } from '../app/labels';
import { GameIcon } from '../components/GameIcon';
import { AccountForm, AccountPerks } from '../components/AccountForm';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { deleteAccount, isMyTurn, leave, refreshSocial, rpc, sayError, syncNow, useOnline, type Duel, type Friend, type Person } from '../online/account';
import { answerDuel, challenge, duelPath, surprise } from '../online/duel';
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
          <AccountForm />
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
  const open = social.duels.filter((d) => d.status === 'invited' || d.status === 'playing').filter((d) => registry.has(d.gameId));
  const mineNow = open.filter((d) => isMyTurn(d, social.me.id) || (d.status === 'invited' && !d.mine) || (d.status === 'playing' && d.mode !== 'turns'));
  const theirs = open.filter((d) => !mineNow.includes(d));
  const invite = () => void shareInvite(social.me.name).then((r) => setNote(r === 'copied' ? 'הקישור הועתק. שולחים אותו בוואטסאפ, ומשחקים.' : r === 'failed' ? `לא הצלחנו לשתף. אפשר להגיד לחברים לחפש את השם ${social.me.name}.` : null));
  const past = social.duels.filter((d) => d.status === 'done' && registry.has(d.gameId)).slice(0, 5);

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

      {(mineNow.length > 0 || incoming.length > 0) && (
        <section className="section" aria-label="תורך">
          <h2 className="section__title">תורך</h2>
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
          {mineNow.map((d) => (
            <MatchRow key={d.id} d={d} note={d.mode === 'turns' ? (d.players[d.rival.id]?.finishedAt ? 'כבר אחרי הסיבוב, נשאר רק התור שלך' : 'עוד אף אחד לא שיחק') : d.status === 'playing' ? 'המירוץ התחיל' : 'הזמנה למירוץ, עכשיו'}>
              <button className="k-btn k-btn--primary" onClick={() => void act(async () => (d.status === 'invited' && (await answerDuel(d.id, true)), navigate(duelPath(d))))}>
                לשחק
              </button>
              {(d.status === 'invited' || (d.mode === 'turns' && !d.players[d.rival.id]?.finishedAt)) && (
                <button className="fr-x" aria-label="לוותר על המשחק" onClick={() => void act(() => answerDuel(d.id, false))}>
                  ✕
                </button>
              )}
            </MatchRow>
          ))}
        </section>
      )}

      {theirs.length > 0 && (
        <section className="section" aria-label="מחכים להם">
          <h2 className="section__title">מחכים להם</h2>
          {theirs.map((d) => (
            <MatchRow key={d.id} d={d} note={d.status === 'invited' ? 'ההזמנה נשלחה' : 'התור השני עוד לא שוחק'}>
              {d.status === 'invited' && (
                <>
                  <button className="k-btn k-btn--secondary" onClick={() => navigate(duelPath(d))}>
                    לחדר
                  </button>
                  <button className="fr-x" aria-label="לבטל" onClick={() => void act(() => answerDuel(d.id, false))}>
                    ✕
                  </button>
                </>
              )}
            </MatchRow>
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
          {past.map((d) => (
            <div key={d.id} className="fr-row">
              <GameIcon id={d.gameId} size={32} />
              <span className="fr-row__main">
                <b>{registry.get(d.gameId).meta.name}</b>
                <small>נגד {d.rival.name}</small>
              </span>
              <button className="fr-fight" aria-label={`עוד סיבוב מול ${d.rival.name}`} onClick={() => setRival(social.friends.find((f) => f.id === d.rival.id) ?? null)}>
                ↻
              </button>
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

function MatchRow({ d, note, children }: { d: Duel; note: string; children?: ReactNode }) {
  return (
    <div className="fr-row is-duel">
      <GameIcon id={d.gameId} size={36} />
      <span className="fr-row__main">
        <b>{d.rival.name}</b>
        <small>
          {registry.get(d.gameId).meta.name} · {DIFFICULTY_LABEL[d.difficulty]}
        </small>
        <small>{note}</small>
      </span>
      {children}
    </div>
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

/** One friend, one tap: a surprise game, or a pick of game and level. In turns, or a race right now. */
function ChallengeSheet({ friend, onClose }: { friend: Friend | null; onClose(): void }) {
  const navigate = useNavigate();
  const me = useAvatar();
  const [mode, setMode] = useState<'live' | 'turns'>('turns');
  const [game, setGame] = useState<AnyGameModule | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  if ((friend?.id ?? null) !== who) {
    // Another friend (or a fresh opening): start over. Someone who is here now can race now.
    setWho(friend?.id ?? null);
    setMode(friend?.online ? 'live' : 'turns');
    setGame(null);
    setError(null);
    setBusy(false);
  }
  const start = async (id: string, d: Difficulty) => {
    if (!friend || busy) return;
    setBusy(true);
    setError(null);
    try {
      navigate(duelPath(await challenge(friend.id, id, d, mode)));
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
    <Sheet open={friend !== null} onClose={onClose} label="משחק מול חבר">
      {friend && (
        <div className="fr-pick">
          <h2 className="levels__title">{game ? game.meta.name : `מול ${friend.name}`}</h2>
          {!game && (
            <div className="fr-score">
              <Face avatar={me} />
              <b dir="ltr">{`${friend.losses} : ${friend.wins}`}</b>
              <Face avatar={friend.avatar} />
            </div>
          )}
          {error && (
            <p className="fr-error" role="alert">
              {error}
            </p>
          )}
          {game ? (
            <div className="levels__list">
              <p className="levels__sub">באיזו רמה?</p>
              {DIFFICULTIES.map((d) => (
                <button key={d} className="level" disabled={busy} onClick={() => void start(game.meta.id, d)}>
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
              <div className="fr-tabs" role="radiogroup" aria-label="איך משחקים">
                <button role="radio" aria-checked={mode === 'turns'} className={mode === 'turns' ? 'is-on' : ''} onClick={() => setMode('turns')}>
                  🕹️ בתורות
                </button>
                <button role="radio" aria-checked={mode === 'live'} className={mode === 'live' ? 'is-on' : ''} onClick={() => setMode('live')}>
                  ⚡ עכשיו ביחד
                </button>
              </div>
              <p className="levels__sub">
                {mode === 'turns' ? 'משחקים עכשיו, והתור השני מתי שנוח, עד 3 ימים.' : friend.online ? `${friend.name} באפליקציה עכשיו. מתחילים באותו רגע.` : `${friend.name} לא באפליקציה כרגע, ההזמנה תחכה שעה.`}
              </p>
              <button className="k-btn k-btn--primary fr-go" disabled={busy} onClick={() => void start(surprise(), 2)}>
                {busy ? 'מכינים לוח…' : '🎲 הפתיעו אותנו'}
              </button>
              <p className="levels__sub">או לבחור משחק:</p>
              <div className="fr-games">
                {registry.list().map((g) => (
                  <button key={g.meta.id} disabled={busy} onClick={() => setGame(g)}>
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
