import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { readyMusic, setMusic } from '../app/music';
import { useSettings } from '../app/settings';

/** The background tune goes with the screen: quiet beside a puzzle, livelier in the arcade. */
export function Music() {
  const { music } = useSettings(), { pathname } = useLocation();
  useEffect(readyMusic, []);
  useEffect(() => setMusic(music !== false, /^\/(play|table|party)\//.test(pathname) ? 'play' : pathname.startsWith('/arcade') || pathname.startsWith('/visit') ? 'arcade' : 'home'), [music, pathname]);
  return null;
}
