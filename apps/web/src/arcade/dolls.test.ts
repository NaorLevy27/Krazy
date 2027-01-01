import { storyDoll, type Doll } from '@krazy/economy';
import { expect, it } from 'vitest';
import { firstDolls } from './Dolls';

it('the small shelf leaves out the doll of whoever already walks along', () => {
  const doll = (id: string, at: number, more: object) => ({ id, tier: 1, at, n: 1, next: null, ...more }) as Doll;
  const all = [doll('story:0', 9, { kind: 'story', chapter: 0 }), doll('story:1', 8, { kind: 'story', chapter: 1 }), doll('skill:daily', 7, { kind: 'skill', skill: 'daily' })];
  expect(firstDolls(all, [], null).map((d) => d.id)).toEqual(['story:0', 'story:1', 'skill:daily']);
  expect(firstDolls(all, [], storyDoll(0)).map((d) => d.id)).toEqual(['story:1', 'skill:daily']);
});
