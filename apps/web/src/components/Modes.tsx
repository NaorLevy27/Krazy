import { useNavigate } from 'react-router-dom';
import '../styles/story.css';

/** The ways to play, side by side. */
export function Modes({ at }: { at: 'free' | 'story' }) {
  const navigate = useNavigate();
  const mode = (id: string, icon: string, name: string, line: string, to: string | null) => (
    <button key={id} className={id === at ? 'is-on' : ''} aria-current={id === at ? 'page' : undefined} disabled={!to} onClick={() => to && id !== at && navigate(to, { replace: to !== '/together' })}>
      <i aria-hidden="true">{icon}</i>
      <b>{name}</b>
      <small>{line}</small>
    </button>
  );
  return (
    <nav className="modes" aria-label="איך משחקים">
      {mode('free', '🎮', 'פריסטייל', 'כל המשחקים', '/games')}
      {mode('story', '🗺️', 'המסע', 'סיפור ופרקים', '/story')}
      {mode('together', '⚔️', 'יחד', 'מול חברים', '/together')}
      {mode('online', '🌍', 'אונליין', 'בקרוב', null)}
    </nav>
  );
}
