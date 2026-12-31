import { useSyncExternalStore } from 'react';

/*
 * With and without the net: whether there is one now, whether the whole app is already on this
 * phone, and whether it sits on the home screen like any other app.
 */
const heard = new Set<() => void>(), tell = () => heard.forEach((f) => f());
const watch = (f: () => void) => (heard.add(f), () => void heard.delete(f));

let line = typeof navigator === 'undefined' || navigator.onLine !== false;
let ready = false;
/** Chrome's own question, kept until it is asked for. */
interface Ask extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}
let ask: Ask | null = null, added = false;

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Everything the app is made of was fetched and kept: from here on it opens with no net. */
async function look(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.active) return;
    const kept = (await caches.keys()).find((k) => k.includes('precache'));
    if (kept && (await (await caches.open(kept)).keys()).length > 0) (ready = true), tell();
  } catch {
    // Not able to: nothing is promised.
  }
}
export function startNet(): void {
  const set = (on: boolean) => () => ((line = on), tell());
  window.addEventListener('online', set(true));
  window.addEventListener('offline', set(false));
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ask = e as Ask;
    tell();
  });
  window.addEventListener('appinstalled', () => ((added = true), (ask = null), tell()));
  if ('serviceWorker' in navigator) void look();
}
export const useLine = (): boolean => useSyncExternalStore(watch, () => line);
export const useKept = (): boolean => useSyncExternalStore(watch, () => ready);

/** 'ask': the phone can be asked; 'apple' and 'other': by hand; 'in': it is there already. */
export type Install = 'in' | 'ask' | 'apple' | 'other';
const how = (): Install => (added || standalone() ? 'in' : ask ? 'ask' : isApple() ? 'apple' : 'other');
export const useInstall = (): Install => useSyncExternalStore(watch, how);
export async function install(): Promise<boolean> {
  const e = ask;
  if (!e) return false;
  ask = null;
  await e.prompt();
  const yes = (await e.userChoice).outcome === 'accepted';
  tell();
  return yes;
}

const TOLD = 'kz-install-told', SAID = 'kz-offline-told';
const once = (key: string) => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
};
const note = (key: string) => {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Said again next time.
  }
  tell();
};
/** Home offers the installing once; after that it waits in the settings. */
export const useInstallOffer = (): boolean => useSyncExternalStore(watch, () => how() !== 'in' && !once(TOLD));
export const installTold = () => note(TOLD);
export const keptTold = () => once(SAID);
export const tellKept = () => note(SAID);
