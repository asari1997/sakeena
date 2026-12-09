/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { Serwist } from 'serwist';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
});

serwist.addEventListeners();

// ============================================================================
// PUSH NOTIFICATION, PERIODIC REMINDER & NOTIFICATION CLICK HANDLER (SAKEENA)
// ============================================================================

interface PushPayload {
  title?: string;
  body?: string;
  tag?: string;
  url?: string;
}

// 1. Terima Web Push dari Server (Reminder Harian / Pekanan)
self.addEventListener('push', (event: PushEvent) => {
  let payload: PushPayload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || 'Pengingat Sakeena';
  const options: NotificationOptions = {
    body:
      payload.body ||
      'Ada jadwal keluarga, menu masak, atau daftar belanja yang perlu dicek.',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    tag: payload.tag || 'sakeena-reminder',
    data: {
      url: payload.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// 2. Periodic Background Sync (Otomatis berjalan di PWA terinstall yang mendukung)
self.addEventListener('periodicsync', (event: Event) => {
  const periodicEvent = event as ExtendableEvent & { tag?: string };
  if (periodicEvent.tag === 'sakeena-daily-check') {
    periodicEvent.waitUntil(
      self.registration.showNotification('Sakeena • Sapaan Keluarga', {
        body: 'Cek agenda keluarga, menu masak hari ini, dan daftar belanja.',
        icon: '/icons/icon-192x192.png',
        tag: 'sakeena-daily-periodic',
        data: { url: '/' },
      })
    );
  }
});

// 3. Buka atau fokuskan tab aplikasi saat notifikasi diketuk
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  const targetUrl: string = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(targetUrl) && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});