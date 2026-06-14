'use client';

import { GlassButton } from '@/components/ui/GlassButton';
import type { RangeKey } from '@/lib/time/range';

const RANGES: Array<{ key: RangeKey; label: string }> = [
  { key: 'today', label: '今日' },
  { key: 'week', label: '本周' },
  { key: 'month', label: '本月' },
  { key: '30d', label: '30 天' },
  { key: '90d', label: '90 天' },
  { key: 'all', label: '全部' },
];

interface TimeRangePickerProps {
  value: RangeKey;
  onChange: (v: RangeKey) => void;
}

export function TimeRangePicker({ value, onChange }: TimeRangePickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {RANGES.map((r) => (
        <GlassButton
          key={r.key}
          size="sm"
          selected={value === r.key}
          onClick={() => onChange(r.key)}
        >
          {r.label}
        </GlassButton>
      ))}
    </div>
  );
}
