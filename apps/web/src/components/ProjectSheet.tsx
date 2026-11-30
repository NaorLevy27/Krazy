import { district, districtsShort, investChoices, itemById, CHAPTERS } from '@krazy/economy';
import { IsoThumb, PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gx } from '../app/settings';
import { useWallet } from '../app/wallet';

const STAGE = ['מגרש מגודר', 'יסודות ושלד', 'קירות וגג', 'מוכן לחנוכה'];

/** "the square" → "בכיכר". */
const inName = (k: number) => {
  const d = district(k);
  const name = d.chapter ? CHAPTERS.find((c) => c.id === d.chapter)!.name : 'הרובע';
  return `ב${name.replace(/^ה/, '')}`;
};

/**
 * The main project: what is being built, how far it is, and where her stars go. She chooses
 * how much to put in each time; nothing is ever taken on its own, and what is in stays in.
 */
export function ProjectSheet({ onClose, onInvested, onOpened }: { onClose(): void; onInvested(amount: number): void; onOpened(title: string, land: boolean): void }) {
  const wallet = useWallet();
  const navigate = useNavigate();
  const j = wallet.journey;
  const p = j.active;
  const [busy, setBusy] = useState(false);

  if (!p) {
    return (
      <div className="build proj">
        <p className="build__chapter">המסע הושלם</p>
        <h2 className="build__name">העיר שלמה 🎉</h2>
        <p className="build__blurb">{gx('כל הפרויקטים בנויים. מכאן [את|אתה] [חופשייה|חופשי] לקשט, לשדרג ולהרחיב את העיר כמו שבא [לך|לך].')}</p>
        <SecondaryButton block onClick={onClose}>
          סגירה
        </SecondaryButton>
      </div>
    );
  }

  const choices = investChoices(j, wallet.stars);
  const short = p.build.kind === 'land' ? districtsShort(p.build.index, wallet.open, wallet.layout) : [];
  const itemId = p.build.kind === 'item' ? p.build.itemId : null;
  const put = async (n: number) => {
    if (busy) return;
    setBusy(true);
    const r = await wallet.invest(n);
    setBusy(false);
    if (r.ok) onInvested(r.amount);
  };

  return (
    <div className="build proj">
      <p className="build__chapter">
        פרק {j.chapterNo} · {j.chapter.name} · פרויקט {j.step} מתוך {j.steps}
      </p>
      <div className={`proj__art is-stage-${j.stage}`} aria-hidden="true">
        {itemId ? <IsoThumb id={itemId as never} size={112} /> : <span className="proj__land">🗺️</span>}
        {itemId && j.stage < 3 && <span className="proj__scaffold" />}
      </div>
      <h2 className="build__name">{p.title}</h2>
      <p className="build__blurb">
        {p.blurb}. {j.ready ? 'הכול מוכן.' : `עכשיו: ${STAGE[j.stage]}.`}
      </p>

      <div className="proj__meter" role="meter" aria-valuemin={0} aria-valuemax={p.cost} aria-valuenow={j.invested} aria-label={`${j.invested} מתוך ${p.cost} כוכבים`}>
        <span className="proj__bar">
          <span style={{ width: `${Math.round(j.share * 100)}%` }} />
          {[1, 2].map((k) => (
            <i key={k} style={{ insetInlineStart: `${(k / 3) * 100}%` }} />
          ))}
        </span>
        <b>
          {j.invested}/{p.cost} ★
        </b>
      </div>

      <dl className="proj__bal">
        <div>
          <dt>פנויים</dt>
          <dd>{wallet.stars} ★</dd>
        </div>
        <div>
          <dt>בפרויקט</dt>
          <dd>{j.invested} ★</dd>
        </div>
        <div>
          <dt>הרווחת עד היום</dt>
          <dd>{wallet.lifetime} ★</dd>
        </div>
      </dl>

      {j.ready ? (
        <PrimaryButton
          block
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await wallet.openProject();
            setBusy(false);
            if (ok) onOpened(p.title, p.build.kind === 'land');
          }}
        >
          ✂️ {p.build.kind === 'land' ? `לפתוח את ${j.chapter.name}` : `לחנוך את ${itemById(itemId!)?.name ?? p.title}`}
        </PrimaryButton>
      ) : short.length > 0 ? (
        <>
          <p className="build__blurb">{gx('לפני שפותחים רובע חדש, [בני|בנה] עוד קצת ברובעים שכבר פתוחים:')}</p>
          <ul className="land__need">
            {short.map((n) => (
              <li key={n.index}>
                <span>עוד {n.need - n.have} {inName(n.index)}</span>
                <span className="land__bar">
                  <span style={{ width: `${Math.round((n.have / n.need) * 100)}%` }} />
                </span>
                <b>
                  {n.have}/{n.need}
                </b>
              </li>
            ))}
          </ul>
          <PrimaryButton block onClick={() => (onClose(), navigate('/shop'))}>
            לקישוטים בחנות
          </PrimaryButton>
        </>
      ) : choices.length ? (
        <>
          <p className="proj__ask">כמה כוכבים להשקיע עכשיו?</p>
          <div className="proj__choices">
            {choices.map((n, i) => (
              <button key={n} className={`proj__chip ${i === choices.length - 1 ? 'is-all' : ''}`} disabled={busy} onClick={() => void put(n)}>
                {i === choices.length - 1 && n === j.remaining ? `להשלים · ${n} ★` : i === choices.length - 1 ? `הכול · ${n} ★` : `${n} ★`}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="build__blurb">{gx('אין כרגע כוכבים פנויים. כל פאזל [שתפתרי|שתפתור] מביא עוד.')}</p>
          <PrimaryButton block onClick={() => (onClose(), navigate('/games'))}>
            לשחק ולהרוויח כוכבים
          </PrimaryButton>
        </>
      )}
      <p className="proj__note">כוכבים שהושקעו נשארים בפרויקט. אפשר להוסיף מעט בכל פעם, מתי שרוצים.</p>
      <SecondaryButton block onClick={onClose} className="build__close">
        אחר כך
      </SecondaryButton>
    </div>
  );
}
