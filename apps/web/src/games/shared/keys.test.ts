import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { keyOf } from './keys';

class Element {
  constructor(private readonly kind: string) {}
  matches(all: string) {
    return all.split(', ').includes(this.kind);
  }
}
beforeAll(() => {
  vi.stubGlobal('HTMLElement', Element);
  vi.stubGlobal('document', { querySelector: () => null });
});
afterAll(() => vi.unstubAllGlobals());
const press = (key: string, more: object = {}) => {
  let stopped = false;
  const got = keyOf({ key, preventDefault: () => (stopped = true), target: null, ...more } as unknown as KeyboardEvent);
  return stopped ? `${got}!` : got;
};
it('a letter is read by its key, whatever the keyboard was left in', () => {
  expect(['ש', 'a', 'A', 't', ',', ';'].map((k) => press(k))).toEqual(['ש', 'ש', 'ש', 'א', 'ת', 'ף']);
  expect(['7', 'Backspace', 'ArrowLeft', 'Shift', 'q'].map((k) => press(k))).toEqual(['7', 'back', 'ArrowLeft!', '', '']);
});
it('leaves the browser its shortcuts, and a field its typing', () => {
  expect(press('c', { ctrlKey: true })).toBe('');
  expect(press('a', { target: new Element('input') })).toBe('');
});
it('Enter plays, also with the focus on a key that was clicked', () => expect(press('Enter', { target: new Element('button') })).toBe('enter!'));
