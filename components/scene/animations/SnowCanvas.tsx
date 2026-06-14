'use client';

import { useRef } from 'react';
import { particleBudget, useCanvasAnimation } from './useCanvasAnimation';

interface Flake {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  alpha: number;
  phase: number;
}

const MAX_FLAKES = 180;

export function SnowCanvas({ opacity = 1 }: { opacity?: number }) {
  const flakesRef = useRef<Flake[]>([]);

  const { canvasRef } = useCanvasAnimation({
    setup: (w, h) => {
      const count = particleBudget(MAX_FLAKES);
      flakesRef.current = Array.from({ length: count }, () => spawn(w, h, true));
    },
    draw: (ctx, { width, height, dt, t }) => {
      const flakes = flakesRef.current;
      ctx.fillStyle = 'rgba(255, 255, 255, 1)';
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += Math.sin(t * 0.6 + f.phase) * f.vx * dt;
        if (f.y - f.r > height) {
          Object.assign(f, spawn(width, height, false));
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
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

function spawn(w: number, h: number, fresh: boolean): Flake {
  const r = 0.8 + Math.random() * 2.4;
  return {
    x: Math.random() * w,
    y: fresh ? Math.random() * h : -r * 2,
    vy: 18 + Math.random() * 32 + r * 6,
    vx: 14 + Math.random() * 20,
    r,
    alpha: 0.45 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
  };
}
