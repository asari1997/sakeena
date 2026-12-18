'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import { supabase } from '@/lib/supabase/client';
import {
  Warning,
  ArrowLeft,
  Bell,
  BellSlash,
  BookOpenText,
  Check,
  Clock,
  Compass,
  Gauge,
  MapPin,
  Moon,
  NavigationArrow,
  ArrowsClockwise,
  ArrowCounterClockwise,
  Sun,
  SunHorizon,
  SpeakerHigh,
  X,
} from '@phosphor-icons/react';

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

type AccuracyLevel = 'high' | 'medium' | 'low' | 'unknown';

interface CompassAccuracyInfo {
  level: AccuracyLevel;
  label: string;
  errorDeg: number | null;
  sourceLabel: string;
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

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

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
  const cls = isNext ? 'text-white' : 'text-[#3B665A]';
  switch (key) {
    case 'imsak':
    case 'fajr':
      return <SunHorizon size={18} weight="duotone" className={cls} />;
    case 'sunrise':
    case 'dhuhr':
    case 'asr':
      return <Sun size={18} weight="duotone" className={cls} />;
    case 'maghrib':
      return <SunHorizon size={18} weight="fill" className={cls} />;
    case 'isha':
      return <Moon size={18} weight="duotone" className={cls} />;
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

  // State Kompas Kiblat & Akurasi
  const [compassActive, setCompassActive] = useState<boolean>(true);
  const [compassEpoch, setCompassEpoch] = useState<number>(0);
  const [needsIosGesture, setNeedsIosGesture] = useState<boolean>(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [compassAccuracy, setCompassAccuracy] = useState<CompassAccuracyInfo>({
    level: 'unknown',
    label: 'Mendeteksi sensor...',
    errorDeg: null,
    sourceLabel: 'Magnetometer',
  });
  const [showCalibrateModal, setShowCalibrateModal] = useState<boolean>(false);

  const smoothedHeadingRef = useRef<number | null>(null);
  const hasAbsoluteSourceRef = useRef<boolean>(false);
  const lastSampleTsRef = useRef<number>(0);
  const recentRawSamplesRef = useRef<number[]>([]);
  const wasFacingQiblaRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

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

  useEffect(() => {
    if (!compassActive || typeof window === 'undefined') return;

    smoothedHeadingRef.current = null;
    hasAbsoluteSourceRef.current = false;
    recentRawSamplesRef.current = [];

    const evaluateAccuracy = (
      compensatedDeg: number,
      isAbsolute: boolean,
      webkitAccuracy?: number
    ): CompassAccuracyInfo => {
      if (
        typeof webkitAccuracy === 'number' &&
        !Number.isNaN(webkitAccuracy) &&
        webkitAccuracy >= 0
      ) {
        const roundedErr = Math.round(webkitAccuracy);
        if (roundedErr <= 15) {
          return {
            level: 'high',
            label: `Tinggi (±${roundedErr}°)`,
            errorDeg: roundedErr,
            sourceLabel: 'True North iOS',
          };
        }
        if (roundedErr <= 30) {
          return {
            level: 'medium',
            label: `Sedang (±${roundedErr}°)`,
            errorDeg: roundedErr,
            sourceLabel: 'True North iOS',
          };
        }
        return {
          level: 'low',
          label: `Rendah (±${roundedErr}°)`,
          errorDeg: roundedErr,
          sourceLabel: 'Perlu Kalibrasi',
        };
      }

      const samples = recentRawSamplesRef.current;
      samples.push(compensatedDeg);
      if (samples.length > 12) samples.shift();

      if (samples.length < 4) {
        return {
          level: isAbsolute ? 'medium' : 'low',
          label: isAbsolute ? 'Menstabilkan...' : 'Sensor Relatif',
          errorDeg: null,
          sourceLabel: isAbsolute ? 'Magnetometer Absolut' : 'Orientasi Relatif',
        };
      }

      const ref = samples[samples.length - 1];
      const diffs = samples.map((s) => Math.abs(((s - ref + 540) % 360) - 180));
      const avgJitter = diffs.reduce((acc, d) => acc + d, 0) / diffs.length;
      const estimatedError = Math.max(
        isAbsolute ? 4 : 18,
        Math.round(avgJitter * 1.5 + (isAbsolute ? 3 : 16))
      );

      if (isAbsolute && estimatedError <= 12) {
        return {
          level: 'high',
          label: `Tinggi (±${estimatedError}°)`,
          errorDeg: estimatedError,
          sourceLabel: 'Magnetometer Absolut',
        };
      }
      if (estimatedError <= 24) {
        return {
          level: 'medium',
          label: `Sedang (±${estimatedError}°)`,
          errorDeg: estimatedError,
          sourceLabel: isAbsolute ? 'Magnetometer Absolut' : 'Sensor Relatif',
        };
      }
      return {
        level: 'low',
        label: `Rendah (±${estimatedError}°)`,
        errorDeg: estimatedError,
        sourceLabel: 'Gangguan Magnetik',
      };
    };

    const processReading = (
      rawHeading: number,
      isAbsolute: boolean,
      webkitAccuracy?: number
    ) => {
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

      const accInfo = evaluateAccuracy(compensated, isAbsolute, webkitAccuracy);
      setCompassAccuracy(accInfo);
    };

    const handleAbsoluteOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        processReading((360 - e.alpha) % 360, true, e.webkitCompassAccuracy);
      }
    };

    const handleStandardOrientation = (event: Event) => {
      const e = event as DeviceOrientationEventWithWebkit;
      if (typeof e.webkitCompassHeading === 'number') {
        processReading(
          e.webkitCompassHeading,
          true,
          e.webkitCompassAccuracy
        );
      } else if (
        e.absolute === true &&
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha)
      ) {
        processReading((360 - e.alpha) % 360, true, e.webkitCompassAccuracy);
      } else if (
        typeof e.alpha === 'number' &&
        !Number.isNaN(e.alpha) &&
        !hasAbsoluteSourceRef.current
      ) {
        processReading((360 - e.alpha) % 360, false, e.webkitCompassAccuracy);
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
  }, [compassActive, compassEpoch]);

  const handleEnableIosCompass = async () => {
    triggerHaptic(8);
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

  const handleResetCompassCalibration = async () => {
    triggerHaptic(12);
    smoothedHeadingRef.current = null;
    hasAbsoluteSourceRef.current = false;
    recentRawSamplesRef.current = [];
    setDeviceHeading(null);
    setCompassAccuracy({
      level: 'unknown',
      label: 'Mengkalibrasi ulang...',
      errorDeg: null,
      sourceLabel: 'Reset Sensor',
    });

    if (typeof window !== 'undefined') {
      const DeviceOrientationConstructor =
        window.DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        };
      if (
        typeof DeviceOrientationConstructor?.requestPermission === 'function'
      ) {
        try {
          const perm = await DeviceOrientationConstructor.requestPermission();
          if (perm === 'granted') {
            setNeedsIosGesture(false);
            setCompassActive(true);
          }
        } catch {
          // Abaikan jika sudah diizinkan sebelumnya
        }
      }
    }

    setCompassEpoch((prev) => prev + 1);
    showToast('Baseline sensor kompas direset. Gerakkan ponsel membentuk angka 8.');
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

  const qiblaDelta = useMemo(() => {
    if (deviceHeading === null) return null;
    return ((qiblaDirection - deviceHeading + 540) % 360) - 180;
  }, [deviceHeading, qiblaDirection]);

  const isFacingQibla = qiblaDelta !== null && Math.abs(qiblaDelta) <= 5;

  useEffect(() => {
    if (isFacingQibla && !wasFacingQiblaRef.current) {
      triggerHaptic(45);
    }
    wasFacingQiblaRef.current = isFacingQibla;
  }, [isFacingQibla]);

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
    triggerHaptic(8);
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
    triggerHaptic(10);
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

  const arcGeometry = useMemo(() => {
    const cx = 150;
    const cy = 136;
    const r = 104;
    const startDeg = 205;
    const endDeg = -25;
    const totalDeg = startDeg - endDeg;
    const currentDeg = startDeg - arcProgress * totalDeg;

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const startX = cx + r * Math.cos(toRad(startDeg));
    const startY = cy - r * Math.sin(toRad(startDeg));
    const endX = cx + r * Math.cos(toRad(endDeg));
    const endY = cy - r * Math.sin(toRad(endDeg));
    const dotX = cx + r * Math.cos(toRad(currentDeg));
    const dotY = cy - r * Math.sin(toRad(currentDeg));

    const kaabaDeg = 90;
    const kaabaX = cx + r * Math.cos(toRad(kaabaDeg));
    const kaabaY = cy - r * Math.sin(toRad(kaabaDeg));

    const clampedDelta =
      qiblaDelta === null ? 0 : Math.max(-105, Math.min(105, qiblaDelta));
    const compassDeg = 90 - clampedDelta;
    const compassX = cx + r * Math.cos(toRad(compassDeg));
    const compassY = cy - r * Math.sin(toRad(compassDeg));

    const pointerRotationDeg = clampedDelta;

    const trackPath = `M ${startX.toFixed(2)} ${startY.toFixed(
      2
    )} A ${r} ${r} 0 1 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    const activeLargeArc = arcProgress * totalDeg > 180 ? 1 : 0;
    const activePath = `M ${startX.toFixed(2)} ${startY.toFixed(
      2
    )} A ${r} ${r} 0 ${activeLargeArc} 1 ${dotX.toFixed(2)} ${dotY.toFixed(2)}`;

    return {
      trackPath,
      activePath,
      dotX,
      dotY,
      kaabaX,
      kaabaY,
      compassX,
      compassY,
      pointerRotationDeg,
    };
  }, [arcProgress, qiblaDelta]);

  const accuracyBadgeStyle = useMemo(() => {
    switch (compassAccuracy.level) {
      case 'high':
        return {
          wrapper: 'bg-emerald-400/20 border-emerald-200/35 text-emerald-100',
          dot: 'bg-emerald-300',
        };
      case 'medium':
        return {
          wrapper: 'bg-amber-400/20 border-amber-200/35 text-amber-100',
          dot: 'bg-amber-300',
        };
      case 'low':
        return {
          wrapper: 'bg-rose-500/25 border-rose-200/40 text-rose-100',
          dot: 'bg-rose-300 animate-pulse',
        };
      default:
        return {
          wrapper: 'bg-white/10 border-white/15 text-white/80',
          dot: 'bg-white/60',
        };
    }
  }, [compassAccuracy.level]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 lg:space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors shrink-0"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft size={16} weight="bold" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-stone-800 truncate">
              Jadwal Sholat
            </h1>
            <p className="text-xs font-normal text-stone-500 truncate">
              {formattedDates.masehi}
              {formattedDates.hijri ? ` • ${formattedDates.hijri}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestPrayerNotification}
          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A] px-3.5 py-2 text-xs font-semibold text-[#3B665A] transition-colors cursor-pointer shrink-0 active:scale-95"
        >
          <SpeakerHigh size={15} weight="duotone" />
          <span className="hidden sm:inline">Tes Notifikasi</span>
          <span className="sm:hidden">Tes</span>
        </button>
      </div>

      {/* GRID UTAMA 2 KOLOM DI DESKTOP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
        {/* KOLOM KIRI: HERO BUSUR TERPADU, KOMPAS KIBLAT + ZIKIR (DESKTOP) */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#2A4C43] via-[#3B665A] to-[#568174] text-white px-5 pt-5 pb-6 sm:px-7 sm:pt-6 sm:pb-7 shadow-[0_14px_32px_-12px_rgba(37,69,60,0.3)]">
            {/* Bar Atas: Lokasi & Status Push */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  detectLocation(true);
                  showToast('Memperbarui koordinat lokasi...');
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 px-3 py-1 text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer max-w-[68%]"
              >
                <MapPin
                  size={13}
                  weight="fill"
                  className="text-emerald-200 shrink-0"
                />
                <span className="truncate">{location.label}</span>
                <ArrowsClockwise
                  size={12}
                  weight="bold"
                  className={detectingLoc ? 'animate-spin shrink-0' : 'shrink-0'}
                />
              </button>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border shrink-0 ${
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
                <span>{pushSynced ? 'Push Aktif' : 'Lokal'}</span>
              </span>
            </div>

            {/* Busur Waktu Sholat & Kompas Kiblat Terpadu */}
            <div className="relative mx-auto mt-3 flex flex-col items-center justify-center max-w-xs">
              <svg
                viewBox="0 0 300 175"
                className="w-full max-w-[300px] overflow-visible"
                aria-hidden="true"
              >
                <path
                  d={arcGeometry.trackPath}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d={arcGeometry.activePath}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />

                {/* Penanda Progres Waktu Sholat (dengan halo halus & label agar tidak dikira Kiblat) */}
                <g
                  transform={`translate(${arcGeometry.dotX.toFixed(
                    2
                  )}, ${arcGeometry.dotY.toFixed(2)})`}
                >
                  <circle r="7.5" fill="rgba(255,255,255,0.25)" />
                  <circle
                    r="4"
                    fill="#FFFFFF"
                    stroke="#2A4C43"
                    strokeWidth="1.5"
                  />
                </g>

                {/* Ikon Ka'bah Tetap di Puncak Busur */}
                <g
                  transform={`translate(${arcGeometry.kaabaX.toFixed(
                    2
                  )}, ${arcGeometry.kaabaY.toFixed(2)})`}
                >
                  {isFacingQibla && (
                    <circle r="24" fill="rgba(110, 231, 183, 0.30)" />
                  )}
                  <circle
                    r="17"
                    fill={isFacingQibla ? '#10B981' : '#FFFFFF'}
                    stroke={isFacingQibla ? '#ECFDF5' : 'rgba(255,255,255,0.45)'}
                    strokeWidth="2"
                  />
                  <text x="0" y="5.5" textAnchor="middle" fontSize="15.5">
                    🕋
                  </text>
                  {deviceHeading === null && (
                    <text
                      x="0"
                      y="-23"
                      textAnchor="middle"
                      fill="rgba(255,255,255,0.85)"
                      fontSize="9"
                      fontWeight="700"
                      letterSpacing="0.8"
                    >
                      KIBLAT
                    </text>
                  )}
                </g>

                {/* Penunjuk Oranye Kompas Aktif (hanya tampil jika sensor tersedia) */}
                {deviceHeading !== null && (
                  <g
                    transform={`translate(${arcGeometry.compassX.toFixed(
                      2
                    )}, ${arcGeometry.compassY.toFixed(2)}) rotate(${arcGeometry.pointerRotationDeg.toFixed(
                      1
                    )})`}
                  >
                    <polygon
                      points="0,-16 -5.5,-7 5.5,-7"
                      fill={isFacingQibla ? '#34D399' : '#F59E0B'}
                    />
                    <circle
                      r="8.5"
                      fill={isFacingQibla ? '#10B981' : '#F59E0B'}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <circle r="2.5" fill="#FFFFFF" />
                  </g>
                )}
              </svg>

              {/* Info Waktu Sholat Berikutnya */}
              <div className="-mt-16 text-center space-y-1">
                <p className="text-xs font-medium text-emerald-100/90">
                  {formatRemainingHuman(countdownMs)}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
                  {nextPrayer.label} {nextPrayer.formatted}
                </h2>
                <p className="text-xs font-mono tabular-nums text-white/80 tracking-wider">
                  -{formatCountdownClock(countdownMs)}
                </p>
              </div>

              {/* Info Sudut Kiblat, Legenda Mini, Akurasi & Tombol Kalibrasi */}
              <div className="mt-4 flex flex-col items-center gap-2.5 w-full">
                {/* Saat sensor kompas TIDAK tersedia (Desktop / Laptop) */}
                {deviceHeading === null ? (
                  <div className="w-full rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Mini Kompas Statis Referensi Utara */}
                      <svg
                        viewBox="0 0 40 40"
                        className="w-9 h-9 shrink-0"
                        aria-hidden="true"
                      >
                        <circle
                          cx="20"
                          cy="20"
                          r="17"
                          fill="rgba(255,255,255,0.08)"
                          stroke="rgba(255,255,255,0.3)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="20"
                          y="9"
                          textAnchor="middle"
                          fill="rgba(255,255,255,0.75)"
                          fontSize="6.5"
                          fontWeight="700"
                        >
                          U
                        </text>
                        <g transform={`rotate(${qiblaDirection} 20 20)`}>
                          <polygon points="20,6 23,20 17,20" fill="#F59E0B" />
                          <circle cx="20" cy="20" r="2.2" fill="#FFFFFF" />
                        </g>
                      </svg>
                      <div className="min-w-0 text-left">
                        <p className="text-xs font-bold text-white tabular-nums">
                          Arah Kiblat {qiblaDirection}° dari Utara
                        </p>
                        <p className="text-[10.5px] text-white/75 leading-tight mt-0.5">
                          Titik putih di busur adalah progres waktu sholat
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold border transition-colors ${
                      isFacingQibla
                        ? 'bg-emerald-400/25 border-emerald-200/40 text-emerald-50'
                        : 'bg-white/12 border-white/15 text-white/90'
                    }`}
                  >
                    <Compass size={14} weight="fill" className="text-amber-300" />
                    <span className="tabular-nums">
                      {isFacingQibla
                        ? `Lurus Kiblat (${qiblaDirection}°)`
                        : `Kiblat ${qiblaDirection}° • Arah HP ${deviceHeading}°`}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {deviceHeading !== null && (
                    <span
                      title={`Sumber sensor: ${compassAccuracy.sourceLabel}`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${accuracyBadgeStyle.wrapper}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${accuracyBadgeStyle.dot}`}
                      />
                      <Gauge size={13} weight="bold" className="opacity-85" />
                      <span>{compassAccuracy.label}</span>
                    </span>
                  )}

                  {deviceHeading !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setShowCalibrateModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-white/14 hover:bg-white/24 border border-white/20 px-3 py-1 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      <ArrowCounterClockwise
                        size={12}
                        weight="bold"
                        className="text-amber-200"
                      />
                      <span>Kalibrasi</span>
                    </button>
                  )}
                </div>

                {needsIosGesture && (
                  <button
                    type="button"
                    onClick={handleEnableIosCompass}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] px-3.5 py-1.5 text-[11px] font-bold shadow-xs cursor-pointer mt-1"
                  >
                    <NavigationArrow size={13} weight="fill" />
                    <span>Aktifkan Kompas Otomatis</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Kartu Zikir Pagi & Petang — Desktop (proporsional di bawah Kiblat) */}
          <Link
            href="/zikir"
            className="hidden lg:flex items-center justify-between gap-4 rounded-[24px] bg-white p-5 border border-stone-200/75 hover:border-[#6B9080] transition-colors shadow-2xs"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
                <BookOpenText size={22} weight="duotone" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-800 truncate">
                  Lanjut Baca Zikir Pagi & Petang
                </p>
                <p className="text-xs font-normal text-stone-500 mt-0.5 line-clamp-2">
                  Dilengkapi teks Arab, latin, terjemahan & penghitung tasbih
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#3B665A] shrink-0 rounded-full bg-[#EBF3EF] px-3 py-1.5">
              Buka →
            </span>
          </Link>
        </div>

        {/* KOLOM KANAN: DAFTAR WAKTU SHOLAT (+ ZIKIR KHUSUS MOBILE) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Daftar Waktu Sholat (Grouped List) */}
          <section className="rounded-[26px] bg-white border border-stone-200/75 overflow-hidden shadow-2xs">
            <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-stone-100">
              <div>
                <h2 className="text-base font-bold text-stone-800">
                  Waktu Sholat & Pengingat
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  {pushSynced
                    ? 'Background Push aktif — tetap masuk saat aplikasi ditutup'
                    : 'Ketuk ikon lonceng untuk mengaktifkan pengingat adzan'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 bg-[#F3F1EC] px-2.5 py-1 rounded-full shrink-0">
                <Clock size={13} weight="bold" />
                <span>Kemenag RI</span>
              </span>
            </div>

            <div className="divide-y divide-stone-100">
              {scheduleList.map((item) => {
                const isNext = nextPrayer.key === item.key;
                const isNotifOn = notifPrefs[item.key];

                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 transition-colors ${
                      isNext
                        ? 'bg-[#3B665A] text-white'
                        : 'bg-white text-stone-800 hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                          isNext
                            ? 'bg-white/15'
                            : 'bg-[#F8F7F4] border border-stone-200/70'
                        }`}
                      >
                        {getPrayerIcon(item.key, isNext)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{item.label}</span>
                          <span
                            className={`text-xs font-normal ${
                              isNext ? 'text-white/75' : 'text-stone-400'
                            }`}
                          >
                            {item.arabic}
                          </span>
                        </div>
                        {isNext && (
                          <p className="text-[11px] text-emerald-100 mt-0.5 font-medium">
                            Waktu berikutnya
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base font-bold tabular-nums">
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
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer active:scale-95 ${
                          isNext
                            ? isNotifOn
                              ? 'bg-white text-[#2F5249]'
                              : 'bg-white/15 text-white/70 hover:bg-white/25'
                            : isNotifOn
                            ? 'bg-[#EBF3EF] text-[#3B665A] border border-[#3B665A]/20'
                            : 'bg-[#F8F7F4] text-stone-400 border border-stone-200/80 hover:text-stone-600'
                        }`}
                      >
                        {isNotifOn ? (
                          <Bell size={16} weight="fill" />
                        ) : (
                          <BellSlash size={16} weight="bold" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kartu Zikir Pagi & Petang — Mobile */}
          <Link
            href="/zikir"
            className="flex lg:hidden items-center justify-between gap-4 rounded-[24px] bg-white p-5 border border-stone-200/75 hover:border-[#6B9080] transition-colors shadow-2xs"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
                <BookOpenText size={22} weight="duotone" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-800">
                  Lanjut Baca Zikir Pagi & Petang
                </p>
                <p className="text-xs font-normal text-stone-500 mt-0.5">
                  Dilengkapi teks Arab, latin, terjemahan & penghitung tasbih
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#3B665A] shrink-0 rounded-full bg-[#EBF3EF] px-3 py-1.5">
              Buka →
            </span>
          </Link>
        </div>
      </div>

      {/* MODAL KALIBRASI KOMPAS KIBLAT */}
      {showCalibrateModal && (
        <div
          onClick={() => setShowCalibrateModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-800">
                  Kalibrasi Sensor Kompas
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Tingkatkan akurasi penunjuk oranye menuju arah Ka&apos;bah
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCalibrateModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8F7F4] border border-stone-200/80 p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-stone-500">Status Sensor Saat Ini</p>
                <p className="text-sm font-bold text-stone-800 mt-0.5">
                  Akurasi {compassAccuracy.label}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Sumber: {compassAccuracy.sourceLabel}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold shrink-0 ${
                  compassAccuracy.level === 'high'
                    ? 'bg-emerald-100 text-emerald-800'
                    : compassAccuracy.level === 'medium'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {compassAccuracy.level === 'high'
                  ? 'Optimal'
                  : compassAccuracy.level === 'medium'
                  ? 'Cukup Baik'
                  : 'Perlu Kalibrasi'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#EBF3EF]/65 border border-[#3B665A]/15 p-4 flex flex-col items-center text-center space-y-2.5">
              <svg
                viewBox="0 0 180 76"
                className="w-40 h-16 text-[#3B665A]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M 45 38 C 45 14, 78 14, 90 38 C 102 62, 135 62, 135 38 C 135 14, 102 14, 90 38 C 78 62, 45 62, 45 38 Z"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
                <circle cx="90" cy="38" r="5" fill="#F59E0B" />
              </svg>
              <p className="text-xs font-bold text-stone-800">
                Gerakkan ponsel membentuk pola angka 8 di udara
              </p>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Putar pergelangan tangan secara perlahan 3–4 kali hingga
                indikator akurasi berubah menjadi <strong>Tinggi</strong>.
              </p>
            </div>

            {compassAccuracy.level === 'low' && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-3 flex items-start gap-2 text-[11px] text-amber-900">
                <Warning
                  size={16}
                  weight="fill"
                  className="text-amber-600 shrink-0 mt-0.5"
                />
                <span>
                  Jauhkan ponsel sementara dari casing bermagnet, laptop,
                  speaker, atau rangka besi yang dapat mengganggu magnetometer.
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleResetCompassCalibration}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F1EC] hover:bg-[#E7ECE9] px-4 py-2.5 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <ArrowCounterClockwise size={14} weight="bold" />
                <span>Reset Sensor</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCalibrateModal(false)}
                className="rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2.5 text-xs font-bold text-white cursor-pointer active:scale-95 transition-all"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}