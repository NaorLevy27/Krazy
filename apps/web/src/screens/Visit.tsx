import { formatClock } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { startRace } from '../app/ghosts';
import { registry } from '../app/games';
import { readCard, type RoomCard } from '../app/room';
import { RoomView } from '../arcade/Room';
import { TabBar } from '../components/TabBar';
import { rpc, sayError, useOnline } from '../online/account';
import { iso } from '../online/names';

/** A friend's arcade: to walk about in, and to race whoever lives there on their own machines. */
export function Visit() {
  const { id = '' } = useParams(), navigate = useNavigate();
  const { social } = useOnline(), friend = social?.friends.find((f) => f.id === id);
  const [room, setRoom] = useState<RoomCard | null>(null), [why, setWhy] = useState<string | null>(null);
  const name = friend?.name ?? '';
  useEffect(() => {
    let live = true;
    void rpc<unknown>('kz_room', { p_friend: id }).then(
      (raw) => {
        if (!live) return;
        const card = readCard(raw);
        if (card) setRoom(card);
        else setWhy('הארקייד הזה עוד לא נפתח. הוא יופיע אחרי שהאפליקציה תתעדכן בצד השני.');
      },
      (e: unknown) => live && setWhy(sayError(e)),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (!room)
    return (
      <div className="page page--tabs friends">
        <p className="fr-empty" role="status">{why ?? 'בדרך לארקייד…'}</p>
        {why && (
          <button className="k-btn k-btn--secondary" onClick={() => navigate('/friends')}>
            חזרה לחברים
          </button>
        )}
        <TabBar />
      </div>
    );
  return (
    <RoomView
      room={{ ...room, name: name || room.name }}
      mine={false}
      onMachine={(game) => {
        const best = room.machines.find((m) => m.game === game)?.best;
        return (
          <>
            {best && (
              <button
                className="k-btn k-btn--primary"
                onClick={() => {
                  startRace({ game, d: best.d, ms: best.ms, p: best.p ?? [[100, 100]], who: iso(name || room.name), mine: false });
                  navigate(`/play/${game}?d=${best.d}`);
                }}
              >
                👻 מול הרפא של {iso(name || room.name)} · <bdi dir="ltr">{formatClock(best.ms)}</bdi>
              </button>
            )}
            <button className={`k-btn ${best ? 'k-btn--secondary' : 'k-btn--primary'}`} onClick={() => navigate(`/games/free?open=${game}`)}>
              לשחק {registry.get(game).meta.name} לבד
            </button>
          </>
        );
      }}
    />
  );
}
