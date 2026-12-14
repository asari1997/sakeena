'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
  SunnahTimes,
} from 'adhan';
import { supabase } from '@/lib/supabase/client';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  BookOpenCheck,
  Check,
  Clock,
  Compass,
  MapPin,
  Moon,
  Navigation,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
} from 'lucide-react';

interface LocationInfo {
  lat: number;
  lon: number;
  label: string;
  isFallback: boolean;
}

type PrayerKey =
  | 'imsak'
  | 'fajr'
  | 'sunrise'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha';

interface PrayerScheduleItem {
  key: PrayerKey;
  label: string;
  arabic: string;
  time: Date;
  formatted: string;
  isObligatory: boolean;
}

interface DeviceOrientationEventWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

const LOCATION_CACHE_KEY = 'sakeena_prayer_location_v1';
const NOTIF_PREFS_KEY = 'sakeena_prayer_notif_prefs_v1';
const DEFAULT_LOCATION: LocationInfo = {
  lat: -7.716,
  lon: 110.355,
  label: 'Sleman, Yogyakarta',
  isFallback: true,
};

const DEFAULT_NOTIF_PREFS: Record<PrayerKey, boolean> = {
  imsak: false,
  fajr: true,
  sunrise: false,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

const HIJRI_MONTHS_ID = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadhan',
  'Syawal',
  'Dzulqaidah',
  'Dzulhijjah',
];

function formatHijriIndonesian(date: Date): string {
  const calendars = ['islamic-umalqura', 'islamic-civil', 'islamic'];
  for (const cal of calendars) {
    try {
      const formatter = new Intl.DateTimeFormat(`en-u-ca-${cal}`, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      });
      const parts = formatter.formatToParts(date);
      const day = parts.find((p) => p.type === 'day')?.value;
      const monthNum = Number(parts.find((p) => p.type === 'month')?.value);
      const year = parts.find((p) => p.type === 'year')?.value;

      if (day && monthNum >= 1 && monthNum <= 12 && year) {
        const monthName = HIJRI_MONTHS_ID[monthNum - 1];
        return `${day} ${monthName} ${year} H`;
      }
    } catch {
      // Coba kalender fallback berikutnya
    }
  }
  return '';
}

function formatTime24(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function getLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation?.angle !== undefined) {
    return window.screen.orientation.angle;
  }
  const legacyOrientation = (window as unknown as { orientation?: number })
    .orientation;
  return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
}

// Interpolasi sudut terpendek agar tidak loncat 359° -> 0°
function smoothAngle(prev: number | null, next: number, alpha = 0.22): number {
  const normalizedNext = ((next % 360) + 360) % 360;
  if (prev === null) return normalizedNext;
  const delta = ((normalizedNext - prev + 540) % 360) - 180;
  return (prev + alpha * delta + 360) % 360;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncPrayerPushSubscription(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) return false;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data: member } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('id', user.id)
      .maybeSingle();

    if (!member?.family_id) return false;

    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const subJson = subscription.toJSON();
    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
      return false;
    }

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        family_id: member.family_id,
        member_id: user.id,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
      },
      { onConflict: 'endpoint' }
    );

    return !error;
  } catch {
    return false;
  }
}

function getPrayerIcon(key: PrayerKey, isNext: boolean) {
  const cls = `h-4 w-4 ${isNext ? 'text-white' : 'text-[#3B665A]'}`;
  switch (key) {
    case 'imsak':
    case 'fajr':
      return <Sunrise className={cls} strokeWidth={1.8} />;
    case 'sunrise':
    case 'dhuhr':
    case 'asr':
      return <Sun className={cls} strokeWidth={1.8} />;
    case 'maghrib':
      return <Sunset className={cls} strokeWidth={1.8} />;
    case 'isha':
      return <Moon className={cls} strokeWidth={1.8} />;
  }
}

export default function JadwalSholatPage() {
  const [location, setLocation] = useState<LocationInfo>(DEFAULT_LOCATION);
  const [detectingLoc, setDetectingLoc] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [notifPrefs, setNotifPrefs] =
    useState<Record<PrayerKey, boolean>>(DEFAULT_NOTIF_PREFS);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermission>('default');
  const [pushSynced, setPushSynced] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State Kompas Kiblat Interaktif (dengan low-pass filter & source lock)
  const [compassActive, setCompassActive] = useState<boolean>(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [compassWarning, setCompassWarning] = useState<string | null>(null);

  const smoothedHeadingRef = useRef<number | null>(null);
  const hasAbsoluteSourceRef = useRef<boolean>(false);
  const lastSampleTsRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Timer detik untuk hitung mundur & trigger notifikasi
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Muat preferensi notifikasi & sinkronkan Web Push jika sudah diizinkan
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
      if (Notification.permission === 'granted') {
        syncPrayerPushSubscription().then(setPushSynced);
      }
    }
    const savedPrefs = localStorage.getItem(NOTIF_PREFS_KEY);
    if (savedPrefs) {
      try {
        setNotifPrefs({ ...DEFAULT_NOTIF_PREFS, ...JSON.parse(savedPrefs) });
      } catch {
        // Abaikan jika JSON rusak
      }
    }
  }, []);

  // Listener sensor kompas terkalibrasi (mengutamakan absolute magnetometer + low-pass filter)
  useEffect(() => {
    if (!compassActive || typeof window === 'undefined') return;

    smoothedHeadingRef.current = null;
    hasAbsoluteSourceRef.current = false;
    setCompassWarning(null);

    const noSensorTimer = setTimeout(() => {
      if (smoothedHeadingRef.current === null) {
        setCompassWarning(
          'Sensor kompas tidak merespons. Pastikan lokasi/sensor perangkat aktif atau gerakkan HP membentuk angka 8.'
        );
      }
    }, 2500);

    const processReading = (rawHeading: number, isAbsolute: boolean) => {
      // Abaikan event relatif jika perangkat sudah menyediakan sensor absolut
      if (!isAbsolute && hasAbsoluteSourceRef.current) return;
      if (isAbsolute) hasAbsoluteSourceRef.current = true;

      // Batasi refresh maksimal ~20 FPS (50ms) agar CPU ringan & jarum halus
      const ts = performance.now();
      if (ts - lastSampleTsRef.current < 50) return;
      lastSampleTsRef.current = ts;

      const screenAngle = getScreenOrientationAngle();
      const compensated = (rawHeading + screenAngle + 360) % 360;
      const filtered = smoothAngle(smoothedHeadingRef.current, compensated, 0.22);
      smoothedHeadingRef.current = filtered;

      clearTimeout(noSensorTimer);
      setCompassWarning(null);
      setDeviceHeading(Math.round(filtered));
    };

    const handleAbsoluteOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        const heading = (360 - e.alpha) % 360;
        processReading(heading, true);
      }
    };

    const handleStandardOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.webkitCompassHeading === 'number') {
        // iOS Safari (sudah otomatis terkompensasi utara magnetik)
        if (
          typeof e.webkitCompassAccuracy === 'number' &&
          e.webkitCompassAccuracy > 35
        ) {
          setCompassWarning(
            'Akurasi kompas rendah. Gerakkan HP membentuk angka 8 menjauh dari logam/magnet.'
          );
        }
        processReading(e.webkitCompassHeading, true);
      } else if (
        e.absolute === true &&
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha)
      ) {
        const heading = (360 - e.alpha) % 360;
        processReading(heading, true);
      } else if (
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha) &&
        !hasAbsoluteSourceRef.current
      ) {
        // Fallback hanya jika perangkat sama sekali tidak punya sensor absolut
        const heading = (360 - e.alpha) % 360;
        processReading(heading, false);
      }
    };

    window.addEventListener(
      'deviceorientationabsolute',
      handleAbsoluteOrientation,
      true
    );
    window.addEventListener(
      'deviceorientation',
      handleStandardOrientation,
      true
    );

    return () => {
      clearTimeout(noSensorTimer);
      window.removeEventListener(
        'deviceorientationabsolute',
        handleAbsoluteOrientation,
        true
      );
      window.removeEventListener(
        'deviceorientation',
        handleStandardOrientation,
        true
      );
    };
  }, [compassActive]);

  const handleEnableCompass = async () => {
    if (typeof window === 'undefined') return;

    const DeviceOrientationConstructor =
      window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };

    if (typeof DeviceOrientationConstructor?.requestPermission === 'function') {
      try {
        const perm = await DeviceOrientationConstructor.requestPermission();
        if (perm !== 'granted') {
          showToast('Izin sensor kompas ditolak perangkat.');
          return;
        }
      } catch {
        showToast('Gagal mengakses sensor kompas.');
        return;
      }
    }

    setCompassActive(true);
    showToast('Kompas aktif. Posisikan HP mendatar & jauh dari logam.');
  };

  const detectLocation = useCallback((forceFresh = false) => {
    if (typeof window === 'undefined') return;

    if (!forceFresh) {
      const cached = localStorage.getItem(LOCATION_CACHE_KEY);
      if (cached) {
        try {
          setLocation(JSON.parse(cached));
          return;
        } catch {
          // Abaikan cache rusak
        }
      }
    }

    if (!('geolocation' in navigator)) return;
    setDetectingLoc(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let label = `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          if (res.ok) {
            const geo = await res.json();
            const area =
              geo.address?.suburb ||
              geo.address?.village ||
              geo.address?.town ||
              geo.address?.county ||
              geo.address?.city;
            const region = geo.address?.city || geo.address?.state;
            if (area && region && area !== region) {
              label = `${area}, ${region}`;
            } else if (area || region) {
              label = area || region;
            }
          }
        } catch {
          // Gunakan koordinat jika offline
        }

        const nextLoc: LocationInfo = {
          lat: latitude,
          lon: longitude,
          label,
          isFallback: false,
        };
        setLocation(nextLoc);
        localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(nextLoc));
        setDetectingLoc(false);
      },
      () => {
        setDetectingLoc(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  useEffect(() => {
    detectLocation(false);
  }, [detectLocation]);

  // Hitung jadwal sholat standar Kemenag RI (Fajr 20°, Isya 18°)
  const { scheduleList, nextPrayer, countdownMs, qiblaDirection } = useMemo(() => {
    const coords = new Coordinates(location.lat, location.lon);
    const params = CalculationMethod.Singapore(); // Standar MABIMS / Kemenag RI (20° & 18°)
    params.fajrAngle = 20;
    params.ishaAngle = 18;

    const todayPrayers = new PrayerTimes(coords, now, params);
    const sunnah = new SunnahTimes(todayPrayers);

    const imsakTime = new Date(todayPrayers.fajr.getTime() - 10 * 60 * 1000);

    const list: PrayerScheduleItem[] = [
      {
        key: 'imsak',
        label: 'Imsak',
        arabic: 'الإمساك',
        time: imsakTime,
        formatted: formatTime24(imsakTime),
        isObligatory: false,
      },
      {
        key: 'fajr',
        label: 'Subuh',
        arabic: 'الفجر',
        time: todayPrayers.fajr,
        formatted: formatTime24(todayPrayers.fajr),
        isObligatory: true,
      },
      {
        key: 'sunrise',
        label: 'Terbit / Dhuha',
        arabic: 'الشروق',
        time: todayPrayers.sunrise,
        formatted: formatTime24(todayPrayers.sunrise),
        isObligatory: false,
      },
      {
        key: 'dhuhr',
        label: 'Dzuhur',
        arabic: 'الظهر',
        time: todayPrayers.dhuhr,
        formatted: formatTime24(todayPrayers.dhuhr),
        isObligatory: true,
      },
      {
        key: 'asr',
        label: 'Ashar',
        arabic: 'العصر',
        time: todayPrayers.asr,
        formatted: formatTime24(todayPrayers.asr),
        isObligatory: true,
      },
      {
        key: 'maghrib',
        label: 'Maghrib',
        arabic: 'المغرب',
        time: todayPrayers.maghrib,
        formatted: formatTime24(todayPrayers.maghrib),
        isObligatory: true,
      },
      {
        key: 'isha',
        label: 'Isya',
        arabic: 'العشاء',
        time: todayPrayers.isha,
        formatted: formatTime24(todayPrayers.isha),
        isObligatory: true,
      },
    ];

    let upcoming = list.find((item) => item.time.getTime() > now.getTime());

    if (!upcoming) {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowPrayers = new PrayerTimes(coords, tomorrow, params);
      upcoming = {
        key: 'fajr',
        label: 'Subuh (Esok)',
        arabic: 'الفجر',
        time: tomorrowPrayers.fajr,
        formatted: formatTime24(tomorrowPrayers.fajr),
        isObligatory: true,
      };
    }

    // Hitung arah kiblat (derajat dari Utara searah jarum jam)
    const kaabaLat = (21.4225 * Math.PI) / 180;
    const kaabaLon = (39.8262 * Math.PI) / 180;
    const userLat = (location.lat * Math.PI) / 180;
    const userLon = (location.lon * Math.PI) / 180;
    const dLon = kaabaLon - userLon;
    const y = Math.sin(dLon);
    const x =
      Math.cos(userLat) * Math.tan(kaabaLat) -
      Math.sin(userLat) * Math.cos(dLon);
    const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

    void sunnah;
    return {
      scheduleList: list,
      nextPrayer: upcoming,
      countdownMs: upcoming.time.getTime() - now.getTime(),
      qiblaDirection: Math.round(bearing),
    };
  }, [location, now]);

  // Sudut rotasi jarum kiblat relatif terhadap arah hadap HP
  const qiblaRelativeAngle = useMemo(() => {
    if (deviceHeading === null) return qiblaDirection;
    return (qiblaDirection - deviceHeading + 360) % 360;
  }, [deviceHeading, qiblaDirection]);

  // Cek apakah HP sudah lurus menghadap kiblat (toleransi ±5°)
  const isFacingQibla = useMemo(() => {
    if (deviceHeading === null) return false;
    const diff = Math.abs(((qiblaDirection - deviceHeading + 540) % 360) - 180);
    return diff <= 5;
  }, [deviceHeading, qiblaDirection]);

  // Trigger notifikasi saat tab/aplikasi aktif (jendela 60 detik agar tidak terlewat)
  useEffect(() => {
    if (notifPermission !== 'granted') return;

    const todayDateStr = getLocalDateKey(now);
    const nowMs = now.getTime();

    for (const item of scheduleList) {
      if (!notifPrefs[item.key]) continue;
      const diffMs = nowMs - item.time.getTime();

      if (diffMs >= 0 && diffMs < 60 * 1000) {
        const flagKey = `sakeena_adzan_sent_${todayDateStr}_${item.key}`;
        if (localStorage.getItem(flagKey)) continue;
        localStorage.setItem(flagKey, '1');

        const title = `Waktu ${item.label} Telah Tiba • Sakeena`;
        const body = `Saatnya menunaikan sholat ${item.label} (${item.formatted}) untuk wilayah ${location.label}.`;

        if ('vibrate' in navigator) {
          navigator.vibrate([120, 60, 120]);
        }

        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                icon: '/icons/icon-192x192.png',
                badge: '/icons/icon-192x192.png',
                tag: `sakeena-prayer-${todayDateStr}-${item.key}`,
                renotify: true,
                data: { url: '/sholat' },
              } as NotificationOptions)
            )
            .catch(() => new Notification(title, { body }));
        } else {
          new Notification(title, { body });
        }
      }
    }
  }, [now, scheduleList, notifPrefs, notifPermission, location.label]);

  const handleTogglePrayerNotif = async (item: PrayerScheduleItem) => {
    if (!('Notification' in window)) {
      showToast('Browser ini belum mendukung notifikasi.');
      return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setNotifPermission(perm);
    }

    if (perm !== 'granted') {
      showToast('Izin notifikasi diblokir. Aktifkan di pengaturan browser.');
      return;
    }

    const synced = await syncPrayerPushSubscription();
    setPushSynced(synced);

    const updated = {
      ...notifPrefs,
      [item.key]: !notifPrefs[item.key],
    };
    setNotifPrefs(updated);
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(updated));
    showToast(
      updated[item.key]
        ? `Pengingat ${item.label} aktif${synced ? ' (Background Push siap)' : ''}`
        : `Pengingat ${item.label} dimatikan`
    );
  };

  const handleTestPrayerNotification = async () => {
    if (!('Notification' in window)) return;
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setNotifPermission(perm);
    }
    if (perm !== 'granted') {
      showToast('Aktifkan izin notifikasi browser terlebih dahulu.');
      return;
    }

    const synced = await syncPrayerPushSubscription();
    setPushSynced(synced);

    const title = `Tes Pengingat ${nextPrayer.label} • Sakeena`;
    const body = synced
      ? `Notifikasi sholat wilayah ${location.label} aktif (berjalan di latar belakang maupun saat aplikasi dibuka).`
      : `Notifikasi waktu sholat wilayah ${location.label} aktif.`;

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192x192.png',
          badge: '/icons/icon-192x192.png',
          tag: 'sakeena-prayer-test',
          renotify: true,
          data: { url: '/sholat' },
        } as NotificationOptions);
        showToast(
          synced
            ? 'Notifikasi uji dikirim (Web Push terdaftar)'
            : 'Notifikasi uji dikirim'
        );
        return;
      } catch {
        // Fallback ke Notification API standar
      }
    }

    new Notification(title, { body });
    showToast('Notifikasi uji coba dikirim');
  };

  const formattedDates = useMemo(() => {
    const masehi = now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const hijri = formatHijriIndonesian(now);
    return { masehi, hijri };
  }, [now]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-28 md:pb-10 antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-stone-800">
              Jadwal Sholat
            </h1>
            <p className="text-xs font-normal text-stone-500">
              {formattedDates.masehi}
              {formattedDates.hijri ? ` • ${formattedDates.hijri}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestPrayerNotification}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 hover:border-[#3B665A] px-3 py-2 text-xs font-medium text-[#3B665A] transition-colors cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Tes Notifikasi</span>
        </button>
      </div>

      {/* Hero Countdown Card */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#73998D] text-white p-6 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.25)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                detectLocation(true);
                showToast('Memperbarui koordinat lokasi...');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer"
            >
              <MapPin className="h-3 w-3" />
              <span>{location.label}</span>
              <RefreshCw
                className={`h-3 w-3 ${detectingLoc ? 'animate-spin' : ''}`}
              />
            </button>

            <div className="pt-1">
              <p className="text-xs font-normal text-white/80">
                Menuju waktu sholat berikutnya
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  {nextPrayer.label}
                </h2>
                <span className="text-base sm:text-lg font-medium text-emerald-100">
                  {nextPrayer.formatted}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 px-5 py-3.5 text-center sm:text-right shrink-0">
            <p className="text-[11px] font-normal text-white/80">
              Hitung Mundur
            </p>
            <p className="text-2xl sm:text-3xl font-semibold tabular-nums tracking-wider mt-0.5">
              -{formatCountdown(countdownMs)}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-white/80">
              <Compass className="h-3 w-3" />
              <span>Arah Kiblat {qiblaDirection}° Barat Laut</span>
            </p>
          </div>
        </div>
      </section>

      {/* Kartu Kompas Arah Kiblat Interaktif */}
      <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] px-3 py-1 text-[11px] font-medium text-[#2F5249]">
              <Compass className="h-3.5 w-3.5" />
              <span>Penunjuk Arah Kiblat</span>
            </div>
            <h2 className="text-base font-semibold text-stone-800">
              {qiblaDirection}° dari Utara (Barat Laut)
            </h2>
            <p className="text-xs text-stone-500 max-w-md leading-relaxed">
              {compassActive && deviceHeading !== null
                ? isFacingQibla
                  ? 'Alhamdulillah, perangkat Anda sudah menghadap tepat ke arah Ka’bah.'
                  : `Putar perangkat mendatar hingga jarum hijau mengarah lurus ke atas (arah hadap saat ini ${deviceHeading}°).`
                : 'Letakkan ponsel mendatar lalu aktifkan kompas untuk memutar jarum otomatis mengikuti arah hadap Anda.'}
            </p>

            {compassWarning && (
              <div className="inline-flex items-start gap-1.5 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-800 text-left">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>{compassWarning}</span>
              </div>
            )}

            <div className="pt-1.5">
              {!compassActive ? (
                <button
                  type="button"
                  onClick={handleEnableCompass}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Aktifkan Kompas Real-Time</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCompassActive(false);
                    setDeviceHeading(null);
                    setCompassWarning(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F1EC] hover:bg-stone-200/70 px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors cursor-pointer"
                >
                  <span>Matikan Kompas</span>
                </button>
              )}
            </div>
          </div>

          {/* Dial Kompas Visual */}
          <div className="relative flex h-36 w-36 items-center justify-center shrink-0">
            <div
              className={`absolute -top-1.5 h-3 w-1 rounded-full transition-colors ${
                isFacingQibla ? 'bg-emerald-500' : 'bg-stone-400'
              }`}
            />

            <div
              className={`relative h-32 w-32 rounded-full border-2 flex items-center justify-center transition-colors ${
                isFacingQibla
                  ? 'border-emerald-500 bg-emerald-50/60 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                  : 'border-stone-200 bg-[#FAF8F5]'
              }`}
            >
              {/* Label Mata Angin (tanpa CSS transition agar tidak berputar 360° saat melintasi Utara) */}
              <div
                style={{
                  transform: `rotate(${
                    deviceHeading !== null ? -deviceHeading : 0
                  }deg)`,
                }}
                className="absolute inset-1.5 will-change-transform"
              >
                <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-rose-600">
                  U
                </span>
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-stone-400">
                  S
                </span>
                <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-stone-400">
                  T
                </span>
                <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-stone-400">
                  B
                </span>
              </div>

              {/* Jarum Penunjuk Kiblat */}
              <div
                style={{ transform: `rotate(${qiblaRelativeAngle}deg)` }}
                className="relative h-24 w-24 flex items-center justify-center will-change-transform"
              >
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold shadow-xs ${
                      isFacingQibla
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#2F5249] text-amber-200'
                    }`}
                    title="Arah Ka'bah"
                  >
                    🕋
                  </div>
                  <div
                    className={`w-1 h-7 rounded-b-full ${
                      isFacingQibla ? 'bg-emerald-500' : 'bg-[#3B665A]'
                    }`}
                  />
                  <div className="w-1 h-6 rounded-b-full bg-stone-300" />
                </div>
              </div>

              <div className="absolute h-3 w-3 rounded-full bg-white border-2 border-[#3B665A]" />
            </div>
          </div>
        </div>
      </section>

      {/* Daftar Waktu Sholat & Sakelar Notifikasi */}
      <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div>
            <h2 className="text-base font-semibold text-stone-800">
              Waktu Sholat & Pengingat
            </h2>
            <p className="text-xs font-normal text-stone-500">
              {pushSynced
                ? 'Background Push aktif — notifikasi tetap masuk meski aplikasi ditutup'
                : 'Ketuk ikon lonceng untuk mengaktifkan pengingat adzan'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 bg-[#F3F1EC] px-2.5 py-1 rounded-full shrink-0">
            <Clock className="h-3 w-3" />
            <span>Kemenag RI</span>
          </span>
        </div>

        <div className="space-y-2">
          {scheduleList.map((item) => {
            const isNext = nextPrayer.key === item.key;
            const isNotifOn = notifPrefs[item.key];

            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-colors ${
                  isNext
                    ? 'bg-[#3B665A] text-white shadow-xs'
                    : 'bg-[#F8F7F4] text-stone-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                      isNext
                        ? 'bg-white/15'
                        : 'bg-white border border-stone-200/70'
                    }`}
                  >
                    {getPrayerIcon(item.key, isNext)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{item.label}</span>
                      <span
                        className={`text-xs font-normal ${
                          isNext ? 'text-white/75' : 'text-stone-400'
                        }`}
                      >
                        {item.arabic}
                      </span>
                    </div>
                    {isNext && (
                      <p className="text-[11px] text-emerald-100 mt-0.5">
                        Waktu berikutnya
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-base font-semibold tabular-nums">
                    {item.formatted}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleTogglePrayerNotif(item)}
                    aria-label={`Pengingat ${item.label}`}
                    title={
                      isNotifOn
                        ? `Matikan pengingat ${item.label}`
                        : `Aktifkan pengingat ${item.label}`
                    }
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      isNext
                        ? isNotifOn
                          ? 'bg-white text-[#2F5249]'
                          : 'bg-white/15 text-white/70 hover:bg-white/25'
                        : isNotifOn
                        ? 'bg-[#EBF3EF] text-[#3B665A] border border-[#3B665A]/20'
                        : 'bg-white text-stone-400 border border-stone-200/80 hover:text-stone-600'
                    }`}
                  >
                    {isNotifOn ? (
                      <Bell className="h-4 w-4" strokeWidth={1.9} />
                    ) : (
                      <BellOff className="h-4 w-4" strokeWidth={1.8} />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Kartu Tautan Cepat ke Zikir Pagi & Petang */}
      <Link
        href="/zikir"
        className="flex items-center justify-between gap-4 rounded-[24px] bg-white p-5 border border-stone-200/75 hover:border-[#6B9080] transition-colors"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
            <BookOpenCheck className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-sm font-semibold text-stone-800">
              Lanjut Baca Zikir Pagi & Petang
            </p>
            <p className="text-xs font-normal text-stone-500 mt-0.5">
              Dilengkapi teks Arab, latin, terjemahan & penghitung tasbih
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-[#3B665A] shrink-0">
          Buka →
        </span>
      </Link>
    </div>
  );
}