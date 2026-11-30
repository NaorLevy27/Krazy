import { Blob, Heart, Sparkle } from './decor';

/*
 * Puzzle illustrations: soft, flat, in the Krazy palette. Built as inline SVG so they stay
 * crisp on Retina, cost nothing to load, and work offline.
 */

const C = {
  choc: '#76564E',
  chocSoft: '#8C7068',
  rose: '#D99DA5',
  roseInk: '#B86E7B',
  blush: '#E9BFC2',
  blush100: '#F6DFE0',
  beige: '#EFE3DD',
  white: '#FFFFFF',
  line: '#EADBD4',
};

/** Featured-card art: a tilted mini sudoku on a blush blob, with a heart and sparkles. */
export function SudokuIllustration({ size = 150 }: { size?: number }) {
  const cells = ['1', '', '5', '', '3', '', '7', '', '9'];
  return (
    <svg width={size} height={size} viewBox="0 0 150 150" aria-hidden="true">
      <g transform="translate(2 6)">
        <Blob size={146} color={C.blush100} />
      </g>
      <g transform="translate(37 34) rotate(-7 38 40)">
        <rect x="2" y="5" width="76" height="76" rx="14" fill={C.rose} opacity="0.35" />
        <rect width="76" height="76" rx="14" fill={C.white} stroke={C.line} />
        <path d="M27.3 10v56M48.7 10v56M10 27.3h56M10 48.7h56" stroke={C.line} strokeWidth="1.5" strokeLinecap="round" />
        <rect x="29" y="29" width="18" height="18" rx="5" fill={C.blush100} />
        {cells.map((v, i) =>
          v ? (
            <text
              key={i}
              x={17 + (i % 3) * 21.3}
              y={24.5 + Math.floor(i / 3) * 21.3}
              textAnchor="middle"
              fontFamily="Nunito Variable, Rubik Variable, sans-serif"
              fontWeight={i === 4 ? 800 : 700}
              fontSize="14"
              fill={i === 4 ? C.roseInk : C.choc}
            >
              {v}
            </text>
          ) : null,
        )}
      </g>
      <g transform="translate(103 22) rotate(12)">
        <Heart size={26} color={C.roseInk} filled />
      </g>
      <g transform="translate(20 104)">
        <Sparkle size={14} color={C.rose} />
      </g>
      <g transform="translate(118 112)">
        <Sparkle size={10} color={C.blush} />
      </g>
    </svg>
  );
}

export type CategoryArt = 'challenges' | 'logic' | 'spatial' | 'words' | 'numbers' | 'geography' | 'memory';

/** Small square art for category cards. */
export function CategoryIllustration({ category, size = 56 }: { category: CategoryArt; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true">
      {category === 'challenges' && (
        <g>
          <rect x="14" y="7" width="28" height="42" rx="7" fill={C.blush} />
          <rect x="18.5" y="11.5" width="19" height="33" rx="4.5" fill={C.white} stroke={C.rose} strokeWidth="1.8" />
          <circle cx="32" cy="29" r="2.6" fill={C.choc} />
          <path d="M32 30.5v4" stroke={C.choc} strokeWidth="2.2" strokeLinecap="round" />
          <g transform="translate(40 7)">
            <Sparkle size={10} color={C.roseInk} />
          </g>
        </g>
      )}
      {category === 'geography' && (
        <g>
          <circle cx="28" cy="28" r="19" fill={C.white} stroke={C.rose} strokeWidth="2" />
          <path d="M16 22c4-2 7 1 9 4s0 6 3 8 6 0 8 3M30 12c-1 4 2 6 5 6s6 2 6 5" fill="none" stroke={C.choc} strokeWidth="2" strokeLinecap="round" />
          <path d="M9 28h38M28 9c-6 6-6 32 0 38M28 9c6 6 6 32 0 38" fill="none" stroke={C.blush} strokeWidth="1.3" />
          <circle cx="40" cy="16" r="4" fill={C.rose} />
        </g>
      )}
      {category === 'logic' && (
        <g>
          <rect x="8" y="8" width="40" height="40" rx="10" fill={C.white} stroke={C.line} strokeWidth="1.5" />
          <path d="M21.3 12v32M34.7 12v32M12 21.3h32M12 34.7h32" stroke={C.line} strokeWidth="1.5" strokeLinecap="round" />
          <rect x="23" y="23" width="10" height="10" rx="3" fill={C.rose} />
          <rect x="36.5" y="9.6" width="10" height="10" rx="3" fill={C.blush} />
          <rect x="9.6" y="36.5" width="10" height="10" rx="3" fill={C.blush} />
        </g>
      )}
      {category === 'spatial' && (
        <g>
          <rect x="7" y="14" width="22" height="22" rx="7" fill={C.blush} />
          <rect x="20" y="22" width="22" height="22" rx="7" fill={C.white} stroke={C.rose} strokeWidth="2" />
          <circle cx="43" cy="13" r="6" fill={C.rose} />
        </g>
      )}
      {category === 'words' && (
        <g>
          <rect x="6" y="15" width="20" height="24" rx="6" fill={C.white} stroke={C.line} strokeWidth="1.5" transform="rotate(-8 16 27)" />
          <rect x="24" y="12" width="24" height="28" rx="7" fill={C.blush} />
          <text x="36" y="32.5" textAnchor="middle" fontFamily="Rubik Variable, sans-serif" fontWeight="600" fontSize="17" fill={C.choc}>
            א
          </text>
          <text x="15.5" y="32" textAnchor="middle" fontFamily="Rubik Variable, sans-serif" fontWeight="600" fontSize="12" fill={C.chocSoft} transform="rotate(-8 16 27)">
            ב
          </text>
        </g>
      )}
      {category === 'numbers' && (
        <g>
          <rect x="9" y="9" width="38" height="38" rx="12" fill={C.white} stroke={C.line} strokeWidth="1.5" transform="rotate(6 28 28)" />
          <circle cx="20" cy="20" r="3.6" fill={C.choc} />
          <circle cx="28" cy="28" r="3.6" fill={C.rose} />
          <circle cx="36" cy="36" r="3.6" fill={C.choc} />
          <circle cx="36" cy="20" r="3.6" fill={C.blush} />
          <circle cx="20" cy="36" r="3.6" fill={C.blush} />
        </g>
      )}
      {category === 'memory' && (
        <g>
          <rect x="8" y="12" width="24" height="32" rx="7" fill={C.blush} transform="rotate(-10 20 28)" />
          <rect x="24" y="10" width="24" height="32" rx="7" fill={C.white} stroke={C.rose} strokeWidth="2" transform="rotate(8 36 26)" />
          <g transform="translate(28.5 18) rotate(8)">
            <Heart size={16} color={C.roseInk} filled />
          </g>
        </g>
      )}
    </svg>
  );
}

/** Reward art: a star wrapped with a small bow. */
export function RewardIllustration({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="34" r="24" fill={C.blush100} />
      <path
        d="M32 15.5l5 10.6 11.5 1.5-8.4 8 2.1 11.4L32 41.4 21.8 47l2.1-11.4-8.4-8L27 26.1z"
        fill={C.white}
        stroke={C.rose}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32.5" r="3" fill={C.rose} />
      <g transform="translate(46 8)">
        <Sparkle size={11} color={C.roseInk} />
      </g>
      <g transform="translate(9 44)">
        <Sparkle size={8} color={C.rose} />
      </g>
    </svg>
  );
}
