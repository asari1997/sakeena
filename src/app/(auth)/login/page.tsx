'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  CircleNotch,
  EnvelopeSimple,
  Lock,
  Eye,
  EyeSlash,
  WarningCircle,
  CheckCircle,
  ArrowClockwise,
} from '@phosphor-icons/react';

type AuthViewMode = 'login' | 'forgot';

export default function LoginPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [needsEmailVerify, setNeedsEmailVerify] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const getOrigin = () =>
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const handleResendVerification = async (targetEmail?: string) => {
    const cleanEmail = (targetEmail ?? email).trim().toLowerCase();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!cleanEmail) {
      setErrorMsg('Masukkan email terlebih dahulu.');
      return;
    }

    setResendingVerify(true);
    try {
      const origin = getOrigin();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          ...(origin ? { emailRedirectTo: `${origin}/onboarding` } : {}),
        },
      });

      if (error) {
        setErrorMsg(error.message || 'Gagal mengirim ulang verifikasi.');
      } else {
        setInfoMsg(`Link verifikasi dikirim ke ${cleanEmail}.`);
      }
    } catch {
      setErrorMsg('Gangguan jaringan. Coba lagi.');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Masukkan email akun Anda.');
      return;
    }

    setLoading(true);
    try {
      const origin = getOrigin();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        ...(origin ? { redirectTo: `${origin}/reset-password` } : {}),
      });

      if (error) {
        setErrorMsg(error.message || 'Gagal mengirim link reset.');
        setLoading(false);
        return;
      }

      setInfoMsg(`Link reset sandi dikirim ke ${cleanEmail}.`);
    } catch {
      setErrorMsg('Gangguan jaringan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsEmailVerify(false);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Isi email dan kata sandi.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setNeedsEmailVerify(true);
          setErrorMsg('Email belum diverifikasi.');
        } else {
          setErrorMsg('Email atau kata sandi salah.');
        }
        setLoading(false);
        return;
      }

      if (data.user) {
        const { data: memberData, error: memberError } = await supabase
          .from('family_members')
          .select('id, family_id, full_name, role, families(name, invite_code)')
          .eq('id', data.user.id)
          .maybeSingle();

        if (memberError) {
          setErrorMsg('Gagal memuat profil keluarga.');
          setLoading(false);
          return;
        }

        if (memberData && memberData.family_id) {
          const familyInfo = Array.isArray(memberData.families)
            ? memberData.families[0]
            : memberData.families;

          localStorage.setItem(
            'sakeena_member_profile',
            JSON.stringify({
              memberId: memberData.id,
              familyId: memberData.family_id,
              familyName: familyInfo?.name || 'Ruang Keluarga',
              inviteCode: familyInfo?.invite_code || '',
              fullName: memberData.full_name,
              role: memberData.role,
            })
          );
          localStorage.removeItem('sakeena_pending_name');
          router.push('/beranda');
        } else {
          router.push('/onboarding');
        }
      } else {
        setErrorMsg('Sesi tidak ditemukan. Coba masuk ulang.');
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
          {viewMode === 'login' ? 'Masuk' : 'Reset Sandi'}
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          {viewMode === 'login'
            ? 'Masuk ke ruang keluarga Anda'
            : 'Kirim tautan pemulihan ke email'}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 px-3.5 py-3 text-xs text-rose-700"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <p className="font-medium">{errorMsg}</p>
            {needsEmailVerify && (
              <button
                type="button"
                disabled={resendingVerify}
                onClick={() => handleResendVerification(email)}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-700 hover:bg-rose-800 px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60 transition-colors cursor-pointer"
              >
                {resendingVerify ? (
                  <CircleNotch size={12} weight="bold" className="animate-spin" />
                ) : (
                  <ArrowClockwise size={12} weight="bold" />
                )}
                <span>Kirim ulang</span>
              </button>
            )}
          </div>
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

      {viewMode === 'login' ? (
        <form onSubmit={handleLogin} noValidate className="space-y-3.5">
          <div className="relative">
            <EnvelopeSimple
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="login-email"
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
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Kata Sandi"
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

          <div className="flex items-center justify-between px-1 pt-0.5 text-xs">
            <button
              type="button"
              disabled={resendingVerify}
              onClick={() => handleResendVerification(email)}
              className="text-stone-400 hover:text-stone-600 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {resendingVerify ? 'Mengirim...' : 'Kirim ulang verifikasi'}
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('forgot');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="font-semibold text-[#3B665A] hover:text-[#2F5249] cursor-pointer"
            >
              Lupa sandi?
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
              <span>Masuk</span>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleForgotPassword} noValidate className="space-y-3.5">
          <div className="relative">
            <EnvelopeSimple
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="forgot-email"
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

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
          >
            {loading ? (
              <CircleNotch size={18} weight="bold" className="animate-spin" />
            ) : (
              <span>Kirim Link Reset</span>
            )}
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => {
                setViewMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="text-xs font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Kembali ke Masuk
            </button>
          </div>
        </form>
      )}

      <p className="mt-7 text-center text-xs text-stone-500">
        Belum punya akun?{' '}
        <Link
          href="/register"
          className="font-bold text-[#3B665A] hover:text-[#2F5249] hover:underline"
        >
          Daftar
        </Link>
      </p>
    </div>
  );
}