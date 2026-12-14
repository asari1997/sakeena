'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  Loader2,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidRecoverySession, setHasValidRecoverySession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const verifyRecoverySession = async () => {
      try {
        // Tangani PKCE code jika tautan email membawa parameter ?code=...
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          const code = url.searchParams.get('code');
          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error && isMounted) {
              setHasValidRecoverySession(true);
              setCheckingSession(false);
              // Bersihkan parameter code dari URL
              url.searchParams.delete('code');
              window.history.replaceState({}, '', url.toString());
              return;
            }
          }
        }

        // Cek sesi aktif dari hash fragment (#access_token=...&type=recovery)
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (isMounted) {
          setHasValidRecoverySession(Boolean(session));
          setCheckingSession(false);
        }
      } catch {
        if (isMounted) {
          setHasValidRecoverySession(false);
          setCheckingSession(false);
        }
      }
    };

    verifyRecoverySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setHasValidRecoverySession(Boolean(session));
        setCheckingSession(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('Kata sandi baru minimal harus terdiri dari 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok. Silakan periksa kembali.');
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setErrorMsg(
          error.message ||
            'Gagal memperbarui kata sandi. Tautan pemulihan mungkin sudah kadaluarsa.'
        );
        setLoading(false);
        return;
      }

      setSuccessMsg(
        'Kata sandi berhasil diperbarui! Mengarahkan ke halaman masuk...'
      );

      // Keluar dari sesi pemulihan sementara agar pengguna login ulang dengan sandi baru
      await supabase.auth.signOut();

      setTimeout(() => {
        router.push('/login');
      }, 1800);
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full antialiased">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-800">
          Atur Ulang Kata Sandi
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-normal text-stone-500 leading-relaxed">
          Buat kata sandi baru yang kuat untuk mengamankan akun keluarga Anda.
        </p>
      </div>

      {checkingSession ? (
        <div className="flex flex-col items-center justify-center py-10 text-center space-y-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#3B665A]" />
          <p className="text-xs text-stone-500">
            Memverifikasi tautan pemulihan kata sandi...
          </p>
        </div>
      ) : !hasValidRecoverySession && !successMsg ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Tautan pemulihan kata sandi tidak valid atau sudah kadaluarsa.
              Silakan minta tautan pemulihan baru dari halaman masuk.
            </p>
          </div>

          <Link
            href="/login"
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(45,82,72,0.45)] hover:bg-[#31554B] transition-all"
          >
            <span>Kembali ke Halaman Masuk</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/25 p-3.5 text-xs text-[#2F5249] leading-relaxed"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#3B665A]" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleResetPassword} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={loading || Boolean(successMsg)}
                  className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-11 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 disabled:opacity-60 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-600 rounded-xl cursor-pointer"
                  aria-label="Tampilkan atau sembunyikan kata sandi baru"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading || Boolean(successMsg)}
                  className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-11 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 disabled:opacity-60 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-600 rounded-xl cursor-pointer"
                  aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(successMsg)}
              className="mt-2 w-full flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(45,82,72,0.45)] hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan Kata Sandi...</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  <span>Simpan Kata Sandi Baru</span>
                </>
              )}
            </button>
          </form>
        </>
      )}

      <div className="mt-6 pt-5 border-t border-stone-100 text-center">
        <p className="text-xs text-stone-500">
          Sudah ingat kata sandi Anda?{' '}
          <Link
            href="/login"
            className="font-semibold text-[#3B665A] hover:text-[#2F5249] hover:underline"
          >
            Kembali masuk
          </Link>
        </p>
      </div>
    </div>
  );
}