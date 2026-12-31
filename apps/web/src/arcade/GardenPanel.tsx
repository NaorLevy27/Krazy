import { bondAt, favourite, GROW_PRICE, knowsFavourite, krazykAt, MEAL_PRICE, MEALS, mealsOn, RARITY_LABEL, rarityOf, readKrazyk, SNACKS, type SnackId } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { bitUrl } from '@krazy/ui';
import { useForms } from '../app/forms';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { KrazykPic } from './KrazykPic';

/** Whoever one stopped by: how close you are, what to feed it, a trick, and the next step for coins. */
export function GardenPanel({ id, onFeed, onTrick, onGrow, onCard }: { id: string; onFeed(s: SnackId): void; onTrick(): void; onGrow(): void; onCard(): void }) {
  const { shelf, purchases, points, coins } = useWallet();
  const k = readKrazyk(id)!, who = krazykAt(k.series, k.i), bond = bondAt(points.get(id) ?? 0);
  const left = MEALS - mealsOn(purchases, id, localDay()), like = knowsFavourite(purchases, id) ? favourite(id) : null;
  const from = bond.now?.at ?? 0, price = bond.next ? (bond.next.at - bond.treats) * GROW_PRICE : 0;
  return (
    <section className="gdn__met" aria-label={who.name}>
      <header>
        <KrazykPic machine={k.series} i={k.i} how={shelf.shining.has(id) ? 'shine' : ''} form={useForms()(id)} size={48} mute />
        <div>
          <b>{who.name}</b>
          <small>
            {bond.now ? `${bond.now.icon} ${bond.now.name}` : RARITY_LABEL[rarityOf(k.i)]}
            {bond.next && (
              <bdi dir="ltr">
                {bond.treats}/{bond.next.at}
              </bdi>
            )}
          </small>
          <i aria-hidden="true">
            <i style={{ width: `${bond.next ? ((bond.treats - from) / (bond.next.at - from)) * 100 : 100}%` }} />
          </i>
        </div>
        <button onClick={onTrick}>🎩 טריק</button>
        <button onClick={onCard}>כרטיס</button>
      </header>
      <div className="gdn__food">
        {SNACKS.map((s) => (
          <button key={s.id} disabled={left <= 0 || coins < MEAL_PRICE} onClick={() => onFeed(s.id)} aria-label={`להאכיל ב${s.name}${like === s.id ? ' , הכי אהוב' : ''}`}>
            <img className="kzk" src={bitUrl(s.id)} width={33} height={33} alt="" />
            {like === s.id && <em>♥</em>}
          </button>
        ))}
        <p>
          {left <= 0 ? (
            'אין מקום בבטן. מחר שוב'
          ) : (
            <>
              <Coins n={MEAL_PRICE} size={13} /> לביס
              <br />
              {like ? `עוד ${left} היום` : 'מה הכי טעים?'}
            </>
          )}
        </p>
      </div>
      {bond.next ? (
        <button className="gdn__grow" disabled={coins < price} onClick={onGrow}>
          <b>
            לשדרג ל״{bond.next.name}״ {bond.next.icon} <Coins n={price} size={14} />
          </b>
          <small>{bond.next.gives}</small>
        </button>
      ) : (
        <p className="gdn__most">🌟 אין קרוב מזה</p>
      )}
    </section>
  );
}
