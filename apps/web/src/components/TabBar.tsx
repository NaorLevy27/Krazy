import { BottomNavigation, IconGrid, IconHome, IconUser, IconWorld } from '@krazy/ui';
import { NavLink } from 'react-router-dom';

const IconFriends = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.4-3.8 3-6 6.5-6s6.1 2.2 6.5 6M16 4.8a3.4 3.4 0 010 6.4M18 14.4c2 .8 3.2 2.8 3.5 5.6" />
  </svg>
);

const ITEMS = [
  { to: '/', label: 'בית', icon: <IconHome size={21} />, end: true },
  { to: '/games', label: 'משחקים', icon: <IconGrid size={21} /> },
  { to: '/world', label: 'העיר', icon: <IconWorld size={21} /> },
  { to: '/friends', label: 'חברים', icon: <IconFriends /> },
  { to: '/profile', label: 'אני', icon: <IconUser size={21} /> },
];

export function TabBar() {
  return <BottomNavigation items={ITEMS} Link={NavLink} />;
}
