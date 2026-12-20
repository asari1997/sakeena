'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
  House,
  UserPlus,
  CircleNotch,
  User,
  Key,
  WarningCircle,
  UsersThree,
  SignOut,
} from '@phosphor-icons/react';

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
    return 'Akses ditolak. Pastikan sesi akun masih aktif.';
  }
  if (lower.includes('jwt') || lower.includes('session') || lower.includes('auth')) {
    return 'Sesi berakhir. Silakan masuk ulang.';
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
    if (savedName) setMemberName(savedName);

    const verifySession = async () => {
      try {
        // 1. Cek cepat dari localStorage dulu (instan tanpa nunggu network)
        const cachedRaw = localStorage.getItem('sakeena_member_profile');
        if (cachedRaw) {
          try {
            const cached = JSON.parse(cachedRaw);
            if (cached?.familyId) {
              router.replace('/beranda');
              return;
            }
          } catch {
            localStorage.removeItem('sakeena_member_profile');
          }
        }

        // 2. Pastikan sesi Supabase Auth aktif
        const { data: sessionData } = await supabase.auth.getSession();
        const user =
          sessionData.session?.user ?? (await supabase.auth.getUser()).data.user;

        if (!user) {
          setErrorMsg('Sesi belum ditemukan. Silakan masuk ulang.');
          return;
        }

        // 3. Cek ke database (tanpa join families dulu agar tidak terganjal RLS tabel families)
        const { data: existingMember, error: memberErr } = await supabase
          .from('family_members')
          .select('id, family_id, full_name, role')
          .eq('id', user.id)
          .maybeSingle();

        if (memberErr) {
          console.error('[Onboarding] Gagal cek family_members:', memberErr);
          return;
        }

        if (existingMember?.family_id) {
          // Ambil info keluarga secara terpisah (opsional)
          const { data: fam } = await supabase
            .from('families')
            .select('name, invite_code')
            .eq('id', existingMember.family_id)
            .maybeSingle();

          localStorage.setItem(
            'sakeena_member_profile',
            JSON.stringify({
              memberId: existingMember.id,
              familyId: existingMember.family_id,
              familyName: fam?.name || 'Ruang Keluarga',
              inviteCode: fam?.invite_code || '',
              fullName: existingMember.full_name,
              role: existingMember.role,
            })
          );
          localStorage.removeItem('sakeena_pending_name');
          router.replace('/beranda');
        }
      } catch (err) {
        console.error('[Onboarding] verifySession error:', err);
      }
    };

    verifySession();
  }, [router]);

  const getActiveUser = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user) return sessionData.session.user;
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
      setErrorMsg('Nama keluarga minimal 2 karakter.');
      return;
    }

    if (!cleanRole) {
      setErrorMsg('Pilih atau ketik peran Anda.');
      return;
    }

    setLoading(true);
    try {
      const user = await getActiveUser();
      if (!user) {
        setErrorMsg('Sesi tidak ditemukan. Silakan masuk ulang.');
        setLoading(false);
        return;
      }

      const code = generateInviteCode();

      const { data: newFamily, error: famError } = await supabase
        .from('families')
        .insert({ name: cleanFamilyName, invite_code: code })
        .select()
        .single();

      if (famError || !newFamily) {
        setErrorMsg(
          translateOnboardingError(famError?.message || 'Gagal membuat keluarga.')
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
      setErrorMsg('Gangguan jaringan. Coba lagi.');
      setLoading(false);
    }
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCode = inviteCode.trim().toUpperCase();
    const cleanRole = selectedRole.trim();

    if (cleanCode.length < 4) {
      setErrorMsg('Kode undangan tidak valid.');
      return;
    }

    if (!cleanRole) {
      setErrorMsg('Pilih atau ketik peran Anda.');
      return;
    }

    setLoading(true);
    try {
      const user = await getActiveUser();
      if (!user) {
        setErrorMsg('Sesi tidak ditemukan. Silakan masuk ulang.');
        setLoading(false);
        return;
      }

      const { data: targetFamily, error: findError } = await supabase
        .from('families')
        .select('id, name, invite_code')
        .eq('invite_code', cleanCode)
        .maybeSingle();

      if (findError || !targetFamily) {
        setErrorMsg('Kode undangan tidak ditemukan.');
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
      setErrorMsg('Gangguan jaringan. Coba lagi.');
      setLoading(false);
    }
  };

  const renderRoleSelector = (inputId: string) => (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {ROLE_PRESETS.map((preset) => {
          const active = selectedRole.toLowerCase() === preset.toLowerCase();
          return (
            <button
              key={preset}
              type="button"
              onClick={() => setSelectedRole(preset)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
      <div className="relative">
        <UsersThree
          size={18}
          weight="regular"
          className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
        />
        <input
          id={inputId}
          type="text"
          required
          placeholder="Peran kustom (mis. Kakak)"
          aria-label="Peran di Keluarga"
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
        />
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-sm mx-auto antialiased">
      <div className="mb-6 text-center sm:text-left">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Ruang Keluarga
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Buat baru atau gabung dengan kode
        </p>
      </div>

      {/* Switcher Tab */}
      <div className="grid grid-cols-2 gap-1.5 rounded-full bg-stone-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('create');
            setSelectedRole('Suami');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold transition-all cursor-pointer ${
            mode === 'create'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <House size={15} weight={mode === 'create' ? 'fill' : 'regular'} />
          <span>Buat Baru</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('join');
            setSelectedRole('Istri');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold transition-all cursor-pointer ${
            mode === 'join'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <UserPlus size={15} weight={mode === 'join' ? 'fill' : 'regular'} />
          <span>Gabung</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 px-3.5 py-3 text-xs font-medium text-rose-700"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {mode === 'create' ? (
        <form onSubmit={handleCreateFamily} noValidate className="mt-5 space-y-3.5">
          <div className="relative">
            <User
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="create-member-name"
              type="text"
              required
              placeholder="Nama Panggilan"
              aria-label="Nama Panggilan"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
            />
          </div>

          {renderRoleSelector('create-role-input')}

          <div className="relative">
            <House
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="create-family-name"
              type="text"
              required
              placeholder="Nama Keluarga (mis. Kel. Ahmad)"
              aria-label="Nama Ruang Keluarga"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
          >
            {loading ? (
              <CircleNotch size={18} weight="bold" className="animate-spin" />
            ) : (
              <span>Buat Ruang</span>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleJoinFamily} noValidate className="mt-5 space-y-3.5">
          <div className="relative">
            <User
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="join-member-name"
              type="text"
              required
              placeholder="Nama Panggilan"
              aria-label="Nama Panggilan"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
            />
          </div>

          {renderRoleSelector('join-role-input')}

          <div className="relative">
            <Key
              size={18}
              weight="regular"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="join-invite-code"
              type="text"
              required
              maxLength={8}
              placeholder="Kode Undangan (mis. X9K2LP)"
              aria-label="Kode Undangan"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-white pl-11 pr-4 text-sm font-mono uppercase tracking-widest text-stone-800 placeholder:text-stone-400 placeholder:font-sans placeholder:tracking-normal focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/10 transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full min-h-[50px] flex items-center justify-center rounded-full bg-[#3B665A] text-sm font-bold text-white shadow-sm hover:bg-[#31554B] disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
          >
            {loading ? (
              <CircleNotch size={18} weight="bold" className="animate-spin" />
            ) : (
              <span>Gabung Sekarang</span>
            )}
          </button>
        </form>
      )}

      <div className="mt-7 flex justify-center">
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
        >
          <SignOut size={14} weight="regular" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );
}