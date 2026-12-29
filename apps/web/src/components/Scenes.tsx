import { SCENES, sceneItem } from '@krazy/economy';
import { sfx } from '../app/sound';
import { updateSettings, useSettings } from '../app/settings';
import { useWallet } from '../app/wallet';
import { Coins } from './Coin';
import { Sheet } from './Sheet';
import '../styles/scenes.css';

/** The view behind a board, when one was picked. It never touches the board itself. */
export function SceneBack() {
  const { scene } = useSettings();
  const { purchases } = useWallet();
  return scene && purchases.some((p) => p.itemId === sceneItem(scene)) ? <i className={`scene is-${scene}`} aria-hidden="true" /> : null;
}

/** All the views, as they look, to buy and to pick. */
export function ScenesSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const { scene } = useSettings();
  const wallet = useWallet();
  const mine = (id: string) => wallet.purchases.some((p) => p.itemId === sceneItem(id));
  const pick = async (id: string, price: number) => {
    if (id && !mine(id)) {
      if (!(await wallet.buyOnce(sceneItem(id), price)).ok) return;
      sfx.reveal('epic');
    }
    updateSettings({ scene: scene === id ? '' : id });
  };
  return (
    <Sheet open={open} onClose={onClose} label="נופים למשחקים">
      {open && (
        <div className="scenes">
          <h2>נוף מאחורי המשחק</h2>
          <p>
            קונים פעם אחת, ורואים אותו בכל משחק ובכל קרב. יש לך <Coins n={wallet.coins} />
          </p>
          <div>
            {SCENES.map((s) => (
              <button key={s.id} aria-pressed={scene === s.id} disabled={!mine(s.id) && wallet.coins < s.price} onClick={() => void pick(s.id, s.price)}>
                <i className={`scene is-${s.id}`} aria-hidden="true" />
                <b>{s.name}</b>
                <small>{scene === s.id ? 'בשימוש ✓' : mine(s.id) ? 'שלך, להפעיל' : wallet.coins < s.price ? <>חסרים <Coins n={s.price - wallet.coins} size={12} /></> : <Coins n={s.price} size={13} />}</small>
              </button>
            ))}
          </div>
          {scene && (
            <button className="k-btn k-btn--secondary" onClick={() => updateSettings({ scene: '' })}>
              לחזור לרקע הרגיל
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
