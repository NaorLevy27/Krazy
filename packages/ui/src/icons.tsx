import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const Svg = ({ size = 24, children, ...rest }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...rest}
  >
    {children}
  </svg>
);

/** Points right: "back" in a right-to-left layout. */
export const IconBack = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);

export const IconChevron = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 6l-6 6 6 6" />
  </Svg>
);

export const IconUndo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 010 11H11" />
  </Svg>
);

export const IconEraser = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 20H9.5L4.6 15.1a2 2 0 010-2.8L13 3.9a2 2 0 012.8 0l4.3 4.3a2 2 0 010 2.8L11 20" />
    <path d="M8.5 9.5l6 6" />
  </Svg>
);

export const IconPencil = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z" />
    <path d="M13.5 6.5l4 4" />
  </Svg>
);

export const IconBulb = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 18h6" />
    <path d="M10 21h4" />
    <path d="M12 3a6 6 0 00-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0012 3z" />
  </Svg>
);

export const IconHome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1v-9.5z" />
  </Svg>
);

export const IconGrid = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="7" height="7" rx="1.5" />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" />
  </Svg>
);

export const IconTrophy = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 21h8" />
    <path d="M12 17v4" />
    <path d="M7 4h10v5a5 5 0 01-10 0V4z" />
    <path d="M17 6h2.5a.5.5 0 01.5.5V8a3 3 0 01-3 3" />
    <path d="M7 6H4.5a.5.5 0 00-.5.5V8a3 3 0 003 3" />
  </Svg>
);

export const IconShare = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v12" />
    <path d="M8 7l4-4 4 4" />
    <path d="M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" />
  </Svg>
);

export const IconCheck = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const IconPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6v12" />
    <path d="M15 6v12" />
  </Svg>
);

/** Rounded five-point star. Filled variant reads as "earned". */
export const IconStar = ({ filled = true, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p} strokeWidth={1.6}>
    <path
      d="M12 3.6l2.5 5.2 5.6.8-4 3.9 1 5.6L12 16.4l-5.1 2.7 1-5.6-4-3.9 5.6-.8z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Svg>
);

export const IconPlay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M16.5 12L8.5 17V7z" fill="currentColor" />
  </Svg>
);

/** A little house with a heart: the world tab. */
export const IconWorld = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 11l8-6.5 8 6.5" />
    <path d="M6 9.5V20h12V9.5" />
    <path d="M12 17.2c-1.9-1.3-3-2.3-3-3.6a1.6 1.6 0 013-.8 1.6 1.6 0 013 .8c0 1.3-1.1 2.3-3 3.6z" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconLock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="3" />
    <path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" />
  </Svg>
);

export const IconShop = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9l1.5-4.5h13L20 9" />
    <path d="M4 9h16v1.5a2.7 2.7 0 01-5.3 0 2.7 2.7 0 01-5.4 0 2.7 2.7 0 01-5.3 0z" />
    <path d="M5.5 13v7h13v-7" />
    <path d="M10 20v-4h4v4" />
  </Svg>
);

export const IconHelp = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.7" />
    <path d="M12 17.2h.01" strokeWidth={2.4} />
  </Svg>
);

export const IconCalendar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="5.5" width="16" height="14.5" rx="3" />
    <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    <circle cx="12" cy="15" r="1.4" />
  </Svg>
);

export const IconUser = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.8 20a7.2 7.2 0 0114.4 0" />
  </Svg>
);

export const IconGear = (p: IconProps) => (
  <Svg strokeWidth={1.9} {...p}>
    <path d="M10.3 5.0L10.4 2.1L13.6 2.1L13.7 5.0L15.7 5.8L17.9 3.9L20.1 6.1L18.2 8.3L19.0 10.3L21.9 10.4L21.9 13.6L19.0 13.7L18.2 15.7L20.1 17.9L17.9 20.1L15.7 18.2L13.7 19.0L13.6 21.9L10.4 21.9L10.3 19.0L8.3 18.2L6.1 20.1L3.9 17.9L5.8 15.7L5.0 13.7L2.1 13.6L2.1 10.4L5.0 10.3L5.8 8.3L3.9 6.1L6.1 3.9L8.3 5.8z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const IconPin = (p: IconProps) => (
  <Svg strokeWidth={1.9} {...p}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Svg>
);

export const IconExpand = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Svg>
);
