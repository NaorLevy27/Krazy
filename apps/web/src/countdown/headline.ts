import { giftOpen } from './plan';

/** The line over the clock: a different one every day, warmer as the day gets closer. */
export const HEADLINES: Record<string, string> = {
  '2026-12-12': 'עוד קצת…',
  '2026-12-13': 'עוד טיפה…',
  '2026-12-14': 'איזו ציפייה!!',
  '2026-12-15': 'מתקרבים…',
  '2026-12-16': 'סבלנות, יפה שלי',
  '2026-12-17': 'כבר מרגישה את זה?',
  '2026-12-18': 'חצי הדרך מאחורייך',
  '2026-12-19': 'עוד שבוע!',
  '2026-12-20': 'הלב כבר דופק',
  '2026-12-21': 'עוד כמה לילות…',
  '2026-12-22': 'כמעט, כמעט',
  '2026-12-23': 'עוד שלושה לילות!',
  '2026-12-24': 'עוד יומיים!',
  '2026-12-25': 'מחר כבר!',
};

/** Today's date in Israel (winter time, UTC+2), YYYY-MM-DD. */
export const israelDate = (now: number) => new Date(now + 2 * 3_600_000).toISOString().slice(0, 10);

export function headline(now: number): string {
  if (giftOpen(now)) return 'הגיע היום 🎂';
  return HEADLINES[israelDate(now)] ?? 'עוד קצת…';
}
