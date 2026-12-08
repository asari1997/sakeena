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
} from 'lucide-react';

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
  const [joinRole, setJoinRole] = useState<'admin' | 'kid'>('admin');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const savedName = localStorage.getItem('sakeena_pending_name');
    if (savedName) setMemberName(savedName);

    // Cek sesi saat halaman dimuat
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

    // 1. Buat workspace keluarga baru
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

    // 2. Daftarkan pembuat sebagai Admin keluarga
    const finalName =
      memberName.trim() || user.user_metadata?.full_name || 'Orang Tua';
    const { error: memberError } = await supabase
      .from('family_members')
      .insert({
        id: user.id,
        family_id: newFamily.id,
        full_name: finalName,
        role: 'admin',
      });

    if (memberError) {
      setErrorMsg(memberError.message);
      setLoading(false);
      return;
    }

    // 3. Simpan profil aktif ke penyimpanan lokal agar siap offline
    localStorage.setItem(
      'sakeena_member_profile',
      JSON.stringify({
        memberId: user.id,
        familyId: newFamily.id,
        familyName: newFamily.name,
        inviteCode: newFamily.invite_code,
        fullName: finalName,
        role: 'admin',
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

    // 1. Cari keluarga berdasarkan kode undangan
    const cleanCode = inviteCode.trim().toUpperCase();
    const { data: targetFamily, error: findError } = await supabase
      .from('families')
      .select('id, name, invite_code')
      .eq('invite_code', cleanCode)
      .single();

    if (findError || !targetFamily) {
      setErrorMsg(
        'Kode undangan tidak ditemukan. Periksa kembali huruf dan angkanya.'
      );
      setLoading(false);
      return;
    }

    // 2. Tambahkan user ke keluarga tersebut
    const finalName =
      memberName.trim() || user.user_metadata?.full_name || 'Anggota';
    const { error: joinError } = await supabase
      .from('family_members')
      .insert({
        id: user.id,
        family_id: targetFamily.id,
        full_name: finalName,
        role: joinRole,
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
        role: joinRole,
      })
    );
    localStorage.removeItem('sakeena_pending_name');

    router.push('/beranda');
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Siapkan Ruang Keluarga
        </h1>
        <p className="mt-1.5 text-sm text-stone-500">
          Buat ruang baru atau gabung dengan keluarga yang sudah ada.
        </p>
      </div>

      {/* Switcher Tab */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('create');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'create'
              ? 'bg-white text-teal-800 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          <span>Buat Keluarga Baru</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('join');
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'join'
              ? 'bg-white text-teal-800 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Gabung Keluarga</span>
        </button>
      </div>

      {errorMsg && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {mode === 'create' ? (
        <form onSubmit={handleCreateFamily} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Nama Anda di Keluarga
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                placeholder="Contoh: Ayah / Ibu"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Nama Ruang Keluarga
            </label>
            <div className="relative">
              <Home className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                placeholder="Contoh: Keluarga Cemara"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
              />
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
              Nama Anda di Keluarga
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                placeholder="Contoh: Ibu / Kakak / Adik"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
              />
            </div>
          </div>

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
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 pl-10 pr-4 py-2.5 text-sm font-mono uppercase tracking-widest text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Peran di Rumah
            </label>
            <select
              value={joinRole}
              onChange={(e) => setJoinRole(e.target.value as 'admin' | 'kid')}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
            >
              <option value="admin">Pasangan / Orang Tua (Akses Penuh)</option>
              <option value="kid">Anak (Jadwal, Tugas & Titip Belanja)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-900/10 hover:bg-teal-800 disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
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