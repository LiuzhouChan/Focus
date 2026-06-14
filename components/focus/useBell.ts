'use client';

import { useEffect, useRef } from 'react';

const BELL_URL = '/sounds/bell.mp3';

/**
 * Imperatively plays the completion bell once.
 * Returns a function to trigger playback (call only after user interaction).
 */
export function useBell() {
  const elRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = new Audio(BELL_URL);
    el.preload = 'auto';
    el.volume = 0.7;
    elRef.current = el;
    return () => {
      el.pause();
      elRef.current = null;
    };
  }, []);

  return () => {
    const el = elRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play().catch(() => {
      /* autoplay blocked or asset missing — silent fail */
    });
  };
}
