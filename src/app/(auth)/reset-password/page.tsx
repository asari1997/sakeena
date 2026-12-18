'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  CircleNotch,
  Lock,
  Eye,
  EyeSlash,
  WarningCircle,
  CheckCircle,
} from '@phosphor-icons/react';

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
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          const code = url.searchParams.get('code');
          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error && isMounted) {
              setHasValidRecoverySession(true);
              setCheckingSession(false);
              url.searchParams.delete('code');
              window.history.replaceState({}, '', url.toString());
              return;
            }
          }
        }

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
      setErrorMsg('Minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi sandi tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setErrorMsg(error.message || 'Gagal memperbarui sandi.');
        setLoading(false);
        return;
      }

      setSuccessMsg('Sandi diperbarui. Mengarahkan ke Masuk...');
      await supabase.auth.signOut();

      setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch {
      setErrorMsg('Gangguan jaringan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm mx-auto antialiased">
      <div className="mb-7 text-center sm:text-left">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Sandi Baru
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Buat kata sandi baru untuk akun Anda
        </p>
      </div>

      {checkingSession ? (
        <div className="flex flex-col items-center justify-center py-10 space-y-2.5">
          <CircleNotch size={24} weight="bold" className="animate-spin text-[#3B665A]" />
          <p className="text-xs text-stone-500">Memverifikasi tautan...</p>
        </div>
      ) : !hasValidRecoverySession && !successMsg ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 px-3.5 py-3 text-xs font-medium text-rose-700"
          >
            <WarningCircle size={18} weight="fill" className="shrink-0" />
            <span>Tautan tidak valid atau kadaluarsa.</span>
          </div>

          <Link
            href="/login"
            className="w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] transition-all"
          >
            Kembali ke Masuk
          </Link>
        </div>
      ) : (
        <>
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 px-3.5 py-3 text-xs font-medium text-rose-700"
            >
              <WarningCircle size={18} weight="fill" className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/20 px-3.5 py-3 text-xs font-medium text-[#2F5249]"
            >
              <CheckCircle size={18} weight="fill" className="shrink-0 text-[#3B665A]" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleResetPassword} noValidate className="space-y-3.5">
            <div className="relative">
              <Lock
                size={18}
                weight="regular"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Sandi baru (min. 6 karakter)"
                aria-label="Kata Sandi Baru"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading || Boolean(successMsg)}
                className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-12 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 disabled:opacity-60 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 rounded-xl cursor-pointer"
                aria-label="Tampilkan sandi baru"
              >
                {showNewPassword ? (
                  <EyeSlash size={18} weight="regular" />
                ) : (
                  <Eye size={18} weight="regular" />
                )}
              </button>
            </div>

            <div className="relative">
              <Lock
                size={18}
                weight="regular"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Ulangi sandi baru"
                aria-label="Konfirmasi Kata Sandi"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading || Boolean(successMsg)}
                className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-12 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 disabled:opacity-60 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 rounded-xl cursor-pointer"
                aria-label="Tampilkan konfirmasi sandi"
              >
                {showConfirmPassword ? (
                  <EyeSlash size={18} weight="regular" />
                ) : (
                  <Eye size={18} weight="regular" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(successMsg)}
              className="mt-2 w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
            >
              {loading ? (
                <CircleNotch size={18} weight="bold" className="animate-spin" />
              ) : (
                <span>Simpan Sandi</span>
              )}
            </button>
          </form>
        </>
      )}

      <p className="mt-7 text-center text-xs text-stone-500">
        Sudah ingat sandi?{' '}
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