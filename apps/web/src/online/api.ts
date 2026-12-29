/*
 * The line to Krazy's server (Supabase). Plain requests: sign in, refresh, and call one of the
 * server's functions. The key below is the public one, meant to ship with the app; what a
 * player may see or change is decided on the server.
 */
const URL_ = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'https://vlgufhbavvqshhejtadc.supabase.co';
const KEY = (import.meta.env.VITE_SERVER_KEY as string | undefined) ?? 'sb_publishable_pGPnn1ulLKw5PfwXWMJglw_Aap4Kag1';

export interface Session {
  readonly id: string;
  readonly name: string;
  readonly access: string;
  readonly refresh: string;
  /** When the access token runs out. */
  readonly until: number;
}

export class ServerError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}

async function request<T>(path: string, body: unknown, token?: string, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
  let res: Response;
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), 15_000);
  try {
    res = await fetch(`${URL_}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', apikey: KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
  } catch {
    throw new ServerError('offline', 0);
  } finally {
    window.clearTimeout(timer);
  }
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    // Not from the server itself (a gateway page): handled by its status.
  }
  if (!res.ok) throw new ServerError(String(data?.error ?? data?.error_code ?? data?.message ?? 'server'), res.status);
  return data as T;
}

/* ---------- names: must match supabase/functions/signup and krazy.name_key ---------- */
const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export const nameKey = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\s'"׳״._-]+/g, '')
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c]!);
export async function emailFor(name: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nameKey(name)));
  return `${[...new Uint8Array(hash)].slice(0, 20).map((b) => b.toString(16).padStart(2, '0')).join('')}@players.krazy.example`;
}

interface TokenReply {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_in: number;
  readonly user: { readonly id: string };
}
const toSession = (name: string, t: TokenReply): Session => ({ id: t.user.id, name, access: t.access_token, refresh: t.refresh_token, until: Date.now() + t.expires_in * 1000 });

export async function signIn(name: string, password: string): Promise<Session> {
  return toSession(name.trim(), await request<TokenReply>('/auth/v1/token?grant_type=password', { email: await emailFor(name), password }));
}

export async function signUp(name: string, password: string): Promise<Session> {
  await request('/functions/v1/signup', { username: name, password });
  return signIn(name, password);
}

/** A new password by the recovery code, and then in with it. */
export async function recover(name: string, code: string, password: string): Promise<Session> {
  await request('/functions/v1/recover', { username: name.trim(), code, password });
  return signIn(name, password);
}

export async function renew(s: Session): Promise<Session> {
  return toSession(s.name, await request<TokenReply>('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }));
}

export const setPassword = (password: string, current: string, token: string) => request('/auth/v1/user', { password, current_password: current }, token, 'PUT');
export const callServer = <T,>(fn: string, args: Record<string, unknown>, token: string) => request<T>(`/rest/v1/rpc/${fn}`, args, token);
/** The one function that needs no account. */
export const callOpen = (fn: string, args: Record<string, unknown>) => request<unknown>(`/rest/v1/rpc/${fn}`, args);
export const callEdge = <T,>(fn: string, body: Record<string, unknown>, token: string) => request<T>(`/functions/v1/${fn}`, body, token);
export const endSession = (token: string) => request('/auth/v1/logout?scope=local', {}, token);
