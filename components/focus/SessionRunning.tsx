'use client';

import { useEffect, useState } from 'react';
import type { Session } from '@/lib/db/schema';
import { GlassButton } from '@/components/ui/GlassButton';

interface SessionRunningProps {
  session: Session;
  onEnded: (final: Session) => void;
}

function fmt(seconds: number): string {
  const sign = seconds < 0 ? '-' : '';
  const abs = Math.max(0, Math.abs(seconds));
  const m = Math.floor(abs / 60);
  const s = Math.floor(abs % 60);
  return `${sign}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SessionRunning({ session, onEnded }: SessionRunningProps) {
  const [now, setNow] = useState<number>(Date.now());
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((now - session.startAt) / 1000));
  const isTimed = session.plannedDurationSeconds !== null;
  const remaining = isTimed
    ? (session.plannedDurationSeconds as number) - elapsedSeconds
    : 0;

  // Auto-complete a timed session once it reaches zero (idempotent — guarded).
  useEffect(() => {
    if (!isTimed) return;
    if (remaining > 0 || completing) return;
    setCompleting(true);
    void (async () => {
      try {
        const res = await fetch(`/api/sessions/${session.id}/complete`, {
          method: 'POST',
        });
        if (res.ok) {
          const data = await res.json();
          onEnded({ ...(data.session as Session), _bell: true } as Session & {
            _bell?: boolean;
          });
        }
      } finally {
        setCompleting(false);
      }
    })();
  }, [isTimed, remaining, completing, onEnded, session.id]);

  async function stop(action: 'complete' | 'abandon') {
    if (completing) return;
    setCompleting(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}/${action}`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        onEnded(data.session as Session);
      }
    } finally {
      setCompleting(false);
    }
  }

  const displaySeconds = isTimed ? remaining : elapsedSeconds;
  const label = isTimed ? '剩余时间' : '已专注';

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="text-sm uppercase tracking-[0.3em] text-white/70">
        {label}
      </div>
      <div className="font-mono text-7xl font-light tracking-tight text-white sm:text-8xl">
        {fmt(displaySeconds)}
      </div>
      <div className="flex gap-3">
        {isTimed ? (
          <GlassButton
            variant="danger"
            size="lg"
            disabled={completing}
            onClick={() => stop('abandon')}
          >
            放弃
          </GlassButton>
        ) : (
          <GlassButton
            variant="primary"
            size="lg"
            disabled={completing}
            onClick={() => stop('complete')}
          >
            结束
          </GlassButton>
        )}
      </div>
    </div>
  );
}
