import { FURNITURE, furnId, furnitureOwned, PLUSH_PREFIX, PRIZES, WALLS } from '@krazy/economy';
import { IconBack, IconStar, PixelRoom, roomFloor } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { AvatarArt } from '../world/AvatarArt';

const KEY = 'krazy.house.wall';

/** Her home: one room in the city's style. Furniture is bought once and has its own spot. */
export function House() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar();
  const owned = useMemo(() => furnitureOwned(wallet.purchases), [wallet.purchases]);
  const [wall, setWall] = useState<string>(() => localStorage.getItem(KEY) ?? WALLS[0]);
  const [trophies, setTrophies] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    void loadAchievements().then((all) => setTrophies(all.filter((a) => a.done).map((a) => a.achievement.icon)));
  }, []);
  const has = (id: string) => owned.has(id);
  // Plushies won at the arcade sit on the floor by the wall.
  const plush = PRIZES.filter((p) => p.kind === 'plush' && wallet.owned.has(`${PLUSH_PREFIX}${p.gives}`)).map((p) => p.emoji);

  const buy = async (id: string, price: number) => {
    setNote(null);
    const r = await wallet.buyOnce(furnId(id), price);
    if (!r.ok && r.reason === 'stars') setNote(`חסרים ${r.missing} ★`);
  };
  const paint = (c: string) => {
    setWall(c);
    localStorage.setItem(KEY, c);
  };

  return (
    <div className="page house">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">הבית שלי</h1>
        <WalletStars />
      </header>

      <div className="house__room">
        <svg viewBox="-160 -173 320 290" role="img" aria-label="החדר">
          <PixelRoom x={-160} y={-150} wall={wall} has={owned} trophies={trophies.length} plush={plush.length} />
          {/* her, in the middle of the room */}
          <g transform={`translate(${-160 + roomFloor(0.55, 0.42)[0] * 2} ${-150 + roomFloor(0.55, 0.42)[1] * 2}) scale(1.25)`}>
            <AvatarArt a={avatar} />
          </g>
        </svg>
      </div>

      <div className="me__panel">
        <h3 className="shop-kind__name">צבע הקירות</h3>
        <div className="me__swatches">
          {WALLS.map((c, i) => (
            <button key={c} className={wall === c ? 'is-on' : ''} style={{ background: c }} onClick={() => paint(c)} aria-label={`קיר ${['ורוד', 'ירוק', 'תכלת', 'שמנת'][i]}`} aria-pressed={wall === c} />
          ))}
        </div>
        <h3 className="shop-kind__name">רהיטים · {owned.size} מתוך {FURNITURE.filter((f) => !f.arcade || has(f.id)).length}</h3>
        <div className="house__list">
          {FURNITURE.filter((f) => !f.arcade || has(f.id)).map((f) => (
            <button key={f.id} className={`house__item ${has(f.id) ? 'is-owned' : ''}`} disabled={has(f.id)} onClick={() => void buy(f.id, f.price)}>
              <span>{f.name}</span>
              <small>
                {has(f.id) ? (
                  'בבית ✓'
                ) : (
                  <>
                    <IconStar size={11} /> {f.price}
                  </>
                )}
              </small>
            </button>
          ))}
        </div>
        {note && <p className="settings__note">{note}</p>}
        <p className="house__note">על המדף עומדים ההישגים שפתחת. כל הישג חדש מוסיף שם משהו.</p>
      </div>
    </div>
  );
}
