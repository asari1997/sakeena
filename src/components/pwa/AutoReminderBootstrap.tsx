'use client';

import { useEffect } from 'react';
import { localDB } from '@/lib/db/dexie';
import { supabase } from '@/lib/supabase/client';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function AutoReminderBootstrap() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const rawProfile = localStorage.getItem('sakeena_member_profile');
    if (!rawProfile) return;
    const profile = JSON.parse(rawProfile);

    async function setupAutoPushAndReminders() {
      try {
        // 1. Pastikan izin notifikasi
        if (!('Notification' in window)) return;
        let permission = Notification.permission;
        if (permission === 'default') {
          permission = await Notification.requestPermission();
        }
        if (permission !== 'granted') return;

        // 2. Daftarkan Service Worker
        let registration: ServiceWorkerRegistration | null = null;
        if ('serviceWorker' in navigator) {
          try {
            registration = await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;
          } catch {
            // Mode dev tanpa sw.js
          }
        }

        // 3. Subscribe Web Push ke Supabase (agar cron server bisa kirim push saat app ditutup)
        const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (registration && vapidKey && 'pushManager' in registration) {
          let sub = await registration.pushManager.getSubscription();
          if (!sub) {
            sub = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidKey),
            });
          }

          const subJson = sub.toJSON();
          if (subJson.endpoint && subJson.keys) {
            await supabase.from('push_subscriptions').upsert(
              {
                family_id: profile.familyId,
                member_id: profile.memberId,
                endpoint: subJson.endpoint,
                p256dh: subJson.keys.p256dh,
                auth: subJson.keys.auth,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'endpoint' }
            );
          }
        }

        // 4. Reminder Harian Otomatis (1x per hari saat aplikasi dibuka)
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const dailyFlagKey = `sakeena_notified_daily_${todayStr}`;

        if (!localStorage.getItem(dailyFlagKey)) {
          const todayActivities = await localDB.family_activities
            .where('family_id')
            .equals(profile.familyId)
            .filter((a) => !a.deleted_at && a.scheduled_date === todayStr)
            .toArray();

          const mealCount = todayActivities.filter(
            (a) => a.activity_type === 'meal_plan'
          ).length;
          const taskCount = todayActivities.filter(
            (a) => a.activity_type !== 'meal_plan' && !a.is_completed
          ).length;

          const title = 'Ringkasan Hari Ini • Sakeena';
          const body =
            mealCount > 0 || taskCount > 0
              ? `Hari ini ada ${mealCount} rencana menu masak dan ${taskCount} agenda/tugas keluarga.`
              : 'Selamat datang kembali! Yuk cek menu masak dan agenda keluarga hari ini.';

          if (registration) {
            await registration.showNotification(title, {
              body,
              icon: '/icons/icon-192x192.png',
              tag: `daily-${todayStr}`,
              data: { url: '/' },
            });
          } else {
            new Notification(title, { body });
          }

          localStorage.setItem(dailyFlagKey, '1');
        }
      } catch (err) {
        console.warn('[Sakeena] Reminder error:', err);
      }
    }

    setupAutoPushAndReminders();
  }, []);

  return null;
}