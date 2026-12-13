// src/lib/audio/sakeenaVoice.ts

export type AudioCategory = 'game' | 'mengaji' | 'english' | 'storybook';

interface PlayVoiceOptions {
  category: AudioCategory;
  audioKey?: string;
  fallbackText?: string;
  fallbackLang?: 'id-ID' | 'ar-SA' | 'en-US';
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
}

let activeAudio: HTMLAudioElement | null = null;
const cacheMap = new Map<string, HTMLAudioElement>();
const missingSet = new Set<string>();

export function stopSakeenaVoice() {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function preloadSakeenaVoices(
  items: Array<{ category: AudioCategory; key: string }>
) {
  if (typeof window === 'undefined') return;
  for (const { category, key } of items) {
    const cacheId = `${category}/${key}`;
    if (cacheMap.has(cacheId) || missingSet.has(cacheId)) continue;

    const audio = new Audio(`/audio/${cacheId}.mp3`);
    audio.preload = 'auto';
    audio.onerror = () => {
      missingSet.add(cacheId);
      cacheMap.delete(cacheId);
    };
    cacheMap.set(cacheId, audio);
  }
}

export function playSakeenaVoice({
  category,
  audioKey,
  fallbackText,
  fallbackLang = 'id-ID',
  rate = 0.92,
  pitch = 1.05,
  onEnd,
}: PlayVoiceOptions) {
  if (typeof window === 'undefined') return;
  stopSakeenaVoice();

  const playBrowserFallback = () => {
    if (!fallbackText || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(fallbackLang.slice(0, 2).toLowerCase())
    );

    const utterance = new SpeechSynthesisUtterance(fallbackText);
    utterance.lang = matchedVoice?.lang || fallbackLang;
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  };

  if (audioKey) {
    const cacheId = `${category}/${audioKey}`;
    if (!missingSet.has(cacheId)) {
      let audio = cacheMap.get(cacheId);
      if (!audio) {
        audio = new Audio(`/audio/${cacheId}.mp3`);
        cacheMap.set(cacheId, audio);
      }

      audio.currentTime = 0;
      activeAudio = audio;

      audio.onended = () => {
        activeAudio = null;
        onEnd?.();
      };
      audio.onerror = () => {
        missingSet.add(cacheId);
        cacheMap.delete(cacheId);
        activeAudio = null;
        playBrowserFallback();
      };

      audio.play().catch(() => {
        activeAudio = null;
        playBrowserFallback();
      });
      return;
    }
  }

  playBrowserFallback();
}