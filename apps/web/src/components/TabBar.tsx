import { BottomNavigation, IconCalendar, IconGrid, IconHome, IconUser, IconWorld } from '@krazy/ui';
import { NavLink } from 'react-router-dom';

const ITEMS = [
  { to: '/', label: 'בית', icon: <IconHome size={21} />, end: true },
  { to: '/games', label: 'משחקים', icon: <IconGrid size={21} /> },
  { to: '/world', label: 'העיר', icon: <IconWorld size={21} /> },
  { to: '/daily', label: 'יומי', icon: <IconCalendar size={21} /> },
  { to: '/profile', label: 'אני', icon: <IconUser size={21} /> },
];

export function TabBar() {
  return <BottomNavigation items={ITEMS} Link={NavLink} />;
}
