// A new password for someone who kept their recovery code. The code itself is the proof, so this
// function takes no session: it checks the code, sets the password, and spends the code.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  let body: { username?: unknown; code?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const code = typeof body.code === 'string' ? body.code : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (username.length < 2 || username.length > 20 || code.length < 12 || code.length > 40) return reply(400, { error: 'bad_code' });
  if (password.length < 8 || password.length > 72) return reply(400, { error: 'bad_password' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: user, error } = await admin.rpc('kz_recovery_check', { p_username: username, p_code: code });
  if (error) return error.message.includes('slow_down') ? reply(429, { error: 'slow_down' }) : reply(500, { error: 'server' });
  if (!user) return reply(400, { error: 'bad_code' });
  const { error: setError } = await admin.auth.admin.updateUserById(user as string, { password });
  if (setError) return reply(setError.status === 422 ? 400 : 500, { error: setError.status === 422 ? 'bad_password' : 'server' });
  const { error: doneError } = await admin.rpc('kz_recovery_done', { p_user: user });
  if (doneError) return reply(500, { error: 'server' });
  return reply(200, { ok: true });
});
