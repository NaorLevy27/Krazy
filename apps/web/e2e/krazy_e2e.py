"""
Krazy E2E checks. Needs: pip install playwright && playwright install chromium
Run:  python krazy_e2e.py http://localhost:4173/   (after `pnpm build` and `vite preview`)
Every FAIL is a finding that still exists. Exit code 1 if anything fails.
"""
import json, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
CHROME = sys.argv[2] if len(sys.argv) > 2 else None
results = []

def check(name):
    def wrap(fn):
        results.append((name, fn)); return fn
    return wrap

class App:
    def __init__(self, browser): self.browser = browser
    def page(self, w=390, h=844):
        ctx = self.browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True, service_workers='block', timezone_id='Asia/Jerusalem')
        ctx.add_init_script("if(!localStorage.getItem('krazy.settings')){localStorage.setItem('krazy.settings',JSON.stringify({welcomed:true,name:'QA'}));localStorage.setItem('krazy.seen.account','1')}")
        p = ctx.new_page(); p.goto(BASE); p.wait_for_timeout(700); return p
    def open(self, p, game, seed, d, tour=True):
        p.goto(f'{BASE}#/play/{game}?seed={seed}&d={d}')
        p.wait_for_function("document.querySelector('.page--play') && !document.querySelector('.loading')", timeout=60000)
        p.wait_for_timeout(900)
        if tour: self.close_tour(p)
    def close_tour(self, p):
        skip = p.locator('.tour__skip')
        if skip.count(): skip.first.click(); p.wait_for_timeout(300)
    def saved(self, p, seed):
        r = p.evaluate("""s=>new Promise(ok=>{const q=indexedDB.open('krazy-games');q.onsuccess=()=>{const g=q.result.transaction('games').objectStore('games').get(s);g.onsuccess=()=>ok(g.result)}})""", seed)
        r['puzzle'] = json.loads(r['puzzle']); r['state'] = json.loads(r['state']); return r
    def type(self, p, text):
        for ch in text:
            p.evaluate("c=>window.dispatchEvent(new KeyboardEvent('keydown',{key:c,bubbles:true}))", ch); p.wait_for_timeout(50)

@check('LOSS-LOCKS: a lost stage can be played again')
def loss(app):
    p = app.page(); s = 'stage:wordle:1'; app.open(p, 'wordle', s, 1)
    answer = app.saved(p, s)['puzzle']['answer']
    for w in [w for w in ['שולחנ', 'מכתבי', 'ספרימ', 'ילדימ', 'דלתות', 'חברימ', 'מחברת'] if w != answer][:6]:
        n = len(app.saved(p, s)['state']['guesses']); app.type(p, w)
        for _ in range(2):   # an unknown word is confirmed with a second Enter
            if len(app.saved(p, s)['state']['guesses']) == n: p.keyboard.press('Enter'); p.wait_for_timeout(1900)
    p.wait_for_timeout(3000); p.goto(BASE + '#/stages/wordle'); p.wait_for_timeout(900)
    p.goto(f'{BASE}#/play/wordle?seed={s}&d=1'); p.wait_for_timeout(2500)
    assert p.get_by_text('לנסות שוב').count() or not p.get_by_text('התשובה הייתה').count(), 'only the old loss sheet opens'

@check('DAILY-DIFFERS: the daily arrowword is the same on two phones')
def daily(app):  # depends on the last four boards: with this history the two phones differ
    seed = 'daily:2026-12-28:crossword:3'; a, b = app.page(), app.page()
    for i in range(4): app.open(a, 'crossword', f'free:crossword:h{i}', 3)
    app.open(a, 'crossword', seed, 3); app.open(b, 'crossword', seed, 3)
    x, y = ({e['answer'] for e in app.saved(q, seed)['puzzle']['entries']} for q in (a, b))
    assert x == y, f'only {len(x & y)} of {len(x)} answers shared'

@check('CORRUPT-SAVE: a damaged save never leaves an endless loading screen')
def corrupt(app):
    p = app.page(); s = 'stage:sudoku:1'; app.open(p, 'sudoku', s, 1); p.goto(BASE + '#/'); p.wait_for_timeout(500)
    p.evaluate("""s=>new Promise(ok=>{const r=indexedDB.open('krazy-games');r.onsuccess=()=>{const o=r.result.transaction('games','readwrite').objectStore('games');const g=o.get(s);g.onsuccess=()=>{const v=g.result;v.puzzle='{';o.put(v,s).onsuccess=()=>ok()}}})""", s)
    p.goto(f'{BASE}#/play/sudoku?seed={s}&d=1'); p.wait_for_timeout(8000)
    assert not p.locator('.loading').count(), 'still loading after 8 seconds'

@check('LADDER-TOAST: every rejected word gets a message')
def toast(app):
    p = app.page(); app.open(p, 'word-ladder', 'stage:word-ladder:3', 1)
    for n in (1, 2):
        app.type(p, 'אאאא'); p.keyboard.press('Enter'); p.wait_for_timeout(300)
        assert p.locator('.wl__toast').count(), f'no message on rejection {n}'
        p.wait_for_timeout(1800); [p.keyboard.press('Backspace') for _ in range(4)]

@check('FIRST-ROUND: glance waits until the rules are closed')
def glance(app):
    p = app.page(); s = 'stage:glance:1'; app.open(p, 'glance', s, 1, tour=False)
    assert p.locator('.tour').count(), 'the rules did not open'
    p.wait_for_timeout(5000); app.close_tour(p); p.wait_for_timeout(100)
    text = p.locator('.page--play').inner_text()
    assert 'לגעת ב' not in text, 'the pattern already played behind the rules'

@check('HOME-PLAY: the main button is visible on a small iPhone')
def home(app):
    p = app.page(375, 667); p.wait_for_timeout(1200); app.close_tour(p); p.wait_for_timeout(500)
    ok = p.evaluate("""()=>{const b=[...document.querySelectorAll('.hm__card button, button.hm__card, .hm__card')].filter(e=>e.innerText&&e.innerText.includes('לשחק')).pop();if(!b)return 'no button';
      const t=[...b.querySelectorAll('*'),b].filter(e=>e.innerText&&e.innerText.trim()==='לשחק').pop()||b;const r=t.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!e&&(t===e||t.contains(e)||e.contains(t)&&e.closest('.hm__card')!==null)}""")
    assert ok is True, f'covered or cut off ({ok})'

@check('COUNTRY-NAMES: everyday country names are found')
def countries(app):
    p = app.page(); app.open(p, 'worldle', 'stage:worldle:1', 1); missing = []
    for name in ['ארה״ב', 'סעודיה', 'אנגליה', 'גרוזיה']:
        p.fill('.geo-in__field', name); p.wait_for_timeout(150)
        if not p.locator('.geo-in__list button').count(): missing.append(name)
    p.fill('.geo-in__field', 'ניגר'); p.wait_for_timeout(150)
    first = p.locator('.geo-in__list button').first.inner_text()
    assert not missing and first != 'ניגריה', f'not found: {missing}; ניגר offers {first}'

if __name__ == '__main__':
    bad = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch(**({'executable_path': CHROME, 'args': ['--no-sandbox']} if CHROME else {}))
        for name, fn in results:
            try: fn(App(b)); print('PASS', name)
            except AssertionError as e: bad += 1; print('FAIL', name, '->', e)
            except Exception as e: bad += 1; print('ERROR', name, '->', str(e)[:200])
        b.close()
    sys.exit(1 if bad else 0)
