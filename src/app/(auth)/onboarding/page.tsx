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
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setErrorMsg(
          'Sesi aktif belum ditemukan. Pastikan opsi "Confirm email" di Supabase sudah dimatikan atau silakan masuk ulang.'
        );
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
    return userData.user;
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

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
        name: familyName.trim(),
        invite_code: code,
      })
      .select()
      .single();

    if (famError || !newFamily) {
      setErrorMsg(famError?.message || 'Gagal membuat ruang keluarga.');
      setLoading(false);
      return;
    }

    const finalName =
      memberName.trim() || user.user_metadata?.full_name || 'Anggota';
    const finalRole = selectedRole.trim() || 'Anggota';

    const { error: memberError } = await supabase
      .from('family_members')
      .insert({
        id: user.id,
        family_id: newFamily.id,
        full_name: finalName,
        role: finalRole,
      });

    if (memberError) {
      setErrorMsg(memberError.message);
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
        role: finalRole,
      })
    );
    localStorage.removeItem('sakeena_pending_name');

    router.push('/beranda');
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const user = await getActiveUser();
    if (!user) {
      setErrorMsg(
        'Sesi login tidak ditemukan. Silakan masuk ulang melalui halaman Login.'
      );
      setLoading(false);
      return;
    }

    const cleanCode = inviteCode.trim().toUpperCase();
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
    const finalRole = selectedRole.trim() || 'Anggota';

    const { error: joinError } = await supabase
      .from('family_members')
      .insert({
        id: user.id,
        family_id: targetFamily.id,
        full_name: finalName,
        role: finalRole,
      });

    if (joinError) {
      setErrorMsg(joinError.message);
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
        role: finalRole,
      })
    );
    localStorage.removeItem('sakeena_pending_name');

    router.push('/beranda');
  };

  const renderRoleSelector = () => (
    <div>
      <label className="block text-xs font-semibold text-stone-700 mb-1.5">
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
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 leading-relaxed">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {mode === 'create' ? (
        <form onSubmit={handleCreateFamily} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Nama Panggilan Anda
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                placeholder="Contoh: Fulan / Fulanah"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
              />
            </div>
          </div>

          {renderRoleSelector()}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Nama Ruang Keluarga
            </label>
            <div className="relative">
              <Home className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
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
        <form onSubmit={handleJoinFamily} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Nama Panggilan Anda
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                placeholder="Contoh: Bunda Alifa / Kakak"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-2xl border border-stone-200/85 bg-[#F8F7F4] pl-10 pr-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#3B665A] focus:outline-none focus:ring-4 focus:ring-[#3B665A]/12 transition-all"
              />
            </div>
          </div>

          {renderRoleSelector()}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Kode Undangan (6 Karakter)
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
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
    </div>
  );
}