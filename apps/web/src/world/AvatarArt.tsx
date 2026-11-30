import type { Avatar } from '@krazy/economy';
import type { PixelLook } from '@krazy/ui';

const INK = '#5E423B';
const TOPS: Record<string, string> = { 'tee-rose': '#E9A3AE', 'tee-sage': '#9DBE9A', 'tee-sea': '#9CC3D3', 'tee-cream': '#FBF4EC', stripes: '#FBF4EC', hoodie: '#B9A3D6', dress: '#E9A3AE', overalls: '#8FAFCB' };

/** The character as the city's pixel people see her: same hair, skin and clothes. */
export function lookOf(a: Avatar, mayor = false): PixelLook {
  const cut = a.top === 'dress' || a.top === 'stripes' || a.top === 'hoodie' || a.top === 'overalls' ? a.top : 'tee';
  return { skin: a.skin, hair: a.hairColor, style: a.hair, top: TOPS[a.top] ?? '#E9A3AE', cut, hat: a.hat, glasses: a.glasses, mayor };
}

/**
 * The player's character, drawn in the city's hand: soft outline, flat colour, a little
 * blush. Origin at the feet; about 64 units tall. Used big in the wardrobe, small on the map.
 */
/** `mayor`: she runs this town, so by default she wears the sash and the chain of office. */
export function AvatarArt({ a, cheer = false, mayor = true, wave = false, sit = false }: { a: Avatar; cheer?: boolean; mayor?: boolean; wave?: boolean; sit?: boolean }) {
  const shirt = TOPS[a.top] ?? '#E9A3AE';
  const s = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <g className={cheer ? 'avatar is-cheer' : 'avatar'}>
      {!sit && <ellipse cx={0} cy={0} rx={13} ry={4} fill="rgba(94,66,59,0.2)" />}
      {/* legs and shoes; sitting on an edge they hang down over it, swinging a little */}
      <g className={sit ? 'avatar__legs is-sit' : 'avatar__legs'}>
        <path d={sit ? 'M-4.5 -14l-1 12M4.5 -14l1 12' : 'M-4.5 -14v12M4.5 -14v12'} stroke={a.top === 'overalls' ? '#8FAFCB' : '#76564E'} strokeWidth={5} strokeLinecap="round" />
        <path d={sit ? 'M-9 -1.5h6M3 -1.5h6' : 'M-8 -1.5h6M2 -1.5h6'} stroke="#4B3631" strokeWidth={3.2} strokeLinecap="round" />
      </g>
      {/* arms */}
      <g className="avatar__arms">
        <path d={cheer ? 'M-9 -32l-8 -12' : 'M-9 -32l-4 12'} stroke={a.skin} strokeWidth={4.2} strokeLinecap="round" />
        <path className={wave ? 'avatar__wave' : undefined} d={cheer || wave ? 'M9 -32l8 -12' : 'M9 -32l4 12'} stroke={a.skin} strokeWidth={4.2} strokeLinecap="round" />
      </g>
      {/* body */}
      {a.top === 'dress' ? (
        <path d="M-8 -36h16l6 24h-28z" fill={shirt} {...s} />
      ) : (
        <rect x={-9.5} y={-37} width={19} height={24} rx={6} fill={shirt} {...s} />
      )}
      {a.top === 'stripes' && <path d="M-9 -30h18M-9 -24h18M-9 -18h18" stroke="#E9A3AE" strokeWidth={2.4} />}
      {a.top === 'hoodie' && <path d="M-6 -36c0 6 12 6 12 0M-2 -30v5M2 -30v5" fill="none" {...s} strokeWidth={1.1} />}
      {a.top === 'overalls' && <path d="M-6 -30h12v12h-12zM-6 -30l-2 -6M6 -30l2 -6" fill="#8FAFCB" {...s} strokeWidth={1.1} />}
      {a.extra === 'scarf' && <path d="M-8 -38c4 3 12 3 16 0v4c-4 3-12 3-16 0zM4 -35v10l4 -1v-9" fill="#D98C99" {...s} strokeWidth={1.1} />}
      {a.extra === 'bag' && (
        <g>
          <path d="M-8 -37l15 20" stroke="#A9806C" strokeWidth={1.6} />
          <rect x={4} y={-20} width={9} height={8} rx={2} fill="#C9A48F" {...s} strokeWidth={1.1} />
        </g>
      )}
      {mayor && (
        <g aria-hidden="true">
          {/* the mayor's sash, shoulder to hip, and a little medal */}
          <path d="M-8 -36l3 -1l13 21l-3 2z" fill="#F0CF8E" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
          <path d="M-6.4 -35.6l12.6 20.6" stroke="#E9A3AE" strokeWidth={0.9} />
          <circle cx={4} cy={-21} r={2.6} fill="#E8B74E" stroke={INK} strokeWidth={0.8} />
        </g>
      )}
      {/* head */}
      <g className="avatar__head">
        {a.hair === 'long' && <path d="M-11 -50c0 -12 22 -12 22 0v14c-3 2-19 2-22 0z" fill={a.hairColor} />}
        {a.hair === 'curly' && (
          <g fill={a.hairColor}>
            {[-10, -5, 0, 5, 10].map((x) => (
              <circle key={x} cx={x} cy={-56 + Math.abs(x) * 0.25} r={5.2} />
            ))}
            <circle cx={-11} cy={-48} r={4.5} />
            <circle cx={11} cy={-48} r={4.5} />
          </g>
        )}
        <circle cx={0} cy={-49} r={10} fill={a.skin} {...s} />
        {a.hair === 'short' && <path d="M-10 -50c0 -12 20 -12 20 0c-4 -4 -9 -6 -15 -3c-2 1-4 2-5 3z" fill={a.hairColor} {...s} strokeWidth={1.1} />}
        {a.hair === 'long' && <path d="M-10 -50c0 -12 20 -12 20 0c-5 -5 -13 -6 -20 0z" fill={a.hairColor} {...s} strokeWidth={1.1} />}
        {a.hair === 'bun' && (
          <g>
            <circle cx={0} cy={-62} r={5.5} fill={a.hairColor} {...s} strokeWidth={1.1} />
            <path d="M-10 -50c0 -12 20 -12 20 0c-5 -4 -15 -4 -20 0z" fill={a.hairColor} {...s} strokeWidth={1.1} />
          </g>
        )}
        {a.hair === 'curly' && <path d="M-9 -52c3 -5 15 -5 18 0" fill="none" stroke={a.hairColor} strokeWidth={3} />}
        {/* face */}
        <circle cx={-3.6} cy={-48} r={1.3} fill={INK} />
        <circle cx={3.6} cy={-48} r={1.3} fill={INK} />
        <path d={cheer ? 'M-3 -44c1.5 2.5 4.5 2.5 6 0z' : 'M-2.6 -44c1.5 1.6 3.7 1.6 5.2 0'} fill={cheer ? '#B86E7B' : 'none'} stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
        <circle cx={-6.5} cy={-45} r={1.8} fill="#E9A3AE" opacity={0.7} />
        <circle cx={6.5} cy={-45} r={1.8} fill="#E9A3AE" opacity={0.7} />
        {a.glasses === 'round' && <path d="M-7.4 -48a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0M1.8 -48a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0M-1.8 -48h3.6" fill="none" stroke={INK} strokeWidth={0.9} />}
        {a.glasses === 'sun' && <path d="M-8 -50h6.5v3.4a2 2 0 0 1 -6.5 0zM1.5 -50h6.5v3.4a2 2 0 0 1 -6.5 0zM-1.5 -49.5h3" fill="#3B2A25" stroke={INK} strokeWidth={0.9} />}
        {a.extra === 'flower' && (
          <g transform="translate(-8 -57)">
            {[0, 72, 144, 216, 288].map((r) => (
              <circle key={r} cx={Math.cos((r * Math.PI) / 180) * 2.4} cy={Math.sin((r * Math.PI) / 180) * 2.4} r={1.8} fill="#F3D88E" />
            ))}
            <circle r={1.3} fill="#D98C99" />
          </g>
        )}
        {a.hat === 'cap' && <path d="M-10 -53c0 -10 20 -10 20 0zM8 -54h8v2.5h-8z" fill="#D98C99" {...s} strokeWidth={1.1} />}
        {a.hat === 'beanie' && (
          <g>
            <path d="M-10.5 -52c0 -13 21 -13 21 0z" fill="#8FAFCB" {...s} strokeWidth={1.1} />
            <rect x={-11} y={-54} width={22} height={4} rx={2} fill="#B6CCE0" {...s} strokeWidth={1} />
            <circle cx={0} cy={-64} r={2.6} fill="#FBF4EC" {...s} strokeWidth={0.9} />
          </g>
        )}
        {a.hat === 'straw' && (
          <g>
            <ellipse cx={0} cy={-55} rx={16} ry={3.6} fill="#E8CB8E" {...s} strokeWidth={1.1} />
            <path d="M-8 -55c0 -9 16 -9 16 0z" fill="#E8CB8E" {...s} strokeWidth={1.1} />
            <path d="M-8 -56.5h16" stroke="#D98C99" strokeWidth={2} />
          </g>
        )}
        {a.hat === 'headphones' && (
          <g>
            <path d="M-11 -50a11 11 0 0 1 22 0" fill="none" stroke="#5E423B" strokeWidth={2.6} />
            <rect x={-13.5} y={-52} width={5} height={9} rx={2.4} fill="#E9A3AE" {...s} strokeWidth={1} />
            <rect x={8.5} y={-52} width={5} height={9} rx={2.4} fill="#E9A3AE" {...s} strokeWidth={1} />
          </g>
        )}
        {a.glasses === 'star-glasses' && (
          <g fill="#F0CF8E" stroke={INK} strokeWidth={0.8} strokeLinejoin="round">
            <path d="M-4.6 -52l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" />
            <path d="M4.6 -52l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" />
          </g>
        )}
        {a.hat === 'crown' && <path d="M-8 -57l2 -9 4 5 2 -7 2 7 4 -5 2 9z" fill="#F0CF8E" {...s} strokeWidth={1.1} />}
      </g>
    </g>
  );
}
