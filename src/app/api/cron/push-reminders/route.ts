import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type PrayerKey =
  | 'imsak'
  | 'fajr'
  | 'sunrise'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha';

interface PushSubscriptionRow {
  id: string;
  family_id: string;
  member_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lat?: number | null;
  lon?: number | null;
  location_label?: string | null;
  prayer_prefs?: Record<string, boolean> | null;
}

type ReminderType =
  | 'daily'
  | 'weekly'
  | 'prayer'
  | 'zikir_pagi'
  | 'zikir_petang';

const DEFAULT_PRAYER_PREFS: Record<PrayerKey, boolean> = {
  imsak: false,
  fajr: true,
  sunrise: false,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

function getJakartaTimeInfo() {
  const now = new Date();
  const jakartaDate = new Date(
    now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })
  );
  const yyyy = jakartaDate.getFullYear();
  const mm = String(jakartaDate.getMonth() + 1).padStart(2, '0');
  const dd = String(jakartaDate.getDate()).padStart(2, '0');

  return {
    now,
    jakartaDate,
    todayStr: `${yyyy}-${mm}-${dd}`,
    dayOfWeek: jakartaDate.getDay(),
    hour: jakartaDate.getHours(),
    minute: jakartaDate.getMinutes(),
  };
}

function formatHHMMJakarta(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// Hitung jadwal sholat Kemenag RI (Fajr 20°, Isya 18°) sesuai koordinat masing-masing perangkat
function getDevicePrayerWindow(
  now: Date,
  lat: number,
  lon: number,
  prefs: Record<string, boolean>
): {
  activePrayer: { key: PrayerKey; label: string; timeStr: string } | null;
  fajrStr: string;
  maghribStr: string;
} {
  const coords = new Coordinates(lat, lon);
  const params = CalculationMethod.Singapore();
  params.fajrAngle = 20;
  params.ishaAngle = 18;

  const times = new PrayerTimes(coords, now, params);
  const imsakTime = new Date(times.fajr.getTime() - 10 * 60 * 1000);

  const prayers: { key: PrayerKey; label: string; time: Date }[] = [
    { key: 'imsak', label: 'Imsak', time: imsakTime },
    { key: 'fajr', label: 'Subuh', time: times.fajr },
    { key: 'sunrise', label: 'Terbit / Dhuha', time: times.sunrise },
    { key: 'dhuhr', label: 'Dzuhur', time: times.dhuhr },
    { key: 'asr', label: 'Ashar', time: times.asr },
    { key: 'maghrib', label: 'Maghrib', time: times.maghrib },
    { key: 'isha', label: 'Isya', time: times.isha },
  ];

  const nowMs = now.getTime();
  // Jendela 5 menit agar selaras dengan interval cron 1–5 menit tanpa terlewat
  const matched = prayers.find((p) => {
    if (!prefs[p.key]) return false;
    const diffMs = nowMs - p.time.getTime();
    return diffMs >= 0 && diffMs < 5 * 60 * 1000;
  });

  return {
    activePrayer: matched
      ? {
          key: matched.key,
          label: matched.label,
          timeStr: formatHHMMJakarta(matched.time),
        }
      : null,
    fajrStr: formatHHMMJakarta(times.fajr),
    maghribStr: formatHHMMJakarta(times.maghrib),
  };
}

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = request.headers.get('authorization');
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject =
      process.env.VAPID_SUBJECT || 'mailto:admin.sakeena@gmail.com';

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!vapidPublicKey || !vapidPrivateKey) {
      return NextResponse.json(
        { error: 'VAPID keys belum dikonfigurasi di environment variables.' },
        { status: 500 }
      );
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { error: 'Konfigurasi Supabase belum lengkap.' },
        { status: 500 }
      );
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { searchParams } = new URL(request.url);
    const { now, todayStr, dayOfWeek } = getJakartaTimeInfo();
    const requestedType = searchParams.get('type') as ReminderType | null;

    let reminderType: ReminderType = 'daily';
    if (
      requestedType === 'weekly' ||
      requestedType === 'prayer' ||
      requestedType === 'zikir_pagi' ||
      requestedType === 'zikir_petang' ||
      requestedType === 'daily'
    ) {
      reminderType = requestedType;
    } else if (dayOfWeek === 0) {
      reminderType = 'weekly';
    }

    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select(
        'id, family_id, member_id, endpoint, p256dh, auth, lat, lon, location_label, prayer_prefs'
      );

    if (subError) {
      return NextResponse.json({ error: subError.message }, { status: 500 });
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({
        ok: true,
        type: reminderType,
        sent: 0,
        message: 'Belum ada perangkat terdaftar untuk push notification.',
      });
    }

    const familyIds = Array.from(
      new Set((subscriptions as PushSubscriptionRow[]).map((s) => s.family_id))
    );

    const familySummaryMap = new Map<
      string,
      {
        meals: number;
        pendingTasks: number;
        pendingCart: number;
        recentChats: number;
      }
    >();

    if (reminderType === 'daily') {
      const since24h = new Date(
        now.getTime() - 24 * 60 * 60 * 1000
      ).toISOString();

      const [{ data: activities }, { data: shopping }, { data: chats }] =
        await Promise.all([
          supabase
            .from('family_activities')
            .select('family_id, activity_type, is_completed')
            .in('family_id', familyIds)
            .eq('scheduled_date', todayStr)
            .is('deleted_at', null),
          supabase
            .from('shopping_items')
            .select('family_id')
            .in('family_id', familyIds)
            .neq('status', 'purchased')
            .is('deleted_at', null),
          supabase
            .from('family_messages')
            .select('family_id')
            .in('family_id', familyIds)
            .gte('created_at', since24h),
        ]);

      for (const fid of familyIds) {
        const famActs = (activities || []).filter((a) => a.family_id === fid);
        const famCart = (shopping || []).filter((s) => s.family_id === fid);
        const famChats = (chats || []).filter((c) => c.family_id === fid);
        familySummaryMap.set(fid, {
          meals: famActs.filter((a) => a.activity_type === 'meal_plan').length,
          pendingTasks: famActs.filter(
            (a) => a.activity_type !== 'meal_plan' && !a.is_completed
          ).length,
          pendingCart: famCart.length,
          recentChats: famChats.length,
        });
      }
    }

    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    const staleSubscriptionIds: string[] = [];

    await Promise.all(
      (subscriptions as PushSubscriptionRow[]).map(async (sub) => {
        const lat = typeof sub.lat === 'number' ? sub.lat : -7.716;
        const lon = typeof sub.lon === 'number' ? sub.lon : 110.355;
        const locationLabel = sub.location_label || 'Sleman, Yogyakarta';
        const prefs = {
          ...DEFAULT_PRAYER_PREFS,
          ...(sub.prayer_prefs || {}),
        };

        const prayerInfo = getDevicePrayerWindow(now, lat, lon, prefs);

        let payload: {
          title: string;
          body: string;
          tag: string;
          url: string;
        };

        if (reminderType === 'prayer') {
          if (!prayerInfo.activePrayer) {
            skippedCount += 1;
            return;
          }
          payload = {
            title: `Waktu ${prayerInfo.activePrayer.label} (${prayerInfo.activePrayer.timeStr}) • Sakeena`,
            body: `Telah masuk waktu sholat ${prayerInfo.activePrayer.label} untuk wilayah ${locationLabel}. Mari tunaikan sholat tepat waktu.`,
            tag: `sakeena-prayer-${todayStr}-${prayerInfo.activePrayer.key}`,
            url: '/sholat',
          };
        } else if (reminderType === 'zikir_pagi') {
          payload = {
            title: 'Waktunya Zikir Pagi • Sakeena',
            body: 'Awali aktivitas pagi dengan membaca Zikir Pagi agar hati tenang dan terlindungi.',
            tag: `sakeena-zikir-pagi-${todayStr}`,
            url: '/zikir',
          };
        } else if (reminderType === 'zikir_petang') {
          payload = {
            title: 'Waktunya Zikir Petang • Sakeena',
            body: 'Luangkan sejenak membaca Zikir Petang menjelang sore & malam hari.',
            tag: `sakeena-zikir-petang-${todayStr}`,
            url: '/zikir',
          };
        } else if (reminderType === 'weekly') {
          payload = {
            title: 'Perencanaan Pekanan • Sakeena',
            body: 'Waktunya menyusun Meal Plan mingguan, cek stok dapur, dan jadwal bintang anak.',
            tag: `sakeena-weekly-${todayStr}`,
            url: '/dapur',
          };
        } else {
          const stats = familySummaryMap.get(sub.family_id) || {
            meals: 0,
            pendingTasks: 0,
            pendingCart: 0,
            recentChats: 0,
          };

          const chatNote =
            stats.recentChats > 0
              ? ` • ${stats.recentChats} pesan obrolan keluarga.`
              : '.';

          const bodyText =
            stats.meals > 0 || stats.pendingTasks > 0
              ? `Subuh ${prayerInfo.fajrStr}, Maghrib ${prayerInfo.maghribStr}. Ada ${stats.meals} menu masak, ${stats.pendingTasks} agenda, & ${stats.pendingCart} item belanja${chatNote}`
              : `Subuh ${prayerInfo.fajrStr} • Maghrib ${prayerInfo.maghribStr}. Yuk awali hari dengan zikir pagi & cek agenda keluarga${chatNote}`;

          payload = {
            title: 'Ringkasan Hari Ini • Sakeena',
            body: bodyText,
            tag: `sakeena-daily-${todayStr}`,
            url: '/',
          };
        }

        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            JSON.stringify(payload)
          );
          sentCount += 1;
        } catch (err: unknown) {
          failedCount += 1;
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleSubscriptionIds.push(sub.id);
          }
        }
      })
    );

    if (staleSubscriptionIds.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .in('id', staleSubscriptionIds);
    }

    return NextResponse.json({
      ok: true,
      date: todayStr,
      type: reminderType,
      sent: sentCount,
      skipped: skippedCount,
      failed: failedCount,
      cleaned: staleSubscriptionIds.length,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject =
      process.env.VAPID_SUBJECT || 'mailto:admin.sakeena@gmail.com';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!vapidPublicKey || !vapidPrivateKey || !supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { ok: false, error: 'Konfigurasi VAPID atau Supabase belum lengkap' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { familyId, senderId, senderName, topic, content } = body as {
      familyId?: string;
      senderId?: string;
      senderName?: string;
      topic?: string;
      content?: string;
    };

    if (!familyId || !senderId || !content) {
      return NextResponse.json(
        { ok: false, error: 'Data pesan tidak lengkap' },
        { status: 400 }
      );
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('family_id', familyId)
      .neq('member_id', senderId);

    if (subError) {
      return NextResponse.json(
        { ok: false, error: subError.message },
        { status: 500 }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({
        ok: true,
        sent: 0,
        message: 'Belum ada perangkat anggota keluarga lain yang terdaftar.',
      });
    }

    const payload = JSON.stringify({
      title: `${senderName || 'Keluarga'} (${topic || 'Obrolan'}) • Sakeena`,
      body: content.length > 110 ? `${content.slice(0, 107)}...` : content,
      tag: `sakeena-chat-${familyId}`,
      url: '/obrolan',
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload
          );
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', staleIds);
    }

    return NextResponse.json({ ok: true, sent, failed });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}