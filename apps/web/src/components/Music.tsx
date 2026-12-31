import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { onRoomSong, readyMusic, roomSong, setMusic } from '../app/music';
import { sfx } from '../app/sound';
import { isOpen, SONGS, songById, useWon } from '../app/songs';
import { updateSettings, useSettings, type Level } from '../app/settings';
import '../styles/sound.css';

/** The song that was picked goes along to every screen: softer beside a puzzle. */
export function Music() {
  const { song, musicLevel, muted } = useSettings(), { pathname } = useLocation(), there = useSyncExternalStore(onRoomSong, roomSong);
  useEffect(readyMusic, []);
  useEffect(() => setMusic(song ? ((there ? songById(there) : undefined) ?? songById(song) ?? null) : null, muted ? 0 : musicLevel, /^\/(play|table|party)\//.test(pathname) ? 'play' : /^\/(arcade|visit|shelf|camp)/.test(pathname) ? 'arcade' : 'home'), [song, there, musicLevel, muted, pathname]);
  return null;
}
/** Everything quiet, and back again, in one tap. */
export function MuteButton({ className = '' }: { className?: string }) {
  const { muted } = useSettings();
  return (
    <button className={`mute ${className}`} aria-pressed={muted} onClick={() => updateSettings({ muted: !muted })} aria-label={muted ? 'להחזיר את הסאונד' : 'להשתיק'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9.5v5M19 7v10" />}
      </svg>
    </button>
  );
}

const STRENGTH = ['כבוי', 'חלש', 'רגיל', 'חזק'] as const;
function Strength({ name, icon, value, onChange }: { name: string; icon: string; value: number; onChange(v: number): void }) {
  return (
    <div className="snd__row" role="radiogroup" aria-label={name}>
      <b>
        <span aria-hidden="true">{icon}</span> {name}
      </b>
      <div>
        {STRENGTH.map((s, i) => (
          <button key={s} role="radio" aria-checked={i === value} className={i === value ? 'is-on' : ''} onClick={() => onChange(i)}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
/** The three things that can be heard or felt, each on its own, and the songs. */
export function SoundBoard() {
  const s = useSettings(), won = useWon();
  const music = s.song ? s.musicLevel : 0;
  return (
    <>
      {s.muted && (
        <button className="snd__muted" onClick={() => updateSettings({ muted: false })}>
          🔇 הכול מושתק עכשיו. <b>להחזיר</b>
        </button>
      )}
      <section className="settings__card snd">
        <Strength name="מוזיקה" icon="🎵" value={music} onChange={(n) => updateSettings(n ? { musicLevel: n as Level, song: s.song || SONGS[0]!.id, muted: false } : { song: '' })} />
        <Strength name="אפקטים" icon="🔔" value={s.sound ? s.soundLevel : 0} onChange={(n) => (updateSettings(n ? { sound: true, soundLevel: n as Level, muted: false } : { sound: false }), n && sfx.coin())} />
        <Strength name="רטט" icon="📳" value={s.haptics ? s.hapticLevel : 0} onChange={(n) => updateSettings(n ? { haptics: true, hapticLevel: n as Level } : { haptics: false })} />
      </section>
      <section className="snd__songs" aria-label="שירי הרקע">
        <h2>שירי הרקע</h2>
        <ul>
          {[...SONGS].sort((a, b) => Number(isOpen(b, won)) - Number(isOpen(a, won))).map((x) => {
            const open = isOpen(x, won), on = s.song === x.id;
            return (
              <li key={x.id}>
                <button className={on ? 'is-on' : ''} disabled={!open} aria-pressed={on} onClick={() => updateSettings({ song: on ? '' : x.id, muted: false })}>
                  <span aria-hidden="true">{open ? x.icon : '🔒'}</span>
                  <b>{x.name}</b>
                  <small>{open ? x.line : x.from!.kind === 'counter' ? x.from!.how : `${x.from!.how} (${Math.min(won[x.from!.kind], x.from!.n)}/${x.from!.n})`}</small>
                  {open && <i aria-hidden="true">{on ? '❚❚' : '▶'}</i>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
