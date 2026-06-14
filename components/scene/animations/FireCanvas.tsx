'use client';

import { useRef } from 'react';
import { particleBudget, useCanvasAnimation } from './useCanvasAnimation';

interface Ember {
  x: number;
  y: number;
  vy: number;
  vx: number;
  life: number;
  maxLife: number;
  r: number;
}

const MAX_EMBERS = 160;

export function FireCanvas({ opacity = 1 }: { opacity?: number }) {
  const embersRef = useRef<Ember[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });

  const { canvasRef } = useCanvasAnimation({
    setup: (w, h) => {
      sizeRef.current = { w, h };
      const count = particleBudget(MAX_EMBERS);
      embersRef.current = Array.from({ length: count }, () => spawn(w, h, true));
    },
    draw: (ctx, { width, height, dt }) => {
      sizeRef.current = { w: width, h: height };
      const embers = embersRef.current;
      // Warm glow at the base of the canvas.
      const grad = ctx.createRadialGradient(
        width / 2,
        height + 60,
        20,
        width / 2,
        height + 60,
        Math.min(width, 540),
      );
      grad.addColorStop(0, 'rgba(255, 160, 70, 0.45)');
      grad.addColorStop(1, 'rgba(255, 80, 30, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, height - 220, width, 240);

      for (const e of embers) {
        e.life += dt;
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        e.vy -= 18 * dt; // float upwards
        e.vx += (Math.random() - 0.5) * 20 * dt;
        if (e.life >= e.maxLife) {
          Object.assign(e, spawn(width, height, false));
          continue;
        }
        const k = 1 - e.life / e.maxLife;
        ctx.globalAlpha = Math.max(0, k);
        const hue = 18 + 18 * k;
        ctx.fillStyle = `hsl(${hue}, 95%, ${55 + 25 * k}%)`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * (0.4 + 0.6 * k), 0, Math.PI * 2);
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

function spawn(w: number, h: number, _fresh: boolean): Ember {
  return {
    x: w / 2 + (Math.random() - 0.5) * 120,
    y: h - 40 - Math.random() * 30,
    vy: -40 - Math.random() * 80,
    vx: (Math.random() - 0.5) * 30,
    life: Math.random() * 1.5,
    maxLife: 1.6 + Math.random() * 2.2,
    r: 1 + Math.random() * 2.5,
  };
}
