import { weekOf } from '@krazy/economy';
import { IconStar } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AccountForm, AccountPerks } from '../components/AccountForm';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { callPush, online, refreshSocial, rpc, sayError, useOnline, type Friend, type Person, type Social } from '../online/account';
import { Face } from '../online/faces';
import { invitedBy, shareInvite } from '../online/invite';

/** Friends: who they are, how everyone is doing, and a tap to a battle. Adding one has its own small sheet. */
export function Friends() {
  const { session, social } = useOnline();
  const [params, setParams] = useSearchParams();
  // Opened from a friend's link: the sheet is up, with their name in it.
  const from = params.has('add') ? invitedBy() : null;
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void (session && refreshSocial().catch((e: unknown) => setError(sayError(e)))), [session]);
  const close = () => {
    setAdding(false);
    if (from) setParams({}, { replace: true });
  };
  const offer = from && social && from !== social.me.name && !social.friends.some((f) => f.name === from) ? from : null;
  return (
    <div className="page page--tabs friends">
      <header className="friends__top">
        <h1 className="page__title">חברים</h1>
        {session && (
          <button className="k-btn k-btn--secondary" onClick={() => setAdding(true)}>
            + להוסיף
          </button>
        )}
      </header>
      {!session ? (
        <section className="section">
          <AccountPerks />
          <AccountForm onDone={(mode) => mode === 'in' && window.location.reload()} />
        </section>
      ) : !social ? (
        <p className="fr-empty">{error ?? 'טוענים…'}</p>
      ) : (
        <Circle social={social} onAdd={() => setAdding(true)} />
      )}
      {social && <AddSheet open={adding || offer !== null} me={social.me.name} from={offer} waiting={social.asking.filter((a) => a.mine)} onClose={close} />}
      <TabBar />
    </div>
  );
}

function Circle({ social, onAdd }: { social: Social; onAdd(): void }) {
  const navigate = useNavigate();
  const [week, setWeek] = useState(false);
  const [open, setOpen] = useState<Friend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = weekOf(Date.now()).key;
  const value = (p: Person) => (week ? (p.weekKey === now ? p.weekStars : 0) : p.stars);
  const rows = [{ p: social.me, f: null as Friend | null }, ...social.friends.map((f) => ({ p: f as Person, f: f as Friend | null }))].sort((a, b) => value(b.p) - value(a.p));
  const answer = (id: string, yes: boolean) =>
    void rpc('kz_friend_set', { p_other: id, p_accept: yes })
      .then(refreshSocial)
      .catch((e: unknown) => setError(sayError(e)));
  const incoming = social.asking.filter((a) => !a.mine);

  return (
    <section className="friends__list">
      {error && (
        <p className="fr-error" role="alert">
          {error}
        </p>
      )}
      {incoming.map((a) => (
        <div key={a.id} className="fr-row">
          <span className="fr-row__main">
            <b>{a.name}</b>
            <small>רוצה להיות חבר</small>
          </span>
          <button className="k-btn k-btn--primary" onClick={() => answer(a.id, true)}>
            לאשר
          </button>
          <button className="fr-x" aria-label={`לדחות את ${a.name}`} onClick={() => answer(a.id, false)}>
            ✕
          </button>
        </div>
      ))}
      {social.friends.length === 0 ? (
        <div className="friends__none">
          <p>עוד אין כאן חברים. שולחים קישור, והצד השני מצטרף בלחיצה.</p>
          <button className="k-btn k-btn--primary fr-go" onClick={onAdd}>
            להוסיף חבר או חברה
          </button>
        </div>
      ) : (
        <>
          <div className="fr-tabs" role="tablist" aria-label="הטבלה">
            <button role="tab" aria-selected={!week} className={week ? '' : 'is-on'} onClick={() => setWeek(false)}>
              כל הזמנים
            </button>
            <button role="tab" aria-selected={week} className={week ? 'is-on' : ''} onClick={() => setWeek(true)}>
              השבוע
            </button>
          </div>
          <ol className="fr-table">
            {rows.map(({ p, f }) => {
              // Equal stars share a place.
              const place = rows.findIndex((r) => value(r.p) === value(p)) + 1;
              return (
                <li key={p.id} className={f ? '' : 'is-me'}>
                  <span className="fr-table__place">{['🥇', '🥈', '🥉'][place - 1] ?? place}</span>
                  <button className="friends__who" disabled={!f} onClick={() => setOpen(f)} aria-label={f ? `עוד על ${p.name}` : undefined}>
                    <span className="fr-table__face" aria-hidden="true">
                      <Face avatar={p.avatar} />
                      {f && p.online && <i />}
                    </span>
                    <span className="fr-table__name">
                      <b>{f ? p.name : 'אני'}</b>
                      <small>
                        {value(p)} <IconStar size={12} />
                        {f && (f.wins + f.losses > 0 ? ` · קרבות: אני ${f.wins}, ${p.name} ${f.losses}` : p.online ? ' · באפליקציה עכשיו' : '')}
                      </small>
                    </span>
                  </button>
                  {f && (
                    <button className="k-btn k-btn--primary friends__go" onClick={() => navigate(`/games/battle?friend=${f.id}`)} aria-label={`להזמין את ${p.name} לקרב`}>
                      ⚔️ לקרב
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="חבר">
        {open && (
          <div className="fr-pick">
            <div className="fr-vs">
              <Face avatar={open.avatar} />
              <div>
                <h2 className="levels__title">{open.name}</h2>
                <p className="levels__sub">
                  {open.stars} ★ · {open.solved} פאזלים · {open.streak} ימים ברצף
                </p>
              </div>
            </div>
            <button className="k-btn k-btn--primary" onClick={() => navigate(`/games/battle?friend=${open.id}`)}>
              ⚔️ להזמין לקרב
            </button>
            <button
              className="fr-remove"
              onClick={() => {
                if (!window.confirm(`להסיר את ${open.name} מהחברים?`)) return;
                answer(open.id, false);
                setOpen(null);
              }}
            >
              להסיר מהחברים
            </button>
          </div>
        )}
      </Sheet>
    </section>
  );
}

/** Two ways to add a friend: send a link, or write their username. */
function AddSheet({ open, me, from, waiting, onClose }: { open: boolean; me: string; from: string | null; waiting: Social['asking']; onClose(): void }) {
  const [name, setName] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const add = async (who: string) => {
    if (!who) return;
    try {
      const r = await rpc<string>('kz_friend_ask', { p_username: who });
      setNote({ asked: `הבקשה נשלחה ל${who}`, friends: `עכשיו אתם חברים: ${who}`, unknown: 'אין שחקן בשם הזה. כדאי לבדוק את האיות.', self: 'זה השם שלך 🙂', too_many: 'יש כבר הרבה בקשות פתוחות.' }[r] ?? null);
      await refreshSocial();
      if (r === 'asked') {
        const a = online().social?.asking.find((x) => x.mine && x.name.toLowerCase() === who.toLowerCase());
        if (a) void callPush('friend', a.id).catch(() => undefined);
      }
      if (r === 'asked' || r === 'friends') setName('');
      if (from && (r === 'asked' || r === 'friends')) onClose();
    } catch (e) {
      setNote(sayError(e));
    }
  };
  const share = () => void shareInvite(me).then((r) => setNote(r === 'copied' ? 'הקישור הועתק. שולחים אותו בוואטסאפ, ומשחקים.' : r === 'failed' ? `לא הצלחנו לשתף. אפשר להגיד לחברים לחפש את השם ${me}.` : null));
  return (
    <Sheet open={open} onClose={onClose} label="להוסיף חבר">
      <div className="fr-pick">
        {from ? (
          <div className="fr-hello">
            <h2 className="levels__title">{from} רוצה לשחק איתך</h2>
            <button className="k-btn k-btn--primary fr-go" onClick={() => void add(from)}>
              להוסיף לחברים
            </button>
          </div>
        ) : (
          <>
            <h2 className="levels__title">להוסיף חבר או חברה</h2>
            <button className="k-btn k-btn--primary fr-go" onClick={share}>
              💌 לשלוח קישור
            </button>
            <form className="fr-add" onSubmit={(e) => (e.preventDefault(), void add(name.trim()))}>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="או שם משתמש" aria-label="שם משתמש להוספה" maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              <button className="k-btn k-btn--secondary" disabled={name.trim().length < 2}>
                להוסיף
              </button>
            </form>
          </>
        )}
        {note && (
          <p className="fr-note" role="status">
            {note}
          </p>
        )}
        {waiting.map((a) => (
          <p key={a.id} className="fr-sent">
            מחכים לאישור של {a.name}
            <button onClick={() => void rpc('kz_friend_set', { p_other: a.id, p_accept: false }).then(refreshSocial).catch((e: unknown) => setNote(sayError(e)))}>לבטל</button>
          </p>
        ))}
      </div>
    </Sheet>
  );
}
