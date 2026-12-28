import { useSyncExternalStore } from 'react';
import { callPush, rpc } from './account';

/* Phone notifications: a friend invites you, and the phone says so also when Krazy is closed. */

/** 'install': an iPhone allows them only to an app on the Home Screen. 'none': this browser has none. */
export type PushState = 'on' | 'off' | 'denied' | 'install' | 'none';

const DONE = 'krazy.push';
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function look(): PushState {
  if (!able()) return isApple() && !window.matchMedia('(display-mode: standalone)').matches ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && localStorage.getItem(DONE) === '1' ? 'on' : 'off';
}
let now: PushState | null = null;
const listeners = new Set<() => void>();
const set = (s: PushState) => {
  now = s;
  listeners.forEach((l) => l());
};
export const pushState = () => (now ??= look());
export const usePush = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    pushState,
  );

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const text = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '');

async function register(): Promise<void> {
  const reg = await navigator.serviceWorker.ready;
  const { key } = await callPush<{ key: string }>('key');
  let sub = await reg.pushManager.getSubscription();
  if (sub && text(sub.options.applicationServerKey) !== key) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await rpc('kz_push_on', { p_endpoint: sub.endpoint, p_p256dh: text(sub.getKey('p256dh')), p_auth: text(sub.getKey('auth')) });
  if (!dailyOn()) await rpc('kz_push_daily', { p_endpoint: sub.endpoint, p_on: false });
  localStorage.setItem(DONE, '1');
}

/** Asked for by a tap: the phone shows its own question, and this phone is written down. */
export async function turnOn(): Promise<PushState> {
  if (!able()) return pushState();
  // First of all, still within the tap: iPhones allow the question only then.
  const said = await Notification.requestPermission();
  if (said === 'granted') await register();
  set(look());
  return pushState();
}

/** On every start: the phone may have changed its address, or another player signed in. */
export async function keepOn(): Promise<void> {
  if (able() && Notification.permission === 'granted') await register().catch(() => undefined);
  set(look());
}

const DAILY = 'krazy.push.daily';
export const dailyOn = () => localStorage.getItem(DAILY) !== '0';
/** The morning notification, on this phone. */
export async function setDaily(on: boolean): Promise<void> {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub) await rpc('kz_push_daily', { p_endpoint: sub.endpoint, p_on: on });
  localStorage.setItem(DAILY, on ? '1' : '0');
}

/** This phone stops getting this player's notifications. */
export async function turnOff(): Promise<void> {
  if (!able() || !localStorage.getItem(DONE)) return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub) await rpc('kz_push_off', { p_endpoint: sub.endpoint }).catch(() => undefined);
  localStorage.removeItem(DONE);
  set(look());
}
