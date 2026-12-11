// Sends the night's countdown SMS through Brevo, at the minute it is due.
//
// Each night has a message file, apps/web/src/countdown/sms/<date>.json, written only once
// Naor approved the text: { "text": "…", "approved": true }. Doors 1–14 (12.12–25.12) go out at
// 23:00 Israel time with a link to that night's door; the gift (26.12) goes out at midnight
// with the link to Krazy itself.
//
// Run by .github/workflows/countdown-sms.yml a little before each slot, and whenever a message
// is approved. A run within 25 minutes before a slot waits for it; a run up to 4 hours after
// it (a late approval) sends at once. Nothing approved, or already sent: nothing happens.
// A sent message leaves ops/countdown/sent/<date>.json, so it never goes twice.
//
// Env: BREVO_API_KEY, KRAZY_SMS_TO (her number, e.g. 9725XXXXXXXX), DRY_RUN=1 to only print.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://naorlevy27.github.io/Krazy/';
const SENDER = 'Krazy';
const FIRST = Date.UTC(2026, 11, 12);
const DAY = 86_400_000;
const EARLY = 25 * 60_000;
const LATE = 4 * 3_600_000;

/** Every slot: the night it belongs to, when it goes out (ms) and the link it carries. */
export function slots() {
  const out = [];
  for (let i = 0; i < 14; i++) {
    const date = new Date(FIRST + i * DAY).toISOString().slice(0, 10);
    out.push({ date, at: Date.parse(`${date}T23:00:00+02:00`), link: `${SITE}#/c/${i + 1}` });
  }
  out.push({ date: '2026-12-26', at: Date.parse('2026-12-26T00:00:00+02:00'), link: SITE });
  return out;
}

/** The slots a run at `now` is responsible for, in order (25.12's and the gift's windows overlap). */
export const due = (now) => slots().filter((s) => now >= s.at - EARLY && now <= s.at + LATE);

export function compose(text, link) {
  return `${text.trim()}\n${link}`;
}

const messagePath = (date) => `apps/web/src/countdown/sms/${date}.json`;
const sentPath = (date) => `ops/countdown/sent/${date}.json`;

async function main() {
  const todo = due(Date.now());
  if (!todo.length) return console.log('No slot due now.');
  for (const slot of todo) await sendSlot(slot);
}

async function sendSlot(slot) {
  if (existsSync(sentPath(slot.date))) return console.log(`${slot.date}: already sent.`);
  if (!existsSync(messagePath(slot.date))) return console.log(`${slot.date}: no approved message, nothing sent.`);
  const msg = JSON.parse(readFileSync(messagePath(slot.date), 'utf8'));
  if (!msg.approved || !msg.text?.trim()) return console.log(`${slot.date}: message not approved, nothing sent.`);

  const content = compose(msg.text, slot.link);
  const wait = slot.at - Date.now();
  if (wait > 0) {
    console.log(`${slot.date}: waiting ${Math.round(wait / 1000)}s for ${new Date(slot.at).toISOString()}`);
    await new Promise((r) => setTimeout(r, wait));
  }
  if (process.env.DRY_RUN) return console.log(`DRY RUN, would send:\n${content}`);

  const key = process.env.BREVO_API_KEY;
  const to = process.env.KRAZY_SMS_TO?.replace(/[^\d]/g, '');
  if (!key || !to) throw new Error('BREVO_API_KEY and KRAZY_SMS_TO must be set as repository secrets.');

  const res = await fetch('https://api.brevo.com/v3/transactionalSMS/send', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: SENDER, recipient: to, content, type: 'transactional', unicodeEnabled: true, tag: 'krazy-countdown' }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Brevo answered ${res.status}: ${body}`);
  writeFileSync(sentPath(slot.date), JSON.stringify({ sentAt: new Date().toISOString(), brevo: JSON.parse(body || '{}') }, null, 2) + '\n');
  console.log(`${slot.date}: sent.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
