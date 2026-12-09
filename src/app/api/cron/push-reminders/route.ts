import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PushSubscriptionRow {
  id: string;
  family_id: string;
  member_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function getJakartaTimeInfo() {
  const now = new Date();
  const jakartaDate = new Date(
    now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })
  );
  const yyyy = jakartaDate.getFullYear();
  const mm = String(jakartaDate.getMonth() + 1).padStart(2, '0');
  const dd = String(jakartaDate.getDate()).padStart(2, '0');

  return {
    todayStr: `${yyyy}-${mm}-${dd}`,
    dayOfWeek: jakartaDate.getDay(), // 0 = Minggu, 1 = Senin
    hour: jakartaDate.getHours(),
  };
}

export async function GET(request: NextRequest) {
  try {
    // 1. Validasi Cron Secret jika dikonfigurasi
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = request.headers.get('authorization');
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // 2. Validasi Environment Variables VAPID & Supabase
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject =
      process.env.VAPID_SUBJECT || 'mailto:admin@sakeena.app';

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

    // 3. Tentukan jenis pengingat: 'daily' atau 'weekly'
    const { searchParams } = new URL(request.url);
    const { todayStr, dayOfWeek } = getJakartaTimeInfo();
    const requestedType = searchParams.get('type');
    const reminderType: 'daily' | 'weekly' =
      requestedType === 'weekly' ||
      (requestedType !== 'daily' && dayOfWeek === 0)
        ? 'weekly'
        : 'daily';

    // 4. Ambil seluruh langganan Web Push aktif
    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select('id, family_id, member_id, endpoint, p256dh, auth');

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

    // 5. Kelompokkan berdasarkan family_id agar query aktivitas keluarga efisien
    const familyIds = Array.from(
      new Set((subscriptions as PushSubscriptionRow[]).map((s) => s.family_id))
    );

    const familySummaryMap = new Map<
      string,
      { meals: number; pendingTasks: number; pendingCart: number }
    >();

    if (reminderType === 'daily') {
      const [{ data: activities }, { data: shopping }] = await Promise.all([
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
      ]);

      for (const fid of familyIds) {
        const famActs = (activities || []).filter((a) => a.family_id === fid);
        const famCart = (shopping || []).filter((s) => s.family_id === fid);
        familySummaryMap.set(fid, {
          meals: famActs.filter((a) => a.activity_type === 'meal_plan').length,
          pendingTasks: famActs.filter(
            (a) => a.activity_type !== 'meal_plan' && !a.is_completed
          ).length,
          pendingCart: famCart.length,
        });
      }
    }

    // 6. Kirim Web Push ke masing-masing perangkat
    let sentCount = 0;
    let failedCount = 0;
    const staleSubscriptionIds: string[] = [];

    await Promise.all(
      (subscriptions as PushSubscriptionRow[]).map(async (sub) => {
        let payload: {
          title: string;
          body: string;
          tag: string;
          url: string;
        };

        if (reminderType === 'weekly') {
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
          };

          const bodyText =
            stats.meals > 0 || stats.pendingTasks > 0
              ? `Hari ini ada ${stats.meals} rencana menu masak, ${stats.pendingTasks} agenda/tugas, dan ${stats.pendingCart} item di keranjang belanja.`
              : 'Selamat pagi! Yuk cek jadwal keluarga dan rencana menu masak hari ini.';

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
          // Hapus endpoint yang sudah tidak valid / dicabut izinnya oleh pengguna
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
      failed: failedCount,
      cleaned: staleSubscriptionIds.length,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}