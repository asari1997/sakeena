'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  STORY_CATEGORY_LABELS,
  StoryCategory,
} from '@/components/buku/storybookData';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Image as ImageIcon,
  CircleNotch,
  Plus,
  FloppyDisk,
  Trash,
  UploadSimple,
  SpeakerHigh,
} from '@phosphor-icons/react';

interface StorybookRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  cover_image_url: string | null;
  moral_message: string | null;
  age_range: string;
  audio_full_url: string | null;
  is_published: boolean;
  created_at: string;
}

interface PageDraft {
  localId: string;
  page_number: number;
  narration_text: string;
  interactive_prompt: string;
  pause_seconds: number;
  image_url: string;
  audio_url: string;
  imageFile: File | null;
  audioFile: File | null;
}

const CATEGORY_OPTIONS: { key: StoryCategory; label: string }[] = (
  Object.keys(STORY_CATEGORY_LABELS) as (StoryCategory | 'all')[]
)
  .filter((key): key is StoryCategory => key !== 'all')
  .map((key) => ({
    key,
    label: STORY_CATEGORY_LABELS[key].label,
  }));

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function createEmptyPage(pageNumber: number): PageDraft {
  return {
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    page_number: pageNumber,
    narration_text: '',
    interactive_prompt: '',
    pause_seconds: 0,
    image_url: '',
    audio_url: '',
    imageFile: null,
    audioFile: null,
  };
}

export default function BukuAdminPage() {
  const [books, setBooks] = useState<StorybookRow[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Metadata Buku
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [subtitle, setSubtitle] = useState('');
  const defaultCategory = CATEGORY_OPTIONS[0]?.key || 'adab';
  const [category, setCategory] = useState<string>(defaultCategory);
  const [ageRange, setAgeRange] = useState('2-6 tahun');
  const [moralMessage, setMoralMessage] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [fullAudioFile, setFullAudioFile] = useState<File | null>(null);

  // Form Halaman Cerita
  const [pages, setPages] = useState<PageDraft[]>([createEmptyPage(1)]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const fetchBooks = async () => {
    setLoadingBooks(true);
    const { data, error } = await supabase
      .from('storybooks')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setBooks(data as StorybookRow[]);
    }
    setLoadingBooks(false);
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
  };

  const uploadToStorage = async (
    file: File,
    folder: string
  ): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const path = `${folder}/${fileName}`;

    const { error } = await supabase.storage
      .from('storybook-assets')
      .upload(path, file, { upsert: true });

    if (error) {
      throw new Error(`Gagal upload ${file.name}: ${error.message}`);
    }

    const { data } = supabase.storage
      .from('storybook-assets')
      .getPublicUrl(path);

    return data.publicUrl;
  };

  const handleAddPage = () => {
    triggerHaptic(8);
    setPages((prev) => [...prev, createEmptyPage(prev.length + 1)]);
  };

  const handleRemovePage = (localId: string) => {
    triggerHaptic(8);
    setPages((prev) => {
      if (prev.length === 1) return prev;
      return prev
        .filter((p) => p.localId !== localId)
        .map((p, idx) => ({ ...p, page_number: idx + 1 }));
    });
  };

  const updatePage = (localId: string, patch: Partial<PageDraft>) => {
    setPages((prev) =>
      prev.map((p) => (p.localId === localId ? { ...p, ...patch } : p))
    );
  };

  const resetForm = () => {
    setTitle('');
    setSlug('');
    setSlugEdited(false);
    setSubtitle('');
    setCategory(defaultCategory);
    setAgeRange('2-6 tahun');
    setMoralMessage('');
    setIsPublished(true);
    setCoverFile(null);
    setFullAudioFile(null);
    setPages([createEmptyPage(1)]);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim() || !slug.trim()) {
      setErrorMsg('Judul dan slug cerita wajib diisi.');
      return;
    }

    const validPages = pages.filter((p) => p.narration_text.trim().length > 0);
    if (validPages.length === 0) {
      setErrorMsg('Isi teks narasi minimal untuk 1 halaman.');
      return;
    }

    triggerHaptic(12);
    setSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        throw new Error(
          'Sesi login Supabase belum aktif. Silakan login ulang.'
        );
      }

      const bookFolder = slugify(slug);

      // 1. Upload cover & audio utuh jika dipilih
      const coverUrl = coverFile
        ? await uploadToStorage(coverFile, `${bookFolder}/cover`)
        : null;

      const audioFullUrl = fullAudioFile
        ? await uploadToStorage(fullAudioFile, `${bookFolder}/audio`)
        : null;

      // 2. Simpan metadata buku ke tabel storybooks
      const { data: insertedBook, error: bookError } = await supabase
        .from('storybooks')
        .insert({
          slug: bookFolder,
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          category,
          cover_image_url: coverUrl,
          moral_message: moralMessage.trim() || null,
          age_range: ageRange.trim() || '2-6 tahun',
          audio_full_url: audioFullUrl,
          is_published: isPublished,
          created_by: session.user.id,
        })
        .select()
        .single();

      if (bookError || !insertedBook) {
        throw new Error(bookError?.message || 'Gagal menyimpan data buku.');
      }

      // 3. Upload aset tiap halaman & simpan ke tabel storybook_pages
      const pageRows = [];
      for (const p of validPages) {
        const pageImageUrl = p.imageFile
          ? await uploadToStorage(p.imageFile, `${bookFolder}/pages`)
          : p.image_url.trim() || null;

        const pageAudioUrl = p.audioFile
          ? await uploadToStorage(p.audioFile, `${bookFolder}/audio`)
          : p.audio_url.trim() || null;

        pageRows.push({
          storybook_id: insertedBook.id,
          page_number: p.page_number,
          narration_text: p.narration_text.trim(),
          interactive_prompt: p.interactive_prompt.trim() || null,
          pause_seconds: Number(p.pause_seconds) || 0,
          image_url: pageImageUrl,
          audio_url: pageAudioUrl,
        });
      }

      const { error: pagesError } = await supabase
        .from('storybook_pages')
        .insert(pageRows);

      if (pagesError) {
        throw new Error(
          `Buku tersimpan, tetapi halaman gagal: ${pagesError.message}`
        );
      }

      showToast(
        `Cerita "${title.trim()}" tersimpan (${pageRows.length} halaman)`
      );
      resetForm();
      await fetchBooks();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menyimpan.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (book: StorybookRow) => {
    triggerHaptic(8);
    const nextVal = !book.is_published;
    const { error } = await supabase
      .from('storybooks')
      .update({ is_published: nextVal, updated_at: new Date().toISOString() })
      .eq('id', book.id);

    if (!error) {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === book.id ? { ...b, is_published: nextVal } : b
        )
      );
      showToast(
        nextVal
          ? `"${book.title}" dipublikasikan`
          : `"${book.title}" dijadikan draft`
      );
    }
  };

  const handleDeleteBook = async (book: StorybookRow) => {
    triggerHaptic(10);
    const { error } = await supabase
      .from('storybooks')
      .delete()
      .eq('id', book.id);
    if (!error) {
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      showToast(`"${book.title}" dihapus`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 md:space-y-6 pb-28 md:pb-16 antialiased">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <Link
          href="/buku"
          className="inline-flex items-center gap-1.5 text-xs text-emerald-100/85 hover:text-white transition-colors mb-2"
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Kembali ke Rak Buku</span>
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Admin Audio Storybook
        </h1>
        <p className="text-xs sm:text-sm text-white/85 mt-1">
          Unggah cerita, ilustrasi (.webp), dan audio narasi.
        </p>
      </section>

      {/* Form Tambah Cerita */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[26px] bg-white border border-stone-200/80 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-base font-bold text-stone-900">
            Tambah Storybook Baru
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 rounded accent-[#3B665A]"
            />
            <span>Langsung Publish</span>
          </label>
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2.5 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Judul Cerita *
            </label>
            <input
              type="text"
              required
              placeholder="Misal: Dino Kecil & Daun Hijau"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Slug Unik (URL & folder) *
            </label>
            <input
              type="text"
              required
              placeholder="dino-kecil"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(slugify(e.target.value));
              }}
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Subjudul Singkat
            </label>
            <input
              type="text"
              placeholder="Petualangan Bree di lembah pagi"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Rentang Usia
              </label>
              <input
                type="text"
                placeholder="2-6 tahun"
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">
            Pesan Moral
          </label>
          <textarea
            rows={2}
            placeholder="Tulis hikmah atau pesan moral singkat di akhir cerita..."
            value={moralMessage}
            onChange={(e) => setMoralMessage(e.target.value)}
            className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 py-2.5 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
          />
        </div>

        {/* Upload Cover & Audio Utuh */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-[#F6F5F1] hover:border-[#3B665A] p-3.5 cursor-pointer transition-colors">
            <ImageIcon
              size={22}
              weight="duotone"
              className="text-[#3B665A] shrink-0"
            />
            <div className="min-w-0 text-xs">
              <p className="font-bold text-stone-800">
                Cover Buku (.webp / .png / .jpg)
              </p>
              <p className="text-[11px] text-stone-500 truncate">
                {coverFile ? coverFile.name : 'Klik untuk pilih gambar cover'}
              </p>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
            />
          </label>

          <label className="flex items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-[#F6F5F1] hover:border-[#3B665A] p-3.5 cursor-pointer transition-colors">
            <SpeakerHigh
              size={22}
              weight="duotone"
              className="text-[#3B665A] shrink-0"
            />
            <div className="min-w-0 text-xs">
              <p className="font-bold text-stone-800">
                Audio Utuh 1 Buku (Opsional)
              </p>
              <p className="text-[11px] text-stone-500 truncate">
                {fullAudioFile
                  ? fullAudioFile.name
                  : 'Pilih .mp3 / .m4a jika 1 file penuh'}
              </p>
            </div>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => setFullAudioFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {/* Daftar Halaman */}
        <div className="space-y-3 pt-2 border-t border-stone-100">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900">
              Halaman Cerita ({pages.length})
            </h3>
            <button
              type="button"
              onClick={handleAddPage}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] hover:bg-[#DCE9E3] text-[#2F5249] px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-all active:scale-95"
            >
              <Plus size={14} weight="bold" />
              <span>Tambah Halaman</span>
            </button>
          </div>

          <div className="space-y-3">
            {pages.map((p) => (
              <div
                key={p.localId}
                className="rounded-2xl bg-[#F6F5F1] border border-stone-200/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#3B665A] text-white px-3 py-0.5 text-[11px] font-bold">
                    Halaman {p.page_number}
                  </span>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePage(p.localId)}
                      className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer active:scale-90"
                      title="Hapus halaman"
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Teks Narasi *
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Tulis teks cerita untuk halaman ini..."
                    value={p.narration_text}
                    onChange={(e) =>
                      updatePage(p.localId, { narration_text: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 focus:border-[#3B665A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Pertanyaan Jeda Interaktif (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Misal: Menurutmu, warna apa daun yang dimakan Bree?"
                      value={p.interactive_prompt}
                      onChange={(e) =>
                        updatePage(p.localId, {
                          interactive_prompt: e.target.value,
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-800 focus:border-[#3B665A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Durasi Jeda (detik)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={p.pause_seconds}
                      onChange={(e) =>
                        updatePage(p.localId, {
                          pause_seconds: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-800 focus:border-[#3B665A] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-3 py-2 text-xs cursor-pointer hover:border-[#3B665A] transition-colors">
                    <UploadSimple
                      size={15}
                      weight="bold"
                      className="text-[#3B665A] shrink-0"
                    />
                    <span className="truncate text-stone-600">
                      {p.imageFile ? p.imageFile.name : 'Upload Gambar Halaman'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        updatePage(p.localId, {
                          imageFile: e.target.files?.[0] || null,
                        })
                      }
                    />
                  </label>

                  <label className="flex items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-3 py-2 text-xs cursor-pointer hover:border-[#3B665A] transition-colors">
                    <SpeakerHigh
                      size={15}
                      weight="bold"
                      className="text-[#3B665A] shrink-0"
                    />
                    <span className="truncate text-stone-600">
                      {p.audioFile
                        ? p.audioFile.name
                        : 'Upload Audio Halaman (Opsional)'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) =>
                        updatePage(p.localId, {
                          audioFile: e.target.files?.[0] || null,
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
          <button
            type="button"
            onClick={resetForm}
            disabled={saving}
            className="rounded-full px-4 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer active:scale-95"
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60 transition-all active:scale-95"
          >
            {saving ? (
              <>
                <CircleNotch size={15} weight="bold" className="animate-spin" />
                <span>Mengunggah & Menyimpan...</span>
              </>
            ) : (
              <>
                <FloppyDisk size={15} weight="bold" />
                <span>Simpan Storybook</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Daftar Buku yang Sudah Tersimpan di Supabase */}
      <section className="rounded-[26px] bg-white border border-stone-200/80 p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center gap-2">
          <BookOpen size={18} weight="duotone" className="text-[#3B665A]" />
          <h2 className="text-sm sm:text-base font-bold text-stone-900">
            Storybook Tersimpan ({books.length})
          </h2>
        </div>

        {loadingBooks ? (
          <p className="text-xs text-stone-400 py-4">Memuat daftar buku...</p>
        ) : books.length === 0 ? (
          <p className="text-xs text-stone-400 py-4">
            Belum ada storybook di database Supabase.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {books.map((book) => (
              <div
                key={book.id}
                className="rounded-2xl bg-[#F6F5F1] border border-stone-200/70 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-800 truncate">
                    {book.title}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    /{book.slug} • {book.category} • {book.age_range}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(book)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer active:scale-95 ${
                      book.is_published
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {book.is_published ? 'Published' : 'Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBook(book)}
                    className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer active:scale-90"
                    title="Hapus cerita"
                  >
                    <Trash size={14} weight="bold" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}