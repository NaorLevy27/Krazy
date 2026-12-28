import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * All the styles share one page, so a name taken twice breaks a screen nobody touched: the
 * city's row of home stages once took the stages screen apart. A screen's own name, the one on
 * its .page, may be styled in app.css, arcade.css and the file named after it, nowhere else.
 */
const src = join(__dirname, '..');
const css = readdirSync(__dirname).filter((f) => f.endsWith('.css') && f !== 'app.css' && f !== 'arcade.css');

describe('screen names', () => {
  const roots = new Map<string, string>();
  for (const f of readdirSync(join(src, 'screens')).filter((x) => x.endsWith('.tsx')))
    for (const m of readFileSync(join(src, 'screens', f), 'utf8').matchAll(/className=["`{]+(page [^"`$]*)/g))
      for (const c of m[1]!.split(/\s+/)) if (c && c !== 'page' && !c.startsWith('page--')) roots.set(c, f);

  it('are found', () => expect(roots.get('stages')).toBe('Stages.tsx'));
  it('belong to their screen alone', () => {
    const clashes: string[] = [];
    for (const f of css) {
      const text = readFileSync(join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [c, screen] of roots) {
        if (`${c}.css` === f || screen.toLowerCase() === f.replace('.css', '.tsx')) continue;
        if (new RegExp(`(^|[,}\\n])\\s*\\.${c}(?=[\\s,{:>])`).test(text)) clashes.push(`${f}: .${c} is ${screen}'s`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
