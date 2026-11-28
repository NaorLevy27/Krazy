import type { Difficulty, GameId, GameResult, Seed } from '@krazy/game-sdk';

/** What a challenge link carries: the exact puzzle and the result to beat. No server needed. */
export interface Challenge {
  readonly gameId: GameId;
  readonly seed: Seed;
  readonly difficulty: Difficulty;
  readonly result: GameResult;
}

const toBase64Url = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromBase64Url = (b64: string) => {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeResult(result: GameResult): string {
  return toBase64Url(JSON.stringify(result));
}

export function decodeResult(raw: string | null): GameResult | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(fromBase64Url(raw)) as GameResult;
    return typeof value.timeMs === 'number' && typeof value.solved === 'boolean' ? value : null;
  } catch {
    return null;
  }
}

export function playPath(gameId: GameId, seed: Seed, difficulty: Difficulty, vs?: GameResult): string {
  const params = new URLSearchParams({ seed, d: String(difficulty) });
  if (vs) params.set('vs', encodeResult(vs));
  return `/play/${gameId}?${params.toString()}`;
}

export function challengeUrl(challenge: Challenge): string {
  const base = `${location.origin}${location.pathname}`;
  return `${base}#${playPath(challenge.gameId, challenge.seed, challenge.difficulty, challenge.result)}`;
}
