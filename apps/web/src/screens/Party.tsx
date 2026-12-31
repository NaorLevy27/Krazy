import { COINS_PER_STAR } from '@krazy/economy';
import { DIFFICULTIES, type Difficulty } from '@krazy/game-sdk';
import { IconBack } from '@krazy/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { useDailyLevel } from '../app/dailyLevel';
import { DIFFICULTY_LABEL } from '../app/labels';
import { originOr } from '../app/places';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { AccountForm } from '../components/AccountForm';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { callPush, rpc, sayError, useOnline } from '../online/account';
import { Pal, rulesOf } from '../online/DuelStage';
import { Face } from '../online/faces';
import { lengthOf, minutesOf, minutesText, roomMinutes } from '../online/length';
import { iso } from '../online/names';
import { findParty, trainParty, isLocal, noteParty, outcomeIn, partySeed, SAY, seatPoints, shareParty, starsFor, startParty, table, useParty, usePartyNews, type Party, type PartySeat, type PartyView } from '../online/party';
import { payParty } from '../online/payParty';
import { PlaySession, type Match } from './Play';
import { ByLength } from './Together';
import '../styles/together.css';
import '../styles/party.css';

const say = (e: unknown) => SAY[(e as { code?: string }).code ?? ''] ?? sayError(e);
/** Same level for everybody who meets by chance. */
const LEVEL: Difficulty = 2;
const TEAM = ['הכתומים', 'הכחולים'] as const;
const nameOf = (s: PartySeat, me: number | null) => (s.seat === me ? 'אני' : `${s.human ? '' : '🤖 בוט '}${iso(s.name)}`);

/* ---------- on the way in ---------- */

/** One tap from home: finds a match and goes in. */
export function FindMatch() {
  const { mode } = useParams(), ranked = mode === 'ranked', bot = mode === 'bot', [own] = useDailyLevel(), navigate = useNavigate(), { session, social } = useOnline(), avatar = useAvatar();
  const [error, setError] = useState<string | null>(null), [turn, setTurn] = useState(0), asked = useRef(-1);
  const guest = !bot && !session;
  useEffect(() => {
    if (guest || asked.current === turn) return;
    asked.current = turn;
    void (bot ? trainParty(own, { name: social?.me.name ?? 'אני', avatar }) : findParty(ranked ? 'ranked' : 'quick', LEVEL)).then(
      (p) => window.location.hash.startsWith('#/find/') && navigate(`/party/${p.id}`, { replace: true }),
      (e: unknown) => setError(say(e)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, turn]);
  if (guest) return ranked ? <NeedsAccount title="🔥 מדורג" line="הדירוג נשמר בחשבון, וכך מוצאים יריב ברמה שלך." /> : <NeedsAccount title="⚡ מהיר מול שחקן" line="כדי שהיריב יראה מול מי הוא משחק צריך שם. זה לוקח רגע." />;
  return (
    <Stage>
      <h2>{error ? 'לא הצלחנו להתחיל' : 'מכינים לוח…'}</h2>
      {error ? (
        <>
          <p>{error}</p>
          <button className="k-btn k-btn--primary" onClick={() => (setError(null), setTurn(turn + 1))}>
            לנסות שוב
          </button>
          <button className="k-btn k-btn--secondary" onClick={() => navigate('/', { replace: true })}>
            חזרה
          </button>
        </>
      ) : (
        <Player avatar={avatar} />
      )}
    </Stage>
  );
}
const Stage = ({ children }: { children: ReactNode }) => (
  <div className="page page--play">
    <div className="duel-lobby pt__stage" role="status">
      {children}
    </div>
  </div>
);
const Player = ({ avatar, bot = false }: { avatar: unknown; bot?: boolean }) => (
  <span className="pt__who">
    {bot ? <i className="figure pt__bot">🤖</i> : <Face avatar={avatar} full />}
    {!bot && <Pal of={avatar} />}
  </span>
);
function NeedsAccount({ title, line }: { title: string; line: string }) {
  const navigate = useNavigate();
  return (
    <div className="page page--tabs pt">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">{title}</h1>
        </span>
      </header>
      <div className="pt__in">
        <p>{line}</p>
        <AccountForm onDone={(mode) => mode === 'in' && window.location.reload()} />
      </div>
      <TabBar />
    </div>
  );
}

/** A room: open one, or come in with a code. */
export function PartyMenu() {
  const navigate = useNavigate(), { session } = useOnline(), { calls } = usePartyNews();
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  if (!session) return <NeedsAccount title="👥 מרובה משתתפים" line="כדי שחברים יראו מי בחדר צריך שם. זה לוקח רגע." />;
  const go = (f: Promise<Party>) => (setBusy(true), setError(null), void f.then((p) => navigate(`/party/${p.id}`), (e: unknown) => (setError(say(e)), setBusy(false))));
  return (
    <div className="page page--tabs pt">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">חדר</h1>
        </span>
        <Purse />
      </header>
      <div className="pt__in">
        <section className="pt__box is-new">
          <i aria-hidden="true">👥</i>
          <h2>חדר חדש</h2>
          <p>2–4 שחקנים, כולם נגד כולם או 2 נגד 2. מקום ריק ממלא בוט.</p>
          <button className="k-btn k-btn--primary" disabled={busy} onClick={() => go(rpc<Party>('kz_party_new', { p_level: LEVEL, p_total: 3, p_teams: false }))}>
            לפתוח חדר
          </button>
        </section>
        <form className="pt__box" onSubmit={(e) => (e.preventDefault(), code.length === 5 && go(rpc<Party>('kz_party_join', { p_code: code })))}>
          <h2>יש לך קוד?</h2>
          <div className="pt__code-in">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))} dir="ltr" inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABC23" aria-label="קוד החדר, חמישה תווים" />
            <button className="k-btn k-btn--primary" disabled={busy || code.length !== 5}>
              להיכנס
            </button>
          </div>
        </form>
        {error && (
          <p className="fr-error" role="alert">
            {error}
          </p>
        )}
        {calls.map((c) => (
          <button key={c.id} className="pt__call" onClick={() => navigate(`/party/${c.code}`)}>
            <Face avatar={c.avatar} />
            <span>
              <b>{iso(c.name)} מחכה לך בחדר</b>
              <small>{c.players === 1 ? 'שחקן אחד בפנים' : `${c.players} בפנים`}</small>
            </span>
            <em>להיכנס ‹</em>
          </button>
        ))}
      </div>
      <TabBar />
    </div>
  );
}

/** By a code from a link, or by the room itself. */
export function PartyScreen() {
  const { id = '' } = useParams(), navigate = useNavigate(), { session } = useOnline();
  const [error, setError] = useState<string | null>(null), code = id.length < 10 && !isLocal(id) ? id : null;
  useEffect(() => {
    if (!code || !session) return;
    let alive = true;
    void rpc<Party>('kz_party_join', { p_code: code }).then((p) => alive && navigate(`/party/${p.id}`, { replace: true }), (e: unknown) => alive && setError(say(e)));
    return () => {
      alive = false;
    };
  }, [code, session, navigate]);
  if (!session && !isLocal(id)) return <NeedsAccount title="👥 הזמנה לחדר" line="חבר מחכה לך בחדר. בוחרים שם, ונכנסים." />;
  if (error) return <Gone text={error} />;
  if (code) return <Stage><h2>נכנסים לחדר…</h2></Stage>;
  return <Room key={id} id={id} />;
}
function Gone({ text }: { text: string }) {
  const navigate = useNavigate();
  return (
    <Stage>
      <h2>לא נכנסנו</h2>
      <p>{text}</p>
      <button className="k-btn k-btn--primary" onClick={() => navigate('/party', { replace: true })}>
        לחדר אחר
      </button>
      <button className="k-btn k-btn--secondary" onClick={() => navigate('/', { replace: true })}>
        לבית
      </button>
    </Stage>
  );
}

/* ---------- in the room ---------- */

function Room({ id }: { id: string }) {
  const navigate = useNavigate(), wallet = useWallet(), view = useParty(id), p = view.party;
  const [asking, setAsking] = useState(false);
  // Out of a room that has not begun, by any way out, frees the seat.
  const free = useRef<(() => void) | null>(null);
  free.current = p?.status === 'open' ? () => void view.leave() : null;
  useEffect(() => () => free.current?.(), []);

  const status = p?.status, mode = p?.mode;
  useEffect(() => {
    if (status === 'playing') noteParty(id, true);
  }, [id, status]);
  const { ready: walletReady } = wallet;
  useEffect(() => {
    if (status === 'done' && walletReady && p) void payParty(p, wallet);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, walletReady]);

  const home = () => navigate(originOr('/'), { replace: true });
  const out = () => void view.leave().then(home);
  if (view.failed && !p) return <Gone text={SAY[view.failed] ?? 'אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.'} />;
  if (!p) return <Stage><h2>רגע…</h2></Stage>;
  if (p.status === 'closed') return <Gone text="החדר נסגר." />;
  if (p.status === 'open') return mode === 'party' ? <Lobby view={view} p={p} onOut={out} /> : <Seeking view={view} p={p} onOut={out} />;

  const start = Date.parse(p.startAt!), before = view.now < start, me = p.seats.find((s) => s.seat === p.me)!;
  if (p.status === 'playing' && ((before && p.round === 0) || !view.ready)) return <Count p={p} left={Math.max(0, start - view.now)} late={!before} />;
  if (p.status === 'done' && !view.ready) return <Stage><Result p={p} /></Stage>;
  // Between rounds the board that ended stays under the table.
  const between = p.status === 'playing' && before, at = between ? p.round - 1 : p.round, done = me.rounds.length > at;
  const match: Match = {
    label: `${isLocal(p.id) ? '🤖 אימון מול בוט' : p.mode === 'quick' ? '⚡ מול שחקן' : p.mode === 'ranked' ? '🔥 מדורג' : '👥 חדר'}${p.total > 1 ? ` · ${at + 1} מתוך ${p.total}` : ''}`,
    stopped: done || between || p.status === 'done',
    won: p.status === 'done' ? outcomeIn(p) === 'won' : null,
    bar: <Bar p={p} left={!done && !between && p.status === 'playing' ? Date.parse(p.endAt!) - view.now : null} offline={view.offline} />,
    card: p.status === 'done' ? <Result p={p} /> : done ? <Standing p={p} at={at} next={between ? Math.ceil((start - view.now) / 1000) : null} /> : null,
    report: view.report,
    finish: view.finish,
    leave: () => (p.status === 'done' ? home() : setAsking(true)),
  };
  return (
    <>
      <PlaySession key={`${id}:${at}`} game={registry.get(p.games![at]!)} seed={partySeed(id, at)} difficulty={p.level} vs={null} match={match} />
      <Sheet open={asking && p.status !== 'done'} onClose={() => setAsking(false)} label="לצאת מהמשחק">
        <div className="pt__ask">
          <h2>לצאת באמצע?</h2>
          <p>{p.mode === 'ranked' ? 'זה ייחשב הפסד.' : 'בוט ימשיך במקומך, ובלי מטבעות על המשחק.'}</p>
          <button className="k-btn k-btn--primary" onClick={() => setAsking(false)}>
            להישאר
          </button>
          <button className="k-btn k-btn--secondary" onClick={out}>
            לצאת
          </button>
        </div>
      </Sheet>
    </>
  );
}

function Seeking({ view, p, onOut }: { view: PartyView; p: Party; onOut(): void }) {
  const navigate = useNavigate(), avatar = useAvatar(), waited = view.now - Date.parse(p.createdAt), { flames } = usePartyNews();
  return (
    <Stage>
      <Player avatar={avatar} />
      <h2>מחפשים יריב…</h2>
      <p>{waited < 12_000 ? (p.mode === 'ranked' && flames ? `שחקן אמיתי, קרוב לדירוג שלך: ${flames} 🔥` : 'שחקן אמיתי, לא בוט') : 'אף אחד לא מחפש כרגע. ממשיכים לחפש כל עוד המסך פתוח.'}</p>
      <i className="pt__dots" aria-hidden="true">{'●'.repeat(1 + (Math.max(0, Math.floor(waited / 500)) % 4))}</i>
      {waited >= 12_000 && (
        <>
          <button className="k-btn k-btn--primary" onClick={() => navigate('/together', { replace: true })}>
            🤝 להזמין חבר
          </button>
          <button className="k-btn k-btn--secondary" onClick={() => navigate('/find/bot', { replace: true })}>
            🤖 בינתיים, אימון מול בוט
          </button>
        </>
      )}
      <button className="k-btn k-btn--secondary" onClick={onOut}>
        לבטל
      </button>
    </Stage>
  );
}

function Count({ p, left, late }: { p: Party; left: number; late: boolean }) {
  const first = registry.get(p.games![0]!), n = Math.ceil(left / 1000);
  useEffect(() => {
    if (n > 0 && n <= 3) sfx.tap();
  }, [n]);
  const sides = p.teams ? [0, 1].map((t) => p.seats.filter((s) => s.team === t)) : [p.seats];
  return (
    <Stage>
      {sides.map((seats, i) => (
        <div key={i} className={`pt__faces ${p.teams ? `is-team${i}` : ''} is-${seats.length}`}>
          {seats.map((s) => (
            <span key={s.seat}>
              <Player avatar={s.avatar} bot={!s.human} />
              <b>{nameOf(s, p.me)}</b>
              {s.flames !== null && <small>🔥 {s.flames}</small>}
            </span>
          ))}
        </div>
      ))}
      <h2 className="duel-lobby__count">{late ? '…' : n}</h2>
      <ol className="duel-lobby__games" aria-label="המשחקים לפי הסדר">
        {p.games!.map((g, i) => (
          <li key={i} className="is-set">
            <GameIcon id={g} size={p.games!.length > 3 ? 44 : 56} />
            <small>{registry.get(g).meta.name}</small>
          </li>
        ))}
      </ol>
      <p>
        <b>{first.meta.name}:</b> {rulesOf(first, 1)[0]}
      </p>
      <p>פתרון שווה 100 נקודות, ועד 50 על מהירות.</p>
    </Stage>
  );
}

/** Everybody, above the board. */
function Bar({ p, left, offline }: { p: Party; left: number | null; offline: boolean }) {
  const best = Math.max(1, ...p.seats.map(seatPoints)), hurry = left !== null && left < 46_000;
  return (
    <div className="pt__bar-wrap">
      <div className={`pt__bar is-${p.seats.length}`}>
        {p.seats.map((s) => (
          <span key={s.seat} className={`${s.seat === p.me ? 'is-me' : ''} ${p.teams ? `is-team${s.team}` : ''}`} role="group" aria-label={`${nameOf(s, p.me)}: ${seatPoints(s)} נקודות`}>
            <b>
              {seatPoints(s) === best && best > 1 && '👑 '}
              {nameOf(s, p.me)}
              {s.human && s.bot && ' 🤖'}
            </b>
            <em>{seatPoints(s)}</em>
            <i>
              <i style={{ width: `${Math.round((s.rounds.length > p.round ? 1 : s.progress) * 100)}%` }} />
            </i>
          </span>
        ))}
      </div>
      {(offline || hurry) && (
        <p className="duel-bar__last" role="status">
          {offline ? 'אין חיבור כרגע. ממשיכים, והתוצאה תישלח כשיחזור' : `נשארו ${Math.max(0, Math.ceil(left! / 1000))} שניות לסבב`}
        </p>
      )}
    </div>
  );
}

function Rows({ p, at }: { p: Party; at?: number }) {
  return (
    <ol className="pt__rows">
      {table(p).map((l) => (
        <li key={l.key} className={`${l.mine ? 'is-me' : ''} ${p.teams ? `is-team${l.seats[0]!.team}` : ''}`}>
          <em>{l.place === 1 ? '🥇' : l.place === 2 ? '🥈' : l.place === 3 ? '🥉' : l.place}</em>
          <span>
            <b>{p.teams ? TEAM[l.seats[0]!.team] : nameOf(l.seats[0]!, p.me)}</b>
            {p.teams && <small>{l.seats.map((s) => nameOf(s, p.me)).join(', ')}</small>}
          </span>
          {at !== undefined && <small>{l.seats.every((s) => s.rounds[at]) ? `+${l.seats.reduce((n, s) => n + s.rounds[at]!.base + s.rounds[at]!.speed, 0)}` : 'עוד משחק…'}</small>}
          <strong>{l.points}</strong>
        </li>
      ))}
    </ol>
  );
}
/** After my board: who is still at it, and then what comes next. */
function Standing({ p, at, next }: { p: Party; at: number; next: number | null }) {
  const mine = p.seats.find((s) => s.seat === p.me)!.rounds[at]!, game = next === null ? null : registry.get(p.games![p.round]!);
  return (
    <div className="round-card" role="status">
      <strong className={mine.solved ? 'is-won' : ''}>{mine.solved ? `פתרת! +${mine.base + mine.speed}` : mine.cut ? 'נגמר הזמן' : `+${mine.base + mine.speed}`}</strong>
      <Rows p={p} at={at} />
      {game ? (
        <>
          <div className="round-card__next">
            <GameIcon id={game.meta.id} size={40} />
            <span>
              <b>הבא: {game.meta.name}</b>
              <small>{rulesOf(game, 1)[0]}</small>
            </span>
          </div>
          <span className="round-card__in">מתחילים בעוד {Math.max(0, next!)}</span>
        </>
      ) : (
        <span>מחכים לאחרים…</span>
      )}
    </div>
  );
}

function Result({ p }: { p: Party }) {
  const navigate = useNavigate(), wallet = useWallet(), avatar = useAvatar();
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const me = p.seats.find((s) => s.seat === p.me)!, o = outcomeIn(p), stars = starsFor(p), spice = wallet.heat.events.find((e) => e.id === `party:${p.id}`), won = o === 'won';
  const change = me.flamesWas === null || me.flames === null ? null : me.flames - me.flamesWas;
  useEffect(() => {
    if (won) sfx.win();
  }, [won]);
  const again = () => {
    if (p.mode !== 'party') return navigate(`/find/${isLocal(p.id) ? 'bot' : p.mode}`, { replace: true });
    setBusy(true);
    void rpc<Party>('kz_party_again', { p_party: p.id }).then((n) => navigate(`/party/${n.id}`, { replace: true }), (e: unknown) => (setError(say(e)), setBusy(false)));
  };
  const others = p.seats.filter((s) => s.human && s.seat !== p.me && !s.gone), quit = p.seats.find((s) => s.gone && s.seat !== p.me);
  return (
    <div className={`duel-end ${won ? 'is-won' : ''}`} role="dialog" aria-label="תוצאה">
      <div className="duel-end__card pt__end">
        <span className={`pt__who ${won ? 'is-up' : ''}`}>
          <Face avatar={avatar} full cheer={won} />
          <Pal of={avatar} happy={won} />
        </span>
        <h2>{me.gone ? 'יצאת באמצע' : won ? 'ניצחת! 🏆' : o === 'draw' ? 'תיקו!' : p.seats.length > 2 && !p.teams ? `מקום ${table(p).find((l) => l.mine)!.place}` : 'הפעם לא'}</h2>
        {quit && p.mode === 'ranked' && !me.gone && <p>{iso(quit.name)} יצא באמצע, והניצחון שלך.</p>}
        <Rows p={p} />
        <div className="pt__gain">
          {change !== null && (
            <span className="is-flames">
              <b>
                🔥 <bdi dir="ltr">{change > 0 ? `+${change}` : change}</bdi>
              </b>
              <small>יש לך {me.flames}</small>
            </span>
          )}
          {stars > 0 && (
            <span>
              <b>
                <Coins n={stars * COINS_PER_STAR} sign="+" />
              </b>
              <small>{won ? 'כפול, על הניצחון' : 'מטבעות'}</small>
            </span>
          )}
          {spice && spice.points > 0 && (
            <span>
              <b>
                🌶️ <bdi dir="ltr">+{spice.points}</bdi>
              </b>
              <small>חריפות</small>
            </span>
          )}
        </div>
        {error && <p className="fr-error">{error}</p>}
        {!me.gone && (
          <button className="k-btn k-btn--primary" disabled={busy} onClick={again}>
            {p.mode !== 'party' ? 'עוד משחק' : p.next ? 'לסדרה הבאה, כבר מחכים!' : others.length ? 'עוד סדרה, עם כולם' : 'עוד סדרה'}
          </button>
        )}
        <button className="k-btn k-btn--secondary" onClick={() => navigate('/', { replace: true })}>
          לבית
        </button>
      </div>
    </div>
  );
}

/* ---------- the lobby ---------- */

function Lobby({ view, p, onOut }: { view: PartyView; p: Party; onOut(): void }) {
  const { social } = useOnline(), host = p.host === p.me, me = p.seats.find((s) => s.seat === p.me)!, boss = p.seats.find((s) => s.seat === p.host);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [sheet, setSheet] = useState<'games' | 'friends' | null>(null), [note, setNote] = useState(''), [called, setCalled] = useState<readonly string[]>([]);
  const act = (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    void f().catch((e: unknown) => setError(say(e))).finally(() => setBusy(false));
  };
  const set = (patch: Record<string, unknown>) => act(() => view.set(patch));
  const pick = p.pick ?? [], choose = (all: string[]) => set({ pick: all.length ? all : null, long: all.some((g) => lengthOf(g) === 'long') });
  const time = roomMinutes(p.total, p.level, pick.length ? Array.from({ length: p.total }, (_, i) => pick[i % pick.length]!) : []);
  const waits = p.long ? p.seats.filter((s) => s.human && !s.ok && s.seat !== p.host) : [];
  const share = () => void shareParty(p.code!).then((r) => setNote(r === 'copied' ? 'הקישור הועתק' : r === 'failed' ? 'לא הצלחנו לשתף. אפשר להגיד את הקוד' : ''));
  const call = (id: string) =>
    act(async () => {
      await rpc('kz_party_call', { p_party: p.id, p_friend: id });
      setCalled((c) => [...c, id]);
      await callPush('party', p.id).catch(() => undefined);
    });
  const places = [0, 1, 2, 3].map((n) => p.seats.find((s) => s.seat === n) ?? n);
  const friends = [...(social?.friends ?? [])].filter((f) => !p.seats.some((s) => s.id === f.id)).sort((a, b) => Number(b.online) - Number(a.online));
  return (
    <div className="page page--play pt pt__lobby">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={onOut} aria-label="לצאת מהחדר">
            <IconBack />
          </button>
          <h1 className="page__title">החדר</h1>
        </span>
        <button className="pt__code" onClick={share} aria-label={`קוד החדר ${[...p.code!].join(' ')}. לשתף קישור`}>
          <small>קוד</small>
          <b dir="ltr">{p.code}</b>
          <span aria-hidden="true">📤</span>
        </button>
      </header>

      <div className="pt__seats">
        {places.map((s) =>
          typeof s === 'number' ? (
            <div key={s} className="pt__seat is-empty">
              <button onClick={() => (friends.length ? setSheet('friends') : share())}>
                <i aria-hidden="true">＋ </i>
                להזמין
              </button>
              {host && (
                <button disabled={busy} onClick={() => set({ bot: true })}>
                  🤖 בוט
                </button>
              )}
            </div>
          ) : (
            <div key={s.seat} className={`pt__seat ${p.teams ? `is-team${s.team}` : ''} ${s.here ? '' : 'is-away'}`}>
              <Player avatar={s.avatar} bot={!s.human} />
              <b>
                {s.seat === p.host && '👑 '}
                {nameOf(s, p.me)}
              </b>
              <small>{!s.human ? 'בוט' : !s.here ? 'לא על המסך' : p.long ? (s.ok || s.seat === p.host ? '✓ בעד משחק ארוך' : 'עוד לא אישר') : p.teams ? TEAM[s.team] : 'מוכן'}</small>
              {host && s.seat !== p.me && (
                <button className="pt__kick" disabled={busy} aria-label={`להוציא את ${iso(s.name)}`} onClick={() => set({ out: s.seat })}>
                  ✕
                </button>
              )}
            </div>
          ),
        )}
      </div>

      <div className="tg__kinds" role="radiogroup" aria-label="איך משחקים">
        <button role="radio" aria-checked={!p.teams} disabled={!host} className={p.teams ? '' : 'is-on'} onClick={() => set({ teams: false })}>
          כולם נגד כולם
        </button>
        <button role="radio" aria-checked={p.teams} disabled={!host} className={p.teams ? 'is-on' : ''} onClick={() => set({ teams: true })}>
          2 נגד 2
        </button>
      </div>
      {p.teams && (
        <button className="pt__switch" disabled={busy} onClick={() => set({ team: 1 - me.team })}>
          אני ב{TEAM[me.team]}. לעבור ל{TEAM[1 - me.team]}
        </button>
      )}

      <button className="tg__sum" disabled={!host} onClick={() => setSheet('games')}>
        <span className="tg__sum-icon" aria-hidden="true">
          🎲
        </span>
        <span>
          <b>{p.total} משחקים · {DIFFICULTY_LABEL[p.level]}</b>
          <small>{pick.length ? pick.map((g) => registry.get(g).meta.name).join(', ') : 'משחקים קצרים בהגרלה'} · {minutesText(time)}</small>
        </span>
        {host && <em>לשנות</em>}
      </button>

      <p className="pt__note" role="status">{error ?? note}</p>
      {host ? (
        <button className="k-btn k-btn--primary pt__start" disabled={busy || waits.length > 0} onClick={() => act(async () => view.take(await startParty(p)))}>
          {busy ? 'רגע…' : waits.length ? `מחכים לאישור של ${waits.map((s) => iso(s.name)).join(', ')}` : p.seats.length < (p.teams ? 4 : 2) ? 'להתחיל, עם בוטים במקומות הריקים' : 'להתחיל!'}
        </button>
      ) : p.long && !me.ok ? (
        <button className="k-btn k-btn--primary pt__start" disabled={busy} onClick={() => set({ ok: true })}>
          יש משחק ארוך, {minutesText(time)}. אני בעד
        </button>
      ) : (
        <p className="pt__wait">{boss ? `${iso(boss.name)} מתחיל כשכולם כאן` : 'עוד רגע…'}</p>
      )}

      <Sheet open={sheet === 'friends'} onClose={() => setSheet(null)} label="להזמין">
        <div className="fr-pick">
          <h2 className="levels__title">מי בא?</h2>
          {friends.map((f) => (
            <button key={f.id} className="pt__call" disabled={busy || called.includes(f.id)} onClick={() => call(f.id)}>
              <Face avatar={f.avatar} />
              <span>
                <b>{iso(f.name)}</b>
                <small>{f.online ? '🟢 עכשיו ב־Krazy' : 'לא מחובר, הטלפון יקבל התראה'}</small>
              </span>
              <em>{called.includes(f.id) ? 'הוזמן ✓' : 'להזמין'}</em>
            </button>
          ))}
          <button className="k-btn k-btn--secondary" onClick={share}>
            📤 לשלוח קישור
          </button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'games'} onClose={() => setSheet(null)} label="הסדרה">
        <div className="fr-pick">
          <h2 className="levels__title">כמה, ובאיזו רמה?</h2>
          <div className="tg__kinds pt__many" role="radiogroup" aria-label="כמה משחקים">
            {[3, 4, 5].map((n) => (
              <button key={n} role="radio" aria-checked={p.total === n} className={p.total === n ? 'is-on' : ''} onClick={() => set({ total: n, ...(pick.length > n ? { pick: pick.slice(0, n), long: pick.slice(0, n).some((g) => lengthOf(g) === 'long') } : {}) })}>
                {n}
              </button>
            ))}
          </div>
          <div className="fr-levels" role="radiogroup" aria-label="רמה">
            {DIFFICULTIES.map((d) => (
              <button key={d} role="radio" aria-checked={p.level === d} className={p.level === d ? 'is-on' : ''} onClick={() => set({ level: d })}>
                {DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
          <div className="tg__picks">
            <button className={pick.length ? '' : 'is-on'} aria-pressed={!pick.length} onClick={() => choose([])}>
              <b>🎲 הגרלה</b>
              <small>רק משחקים קצרים. או לבחור כאן למטה; משחק ארוך צריך הסכמה של כולם</small>
            </button>
          </div>
          <ByLength
            ids={registry.list().map((g) => g.meta.id)}
            tile={(id) => {
              const place = pick.indexOf(id);
              return (
                <button key={id} aria-pressed={place >= 0} className={place >= 0 ? 'is-on' : ''} onClick={() => choose(place >= 0 ? pick.filter((x) => x !== id) : [...pick.slice(0, p.total - 1), id])}>
                  <GameIcon id={id} size={36} />
                  <span>{registry.get(id).meta.name}</span>
                  <small>{minutesText(minutesOf(id, p.level))}</small>
                  {place >= 0 && <i aria-hidden="true">{place + 1}</i>}
                </button>
              );
            }}
          />
          <div className="fr-start">
            <button className="k-btn k-btn--primary fr-go" onClick={() => setSheet(null)}>
              זהו
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
