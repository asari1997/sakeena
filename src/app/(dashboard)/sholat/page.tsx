'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
  SunnahTimes,
} from 'adhan';
import {
  ArrowLeft,
  Bell,
  BellOff,
  BookOpenCheck,
  Clock,
  Compass,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  Check,
} from 'lucide-react';

interface LocationInfo {
  lat: number;
  lon: number;
  label: string;
  isFallback: boolean;
}

type PrayerKey = 'imsak' | 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

interface PrayerScheduleItem {
  key: PrayerKey;
  label: string;
  arabic: string;
  time: Date;
  formatted: string;
  isObligatory: boolean;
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

function formatTime24(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  // Timer detik untuk hitung mundur & pengecekan trigger notifikasi otomatis
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Muat preferensi notifikasi & izin browser
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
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
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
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

    // Imsak = 10 menit sebelum Subuh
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

    // Cari waktu sholat berikutnya
    let upcoming = list.find((item) => item.time.getTime() > now.getTime());

    // Jika sudah lewat Isya, target berikutnya adalah Subuh esok hari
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

  // Trigger otomatis notifikasi browser/SW tepat saat masuk menit sholat yang diaktifkan
  useEffect(() => {
    if (notifPermission !== 'granted') return;

    const currentHHMM = formatTime24(now);
    const todayDateStr = now.toISOString().split('T')[0];

    for (const item of scheduleList) {
      if (!notifPrefs[item.key]) continue;
      if (item.formatted === currentHHMM && now.getSeconds() === 0) {
        const flagKey = `sakeena_adzan_sent_${todayDateStr}_${item.key}`;
        if (localStorage.getItem(flagKey)) continue;
        localStorage.setItem(flagKey, '1');

        const title = `Waktu ${item.label} Telah Tiba • Sakeena`;
        const body = `Saatnya menunaikan sholat ${item.label} (${item.formatted}) untuk wilayah ${location.label}.`;

        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                icon: '/icons/icon-192x192.png',
                tag: `prayer-${todayDateStr}-${item.key}`,
                data: { url: '/sholat' },
              })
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
    showToast(
      updated[item.key]
        ? `Pengingat ${item.label} diaktifkan`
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

    const title = `Tes Pengingat ${nextPrayer.label} • Sakeena`;
    const body = `Notifikasi waktu sholat untuk wilayah ${location.label} aktif dan siap digunakan.`;

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192x192.png',
          tag: 'sakeena-prayer-test',
          data: { url: '/sholat' },
        });
        showToast('Notifikasi uji coba dikirim');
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
    let hijri = '';
    try {
      hijri = new Intl.DateTimeFormat('id-ID-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      hijri = '';
    }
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
              <span>Arah Kiblat {qiblaDirection}° NW</span>
            </p>
          </div>
        </div>
      </section>

      {/* Daftar Waktu Sholat & Sakelar Notifikasi */}
      <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-3">
        <div className="flex items-center justify-between pb-1">
          <div>
            <h2 className="text-base font-semibold text-stone-800">
              Waktu Sholat & Pengingat
            </h2>
            <p className="text-xs font-normal text-stone-500">
              Ketuk ikon lonceng untuk mengaktifkan pengingat adzan
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 bg-[#F3F1EC] px-2.5 py-1 rounded-full">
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
                      isNext ? 'bg-white/15' : 'bg-white border border-stone-200/70'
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