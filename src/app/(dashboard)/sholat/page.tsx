'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
} from 'adhan';
import { supabase } from '@/lib/supabase/client';
import {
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
        return `${day} ${HIJRI_MONTHS_ID[monthNum - 1]} ${year} H`;
      }
    } catch {
      // Coba kalender berikutnya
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

function formatRemainingHuman(ms: number): string {
  if (ms <= 0) return 'Memasuki waktu sholat';
  const totalMin = Math.ceil(ms / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs > 0 && mins > 0) return `Tersisa ${hrs} jam ${mins} menit`;
  if (hrs > 0) return `Tersisa ${hrs} jam`;
  return `Tersisa ${mins} menit`;
}

function formatCountdownClock(ms: number): string {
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

function smoothAngle(prev: number | null, next: number, alpha = 0.24): number {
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

async function syncPrayerPushSubscription(
  loc: LocationInfo,
  prefs: Record<PrayerKey, boolean>
): Promise<boolean> {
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
        lat: loc.lat,
        lon: loc.lon,
        location_label: loc.label,
        prayer_prefs: prefs,
        updated_at: new Date().toISOString(),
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

  // Kompas otomatis aktif menyatu di busur utama
  const [compassActive, setCompassActive] = useState<boolean>(true);
  const [needsIosGesture, setNeedsIosGesture] = useState<boolean>(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);

  const smoothedHeadingRef = useRef<number | null>(null);
  const hasAbsoluteSourceRef = useRef<boolean>(false);
  const lastSampleTsRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Timer detik untuk hitung mundur & progres busur
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Muat preferensi notifikasi & sinkronkan koordinat + jadwal ke push_subscriptions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let loadedPrefs = DEFAULT_NOTIF_PREFS;
    const savedPrefs = localStorage.getItem(NOTIF_PREFS_KEY);
    if (savedPrefs) {
      try {
        loadedPrefs = { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(savedPrefs) };
        setNotifPrefs(loadedPrefs);
      } catch {
        // Abaikan jika JSON rusak
      }
    }

    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
      if (Notification.permission === 'granted') {
        syncPrayerPushSubscription(location, loadedPrefs).then(setPushSynced);
      }
    }
  }, [location]);

  // Aktivasi otomatis sensor kompas (dan unlock pada sentuhan pertama untuk Safari iOS)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const DeviceOrientationConstructor =
      window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };

    if (typeof DeviceOrientationConstructor?.requestPermission === 'function') {
      setNeedsIosGesture(true);
      setCompassActive(false);

      const unlockOnFirstTap = async () => {
        try {
          const res = await DeviceOrientationConstructor.requestPermission?.();
          if (res === 'granted') {
            setNeedsIosGesture(false);
            setCompassActive(true);
          }
        } catch {
          // Biarkan tombol izin tersedia
        } finally {
          window.removeEventListener('pointerdown', unlockOnFirstTap);
        }
      };

      window.addEventListener('pointerdown', unlockOnFirstTap, { once: true });
      return () => window.removeEventListener('pointerdown', unlockOnFirstTap);
    }
  }, []);

  // Listener magnetometer absolut + low-pass filter
  useEffect(() => {
    if (!compassActive || typeof window === 'undefined') return;

    smoothedHeadingRef.current = null;
    hasAbsoluteSourceRef.current = false;

    const processReading = (rawHeading: number, isAbsolute: boolean) => {
      if (!isAbsolute && hasAbsoluteSourceRef.current) return;
      if (isAbsolute) hasAbsoluteSourceRef.current = true;

      const ts = performance.now();
      if (ts - lastSampleTsRef.current < 45) return;
      lastSampleTsRef.current = ts;

      const screenAngle = getScreenOrientationAngle();
      const compensated = (rawHeading + screenAngle + 360) % 360;
      const filtered = smoothAngle(smoothedHeadingRef.current, compensated, 0.24);
      smoothedHeadingRef.current = filtered;
      setDeviceHeading(Math.round(filtered));
    };

    const handleAbsoluteOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        processReading((360 - e.alpha) % 360, true);
      }
    };

    const handleStandardOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.webkitCompassHeading === 'number') {
        processReading(e.webkitCompassHeading, true);
      } else if (
        e.absolute === true &&
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha)
      ) {
        processReading((360 - e.alpha) % 360, true);
      } else if (
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha) &&
        !hasAbsoluteSourceRef.current
      ) {
        processReading((360 - e.alpha) % 360, false);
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

  const handleEnableIosCompass = async () => {
    if (typeof window === 'undefined') return;
    const DeviceOrientationConstructor =
      window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };

    if (typeof DeviceOrientationConstructor?.requestPermission === 'function') {
      try {
        const perm = await DeviceOrientationConstructor.requestPermission();
        if (perm === 'granted') {
          setNeedsIosGesture(false);
          setCompassActive(true);
          showToast('Kompas kiblat aktif');
        }
      } catch {
        showToast('Gagal mengakses sensor kompas.');
      }
    }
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

  // Hitung jadwal sholat Kemenag RI + progres waktu + arah kiblat
  const {
    scheduleList,
    nextPrayer,
    countdownMs,
    arcProgress,
    qiblaDirection,
  } = useMemo(() => {
    const coords = new Coordinates(location.lat, location.lon);
    const params = CalculationMethod.Singapore();
    params.fajrAngle = 20;
    params.ishaAngle = 18;

    const todayPrayers = new PrayerTimes(coords, now, params);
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

    const upcomingIndex = list.findIndex(
      (item) => item.time.getTime() > now.getTime()
    );
    let upcoming: PrayerScheduleItem;
    let prevTimeMs: number;

    if (upcomingIndex !== -1) {
      upcoming = list[upcomingIndex];
      if (upcomingIndex > 0) {
        prevTimeMs = list[upcomingIndex - 1].time.getTime();
      } else {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yPrayers = new PrayerTimes(coords, yesterday, params);
        prevTimeMs = yPrayers.isha.getTime();
      }
    } else {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowPrayers = new PrayerTimes(coords, tomorrow, params);
      upcoming = {
        key: 'fajr',
        label: 'Subuh',
        arabic: 'الفجر',
        time: tomorrowPrayers.fajr,
        formatted: formatTime24(tomorrowPrayers.fajr),
        isObligatory: true,
      };
      prevTimeMs = todayPrayers.isha.getTime();
    }

    const totalSpan = Math.max(1, upcoming.time.getTime() - prevTimeMs);
    const elapsed = Math.max(0, now.getTime() - prevTimeMs);
    const progress = Math.min(1, Math.max(0, elapsed / totalSpan));

    // Arah kiblat (derajat dari Utara searah jarum jam)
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

    return {
      scheduleList: list,
      nextPrayer: upcoming,
      countdownMs: upcoming.time.getTime() - now.getTime(),
      arcProgress: progress,
      qiblaDirection: Math.round(bearing),
    };
  }, [location, now]);

  // Selisih sudut arah hadap HP ke Kiblat (-180° s/d +180°)
  const qiblaDelta = useMemo(() => {
    if (deviceHeading === null) return null;
    return ((qiblaDirection - deviceHeading + 540) % 360) - 180;
  }, [deviceHeading, qiblaDirection]);

  const isFacingQibla = qiblaDelta !== null && Math.abs(qiblaDelta) <= 5;

  // Trigger notifikasi saat tab/aplikasi terbuka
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

        const title = `Waktu ${item.label} (${item.formatted}) • Sakeena`;
        const body = `Telah masuk waktu sholat ${item.label} untuk wilayah ${location.label}. Mari tunaikan sholat tepat waktu.`;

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

    const updated = {
      ...notifPrefs,
      [item.key]: !notifPrefs[item.key],
    };
    setNotifPrefs(updated);
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(updated));

    const synced = await syncPrayerPushSubscription(location, updated);
    setPushSynced(synced);

    showToast(
      updated[item.key]
        ? `Pengingat ${item.label} aktif${synced ? ' (Background Push aktif)' : ''}`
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

    const synced = await syncPrayerPushSubscription(location, notifPrefs);
    setPushSynced(synced);

    const title = `Tes Pengingat ${nextPrayer.label} • Sakeena`;
    const body = synced
      ? `Pengingat sholat wilayah ${location.label} aktif (tetap masuk meski aplikasi ditutup/HP terkunci).`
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
            ? 'Notifikasi uji dikirim (Background Push siap)'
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

  // Geometri busur terpadu: progres waktu sholat + posisi 1 ikon Ka'bah yang bergerak mengikuti kompas
  const arcGeometry = useMemo(() => {
    const cx = 150;
    const cy = 136;
    const r = 104;
    const startDeg = 205;
    const endDeg = -25;
    const totalDeg = startDeg - endDeg; // 230°
    const currentDeg = startDeg - arcProgress * totalDeg;

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const startX = cx + r * Math.cos(toRad(startDeg));
    const startY = cy - r * Math.sin(toRad(startDeg));
    const endX = cx + r * Math.cos(toRad(endDeg));
    const endY = cy - r * Math.sin(toRad(endDeg));
    const dotX = cx + r * Math.cos(toRad(currentDeg));
    const dotY = cy - r * Math.sin(toRad(currentDeg));

    // Posisi ikon Ka'bah di sepanjang busur:
    // Jika kompas aktif, Ka'bah bergeser dari puncak (90°) sesuai selisih sudut kompas (dibatasi di rentang busur)
    // Jika HP sudah menghadap kiblat (qiblaDelta ≈ 0), Ka'bah tepat terkunci di puncak busur (90°)
    const clampedDelta =
      qiblaDelta === null ? 0 : Math.max(-95, Math.min(95, qiblaDelta));
    const kaabaDeg = 90 - clampedDelta;
    const kaabaX = cx + r * Math.cos(toRad(kaabaDeg));
    const kaabaY = cy - r * Math.sin(toRad(kaabaDeg));

    const trackPath = `M ${startX.toFixed(2)} ${startY.toFixed(
      2
    )} A ${r} ${r} 0 1 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    const activeLargeArc = arcProgress * totalDeg > 180 ? 1 : 0;
    const activePath = `M ${startX.toFixed(2)} ${startY.toFixed(
      2
    )} A ${r} ${r} 0 ${activeLargeArc} 1 ${dotX.toFixed(2)} ${dotY.toFixed(2)}`;

    return { trackPath, activePath, dotX, dotY, kaabaX, kaabaY, cx, cy, r };
  }, [arcProgress, qiblaDelta]);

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
          <span>Tes Notifikasi</span>
        </button>
      </div>

      {/* HERO BUSUR TERPADU: HITUNG MUNDUR SHOLAT + 1 KA'BAH KOMPAS AKTIF */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#2A4C43] via-[#3B665A] to-[#568174] text-white px-5 pt-5 pb-6 sm:px-8 sm:pt-6 sm:pb-7 shadow-[0_14px_32px_-12px_rgba(37,69,60,0.3)]">
        {/* Bar Atas: Lokasi & Status Push Latar Belakang */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              detectLocation(true);
              showToast('Memperbarui koordinat lokasi...');
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 px-3 py-1 text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer"
          >
            <MapPin className="h-3 w-3 text-emerald-200" />
            <span>{location.label}</span>
            <RefreshCw
              className={`h-3 w-3 ${detectingLoc ? 'animate-spin' : ''}`}
            />
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
              pushSynced
                ? 'bg-emerald-400/20 border-emerald-200/30 text-emerald-100'
                : 'bg-white/10 border-white/15 text-white/80'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                pushSynced ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'
              }`}
            />
            <span>{pushSynced ? 'Push Aktif' : 'Lokal Aktif'}</span>
          </span>
        </div>

        {/* Busur Waktu Sholat & Kompas Kiblat Terpadu (1 Ikon Ka'bah) */}
        <div className="relative mx-auto mt-3 flex flex-col items-center justify-center max-w-xs">
          <svg
            viewBox="0 0 300 175"
            className="w-full max-w-[300px] overflow-visible"
            aria-hidden="true"
          >
            {/* Takik Patokan Tengah Atas (Arah Hadap Ponsel) */}
            <line
              x1="150"
              y1="10"
              x2="150"
              y2="18"
              stroke={isFacingQibla ? '#6EE7B7' : 'rgba(255,255,255,0.55)'}
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Jalur Busur Latar */}
            <path
              d={arcGeometry.trackPath}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Jalur Progres Waktu Sholat */}
            <path
              d={arcGeometry.activePath}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Titik Penanda Waktu Berjalan */}
            <circle
              cx={arcGeometry.dotX}
              cy={arcGeometry.dotY}
              r="7"
              fill="#F59E0B"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />

            {/* 1 Ikon Ka'bah Tunggal (Bergeser mengikuti kompas aktif; terkunci hijau di puncak saat lurus kiblat) */}
            <g
              transform={`translate(${arcGeometry.kaabaX.toFixed(
                2
              )}, ${arcGeometry.kaabaY.toFixed(2)})`}
            >
              {isFacingQibla && (
                <circle r="22" fill="rgba(110, 231, 183, 0.28)" />
              )}
              <circle
                r="16.5"
                fill={isFacingQibla ? '#10B981' : '#FFFFFF'}
                stroke={isFacingQibla ? '#ECFDF5' : 'rgba(255,255,255,0.4)'}
                strokeWidth="2"
              />
              <text x="0" y="5.5" textAnchor="middle" fontSize="15">
                🕋
              </text>
            </g>
          </svg>

          {/* Info Waktu Sholat Berikutnya di Tengah Busur */}
          <div className="-mt-16 text-center space-y-1">
            <p className="text-xs font-medium text-emerald-100/90">
              {formatRemainingHuman(countdownMs)}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {nextPrayer.label} {nextPrayer.formatted}
            </h2>
            <p className="text-xs font-mono tabular-nums text-white/80 tracking-wider">
              -{formatCountdownClock(countdownMs)}
            </p>
          </div>

          {/* Keterangan Arah Kiblat Ringkas di Bawah Busur */}
          <div className="mt-4 flex flex-col items-center gap-1.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                isFacingQibla
                  ? 'bg-emerald-400/25 border-emerald-200/40 text-emerald-50'
                  : 'bg-white/12 border-white/15 text-white/90'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>
                {deviceHeading !== null
                  ? isFacingQibla
                    ? `Menghadap Kiblat (${qiblaDirection}°)`
                    : `Kiblat ${qiblaDirection}° • Arah HP ${deviceHeading}°`
                  : `Arah Kiblat ${qiblaDirection}° Barat Laut`}
              </span>
            </div>

            {needsIosGesture && (
              <button
                type="button"
                onClick={handleEnableIosCompass}
                className="inline-flex items-center gap-1 rounded-full bg-white text-[#2F5249] px-3 py-1 text-[11px] font-medium shadow-xs cursor-pointer"
              >
                <Navigation className="h-3 w-3" />
                <span>Aktifkan Kompas Otomatis</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* DAFTAR WAKTU SHOLAT & SAKELAR NOTIFIKASI */}
      <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div>
            <h2 className="text-base font-semibold text-stone-800">
              Waktu Sholat & Pengingat
            </h2>
            <p className="text-xs font-normal text-stone-500">
              {pushSynced
                ? 'Background Push aktif — tetap masuk saat aplikasi ditutup'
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