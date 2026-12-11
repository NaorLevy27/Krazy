# The birthday countdown

From 12.12 to 25.12 one door opens each night at 23:00 (Israel time) in the countdown calendar,
`#/c`, each holding a puzzle from one of Krazy's games. Krazy itself opens at midnight on 26.12.
Until then, a phone that has never opened Krazy sees only the calendar. Devices that already
went through the welcome screen see the full app as before.

Each night an SMS from "Krazy" goes out through Brevo, but only once Naor has approved its text.

## How a night goes

1. In the evening a scheduled Claude task drafts the night's line and asks Naor to approve it,
   fix it, or write his own.
2. The approved text goes to `apps/web/src/countdown/sms/<date>.json`
   (`{ "text": "…", "approved": true }`) and is pushed to main. The door shows it too.
3. `.github/workflows/countdown-sms.yml` runs at 22:40, waits for 23:00 and sends the text with
   the link to that night's door. A text approved after 23:00 goes out right away, until 03:00.
   The gift message (the file for 2026-12-26) goes out at midnight with the link to Krazy.
4. A sent message leaves `ops/countdown/sent/<date>.json`, so it never goes twice.

## One-time setup

In Brevo:
- Register the sender ID `Krazy` for Israel (Senders & IP › SMS). Brevo has to approve it first.
- Buy SMS credits.
- Create an API key (SMTP & API › API keys).

In GitHub (repository › Settings › Secrets and variables › Actions › New repository secret):
- `BREVO_API_KEY`: the key from Brevo.
- `KRAZY_SMS_TO`: her number in international form, e.g. `9725XXXXXXXX`.

To test without sending: Actions › Countdown SMS › Run workflow. With no approved message due,
it only logs. Locally: `DRY_RUN=1 node ops/countdown/send-sms.mjs`.

The doors, their games and the dates are in `apps/web/src/countdown/plan.ts`.
