import { secretId, secretOf, wearById } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { AvatarArt } from '../world/AvatarArt';
import { serialText, useSerials } from '../online/serials';

/** The month's secret: a riddle until it is found, and then the thing itself. */
export function useSecret() {
  const month = localDay().slice(0, 7), id = secretId(month), { bonusIds } = useWallet();
  return { ...secretOf(month), id, found: bonusIds.has(id) };
}
export function SecretSheet() {
  const s = useSecret(), w = wearById(s.wear)!, avatar = useAvatar(), serials = useSerials(), navigate = useNavigate();
  return (
    <div className="evt">
      <h2>{s.found ? w.name : '🗝️ הפריט הסודי של החודש'}</h2>
      {s.found ? (
        <>
          <svg viewBox="-42 -86 84 92" width={170} height={184} style={{ justifySelf: 'center' }} aria-hidden="true">
            <AvatarArt a={{ ...avatar, [w.slot]: w.id }} />
          </svg>
          <p>מצאת אותו החודש. הוא לא נמכר בשום מקום{serials[s.id] ? `. ${serialText(serials[s.id]!)}` : ''}</p>
          <button className="k-btn k-btn--primary" onClick={() => navigate('/me')}>
            לארון
          </button>
        </>
      ) : (
        <p style={{ fontSize: 18 }}>״{s.riddle}״</p>
      )}
    </div>
  );
}
