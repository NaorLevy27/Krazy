import { Purse } from '../components/Purse';
import { COINS_PER_STAR } from '@krazy/economy';
import { Coins } from '../components/Coin';
import { heatLevel, HEAT_ICON, leagueOf, LEAGUES, weekOf } from '@krazy/economy';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AccountForm, AccountPerks } from '../components/AccountForm';
import { Sheet } from '../components/Sheet';
import { heatNumber } from '../components/Heat';
import { VISITS } from '../app/room';
import { useWallet } from '../app/wallet';
import { TabBar } from '../components/TabBar';
import { callPush, hasCode, online, refreshSocial, rpc, sayError, useOnline, type Friend, type Person, type Social } from '../online/account';
import { Face } from '../online/faces';
import { invitedBy, shareInvite } from '../online/invite';
import { Live } from './Together';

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
      <header className="guide__top">
        <h1 className="page__title">חברים</h1>
        {session ? (
          <button className="tg__past" onClick={() => setAdding(true)}>
            + להוסיף
          </button>
        ) : (
          <Purse />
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
        <>
          <CodeNote />
          <LeagueCard />
          <Live social={social} onError={setError} />
          <Circle social={social} onAdd={() => setAdding(true)} />
        </>
      )}
      {social && <AddSheet open={adding || offer !== null} me={social.me.name} from={offer} waiting={social.asking.filter((a) => a.mine)} onClose={close} />}
      <TabBar />
    </div>
  );
}

function Circle({ social, onAdd }: { social: Social; onAdd(): void }) {
  const navigate = useNavigate();
  const [week, setWeek] = useState(true);
  const { heat } = useWallet();
  const [open, setOpen] = useState<Friend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = weekOf(Date.now());
  // My own is what this phone knows; it may be ahead of the server by a game.
  const mineNow = { all: heat.total, week: heat.events.reduce((n, e) => n + (e.at >= now.start ? e.points : 0), 0) };
  const total = (p: Person) => (p.id === social.me.id ? mineNow.all : (p.heat ?? 0));
  const value = (p: Person) => (!week ? total(p) : p.id === social.me.id ? mineNow.week : p.weekKey === now.key ? (p.weekHeat ?? 0) : 0);
  const titleOf = (p: Person) => {
    const l = heatLevel(total(p));
    return `רמה ${l.level} · ${l.title}`;
  };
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
            <b dir="auto">{a.name}</b>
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
      {social.asking
        .filter((a) => a.mine)
        .map((a) => (
          <div key={a.id} className="fr-row is-waiting">
            <span className="fr-row__main">
              <b dir="auto">{a.name}</b>
              <small>⏳ הבקשה נשלחה, מחכים לאישור</small>
            </span>
            <button className="k-btn k-btn--secondary" aria-label={`לבטל את הבקשה אל ${a.name}`} onClick={() => answer(a.id, false)}>
              לבטל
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
            <button role="tab" aria-selected={week} className={week ? 'is-on' : ''} onClick={() => setWeek(true)}>
              השבוע
            </button>
            <button role="tab" aria-selected={!week} className={week ? '' : 'is-on'} onClick={() => setWeek(false)}>
              כל הזמנים
            </button>
          </div>
          <ol className="fr-table">
            {rows.map(({ p, f }) => {
              // Equal heat shares a place.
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
                      <b dir="auto" className={p.name.length > 11 ? 'is-long' : ''}>{f ? p.name : 'אני'}</b>
                      <small>
                        <bdi>
                          {heatNumber(value(p))} {HEAT_ICON}
                        </bdi>
                        <span className="heat-tag"> {titleOf(p)}</span>
                      </small>
                    </span>
                  </button>
                  {f && (
                    <button className="k-btn k-btn--primary friends__go" onClick={() => navigate(`/together?friend=${f.id}`)} aria-label={`לשחק עם ${p.name}`}>
                      ⚔️ לשחק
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
                <h2 className="levels__title"><bdi>{open.name}</bdi></h2>
                <p className="levels__sub">
                  {titleOf(open)} · {heatNumber(total(open))} {HEAT_ICON}
                </p>
                <p className="levels__sub">
                  <Coins n={open.stars * COINS_PER_STAR} /> · {open.solved} פאזלים · {open.streak} ימים ברצף
                </p>
                {open.wins + open.losses > 0 && (
                  <p className="levels__sub">
                    המאזן: אני {open.wins}, <bdi>{open.name}</bdi> {open.losses}
                  </p>
                )}
              </div>
            </div>
            <button className="k-btn k-btn--primary" onClick={() => navigate(`/together?friend=${open.id}`)}>
              ⚔️ לשחק
            </button>
            {VISITS && (
            <button className="k-btn k-btn--secondary" onClick={() => navigate(`/visit/${open.id}`)}>
                🕹️ לבקר בארקייד
              </button>
            )}
            <button className="k-btn k-btn--ghost" onClick={() => navigate(`/shelf/all?friend=${open.id}`)}>
              👾 הקרייזיקים: מי יש ומי חסר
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
  const [note, setNote] = useState<ReactNode>(null);
  const add = async (who: string) => {
    if (!who) return;
    try {
      const r = await rpc<string>('kz_friend_ask', { p_username: who });
      setNote({ asked: <>הבקשה נשלחה אל <bdi>{who}</bdi></>, friends: <>עכשיו אתם חברים: <bdi>{who}</bdi></>, unknown: 'אין שחקן בשם הזה. כדאי לבדוק את האיות.', self: 'זה השם שלך 🙂', too_many: 'יש כבר הרבה בקשות פתוחות.' }[r] ?? null);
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
            <h2 className="levels__title"><bdi>{from}</bdi> רוצה לשחק איתך</h2>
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
            <span>
              מחכים לאישור של <bdi>{a.name}</bdi>
            </span>
            <button onClick={() => void rpc('kz_friend_set', { p_other: a.id, p_accept: false }).then(refreshSocial).catch((e: unknown) => setNote(sayError(e)))}>לבטל</button>
          </p>
        ))}
      </div>
    </Sheet>
  );
}

/** Whoever has no recovery code yet is told here, where the account matters. */
function CodeNote() {
  const navigate = useNavigate();
  const [none, setNone] = useState(false);
  useEffect(() => void hasCode().then((has) => setNone(!has), () => undefined), []);
  return none ? (
    <button className="fr-code" onClick={() => navigate('/settings?s=account')}>
      🔑 <b>לשמור קוד שחזור</b> <small>אם הסיסמה תישכח ›</small>
    </button>
  ) : null;
}

/** The weekly league: where one is, and what this week still needs. */
function LeagueCard() {
  const { heat } = useWallet(), l = leagueOf(heat.events, Date.now()), at = LEAGUES[l.league]!, last = l.weeks.at(-1);
  const days = Math.max(1, Math.ceil((weekOf(Date.now()).start + 7 * 86_400_000 - Date.now()) / 86_400_000));
  const goal = at.up !== null && l.heat < at.up ? at.up : null, safe = l.heat >= at.stay;
  return (
    <section className="lg" style={{ '--lg': at.color } as React.CSSProperties} aria-label={`ליגת ${at.name}`}>
      <span aria-hidden="true">{at.icon}</span>
      <div>
        <b>
          ליגת {at.name}
          <small>{days === 1 ? 'היום האחרון' : `עוד ${days} ימים`}</small>
        </b>
        <i>
          <i style={{ width: `${Math.min(100, (l.heat / (at.up ?? at.stay)) * 100)}%` }} />
        </i>
        <small>
          {goal ? `עוד ${heatNumber(goal - l.heat)} ${HEAT_ICON} השבוע לליגת ${LEAGUES[l.league + 1]!.name}` : at.up !== null ? `עולים לליגת ${LEAGUES[l.league + 1]!.name} בסוף השבוע!` : safe ? 'הליגה הכי גבוהה, ונשארים בה' : `עוד ${heatNumber(at.stay - l.heat)} ${HEAT_ICON} כדי להישאר בפסגה`}
          {last && last.to !== last.league && l.heat === 0 && ` · ${last.to > last.league ? 'עלית בשבוע שעבר 🎉' : 'שבוע חדש, הזדמנות חדשה'}`}
        </small>
      </div>
    </section>
  );
}
