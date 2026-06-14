'use client';

import { useRef } from 'react';
import { particleBudget, useCanvasAnimation } from './useCanvasAnimation';

interface Drop {
  x: number;
  y: number;
  vy: number;
  len: number;
  alpha: number;
}

const MAX_DROPS = 200;

export function RainCanvas({ opacity = 1 }: { opacity?: number }) {
  const dropsRef = useRef<Drop[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });

  const { canvasRef } = useCanvasAnimation({
    setup: (w, h) => {
      sizeRef.current = { w, h };
      const count = particleBudget(MAX_DROPS);
      dropsRef.current = Array.from({ length: count }, () => spawn(w, h, true));
    },
    draw: (ctx, { width, height, dt }) => {
      const drops = dropsRef.current;
      ctx.strokeStyle = 'rgba(180, 210, 240, 0.55)';
      ctx.lineCap = 'round';
      for (const d of drops) {
        d.y += d.vy * dt;
        d.x += d.vy * dt * 0.12; // slight wind drift
        if (d.y - d.len > height || d.x > width + 20) {
          Object.assign(d, spawn(width, height, false));
        }
        ctx.globalAlpha = d.alpha;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.vy * 0.012, d.y - d.len);
        ctx.stroke();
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

function spawn(w: number, h: number, fresh: boolean): Drop {
  return {
    x: Math.random() * (w + 40) - 20,
    y: fresh ? Math.random() * h : -Math.random() * 80,
    vy: 480 + Math.random() * 320,
    len: 10 + Math.random() * 18,
    alpha: 0.25 + Math.random() * 0.5,
  };
}
