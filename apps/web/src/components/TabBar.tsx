import { BottomNavigation, IconGrid, IconHome } from '@krazy/ui';
import { NavLink } from 'react-router-dom';
import { useOnline, waitingFor } from '../online/account';

const IconFriends = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.4-3.8 3-6 6.5-6s6.1 2.2 6.5 6M16 4.8a3.4 3.4 0 010 6.4M18 14.4c2 .8 3.2 2.8 3.5 5.6" />
  </svg>
);

const IconClaw = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 3h16M12 3v5M9 8h6v3H9zM9 11l-3.5 4 1.5 4M15 11l3.5 4-1.5 4M12 11v3" />
  </svg>
);

const ITEMS = [
  { to: '/', label: 'בית', icon: <IconHome size={21} />, end: true },
  { to: '/games', label: 'משחקים', icon: <IconGrid size={21} /> },
  { to: '/arcade', label: 'האולם', icon: <IconClaw /> },
  { to: '/friends', label: 'חברים', icon: <IconFriends /> },
];

export function TabBar() {
  const waiting = waitingFor(useOnline().social);
  const items = ITEMS.map((i) =>
    i.to === '/friends' && waiting > 0
      ? {
          ...i,
          icon: (
            <span className="nav-badge">
              {i.icon}
              <b aria-label={`${waiting} מחכים לך`}>{waiting}</b>
            </span>
          ),
        }
      : i,
  );
  return <BottomNavigation items={items} Link={NavLink} />;
}
