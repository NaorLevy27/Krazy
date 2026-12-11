import { giftOpen } from './plan';

/** The line over the clock: it gets warmer as the day gets closer. */
export function headline(daysLeft: number, now = Date.now()): string {
  if (giftOpen(now)) return 'הגיע היום 🎂';
  if (daysLeft >= 10) return 'עוד קצת…';
  if (daysLeft >= 4) return 'עוד טיפה…';
  if (daysLeft >= 2) return 'כמעט…';
  if (daysLeft === 1) return 'מחר כבר!';
  return 'עוד רגע…';
}
