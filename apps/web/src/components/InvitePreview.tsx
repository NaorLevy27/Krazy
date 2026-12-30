import { heatLevel, HEAT_ICON } from '@krazy/economy';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { useMyRoom } from '../app/room';
import { useWallet } from '../app/wallet';
import { DollPic } from '../arcade/DollPic';
import { Face } from '../online/faces';
import { inviteText } from '../online/invite';
import { AccountForm } from './AccountForm';
import { Sheet } from './Sheet';
import '../styles/invite.css';

/**
 * Friends, for someone without an account: the invitation as it will arrive, and what a friend
 * will see. Only sending one (or answering one) asks for a username, since that is how the other
 * side finds them.
 */
export function InvitePreview({ from, onReady }: { /** Whose link brought them here. */ from: string | null; onReady(): void }) {
  const navigate = useNavigate(), avatar = useAvatar(), room = useMyRoom(), { heat } = useWallet();
  const [form, setForm] = useState<'in' | 'up' | null>(null);
  const level = heatLevel(heat.total), name = room.name || 'השם שלך';
  return (
    <section className="inv">
      {from ? (
        <div className="inv__call">
          <b>
            ⚔️ <bdi>{from}</bdi> מחכה לך ב־Krazy
          </b>
          <small>אותו לוח לשניכם, באותו רגע. מי שפותר ראשון מנצח.</small>
        </div>
      ) : (
        <>
          <h2>ככה תיראה ההזמנה</h2>
          <div className="inv__bubble">
            <p>{inviteText(name)}</p>
            <span>
              <img src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} />
              <small>לחיצה אחת, ואתם חברים</small>
            </span>
          </div>
        </>
      )}
      <h2>וככה חברים יראו אותך</h2>
      <button className="inv__me" onClick={() => navigate('/visit/me')}>
        <Face avatar={avatar} />
        <span>
          <b dir="auto">{name}</b>
          <small>
            {HEAT_ICON} רמה {level.level} · {level.title}
          </small>
          <small>
            🕹️ {room.machines.length === 1 ? 'מכונה אחת' : `${room.machines.length} מכונות`} · 🏅 {room.dolls.length === 1 ? 'בובה אחת' : `${room.dolls.length} בובות`}
          </small>
        </span>
        {room.dolls.length > 0 && (
          <i>
            {room.dolls.slice(0, 2).map((d) => (
              <DollPic key={d.id} d={d} size={48} />
            ))}
          </i>
        )}
        <em>הארקייד שלך, כמו שחבר רואה אותו ‹</em>
      </button>
      <button className="k-btn k-btn--primary fr-go" onClick={() => setForm('up')}>
        {from ? 'להצטרף ולשחק' : '💌 לשלוח הזמנה'}
      </button>
      <p>בשביל זה בוחרים שם משתמש וסיסמה, בלי מייל. מטבעות, תחרויות וכל המשחקים עובדים גם בלי.</p>
      <button className="inv__in" onClick={() => setForm('in')}>
        כבר יש לי חשבון
      </button>
      <Sheet open={form !== null} onClose={() => setForm(null)} label="חשבון">
        {form && (
          <div className="fr-pick">
            {form === 'up' && <p className="inv__why">{from ? <>עוד רגע משחקים. איך <bdi>{from}</bdi> ימצא אותך?</> : 'עוד רגע שולחים. איך חברים ימצאו אותך?'}</p>}
            <AccountForm key={form} start={form} onDone={(mode) => (mode === 'in' ? window.location.reload() : (setForm(null), onReady()))} />
          </div>
        )}
      </Sheet>
    </section>
  );
}
