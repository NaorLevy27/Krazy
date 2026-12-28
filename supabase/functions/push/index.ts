// Sends a phone notification: an invitation to a match, "they are waiting in the room", or a
// friend request. The caller only names what they did; the database checks that it happened, that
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  let body: { kind?: unknown; id?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: who } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
  if (!who?.user) return reply(401, { error: 'signed_out' });

  let { data: keys, error } = await admin.rpc('kz_push_keys', { p_pub: null, p_priv: null });
  if (!error && !keys) {
    const made = webpush.generateVAPIDKeys();
    ({ data: keys, error } = await admin.rpc('kz_push_keys', { p_pub: made.publicKey, p_priv: made.privateKey }));
  }
  if (error || !keys) return reply(500, { error: 'server' });
  if (body.kind === 'key') return reply(200, { key: keys.pub });

  const kind = body.kind as keyof typeof KINDS;
  if (!Object.hasOwn(KINDS, kind) || typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) return reply(400, { error: 'bad_request' });
  const { data: job, error: jobError } = await admin.rpc('kz_push_job', { p_from: who.user.id, p_kind: kind, p_id: body.id });
  if (jobError) return reply(500, { error: 'server' });
  if (!job) return reply(200, { sent: 0 });

  const { ttl, ...text } = KINDS[kind](job.from, job.total ?? 1);
  const payload = JSON.stringify({ ...text, kind, url: kind === 'friend' ? '#/friends' : `#/friends?room=${body.id}`, tag: kind === 'friend' ? 'friend' : 'match' });
  const sent = await Promise.all(
    job.subs.map(async (sub: { endpoint: string; keys: { p256dh: string; auth: string } }) => {
      try {
        const r = webpush.generateRequestDetails(sub, payload, { TTL: ttl, urgency: 'high', vapidDetails: { subject: 'https://naorlevy27.github.io/Krazy/', publicKey: keys.pub, privateKey: keys.priv } });
        const { 'Content-Length': _, ...headers } = r.headers as Record<string, string>;
        const res = await fetch(r.endpoint, { method: 'POST', headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)])), body: r.body });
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
});
