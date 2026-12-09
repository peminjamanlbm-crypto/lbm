import { Peminjaman } from '../types';
import { getPengaturan } from './storage';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface LoanChange {
  kind: 'pinjam' | 'kembali';
  loan: Peminjaman;
}

const SW_URL = '/sw.js';
const NOTIFICATION_URL = '/?role=pemantau';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission as NotificationPermissionState;
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded && !sessionStorage.getItem('maktabah_sw_reloaded_v4')) {
      reloaded = true;
      sessionStorage.setItem('maktabah_sw_reloaded_v4', '1');
      window.location.reload();
    }
  });

  const register = () => {
    navigator.serviceWorker
      .register(SW_URL, { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => undefined))
      .catch((err) => {
        console.warn('[notifications] Service worker registration failed:', err);
      });
  };
  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}

async function getNotificationRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return await navigator.serviceWorker.register(SW_URL);
  } catch (err) {
    console.warn('[notifications] Service worker unavailable:', err);
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission !== 'default') {
    return Notification.permission as NotificationPermissionState;
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await getNotificationRegistration();
    }
    return result as NotificationPermissionState;
  } catch (err) {
    console.warn('[notifications] Permission request failed:', err);
    return 'default';
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registers a Web Push subscription with the local server so the pengurus
 * phone still gets notifications while the app is closed. Requires HTTPS
 * and internet on both the phone and the server; in-app SSE notifications
 * keep working without it.
 */
export async function subscribeToPushNotifications(): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return false;

  try {
    const registration = await getNotificationRegistration();
    if (!registration || !('pushManager' in registration)) return false;

    const keyResponse = await fetch('/api/push/public-key', { cache: 'no-store' });
    if (!keyResponse.ok) return false;
    const { publicKey } = await keyResponse.json();
    if (!publicKey) return false;

    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ||
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));

    const saveResponse = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription),
    });
    return saveResponse.ok;
  } catch (err) {
    console.warn('[notifications] Push subscription failed:', err);
    return false;
  }
}

export function detectLoanChanges(prev: Peminjaman[], next: Peminjaman[]): LoanChange[] {
  if (!Array.isArray(next)) return [];
  const previousById = new Map((prev || []).map((loan) => [loan.id, loan]));
  const changes: LoanChange[] = [];
  for (const loan of next) {
    const before = previousById.get(loan.id);
    if (!before) {
      changes.push({ kind: 'pinjam', loan });
    } else if (before.status !== 'kembali' && loan.status === 'kembali') {
      changes.push({ kind: 'kembali', loan });
    }
  }
  return changes;
}

function formatKitabList(loan: Peminjaman): string {
  const names = (loan.kitabList || []).map((item) => item.nama).filter(Boolean);
  if (names.length === 0) return '-';
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1} kitab lain`;
}

function notificationIcon(): string {
  return getPengaturan().logoUrl || '/icons/icon-192.png';
}

async function showNotification(title: string, body: string, tag: string): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;
  const options = {
    body,
    icon: notificationIcon(),
    badge: '/icons/icon-192.png',
    tag,
    renotify: true,
    vibrate: [180, 90, 180],
    data: { url: NOTIFICATION_URL },
  } as NotificationOptions;

  try {
    const registration = await getNotificationRegistration();
    if (registration) {
      await registration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
  } catch (err) {
    console.warn('[notifications] Failed to show notification:', err);
  }
}

export async function showLoanNotification(change: LoanChange): Promise<void> {
  const { kind, loan } = change;
  const kitab = formatKitabList(loan);
  if (kind === 'pinjam') {
    await showNotification(
      'Peminjaman Baru',
      `${loan.santriNama} (${loan.santriKelas}) meminjam ${kitab}.`,
      `maktabah-pinjam-${loan.id}`
    );
  } else {
    await showNotification(
      'Pengembalian Kitab',
      `${loan.santriNama} mengembalikan ${kitab}.`,
      `maktabah-kembali-${loan.id}`
    );
  }
}

export async function showTestNotification(): Promise<void> {
  await showNotification(
    'Notifikasi Aktif',
    'HP ini akan menampilkan pemberitahuan setiap ada peminjaman atau pengembalian kitab.',
    'maktabah-notif-aktif'
  );
}
