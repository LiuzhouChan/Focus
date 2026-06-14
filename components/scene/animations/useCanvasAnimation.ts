'use client';

import { useEffect, useRef } from 'react';

type DrawFn = (
  ctx: CanvasRenderingContext2D,
  state: {
    width: number;
    height: number;
    dt: number; // seconds since last frame
    t: number; // seconds since mount
  },
) => void;

interface UseCanvasAnimationOpts {
  /**
   * Per-frame draw callback. Called with the 2D context already cleared.
   */
  draw: DrawFn;
  /**
   * Setup callback invoked once per resize. Receives the new canvas size.
   */
  setup?: (width: number, height: number) => void;
  /**
   * Opacity 0..1 applied via CSS. Useful for performance-guard dimming.
   */
  opacity?: number;
}

export function useCanvasAnimation({
  draw,
  setup,
  opacity = 1,
}: UseCanvasAnimationOpts) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);
  const startRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      setup?.(rect.width, rect.height);
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    startRef.current = performance.now();
    lastRef.current = startRef.current;

    const tick = (ts: number) => {
      const dt = Math.min(0.1, (ts - lastRef.current) / 1000);
      const t = (ts - startRef.current) / 1000;
      lastRef.current = ts;
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      draw(ctx, { width: rect.width, height: rect.height, dt, t });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { canvasRef, opacity };
}

/**
 * Detect particle budget for the current device.
 * Low-end devices (<4 logical cores) get a halved budget.
 */
export function particleBudget(max: number): number {
  if (typeof navigator === 'undefined') return max;
  const cores = navigator.hardwareConcurrency ?? 8;
  return cores < 4 ? Math.round(max / 2) : max;
}
