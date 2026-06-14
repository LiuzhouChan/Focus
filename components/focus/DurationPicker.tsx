'use client';

import { GlassButton } from '@/components/ui/GlassButton';

export const DURATION_OPTIONS: Array<{
  seconds: number | null;
  label: string;
}> = [
  { seconds: 5 * 60, label: '5 分钟' },
  { seconds: 15 * 60, label: '15 分钟' },
  { seconds: 25 * 60, label: '25 分钟' },
  { seconds: 45 * 60, label: '45 分钟' },
  { seconds: 60 * 60, label: '60 分钟' },
  { seconds: null, label: '不定时' },
];

interface DurationPickerProps {
  value: number | null;
  onChange: (v: number | null) => void;
}

export function DurationPicker({ value, onChange }: DurationPickerProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {DURATION_OPTIONS.map((opt) => {
        const key = opt.seconds === null ? 'open' : `${opt.seconds}`;
        const selected = opt.seconds === value;
        return (
          <GlassButton
            key={key}
            size="sm"
            selected={selected}
            onClick={() => onChange(opt.seconds)}
          >
            {opt.label}
          </GlassButton>
        );
      })}
    </div>
  );
}
