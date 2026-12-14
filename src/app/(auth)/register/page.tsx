'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  Loader2,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan alamat email lain.';
  }
  if (lower.includes('invalid email')) {
    return 'Format alamat email belum valid.';
  }
  if (lower.includes('password')) {
    return 'Kata sandi minimal 6 karakter dan mudah Anda ingat.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  return message;
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean })
        .standalone === true;
    setIsStandalone(standalone);

    const savedName = localStorage.getItem('sakeena_pending_name');
    if (savedName && !fullName) {
      setFullName(savedName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg('Silakan isi nama panggilan minimal 2 karakter.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    setLoading(true);

    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : undefined;

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
          ...(origin ? { emailRedirectTo: `${origin}/onboarding` } : {}),
        },
      });

      if (error) {
        setErrorMsg(translateAuthError(error.message));
        setLoading(false);
        return;
      }

      if (data.user) {
        localStorage.setItem('sakeena_pending_name', cleanName);

        if (!data.session) {
          setInfoMsg(
            'Pendaftaran berhasil! Silakan cek kotak masuk atau folder spam email Anda untuk verifikasi akun sebelum masuk.'
          );
          setLoading(false);
          return;
        }

        router.push('/onboarding');
      } else {
        setErrorMsg('Gagal memproses pendaftaran. Silakan coba lagi.');
        setLoading(false);
      }
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Periksa koneksi Anda lalu coba lagi.');
      setLoading(false);
    }
  };

  return (
    <div className="w-full antialiased">
      <div className="mb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] px-3 py-1 text-[11px] font-semibold text-[#2F5249] mb-2.5">
          <Smartphone className="h-3 w-3 text-[#3B665A]" />
          <span>
            {isStandalone
              ? 'Aplikasi Sakeena (PWA)'
              : 'Registrasi Ruang Keluarga'}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-800">
          Buat Akun Baru
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-normal text-stone-500 leading-relaxed">
          Mulai bangun ruang digital yang rapi dan hangat untuk keluarga Anda.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/25 p-3.5 text-xs text-[#2F5249] leading-relaxed"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#3B665A]" />
          <span>{infoMsg}</span>
        </div>
      )}

      <form onSubmit={handleRegister} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-semibold text-stone-700 mb-1.5"
          >
            Nama Panggilan
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              id="register-name"
              type="text"
              required
              autoComplete="name"
              placeholder="Contoh: Ayah / Bunda / Ananda"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold text-stone-700 mb-1.5"
          >
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              placeholder="nama@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-semibold text-stone-700 mb-1.5"
          >
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Minimal 6 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-11 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-600 rounded-xl cursor-pointer"
              aria-label="Tampilkan atau sembunyikan kata sandi"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(45,82,72,0.45)] hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Membuat Akun...</span>
            </>
          ) : (
            <>
              <span>Lanjut Setup Keluarga</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-stone-100 text-center">
        <p className="text-xs text-stone-500">
          Sudah punya akun Sakeena?{' '}
          <Link
            href="/login"
            className="font-semibold text-[#3B665A] hover:text-[#2F5249] hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}