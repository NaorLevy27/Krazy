// Opens a Krazy account from a username and a password. No email is asked for or sent: the
// address below is only the key Supabase Auth files the account under.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Must match nameKey/emailFor in apps/web/src/online/api.ts and krazy.name_key in the database. */
const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const nameKey = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\s'"׳״._-]+/g, '')
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c]);
async function emailFor(s: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nameKey(s)));
  return `${[...new Uint8Array(hash)].slice(0, 20).map((b) => b.toString(16).padStart(2, '0')).join('')}@players.krazy.example`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  const username = typeof body.username === 'string' ? body.username.trim().replace(/\s+/g, ' ') : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const key = nameKey(username);
  if (!/^[\p{L}\p{N} '"׳״._-]{2,20}$/u.test(username) || key.length < 2) return reply(400, { error: 'bad_name' });
  if (password.length < 8 || password.length > 72) return reply(400, { error: 'bad_password' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const who = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const { data: verdict, error: checkError } = await admin.rpc('kz_signup_check', { p_username: username, p_who: who });
  if (checkError) return reply(500, { error: 'server' });
  if (verdict !== 'ok') return reply(verdict === 'taken' ? 409 : 429, { error: verdict });

  const { data, error } = await admin.auth.admin.createUser({ email: await emailFor(username), password, email_confirm: true });
  if (error || !data.user) return reply(error?.status === 422 ? 409 : 500, { error: error?.status === 422 ? 'taken' : 'server' });
  const { error: profileError } = await admin.rpc('kz_new_profile', { p_id: data.user.id, p_username: username });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return reply(500, { error: 'server' });
  }
  return reply(200, { ok: true });
});
