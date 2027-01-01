import { IconHome } from '@krazy/ui';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { keepOrigin, keepScroll, ROOT, scrollOf, tabOf, type TabId } from '../app/places';
import { useWallet } from '../app/wallet';
import { useOnline, waitingFor } from '../online/account';
import '../styles/nav.css';

const line = { width: 23, height: 23, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const TABS: readonly { id: TabId; name: string; icon: React.ReactNode }[] = [
  { id: 'friends', name: 'חברים', icon: <svg {...line}><circle cx="9" cy="8" r="3.4" /><path d="M2.5 20c.4-3.9 2.9-6 6.5-6s6.1 2.1 6.5 6M15.5 5a3.2 3.2 0 0 1 0 6M17.5 14.3c2.3.6 3.7 2.5 4 5.7" /></svg> },
  { id: 'arcade', name: 'ארקייד', icon: <svg {...line}><path d="M4 3h16M12 3v5M9 8h6v3H9zM9 11l-3.5 4 1.5 4M15 11l3.5 4-1.5 4M12 11v3" /></svg> },
  { id: 'home', name: 'בית', icon: <IconHome size={28} /> },
  { id: 'shop', name: 'חנות', icon: <svg {...line}><path d="M4 9h16l-1.2 11H5.2zM8 9a4 4 0 0 1 8 0M9 13v2M15 13v2" /></svg> },
  { id: 'me', name: 'אני', icon: <svg {...line}><circle cx="12" cy="7.5" r="4" /><path d="M4 21c.6-4.6 3.8-7 8-7s7.4 2.4 8 7" /></svg> },
];

/** The five places, always in the same order. A mark is only for something to take right now. */
export function TabBar() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const waiting = waitingFor(useOnline().social);
  const { freePulls } = useWallet();
  const here = tabOf(pathname);
  // Each screen is found scrolled as it was left.
  useEffect(() => {
    const y = scrollOf(pathname);
    window.scrollTo(0, 0);
    if (y) requestAnimationFrame(() => void window.scrollTo(0, y));
    const keep = () => keepScroll(pathname, window.scrollY);
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, [pathname]);
  const mark: Partial<Record<TabId, readonly [string, string]>> = {
    ...(waiting ? { friends: [String(waiting), `${waiting} מחכים לך אצל החברים`] } : {}),
    ...(freePulls > 0 ? { arcade: [String(freePulls), 'משיכת מנוף חינם מוכנה'] } : {}),
  };
  const go = (id: TabId) => {
    // A mark leads to the very thing it marks. From inside its own place the tab is just the tab.
    if (id !== here && mark[id]) {
      if (id === 'arcade') return keepOrigin(ROOT.arcade), navigate('/arcade/claw');
    }
    const to = ROOT[id];
    if (id === here) {
      keepScroll(to, 0);
      window.scrollTo(0, 0);
    }
    if (to !== pathname + search) navigate(to);
  };
  return (
    <nav className="tabs" aria-label="ניווט ראשי">
      <div>
        {TABS.map((t) => (
          <button key={t.id} className={`is-${t.id} ${t.id === here ? 'is-on' : ''}`} aria-current={t.id === here ? 'page' : undefined} disabled={pathname === ROOT[t.id] && t.id === 'home'} onClick={() => go(t.id)}>
            <span>
              {t.icon}
              {mark[t.id] && <em aria-label={mark[t.id]![1]}>{mark[t.id]![0]}</em>}
            </span>
            {t.name}
          </button>
        ))}
      </div>
    </nav>
  );
}
