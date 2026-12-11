'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

export interface GameSfx {
  flip: () => void;
  match: () => void;
  miss: () => void;
  dice: () => void;
  step: () => void;
  ladder: () => void;
  slide: () => void;
  win: () => void;
}

export function useGameSound() {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const ctxRef = useRef<AudioContext | null>(null);

  const getContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        ctxRef.current = new AudioCtx();
      }
    }
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.12,
      type: OscillatorType = 'sine',
      delay = 0,
      gainVal = 0.12
    ) => {
      if (!soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    [soundEnabled, getContext]
  );

  const sfx: GameSfx = useMemo(
    () => ({
      flip: () => playTone(520, 0.08, 'triangle', 0, 0.1),
      match: () => {
        playTone(587.33, 0.12, 'sine', 0, 0.14);
        playTone(880, 0.18, 'sine', 0.08, 0.14);
      },
      miss: () => {
        playTone(260, 0.12, 'triangle', 0, 0.08);
        playTone(210, 0.15, 'triangle', 0.08, 0.08);
      },
      dice: () => playTone(380 + Math.random() * 240, 0.05, 'square', 0, 0.05),
      step: () => playTone(460, 0.07, 'sine', 0, 0.09),
      ladder: () => {
        [440, 554.37, 659.25, 880].forEach((f, i) =>
          playTone(f, 0.14, 'triangle', i * 0.07, 0.13)
        );
      },
      slide: () => {
        [520, 420, 320, 220].forEach((f, i) =>
          playTone(f, 0.13, 'sawtooth', i * 0.06, 0.06)
        );
      },
      win: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          playTone(f, 0.22, 'triangle', i * 0.1, 0.16)
        );
      },
    }),
    [playTone]
  );

  return { soundEnabled, setSoundEnabled, sfx };
}