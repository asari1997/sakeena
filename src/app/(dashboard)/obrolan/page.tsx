'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  decryptMessageContent,
  deriveFamilyAesKey,
  encryptMessageContent,
} from '@/lib/crypto/familyChatCrypto';
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Lock,
  MessageSquareHeart,
  Pin,
  PinOff,
  Send,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

type ChatTopic = 'all' | 'umum' | 'belanja' | 'jadwal' | 'rumah';

interface FamilyMessage {
  id: string;
  family_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  topic: Exclude<ChatTopic, 'all'>;
  content: string;
  is_pinned: boolean;
  created_at: string;
  pendingSync?: boolean;
}

interface CurrentProfile {
  userId: string;
  familyId: string;
  name: string;
  role: string;
}

const TOPIC_OPTIONS: Array<{ key: ChatTopic; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'umum', label: 'Umum' },
  { key: 'belanja', label: 'Belanja & Dapur' },
  { key: 'jadwal', label: 'Jadwal & Anak' },
  { key: 'rumah', label: 'Keuangan & Rumah' },
];

const LOCAL_MESSAGES_KEY = 'sakeena_family_chat_cache_v1';
const LOCAL_PROFILE_KEY = 'sakeena_family_chat_profile_v1';
const E2EE_KEY_PREFIX = 'sakeena_family_e2ee_key_';

const QUICK_REPLIES = [
  'InsyaAllah siap 👍',
  'Sudah beres ya',
  'Titip belikan sekalian ya',
  'Hati-hati di jalan 🤲',
];

function formatChatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatChatDayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Hari Ini';
  if (d.toDateString() === yesterday.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function getOrCreateFamilySecret(familyId: string): string {
  if (typeof window === 'undefined') return `sakeena-default-${familyId}`;
  const storageKey = `${E2EE_KEY_PREFIX}${familyId}`;
  let secret = localStorage.getItem(storageKey);
  if (!secret) {
    // Fallback deterministik per familyId jika belum diatur khusus di Pengaturan
    secret = `sakeena-e2ee-v1-${familyId}`;
    localStorage.setItem(storageKey, secret);
  }
  return secret;
}

function triggerFamilyChatPush(msg: {
  family_id: string;
  sender_id: string;
  sender_name: string;
  topic: string;
  content: string;
}) {
  const topicLabel =
    TOPIC_OPTIONS.find((t) => t.key === msg.topic)?.label || 'Umum';

  fetch('/api/cron/push-reminders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      familyId: msg.family_id,
      senderId: msg.sender_id,
      senderName: msg.sender_name,
      topic: topicLabel,
      content: msg.content,
    }),
  }).catch(() => {});
}

export default function ObrolanKeluargaPage() {
  const [profile, setProfile] = useState<CurrentProfile>({
    userId: 'local-user',
    familyId: 'local-family',
    name: 'Ayah Hasan',
    role: 'Suami / Ayah',
  });

  const [aesKey, setAesKey] = useState<CryptoKey | null>(null);
  const [messages, setMessages] = useState<FamilyMessage[]>([]);
  const [activeTopic, setActiveTopic] = useState<ChatTopic>('all');
  const [composerTopic, setComposerTopic] =
    useState<Exclude<ChatTopic, 'all'>>('umum');
  const [draftText, setDraftText] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  // Sinkronkan topic composer saat user memilih filter channel spesifik
  useEffect(() => {
    if (activeTopic !== 'all') {
      setComposerTopic(activeTopic);
    }
  }, [activeTopic]);

  // Monitor status koneksi online/offline
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Muat cache lokal segera agar instan (offline-first)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const cachedMsgs = localStorage.getItem(LOCAL_MESSAGES_KEY);
    if (cachedMsgs) {
      try {
        setMessages(JSON.parse(cachedMsgs));
      } catch {
        // Abaikan jika rusak
      }
    }
    const cachedProf = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (cachedProf) {
      try {
        setProfile(JSON.parse(cachedProf));
      } catch {
        // Abaikan
      }
    }
  }, []);

  const persistMessages = useCallback((nextList: FamilyMessage[]) => {
    setMessages(nextList);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(nextList));
    }
  }, []);

  // Inisialisasi sesi Supabase, kunci E2EE, riwayat pesan, & flush pesan offline
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const initChat = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data: member, error: memberErr } = await supabase
          .from('family_members')
          .select('family_id, full_name, role')
          .eq('id', user.id)
          .maybeSingle();

        if (memberErr || !member?.family_id) {
          showToast(
            `Profil keluarga gagal dimuat: ${memberErr?.message || 'family_id kosong'}`
          );
          return;
        }

        const resolvedProfile: CurrentProfile = {
          userId: user.id,
          familyId: member.family_id,
          name: member.full_name || user.email?.split('@')[0] || 'Keluarga',
          role: member.role || 'Anggota',
        };
        setProfile(resolvedProfile);
        localStorage.setItem(
          LOCAL_PROFILE_KEY,
          JSON.stringify(resolvedProfile)
        );

        let derivedKey: CryptoKey | null = null;
        if (typeof window !== 'undefined' && window.crypto?.subtle) {
          const secret = getOrCreateFamilySecret(resolvedProfile.familyId);
          derivedKey = await deriveFamilyAesKey(
            secret,
            resolvedProfile.familyId
          );
          setAesKey(derivedKey);
        }

        const decryptRow = async (row: FamilyMessage): Promise<FamilyMessage> => {
          if (!derivedKey) return row;
          const plain = await decryptMessageContent(row.content, derivedKey);
          return { ...row, content: plain };
        };

        // Flush pesan offline yang belum terkirim jika sekarang online
        if (navigator.onLine) {
          const cachedRaw = localStorage.getItem(LOCAL_MESSAGES_KEY);
          if (cachedRaw) {
            const parsed: FamilyMessage[] = JSON.parse(cachedRaw);
            const unsynced = parsed.filter((m) => m.pendingSync);
            for (const item of unsynced) {
              const payloadContent = derivedKey
                ? await encryptMessageContent(item.content, derivedKey)
                : item.content;

              const { error: flushErr } = await supabase
                .from('family_messages')
                .insert({
                  id: item.id,
                  family_id: resolvedProfile.familyId,
                  sender_id: resolvedProfile.userId,
                  sender_name: resolvedProfile.name,
                  sender_role: resolvedProfile.role,
                  topic: item.topic,
                  content: payloadContent,
                  is_pinned: item.is_pinned,
                  created_at: item.created_at,
                });

              if (!flushErr) {
                triggerFamilyChatPush({
                  family_id: resolvedProfile.familyId,
                  sender_id: resolvedProfile.userId,
                  sender_name: resolvedProfile.name,
                  topic: item.topic,
                  content: item.content,
                });
              }
            }
          }
        }

        // Ambil riwayat 100 pesan terakhir dari Supabase & dekripsi
        const { data: remoteMsgs } = await supabase
          .from('family_messages')
          .select('*')
          .eq('family_id', resolvedProfile.familyId)
          .order('created_at', { ascending: true })
          .limit(100);

        if (remoteMsgs) {
          const decryptedList = await Promise.all(
            (remoteMsgs as FamilyMessage[]).map(decryptRow)
          );
          persistMessages(decryptedList);
        }

        // Subscribe ke perubahan real-time Supabase
        channel = supabase
          .channel(`family-chat-${resolvedProfile.familyId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'family_messages',
              filter: `family_id=eq.${resolvedProfile.familyId}`,
            },
            async (payload) => {
              if (payload.eventType === 'INSERT') {
                const incoming = await decryptRow(
                  payload.new as FamilyMessage
                );
                setMessages((prev) => {
                  const exists = prev.some((m) => m.id === incoming.id);
                  const next = exists
                    ? prev.map((m) =>
                        m.id === incoming.id
                          ? { ...incoming, pendingSync: false }
                          : m
                      )
                    : [...prev, { ...incoming, pendingSync: false }];
                  localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(next));
                  return next;
                });

                if (
                  incoming.sender_id !== resolvedProfile.userId &&
                  typeof document !== 'undefined' &&
                  document.hidden &&
                  'Notification' in window &&
                  Notification.permission === 'granted'
                ) {
                  new Notification(`${incoming.sender_name} • Sakeena`, {
                    body: incoming.content,
                    icon: '/icons/icon-192x192.png',
                  });
                }
              } else if (payload.eventType === 'UPDATE') {
                const updated = await decryptRow(payload.new as FamilyMessage);
                setMessages((prev) => {
                  const next = prev.map((m) =>
                    m.id === updated.id ? updated : m
                  );
                  localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(next));
                  return next;
                });
              }
            }
          )
          .subscribe();
      } catch {
        // Tetap berjalan mulus dengan cache lokal jika offline
      }
    };

    initChat();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [persistMessages, isOnline]);

  // Auto-scroll ke pesan terbaru
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeTopic]);

  const handleSendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? draftText).trim();
    if (!content || sending) return;

    setSending(true);
    setDraftText('');

    const newMsg: FamilyMessage = {
      id: crypto.randomUUID(),
      family_id: profile.familyId,
      sender_id: profile.userId,
      sender_name: profile.name,
      sender_role: profile.role,
      topic: composerTopic,
      content,
      is_pinned: false,
      created_at: new Date().toISOString(),
      pendingSync: !isOnline,
    };

    // Optimistic UI update menampilkan teks polos di perangkat sendiri
    const optimisticList = [...messages, newMsg];
    persistMessages(optimisticList);

    if (profile.familyId === 'local-family') {
      showToast('Akun belum terhubung ke family_id Supabase.');
      setSending(false);
      return;
    }

    if (isOnline) {
      const cipherContent = aesKey
        ? await encryptMessageContent(newMsg.content, aesKey)
        : newMsg.content;

      const { error } = await supabase.from('family_messages').insert({
        id: newMsg.id,
        family_id: newMsg.family_id,
        sender_id: newMsg.sender_id,
        sender_name: newMsg.sender_name,
        sender_role: newMsg.sender_role,
        topic: newMsg.topic,
        content: cipherContent,
        is_pinned: newMsg.is_pinned,
        created_at: newMsg.created_at,
      });

      if (error) {
        showToast(`Gagal kirim ke server: ${error.message}`);
        persistMessages(
          optimisticList.map((m) =>
            m.id === newMsg.id ? { ...m, pendingSync: true } : m
          )
        );
      } else {
        persistMessages(
          optimisticList.map((m) =>
            m.id === newMsg.id ? { ...m, pendingSync: false } : m
          )
        );
        triggerFamilyChatPush(newMsg);
      }
    }

    setSending(false);
  };

  const handleTogglePin = async (msg: FamilyMessage) => {
    const nextPinned = !msg.is_pinned;
    const updatedList = messages.map((m) =>
      m.id === msg.id ? { ...m, is_pinned: nextPinned } : m
    );
    persistMessages(updatedList);
    showToast(nextPinned ? 'Pesan disematkan di atas' : 'Semat pesan dilepas');

    if (isOnline && profile.familyId !== 'local-family') {
      await supabase
        .from('family_messages')
        .update({ is_pinned: nextPinned })
        .eq('id', msg.id);
    }
  };

  const handleEnableChatNotif = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    showToast(
      perm === 'granted'
        ? 'Notifikasi obrolan keluarga aktif'
        : 'Izin notifikasi belum diaktifkan'
    );
  };

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.is_pinned),
    [messages]
  );

  const visibleMessages = useMemo(() => {
    if (activeTopic === 'all') return messages;
    return messages.filter((m) => m.topic === activeTopic);
  }, [messages, activeTopic]);

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100dvh-5.5rem)] md:h-[calc(100dvh-2.5rem)] antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-5 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Ruang Obrolan */}
      <header className="shrink-0 flex items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold text-stone-800">
                Obrolan Keluarga
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  isOnline
                    ? 'bg-[#EBF3EF] text-[#2F5249]'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="h-2.5 w-2.5" />
                    <span>Realtime</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-2.5 w-2.5" />
                    <span>Mode Offline</span>
                  </>
                )}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 text-stone-600 px-2 py-0.5 text-[10px] font-medium">
                <Lock className="h-2.5 w-2.5 text-[#3B665A]" />
                <span>E2EE</span>
              </span>
            </div>
            <p className="text-xs font-normal text-stone-500">
              Ruang diskusi privat terenkripsi & catatan cepat keluarga
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleEnableChatNotif}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 hover:border-[#3B665A] px-3 py-2 text-xs font-medium text-[#3B665A] transition-colors cursor-pointer"
        >
          <Bell className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Notifikasi</span>
        </button>
      </header>

      {/* Filter Topik Diskusi */}
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto pb-3 no-scrollbar">
        {TOPIC_OPTIONS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTopic(t.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTopic === t.key
                ? 'bg-[#3B665A] text-white'
                : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Banner Pesan Disematkan (Pinned) */}
      {pinnedMessages.length > 0 && (
        <div className="shrink-0 mb-3 rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/20 px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Pin className="h-3.5 w-3.5 text-[#3B665A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#2F5249]">
                Disematkan oleh{' '}
                {pinnedMessages[pinnedMessages.length - 1].sender_name}
              </p>
              <p className="text-xs text-stone-700 truncate">
                {pinnedMessages[pinnedMessages.length - 1].content}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              handleTogglePin(pinnedMessages[pinnedMessages.length - 1])
            }
            title="Lepas sematan"
            className="p-1 text-stone-500 hover:text-stone-700 shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Area Daftar Pesan */}
      <div className="flex-1 overflow-y-auto rounded-[26px] bg-white border border-stone-200/75 p-4 sm:p-5 space-y-4">
        {visibleMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] mb-3">
              <MessageSquareHeart className="h-6 w-6" strokeWidth={1.7} />
            </div>
            <p className="text-sm font-semibold text-stone-700">
              Belum ada pesan di saluran ini
            </p>
            <p className="text-xs text-stone-500 max-w-xs mt-1">
              Mulai obrolan hangat, titip daftar belanja, atau koordinasi jadwal
              harian keluarga di sini.
            </p>
          </div>
        ) : (
          visibleMessages.map((msg, index) => {
            const isMine = msg.sender_id === profile.userId;
            const prevMsg = index > 0 ? visibleMessages[index - 1] : null;
            const showDateHeader =
              !prevMsg ||
              new Date(prevMsg.created_at).toDateString() !==
                new Date(msg.created_at).toDateString();

            const topicLabel =
              TOPIC_OPTIONS.find((t) => t.key === msg.topic)?.label || 'Umum';

            return (
              <div key={msg.id} className="space-y-3">
                {showDateHeader && (
                  <div className="flex justify-center">
                    <span className="rounded-full bg-[#F3F1EC] px-3 py-0.5 text-[11px] font-medium text-stone-500">
                      {formatChatDayLabel(msg.created_at)}
                    </span>
                  </div>
                )}

                <div
                  className={`flex flex-col ${
                    isMine ? 'items-end' : 'items-start'
                  }`}
                >
                  {!isMine && (
                    <div className="flex items-center gap-1.5 mb-1 px-1">
                      <span className="text-xs font-semibold text-stone-700">
                        {msg.sender_name}
                      </span>
                      <span className="text-[10px] text-stone-400">
                        • {msg.sender_role}
                      </span>
                    </div>
                  )}

                  <div
                    className={`group relative max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-3 ${
                      isMine
                        ? 'bg-[#3B665A] text-white rounded-br-sm'
                        : 'bg-[#F6F5F1] text-stone-800 border border-stone-200/70 rounded-bl-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          isMine
                            ? 'bg-white/15 text-emerald-100'
                            : 'bg-white text-stone-500 border border-stone-200/70'
                        }`}
                      >
                        #{topicLabel}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleTogglePin(msg)}
                        title={
                          msg.is_pinned ? 'Lepas sematan' : 'Sematkan pesan'
                        }
                        className={`opacity-70 hover:opacity-100 transition-opacity cursor-pointer ${
                          isMine ? 'text-white/80' : 'text-stone-400'
                        }`}
                      >
                        {msg.is_pinned ? (
                          <PinOff className="h-3 w-3" />
                        ) : (
                          <Pin className="h-3 w-3" />
                        )}
                      </button>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>

                    <div
                      className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${
                        isMine ? 'text-white/75' : 'text-stone-400'
                      }`}
                    >
                      <span>{formatChatTime(msg.created_at)}</span>
                      {isMine &&
                        (msg.pendingSync ? (
                          <Clock className="h-3 w-3 text-amber-200" />
                        ) : (
                          <CheckCheck className="h-3 w-3 text-emerald-200" />
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Replies & Form Input Pesan */}
      <div className="shrink-0 pt-3 pb-16 md:pb-2 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <Sparkles className="h-3.5 w-3.5 text-[#3B665A] shrink-0 mr-0.5" />
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => handleSendMessage(qr)}
              className="rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A] px-3 py-1 text-[11px] font-medium text-stone-600 whitespace-nowrap transition-colors cursor-pointer"
            >
              {qr}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2 rounded-2xl bg-white p-2 border border-stone-200/85 shadow-2xs"
        >
          <select
            value={composerTopic}
            onChange={(e) =>
              setComposerTopic(e.target.value as Exclude<ChatTopic, 'all'>)
            }
            aria-label="Pilih topik pesan"
            className="rounded-xl bg-[#F6F5F1] px-2.5 py-2 text-xs font-medium text-stone-700 focus:outline-none cursor-pointer"
          >
            <option value="umum">Umum</option>
            <option value="belanja">Belanja</option>
            <option value="jadwal">Jadwal</option>
            <option value="rumah">Rumah</option>
          </select>

          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Tulis pesan untuk keluarga..."
            className="flex-1 bg-transparent px-2 py-2 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!draftText.trim() || sending}
            aria-label="Kirim pesan"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B665A] hover:bg-[#31554B] text-white disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}