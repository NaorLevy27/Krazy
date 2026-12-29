import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/together.css';

/** The two halves of "together": playing, and the friends themselves. */
export function TogetherTabs({ at, children }: { at: 'play' | 'friends'; children?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <div className="tg__tabs">
      <div role="tablist" aria-label="יחד">
        <button role="tab" aria-selected={at === 'play'} className={at === 'play' ? 'is-on' : ''} onClick={() => navigate('/together', { replace: true })}>
          לשחק
        </button>
        <button role="tab" aria-selected={at === 'friends'} className={at === 'friends' ? 'is-on' : ''} onClick={() => navigate('/friends', { replace: true })}>
          חברים
        </button>
      </div>
      {children}
    </div>
  );
}
