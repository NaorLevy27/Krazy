import { heatLevel, STATIONS, STORY } from '@krazy/economy';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Navigate } from 'react-router-dom';
import { registry } from '../app/games';
import { useWallet } from '../app/wallet';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { useOnline } from '../online/account';
import '../styles/story.css';

/** The ways to play, four of them, over the whole screen. The way is chosen first, and only then what is in it. */
export function PlayMenu() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { story, heat } = useWallet(), { social } = useOnline();
  // Links from before the menu pointed at the games themselves.
  if (params.has('open') || params.has('cat')) return <Navigate to={`/games/free?${params}`} replace />;
  const here = story.next, on = social?.friends.filter((f) => f.online).length ?? 0;
  const tale = here ? `פרק ${here.chapter + 1}: ${STORY[here.chapter]!.name}, תחנה ${here.station + 1} מתוך ${STATIONS}` : story.waits !== null ? `פרק ${story.waits + 1} נפתח ברמה ${STORY[story.waits]!.heat}, יש לך ${heatLevel(heat.total).level}` : 'הסיפור הושלם!';
  const door = (id: string, icon: string, name: string, line: string, to: string | null) => (
    <button className={`pmode is-${id}`} disabled={!to} onClick={() => to && navigate(to)}>
      <i aria-hidden="true">{icon}</i>
      <span>
        <b>{name}</b>
        <small>{line}</small>
      </span>
      {!to && <em>בקרוב</em>}
    </button>
  );
  return (
    <div className="page page--tabs ways">
      <header className="guide__top">
        <h1 className="page__title">לשחק</h1>
        <Purse />
      </header>
      {door('free', '🎮', 'פריסטייל', `כל ${registry.list().length} המשחקים, לבד, בקצב שלך`, '/games/free')}
      {door('story', '🗺️', 'המסע', tale, '/story')}
      {door('together', '⚔️', 'יחד', on ? (on === 1 ? 'חבר אחד מחובר עכשיו' : `${on} חברים מחוברים עכשיו`) : 'מול חברים, או שניים על טלפון אחד', '/together')}
      {door('online', '🌍', 'אונליין', 'מול שחקנים מכל מקום', null)}
      <TabBar />
    </div>
  );
}
