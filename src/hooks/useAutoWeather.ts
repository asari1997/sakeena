'use client';

import { useCallback, useEffect, useState } from 'react';

export interface WeatherSlot {
  label: string;
  temp: number;
  code: number;
}

export interface AutoWeatherSummary {
  locationName: string;
  currentTemp: number;
  condition: string;
  isRainy: boolean;
  isFallbackLocation: boolean;
  slots: WeatherSlot[];
  fetchedAt: number;
}

const CACHE_KEY = 'sakeena_weather_cache_v2';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 menit
const DEFAULT_COORDS = { lat: -7.716, lon: 110.355, label: 'Sleman, Yogyakarta' };

function mapWmoCodeToIndo(code: number): { label: string; isRainy: boolean } {
  if (code === 0) return { label: 'Cerah', isRainy: false };
  if (code <= 3) return { label: 'Cerah Berawan', isRainy: false };
  if (code <= 48) return { label: 'Berkabut', isRainy: false };
  if (code <= 67) return { label: 'Hujan Ringan', isRainy: true };
  if (code <= 77) return { label: 'Gerimis', isRainy: true };
  if (code <= 82) return { label: 'Hujan Deras', isRainy: true };
  return { label: 'Hujan Petir', isRainy: true };
}

export function useAutoWeather() {
  const [weather, setWeather] = useState<AutoWeatherSummary>({
    locationName: DEFAULT_COORDS.label,
    currentTemp: 28,
    condition: 'Cerah Berawan',
    isRainy: false,
    isFallbackLocation: true,
    slots: [
      { label: 'Pagi', temp: 25, code: 1 },
      { label: 'Siang', temp: 31, code: 2 },
      { label: 'Sore', temp: 28, code: 2 },
      { label: 'Malam', temp: 24, code: 1 },
    ],
    fetchedAt: 0,
  });
  const [loading, setLoading] = useState<boolean>(false);

  const fetchWeatherByCoords = useCallback(
    async (
      lat: number,
      lon: number,
      locLabel: string,
      isFallbackLocation: boolean
    ) => {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&forecast_days=1&timezone=Asia%2FJakarta`;
        const res = await fetch(url);
        if (!res.ok) return;

        const json = await res.json();
        const temps: number[] = json?.hourly?.temperature_2m || [];
        const codes: number[] = json?.hourly?.weather_code || [];
        const currentTemp = Math.round(
          json?.current?.temperature_2m ?? temps[12] ?? 28
        );
        const currentCode = Number(json?.current?.weather_code ?? codes[12] ?? 1);
        const mapped = mapWmoCodeToIndo(currentCode);

        const updated: AutoWeatherSummary = {
          locationName: locLabel,
          currentTemp,
          condition: mapped.label,
          isRainy: mapped.isRainy,
          isFallbackLocation,
          slots:
            temps.length >= 21
              ? [
                  { label: 'Pagi', temp: Math.round(temps[7]), code: codes[7] ?? 1 },
                  { label: 'Siang', temp: Math.round(temps[12]), code: codes[12] ?? 2 },
                  { label: 'Sore', temp: Math.round(temps[16]), code: codes[16] ?? 2 },
                  { label: 'Malam', temp: Math.round(temps[20]), code: codes[20] ?? 1 },
                ]
              : [
                  { label: 'Pagi', temp: currentTemp - 2, code: currentCode },
                  { label: 'Siang', temp: currentTemp + 2, code: currentCode },
                  { label: 'Sore', temp: currentTemp, code: currentCode },
                  { label: 'Malam', temp: currentTemp - 3, code: currentCode },
                ],
          fetchedAt: Date.now(),
        };

        setWeather(updated);
        localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
      } catch {
        // Pertahankan data sebelumnya jika offline
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const detectLocationAndWeather = useCallback(
    (forceFresh = false) => {
      if (typeof window === 'undefined') return;

      if (!forceFresh) {
        const rawCache = localStorage.getItem(CACHE_KEY);
        if (rawCache) {
          try {
            const parsed: AutoWeatherSummary = JSON.parse(rawCache);
            setWeather(parsed);
            if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
              return;
            }
          } catch {
            // Abaikan cache tidak valid
          }
        }
      }

      if (!navigator.onLine) return;
      setLoading(true);

      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const { latitude, longitude } = pos.coords;
            let locLabel = `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;

            try {
              const geoRes = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
              );
              if (geoRes.ok) {
                const geo = await geoRes.json();
                const area =
                  geo.address?.suburb ||
                  geo.address?.village ||
                  geo.address?.town ||
                  geo.address?.county ||
                  geo.address?.city;
                const region = geo.address?.city || geo.address?.state;
                if (area && region && area !== region) {
                  locLabel = `${area}, ${region}`;
                } else if (area || region) {
                  locLabel = area || region;
                }
              }
            } catch {
              // Gunakan koordinat jika reverse geocode gagal
            }

            await fetchWeatherByCoords(latitude, longitude, locLabel, false);
          },
          () => {
            // Fallback jika pengguna menolak izin lokasi
            fetchWeatherByCoords(
              DEFAULT_COORDS.lat,
              DEFAULT_COORDS.lon,
              DEFAULT_COORDS.label,
              true
            );
          },
          { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
        );
      } else {
        fetchWeatherByCoords(
          DEFAULT_COORDS.lat,
          DEFAULT_COORDS.lon,
          DEFAULT_COORDS.label,
          true
        );
      }
    },
    [fetchWeatherByCoords]
  );

  useEffect(() => {
    detectLocationAndWeather(false);
  }, [detectLocationAndWeather]);

  const refreshWeather = useCallback(() => {
    localStorage.removeItem(CACHE_KEY);
    detectLocationAndWeather(true);
  }, [detectLocationAndWeather]);

  return { weather, loading, refreshWeather };
}