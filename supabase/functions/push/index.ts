// Sends a phone notification: an invitation to a match, "they are waiting in the room", or a
// friend request; every morning, that the day's games are here; and that a building in the city is done. The caller only names what they did; the database checks that it happened, that
// it was theirs, and that it was not sent before, and says which phones to write to.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const KINDS = {
  invite: (from: string, total: number) => ({ title: `הזמנה למשחק מ${from} ⚔️`, body: total > 1 ? `הטוב מ־${total}, עכשיו בלייב. נגיעה, ומשחקים.` : 'סבב אחד, עכשיו בלייב. נגיעה, ומשחקים.', ttl: 170 }),
  ready: (from: string) => ({ title: `${from} בחדר! 🔥`, body: 'מחכים רק לך. נגיעה, ומתחילים.', ttl: 170 }),
  friend: (from: string) => ({ title: `בקשת חברות מ${from}`, body: 'נגיעה, ואפשר לאשר ולשחק.', ttl: 86_400 }),
} as const;
/** One for each day of the week, from Sunday. */
const MORNINGS = ['שבוע חדש, שלושה משחקונים חדשים.', 'שלושה משחקונים לקפה של הבוקר.', 'המשחקונים של היום כבר כאן.', 'אמצע השבוע, זמן להפסקה קטנה.', 'שלושה משחקונים לפני הסופ״ש.', 'משחקוני שישי מחכים.', 'שבת, קפה, ושלושה משחקונים.'];

interface Sub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  let body: { kind?: unknown; id?: unknown; secret?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let { data: keys, error } = await admin.rpc('kz_push_keys', { p_pub: null, p_priv: null });
  if (!error && !keys) {
    const made = webpush.generateVAPIDKeys();
    ({ data: keys, error } = await admin.rpc('kz_push_keys', { p_pub: made.publicKey, p_priv: made.privateKey }));
  }
  if (error || !keys) return reply(500, { error: 'server' });
  /** Writes to every phone, and forgets those that no longer listen. How many took it. */
  const send = async (subs: Sub[], message: Record<string, string>, ttl: number, urgency: 'high' | 'normal') => {
    const sent = await Promise.all(
      subs.map(async (sub) => {
        try {
          const r = webpush.generateRequestDetails(sub, JSON.stringify(message), { TTL: ttl, urgency, vapidDetails: { subject: 'https://naorlevy27.github.io/Krazy/', publicKey: keys.pub, privateKey: keys.priv } });
          const headers = Object.fromEntries(Object.entries(r.headers).filter(([k]) => k !== 'Content-Length').map(([k, v]) => [k, String(v)]));
          const res = await fetch(r.endpoint, { method: 'POST', headers, body: r.body });
          await res.body?.cancel();
          if (res.status === 404 || res.status === 410) await admin.rpc('kz_push_gone', { p_endpoint: sub.endpoint });
          else if (!res.ok) console.error('push refused', new URL(r.endpoint).host, res.status);
          return res.ok;
        } catch (e) {
          console.error('push failed', String(e));
          return false;
        }
      }),
    );
    return reply(200, { sent: sent.filter(Boolean).length });
  };

  // The morning clock: it carries the database's own secret instead of a player.
  if (body.kind === 'daily') {
    const { data: subs } = await admin.rpc('kz_push_daily_job', { p_secret: String(body.secret ?? '') });
    if (!subs) return reply(200, { sent: 0 });
    const day = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' })).getDay();
    return send(subs, { title: 'האתגר היומי מחכה 🎲', body: `${MORNINGS[day]} על שלושתם בונוס 5 ★`, kind: 'daily', url: '#/daily', tag: 'daily' }, 36_000, 'normal');
  }

  // Every few minutes, when something in someone's city was just finished.
  if (body.kind === 'city') {
    const { data: jobs } = await admin.rpc('kz_push_city_job', { p_secret: String(body.secret ?? '') });
    let sent = 0;
    for (const j of (jobs ?? []) as { name: string | null; level: number; subs: Sub[] }[]) {
      const what = j.name === null ? 'שכונה חדשה נפתחה' : j.level === 1 ? `${j.name}: הבנייה הסתיימה` : `${j.name}: רמה ${j.level}`;
      const res = await send(j.subs, { title: `${what} 🎉`, body: 'יש פועל פנוי, ויש מה לבנות.', kind: 'city', url: '#/world', tag: 'city' }, 7_200, 'normal');
      sent += ((await res.json()) as { sent: number }).sent;
    }
    return reply(200, { sent });
  }

  const { data: who } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
  if (!who?.user) return reply(401, { error: 'signed_out' });

  if (body.kind === 'key') return reply(200, { key: keys.pub });

  // Friends called to a room: everyone called and not rung yet, at once.
  if (body.kind === 'party') {
    if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) return reply(400, { error: 'bad_request' });
    const { data: call } = await admin.rpc('kz_push_party', { p_from: who.user.id, p_party: body.id });
    if (!call) return reply(200, { sent: 0 });
    return send(call.subs, { title: `${call.from} פתח חדר, ויש לך מקום 👥`, body: 'נגיעה, ונכנסים.', kind: 'party', url: `#/party/${call.code}`, tag: 'party' }, 170, 'high');
  }

  const kind = body.kind as keyof typeof KINDS;
  if (!Object.hasOwn(KINDS, kind) || typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) return reply(400, { error: 'bad_request' });
  const { data: job, error: jobError } = await admin.rpc('kz_push_job', { p_from: who.user.id, p_kind: kind, p_id: body.id });
  if (jobError) return reply(500, { error: 'server' });
  if (!job) return reply(200, { sent: 0 });

  const { ttl, ...text } = KINDS[kind](job.from, job.total ?? 1);
  return send(job.subs, { ...text, kind, url: kind === 'friend' ? '#/friends' : `#/friends?room=${body.id}`, tag: kind === 'friend' ? 'friend' : 'match' }, ttl, 'high');
});
