import { canUpgrade, itemById, MAX_LEVEL, STAGES, upgradePrice } from '@krazy/economy';
import { IconStar } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';

/** What a tapped building is, how far it is upgraded, and the next upgrade. */
export function BuildingCard({ placementId, itemId, onSay }: { placementId: string; itemId: string; onSay(text: string): void }) {
  const wallet = useWallet();
  const navigate = useNavigate();
  const item = itemById(itemId);
  const [busy, setBusy] = useState(false);
  if (!item) return null;
  const level = wallet.levels.get(placementId) ?? 1;
  const upgradable = canUpgrade(item);
  const next = level + 1;
  const price = next <= MAX_LEVEL ? upgradePrice(item, next) : 0;

  const buy = async () => {
    setBusy(true);
    const r = await wallet.upgrade(placementId);
    setBusy(false);
    if (r.ok) onSay(`${item.name}: ${STAGES[next - 1]!.adds}`);
    else if (r.reason === 'stars') onSay(`חסרים ${r.missing} ★ לשדרוג`);
  };

  return (
    <div className="bcard">
      <p className="bcard__blurb">{item.blurb}</p>
      {item.visit && (
        <button className="bcard__visit" onClick={() => navigate(item.visit === 'observatory' ? '/progress' : `/${item.visit}`)}>
          {item.visit === 'arcade' ? '🕹️ להיכנס למכון' : item.visit === 'museum' ? '🖼️ להיכנס למוזיאון' : '🔭 להסתכל בטלסקופ'}
        </button>
      )}
      {upgradable && (
        <>
          <div className="bcard__level" aria-label={`שלב ${level} מתוך ${MAX_LEVEL}`}>
            {Array.from({ length: MAX_LEVEL }, (_, i) => (
              <i key={i} className={i < level ? 'is-on' : ''} />
            ))}
            <span>{STAGES[level - 1]!.name}</span>
          </div>
          {next <= MAX_LEVEL ? (
            <button className="bcard__up" onClick={() => void buy()} disabled={busy}>
              <span>
                <b>לשדרג: {STAGES[next - 1]!.name}</b>
                <small>{STAGES[next - 1]!.adds}</small>
              </span>
              <span className={`bcard__price ${wallet.stars >= price ? 'is-ok' : ''}`}>
                <IconStar size={13} />
                {price}
              </span>
            </button>
          ) : (
            <p className="bcard__max">בשלב הגבוה ביותר ✨</p>
          )}
        </>
      )}
    </div>
  );
}
