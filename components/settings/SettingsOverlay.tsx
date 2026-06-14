'use client';

import { useEffect, useState } from 'react';
import { GlassButton } from '@/components/ui/GlassButton';
import { GlassOverlay } from '@/components/ui/GlassOverlay';
import { DURATION_OPTIONS } from '@/components/focus/DurationPicker';

const STORAGE_KEY = 'focus.defaultDurationSeconds';
const DEFAULT_VALUE: number | null = 25 * 60;

export function loadDefaultDuration(): number | null {
  if (typeof window === 'undefined') return DEFAULT_VALUE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_VALUE;
    if (raw === 'null') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_VALUE;
  } catch {
    return DEFAULT_VALUE;
  }
}

export function saveDefaultDuration(v: number | null): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, v === null ? 'null' : `${v}`);
  } catch {
    /* ignore */
  }
}

interface SettingsOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsOverlay({ open, onClose }: SettingsOverlayProps) {
  const [value, setValue] = useState<number | null>(DEFAULT_VALUE);

  useEffect(() => {
    if (open) setValue(loadDefaultDuration());
  }, [open]);

  function pick(v: number | null) {
    setValue(v);
    saveDefaultDuration(v);
  }

  return (
    <GlassOverlay open={open} onClose={onClose} title="设置">
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-white/85">默认专注时长</h3>
        <div className="flex flex-wrap gap-2">
          {DURATION_OPTIONS.map((opt) => (
            <GlassButton
              key={opt.label}
              size="sm"
              selected={value === opt.seconds}
              onClick={() => pick(opt.seconds)}
            >
              {opt.label}
            </GlassButton>
          ))}
        </div>
        <p className="text-xs text-white/60">
          下次打开应用时会预选这个时长。其它设置项留作后续 change。
        </p>
      </div>
    </GlassOverlay>
  );
}
