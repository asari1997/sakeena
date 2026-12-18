'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
import { getLocalDateString } from '@/lib/utils/localDate';
import {
  HOBBY_CATEGORIES,
  HOBBY_CATEGORY_LIST,
  HobbyCategoryKey,
} from '@/config/hobbyModules';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Egg,
  Footprints,
  Lock,
  Plus,
  SlidersHorizontal,
  Sparkle,
  Plant,
  Trash,
  Users,
  X,
} from '@phosphor-icons/react';

interface HobbyProject {
  id: string;
  family_id: string;
  owner_id: string;
  category: HobbyCategoryKey;
  title: string;
  subtitle: string;
  is_shared: boolean;
  status: 'aktif' | 'jeda' | 'selesai';
  start_date: string;
  target_value: number;
  target_unit: string;
  routine_label: string;
  last_care_date?: string | null;
  created_at: string;
}

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

const CACHE_PROJECTS_KEY = 'sakeena_hobby_projects_v1';

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function getInterestStorageKey(memberId: string) {
  return `sakeena_hobby_interests_${memberId}`;
}

function renderCategoryIcon(
  cat: HobbyCategoryKey,
  size = 16,
  weight: 'regular' | 'bold' | 'duotone' = 'duotone'
) {
  switch (cat) {
    case 'berkebun':
      return <Plant size={size} weight={weight} />;
    case 'beternak':
      return <Egg size={size} weight={weight} />;
    case 'olahraga':
      return <Footprints size={size} weight={weight} />;
    default:
      return <BookOpen size={size} weight={weight} />;
  }
}

function SwipeableSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) setDragY(0);
  }, [open]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const diff = e.touches[0].clientY - startYRef.current;
    if (diff > 0) setDragY(diff);
  };

  const handleTouchEnd = () => {
    if (dragY > 95) {
      triggerHaptic(10);
      onClose();
    }
    setDragY(0);
    startYRef.current = null;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition:
            dragY > 0
              ? 'none'
              : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className="w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[88dvh] overflow-y-auto"
      >
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex justify-center py-2 -mt-1 mb-2 touch-none cursor-grab active:cursor-grabbing"
        >
          <div className="h-1.5 w-11 rounded-full bg-stone-300" />
        </div>
        {children}
      </div>
    </div>
  );
}

export default function HobiHubPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<HobbyCategoryKey[]>([]);
  const [isEditingInterests, setIsEditingInterests] = useState<boolean>(false);
  const [projects, setProjects] = useState<HobbyProject[]>([]);
  const [activeFilter, setActiveFilter] = useState<'all' | HobbyCategoryKey>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal Buat Wadah Proyek Baru
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [newCategory, setNewCategory] = useState<HobbyCategoryKey>('berkebun');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSubtitle, setNewSubtitle] = useState<string>('');
  const [newTargetValue, setNewTargetValue] = useState<string>('10');
  const [newTargetUnit, setNewTargetUnit] = useState<string>('kg');
  const [newRoutine, setNewRoutine] = useState<string>('');
  const [newShared, setNewShared] = useState<boolean>(true);

  const todayStr = useMemo(() => getLocalDateString(), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const fetchProjects = useCallback(async (familyId: string) => {
    if (!familyId || familyId === 'local-family') return;
    const { data, error } = await supabase
      .from('hobby_projects')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setProjects(data as HobbyProject[]);
      localStorage.setItem(CACHE_PROJECTS_KEY, JSON.stringify(data));
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const rawProfile = localStorage.getItem('sakeena_member_profile');
    if (!rawProfile) return;

    let parsed: MemberProfile;
    try {
      parsed = JSON.parse(rawProfile);
      setProfile(parsed);
    } catch {
      return;
    }

    const savedInterests = localStorage.getItem(
      getInterestStorageKey(parsed.memberId)
    );
    if (savedInterests) {
      try {
        const list = JSON.parse(savedInterests) as HobbyCategoryKey[];
        if (Array.isArray(list) && list.length > 0) {
          setSelectedInterests(list);
          setNewCategory(list[0]);
          setNewTargetUnit(HOBBY_CATEGORIES[list[0]].defaultUnit);
          setNewRoutine(HOBBY_CATEGORIES[list[0]].defaultRoutine);
        } else {
          setIsEditingInterests(true);
        }
      } catch {
        setIsEditingInterests(true);
      }
    } else {
      setIsEditingInterests(true);
    }

    const cachedProjects = localStorage.getItem(CACHE_PROJECTS_KEY);
    if (cachedProjects) {
      try {
        setProjects(JSON.parse(cachedProjects));
      } catch {}
    }

    fetchProjects(parsed.familyId);
  }, [fetchProjects]);

  const toggleInterestChoice = (key: HobbyCategoryKey) => {
    triggerHaptic(6);
    setSelectedInterests((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleSaveInterests = () => {
    if (!profile) return;
    if (selectedInterests.length === 0) {
      showToast('Pilih minimal 1 minat hobi terlebih dahulu');
      return;
    }
    triggerHaptic(12);
    localStorage.setItem(
      getInterestStorageKey(profile.memberId),
      JSON.stringify(selectedInterests)
    );
    const firstCat = selectedInterests[0];
    setNewCategory(firstCat);
    setNewTargetUnit(HOBBY_CATEGORIES[firstCat].defaultUnit);
    setNewRoutine(HOBBY_CATEGORIES[firstCat].defaultRoutine);
    setIsEditingInterests(false);
    showToast('Preferensi minat disimpan');
  };

  const openCreateModalWithCategory = (cat: HobbyCategoryKey) => {
    triggerHaptic(8);
    const def = HOBBY_CATEGORIES[cat];
    setNewCategory(cat);
    setNewTitle('');
    setNewSubtitle('');
    setNewTargetValue('10');
    setNewTargetUnit(def.defaultUnit);
    setNewRoutine(def.defaultRoutine);
    setNewShared(cat === 'berkebun' || cat === 'beternak');
    setShowCreateModal(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newTitle.trim()) return;

    triggerHaptic(12);
    const projectId = uuidv4();
    const created: HobbyProject = {
      id: projectId,
      family_id: profile.familyId,
      owner_id: profile.memberId,
      category: newCategory,
      title: newTitle.trim(),
      subtitle: newSubtitle.trim(),
      is_shared: newShared,
      status: 'aktif',
      start_date: todayStr,
      target_value: Math.max(0, Number(newTargetValue) || 0),
      target_unit: newTargetUnit.trim(),
      routine_label: newRoutine.trim(),
      last_care_date: null,
      created_at: new Date().toISOString(),
    };

    const nextProjects = [created, ...projects];
    setProjects(nextProjects);
    localStorage.setItem(CACHE_PROJECTS_KEY, JSON.stringify(nextProjects));
    setShowCreateModal(false);

    await supabase.from('hobby_projects').insert(created);
    router.push(`/hobi/${projectId}`);
  };

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.preventDefault();
    e.stopPropagation();
    triggerHaptic(10);
    const next = projects.filter((p) => p.id !== projectId);
    setProjects(next);
    localStorage.setItem(CACHE_PROJECTS_KEY, JSON.stringify(next));
    showToast('Wadah proyek dihapus');
    await supabase.from('hobby_projects').delete().eq('id', projectId);
  };

  const filteredProjects = useMemo(() => {
    if (!profile) return [];
    return projects.filter((p) => {
      if (!p.is_shared && p.owner_id !== profile.memberId) return false;
      const matchesInterest =
        selectedInterests.length === 0 ||
        selectedInterests.includes(p.category) ||
        p.owner_id === profile.memberId;
      if (!matchesInterest) return false;
      if (activeFilter !== 'all' && p.category !== activeFilter) return false;
      return true;
    });
  }, [projects, profile, selectedInterests, activeFilter]);

  if (!profile) return null;

  // TAMPILAN 1: ONBOARDING / ATUR MINAT HOBI USER
  if (isEditingInterests) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
        {toastMsg && (
          <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-full bg-stone-900/90 text-white px-4 py-2 text-xs font-semibold shadow-lg">
            {toastMsg}
          </div>
        )}

        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200/80"
          >
            <ArrowLeft size={16} weight="bold" />
          </Link>
          <div>
            <p className="text-xs text-stone-400">Halo, {profile.fullName}</p>
            <h1 className="text-lg sm:text-xl font-bold text-stone-900">
              Pilih Minat & Hobi Anda
            </h1>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-stone-500">
          Pilih satu atau beberapa bidang yang sedang Anda tekuni. Setiap proyek
          hobi akan memiliki ruang kerja khusus beserta daftar keperluannya.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {HOBBY_CATEGORY_LIST.map((cat) => {
            const selected = selectedInterests.includes(cat.key);
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => toggleInterestChoice(cat.key)}
                className={`rounded-3xl p-5 text-left transition-all cursor-pointer border-2 active:scale-[0.98] ${
                  selected
                    ? 'bg-[#F3F8F5] border-[#3B665A] shadow-2xs'
                    : 'bg-white border-stone-200/80 hover:border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${cat.badgeBg} ${cat.badgeText}`}
                  >
                    {renderCategoryIcon(cat.key, 22, 'duotone')}
                  </div>
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${
                      selected
                        ? 'bg-[#3B665A] text-white'
                        : 'ring-1 ring-stone-300 bg-white'
                    }`}
                  >
                    {selected && <Check size={14} weight="bold" />}
                  </div>
                </div>

                <h2 className="text-base font-bold text-stone-800 mt-3.5">
                  {cat.label}
                </h2>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  {cat.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleSaveInterests}
            className="inline-flex items-center gap-2 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-6 py-3 text-sm font-bold text-white transition-all cursor-pointer active:scale-95"
          >
            <span>Lanjut ke Ruang Hobi</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </div>
      </div>
    );
  }

  // TAMPILAN 2: DASHBOARD WADAH PROYEK HOBI
  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-full bg-stone-900/90 text-white px-4 py-2 text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Hero Banner */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Link
                href="/beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors md:hidden"
              >
                <ArrowLeft size={16} weight="bold" />
              </Link>
              <p className="text-xs font-medium text-emerald-100/90">
                Ruang Minat {profile.fullName}
              </p>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Wadah Proyek & Aktivitas Hobi
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85">
              Buka masing-masing wadah proyek untuk mencatat progres, perawatan,
              dan daftar keperluan belanja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setIsEditingInterests(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 border border-white/15 px-4 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer active:scale-95"
            >
              <SlidersHorizontal size={14} weight="bold" />
              <span>Atur Minat ({selectedInterests.length})</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openCreateModalWithCategory(selectedInterests[0] || 'berkebun')
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#2F5249] shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <Plus size={14} weight="bold" />
              <span>Buat Proyek</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter Kategori Minat */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setActiveFilter('all');
          }}
          className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
            activeFilter === 'all'
              ? 'bg-[#3B665A] text-white'
              : 'bg-white text-stone-600 ring-1 ring-stone-200/80 hover:bg-stone-50'
          }`}
        >
          Semua Minat
        </button>

        {selectedInterests.map((catKey) => {
          const def = HOBBY_CATEGORIES[catKey];
          const active = activeFilter === catKey;
          return (
            <button
              key={catKey}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setActiveFilter(catKey);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-white text-stone-600 ring-1 ring-stone-200/80 hover:bg-stone-50'
              }`}
            >
              {renderCategoryIcon(catKey, 14, 'bold')}
              <span>{def.label}</span>
            </button>
          );
        })}
      </div>

      {/* Daftar Wadah Proyek */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-stone-200 p-8 sm:p-12 text-center space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] mx-auto">
            <Sparkle size={24} weight="duotone" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <p className="text-base font-bold text-stone-800">
              Belum ada wadah proyek di minat ini
            </p>
            <p className="text-xs text-stone-500">
              Buat wadah proyek khusus (misalnya &ldquo;Bedengan Cabai&rdquo;,
              &ldquo;Ayam Petelur&rdquo;, atau &ldquo;Target Lari 15K&rdquo;)
              untuk mulai mencatat progres & perlengkapannya.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {selectedInterests.map((catKey) => (
              <button
                key={catKey}
                type="button"
                onClick={() => openCreateModalWithCategory(catKey)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 py-2 text-xs font-bold text-white cursor-pointer active:scale-95"
              >
                <Plus size={14} weight="bold" />
                <span>Buat Proyek {HOBBY_CATEGORIES[catKey].label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((proj) => {
            const def = HOBBY_CATEGORIES[proj.category];
            return (
              <Link
                key={proj.id}
                href={`/hobi/${proj.id}`}
                className="group rounded-3xl bg-white p-5 ring-1 ring-stone-200/80 hover:ring-[#3B665A] hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${def.badgeBg} ${def.badgeText}`}
                    >
                      {renderCategoryIcon(proj.category, 14, 'duotone')}
                      <span>{def.label}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      {proj.is_shared ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                          <Users size={11} weight="bold" />
                          <span>Keluarga</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
                          <Lock size={11} weight="bold" />
                          <span>Pribadi</span>
                        </span>
                      )}

                      {proj.owner_id === profile.memberId && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteProject(e, proj.id)}
                          title="Hapus proyek"
                          className="p-1.5 rounded-full text-stone-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900 group-hover:text-[#2F5249] transition-colors">
                      {proj.title}
                    </h2>
                    {proj.subtitle && (
                      <p className="text-xs text-stone-500 mt-0.5">
                        {proj.subtitle}
                      </p>
                    )}
                  </div>

                  {proj.routine_label && (
                    <p className="text-[11px] text-stone-500 bg-[#F6F5F1] rounded-xl px-3 py-2">
                      Rutinitas: {proj.routine_label}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs font-bold text-[#3B665A]">
                  <span>Buka Ruang Kerja & Keperluan</span>
                  <ArrowRight
                    size={15}
                    weight="bold"
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Swipeable Bottom Sheet: Buat Wadah Proyek */}
      <SwipeableSheet
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <h3 className="text-base font-bold text-stone-900">
              Buat Wadah Proyek Hobi
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
            >
              <X size={18} weight="bold" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {selectedInterests.map((catKey) => {
              const def = HOBBY_CATEGORIES[catKey];
              const active = newCategory === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setNewCategory(catKey);
                    setNewTargetUnit(def.defaultUnit);
                    setNewRoutine(def.defaultRoutine);
                  }}
                  className={`flex items-center gap-2 rounded-full py-2 px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#3B665A] text-white'
                      : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {renderCategoryIcon(catKey, 15, active ? 'bold' : 'duotone')}
                  <span className="truncate">{def.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nama Proyek
            </label>
            <input
              type="text"
              required
              placeholder="Bedengan Cabai / Ayam Elba / Lari Pagi"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Catatan Lokasi / Fokus (Opsional)
            </label>
            <input
              type="text"
              placeholder="Halaman samping / Rute desa 5 km"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {HOBBY_CATEGORIES[newCategory].metricLabel}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={newTargetValue}
                onChange={(e) => setNewTargetValue(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Satuan
              </label>
              <input
                type="text"
                value={newTargetUnit}
                onChange={(e) => setNewTargetUnit(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={newShared}
              onChange={(e) => setNewShared(e.target.checked)}
              className="rounded border-stone-300 accent-[#3B665A]"
            />
            <span>Bagikan wadah proyek ini dengan pasangan/keluarga</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
          >
            Buat & Masuk Ruang Kerja
          </button>
        </form>
      </SwipeableSheet>
    </div>
  );
}