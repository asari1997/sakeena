// src/components/game/voiceHelper.ts

let currentVoiceAudio: HTMLAudioElement | null = null;

export function stopGameVoice() {
  if (currentVoiceAudio) {
    currentVoiceAudio.onended = null;
    currentVoiceAudio.onerror = null;
    currentVoiceAudio.pause();
    currentVoiceAudio.currentTime = 0;
    currentVoiceAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Memutar vokal Bahasa Indonesia yang natural:
 * 1. Mencoba memutar file MP3 custom di /audio/game/{audioKey}.mp3
 * 2. Jika file belum ada/gagal dimuat, otomatis fallback ke SpeechSynthesis id-ID
 */
export function speakIndonesianVoice(
  fallbackText: string,
  audioKey?: string,
  options?: { rate?: number; pitch?: number; onEnd?: () => void }
) {
  if (typeof window === 'undefined') return;
  stopGameVoice();

  const playFallbackTTS = () => {
    if (!('speechSynthesis' in window)) {
      options?.onEnd?.();
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    // Prioritaskan suara Google Bahasa Indonesia / Microsoft Gadis jika tersedia di browser
    const idVoice =
      voices.find(
        (v) =>
          v.lang.toLowerCase().includes('id') &&
          (v.name.toLowerCase().includes('google') ||
            v.name.toLowerCase().includes('gadis') ||
            v.name.toLowerCase().includes('natural'))
      ) || voices.find((v) => v.lang.toLowerCase().startsWith('id'));

    const utterance = new SpeechSynthesisUtterance(fallbackText);
    if (idVoice) {
      utterance.voice = idVoice;
      utterance.lang = idVoice.lang;
    } else {
      utterance.lang = 'id-ID';
    }
    utterance.rate = options?.rate ?? 0.94;
    utterance.pitch = options?.pitch ?? 1.08;
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();
    window.speechSynthesis.speak(utterance);
  };

  if (audioKey) {
    const audio = new Audio(`/audio/game/${audioKey}.mp3`);
    currentVoiceAudio = audio;

    audio.onended = () => {
      currentVoiceAudio = null;
      options?.onEnd?.();
    };
    audio.onerror = () => {
      currentVoiceAudio = null;
      playFallbackTTS();
    };

    audio.play().catch(() => {
      currentVoiceAudio = null;
      playFallbackTTS();
    });
    return;
  }

  playFallbackTTS();
}