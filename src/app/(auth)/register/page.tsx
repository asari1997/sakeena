'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  CircleNotch,
  User,
  EnvelopeSimple,
  Lock,
  Eye,
  EyeSlash,
  WarningCircle,
  CheckCircle,
} from '@phosphor-icons/react';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'Email sudah terdaftar.';
  }
  if (lower.includes('invalid email')) {
    return 'Format email tidak valid.';
  }
  if (lower.includes('password')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu sebentar.';
  }
  return message;
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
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
      setErrorMsg('Nama minimal 2 karakter.');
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
          data: { full_name: cleanName },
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
          setInfoMsg('Cek inbox/spam email Anda untuk verifikasi akun.');
          setLoading(false);
          return;
        }

        router.push('/onboarding');
      } else {
        setErrorMsg('Gagal mendaftar. Coba lagi.');
        setLoading(false);
      }
    } catch {
      setErrorMsg('Gangguan jaringan. Coba lagi.');
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm mx-auto antialiased">
      <div className="mb-7 text-center sm:text-left">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Buat Akun
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Mulai ruang keluarga bersama Sakeena
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 px-3.5 py-3 text-xs font-medium text-rose-700"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2.5 rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/20 px-3.5 py-3 text-xs font-medium text-[#2F5249]"
        >
          <CheckCircle size={18} weight="fill" className="shrink-0 text-[#3B665A]" />
          <span>{infoMsg}</span>
        </div>
      )}

      <form onSubmit={handleRegister} noValidate className="space-y-3.5">
        <div className="relative">
          <User
            size={18}
            weight="regular"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            id="register-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Nama Panggilan"
            aria-label="Nama Panggilan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
          />
        </div>

        <div className="relative">
          <EnvelopeSimple
            size={18}
            weight="regular"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            placeholder="Alamat Email"
            aria-label="Alamat Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
          />
        </div>

        <div className="relative">
          <Lock
            size={18}
            weight="regular"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            id="register-password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Kata Sandi (min. 6 karakter)"
            aria-label="Kata Sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-12 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 rounded-xl cursor-pointer"
            aria-label="Tampilkan kata sandi"
          >
            {showPassword ? (
              <EyeSlash size={18} weight="regular" />
            ) : (
              <Eye size={18} weight="regular" />
            )}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
        >
          {loading ? (
            <CircleNotch size={18} weight="bold" className="animate-spin" />
          ) : (
            <span>Daftar</span>
          )}
        </button>
      </form>

      <p className="mt-7 text-center text-xs text-stone-500">
        Sudah punya akun?{' '}
        <Link
          href="/login"
          className="font-bold text-[#3B665A] hover:text-[#2F5249] hover:underline"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}