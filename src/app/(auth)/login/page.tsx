'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
} from 'lucide-react';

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
      setErrorMsg(
        'Masukkan alamat email terlebih dahulu untuk mengirim ulang tautan verifikasi.'
      );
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
        setErrorMsg(
          error.message ||
            'Gagal mengirim ulang email verifikasi. Silakan coba lagi beberapa saat.'
        );
      } else {
        setInfoMsg(
          `Tautan verifikasi baru telah dikirim ke ${cleanEmail}. Silakan cek kotak masuk atau folder spam Anda.`
        );
      }
    } catch {
      setErrorMsg('Terjadi gangguan jaringan saat mengirim ulang email verifikasi.');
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
      setErrorMsg('Masukkan alamat email akun Anda terlebih dahulu.');
      return;
    }

    setLoading(true);

    try {
      const origin = getOrigin();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        ...(origin ? { redirectTo: `${origin}/reset-password` } : {}),
      });

      if (error) {
        setErrorMsg(
          error.message ||
            'Gagal mengirim tautan reset kata sandi. Silakan coba lagi.'
        );
        setLoading(false);
        return;
      }

      setInfoMsg(
        `Tautan pemulihan kata sandi telah dikirim ke ${cleanEmail}. Silakan cek kotak masuk atau folder spam Anda.`
      );
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Silakan coba lagi.');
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
      setErrorMsg('Silakan lengkapi alamat email dan kata sandi Anda.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        const lowerMsg = error.message.toLowerCase();
        if (lowerMsg.includes('email not confirmed')) {
          setNeedsEmailVerify(true);
          setErrorMsg(
            'Alamat email Anda belum diverifikasi. Silakan verifikasi melalui email atau kirim ulang tautan verifikasi di bawah.'
          );
        } else {
          setErrorMsg(
            'Email atau kata sandi tidak sesuai. Silakan periksa kembali.'
          );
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
          setErrorMsg(
            'Berhasil masuk, tetapi gagal memuat profil keluarga. Silakan coba lagi.'
          );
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
        setErrorMsg('Sesi pengguna tidak ditemukan. Silakan coba masuk ulang.');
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
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-800">
          {viewMode === 'login'
            ? 'Selamat Datang Kembali'
            : 'Pulihkan Kata Sandi'}
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-normal text-stone-500 leading-relaxed">
          {viewMode === 'login'
            ? 'Masuk untuk mengakses dashboard dan catatan keluarga Anda.'
            : 'Masukkan email terdaftar untuk menerima tautan pengaturan ulang kata sandi.'}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <p>{errorMsg}</p>
            {needsEmailVerify && (
              <button
                type="button"
                disabled={resendingVerify}
                onClick={() => handleResendVerification(email)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60 transition-colors cursor-pointer"
              >
                {resendingVerify ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                <span>Kirim Ulang Email Verifikasi</span>
              </button>
            )}
          </div>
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

      {viewMode === 'login' ? (
        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="login-email"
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
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-stone-700"
              >
                Kata Sandi
              </label>
              <button
                type="button"
                onClick={() => {
                  setViewMode('forgot');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="text-xs font-semibold text-[#3B665A] hover:text-[#2F5249] hover:underline cursor-pointer"
              >
                Lupa kata sandi?
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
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
                <span>Memeriksa Akun...</span>
              </>
            ) : (
              <>
                <span>Masuk ke Ruang Keluarga</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          {/* Opsi Kirim Ulang Email Verifikasi */}
          <div className="pt-1 text-center">
            <button
              type="button"
              disabled={resendingVerify}
              onClick={() => handleResendVerification(email)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-[#3B665A] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {resendingVerify ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              <span>
                {resendingVerify
                  ? 'Mengirim ulang verifikasi...'
                  : 'Kirim ulang email verifikasi pendaftaran'}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Alamat Email Terdaftar
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="forgot-email"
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

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(45,82,72,0.45)] hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mengirim Tautan...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                <span>Kirim Tautan Reset Sandi</span>
              </>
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
              className="text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
            >
              Kembali ke halaman masuk
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-stone-100 text-center">
        <p className="text-xs text-stone-500">
          Belum punya akun?{' '}
          <Link
            href="/register"
            className="font-semibold text-[#3B665A] hover:text-[#2F5249] hover:underline"
          >
            Daftar gratis sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}