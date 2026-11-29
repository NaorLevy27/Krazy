import { FURNITURE, furnId, furnitureOwned, PLUSH_PREFIX, PRIZES, WALLS } from '@krazy/economy';
import { IconBack, IconStar } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { AvatarArt } from '../world/AvatarArt';

const INK = '#76564E';
const s = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
type P = readonly [number, number];
const pts = (...p: P[]) => p.map((q) => q.join(',')).join(' ');

/* The room in the city's own projection: floor point (a, b) along the right and left walls. */
const floor = (a: number, b: number): P => [150 * a - 150 * b, -20 + 75 * a + 75 * b];
const leftWall = (u: number, v: number): P => [-150 + 150 * u, 55 - 75 * u - v];
const rightWall = (u: number, v: number): P => [150 * u, -20 + 75 * u - v];

function box(a0: number, a1: number, b0: number, b1: number, h: number, top: string, side: string, front: string) {
  const up = (p: P): P => [p[0], p[1] - h];
  const A = floor(a0, b1), B = floor(a1, b1), C = floor(a1, b0), D = floor(a0, b0);
  return (
    <g>
      <polygon points={pts(A, B, up(B), up(A))} fill={front} {...s} />
      <polygon points={pts(B, C, up(C), up(B))} fill={side} {...s} />
      <polygon points={pts(up(A), up(B), up(C), up(D))} fill={top} {...s} />
    </g>
  );
}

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

  const wallDark = '#E8D2CC';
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
        <svg viewBox="-160 -150 320 290" role="img" aria-label="החדר">
          {/* walls and floor */}
          <polygon points={pts(leftWall(0, 0), leftWall(1, 0), leftWall(1, 110), leftWall(0, 110))} fill={wall} {...s} />
          <polygon points={pts(rightWall(0, 0), rightWall(1, 0), rightWall(1, 110), rightWall(0, 110))} fill={wall} {...s} style={{ filter: 'brightness(0.95)' }} />
          <polygon points={pts(floor(0, 0), floor(1, 0), floor(1, 1), floor(0, 1))} fill="#E9D5C3" {...s} />
          {[0.25, 0.5, 0.75].map((t) => (
            <path key={t} d={`M${floor(t, 0).join(' ')}L${floor(t, 1).join(' ')}`} stroke="#D9C1AD" strokeWidth={1} />
          ))}
          <path d={`M${leftWall(0, 14).join(' ')}L${leftWall(1, 14).join(' ')}L${rightWall(1, 14).join(' ')}`} fill="none" stroke={wallDark} strokeWidth={3} />

          {/* the trophy shelf: her achievements */}
          <polygon points={pts(leftWall(0.12, 78), leftWall(0.5, 78), leftWall(0.5, 74), leftWall(0.12, 74))} fill="#C9A48F" {...s} />
          {trophies.slice(0, 6).map((icon, i) => {
            const [x, y] = leftWall(0.15 + i * 0.06, 80);
            return (
              <text key={i} x={x} y={y} fontSize={13} textAnchor="middle">
                {icon}
              </text>
            );
          })}
          {trophies.length === 0 && (
            <text x={leftWall(0.31, 84)[0]} y={leftWall(0.31, 84)[1]} fontSize={8} textAnchor="middle" fill={INK} opacity={0.6}>
              כאן יעמדו ההישגים
            </text>
          )}

          {has('picture') && (
            <g>
              <polygon points={pts(leftWall(0.58, 40), leftWall(0.82, 40), leftWall(0.82, 70), leftWall(0.58, 70))} fill="#FBF4EC" {...s} />
              <polygon points={pts(leftWall(0.62, 45), leftWall(0.78, 45), leftWall(0.78, 65), leftWall(0.62, 65))} fill="#BFDCCB" stroke="none" />
              <circle cx={leftWall(0.72, 60)[0]} cy={leftWall(0.72, 60)[1]} r={3} fill="#F0CF8E" />
            </g>
          )}
          {has('window') && (
            <g>
              <polygon points={pts(rightWall(0.2, 35), rightWall(0.5, 35), rightWall(0.5, 85), rightWall(0.2, 85))} fill="#CFE6EE" {...s} />
              <path d={`M${rightWall(0.35, 35).join(' ')}L${rightWall(0.35, 85).join(' ')}M${rightWall(0.2, 60).join(' ')}L${rightWall(0.5, 60).join(' ')}`} stroke="#FFFFFF" strokeWidth={2} />
              <polygon points={pts(rightWall(0.15, 30), rightWall(0.24, 30), rightWall(0.22, 90), rightWall(0.15, 90))} fill="#E9A3AE" {...s} />
              <polygon points={pts(rightWall(0.46, 30), rightWall(0.55, 30), rightWall(0.55, 90), rightWall(0.48, 90))} fill="#E9A3AE" {...s} />
            </g>
          )}
          {has('bookcase') && (
            <g>
              {box(0.04, 0.16, 0.62, 0.92, 78, '#D8B9A6', '#B98F7A', '#C9A48F')}
              {[20, 40, 60].map((h) => (
                <path key={h} d={`M${floor(0.16, 0.62)[0]} ${floor(0.16, 0.62)[1] - h}L${floor(0.16, 0.92)[0]} ${floor(0.16, 0.92)[1] - h}`} stroke={INK} strokeWidth={1} />
              ))}
              {[0.66, 0.72, 0.8, 0.86].map((b, i) => (
                <rect key={b} x={floor(0.16, b)[0] - 2} y={floor(0.16, b)[1] - 18 - (i % 2) * 20} width={4} height={14} fill={['#E9A3AE', '#9DBE9A', '#8FAFCB', '#F0CF8E'][i]} />
              ))}
            </g>
          )}
          {has('rug') && <polygon points={pts(floor(0.32, 0.36), floor(0.72, 0.36), floor(0.72, 0.74), floor(0.32, 0.74))} fill="#E9A3AE" opacity={0.75} {...s} />}
          {has('sofa') && (
            <g>
              {box(0.36, 0.78, 0.05, 0.2, 34, '#C7B3DE', '#A993C8', '#B9A3D6')}
              {box(0.36, 0.78, 0.18, 0.3, 16, '#D8C9EA', '#A993C8', '#C7B3DE')}
            </g>
          )}
          {has('table') && box(0.46, 0.6, 0.48, 0.62, 14, '#D8B9A6', '#B98F7A', '#C9A48F')}
          {has('lamp') && (
            <g>
              <path d={`M${floor(0.88, 0.12)[0]} ${floor(0.88, 0.12)[1]}v-66`} stroke={INK} strokeWidth={2} />
              <polygon points={pts([floor(0.88, 0.12)[0] - 12, floor(0.88, 0.12)[1] - 64], [floor(0.88, 0.12)[0] + 12, floor(0.88, 0.12)[1] - 64], [floor(0.88, 0.12)[0] + 7, floor(0.88, 0.12)[1] - 80], [floor(0.88, 0.12)[0] - 7, floor(0.88, 0.12)[1] - 80])} fill="#F3D88E" {...s} />
              <circle cx={floor(0.88, 0.12)[0]} cy={floor(0.88, 0.12)[1] - 58} r={20} fill="#F0CF8E" opacity={0.25} />
            </g>
          )}
          {has('plant') && (
            <g transform={`translate(${floor(0.1, 0.1).join(' ')})`}>
              <path d="M-8 0h16l-3 -14h-10z" fill="#C9A48F" {...s} />
              <ellipse cx={-6} cy={-22} rx={6} ry={10} fill="#9DBE9A" {...s} transform="rotate(-20 -6 -22)" />
              <ellipse cx={6} cy={-24} rx={6} ry={11} fill="#A9C79F" {...s} transform="rotate(18 6 -24)" />
              <ellipse cx={0} cy={-30} rx={5} ry={10} fill="#9DBE9A" {...s} />
            </g>
          )}

          {has('arcade') && (
            <g>
              {box(0.82, 0.96, 0.66, 0.84, 70, '#C7B3DE', '#A993C8', '#B9A3D6')}
              <polygon points={pts([floor(0.82, 0.84)[0] + 4, floor(0.82, 0.84)[1] - 60], [floor(0.96, 0.84)[0] - 4, floor(0.96, 0.84)[1] - 60], [floor(0.96, 0.84)[0] - 4, floor(0.96, 0.84)[1] - 40], [floor(0.82, 0.84)[0] + 4, floor(0.82, 0.84)[1] - 40])} fill="#5E423B" />
              <circle cx={floor(0.89, 0.84)[0]} cy={floor(0.89, 0.84)[1] - 30} r={3} fill="#E9A3AE" />
            </g>
          )}
          {plush.map((emoji, i) => {
            const [x, y] = floor(0.12 + i * 0.07, 0.5);
            return (
              <text key={emoji} x={x} y={y} fontSize={20} textAnchor="middle">
                {emoji}
              </text>
            );
          })}

          {/* her, in the middle of the room */}
          <g transform={`translate(${floor(0.55, 0.42)[0]} ${floor(0.55, 0.42)[1] + 6}) scale(1.25)`}>
            <AvatarArt a={avatar} />
          </g>
          {has('cat') && (
            <g transform={`translate(${floor(0.7, 0.62)[0]} ${floor(0.7, 0.62)[1]})`}>
              <ellipse cx={0} cy={-6} rx={13} ry={7} fill="#F0B98C" {...s} />
              <circle cx={10} cy={-12} r={6} fill="#F0B98C" {...s} />
              <path d="M6 -16l1 -5 3 3M12 -17l2 -4 1 5" fill="#F0B98C" {...s} strokeWidth={1} />
              <path d="M-13 -6c-6 0-6 -8 -2 -9" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
            </g>
          )}
        </svg>
      </div>

      <div className="me__panel">
        <h3 className="shop-kind__name">צבע הקירות</h3>
        <div className="me__swatches">
          {WALLS.map((c) => (
            <button key={c} className={wall === c ? 'is-on' : ''} style={{ background: c }} onClick={() => paint(c)} aria-label="צבע קיר" />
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
