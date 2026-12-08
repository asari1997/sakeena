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
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setErrorMsg('Email atau kata sandi tidak sesuai. Silakan periksa kembali.');
      setLoading(false);
      return;
    }

    if (data.user) {
      const { data: memberData } = await supabase
        .from('family_members')
        .select('id, family_id, full_name, role, families(name, invite_code)')
        .eq('id', data.user.id)
        .single();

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
        router.push('/beranda');
      } else {
        router.push('/onboarding');
      }
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Selamat Datang Kembali
        </h1>
        <p className="mt-1.5 text-sm text-stone-500">
          Masuk untuk mengakses dashboard dan catatan keluarga Anda.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              type="email"
              required
              placeholder="nama@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-11 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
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
          className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-900/10 hover:bg-teal-800 disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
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
      </form>

      <div className="mt-6 pt-5 border-t border-stone-100 text-center">
        <p className="text-xs text-stone-500">
          Belum punya akun?{' '}
          <Link
            href="/register"
            className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
          >
            Daftar gratis sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}