/*
 * The nightly messages, one JSON file per night in ./sms, named by date (2026-12-12.json):
 *   { "text": "…", "approved": true }
 * A file appears only once Naor approved the text; the SMS sender sends exactly what is here,
 * and the door shows it too.
 */

export interface NightMessage {
  readonly text: string;
  readonly approved: boolean;
}

const files = import.meta.glob<NightMessage>('./sms/*.json', { eager: true, import: 'default' });

const byDate = new Map(Object.entries(files).map(([path, m]) => [path.slice(-15, -5), m]));

/** The approved message for a night, if there is one. */
export function messageFor(date: string): string | undefined {
  const m = byDate.get(date);
  return m?.approved ? m.text : undefined;
}
