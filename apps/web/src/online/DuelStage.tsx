import { Finish } from '../arcade/Finish';
import { useBuddy } from '../arcade/Buddy';
import { KrazykPic } from '../arcade/KrazykPic';
import { sfx } from '../app/sound';
import { doesAsMuchAs, krazykAt, readKrazyk, cleanAvatar, RARITIES, RARITY_NAME, rarityOf, wearById, WIN_FINISH, type WearItem } from '@krazy/economy';
import { createPortal } from 'react-dom';
import { Sheet } from '../components/Sheet';
import { badgeLine, bestBadge } from './badge';
import { DropChip } from '../components/Drop';
import { COINS_PER_STAR } from '@krazy/economy';
import { Coins } from '../components/Coin';
import { lengthOf } from './length';
import { iso } from './names';
import type { AnyGameModule } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { gx, useSettings } from '../app/settings';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { GameIcon } from '../components/GameIcon';
import { useWallet } from '../app/wallet';
import { CLEAN, HINT, HOLD_MS, holdsOnMistake, ROUND_MAX, SLIP, SOLVE, SPEED, countsAnswers, pointsOf, prize, roundsWon, roundWinner, tookIt, worth, type Round } from './score';
import { refreshSocial, sayError, serverNow, useOnline, type Duel, type DuelPlayer } from './account';
import { answerDuel, challenge, duelPath, EMOTES, formatOf, gamesOf, isCut, outcomeOf, pickOf, resultPair, RING_MS, ringPhone, roundsToWin, useSilent, type DuelView, type Format } from './duel';
import { Face } from './faces';

/** What the match is about, in the fewest words. The same in the lobby and wherever it is offered. */
export function formatRule(f: Format): string {
  if (f.by === 'points') return `${f.rounds > 1 ? `${f.rounds} סבבים, ומי שצובר יותר נקודות מנצח` : 'מי שצובר יותר נקודות מנצח'}. שניכם משחקים עד הסוף: אף אחד לא עוצר את השני.`;
  if (f.rounds === 1) return `הראשון שפותר נכון עוצר את הקרב.`;
  return `הראשון שפותר נכון עוצר את הסבב. ${roundsToWin(f.rounds)} סבבים מנצחים.`;
}

export const rulesOf = (game: AnyGameModule, n: number) =>
  game.meta.howTo
    .filter((line) => !/לבב|בלב|לב אחד|מורידה לב|מותר לטעות|פריסטייל/.test(line))
    .slice(0, n)
    .map((line) => gx(line));

/** An invitation rings this long. Matches the server. */
/** Whole seconds left until a moment, by the server's clock; ticks by itself. */
export function useCountdown(until: number | null): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (until === null) return;
    const t = window.setInterval(() => setNow(serverNow()), 500);
    return () => window.clearInterval(t);
  }, [until]);
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

/** The room before the match: ringing the friend, the draw, and the count to the start. One thing at a time. */
export function DuelLobby({ view }: { view: DuelView }) {
  const navigate = useNavigate();
  const d = view.duel;
  const [mineToCancel, setMineToCancel] = useState(false);
  const waiting = d?.status === 'invited';
  const ringLeft = useCountdown(d && waiting ? new Date(d.acceptedAt ?? d.createdAt).getTime() + RING_MS : null);
  const out = () => navigate('/together', { replace: true });
  if (view.failed && !d) return <Notice title="התחרות לא נטענה" text="כדאי לבדוק את החיבור לאינטרנט, או להזמין מחדש." onOut={out} />;
  if (!d || !view.boardReady) return <Notice title="מכינים את החדר…" />;
  if (d.status === 'declined') return <Notice title="הפעם לא" text={`ל${iso(d.rival.name)} לא מתאים עכשיו. אפשר להזמין שוב אחר כך.`} onOut={out} />;
  if (d.status === 'cancelled') {
    // It had begun: both were away for long, so nobody lost.
    if (d.startAt && new Date(d.startAt).getTime() < Date.now()) return <Notice title="הקרב בוטל" text="שניכם התנתקתם, אז אף אחד לא הפסיד. אפשר להזמין שוב." onOut={out} />;
    const silent = d.mine && !mineToCancel;
    return <Notice title={silent ? 'אין תשובה' : 'ההזמנה נסגרה'} text={silent ? `${iso(d.rival.name)} לא ליד הטלפון כרגע. אפשר לנסות שוב.` : 'אפשר להזמין שוב ממסך החברים.'} onOut={out} again={silent ? d : undefined} />;
  }
  const f = formatOf(d);

  if (waiting) {
    const coming = d.acceptedAt !== null && d.acceptedAt !== undefined;
    return (
      <div className="duel-lobby" role="status">
        <p className="duel-lobby__format">
          {f.icon} {f.name}
        </p>
        <Versus rival={d.rival} away={!d.players[d.rival.id]?.here} />
        <h2>{coming ? `${iso(d.rival.name)} בדרך לחדר` : `מצלצלים ל־${iso(d.rival.name)}…`}</h2>
        <p>{coming ? 'מתחילים ברגע ששניכם כאן.' : 'כשתגיע תשובה, מתחילים יחד. כדאי להישאר כאן.'}</p>
        <p className="duel-lobby__ring" aria-hidden="true">
          {formatClock(ringLeft * 1000)}
        </p>
        {!coming && d.mine && <NoRing d={d} />}
        <button className="k-btn k-btn--secondary" onClick={() => (setMineToCancel(true), void view.cancel().then(out, out))}>
          לבטל
        </button>
      </div>
    );
  }

  if (view.strike) {
    const { games, left, mine } = view.strike;
    const order = games.map((g, i) => ({ i, g, name: registry.get(g).meta.name })).sort((a, b) => a.name.localeCompare(b.name, 'he'));
    return (
      <div className="duel-lobby">
        <h2>{mine === null ? 'איזה משחק לבטל?' : 'מחכים לבחירה השנייה…'}</h2>
        <p>{mine === null ? 'כל אחד מבטל אחד. מהשאר מגרילים.' : 'עוד רגע ההגרלה.'}</p>
        <div className="strike" role="group" aria-label="משחקים בהגרלה">
          {order.map(({ i, g, name }) => (
            <button key={i} className={mine === i ? 'is-out' : ''} disabled={mine !== null} onClick={() => view.veto(i)} aria-label={`לבטל את ${name}`}>
              <GameIcon id={g} size={52} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <b className="duel-lobby__count" role="timer">
          {Math.ceil(left / 1000)}
        </b>
        <button className="welcome__skip" disabled={mine !== null} onClick={() => view.veto(-1)}>
          הכול טוב, להגריל
        </button>
      </div>
    );
  }

  const games = gamesOf(d);
  const struck = (id: string) => {
    const at = d.players[id]?.veto;
    const g = at === null || at === undefined || at < 0 ? undefined : d.games?.[at];
    return g ? registry.get(g).meta.name : null;
  };
  const mine = struck(view.me), theirs = struck(d.rival.id);
  // The count holds until both are on this screen (the server moves the start along).
  const waits = d.status === 'playing' && d.players[d.rival.id]?.here === false;
  return (
    <div className="duel-lobby" role="status">
      <Versus rival={d.rival} />
      <Entrance rival={d.rival} />
      {waits ? <h2>מחכים ל{iso(d.rival.name)}…</h2> : <h2 className="duel-lobby__count">{Math.ceil((view.startsIn ?? 0) / 1000)}</h2>}
      <p>{waits ? 'הקרב יתחיל רק כששניכם על המסך.' : 'מוכנים?'}</p>
      <Drawn games={games} spin={pickOf(d) !== 'choose'} cut={(g) => isCut(d, g)} />
      {(mine || theirs) && (
        <p>
          בוטלו: {[mine && `${mine} (אני)`, theirs && `${theirs} (${iso(d.rival.name)})`].filter(Boolean).join(', ')}
        </p>
      )}
      <p>
        <b>{formatRule(f)}</b>
      </p>
      {f.by === 'points' && (
        <ul className="duel-lobby__score" aria-label="איך סופרים">
          <li>
            פתרון <b dir="ltr">+{SOLVE}</b>
          </li>
          <li>
            מהירות עד <b dir="ltr">+{SPEED}</b>
          </li>
          <li>
            טעות <b dir="ltr">−{SLIP}</b>
          </li>
          <li>
            רמז <b dir="ltr">−{HINT}</b>
          </li>
          <li>
            בלי אף טעות <b dir="ltr">+{CLEAN}</b>
          </li>
        </ul>
      )}
      {view.game && <p>{rulesOf(view.game, 1)[0]}</p>}
      {games.some(holdsOnMistake) && <p>טעות עוצרת את הלוח ל־{HOLD_MS / 1000} שניות ב{[...new Set(games.filter(holdsOnMistake))].map((g) => registry.get(g).meta.name).join(', ')}.</p>}
    </div>
  );
}

/** Their phone has no notifications, so nothing rang: said plainly, with another way to call. */
export function NoRing({ d }: { d: Duel }) {
  const { social } = useOnline(), silent = useSilent(d.id);
  if (!silent || social?.friends.find((f) => f.id === d.rival.id)?.online || d.players[d.rival.id]?.here) return null;
  const text = 'מחכה לך עכשיו ב־Krazy! נכנסים לאפליקציה, וההזמנה שם ⚔️';
  return (
    <div className="noring">
      <p>
        🔕 הטלפון של {iso(d.rival.name)} לא צלצל, כנראה ההתראות שם כבויות. ההזמנה תופיע ברגע ש־Krazy ייפתח שם.
      </p>
      {'share' in navigator && (
        <button className="k-btn k-btn--primary" onClick={() => void navigator.share({ text }).catch(() => undefined)}>
          💬 לשלוח הודעה
        </button>
      )}
    </div>
  );
}

/** The games in order. After a draw each place spins through the games and stops, one after the other. */
function Drawn({ games, spin, cut }: { games: readonly string[]; spin: boolean; cut(game: string): boolean }) {
  const still = !spin || document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [tick, setTick] = useState(0);
  // Only what can really come up goes by.
  const all = registry.list().filter((g) => lengthOf(g.meta.id) !== 'long');
  /** Ticks of 90 ms until each place stops. */
  const stops = (i: number) => 9 + i * 7;
  const over = still || tick >= stops(games.length - 1);
  useEffect(() => {
    if (over) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 90);
    return () => window.clearInterval(t);
  }, [over]);
  return (
    <ol className="duel-lobby__games" aria-label="המשחקים לפי הסדר">
      {games.map((g, i) => {
        const set = still || tick >= stops(i);
        const shown = set ? g : all[(tick * 5 + i * 11) % all.length]!.meta.id;
        return (
          <li key={i} className={set ? 'is-set' : 'is-spinning'}>
            <GameIcon id={shown} size={games.length > 3 ? 44 : 56} />
            <small>{set ? registry.get(g).meta.name : '\u00a0'}</small>
            {set && cut(g) && <em>קצר</em>}
          </li>
        );
      })}
    </ol>
  );
}

function Notice({ title, text, onOut, again }: { title: string; text?: string; onOut?(): void; again?: Duel }) {
  const { busy, error, invite } = useInviteAgain(again);
  return (
    <div className="duel-lobby" role="status">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {error && <p className="fr-error">{error}</p>}
      {again && (
        <button className="k-btn k-btn--primary" disabled={busy} onClick={invite}>
          {busy ? 'מכינים לוחות…' : 'להזמין שוב'}
        </button>
      )}
      {onOut && (
        <button className={`k-btn k-btn--${again ? 'secondary' : 'primary'}`} onClick={onOut}>
          לחברים
        </button>
      )}
    </div>
  );
}

/** The same match once more, with new boards; a drawn one is drawn again. */
function useInviteAgain(d: Duel | null | undefined) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invite = () => {
    if (!d || busy) return;
    setBusy(true);
    setError(null);
    challenge(d.rival.id, pickOf(d), gamesOf(d), d.difficulty, d.total === 1 ? 1 : 5).then(
      (next) => navigate(duelPath(next), { replace: true }),
      (e: unknown) => (setError(sayError(e)), setBusy(false)),
    );
  };
  return { busy, error, invite };
}

/** The two of them face to face. */
/** Whoever comes along with a player, seen by both as it is on its own shelf. */
const palOf = (avatar: unknown) => {
  const a = avatar as { buddy?: string | null; shines?: boolean } | null, k = readKrazyk(a?.buddy);
  return k && { ...k, how: a?.shines ? ('shine' as const) : ('' as const) };
};
/** Mine, as others get it. */
function useMe() {
  const me = useAvatar(), { shining } = useWallet().shelf;
  return { ...me, shines: shining.has(me.buddy ?? '') };
}
export function Pal({ of, happy = false, size = 46 }: { of: unknown; happy?: boolean; size?: number }) {
  const k = palOf(of);
  if (!k) return null;
  return (
    <span className={`pal ${doesAsMuchAs(k.i, 'legendary') ? 'is-legend' : ''}`}>
      <KrazykPic machine={k.series} i={k.i} how={k.how} size={size} face={happy ? 'happy' : ''} mute />
    </span>
  );
}
/** A legendary companion comes in before the match, mine first and then theirs. */
export function Entrance({ rival }: { rival: { readonly name: string; readonly avatar?: unknown } }) {
  const me = useMe();
  const all = [{ k: palOf(me), who: 'איתך' }, { k: palOf(rival.avatar), who: `עם ${iso(rival.name)}` }].filter((x) => x.k && doesAsMuchAs(x.k.i, 'legendary'));
  const [at, setAt] = useState(0), now = all[at];
  useEffect(() => {
    if (!now) return;
    sfx.reveal('legendary');
    const t = window.setTimeout(() => setAt(at + 1), 2300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, !now]);
  if (!now) return null;
  return (
    <div className="entrance" key={at} role="status">
      <KrazykPic machine={now.k!.series} i={now.k!.i} how={now.k!.how} size={190} face="happy" mute />
      <b>{krazykAt(now.k!.series, now.k!.i).name}</b>
      <small>{now.who} בקרב הזה</small>
    </div>
  );
}

export function Versus({ rival, cheer, away }: { rival: { readonly name: string; readonly avatar?: unknown }; cheer?: 'me' | 'rival' | null; away?: boolean }) {
  const me = useMe();
  const [look, setLook] = useState<unknown>(null);
  const best = badgeLine(bestBadge(useWallet().mastery)), theirs = badgeLine((rival.avatar as { badge?: unknown } | null)?.badge);
  return (
    <div className="versus">
      <button className={cheer === 'me' ? 'is-up' : ''} onClick={() => setLook(me)} aria-label="מה אני לובש">
        <Face avatar={me} full cheer={cheer === 'me'} />
        <Pal of={me} happy={cheer === 'me'} />
        <b>אני</b>
        {best && <em>{best}</em>}
      </button>
      <i aria-hidden="true">VS</i>
      <button className={cheer === 'rival' ? 'is-up' : away ? 'is-away' : ''} onClick={() => setLook(rival.avatar ?? {})} aria-label={`מה לובשים אצל ${rival.name}`}>
        <Face avatar={rival.avatar} full cheer={cheer === 'rival'} />
        <Pal of={rival.avatar} happy={cheer === 'rival'} />
        <b>{iso(rival.name)}</b>
        {theirs && <em>{theirs}</em>}
      </button>
      {createPortal(
        <Sheet open={look !== null} onClose={() => setLook(null)} label="הבגדים">
          <ul className="outfit">
            {look !== null &&
              worn(look).map((w) => (
                <li key={w.id} className={`is-${w.rarity}`}>
                  <b>{w.name}</b>
                  <small>{RARITY_NAME[w.rarity]}</small>
                </li>
              ))}
          </ul>
        </Sheet>,
        document.body,
      )}
    </div>
  );
}
/** What someone wears, the rarest first. */
function worn(raw: unknown): readonly WearItem[] {
  const a = cleanAvatar(raw as never, { has: () => true } as never);
  return [a.hat, a.glasses, a.top, a.bottom, a.shoes, a.extra, a.pet, a.aura].flatMap((id) => (id && wearById(id) ? [wearById(id)!] : [])).sort((x, y) => RARITIES.indexOf(y.rarity) - RARITIES.indexOf(x.rarity));
}

/** The other side's latest reaction, for a few seconds after it lands. Older ones stay quiet. */
function useIncoming(p?: DuelPlayer): string | null {
  const [shown, setShown] = useState<string | null>(null);
  const [first] = useState(p?.emoteAt ?? null);
  const at = p?.emoteAt ?? null, emote = p?.emote ?? null;
  useEffect(() => {
    if (!at || at === first) return;
    setShown(emote);
    const t = window.setTimeout(() => setShown(null), 3500);
    return () => window.clearTimeout(t);
  }, [at, emote, first]);
  return shown;
}

function Emotes({ onPick }: { onPick(e: string): void }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="emotes" role="group" aria-label="תגובה מהירה">
      {EMOTES.map((e) => (
        <button key={e} className={sent === e ? 'is-on' : ''} onClick={() => (setSent(e), onPick(e))} aria-label={`לשלוח ${e}`}>
          {e}
        </button>
      ))}
    </div>
  );
}

/** Both players above the board: rounds taken and how this one goes, or the points as they grow. */
export function DuelBar({ view }: { view: DuelView }) {
  const d = view.duel;
  const [picking, setPicking] = useState(false);
  const incoming = useIncoming(d?.players[d.rival.id]);
  if (!d) return null;
  const best = d.format === 'best';
  const legendary = palOf(d.rival.avatar), legend = legendary !== null && doesAsMuchAs(legendary.i, 'legendary');
  const rival = d.players[d.rival.id];
  const theirs = view.theirs;
  const [won, lost] = roundsWon(view.rounds, theirs);
  const ended = view.rounds.length > view.at, theyEnded = theirs.length > view.at;
  const theirPoints = rival?.score ?? 0;
  const full = ROUND_MAX * view.total;
  const row = (name: string, share: number, cls: string, note: string, leads: boolean) => (
    <div className={`duel-bar__row ${cls}`} role="group" aria-label={`${name}: ${note}`}>
      <span className="duel-bar__name" dir="auto">
        {leads && <span aria-hidden="true">👑 </span>}
        <bdi>{name}</bdi>
      </span>
      <span className="duel-bar__track">
        <span style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }} />
      </span>
      <span className="duel-bar__note">{note}</span>
    </div>
  );
  const pips = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, roundsToWin(view.total) - n));
  return (
    <div className="duel-bar">
      {best ? row('אני', ended ? 1 : view.progress, 'is-me', pips(won), won > lost) : row('אני', view.points / full, 'is-me', String(view.points), view.points > theirPoints)}
      {best
        ? row(d.rival.name, theyEnded ? 1 : (rival?.progress ?? 0), 'is-rival', pips(lost), lost > won)
        : row(d.rival.name, theirPoints / full, 'is-rival', `${theyEnded && !view.between ? '✓ ' : ''}${theirPoints}`, theirPoints > view.points)}
      {/* Gone for a moment, or for good: the server ends it fairly after three quarters of a minute. */}
      {d.status === 'playing' && !view.through && rival?.here === false && (
        <p className="duel-bar__last" role="status">
          {iso(d.rival.name)} לא מחובר כרגע. אם זה יימשך, הניצחון שלך
        </p>
      )}
      {view.left !== null && view.clock === null && (
        <p className="duel-bar__last" role="status">
          {iso(d.rival.name)} כבר בסוף הסבב! נשארו לך {Math.ceil(view.left / 1000)} שניות
        </p>
      )}
      {incoming && (
        <span className="duel-bar__pop" role="status" aria-label={`${iso(d.rival.name)}: ${incoming}`}>
          {legend && <Pal of={d.rival.avatar} happy size={40} />}
          {incoming}
        </span>
      )}
      <button className="duel-bar__emote" aria-label="לשלוח תגובה" aria-expanded={picking} onClick={() => setPicking(!picking)}>
        😜
      </button>
      {picking && <Emotes onPick={(e) => (view.emote(e), setPicking(false))} />}
    </div>
  );
}

/** How a round went, in a cell: the time when solved, else what it reached. */
const said = (r: Round | undefined, gameId: string) =>
  !r ? '–' : countsAnswers(gameId) ? `${r.base}% · ${clock(r.ms)}` : r.solved ? clock(r.ms) : r.cut ? 'נעצר' : 'לא נפתר';
/** Tenths matter when the shorter time takes the round. */
const clock = (ms: number) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} שנ׳` : formatClock(ms));

/** What a round, or a whole series, was made of: a line for each thing that counted, for both. */
function Made({ mine, theirs, d }: { mine: readonly Round[]; theirs: readonly Round[]; d: Duel }) {
  const sum = (l: readonly Round[], f: (r: Round) => number | undefined) => l.reduce((n, r) => n + (f(r) ?? 0), 0), signed = (n: number, less = false) => <bdi dir="ltr">{n ? `${less ? '−' : '+'}${n}` : '0'}</bdi>;
  // What the cost was capped at is shared out by what each would have cost.
  const cost = (l: readonly Round[], what: 'slips' | 'hints') => Math.round(l.reduce((n, r) => { const full = (r.slips ?? 0) * SLIP + (r.hints ?? 0) * HINT; return n + (full ? ((r.less ?? 0) * (r[what] ?? 0) * (what === 'slips' ? SLIP : HINT)) / full : 0); }, 0));
  const lines = [
    { name: '🎯 דיוק', at: (l: readonly Round[]) => sum(l, (r) => r.base), less: false, always: true },
    { name: '⚡ מהירות', at: (l: readonly Round[]) => sum(l, (r) => r.speed), less: false, always: true },
    { name: '❌ טעויות', at: (l: readonly Round[]) => cost(l, 'slips'), less: true, always: true, n: (l: readonly Round[]) => sum(l, (r) => r.slips) },
    { name: '💡 רמזים', at: (l: readonly Round[]) => cost(l, 'hints'), less: true, always: true, n: (l: readonly Round[]) => sum(l, (r) => r.hints) },
    { name: '✨ בלי טעות', at: (l: readonly Round[]) => sum(l, (r) => r.clean), less: false, always: false },
  ].filter((x) => x.always || x.at(mine) || x.at(theirs));
  const cell = (x: (typeof lines)[number], l: readonly Round[]) => (
    <td>
      {signed(x.at(l), x.less)}
      {x.n && x.n(l) > 0 && <small> ({x.n(l)})</small>}
    </td>
  );
  return (
    <table className="made">
      <thead>
        <tr>
          <td />
          <th scope="col">אני</th>
          <th scope="col">{iso(d.rival.name)}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((x) => (
          <tr key={x.name}>
            <th scope="row">{x.name}</th>
            {cell(x, mine)}
            {cell(x, theirs)}
          </tr>
        ))}
        <tr className="is-total">
          <th scope="row">סך הכול</th>
          <td>{pointsOf(mine)}</td>
          <td>{pointsOf(theirs)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** Between rounds: waiting for the other side, then who took it, the score, and what comes next. */
export function RoundCard({ view }: { view: DuelView }) {
  const d = view.duel;
  const i = view.rounds.length - 1;
  const mine = view.rounds[i], theirs = view.theirs[i];
  if (!d || !mine || !view.game) return null;
  const best = d.format === 'best';
  const w = theirs ? (best ? roundWinner(mine, theirs) : tookIt(mine, theirs)) : 0;
  const [won, lost] = roundsWon(view.rounds, view.theirs.slice(0, i + 1));
  const next = view.nextGame;
  return (
    <div className="round-card" role="status">
      <span>
        {view.deciding ? 'סבב ההכרעה' : `סבב ${i + 1} מתוך ${d.total ?? 1}`} · {view.game.meta.name}
      </span>
      {theirs ? (
        <>
          {best && (mine.cut || theirs.cut) && <span className="round-card__stop">{mine.cut ? `⛔ ${iso(d.rival.name)} כבר עם פתרון. הסבב נעצר` : `⚡ פתרת לפני ${iso(d.rival.name)}. הסבב נעצר`}</span>}
          <strong className={w < 0 ? 'is-won' : ''}>{w < 0 ? 'הסבב שלך! 🔥' : w > 0 ? `הסבב של ${iso(d.rival.name)}` : best ? 'אף אחד לא לקח' : 'בדיוק אותו דבר!'}</strong>
          {!best && <Made mine={[mine]} theirs={[theirs]} d={d} />}
          {best && <div className="round-card__two">
            <span>
              אני
              <b>{said(mine, view.game.meta.id)}</b>
            </span>
            <span>
              {iso(d.rival.name)}
              <b>{said(theirs, view.game.meta.id)}</b>
            </span>
          </div>}
          <span className="round-card__score">
            {best ? 'סבבים' : 'בסדרה'}: אני <b>{best ? won : view.points}</b>, {iso(d.rival.name)} <b>{best ? lost : pointsOf(view.theirs.slice(0, i + 1))}</b>
          </span>
        </>
      ) : (
        <>
          <strong>{best ? said(mine, view.game.meta.id) : `+${worth(mine)} נקודות`}</strong>
          {!best && mine.cut && <span>⏱️ נגמר הזמן, ומה שהספקת נספר</span>}
          <span>{best ? <>מחכים ל{iso(d.rival.name)}…</> : <>{iso(d.rival.name)} עוד בפנים. הסבב נגמר כששניכם מסיימים</>}</span>
        </>
      )}
      {next && theirs && (
        <div className="round-card__next">
          <GameIcon id={next.meta.id} size={40} />
          <span>
            <b>{!best && i + 1 === d.total ? `שוויון! סבב הכרעה: ${next.meta.name}` : `הבא: ${next.meta.name}`}</b>
            <small>{rulesOf(next, 1)[0]}</small>
          </span>
        </div>
      )}
      {theirs && <span className="round-card__in">{view.nextIn === null ? 'עוד רגע…' : `מתחילים בעוד ${Math.ceil(view.nextIn / 1000)}`}</span>}
    </div>
  );
}

/** What another match does to the room, also while a player looks at the board and not at the result card. */
export function useRematch(view: DuelView): void {
  const navigate = useNavigate();
  const { duel, showCard } = view;
  const next = duel?.status === 'done' ? (duel.again ?? null) : null;
  // Agreed: both move on to it.
  const on = !!next && (next.status === 'playing' || next.status === 'invited') && next.accepted;
  const path = on ? duelPath(next) : null;
  useEffect(() => {
    if (path) navigate(path, { replace: true });
  }, [path, navigate]);
  // An offer brings the card up.
  const offered = next?.status === 'invited' && !next.accepted && !next.mine ? next.id : null;
  useEffect(() => {
    if (offered) showCard(true);
  }, [offered, showCard]);
  // They are gone without a word: now their phone rings.
  const gone = next?.status === 'invited' && !next.accepted && next.mine && !duel?.players[duel.rival.id]?.here ? next.id : null;
  useEffect(() => {
    if (gone) ringPhone('invite', gone);
  }, [gone]);
}

/**
 * Another match, without leaving the room. An offer shows here, on the other side's own result
 * card, and nothing rings. Whoever leaves the room has said no, and the one who offered sees it.
 */
function Another({ view, d, lost }: { view: DuelView; d: Duel; lost: boolean }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [withdrawn, setWithdrawn] = useState<string | null>(null);
  const next = d.again ?? null;
  // A server that does not know rooms yet says nothing of `again`, nor of who is still here.
  const here = d.again === undefined || (d.players[d.rival.id]?.here ?? false);
  const open = next?.status === 'invited' && !next.accepted;
  const on = !!next && (next.status === 'playing' || (next.status === 'invited' && next.accepted));
  const { refresh } = view;
  const offered = open && !next.mine;

  const act = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
      refresh();
    } catch (e) {
      setError(sayError(e));
    }
    setBusy(false);
  };
  const ask = () => act(() => challenge(d.rival.id, pickOf(d), gamesOf(d), d.difficulty, d.total === 1 ? 1 : 5, d.id).then((n) => !n.againOf && navigate(duelPath(n), { replace: true })));
  const name = iso(d.rival.name);
  const out = () => navigate('/together', { replace: true });

  return (
    <div className="another" aria-live="polite">
      {error && <p className="duel-end__error">{error}</p>}
      {offered ? (
        <>
          <p className="another__offer">
            <b>רוצים עוד משחק?</b> {name} כבר בפנים 🔥
          </p>
          <button className="k-btn k-btn--primary" disabled={busy} onClick={() => void act(() => answerDuel(next.id, true))}>
            יאללה, עוד משחק
          </button>
          <button className="k-btn k-btn--secondary" disabled={busy} onClick={out}>
            לא מתאים, לצאת
          </button>
        </>
      ) : open || on ? (
        <>
          <p className="another__offer">{on ? 'מתחילים!' : here ? `מחכים לתשובה של ${name}…` : `${name} לא בחדר, הטלפון מצלצל…`}</p>
          {!on && (
            <button className="k-btn k-btn--secondary" disabled={busy} onClick={() => (setWithdrawn(next.id), void act(() => answerDuel(next.id, false)))}>
              לבטל
            </button>
          )}
        </>
      ) : (
        <>
          {next?.mine && next.status === 'declined' ? (
            <p className="another__offer">ל{name} לא מתאים עוד משחק עכשיו.</p>
          ) : next?.mine && next.status === 'cancelled' && withdrawn !== next.id ? (
            <p className="another__offer">אין תשובה מ{name}.</p>
          ) : !here ? (
            <p className="another__offer">{name} כבר לא בחדר.</p>
          ) : null}
          <button className={`k-btn k-btn--${here ? 'primary' : 'secondary'}`} disabled={busy} onClick={() => void ask()}>
            {busy ? 'מכינים לוחות…' : !here ? 'לצלצל בכל זאת' : lost ? 'נקמה! 🔥' : 'עוד משחק'}
          </button>
        </>
      )}
    </div>
  );
}

/** Who won, by how much, and what it paid. */
export function DuelResult({ view, onClose }: { view: DuelView; onClose(): void }) {
  const navigate = useNavigate();
  const d = view.duel;
  const { social } = useOnline();
  const { heat } = useWallet();
  const spice = d ? heat.events.find((e) => e.id === `duel:${d.id}`) : undefined;
  const incoming = useIncoming(d?.players[d.rival.id]);
  const decided = d?.status === 'done';
  // The score between the two, this match included, and the stars it paid.
  useEffect(() => {
    if (decided) void refreshSocial().catch(() => undefined);
  }, [decided]);
  const buddy = useBuddy(), wallet = useWallet(), { finish } = useSettings();
  if (!d) return null;
  const mine = d.players[view.me], theirs = d.players[d.rival.id];
  // A match won ends with a show: the one from the counter, or the companion's own.
  const show = finish && wallet.perks.has(finish) ? finish : buddy ? WIN_FINISH[rarityOf(buddy.i)] : '';
  const best = d.format === 'best';
  const f = formatOf(d), games = view.games.length ? view.games : gamesOf(d);
  const o = outcomeOf(d, view.me);
  const tally = social?.friends.find((x) => x.id === d.rival.id);
  const [my, their] = decided ? resultPair(d, view.me) : [view.points, 0];
  const title = !decided ? 'רגע, בודקים מי ניצח…' : o.mine === 'won' ? 'ניצחת! 🏆' : o.mine === 'lost' ? 'הפסדת הפעם' : 'תיקו!';
  const why = !decided
    ? best ? `מחכים ל${iso(d.rival.name)}, יש עד דקה לסיים.` : `${iso(d.rival.name)} עוד בפנים. הסבב נגמר כששניכם מסיימים.`
    : theirs?.gaveUp
      ? `פרישה של ${iso(d.rival.name)} באמצע, והניצחון שלך.`
      : mine?.gaveUp
        ? `יצאת באמצע, אז הניצחון של ${iso(d.rival.name)}.`
        : o.mine === 'draw'
          ? 'אף אחד לא הצליח יותר.'
          : my === their
            ? best ? 'שוויון, והזמן הקצר הכריע.' : 'שוויון גם אחרי ההכרעה, והזמן הקצר קבע.'
            : best
              ? view.total === 1
                ? o.mine === 'won'
                  ? 'פתרת בפחות זמן.'
                  : `${iso(d.rival.name)} עם תוצאה טובה יותר.`
                : o.mine === 'won'
                  ? `לקחת ${my} סבבים מול ${their}.`
                  : `${iso(d.rival.name)} עם ${their} סבבים, ואצלך ${my}.`
              : o.mine === 'won'
                ? `צברת ${my - their} נקודות יותר.`
                : `היו חסרות לך ${their - my} נקודות.`;
  const shown = Array.from({ length: Math.max(view.total, view.rounds.length) }, (_, i) => i).filter((i) => view.rounds[i] || (decided && theirs?.rounds?.[i]));
  return (
    <div className={`duel-end ${o.mine === 'won' && decided ? 'is-won' : ''}`} role="dialog" aria-label="תוצאת התחרות">
      {decided && o.mine === 'won' && show && <Finish kind={show} mine={[...wallet.shelf.count.keys()]} />}
      <div className="duel-end__card">
        <button className="duel-end__x" aria-label="לצאת מהחדר" onClick={() => navigate('/together', { replace: true })}>
          ✕
        </button>
        <Versus rival={d.rival} cheer={!decided ? null : o.mine === 'won' ? 'me' : o.mine === 'lost' ? 'rival' : null} />
        {incoming && <span className="duel-end__pop">{incoming}</span>}
        <h2>{title}</h2>
        <p>{why}</p>
        {decided && (
          <p className="duel-end__stars">
            <b>
              <Coins n={o.stars * COINS_PER_STAR} sign="+" /> לך
            </b>
            {o.mine === 'won' && o.stars > 0 && <small> (כפול, על הניצחון)</small>}
            <span>
              {iso(d.rival.name)}: <Coins n={o.rivalStars * COINS_PER_STAR} sign="+" />
            </span>
          </p>
        )}
        {decided && spice && spice.points > 0 && (
          <p className="duel-end__heat">
            <b>
              <bdi dir="ltr">+{spice.points}</bdi> 🌶️
            </b>
            <small>
              {spice.times < 1 ? ' · עוד קרב מול אותו יריב היום, אז פחות' : (spice.gap ?? 0) > 0 && spice.why === 'won' ? ' · בונוס על יריב חריף ממך' : ''}
            </small>
          </p>
        )}
        <DropChip />
        {!best && (
          <>
            {decided ? <Made mine={view.rounds} theirs={theirs?.rounds ?? []} d={d} /> : <p className="duel-end__mine">{view.points} נקודות אצלך</p>}
            {decided && shown.length > 1 && (
              <ol className="made__rounds" aria-label="סבב אחרי סבב">
                {shown.map((i) => {
                  const a = view.rounds[i], b = theirs?.rounds?.[i], w = a && b ? tookIt(a, b) : 0, g = games[i % games.length]!;
                  return (
                    <li key={i} className={w < 0 ? 'is-mine' : w > 0 ? 'is-theirs' : ''} aria-label={`${registry.get(g).meta.name}: אני ${a ? worth(a) : 0}, ${iso(d.rival.name)} ${b ? worth(b) : 0}`}>
                      <GameIcon id={g} size={30} />
                      <b>{a ? worth(a) : '–'}</b>
                      <small>{b ? worth(b) : '–'}</small>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
        {best && <table className="duel-end__rounds">
          <caption>
            {f.name} · {DIFFICULTY_LABEL[d.difficulty]}
          </caption>
          <thead>
            <tr>
              <td />
              <th scope="col">אני</th>
              <th scope="col">{iso(d.rival.name)}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => {
              const a = view.rounds[i], b = decided ? theirs?.rounds?.[i] : undefined;
              const w = a && b ? roundWinner(a, b) : 0;
              const g = games[i % games.length]!;
              return (
                <tr key={i}>
                  <th scope="row">
                    {i + 1}. {registry.get(g).meta.name}
                  </th>
                  <td dir="rtl" className={w < 0 ? 'is-took' : ''}>{best ? said(a, g) : a ? a.base + a.speed : '–'}</td>
                  <td dir="rtl" className={w > 0 ? 'is-took' : ''}>{best ? said(b, g) : b ? b.base + b.speed : '–'}</td>
                </tr>
              );
            })}
            {decided && view.total > 1 && (
              <tr className="is-total">
                <th scope="row">{best ? 'סבבים' : 'נקודות'}</th>
                <td>{my}</td>
                <td>{their}</td>
              </tr>
            )}
          </tbody>
        </table>}
        {decided && tally && (
          <p className="duel-end__tally">
            ניצחונות עד היום: אני <b>{tally.wins}</b>, {iso(d.rival.name)} <b>{tally.losses}</b>
          </p>
        )}
        <Emotes onPick={view.emote} />
        {decided && <Another view={view} d={d} lost={o.mine === 'lost'} />}
        <button className="duel-end__look" onClick={onClose}>
          להסתכל על הלוח
        </button>
      </div>
    </div>
  );
}
