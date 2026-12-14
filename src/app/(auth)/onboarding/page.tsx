'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  Home,
  UserPlus,
  Loader2,
  User,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Users,
  LogOut,
} from 'lucide-react';

const ROLE_PRESETS = ['Suami', 'Istri', 'Anak', 'Orang Tua'];

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function translateOnboardingError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Akses ditolak oleh kebijakan database. Pastikan sesi akun Anda masih aktif.';
  }
  if (lower.includes('jwt') || lower.includes('session') || lower.includes('auth')) {
    return 'Sesi masuk Anda telah berakhir. Silakan masuk ulang untuk melanjutkan.';
  }
  return message;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [memberName, setMemberName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('Suami');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const savedName = localStorage.getItem('sakeena_pending_name');
    if (savedName) {
      setMemberName(savedName);
    }

    const verifySession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          const { data: userRes } = await supabase.auth.getUser();
          if (!userRes.user) {
            setErrorMsg(
              'Sesi aktif belum ditemukan. Pastikan verifikasi email sudah selesai atau silakan masuk ulang.'
            );
          }
        }
      } catch {
        // Biarkan pengecekan penuh terjadi saat submit
      }
    };

    verifySession();
  }, []);

  const getActiveUser = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user) {
      return sessionData.session.user;
    }
    const { data: userData } = await supabase.auth.getUser();
    return userData.user ?? null;
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanFamilyName = familyName.trim();
    const cleanRole = selectedRole.trim();

    if (cleanFamilyName.length < 2) {
      setErrorMsg('Nama ruang keluarga minimal 2 karakter.');
      return;
    }

    if (!cleanRole) {
      setErrorMsg('Silakan pilih atau ketik peran Anda di keluarga.');
      return;
    }

    setLoading(true);

    try {
      const user = await getActiveUser();
      if (!user) {
        setErrorMsg(
          'Sesi login tidak ditemukan. Silakan masuk ulang melalui halaman Login.'
        );
        setLoading(false);
        return;
      }

      const code = generateInviteCode();

      const { data: newFamily, error: famError } = await supabase
        .from('families')
        .insert({
          name: cleanFamilyName,
          invite_code: code,
        })
        .select()
        .single();

      if (famError || !newFamily) {
        setErrorMsg(
          translateOnboardingError(
            famError?.message || 'Gagal membuat ruang keluarga.'
          )
        );
        setLoading(false);
        return;
      }

      const finalName =
        memberName.trim() || user.user_metadata?.full_name || 'Anggota';

      const { error: memberError } = await supabase
        .from('family_members')
        .upsert(
          {
            id: user.id,
            family_id: newFamily.id,
            full_name: finalName,
            role: cleanRole,
          },
          { onConflict: 'id' }
        );

      if (memberError) {
        setErrorMsg(translateOnboardingError(memberError.message));
        setLoading(false);
        return;
      }

      localStorage.setItem(
        'sakeena_member_profile',
        JSON.stringify({
          memberId: user.id,
          familyId: newFamily.id,
          familyName: newFamily.name,
          inviteCode: newFamily.invite_code,
          fullName: finalName,
          role: cleanRole,
        })
      );
      localStorage.removeItem('sakeena_pending_name');

      router.push('/beranda');
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Silakan coba lagi.');
      setLoading(false);
    }
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCode = inviteCode.trim().toUpperCase();
    const cleanRole = selectedRole.trim();

    if (cleanCode.length < 4) {
      setErrorMsg('Masukkan kode undangan keluarga yang valid.');
      return;
    }

    if (!cleanRole) {
      setErrorMsg('Silakan pilih atau ketik peran Anda di keluarga.');
      return;
    }

    setLoading(true);

    try {
      const user = await getActiveUser();
      if (!user) {
        setErrorMsg(
          'Sesi login tidak ditemukan. Silakan masuk ulang melalui halaman Login.'
        );
        setLoading(false);
        return;
      }

      const { data: targetFamily, error: findError } = await supabase
        .from('families')
        .select('id, name, invite_code')
        .eq('invite_code', cleanCode)
        .maybeSingle();

      if (findError || !targetFamily) {
        setErrorMsg(
          'Kode undangan tidak ditemukan. Periksa kembali huruf dan angkanya.'
        );
        setLoading(false);
        return;
      }

      const finalName =
        memberName.trim() || user.user_metadata?.full_name || 'Anggota';

      const { error: joinError } = await supabase
        .from('family_members')
        .upsert(
          {
            id: user.id,
            family_id: targetFamily.id,
            full_name: finalName,
            role: cleanRole,
          },
          { onConflict: 'id' }
        );

      if (joinError) {
        setErrorMsg(translateOnboardingError(joinError.message));
        setLoading(false);
        return;
      }

      localStorage.setItem(
        'sakeena_member_profile',
        JSON.stringify({
          memberId: user.id,
          familyId: targetFamily.id,
          familyName: targetFamily.name,
          inviteCode: targetFamily.invite_code,
          fullName: finalName,
          role: cleanRole,
        })
      );
      localStorage.removeItem('sakeena_pending_name');

      router.push('/beranda');
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Silakan coba lagi.');
      setLoading(false);
    }
  };

  const renderRoleSelector = (inputId: string) => (
    <div>
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-stone-700 mb-1.5"
      >
        Peran di Keluarga
      </label>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {ROLE_PRESETS.map((preset) => {
          const active = selectedRole.toLowerCase() === preset.toLowerCase();
          return (
            <button
              key={preset}
              type="button"
              onClick={() => setSelectedRole(preset)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-[#F3F1EC] text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
      <div className="relative">
        <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <input
          id={inputId}
          type="text"
          required
          placeholder="Atau ketik peran kustom (misal: Kakak, Adik, Nenek)"
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
        />
      </div>
    </div>
  );

  return (
    <div className="w-full antialiased">
      <div className="mb-5">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-800">
          Siapkan Ruang Keluarga
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-normal text-stone-500 leading-relaxed">
          Buat ruang baru atau gabung dengan keluarga yang sudah ada.
        </p>
      </div>

      {/* Switcher Tab */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F3F1EC] p-1.5">
        <button
          type="button"
          onClick={() => {
            setMode('create');
            setSelectedRole('Suami');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'create'
              ? 'bg-[#3B665A] text-white shadow-2xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          <span>Buat Keluarga</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('join');
            setSelectedRole('Istri');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'join'
              ? 'bg-[#3B665A] text-white shadow-2xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Gabung Keluarga</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {mode === 'create' ? (
        <form onSubmit={handleCreateFamily} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="create-member-name"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Nama Panggilan Anda
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="create-member-name"
                type="text"
                required
                placeholder="Contoh: Ayah / Bunda"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
              />
            </div>
          </div>

          {renderRoleSelector('create-role-input')}

          <div>
            <label
              htmlFor="create-family-name"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Nama Ruang Keluarga
            </label>
            <div className="relative">
              <Home className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="create-family-name"
                type="text"
                required
                placeholder="Contoh: Keluarga Sakinah"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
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
                <span>Menyiapkan Ruang...</span>
              </>
            ) : (
              <>
                <span>Buat Ruang Keluarga</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleJoinFamily} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="join-member-name"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Nama Panggilan Anda
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="join-member-name"
                type="text"
                required
                placeholder="Contoh: Bunda / Kakak"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
              />
            </div>
          </div>

          {renderRoleSelector('join-role-input')}

          <div>
            <label
              htmlFor="join-invite-code"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Kode Undangan (6 Karakter)
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="join-invite-code"
                type="text"
                required
                maxLength={8}
                placeholder="Contoh: X9K2LP"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm font-mono uppercase tracking-widest text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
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
                <span>Menghubungkan...</span>
              </>
            ) : (
              <>
                <span>Gabung Sekarang</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
        <span>Langkah terakhir sebelum masuk beranda</span>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1 font-medium text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );
}