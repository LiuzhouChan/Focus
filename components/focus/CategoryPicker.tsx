'use client';

import { useState } from 'react';
import type { CategoryWithFrequency } from '@/lib/categories/queries';
import { GlassButton } from '@/components/ui/GlassButton';
import { GlassOverlay } from '@/components/ui/GlassOverlay';

interface CategoryPickerProps {
  categories: CategoryWithFrequency[];
  value: number | null;
  onChange: (id: number) => void;
}

export function CategoryPicker({
  categories,
  value,
  onChange,
}: CategoryPickerProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const top3 = categories.slice(0, 3);
  const rest = categories.slice(3);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {top3.map((c) => (
          <CategoryChip
            key={c.id}
            category={c}
            selected={value === c.id}
            onClick={() => onChange(c.id)}
          />
        ))}
        {rest.length > 0 && (
          <GlassButton
            size="sm"
            onClick={() => setMoreOpen(true)}
          >
            更多…
          </GlassButton>
        )}
      </div>
      {value !== null && top3.every((c) => c.id !== value) ? (
        <div className="text-xs text-white/70">
          已选：
          {categories.find((c) => c.id === value)?.name ?? '未知类别'}
        </div>
      ) : null}

      <GlassOverlay
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="选择类别"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map((c) => (
            <CategoryChip
              key={c.id}
              category={c}
              selected={value === c.id}
              onClick={() => {
                onChange(c.id);
                setMoreOpen(false);
              }}
              full
            />
          ))}
        </div>
      </GlassOverlay>
    </div>
  );
}

function CategoryChip({
  category,
  selected,
  onClick,
  full = false,
}: {
  category: CategoryWithFrequency;
  selected: boolean;
  onClick: () => void;
  full?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition',
        full ? 'w-full justify-start' : '',
        selected
          ? 'border-white/60 bg-white/30 text-white shadow-lg'
          : 'border-white/20 bg-white/10 text-white/85 hover:bg-white/20',
      ].join(' ')}
    >
      <span
        aria-hidden
        className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-white/40"
        style={{ background: category.color }}
      />
      <span className="font-medium">{category.name}</span>
      {category.recentCount > 0 && (
        <span className="ml-auto text-xs text-white/60">
          ×{category.recentCount}
        </span>
      )}
    </button>
  );
}
