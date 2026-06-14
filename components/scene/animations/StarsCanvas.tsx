'use client';

import { useRef } from 'react';
import { particleBudget, useCanvasAnimation } from './useCanvasAnimation';

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
}

const MAX_STARS = 200;

export function StarsCanvas({ opacity = 1 }: { opacity?: number }) {
  const starsRef = useRef<Star[]>([]);

  const { canvasRef } = useCanvasAnimation({
    setup: (w, h) => {
      const count = particleBudget(MAX_STARS);
      starsRef.current = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.7, // top 70% — let the lower band stay clean
        r: Math.random() * 1.4 + 0.3,
        baseAlpha: 0.4 + Math.random() * 0.6,
        twinkleSpeed: 0.6 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
      }));
    },
    draw: (ctx, { t }) => {
      ctx.fillStyle = '#ffffff';
      for (const s of starsRef.current) {
        const flicker =
          0.6 + 0.4 * Math.sin(t * s.twinkleSpeed + s.phase);
        ctx.globalAlpha = s.baseAlpha * flicker;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  });

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ opacity }}
    />
  );
}
