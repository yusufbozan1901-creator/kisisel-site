import * as React from 'react';
import { pushAction } from '@/app/panel/actions';

// The panel as an app on the phone, and its notifications

export type PushState =
  | 'loading'
  | 'unsupported'
  /** iPhones only offer notifications to apps on the home screen */
  | 'needs-app'
  | 'blocked'
  | 'off'
  | 'on';

export const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

export const isApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);

const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function startWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('/panel-sw.js', { scope: '/panel', updateViaCache: 'none' });
}

// "ready" waits forever when the worker could not start
const getWorker = () => navigator.serviceWorker.getRegistration('/panel');

export async function readPushState(): Promise<PushState> {
  if (!canPush()) return isIos() && !isApp() ? 'needs-app' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  return (await (await getWorker())?.pushManager.getSubscription()) ? 'on' : 'off';
}

function toBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, (character) => character.charCodeAt(0));
}

const isSameKey = (subscription: PushSubscription, key: Uint8Array) => {
  const used = subscription.options.applicationServerKey;
  return used !== null && new Uint8Array(used).join() === key.join();
};

async function subscribe(pushKey: string): Promise<string> {
  const worker = await getWorker();
  if (!worker) return 'Bildirimler hazırlanamadı. Sayfayı yenileyip tekrar dene.';
  const key = toBytes(pushKey);
  let subscription = await worker.pushManager.getSubscription();
  if (subscription && !isSameKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return pushAction({ kind: 'on', device: subscription.toJSON() });
}

/** Must be called by a tap; phones only ask for permission then. Returns what went wrong, or nothing. */
export async function turnOnPush(pushKey: string): Promise<string> {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'İzin vermediğin için bildirimler açılmadı.';
    return await subscribe(pushKey);
  } catch {
    return 'Bildirimler açılamadı. İnternetini kontrol edip tekrar dene.';
  }
}

export async function turnOffPush(): Promise<string> {
  try {
    const subscription = await (await getWorker())?.pushManager.getSubscription();
    if (!subscription) return '';
    await subscription.unsubscribe();
    return await pushAction({ kind: 'off', endpoint: subscription.endpoint });
  } catch {
    return 'Bağlantı kurulamadı. Tekrar dene.';
  }
}

export async function testPush(): Promise<string> {
  try {
    const subscription = await (await getWorker())?.pushManager.getSubscription();
    if (!subscription) return 'Bu telefonda bildirimler kapalı görünüyor. Kapatıp yeniden aç.';
    return await pushAction({ kind: 'test', endpoint: subscription.endpoint });
  } catch {
    return 'Bağlantı kurulamadı. Tekrar dene.';
  }
}

/** Tells the site again about a phone that has notifications on: its address or the panel's password may have changed. */
export async function renewPush(pushKey: string): Promise<void> {
  if (pushKey && (await readPushState()) === 'on') await subscribe(pushKey);
}

/** The number on the app's icon. Opening the panel also clears what the phone already showed. */
export async function showCount(count: number): Promise<void> {
  if ('setAppBadge' in navigator) await navigator.setAppBadge(count);
  if (!('serviceWorker' in navigator)) return;
  for (const shown of (await (await getWorker())?.getNotifications()) ?? []) shown.close();
}

// ---------------------------------------------------------------- installing

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();
const setInstallEvent = (event: InstallEvent | null) => {
  installEvent = event;
  listeners.forEach((notify) => notify());
};

if (typeof window !== 'undefined') {
  // Only Android and computers offer this; kept until the button is pressed
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setInstallEvent(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => setInstallEvent(null));
}

const listen = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

/** Opens the phone's own install question, or null when it has to be done from the browser's menu. */
export function useInstall(): (() => void) | null {
  const event = React.useSyncExternalStore(listen, () => installEvent, () => null);
  if (!event) return null;
  return () => {
    setInstallEvent(null);
    void event.prompt();
  };
}
