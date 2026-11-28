import { districtTiles, terrainAt } from '@krazy/economy';
import { isoTile } from '@krazy/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lineFor, nameOf, type ChatterContext } from './chatter';

/*
 * The people of the city, walking the roads of the open districts. Each step goes to a
 * neighbouring road tile; CSS eases the move, so a slow timer is enough.
 */

const SHIRTS = ['#D98C99', '#8FB3A0', '#E8B86B', '#8FAFCB', '#B39CD0', '#E6967A', '#7FC4C0'];
const HAIR = ['#5E423B', '#2E2523', '#B7835B', '#E2C18D', '#8C5A3C'];
const STEP_MS = 1500;

interface Walker {
  c: number;
  r: number;
  pc: number;
  pr: number;
  shirt: string;
  hair: string;
  /** Offset inside the road tile, so people don't stack on one line. */
  ox: number;
  oy: number;
}

function seeded(n: number) {
  let s = n * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export interface ResidentSprite {
  key: string;
  depth: number;
  node: JSX.Element;
}

interface Speech {
  text: string;
  until: number;
}

const SAY_MS = 3800;

/** Splits a line in two near the middle, so bubbles stay narrow. */
function wrap(text: string): string[] {
  if (text.length <= 20) return [text];
  const mid = Math.floor(text.length / 2);
  let cut = text.lastIndexOf(' ', mid + 4);
  if (cut < 6) cut = text.indexOf(' ', mid);
  return cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
}

/** Walkers as depth-tagged sprites among the buildings, their speech bubbles on top. */
export function useResidents(
  open: ReadonlySet<number>,
  count: number,
  context: ChatterContext,
): { sprites: ResidentSprite[]; bubbles: JSX.Element[]; speakNear(c: number, r: number): boolean } {
  const roads = useMemo(() => {
    const list = [...open].flatMap((k) => districtTiles(k)).filter((t) => terrainAt(t.c, t.r) === 'road');
    return { list, set: new Set(list.map((t) => `${t.c},${t.r}`)) };
  }, [open]);

  const [walkers, setWalkers] = useState<Walker[]>([]);

  // Keep as many walkers as residents call for, placed on random roads.
  useEffect(() => {
    if (!roads.list.length) return setWalkers([]);
    setWalkers((now) => {
      const keep = now.filter((w) => roads.set.has(`${w.c},${w.r}`)).slice(0, count);
      const rand = seeded(keep.length + roads.list.length);
      while (keep.length < count) {
        const t = roads.list[Math.floor(rand() * roads.list.length)]!;
        keep.push({ c: t.c, r: t.r, pc: t.c, pr: t.r, shirt: SHIRTS[keep.length % SHIRTS.length]!, hair: HAIR[keep.length % HAIR.length]!, ox: (rand() - 0.5) * 18, oy: (rand() - 0.5) * 8 });
      }
      return keep;
    });
  }, [roads, count]);

  useEffect(() => {
    if (!walkers.length) return;
    const timer = window.setInterval(() => {
      setWalkers((now) =>
        now.map((w) => {
          // Mostly keep going the same way; turn at junctions; turn back only at dead ends.
          const options = [
            [w.c + 1, w.r],
            [w.c - 1, w.r],
            [w.c, w.r + 1],
            [w.c, w.r - 1],
          ].filter(([c, r]) => roads.set.has(`${c},${r}`) && !(c === w.pc && r === w.pr));
          if (Math.random() < 0.12) return w; // a pause to look at the shops
          const ahead = options.find(([c, r]) => c! - w.c === w.c - w.pc && r! - w.r === w.r - w.pr);
          const pick = ahead && Math.random() < 0.75 ? ahead : options[Math.floor(Math.random() * options.length)];
          if (!pick) return { ...w, c: w.pc, r: w.pr, pc: w.c, pr: w.r };
          return { ...w, c: pick[0]!, r: pick[1]!, pc: w.c, pr: w.r };
        }),
      );
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [walkers.length, roads]);

  const [speech, setSpeech] = useState<Map<number, Speech>>(new Map());
  const ctxRef = useRef(context);
  ctxRef.current = context;

  const say = useCallback((index: number) => {
    const text = lineFor(ctxRef.current, Math.random);
    setSpeech((now) => new Map(now).set(index, { text, until: Date.now() + SAY_MS }));
  }, []);

  // Someone speaks up every few seconds, and old bubbles fade out.
  useEffect(() => {
    if (!walkers.length) return;
    const talk = window.setInterval(() => {
      setSpeech((now) => {
        const live = new Map([...now].filter(([, s]) => s.until > Date.now()));
        return live.size === now.size ? now : live;
      });
      if (Math.random() < 0.7) say(Math.floor(Math.random() * walkers.length));
    }, 4200);
    return () => window.clearInterval(talk);
  }, [walkers.length, say]);

  // A tap near a resident makes them say something.
  const speakNear = useCallback(
    (c: number, r: number) => {
      let best = -1, bestD = 2.2;
      walkers.forEach((w, i) => {
        const d = Math.hypot(w.c - c, w.r - r);
        if (d < bestD) (bestD = d), (best = i);
      });
      if (best < 0) return false;
      say(best);
      return true;
    },
    [walkers, say],
  );

  const sprites = walkers.map((w, i) => {
    const { x, y } = isoTile(w.c, w.r);
    // Face the way they walk.
    const flip = w.c - w.pc - (w.r - w.pr) < 0 ? -1 : 1;
    return {
      key: `walker-${i}`,
      depth: w.c + w.r + 0.5,
      node: (
        <g key={`walker-${i}`} className="city__walker" style={{ transform: `translate(${x + w.ox}px, ${y + w.oy}px)` }}>
          <g transform={`scale(${flip} 1)`}>
            <ellipse cx={0} cy={0} rx={4.6} ry={1.8} fill="rgba(94,66,59,0.22)" />
            <rect x={-2.6} y={-12} width={5.2} height={8.5} rx={2.4} fill={w.shirt} />
            <path d="M-1.6 -4v3.6M1.6 -4v3.6" stroke="#5E423B" strokeWidth={1.4} strokeLinecap="round" className="city__legs" />
            <circle cx={0} cy={-15} r={3.1} fill="#F4D3C0" />
            <path d="M-3.1 -15.4a3.1 3.1 0 016.2 0c-1-1.4-2.4-1.9-3.1-1.9s-2.2.5-3.1 1.9z" fill={w.hair} />
          </g>
        </g>
      ),
    };
  });

  const bubbles = [...speech].flatMap(([i, s]) => {
    const w = walkers[i];
    if (!w || s.until < Date.now()) return [];
    const { x, y } = isoTile(w.c, w.r);
    const lines = wrap(s.text);
    const width = Math.min(190, Math.max(...lines.map((l) => l.length)) * 6.4 + 26);
    const height = 20 + lines.length * 14;
    return [
      <g key={`say-${i}`} className="city__bubble" style={{ transform: `translate(${x + w.ox}px, ${y + w.oy - 22}px)` }}>
        <g className="city__bubble-pop">
          <path
            d={`M${-width / 2} ${-height} h${width} a8 8 0 0 1 8 8 v${height - 16} a8 8 0 0 1 -8 8 h${-width / 2 + 8} l-6 7 l-2 -7 h${-width / 2 + 2} a8 8 0 0 1 -8 -8 v${-(height - 16)} a8 8 0 0 1 8 -8z`}
            fill="#FFFFFF"
            stroke="#E2CFC7"
            strokeWidth={1}
          />
          <text x={width / 2 - 8} y={-height + 13} fontSize={9} fontWeight={700} fill="#B86E7B" fontFamily="Rubik Variable, sans-serif" direction="rtl" textAnchor="start">
            {nameOf(i)}
          </text>
          {lines.map((line, k) => (
            <text key={k} x={0} y={-height + 27 + k * 14} fontSize={11} fill="#5E423B" fontFamily="Rubik Variable, sans-serif" direction="rtl" textAnchor="middle">
              {line}
            </text>
          ))}
        </g>
      </g>,
    ];
  });

  return { sprites, bubbles, speakNear };
}
