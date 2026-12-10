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
  Hash,
  Lock,
  MessageSquareHeart,
  Pin,
  PinOff,
  Send,
  Sparkles,
  Users,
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
  familyName?: string;
  name: string;
  role: string;
}

const TOPIC_OPTIONS: Array<{ key: ChatTopic; label: string; short: string }> = [
  { key: 'all', label: 'Semua', short: 'Semua' },
  { key: 'umum', label: 'Umum', short: 'Umum' },
  { key: 'belanja', label: 'Belanja & Dapur', short: 'Belanja' },
  { key: 'jadwal', label: 'Jadwal & Anak', short: 'Jadwal' },
  { key: 'rumah', label: 'Keuangan & Rumah', short: 'Rumah' },
];

const ROLE_DISPLAY: Record<string, string> = {
  husband: 'Suami',
  wife: 'Istri',
  parent: 'Orang Tua',
  kid: 'Anak',
  admin: 'Pengelola',
};

const SENDER_COLORS = [
  'text-[#2E6F5E]',
  'text-[#8C5A3C]',
  'text-[#3D6A8A]',
  'text-[#7D4E7B]',
];

const LOCAL_MESSAGES_KEY = 'sakeena_family_chat_cache_v1';
const LOCAL_PROFILE_KEY = 'sakeena_family_chat_profile_v1';
const E2EE_KEY_PREFIX = 'sakeena_family_e2ee_key_';

// Tinggi MobileBottomNav pada tampilan mobile (px)
const MOBILE_NAV_HEIGHT = 76;

const QUICK_REPLIES = [
  'InsyaAllah siap 👍',
  'Sudah beres ya',
  'Titip belikan sekalian ya',
  'Hati-hati di jalan 🤲',
];

function formatRoleBadge(role: string): string {
  if (!role) return 'Anggota';
  return ROLE_DISPLAY[role.toLowerCase()] || role;
}

function getSenderAccent(senderId: string): string {
  let hash = 0;
  for (let i = 0; i < senderId.length; i++) {
    hash = senderId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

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
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
}

function getOrCreateFamilySecret(familyId: string): string {
  if (typeof window === 'undefined') return `sakeena-default-${familyId}`;
  const storageKey = `${E2EE_KEY_PREFIX}${familyId}`;
  let secret = localStorage.getItem(storageKey);
  if (!secret) {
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
    familyName: 'Keluarga Sakeena',
    name: 'Ayah Hasan',
    role: 'Suami',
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

  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [keyboardOpen, setKeyboardOpen] = useState<boolean>(false);
  const [mobileBoxHeight, setMobileBoxHeight] = useState<number | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  // Deteksi breakpoint desktop vs mobile & ukur tinggi viewport aman di atas MobileBottomNav
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mq = window.matchMedia('(min-width: 768px)');
    const updateBreakpoint = () => setIsDesktop(mq.matches);
    updateBreakpoint();
    mq.addEventListener('change', updateBreakpoint);

    const vv = window.visualViewport;
    const baseHeight = vv ? vv.height : window.innerHeight;

    const handleResize = () => {
      const currentH = vv ? vv.height : window.innerHeight;
      const isKb = baseHeight - currentH > 140;
      setKeyboardOpen(isKb);

      // Saat keyboard terbuka, pakai penuh tinggi visualViewport;
      // Saat keyboard tertutup, sisakan ruang untuk MobileBottomNav di bawah
      const safeMobileH = isKb
        ? currentH
        : Math.max(320, currentH - MOBILE_NAV_HEIGHT);
      setMobileBoxHeight(safeMobileH);

      if (isKb) {
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    };

    handleResize();
    vv?.addEventListener('resize', handleResize);
    window.addEventListener('resize', handleResize);

    return () => {
      mq.removeEventListener('change', updateBreakpoint);
      vv?.removeEventListener('resize', handleResize);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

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

    const memberRaw = localStorage.getItem('sakeena_member_profile');
    if (memberRaw) {
      try {
        const m = JSON.parse(memberRaw);
        setProfile((prev) => ({
          ...prev,
          userId: m.memberId || prev.userId,
          familyId: m.familyId || prev.familyId,
          familyName: m.familyName || prev.familyName,
          name: m.fullName || prev.name,
          role: m.role || prev.role,
        }));
      } catch {
        // Abaikan
      }
    }

    const cachedProf = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (cachedProf) {
      try {
        setProfile((prev) => ({ ...prev, ...JSON.parse(cachedProf) }));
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
        setProfile((prev) => {
          const merged = { ...prev, ...resolvedProfile };
          localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(merged));
          return merged;
        });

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

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
  };

  const handleSendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? draftText).trim();
    if (!content || sending) return;

    setSending(true);
    setDraftText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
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
    <div
      style={
        !isDesktop && mobileBoxHeight
          ? { height: `${mobileBoxHeight}px` }
          : undefined
      }
      className="fixed top-0 left-0 right-0 bottom-[76px] z-30 md:static md:z-auto md:max-w-4xl md:mx-auto md:h-[calc(100dvh-4.5rem)] flex flex-col bg-[#EFEAE2] md:rounded-[26px] md:border md:border-stone-200/80 md:shadow-sm overflow-hidden antialiased"
    >
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-16 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. APP BAR MODERN ALA WHATSAPP (TERKUNCI DI ATAS) */}
      <header className="shrink-0 bg-[#3B665A] text-white shadow-xs z-10">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/beranda"
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors shrink-0"
              aria-label="Kembali ke Beranda"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>

            {/* Avatar Grup Keluarga */}
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/15 border border-white/20 text-emerald-100 shrink-0">
              <Users className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={1.8} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                  Obrolan Keluarga
                </h1>
                <span
                  title="Terenkripsi End-to-End"
                  className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-100 shrink-0"
                >
                  <Lock className="h-2.5 w-2.5" />
                  <span>E2EE</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-emerald-100/85 truncate">
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    isOnline ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                <span className="truncate">
                  {isOnline
                    ? 'Online'
                    : 'Offline'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-medium text-white/90"
              title={isOnline ? 'Terhubung ke server' : 'Mode offline'}
            >
              {isOnline ? (
                <Wifi className="h-3 w-3 text-emerald-200" />
              ) : (
                <WifiOff className="h-3 w-3 text-amber-200" />
              )}
              <span>{isOnline ? 'Tersambung' : 'Offline'}</span>
            </span>

            <button
              type="button"
              onClick={handleEnableChatNotif}
              title="Aktifkan notifikasi obrolan"
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bar Filter Saluran Topik */}
        <div className="flex items-center gap-1.5 overflow-x-auto px-3 sm:px-5 pb-2.5 pt-0.5 no-scrollbar">
          {TOPIC_OPTIONS.map((t) => {
            const active = activeTopic === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTopic(t.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#2F5249] shadow-2xs'
                    : 'bg-white/12 text-white/85 hover:bg-white/20'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Banner Pesan Disematkan (Pinned) */}
      {pinnedMessages.length > 0 && (
        <div className="shrink-0 bg-[#F8FAF9] border-b border-stone-200/80 px-4 py-2 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-2.5 min-w-0 border-l-2 border-[#3B665A] pl-2.5">
            <Pin className="h-3.5 w-3.5 text-[#3B665A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#2F5249]">
                Disematkan •{' '}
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
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-200/60 hover:text-stone-700 shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. KANVAS PESAN BERGULIR INDEPENDEN (GAYA CHAT MODERN) */}
      <div
        className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-3.5 space-y-1.5"
        style={{
          backgroundImage:
            'radial-gradient(rgba(59, 102, 90, 0.07) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {/* Kartu Info Enkripsi Ujung-ke-Ujung */}
        <div className="flex justify-center mb-3">
          <div className="max-w-sm rounded-2xl bg-[#FFFDF7]/95 border border-amber-200/60 px-3.5 py-2 text-center shadow-2xs">
            <p className="text-[11px] text-stone-600 leading-relaxed flex items-center justify-center gap-1.5">
              <Lock className="h-3 w-3 text-[#3B665A] shrink-0" />
              <span>
                Pesan di ruang ini dienkripsi secara lokal sebelum dikirim ke
                server keluarga.
              </span>
            </p>
          </div>
        </div>

        {visibleMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-12 px-4">
            <div className="rounded-3xl bg-white/90 border border-stone-200/70 p-6 max-w-xs shadow-2xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] mx-auto mb-3">
                <MessageSquareHeart className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="text-sm font-semibold text-stone-800">
                Belum ada pesan di saluran ini
              </p>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                Kirim sapaan hangat, titip daftar belanja, atau koordinasi jadwal
                keluarga.
              </p>
            </div>
          </div>
        ) : (
          visibleMessages.map((msg, index) => {
            const isMine = msg.sender_id === profile.userId;
            const prevMsg = index > 0 ? visibleMessages[index - 1] : null;
            const nextMsg =
              index < visibleMessages.length - 1
                ? visibleMessages[index + 1]
                : null;

            const showDateHeader =
              !prevMsg ||
              new Date(prevMsg.created_at).toDateString() !==
                new Date(msg.created_at).toDateString();

            const isFirstInGroup =
              showDateHeader || prevMsg?.sender_id !== msg.sender_id;
            const isLastInGroup =
              !nextMsg ||
              nextMsg.sender_id !== msg.sender_id ||
              new Date(nextMsg.created_at).toDateString() !==
                new Date(msg.created_at).toDateString();

            const topicShort =
              TOPIC_OPTIONS.find((t) => t.key === msg.topic)?.short || 'Umum';

            return (
              <div key={msg.id}>
                {showDateHeader && (
                  <div className="flex justify-center my-3">
                    <span className="rounded-full bg-white/90 border border-stone-200/70 px-3 py-1 text-[11px] font-medium text-stone-600 shadow-2xs">
                      {formatChatDayLabel(msg.created_at)}
                    </span>
                  </div>
                )}

                <div
                  className={`flex items-end gap-2 ${
                    isMine ? 'justify-end' : 'justify-start'
                  } ${isFirstInGroup ? 'mt-2.5' : 'mt-0.5'}`}
                >
                  {/* Avatar Pengirim Lain (Hanya di pesan terakhir dalam grup) */}
                  {!isMine && (
                    <div className="w-7 shrink-0">
                      {isLastInGroup && (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3B665A] text-[11px] font-semibold text-white shadow-2xs">
                          {msg.sender_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bubble Pesan Ala WhatsApp */}
                  <div
                    className={`group relative max-w-[82%] sm:max-w-[70%] px-3.5 py-2 shadow-[0_1px_1px_rgba(0,0,0,0.06)] ${
                      isMine
                        ? `bg-[#D9EDE6] text-stone-800 rounded-2xl ${
                            isFirstInGroup ? 'rounded-tr-sm' : ''
                          } ${isLastInGroup ? 'rounded-br-sm' : ''}`
                        : `bg-white text-stone-800 rounded-2xl ${
                            isFirstInGroup ? 'rounded-tl-sm' : ''
                          } ${isLastInGroup ? 'rounded-bl-sm' : ''}`
                    }`}
                  >
                    {/* Nama Pengirim & Badge Topik pada Pesan Pertama Grup */}
                    {isFirstInGroup && (
                      <div className="flex items-center justify-between gap-3 mb-0.5">
                        {!isMine ? (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-xs font-semibold truncate ${getSenderAccent(
                                msg.sender_id
                              )}`}
                            >
                              {msg.sender_name}
                            </span>
                            <span className="text-[10px] text-stone-400 shrink-0">
                              • {formatRoleBadge(msg.sender_role)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] font-medium text-[#2F5249]/80">
                            #{topicShort}
                          </span>
                        )}

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isMine && msg.topic !== 'umum' && (
                            <span className="text-[10px] font-medium text-stone-400">
                              #{topicShort}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleTogglePin(msg)}
                            title={
                              msg.is_pinned
                                ? 'Lepas sematan'
                                : 'Sematkan pesan'
                            }
                            className="opacity-55 hover:opacity-100 text-stone-500 transition-opacity cursor-pointer"
                          >
                            {msg.is_pinned ? (
                              <PinOff className="h-3 w-3 text-[#3B665A]" />
                            ) : (
                              <Pin className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Isi Pesan + Timestamp Inline di Pojok Kanan Bawah */}
                    <div className="text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                      <span>{msg.content}</span>
                      <span className="inline-flex items-center gap-1 float-right ml-2.5 mt-1.5 text-[10px] text-stone-500/90 select-none">
                        <span>{formatChatTime(msg.created_at)}</span>
                        {isMine &&
                          (msg.pendingSync ? (
                            <Clock className="h-3 w-3 text-amber-600" />
                          ) : (
                            <CheckCheck className="h-3.5 w-3.5 text-[#2E7D6B]" />
                          ))}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* 3. COMPOSER BAR MODERN TEPAT DI ATAS MOBILEBOTTOMNAV */}
      <div className="shrink-0 bg-[#EFEAE2] px-2.5 sm:px-4 pt-1.5 pb-2.5 space-y-1.5 border-t border-stone-300/40">
        {/* Strip Balasan Cepat */}
        {!keyboardOpen && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-0.5">
            <Sparkles className="h-3.5 w-3.5 text-[#3B665A] shrink-0" />
            {QUICK_REPLIES.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => handleSendMessage(qr)}
                className="rounded-full bg-white/95 hover:bg-white border border-stone-200/80 px-3 py-1 text-[11px] font-medium text-stone-700 whitespace-nowrap shadow-2xs transition-colors cursor-pointer"
              >
                {qr}
              </button>
            ))}
          </div>
        )}

        {/* Bar Input Pesan + Tombol Kirim Bulat Ala WhatsApp */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-end gap-2"
        >
          <div className="flex-1 flex items-end gap-1.5 rounded-[24px] bg-white px-3 py-1.5 shadow-2xs border border-stone-200/75">
            <div className="flex items-center gap-0.5 bg-[#F4F2ED] rounded-full px-2 py-1 mb-0.5 shrink-0">
              <Hash className="h-3 w-3 text-[#3B665A]" />
              <select
                value={composerTopic}
                onChange={(e) =>
                  setComposerTopic(e.target.value as Exclude<ChatTopic, 'all'>)
                }
                aria-label="Pilih topik pesan"
                className="bg-transparent text-[11px] font-medium text-stone-700 focus:outline-none cursor-pointer"
              >
                <option value="umum">Umum</option>
                <option value="belanja">Belanja</option>
                <option value="jadwal">Jadwal</option>
                <option value="rumah">Rumah</option>
              </select>
            </div>

            <textarea
              ref={textareaRef}
              rows={1}
              value={draftText}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setDraftText(e.target.value);
                adjustTextareaHeight();
              }}
              placeholder="Ketik pesan..."
              className="flex-1 resize-none bg-transparent py-1.5 px-1 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none max-h-28 leading-snug"
            />
          </div>

          <button
            type="submit"
            disabled={!draftText.trim() || sending}
            aria-label="Kirim pesan"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#3B665A] hover:bg-[#31554B] text-white shadow-sm disabled:opacity-45 transition-all cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4 translate-x-[1px]" />
          </button>
        </form>
      </div>
    </div>
  );
}