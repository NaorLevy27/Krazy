"""
Builds the Hebrew Wordle word lists from wordfreq (https://github.com/rspeer/wordfreq).
wordfreq data is CC BY-SA 4.0, so packages/lexicon/data/he-wordle.json carries the same license.

  pip install wordfreq
  python tools/build_wordle_lexicon.py

answers: common base-looking words (no conjunction/preposition prefixes), ordered by frequency.
guesses: every reasonably attested five-letter word, so real guesses are rarely rejected.
All words are stored normalized: final letters (ך ם ן ף ץ) become their regular forms.
"""
import json
import re
from pathlib import Path

from wordfreq import top_n_list, zipf_frequency

FINALS = str.maketrans('ךםןףץ', 'כמנפצ')
HEBREW = re.compile(r'^[א-ת]+$')
FINAL_LETTERS = set('ךםןףץ')
PREFIXES = set('הבלמשכו')
# Proper nouns that are frequent but make poor answers.
BLOCK = {'פוטינ', 'קרלוס', 'זכריה', 'יריחו', 'מינכנ', 'אילנה', 'פנינה', 'אשכנז', 'לסבית', 'ישראל', 'יהודה', 'אברהם', 'יעקב', 'אהרון', 'שמואל', 'יוסף', 'אמריקה', 'אירופה', 'לונדון', 'מיכאל', 'דניאל', 'נתניהו', 'גרמניה', 'צרפת', 'ברלין', 'בריטניה', 'רוסיה', 'פריז', 'רומא', 'סוריה', 'מצרים', 'לבנון', 'ירדן', 'אנגליה', 'קנדה', 'יפן', 'סין', 'אוסטרליה', 'שרון', 'אריאל', 'ברק', 'פרס', 'דוד', 'אליהו', 'יצחק', 'משה', 'אהוד', 'אילן', 'יוני', 'יולי', 'אוגוסט', 'אוקטובר', 'נובמבר', 'דצמבר', 'ינואר', 'פברואר', 'אפריל', 'ספטמבר'}

ANSWER_COUNT = 2500
GUESS_MIN_ZIPF = 1.8
LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת'  # 22 regular letters, packed as a..v

def valid_shape(w: str) -> bool:
    if not HEBREW.match(w) or len(w) != 5:
        return False
    # A final letter anywhere but the end means a typo or a joined form.
    if any(ch in FINAL_LETTERS for ch in w[:-1]):
        return False
    # Web noise like "ששששש" or "אאאהה": too few distinct letters, or a letter three times in a row.
    if len(set(w)) < 3 or re.search(r'(.)\1\1', w):
        return False
    return True

def main() -> None:
    words = top_n_list('he', 400_000)
    five = [w for w in words if valid_shape(w)]
    four = {w for w in top_n_list('he', 60_000) if HEBREW.match(w) and len(w) == 4}

    def looks_prefixed(w: str) -> bool:
        return w[0] == 'ו' or (w[0] in PREFIXES and w[1:] in four)

    answers: list[str] = []
    seen: set[str] = set()
    for w in five:
        n = w.translate(FINALS)
        if n in seen or w in BLOCK or n in BLOCK or looks_prefixed(w):
            continue
        seen.add(n)
        answers.append(n)
        if len(answers) == ANSWER_COUNT:
            break

    guesses = sorted({w.translate(FINALS) for w in five if zipf_frequency(w, 'he') >= GUESS_MIN_ZIPF} | set(answers))

    out = Path(__file__).resolve().parents[1] / 'packages/lexicon/data/he-wordle.json'
    pack = lambda ws: ''.join(chr(97 + LETTERS.index(ch)) for w in ws for ch in w)
    out.write_text(json.dumps({'source': 'wordfreq (CC BY-SA 4.0)', 'length': 5, 'answers': pack(answers), 'guesses': pack(guesses)}), encoding='utf-8')
    print(f'answers: {len(answers)}  guesses: {len(guesses)}  -> {out}')
    print('first 80 answers:', ' '.join(answers[:80]))
    print('answers 1500-1560:', ' '.join(answers[1500:1560]))

if __name__ == '__main__':
    main()
