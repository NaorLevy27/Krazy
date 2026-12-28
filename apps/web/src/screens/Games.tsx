import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { useOnline } from '../online/account';
import { TabBar } from '../components/TabBar';

/** The one question before a game: alone, or against a friend. */
export function Games() {
  const navigate = useNavigate();
  const here = useOnline().social?.friends.find((f) => f.online);
  return (
    <div className="page page--tabs doors">
      <h1 className="page__title">איך משחקים?</h1>
      <button className="door is-casual" onClick={() => navigate('/games/casual')}>
        <span aria-hidden="true">🎯</span>
        <b>Casual</b>
        <small>לבד, בקצב שלך. {registry.list().length} משחקים</small>
      </button>
      <button className="door is-battle" onClick={() => navigate('/games/battle')}>
        <span aria-hidden="true">⚔️</span>
        <b>קרב נגד חברים</b>
        <small>{here ? `🟢 ${here.name} באפליקציה עכשיו` : 'בלייב. הראשון שפותר עוצר את הקרב'}</small>
      </button>
      <TabBar />
    </div>
  );
}
