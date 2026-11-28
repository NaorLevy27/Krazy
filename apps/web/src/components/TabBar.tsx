import { BottomNavigation, IconGrid, IconHome, IconWorld } from '@krazy/ui';
import { NavLink } from 'react-router-dom';

const ITEMS = [
  { to: '/', label: 'היום', icon: <IconHome size={20} />, end: true },
  { to: '/games', label: 'משחקים', icon: <IconGrid size={20} /> },
  { to: '/world', label: 'העולם', icon: <IconWorld size={20} /> },
];

export function TabBar() {
  return <BottomNavigation items={ITEMS} Link={NavLink} />;
}
