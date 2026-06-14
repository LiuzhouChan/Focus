'use client';

import { useEffect, useRef } from 'react';

const TARGET_VOLUME = 0.55;
const FADE_MS = 800;

interface SceneAudioProps {
  audioUrl: string;
  /** Whether the user has already interacted with the page; autoplay only kicks in once true. */
  unlocked: boolean;
}

export function SceneAudio({ audioUrl, unlocked }: SceneAudioProps) {
  const elRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!unlocked) return;
    const el = elRef.current;
    if (!el) return;

    el.volume = 0;
    void el.play().catch(() => {
      // Autoplay might still fail; user can manually unmute via OS controls.
    });
    fadeTo(el, TARGET_VOLUME, FADE_MS, fadeTimerRef);

    return () => {
      if (fadeTimerRef.current !== null) {
        clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      // Fade out, then pause.
      const node = el;
      const start = node.volume;
      const steps = 16;
      const stepMs = FADE_MS / steps;
      let i = 0;
      const id = window.setInterval(() => {
        i += 1;
        node.volume = Math.max(0, start * (1 - i / steps));
        if (i >= steps) {
          window.clearInterval(id);
          node.pause();
        }
      }, stepMs);
    };
  }, [audioUrl, unlocked]);

  return (
    <audio
      ref={elRef}
      src={audioUrl}
      loop
      preload="auto"
      className="hidden"
    />
  );
}

function fadeTo(
  el: HTMLAudioElement,
  target: number,
  durationMs: number,
  timerRef: React.MutableRefObject<number | null>,
) {
  const steps = 20;
  const stepMs = durationMs / steps;
  const start = el.volume;
  let i = 0;
  if (timerRef.current !== null) window.clearInterval(timerRef.current);
  timerRef.current = window.setInterval(() => {
    i += 1;
    el.volume = start + (target - start) * (i / steps);
    if (i >= steps && timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, stepMs);
}
