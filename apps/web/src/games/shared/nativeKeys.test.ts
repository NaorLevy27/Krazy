import { describe, expect, it } from 'vitest';
import { keysFrom } from './NativeKeys';

describe('the phone keyboard adapter', () => {
  it('turns typing into the keys a game already listens for', () => {
    expect(keysFrom(' ש')).toEqual(['ש']);
    expect(keysFrom(' שלום')).toEqual(['ש', 'ל', 'ו', 'ם']);
    expect(keysFrom(' 42')).toEqual(['4', '2']);
  });

  it('reads delete when the space it keeps is gone', () => {
    expect(keysFrom('')).toEqual(['Backspace']);
  });

  it('reads a new line as enter, and keeps spaces for answers of two words', () => {
    expect(keysFrom(' \n')).toEqual(['Enter']);
    expect(keysFrom('  ')).toEqual([' ']);
  });

  it('copes with a keyboard that types before the space', () => {
    expect(keysFrom('א ')).toEqual(['א']);
  });

  it('nothing typed sends nothing', () => {
    expect(keysFrom(' ')).toEqual([]);
  });
});
