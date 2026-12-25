'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  decryptMessageContent,
  deriveFamilyAesKey,
  encryptMessageContent,
  getDeterministicFamilyPassphrase,
  isWebCryptoSupported,
} from '@/lib/crypto/familyChatCrypto';
import {
  ArrowLeft,
  Bell,
  BellSlash,
  Check,
  Checks,
  Clock,
  Copy,
  ArrowBendUpLeft,
  Hash,
  Image as ImageIcon,
  LockSimple,
  ChatCircleDots,
  DotsThreeVertical,
  PencilSimple,
  PushPin,
  PushPinSlash,
  PaperPlaneRight,
  Sparkle,
  Trash,
  Users,
  WifiHigh,
  WifiSlash,
  X,
  MagnifyingGlass,
  MagnifyingGlassPlus,
  CaretDown,
  Broom,
} from '@phosphor-icons/react';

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
  updated_at?: string | null;
  pendingSync?: boolean;
}

interface CurrentProfile {
  userId: string;
  familyId: string;
  familyName?: string;
  name: string;
  role: string;
}

interface ReplyReference {
  id: string;
  senderName: string;
  snippet: string;
  isPhoto?: boolean;
}

interface ParsedChatContent {
  isPhoto: boolean;
  imageUrl?: string;
  caption: string;
  replyTo?: ReplyReference | null;
}

const PHOTO_PAYLOAD_TYPE = 'SAKEENA_E2EE_PHOTO_V1';
const RICH_PAYLOAD_TYPE = 'SAKEENA_E2EE_MSG_V2';

const TOPIC_OPTIONS: Array<{ key: ChatTopic; label: string; short: string }> = [
  { key: 'all', label: 'Semua', short: 'Semua' },
  { key: 'umum', label: 'Umum', short: 'Umum' },
  { key: 'belanja', label: 'Belanja & Dapur', short: 'Belanja' },
  { key: 'jadwal', label: 'Jadwal & Anak', short: 'Jadwal' },
  { key: 'rumah', label: 'Keuangan & Rumah', short: 'Rumah' },
];

const ROLE_DISPLAY: Record<string, string> = {
  husband: 'Suami',
  suami: 'Suami',
  wife: 'Istri',
  istri: 'Istri',
  parent: 'Orang Tua',
  kid: 'Anak',
  anak: 'Anak',
  admin: 'Pengelola',
};

const ROLE_DISPLAY_FOR_KID: Record<string, string> = {
  husband: 'Ayah',
  suami: 'Ayah',
  wife: 'Ibu',
  istri: 'Ibu',
  parent: 'Orang Tua',
  kid: 'Saudara',
  anak: 'Saudara',
  admin: 'Orang Tua',
};

const SENDER_COLORS = [
  'text-[#2E6F5E]',
  'text-[#8C5A3C]',
  'text-[#3D6A8A]',
  'text-[#7D4E7B]',
];

const LOCAL_MESSAGES_KEY = 'sakeena_family_chat_cache_v1';
const LOCAL_PROFILE_KEY = 'sakeena_family_chat_profile_v1';

const QUICK_REPLIES = [
  'InsyaAllah siap 👍',
  'Sudah beres ya',
  'Titip belikan sekalian ya',
  'Hati-hati di jalan 🤲',
];

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function formatRoleBadge(senderRole: string, viewerRole?: string): string {
  if (!senderRole) return 'Anggota';
  const normalizedSender = senderRole.toLowerCase();
  const normalizedViewer = (viewerRole || '').toLowerCase();
  const isViewerKid = normalizedViewer === 'kid' || normalizedViewer === 'anak';

  if (isViewerKid && ROLE_DISPLAY_FOR_KID[normalizedSender]) {
    return ROLE_DISPLAY_FOR_KID[normalizedSender];
  }

  return ROLE_DISPLAY[normalizedSender] || senderRole;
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

function formatFullChatDateTime(iso: string): string {
  const d = new Date(iso);
  const datePart = d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart} • ${timePart}`;
}

function compressChatImage(
  file: File,
  maxSize = 520,
  quality = 0.68
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function serializeChatPayload(params: {
  text?: string;
  imageDataUrl?: string | null;
  replyTo?: ReplyReference | null;
}): string {
  const { text = '', imageDataUrl = null, replyTo = null } = params;

  if (!imageDataUrl && !replyTo) {
    return text;
  }

  return JSON.stringify({
    __type: RICH_PAYLOAD_TYPE,
    text,
    image: imageDataUrl || undefined,
    replyTo: replyTo || undefined,
  });
}

function parseChatContent(rawContent: string): ParsedChatContent {
  if (rawContent.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawContent) as {
        __type?: string;
        text?: string;
        image?: string;
        caption?: string;
        replyTo?: ReplyReference;
      };

      if (parsed.__type === RICH_PAYLOAD_TYPE) {
        return {
          isPhoto: Boolean(parsed.image),
          imageUrl: parsed.image,
          caption: parsed.text || parsed.caption || '',
          replyTo: parsed.replyTo || null,
        };
      }

      if (parsed.__type === PHOTO_PAYLOAD_TYPE && parsed.image) {
        return {
          isPhoto: true,
          imageUrl: parsed.image,
          caption: parsed.caption || '',
          replyTo: null,
        };
      }
    } catch {
      // Fallback ke teks biasa
    }
  }
  return { isPhoto: false, caption: rawContent, replyTo: null };
}

function getPreviewSummary(rawContent: string): string {
  const parsed = parseChatContent(rawContent);
  if (parsed.isPhoto) {
    return parsed.caption ? `📷 Foto: ${parsed.caption}` : '📷 Foto terenkripsi';
  }
  return parsed.caption;
}

function buildReplyReference(msg: FamilyMessage): ReplyReference {
  const parsed = parseChatContent(msg.content);
  return {
    id: msg.id,
    senderName: msg.sender_name,
    snippet: parsed.isPhoto
      ? parsed.caption
        ? `📷 ${parsed.caption}`
        : '📷 Foto'
      : parsed.caption,
    isPhoto: parsed.isPhoto,
  };
}

function saveCompactLocalCache(list: FamilyMessage[]) {
  if (typeof window === 'undefined') return;
  const recent = list.slice(-40);
  try {
    localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(recent));
  } catch {
    try {
      const lightweight = recent.map((m) => {
        const parsed = parseChatContent(m.content);
        if (!parsed.isPhoto) return m;
        return {
          ...m,
          content: parsed.caption
            ? `📷 ${parsed.caption}`
            : '📷 Foto terenkripsi',
        };
      });
      localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(lightweight));
    } catch {
      localStorage.removeItem(LOCAL_MESSAGES_KEY);
    }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncPushSubscriptionToSupabase(params: {
  familyId: string;
  memberId: string;
  forceRefresh?: boolean;
}): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) return false;
  if (params.familyId === 'local-family' || params.memberId === 'local-user') {
    return false;
  }

  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js');
    }
    reg = await navigator.serviceWorker.ready;

    let subscription = await reg.pushManager.getSubscription();

    if (subscription && params.forceRefresh) {
      try {
        await subscription.unsubscribe();
        subscription = null;
      } catch {
        // Gunakan subscription yang ada jika gagal unsubscribe
      }
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const subJson = subscription.toJSON();
    const endpoint = subJson.endpoint;
    const p256dh = subJson.keys?.p256dh;
    const auth = subJson.keys?.auth;

    if (!endpoint || !p256dh || !auth) return false;

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        family_id: params.familyId,
        member_id: params.memberId,
        endpoint,
        p256dh,
        auth,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );

    return !error;
  } catch {
    return false;
  }
}

async function notifyIncomingFamilyChat(params: {
  title: string;
  body: string;
  tag: string;
}) {
  if (typeof window === 'undefined') return;

  if ('vibrate' in navigator) {
    navigator.vibrate([80, 40, 80]);
  }

  if (document.visibilityState === 'visible' && document.hasFocus()) {
    return;
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(params.title, {
        body: params.body,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        tag: params.tag,
        renotify: true,
        data: { url: '/obrolan' },
      } as NotificationOptions);
      return;
    }

    new Notification(params.title, {
      body: params.body,
      icon: '/icons/icon-192x192.png',
      tag: params.tag,
    });
  } catch {
    // Abaikan jika browser membatasi
  }
}

async function triggerFamilyChatPush(msg: {
  family_id: string;
  sender_id: string;
  sender_name: string;
  topic: string;
  content: string;
}): Promise<boolean> {
  const topicLabel =
    TOPIC_OPTIONS.find((t) => t.key === msg.topic)?.label || 'Umum';

  try {
    const res = await fetch('/api/cron/push-reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        familyId: msg.family_id,
        senderId: msg.sender_id,
        senderName: msg.sender_name,
        topic: topicLabel,
        content: getPreviewSummary(msg.content),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export default function ObrolanKeluargaPage() {
  const [profile, setProfile] = useState<CurrentProfile>({
    userId: 'local-user',
    familyId: 'local-family',
    familyName: 'Keluarga Sakeena',
    name: 'Ayah Hasan',
    role: 'Suami',
  });

  const profileRef = useRef<CurrentProfile>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const [aesKey, setAesKey] = useState<CryptoKey | null>(null);
  const [messages, setMessages] = useState<FamilyMessage[]>([]);
  const [activeTopic, setActiveTopic] = useState<ChatTopic>('all');
  const [composerTopic, setComposerTopic] =
    useState<Exclude<ChatTopic, 'all'>>('umum');
  const [draftText, setDraftText] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Pencarian pesan, menu titik 3 mobile & scroll-to-bottom
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [headerMenuOpen, setHeaderMenuOpen] = useState<boolean>(false);
  const [showScrollBottom, setShowScrollBottom] = useState<boolean>(false);

  // Modal bersihkan obrolan
  const [clearModalOpen, setClearModalOpen] = useState<boolean>(false);
  const [clearingChat, setClearingChat] = useState<boolean>(false);

  const [pushReady, setPushReady] = useState<boolean>(false);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermission>('default');

  const [isInputFocused, setIsInputFocused] = useState<boolean>(false);
  const [keyboardOffset, setKeyboardOffset] = useState<number>(0);

  const [replyingTo, setReplyingTo] = useState<ReplyReference | null>(null);
  const [swipingMsgId, setSwipingMsgId] = useState<string | null>(null);
  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);

  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState<string | null>(
    null
  );
  const [pendingPhotoCaption, setPendingPhotoCaption] = useState<string>('');
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    imageUrl: string;
    caption: string;
    senderName: string;
    dateTime: string;
  } | null>(null);

  const [selectedMessage, setSelectedMessage] = useState<FamilyMessage | null>(
    null
  );
  const [editingMessage, setEditingMessage] = useState<FamilyMessage | null>(
    null
  );
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const touchGestureRef = useRef<{
    msg: FamilyMessage | null;
    startX: number;
    startY: number;
    currentX: number;
    isSwiping: boolean;
    vibrated: boolean;
  }>({
    msg: null,
    startX: 0,
    startY: 0,
    currentX: 0,
    isSwiping: false,
    vibrated: false,
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Tutup dropdown titik 3 saat klik di luar
  useEffect(() => {
    if (!headerMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [headerMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;

    const vv = window.visualViewport;
    const updateOffset = () => {
      const offset = Math.max(
        0,
        window.innerHeight - vv.height - vv.offsetTop
      );
      setKeyboardOffset(offset);
    };

    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, []);

  useEffect(() => {
    if (activeTopic !== 'all' && !editingMessage) {
      setComposerTopic(activeTopic);
    }
  }, [activeTopic, editingMessage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
    }
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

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
    saveCompactLocalCache(nextList);
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let isCancelled = false;

    const initChat = async () => {
      try {
        let resolvedProfile: CurrentProfile = { ...profileRef.current };
        const memberRaw = localStorage.getItem('sakeena_member_profile');
        if (memberRaw) {
          try {
            const m = JSON.parse(memberRaw);
            resolvedProfile = {
              userId: m.memberId || resolvedProfile.userId,
              familyId: m.familyId || resolvedProfile.familyId,
              familyName: m.familyName || resolvedProfile.familyName,
              name: m.fullName || resolvedProfile.name,
              role: m.role || resolvedProfile.role,
            };
          } catch {
            // Abaikan
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && !isCancelled) {
          const { data: member } = await supabase
            .from('family_members')
            .select('id, family_id, full_name, role')
            .eq('id', user.id)
            .maybeSingle();

          if (member?.family_id) {
            resolvedProfile = {
              userId: member.id,
              familyId: member.family_id,
              name: member.full_name || resolvedProfile.name,
              role: member.role || resolvedProfile.role,
            };
          }
        }

        if (
          isCancelled ||
          !resolvedProfile.familyId ||
          resolvedProfile.familyId === 'local-family'
        ) {
          return;
        }

        setProfile((prev) => {
          const merged = { ...prev, ...resolvedProfile };
          localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(merged));
          return merged;
        });

        let derivedKey: CryptoKey | null = null;
        if (isWebCryptoSupported()) {
          try {
            const secret = getDeterministicFamilyPassphrase(
              resolvedProfile.familyId
            );
            derivedKey = await deriveFamilyAesKey(
              secret,
              resolvedProfile.familyId
            );
            if (!isCancelled) setAesKey(derivedKey);
          } catch (err) {
            console.error('[E2EE] Gagal menurunkan kunci AES:', err);
          }
        } else {
          showToast('Koneksi tidak aman (HTTP): enkripsi E2EE nonaktif.');
        }

        if (typeof window !== 'undefined' && 'Notification' in window) {
          let perm = Notification.permission;
          if (perm === 'default') {
            try {
              perm = await Notification.requestPermission();
            } catch {
              // Butuh interaksi tombol
            }
          }
          if (!isCancelled) setNotifPermission(perm);

          if (perm === 'granted') {
            const ok = await syncPushSubscriptionToSupabase({
              familyId: resolvedProfile.familyId,
              memberId: resolvedProfile.userId,
            });
            if (!isCancelled) setPushReady(ok);
          }
        }

        const decryptRow = async (row: FamilyMessage): Promise<FamilyMessage> => {
          const plain = await decryptMessageContent(row.content, derivedKey);
          return { ...row, content: plain };
        };

        if (navigator.onLine) {
          const cachedRaw = localStorage.getItem(LOCAL_MESSAGES_KEY);
          if (cachedRaw) {
            try {
              const parsed: FamilyMessage[] = JSON.parse(cachedRaw);
              const unsynced = parsed.filter((m) => m.pendingSync);
              for (const item of unsynced) {
                const payloadContent = derivedKey
                  ? await encryptMessageContent(item.content, derivedKey)
                  : item.content;

                const { error: flushErr } = await supabase
                  .from('family_messages')
                  .upsert(
                    {
                      id: item.id,
                      family_id: resolvedProfile.familyId,
                      sender_id: resolvedProfile.userId,
                      sender_name: resolvedProfile.name,
                      sender_role: resolvedProfile.role,
                      topic: item.topic,
                      content: payloadContent,
                      is_pinned: item.is_pinned,
                      created_at: item.created_at,
                    },
                    { onConflict: 'id' }
                  );

                if (!flushErr) {
                  await triggerFamilyChatPush({
                    family_id: resolvedProfile.familyId,
                    sender_id: resolvedProfile.userId,
                    sender_name: resolvedProfile.name,
                    topic: item.topic,
                    content: item.content,
                  });
                }
              }
            } catch (err) {
              console.error('Gagal flush pesan offline:', err);
            }
          }
        }

        const { data: remoteMsgs, error: fetchErr } = await supabase
          .from('family_messages')
          .select('*')
          .eq('family_id', resolvedProfile.familyId)
          .order('created_at', { ascending: false })
          .limit(100);

        if (fetchErr) {
          showToast(`Gagal memuat obrolan: ${fetchErr.message}`);
        } else if (remoteMsgs && !isCancelled) {
          const orderedRemote = (remoteMsgs as FamilyMessage[]).reverse();
          const decryptedList = await Promise.all(
            orderedRemote.map(decryptRow)
          );

          setMessages((prev) => {
            const remoteIds = new Set(decryptedList.map((m) => m.id));
            const preservedNewer = prev.filter((m) => !remoteIds.has(m.id));
            const merged = [...decryptedList, ...preservedNewer].sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime()
            );
            saveCompactLocalCache(merged);
            return merged;
          });
        }

        if (isCancelled) return;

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
                  saveCompactLocalCache(next);
                  return next;
                });

                if (incoming.sender_id !== resolvedProfile.userId) {
                  const previewText = getPreviewSummary(incoming.content);
                  showToast(`${incoming.sender_name}: ${previewText}`);
                  await notifyIncomingFamilyChat({
                    title: `${incoming.sender_name} • Sakeena`,
                    body: previewText,
                    tag: `sakeena-chat-${incoming.family_id}`,
                  });
                }
              } else if (payload.eventType === 'UPDATE') {
                const updated = await decryptRow(payload.new as FamilyMessage);
                setMessages((prev) => {
                  const next = prev.map((m) =>
                    m.id === updated.id ? { ...updated, pendingSync: false } : m
                  );
                  saveCompactLocalCache(next);
                  return next;
                });
              } else if (payload.eventType === 'DELETE') {
                const deletedId = (payload.old as { id?: string })?.id;
                if (deletedId) {
                  setMessages((prev) => {
                    const next = prev.filter((m) => m.id !== deletedId);
                    saveCompactLocalCache(next);
                    return next;
                  });
                }
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.error('Init chat error:', err);
      }
    };

    initChat();

    const handleVisibilityChange = () => {
      const currentProf = profileRef.current;
      if (
        document.visibilityState === 'visible' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        currentProf.familyId !== 'local-family'
      ) {
        syncPushSubscriptionToSupabase({
          familyId: currentProf.familyId,
          memberId: currentProf.userId,
        }).then(setPushReady);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [showToast]);

  useEffect(() => {
    if (!searchQuery) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, activeTopic, searchQuery]);

  const handleChatScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 240);
  };

  const scrollToBottom = () => {
    triggerHaptic(6);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  };

  const triggerReplyToMessage = useCallback((msg: FamilyMessage) => {
    triggerHaptic(8);
    setSelectedMessage(null);
    setEditingMessage(null);
    setReplyingTo(buildReplyReference(msg));
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 60);
  }, []);

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressedDataUrl = await compressChatImage(file, 520, 0.68);
      setPendingPhotoDataUrl(compressedDataUrl);
      setPendingPhotoCaption('');
    } catch {
      showToast('Gagal memproses foto');
    }
  };

  const handleSaveEditedMessage = async (newText: string) => {
    if (!editingMessage) return;
    triggerHaptic(10);
    const target = editingMessage;
    const nowIso = new Date().toISOString();
    const existingParsed = parseChatContent(target.content);

    const serializedUpdated = serializeChatPayload({
      text: newText,
      replyTo: existingParsed.replyTo || null,
    });

    setEditingMessage(null);
    setDraftText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const updatedList = messages.map((m) =>
      m.id === target.id
        ? {
            ...m,
            content: serializedUpdated,
            topic: composerTopic,
            updated_at: nowIso,
          }
        : m
    );
    persistMessages(updatedList);
    showToast('Pesan diperbarui');

    if (isOnline && profile.familyId !== 'local-family') {
      let activeKey = aesKey;
      if (!activeKey && isWebCryptoSupported()) {
        try {
          const secret = getDeterministicFamilyPassphrase(profile.familyId);
          activeKey = await deriveFamilyAesKey(secret, profile.familyId);
          setAesKey(activeKey);
        } catch (err) {
          console.error('[E2EE] Gagal menurunkan kunci AES:', err);
        }
      }

      const cipherContent = activeKey
        ? await encryptMessageContent(serializedUpdated, activeKey)
        : serializedUpdated;

      const { error } = await supabase
        .from('family_messages')
        .update({
          content: cipherContent,
          topic: composerTopic,
        })
        .eq('id', target.id);

      if (error) {
        showToast(`Gagal memperbarui di server: ${error.message}`);
      }
    }
  };

  const handleSendMessage = async (
    textOverride?: string,
    rawPayloadOverride?: string
  ) => {
    const rawText = (textOverride ?? draftText).trim();
    if (!rawPayloadOverride && !rawText) return;
    if (sending) return;

    if (editingMessage && !textOverride && !rawPayloadOverride) {
      await handleSaveEditedMessage(rawText);
      return;
    }

    triggerHaptic(10);
    const finalContent =
      rawPayloadOverride ??
      serializeChatPayload({
        text: rawText,
        replyTo: replyingTo,
      });

    setSending(true);
    setReplyingTo(null);
    if (!rawPayloadOverride) {
      setDraftText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const newMsg: FamilyMessage = {
      id: crypto.randomUUID(),
      family_id: profile.familyId,
      sender_id: profile.userId,
      sender_name: profile.name,
      sender_role: profile.role,
      topic: composerTopic,
      content: finalContent,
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
      let activeKey = aesKey;
      if (!activeKey && isWebCryptoSupported()) {
        try {
          const secret = getDeterministicFamilyPassphrase(newMsg.family_id);
          activeKey = await deriveFamilyAesKey(secret, newMsg.family_id);
          setAesKey(activeKey);
        } catch (err) {
          console.error('[E2EE] Gagal menurunkan kunci AES:', err);
        }
      }

      const cipherContent = activeKey
        ? await encryptMessageContent(newMsg.content, activeKey)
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
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.id === newMsg.id ? { ...m, pendingSync: true } : m
          );
          saveCompactLocalCache(next);
          return next;
        });
      } else {
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.id === newMsg.id ? { ...m, pendingSync: false } : m
          );
          saveCompactLocalCache(next);
          return next;
        });
        if (rawPayloadOverride) {
          showToast('Foto terenkripsi terkirim');
        }
        await triggerFamilyChatPush(newMsg);
      }
    }

    setSending(false);
  };

  const handleConfirmSendPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPhotoDataUrl) return;
    const serialized = serializeChatPayload({
      text: pendingPhotoCaption.trim(),
      imageDataUrl: pendingPhotoDataUrl,
      replyTo: replyingTo,
    });
    setPendingPhotoDataUrl(null);
    setPendingPhotoCaption('');
    await handleSendMessage(undefined, serialized);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    } else if (e.key === 'Escape') {
      if (editingMessage) cancelEditMessage();
      if (replyingTo) setReplyingTo(null);
    }
  };

  const handleTogglePin = async (msg: FamilyMessage) => {
    triggerHaptic(8);
    const nextPinned = !msg.is_pinned;
    const updatedList = messages.map((m) =>
      m.id === msg.id ? { ...m, is_pinned: nextPinned } : m
    );
    persistMessages(updatedList);
    setSelectedMessage(null);
    showToast(nextPinned ? 'Pesan disematkan di atas' : 'Semat pesan dilepas');

    if (isOnline && profile.familyId !== 'local-family') {
      await supabase
        .from('family_messages')
        .update({ is_pinned: nextPinned })
        .eq('id', msg.id);
    }
  };

  const startEditMessage = (msg: FamilyMessage) => {
    const parsed = parseChatContent(msg.content);
    if (parsed.isPhoto) {
      showToast('Pesan foto tidak dapat diedit teksnya');
      setSelectedMessage(null);
      return;
    }
    triggerHaptic(6);
    setSelectedMessage(null);
    setReplyingTo(null);
    setEditingMessage(msg);
    setComposerTopic(msg.topic);
    setDraftText(parsed.caption);
    setTimeout(() => {
      textareaRef.current?.focus();
      adjustTextareaHeight();
    }, 60);
  };

  const cancelEditMessage = () => {
    setEditingMessage(null);
    setDraftText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleDeleteMessage = async (msg: FamilyMessage) => {
    triggerHaptic(12);
    setSelectedMessage(null);
    if (editingMessage?.id === msg.id) {
      cancelEditMessage();
    }
    if (replyingTo?.id === msg.id) {
      setReplyingTo(null);
    }

    const updatedList = messages.filter((m) => m.id !== msg.id);
    persistMessages(updatedList);
    showToast('Pesan dihapus');

    if (isOnline && profile.familyId !== 'local-family') {
      const { error } = await supabase
        .from('family_messages')
        .delete()
        .eq('id', msg.id);

      if (error) {
        showToast(`Gagal menghapus di server: ${error.message}`);
      }
    }
  };

  const handleClearLocalChat = () => {
    triggerHaptic(12);
    setMessages([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LOCAL_MESSAGES_KEY);
    }
    setReplyingTo(null);
    setEditingMessage(null);
    setSelectedMessage(null);
    setClearModalOpen(false);
    showToast('Riwayat obrolan lokal dibersihkan');
  };

  const handleClearAllChat = async () => {
    triggerHaptic(16);
    setClearingChat(true);

    if (isOnline && profile.familyId !== 'local-family') {
      const { error } = await supabase
        .from('family_messages')
        .delete()
        .eq('family_id', profile.familyId);

      if (error) {
        showToast(`Gagal menghapus di cloud: ${error.message}`);
        setClearingChat(false);
        return;
      }
    }

    setMessages([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LOCAL_MESSAGES_KEY);
    }
    setReplyingTo(null);
    setEditingMessage(null);
    setSelectedMessage(null);
    setClearModalOpen(false);
    setClearingChat(false);
    showToast('Seluruh riwayat obrolan lokal & cloud dibersihkan');
  };

  const handleCopyMessage = async (msg: FamilyMessage) => {
    triggerHaptic(6);
    setSelectedMessage(null);
    const parsed = parseChatContent(msg.content);
    const textToCopy = parsed.caption || 'Foto terenkripsi';
    try {
      await navigator.clipboard.writeText(textToCopy);
      showToast('Teks pesan disalin');
    } catch {
      showToast('Gagal menyalin pesan');
    }
  };

  const handleJumpToMessageById = (
    targetId: string,
    targetTopic?: Exclude<ChatTopic, 'all'>
  ) => {
    triggerHaptic(6);
    if (targetTopic && activeTopic !== 'all' && activeTopic !== targetTopic) {
      setActiveTopic('all');
    } else if (!targetTopic && activeTopic !== 'all') {
      setActiveTopic('all');
    }

    setTimeout(() => {
      const targetEl = messageRefs.current[targetId];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedMsgId(targetId);
        setTimeout(() => {
          setHighlightedMsgId((curr) => (curr === targetId ? null : curr));
        }, 1800);
      } else {
        showToast('Pesan asli berada di riwayat lama atau telah dihapus');
      }
    }, 80);
  };

  const handleBubbleTouchStart = (
    e: React.TouchEvent<HTMLDivElement>,
    msg: FamilyMessage
  ) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }

    const touch = e.touches[0];
    touchGestureRef.current = {
      msg,
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: touch.clientX,
      isSwiping: false,
      vibrated: false,
    };

    longPressTimerRef.current = setTimeout(() => {
      if (!touchGestureRef.current.isSwiping) {
        triggerHaptic(22);
        setSelectedMessage(msg);
        touchGestureRef.current.msg = null;
      }
    }, 420);
  };

  const handleBubbleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchGestureRef.current;
    if (!state.msg) return;

    const touch = e.touches[0];
    const deltaX = touch.clientX - state.startX;
    const deltaY = Math.abs(touch.clientY - state.startY);

    if (!state.isSwiping && deltaY > 14) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      state.msg = null;
      return;
    }

    if (deltaX > 12 && deltaX > deltaY) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      state.isSwiping = true;
      const clampedX = Math.min(deltaX - 12, 74);
      setSwipingMsgId(state.msg.id);
      setSwipeOffsetX(clampedX);

      if (clampedX >= 52 && !state.vibrated) {
        state.vibrated = true;
        triggerHaptic(16);
      }
    }
  };

  const handleBubbleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    const state = touchGestureRef.current;
    if (state.isSwiping && state.msg && swipeOffsetX >= 52) {
      triggerReplyToMessage(state.msg);
    }

    setSwipingMsgId(null);
    setSwipeOffsetX(0);
    touchGestureRef.current = {
      msg: null,
      startX: 0,
      startY: 0,
      currentX: 0,
      isSwiping: false,
      vibrated: false,
    };
  };

  const handleEnableChatNotif = async () => {
    triggerHaptic(8);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser ini belum mendukung notifikasi');
      return;
    }

    if (Notification.permission === 'denied') {
      showToast(
        'Izin notifikasi diblokir. Aktifkan lewat Pengaturan Situs di browser.'
      );
      return;
    }

    const perm = await Notification.requestPermission();
    setNotifPermission(perm);

    if (perm === 'granted') {
      const synced = await syncPushSubscriptionToSupabase({
        familyId: profile.familyId,
        memberId: profile.userId,
        forceRefresh: true,
      });
      setPushReady(synced);

      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification('Notifikasi Obrolan Aktif • Sakeena', {
            body: synced
              ? 'Perangkat terdaftar untuk Background Push (notifikasi tetap masuk saat aplikasi ditutup atau HP terkunci).'
              : 'Notifikasi browser aktif untuk sesi obrolan ini.',
            icon: '/icons/icon-192x192.png',
            badge: '/icons/icon-192x192.png',
            tag: 'sakeena-notif-test',
            renotify: true,
            data: { url: '/obrolan' },
          } as NotificationOptions);
        } catch {
          // Fallback ke toast
        }
      }

      showToast(
        synced
          ? 'Background Push aktif — tetap masuk saat HP terkunci'
          : 'Izin notifikasi aktif'
      );
    } else {
      showToast('Izin notifikasi belum diaktifkan');
    }
  };

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.is_pinned),
    [messages]
  );

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (activeTopic !== 'all' && m.topic !== activeTopic) return false;
      if (q) {
        const preview = getPreviewSummary(m.content).toLowerCase();
        const sender = m.sender_name.toLowerCase();
        return preview.includes(q) || sender.includes(q);
      }
      return true;
    });
  }, [messages, activeTopic, searchQuery]);

  const latestPinned =
    pinnedMessages.length > 0
      ? pinnedMessages[pinnedMessages.length - 1]
      : null;

  const hasActiveModal = Boolean(
    selectedMessage || pendingPhotoDataUrl || lightboxPhoto || clearModalOpen
  );

  return (
    <div
      className={`fixed top-0 left-0 right-0 flex flex-col bg-[#EFEAE2] overflow-hidden antialiased transition-[bottom] duration-150 ${
        isInputFocused
          ? 'bottom-0 z-[900]'
          : `bottom-[calc(86px+env(safe-area-inset-bottom))] ${
              hasActiveModal ? 'z-[950]' : 'z-30'
            }`
      } md:top-4 md:bottom-4 md:left-[272px] md:right-6 lg:left-[304px] lg:right-8 md:z-20 md:rounded-[26px] md:border md:border-stone-200/80 md:shadow-sm`}
    >
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-16 right-4 md:right-8 z-[999] flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. APP BAR MODERN */}
      <header className="shrink-0 bg-gradient-to-r from-[#2F5249] via-[#3B665A] to-[#4D7C72] text-white shadow-xs z-20 pt-[env(safe-area-inset-top)] md:pt-0">
        {searchOpen ? (
          <div className="flex items-center gap-2 px-3 sm:px-5 py-2.5">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Tutup pencarian"
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white shrink-0 cursor-pointer"
            >
              <ArrowLeft size={18} weight="bold" />
            </button>
            <div className="flex-1 flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 border border-white/15">
              <MagnifyingGlass size={15} weight="bold" className="text-white/80" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pesan atau nama pengirim..."
                className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-white/70 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-white/80 hover:text-white cursor-pointer"
                >
                  <X size={14} weight="bold" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/beranda"
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors shrink-0 md:hidden"
                aria-label="Kembali ke Beranda"
              >
                <ArrowLeft size={18} weight="bold" />
              </Link>

              <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/15 border border-white/20 text-emerald-100 shrink-0">
                <Users size={18} weight="duotone" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm sm:text-base font-bold text-white truncate">
                    Obrolan Keluarga
                  </h1>
                  <span
                    title="Terenkripsi End-to-End"
                    className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-100 shrink-0"
                  >
                    <LockSimple size={9} weight="fill" />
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
                      ? pushReady
                        ? 'Online • Push Aktif'
                        : 'Online'
                      : 'Offline'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-semibold text-white/90 mr-0.5"
                title={isOnline ? 'Terhubung ke server' : 'Mode offline'}
              >
                {isOnline ? (
                  <WifiHigh size={13} weight="bold" className="text-emerald-200" />
                ) : (
                  <WifiSlash size={13} weight="bold" className="text-amber-200" />
                )}
                <span>{isOnline ? 'Tersambung' : 'Offline'}</span>
              </span>

              {/* Desktop: tampilkan ikon Search & Bersihkan langsung */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setSearchOpen(true);
                  setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                title="Cari pesan"
                aria-label="Cari pesan"
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <MagnifyingGlass size={17} weight="bold" />
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setClearModalOpen(true);
                }}
                title="Bersihkan riwayat obrolan"
                aria-label="Bersihkan riwayat obrolan"
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <Broom size={17} weight="bold" />
              </button>

              <button
                type="button"
                onClick={handleEnableChatNotif}
                title={
                  pushReady
                    ? 'Background Push Aktif (Ketuk untuk perbarui)'
                    : 'Aktifkan notifikasi saat aplikasi ditutup'
                }
                className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                {notifPermission === 'denied' ? (
                  <BellSlash size={17} weight="bold" className="text-amber-200" />
                ) : (
                  <Bell size={17} weight="bold" />
                )}
                <span
                  className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-[#3B665A] ${
                    pushReady ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
              </button>

              {/* Mobile: gabungkan Search & Bersihkan Obrolan dalam menu titik 3 */}
              <div ref={headerMenuRef} className="relative sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setHeaderMenuOpen((prev) => !prev);
                  }}
                  title="Menu lainnya"
                  aria-label="Menu lainnya"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 text-white transition-colors cursor-pointer"
                >
                  <DotsThreeVertical size={20} weight="bold" />
                </button>

                {headerMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-white text-stone-800 shadow-xl border border-stone-200/80 py-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setHeaderMenuOpen(false);
                        setSearchOpen(true);
                        setTimeout(() => searchInputRef.current?.focus(), 60);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      <MagnifyingGlass
                        size={16}
                        weight="bold"
                        className="text-[#3B665A] shrink-0"
                      />
                      <span>Cari Pesan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        setHeaderMenuOpen(false);
                        setClearModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Broom size={16} weight="bold" className="shrink-0" />
                      <span>Bersihkan Obrolan</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Bar Filter Saluran Topik */}
        <div className="flex items-center gap-1.5 overflow-x-auto px-3 sm:px-5 pb-2 pt-0.5 no-scrollbar">
          {TOPIC_OPTIONS.map((t) => {
            const active = activeTopic === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActiveTopic(t.key);
                }}
                className={`rounded-full px-3.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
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

      {/* Banner Pesan Disematkan */}
      {latestPinned && (
        <div className="shrink-0 bg-[#F8FAF9] border-b border-stone-200/80 px-4 py-1.5 flex items-center justify-between gap-3 z-10">
          <button
            type="button"
            onClick={() =>
              handleJumpToMessageById(latestPinned.id, latestPinned.topic)
            }
            title="Ketuk untuk menuju pesan yang disematkan"
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left border-l-2 border-[#3B665A] pl-2.5 hover:bg-[#EFF5F2] rounded-r-lg py-0.5 transition-colors cursor-pointer"
          >
            <PushPin size={14} weight="fill" className="text-[#3B665A] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold text-[#2F5249]">
                Disematkan • {latestPinned.sender_name}
                {pinnedMessages.length > 1
                  ? ` (+${pinnedMessages.length - 1} lainnya)`
                  : ''}
              </p>
              <p className="text-xs text-stone-700 truncate">
                {getPreviewSummary(latestPinned.content)}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleTogglePin(latestPinned)}
            title="Lepas sematan"
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-200/60 hover:text-stone-700 shrink-0 cursor-pointer"
          >
            <X size={14} weight="bold" />
          </button>
        </div>
      )}

      {/* 2. KANVAS PESAN BERGULIR */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollContainerRef}
          onScroll={handleChatScroll}
          className="h-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-3 space-y-1.5"
          style={{
            backgroundImage:
              'radial-gradient(rgba(59, 102, 90, 0.07) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          {!searchQuery && (
            <div className="flex justify-center mb-2.5">
              <div className="max-w-sm rounded-2xl bg-[#FFFDF7]/95 border border-amber-200/60 px-3.5 py-2 text-center shadow-2xs">
                <p className="text-[11px] text-stone-600 leading-relaxed flex items-center justify-center gap-1.5">
                  <LockSimple
                    size={12}
                    weight="fill"
                    className="text-[#3B665A] shrink-0"
                  />
                  <span>
                    Teks & foto dienkripsi end-to-end. Geser kanan untuk balas,
                    tekan lama untuk opsi.
                  </span>
                </p>
              </div>
            </div>
          )}

          {visibleMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4">
              <div className="rounded-3xl bg-white/90 border border-stone-200/70 p-6 max-w-xs shadow-2xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] mx-auto mb-3">
                  <ChatCircleDots size={24} weight="duotone" />
                </div>
                <p className="text-sm font-bold text-stone-800">
                  {searchQuery
                    ? 'Pesan tidak ditemukan'
                    : 'Belum ada pesan di saluran ini'}
                </p>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  {searchQuery
                    ? `Tidak ada pesan yang cocok dengan "${searchQuery}".`
                    : 'Kirim sapaan hangat, foto terenkripsi, atau koordinasi jadwal keluarga.'}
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
              const isHighlighted = highlightedMsgId === msg.id;
              const parsedContent = parseChatContent(msg.content);

              const isThisSwiping = swipingMsgId === msg.id;
              const currentTranslateX = isThisSwiping ? swipeOffsetX : 0;
              const swipeReady = isThisSwiping && swipeOffsetX >= 52;

              return (
                <div
                  key={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  className={`relative rounded-2xl transition-colors duration-500 ${
                    isHighlighted ? 'bg-[#3B665A]/15 py-1 px-1 -mx-1' : ''
                  }`}
                >
                  {showDateHeader && (
                    <div className="flex justify-center my-2.5">
                      <span className="rounded-full bg-white/90 border border-stone-200/70 px-3 py-1 text-[11px] font-bold text-stone-600 shadow-2xs">
                        {formatChatDayLabel(msg.created_at)}
                      </span>
                    </div>
                  )}

                  {isThisSwiping && currentTranslateX > 6 && (
                    <div
                      style={{
                        opacity: Math.min(currentTranslateX / 45, 1),
                        transform: `translateY(-50%) scale(${
                          swipeReady ? 1.15 : 0.9
                        })`,
                      }}
                      className={`pointer-events-none absolute left-1.5 top-1/2 flex h-7 w-7 items-center justify-center rounded-full shadow-xs transition-colors ${
                        swipeReady
                          ? 'bg-[#3B665A] text-white'
                          : 'bg-white/90 text-[#3B665A]'
                      }`}
                    >
                      <ArrowBendUpLeft size={14} weight="bold" />
                    </div>
                  )}

                  <div
                    style={{
                      transform:
                        currentTranslateX > 0
                          ? `translateX(${currentTranslateX}px)`
                          : undefined,
                      transition: isThisSwiping
                        ? 'none'
                        : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className={`flex items-end gap-2 ${
                      isMine ? 'justify-end' : 'justify-start'
                    } ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}
                  >
                    {!isMine && (
                      <div className="w-7 shrink-0">
                        {isLastInGroup && (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3B665A] text-[11px] font-bold text-white shadow-2xs">
                            {msg.sender_name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      onTouchStart={(e) => handleBubbleTouchStart(e, msg)}
                      onTouchMove={handleBubbleTouchMove}
                      onTouchEnd={handleBubbleTouchEnd}
                      onTouchCancel={handleBubbleTouchEnd}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setSelectedMessage(msg);
                      }}
                      className={`group relative max-w-[82%] sm:max-w-[68%] px-3 py-2 shadow-[0_1px_1px_rgba(0,0,0,0.06)] select-none sm:select-text ${
                        isMine
                          ? `bg-[#D9EDE6] text-stone-800 rounded-2xl ${
                              isFirstInGroup ? 'rounded-tr-sm' : ''
                            } ${isLastInGroup ? 'rounded-br-sm' : ''}`
                          : `bg-white text-stone-800 rounded-2xl ${
                              isFirstInGroup ? 'rounded-tl-sm' : ''
                            } ${isLastInGroup ? 'rounded-bl-sm' : ''}`
                      }`}
                    >
                      {isFirstInGroup ? (
                        <div className="flex items-center justify-between gap-3 mb-1">
                          {!isMine ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`text-xs font-bold truncate ${getSenderAccent(
                                  msg.sender_id
                                )}`}
                              >
                                {msg.sender_name}
                              </span>
                              <span className="text-[10px] text-stone-400 shrink-0">
                                • {formatRoleBadge(msg.sender_role, profile.role)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold text-[#2F5249]/80">
                              #{topicShort}
                            </span>
                          )}

                          <div className="flex items-center gap-1 shrink-0">
                            {!isMine && msg.topic !== 'umum' && (
                              <span className="text-[10px] font-semibold text-stone-400">
                                #{topicShort}
                              </span>
                            )}

                            {msg.is_pinned && (
                              <PushPin
                                size={12}
                                weight="fill"
                                className="text-[#3B665A]"
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => triggerReplyToMessage(msg)}
                              aria-label="Balas pesan"
                              title="Balas pesan"
                              className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 p-0.5 rounded-full text-stone-400 hover:text-[#3B665A] hover:bg-black/5 transition-all cursor-pointer"
                            >
                              <ArrowBendUpLeft size={13} weight="bold" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedMessage(msg)}
                              aria-label="Opsi pesan"
                              className="p-0.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-black/5 transition-colors cursor-pointer"
                            >
                              <DotsThreeVertical size={14} weight="bold" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-full bg-white/90 px-1 py-0.5 shadow-2xs transition-opacity">
                          <button
                            type="button"
                            onClick={() => triggerReplyToMessage(msg)}
                            aria-label="Balas pesan"
                            className="p-0.5 text-stone-500 hover:text-[#3B665A] cursor-pointer"
                          >
                            <ArrowBendUpLeft size={12} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedMessage(msg)}
                            aria-label="Opsi pesan"
                            className="p-0.5 text-stone-500 hover:text-stone-800 cursor-pointer"
                          >
                            <DotsThreeVertical size={12} weight="bold" />
                          </button>
                        </div>
                      )}

                      {parsedContent.replyTo && (
                        <button
                          type="button"
                          onClick={() =>
                            handleJumpToMessageById(parsedContent.replyTo!.id)
                          }
                          className={`w-full text-left mb-1.5 rounded-xl px-2.5 py-1.5 border-l-3 border-[#3B665A] transition-colors cursor-pointer ${
                            isMine
                              ? 'bg-[#C8E3D9]/80 hover:bg-[#BFE0D4]'
                              : 'bg-[#F4F2ED] hover:bg-[#EAE7DF]'
                          }`}
                        >
                          <p className="text-[10.5px] font-bold text-[#2F5249] truncate">
                            {parsedContent.replyTo.senderName}
                          </p>
                          <p className="text-[11px] text-stone-600 line-clamp-2 leading-snug">
                            {parsedContent.replyTo.snippet}
                          </p>
                        </button>
                      )}

                      {parsedContent.isPhoto && parsedContent.imageUrl ? (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxPhoto({
                                imageUrl: parsedContent.imageUrl!,
                                caption: parsedContent.caption,
                                senderName: msg.sender_name,
                                dateTime: formatFullChatDateTime(msg.created_at),
                              })
                            }
                            className="group/photo relative block w-full max-w-[240px] sm:max-w-[270px] overflow-hidden rounded-xl bg-stone-200/70 cursor-pointer"
                          >
                            <img
                              src={parsedContent.imageUrl}
                              alt={parsedContent.caption || 'Foto terenkripsi'}
                              className="w-full max-h-60 object-cover transition-transform duration-200 group-hover/photo:scale-[1.02]"
                            />
                            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-xs px-2 py-0.5 text-[9.5px] font-semibold text-white">
                              <LockSimple
                                size={9}
                                weight="fill"
                                className="text-emerald-300"
                              />
                              <span>E2EE</span>
                            </span>
                            <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white">
                              <MagnifyingGlassPlus size={12} weight="bold" />
                            </span>
                          </button>

                          <div className="text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {parsedContent.caption && (
                              <span>{parsedContent.caption}</span>
                            )}
                            <span className="inline-flex items-center gap-1 float-right ml-2.5 mt-1 text-[10px] text-stone-500/90 select-none tabular-nums">
                              {msg.is_pinned && !isFirstInGroup && (
                                <PushPin
                                  size={10}
                                  weight="fill"
                                  className="text-[#3B665A]"
                                />
                              )}
                              <span>{formatChatTime(msg.created_at)}</span>
                              {isMine &&
                                (msg.pendingSync ? (
                                  <Clock
                                    size={12}
                                    weight="bold"
                                    className="text-amber-600"
                                  />
                                ) : (
                                  <Checks
                                    size={14}
                                    weight="bold"
                                    className="text-[#2E7D6B]"
                                  />
                                ))}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                          <span>{parsedContent.caption}</span>
                          <span className="inline-flex items-center gap-1 float-right ml-2.5 mt-1.5 text-[10px] text-stone-500/90 select-none tabular-nums">
                            {msg.is_pinned && !isFirstInGroup && (
                              <PushPin
                                size={10}
                                weight="fill"
                                className="text-[#3B665A]"
                              />
                            )}
                            {msg.updated_at && (
                              <span className="italic text-[9.5px]">diedit</span>
                            )}
                            <span>{formatChatTime(msg.created_at)}</span>
                            {isMine &&
                              (msg.pendingSync ? (
                                <Clock
                                  size={12}
                                  weight="bold"
                                  className="text-amber-600"
                                />
                              ) : (
                                <Checks
                                  size={14}
                                  weight="bold"
                                  className="text-[#2E7D6B]"
                                />
                              ))}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Tombol Floating Scroll to Bottom */}
        {showScrollBottom && (
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Ke pesan terbaru"
            className="absolute bottom-3 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2F5249] shadow-md border border-stone-200/80 hover:bg-[#F3F7F5] transition-all cursor-pointer active:scale-95"
          >
            <CaretDown size={18} weight="bold" />
          </button>
        )}
      </div>

      {/* 3. COMPOSER BAR RINGKAS */}
      <div className="shrink-0 bg-[#EFEAE2] px-2.5 sm:px-4 pt-1.5 pb-2 space-y-1.5 border-t border-stone-300/40">
        {replyingTo && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/95 border border-[#3B665A]/30 px-3.5 py-1.5 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0 border-l-3 border-[#3B665A] pl-2.5">
              <ArrowBendUpLeft
                size={14}
                weight="bold"
                className="text-[#3B665A] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#2F5249] truncate">
                  Membalas {replyingTo.senderName}
                </p>
                <p className="text-xs text-stone-500 truncate">
                  {replyingTo.snippet}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Batal membalas"
              className="p-1 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer shrink-0"
            >
              <X size={15} weight="bold" />
            </button>
          </div>
        )}

        {editingMessage && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/95 border border-[#3B665A]/30 px-3.5 py-1.5 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0 border-l-3 border-[#3B665A] pl-2.5">
              <PencilSimple
                size={14}
                weight="bold"
                className="text-[#3B665A] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#2F5249]">
                  Mengedit pesan
                </p>
                <p className="text-xs text-stone-500 truncate">
                  {parseChatContent(editingMessage.content).caption}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={cancelEditMessage}
              className="p-1 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer shrink-0"
            >
              <X size={15} weight="bold" />
            </button>
          </div>
        )}

        {!isInputFocused && !editingMessage && !replyingTo && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-0.5">
            <Sparkle size={14} weight="fill" className="text-[#3B665A] shrink-0" />
            {QUICK_REPLIES.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => handleSendMessage(qr)}
                className="rounded-full bg-white/95 hover:bg-white border border-stone-200/80 px-3 py-1 text-[11px] font-semibold text-stone-700 whitespace-nowrap shadow-2xs transition-colors cursor-pointer"
              >
                {qr}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-end gap-1.5 sm:gap-2"
        >
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handleSelectPhoto}
            className="hidden"
          />

          <div className="flex-1 flex items-end gap-1.5 rounded-[24px] bg-white px-2.5 sm:px-3 py-1.5 shadow-2xs border border-stone-200/75 min-w-0">
            <div className="flex items-center gap-0.5 bg-[#F4F2ED] rounded-full px-2.5 py-1 mb-0.5 shrink-0">
              <Hash size={12} weight="bold" className="text-[#3B665A]" />
              <select
                value={composerTopic}
                onChange={(e) =>
                  setComposerTopic(e.target.value as Exclude<ChatTopic, 'all'>)
                }
                aria-label="Pilih topik pesan"
                className="bg-transparent text-[11px] font-semibold text-stone-700 focus:outline-none cursor-pointer"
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
              onFocus={() => {
                setIsInputFocused(true);
                setTimeout(() => {
                  bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
                }, 120);
              }}
              onBlur={() => {
                setTimeout(() => setIsInputFocused(false), 120);
              }}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setDraftText(e.target.value);
                adjustTextareaHeight();
              }}
              placeholder={
                editingMessage
                  ? 'Edit pesan...'
                  : replyingTo
                  ? `Balas ${replyingTo.senderName}...`
                  : 'Ketik pesan...'
              }
              className="flex-1 min-w-0 resize-none bg-transparent py-1.5 px-1 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none max-h-24 leading-snug"
            />

            {!editingMessage && (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                title="Kirim foto terenkripsi"
                aria-label="Kirim foto terenkripsi"
                className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-[#EBF3EF] hover:text-[#3B665A] transition-colors cursor-pointer shrink-0 mb-0.5"
              >
                <ImageIcon size={18} weight="duotone" />
              </button>
            )}
          </div>

          <button
            type="submit"
            onMouseDown={(e) => e.preventDefault()}
            disabled={!draftText.trim() || sending}
            aria-label={editingMessage ? 'Simpan perubahan' : 'Kirim pesan'}
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-[#3B665A] hover:bg-[#31554B] text-white shadow-sm disabled:opacity-45 transition-all cursor-pointer shrink-0 active:scale-95"
          >
            {editingMessage ? (
              <Check size={18} weight="bold" />
            ) : (
              <PaperPlaneRight size={17} weight="fill" />
            )}
          </button>
        </form>
      </div>

      {/* 4. MODAL PRATINJAU KIRIM FOTO TERENKRIPSI */}
      {pendingPhotoDataUrl && (
        <div
          onClick={() => setPendingPhotoDataUrl(null)}
          style={{
            paddingBottom:
              keyboardOffset > 0 ? `${keyboardOffset + 8}px` : undefined,
          }}
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-stone-950/65 backdrop-blur-xs p-2.5 sm:p-4 md:pl-[264px] lg:pl-[296px] pb-[calc(1rem+env(safe-area-inset-bottom))] transition-[padding] duration-150"
        >
          <form
            onSubmit={handleConfirmSendPhoto}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-3.5 sm:p-4 shadow-2xl border border-stone-200 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2F5249]">
                <LockSimple size={14} weight="fill" className="text-[#3B665A]" />
                <span>
                  {replyingTo
                    ? `Kirim Foto Membalas ${replyingTo.senderName}`
                    : 'Kirim Foto Terenkripsi (E2EE)'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setPendingPhotoDataUrl(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div
              className={`overflow-hidden rounded-2xl bg-stone-100 border border-stone-200/80 flex items-center justify-center transition-all ${
                keyboardOffset > 0
                  ? 'max-h-[30dvh]'
                  : 'max-h-[46dvh] sm:max-h-64'
              }`}
            >
              <img
                src={pendingPhotoDataUrl}
                alt="Pratinjau foto"
                className={`w-full object-contain ${
                  keyboardOffset > 0
                    ? 'max-h-[30dvh]'
                    : 'max-h-[46dvh] sm:max-h-64'
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={pendingPhotoCaption}
                onChange={(e) => setPendingPhotoCaption(e.target.value)}
                placeholder="Tambah keterangan foto (opsional)..."
                className="flex-1 rounded-full border border-stone-200 bg-[#F8F7F4] px-4 py-2 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-[#3B665A]"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0 active:scale-95"
              >
                <PaperPlaneRight size={13} weight="fill" />
                <span>Kirim</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. LIGHTBOX PERBESAR FOTO DI OBROLAN */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-stone-950/85 backdrop-blur-xs p-4 md:pl-[264px] lg:pl-[296px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white overflow-hidden shadow-2xl border border-stone-200"
          >
            <div className="relative bg-stone-900 max-h-[65vh] flex items-center justify-center">
              <img
                src={lightboxPhoto.imageUrl}
                alt={lightboxPhoto.caption || 'Foto keluarga'}
                className="w-full max-h-[65vh] object-contain"
              />
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="absolute top-3 right-3 rounded-full bg-black/55 p-2 text-white hover:bg-black/75 cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#2F5249]">
                  {lightboxPhoto.senderName} • {lightboxPhoto.dateTime}
                </p>
                {lightboxPhoto.caption && (
                  <p className="text-xs text-stone-700 mt-0.5">
                    {lightboxPhoto.caption}
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] px-2.5 py-1 text-[10px] font-bold text-[#2F5249] shrink-0">
                <LockSimple size={11} weight="fill" />
                <span>Terenkripsi E2EE</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 6. ACTION SHEET LONG-PRESS PESAN */}
      {selectedMessage && (
        <div
          onClick={() => setSelectedMessage(null)}
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4 md:pl-[264px] lg:pl-[296px] pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:pb-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-4 shadow-xl border border-stone-200 space-y-2.5"
          >
            <div className="rounded-2xl bg-[#F5F3EE] px-3.5 py-2.5 border-l-3 border-[#3B665A]">
              <p className="text-[11px] font-bold text-[#2F5249]">
                {selectedMessage.sender_name} •{' '}
                {formatChatTime(selectedMessage.created_at)}
              </p>
              <p className="text-xs text-stone-700 line-clamp-2 mt-0.5">
                {getPreviewSummary(selectedMessage.content)}
              </p>
            </div>

            <div className="divide-y divide-stone-100">
              <button
                type="button"
                onClick={() => triggerReplyToMessage(selectedMessage)}
                className="w-full flex items-center gap-3 px-2 py-2.5 text-left text-sm font-semibold text-stone-800 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer"
              >
                <ArrowBendUpLeft size={16} weight="bold" className="text-[#3B665A]" />
                <span>Balas Pesan</span>
              </button>

              <button
                type="button"
                onClick={() => handleTogglePin(selectedMessage)}
                className="w-full flex items-center gap-3 px-2 py-2.5 text-left text-sm font-semibold text-stone-800 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer"
              >
                {selectedMessage.is_pinned ? (
                  <>
                    <PushPinSlash size={16} weight="bold" className="text-[#3B665A]" />
                    <span>Lepas Sematan Pesan</span>
                  </>
                ) : (
                  <>
                    <PushPin size={16} weight="fill" className="text-[#3B665A]" />
                    <span>Sematkan di Atas</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopyMessage(selectedMessage)}
                className="w-full flex items-center gap-3 px-2 py-2.5 text-left text-sm font-semibold text-stone-800 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer"
              >
                <Copy size={16} weight="bold" className="text-stone-500" />
                <span>Salin Teks</span>
              </button>

              {selectedMessage.sender_id === profile.userId && (
                <>
                  {!parseChatContent(selectedMessage.content).isPhoto && (
                    <button
                      type="button"
                      onClick={() => startEditMessage(selectedMessage)}
                      className="w-full flex items-center gap-3 px-2 py-2.5 text-left text-sm font-semibold text-stone-800 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <PencilSimple size={16} weight="bold" className="text-stone-600" />
                      <span>Edit Pesan</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteMessage(selectedMessage)}
                    className="w-full flex items-center gap-3 px-2 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash size={16} weight="bold" />
                    <span>Hapus Pesan</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedMessage(null)}
              className="w-full rounded-full bg-[#F3F1EC] hover:bg-stone-200/70 py-2.5 text-xs font-bold text-stone-700 transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* 7. MODAL BERSIHKAN RIWAYAT OBROLAN */}
      {clearModalOpen && (
        <div
          onClick={() => !clearingChat && setClearModalOpen(false)}
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4 md:pl-[264px] lg:pl-[296px] pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:pb-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl border border-stone-200 space-y-3"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 shrink-0">
                <Broom size={20} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-800">
                  Bersihkan Riwayat Obrolan
                </h2>
                <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                  Pilih apakah Anda ingin membersihkan cache di perangkat ini
                  saja atau menghapus seluruh pesan di cloud (Supabase).
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={clearingChat}
                onClick={handleClearLocalChat}
                className="w-full rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 py-2.5 px-4 text-xs font-bold text-stone-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                Hapus Cache Lokal Saja
              </button>

              <button
                type="button"
                disabled={clearingChat}
                onClick={handleClearAllChat}
                className="w-full rounded-2xl bg-rose-600 hover:bg-rose-700 py-2.5 px-4 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Trash size={14} weight="bold" />
                <span>
                  {clearingChat
                    ? 'Menghapus...'
                    : 'Hapus Semua (Lokal & Cloud)'}
                </span>
              </button>

              <button
                type="button"
                disabled={clearingChat}
                onClick={() => setClearModalOpen(false)}
                className="w-full rounded-full py-2 text-xs font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}