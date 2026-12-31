import { expect, it } from 'vitest';
import { typedAs } from './layout';

it('reads what was typed on the keys of the other language', () => {
  expect(typedAs('hartk', 'he')).toBe('ישראל');
  expect(typedAs('ישa', 'he')).toBe('ישש');
  expect(typedAs('צרפת', 'he')).toBe('צרפת');
  expect(typedAs('יקךךם', 'en')).toBe('hello');
  expect(typedAs("don't stop", 'en')).toBe("don't stop");
});
