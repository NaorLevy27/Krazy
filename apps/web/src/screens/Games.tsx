import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { useOnline, waitingFor } from '../online/account';
import { TabBar } from '../components/TabBar';

/** The one question before a game: alone, or with a friend. */
export function Games() {
  const navigate = useNavigate();
  const { social } = useOnline();
  const here = social?.friends.find((f) => f.online);
  const waiting = waitingFor(social);
  return (
    <div className="page page--tabs doors">
      <h1 className="page__title">איך משחקים?</h1>
      <button className="door is-casual" onClick={() => navigate('/games/alone')}>
        <span aria-hidden="true">🎯</span>
        <b>לבד</b>
        <small>{registry.list().length} משחקים, בקצב שלך</small>
      </button>
      <button className="door is-battle" onClick={() => navigate('/games/friends')}>
        <span aria-hidden="true">⚔️</span>
        <b>עם חברים</b>
        <small>
          {waiting ? 'מחכים לך!' : here ? <>🟢 <bdi>{here.name}</bdi> באפליקציה עכשיו</> : 'סדרה או משחק יחיד, באותו רגע'}
        </small>
      </button>
      <TabBar />
    </div>
  );
}
