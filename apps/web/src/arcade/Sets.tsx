import { DECOR, GROUPS, goodRarity, goodTickets, RARITY_NAME, ROOM_SIGNS, SET_DOLL_AT, SET_DOLL_LEVEL, SETS, setState, SONG_COINS, SONG_TICKETS, wearById, WEAR_TICKETS, secretId, secretOf, type ArcadeSet, type SetPart } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { IconBack } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useMyRoom } from '../app/room';
import { songById, songRarity } from '../app/songs';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { AvatarArt } from '../world/AvatarArt';
import { DollPic } from './DollPic';
import { GoodPic } from './GoodPic';
import { serialText, useSerials } from '../online/serials';
import '../styles/sets.css';

/** Where each set stands. */
export function useSets() {
  const { purchases } = useWallet(), { dolls } = useMyRoom();
  return useMemo(() => {
    const owned = new Set(purchases.map((p) => p.itemId)), earned = new Set(dolls.map((d) => d.id));
    return SETS.map((s) => setState(s, owned, earned));
  }, [purchases, dolls]);
}
/** What a part is called, and what it takes. */
function about(set: ArcadeSet, p: SetPart): { readonly name: string; readonly what: string; readonly coins: number | null; readonly tickets: number | null } {
  if (p.kind === 'wear') {
    const w = wearById(p.id)!;
    return { name: w.name, what: `לדמות · ${RARITY_NAME[w.rarity]}`, coins: w.price || null, tickets: WEAR_TICKETS[w.rarity] };
  }
  if (p.kind === 'sign') return { name: `שלט ${set.name}`, what: `לשלט השם · ${RARITY_NAME[goodRarity(ROOM_SIGNS.find((s) => s.id === p.id)!)]}`, coins: ROOM_SIGNS.find((s) => s.id === p.id)!.price, tickets: goodTickets(ROOM_SIGNS.find((s) => s.id === p.id)!) };
  if (p.kind === 'item') return { name: DECOR.find((d) => d.id === p.id)!.name, what: `לארקייד · ${RARITY_NAME[goodRarity(DECOR.find((d) => d.id === p.id)!)]}`, coins: DECOR.find((d) => d.id === p.id)!.price, tickets: goodTickets(DECOR.find((d) => d.id === p.id)!) };
  if (p.kind === 'song') return { name: songById(p.id)!.name, what: `שיר רקע · ${RARITY_NAME[songRarity(songById(p.id)!)]}`, coins: SONG_COINS, tickets: SONG_TICKETS };
  return { name: `פסל ${set.name}`, what: 'רק במשחק', coins: null, tickets: null };
}
const groupOf = (set: ArcadeSet) => GROUPS.find((g) => g.id === set.group)!;

/** The sets, and the month's secret. */
export function SetsScreen() {
  const navigate = useNavigate(), all = useSets(), wallet = useWallet(), avatar = useAvatar(), serials = useSerials();
  const [open, setOpen] = useState<{ set: ArcadeSet; id: string; kind: SetPart['kind'] } | null>(null);
  const month = localDay().slice(0, 7), found = wallet.bonusIds.has(secretId(month)), secret = secretOf(month);
  const now = open && all.find((s) => s.set.id === open.set.id)!, part = now?.parts.find((p) => p.id === open!.id && p.kind === open!.kind), info = part && about(open!.set, part);
  return (
    <div className="page sets">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate('/arcade')} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>הסטים</h1>
        <Purse />
      </header>
      <p className="sets__how">סט שלם נותן כניסה משלו לקרב, ותאורה תואמת לארקייד.</p>
      {all.map(({ set, parts, got, whole }) => (
        <section key={set.id} className={`sets__one ${whole ? 'is-whole' : ''}`} style={{ '--c': set.color } as React.CSSProperties}>
          <header>
            <h2>
              <span aria-hidden="true">{set.icon}</span> {set.name}
            </h2>
            <b>{whole ? `✓ ${serials[`set:${set.id}`] ? serialText(serials[`set:${set.id}`]!) : ''}` : <bdi dir="ltr">{`${got}/${parts.length}`}</bdi>}</b>
          </header>
          <div>
            {parts.map((p) => (
              <button key={p.kind + p.id} className={p.has ? 'is-mine' : ''} onClick={() => setOpen({ set, id: p.id, kind: p.kind })} aria-label={`${about(set, p).name}, ${p.has ? 'אצלך' : 'חסר'}`}>
                <PartPic set={set} p={p} size={46} />
                {p.has && <em aria-hidden="true">✓</em>}
              </button>
            ))}
          </div>
        </section>
      ))}
      <section className={`sets__secret ${found ? 'is-found' : ''}`}>
        <span aria-hidden="true">{found ? <Worn id={secret.wear} size={64} /> : '?'}</span>
        <div>
          <h2>{found ? wearById(secret.wear)!.name : 'הפריט הסודי של החודש'}</h2>
          <p>{found ? `מצאת אותו החודש. הוא לא נמכר בשום מקום${serials[secretId(month)] ? `. ${serialText(serials[secretId(month)]!)}` : ''}` : `״${secret.riddle}״`}</p>
        </div>
      </section>
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="חלק מהסט">
        {open && part && info && (
          <div className="packs__open">
            <PartPic set={open.set} p={part} size={130} />
            <h2>{info.name}</h2>
            <p>{part.has ? 'כבר אצלך ✓' : info.what}</p>
            {part.kind === 'doll' ? (
              <>
                <p>
                  {SET_DOLL_AT[0]} פתרונות ברמת {DIFFICULTY_LABEL[SET_DOLL_LEVEL as 3]} ומעלה, במשחקי {groupOf(open.set).name}. אי אפשר לקנות אותה.
                </p>
                <div className="sets__games">
                  {groupOf(open.set).games.filter((g) => registry.has(g)).map((g) => (
                    <button key={g} onClick={() => navigate(`/stages/${g}`)}>
                      {registry.get(g).meta.name}
                    </button>
                  ))}
                </div>
              </>
            ) : part.has ? (
              <button className="k-btn k-btn--secondary fr-go" onClick={() => navigate(part.kind === 'wear' ? '/me' : '/arcade/mine')}>
                {part.kind === 'wear' ? 'לארון' : 'לארקייד שלי'}
              </button>
            ) : (
              <>
                {info.coins !== null && (
                  <button className="k-btn k-btn--primary fr-go" disabled={wallet.coins < info.coins} onClick={() => void wallet.buyOnce(part.item!, info.coins!).then((r) => r.ok && sfx.reveal('epic'))}>
                    {wallet.coins < info.coins ? <>חסרים <Coins n={info.coins - wallet.coins} /></> : <>לקנות ב־<Coins n={info.coins} /></>}
                  </button>
                )}
                <button className={`k-btn ${info.coins === null ? 'k-btn--primary' : 'k-btn--secondary'} fr-go`} disabled={wallet.tickets < info.tickets!} onClick={() => void wallet.takeForTickets(part.item!, info.tickets!).then((ok) => ok && sfx.reveal('epic'))}>
                  {wallet.tickets < info.tickets! ? `חסרים ${info.tickets! - wallet.tickets} 🎟️` : `לקחת ב־${info.tickets} 🎟️`}
                </button>
                {part.kind !== 'song' && <small>אפשר גם למצוא במנוף{part.kind === 'wear' && ' ובחבילות'}</small>}
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
  function Worn({ id, size }: { id: string; size: number }) {
    const w = wearById(id)!;
    return (
      <svg viewBox="-42 -86 84 92" width={size} height={size * 1.08} aria-hidden="true">
        <AvatarArt a={{ ...avatar, [w.slot]: w.id }} />
      </svg>
    );
  }
}
function PartPic({ set, p, size }: { set: ArcadeSet; p: SetPart; size: number }) {
  const avatar = useAvatar();
  if (p.kind === 'wear')
    return (
      <svg viewBox="-30 -80 60 84" width={size} height={size * 1.2} aria-hidden="true">
        <AvatarArt a={{ ...avatar, [wearById(p.id)!.slot]: p.id }} />
      </svg>
    );
  if (p.kind === 'sign') return <i className={`sets__sign sign is-sign-${set.id}`} style={{ fontSize: size * 0.34 }}>{set.icon}</i>;
  if (p.kind === 'item') return <GoodPic g={{ kind: 'item', id: p.id }} size={size} />;
  if (p.kind === 'song') return <i className="sets__song" style={{ fontSize: size * 0.7 }}>{songById(p.id)!.icon}</i>;
  return <DollPic d={{ id: p.id, kind: 'set', set: set.id, tier: p.has ? 1 : 0, at: 0, n: 0, next: null }} size={size * 0.9} />;
}
