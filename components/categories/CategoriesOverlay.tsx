'use client';

import { useEffect, useState } from 'react';
import type { Category } from '@/lib/db/schema';
import { GlassButton } from '@/components/ui/GlassButton';
import { GlassOverlay } from '@/components/ui/GlassOverlay';

const PRESET_COLORS = [
  '#60a5fa',
  '#a78bfa',
  '#34d399',
  '#fb923c',
  '#f472b6',
  '#facc15',
  '#22d3ee',
  '#f87171',
  '#c084fc',
  '#4ade80',
  '#fbbf24',
  '#94a3b8',
];

interface CategoriesOverlayProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void; // refetch trigger for parent
}

export function CategoriesOverlay({
  open,
  onClose,
  onChanged,
}: CategoriesOverlayProps) {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  async function fetchAll() {
    setLoading(true);
    try {
      // We use a tiny dedicated endpoint via the existing GET (which returns
      // active only); for archived we need all.
      const res = await fetch('/api/categories?all=1', { cache: 'no-store' });
      const data = (await res.json()) as { items: Category[] };
      // The API currently returns active categories. We'll fall back to fetching
      // archived via a separate endpoint hint: if not present we just show active.
      setItems(data.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) void fetchAll();
  }, [open]);

  async function refresh() {
    await fetchAll();
    onChanged();
  }

  return (
    <GlassOverlay open={open} onClose={onClose} title="类别管理">
      <CreateForm onCreated={refresh} />

      <div className="mt-6 space-y-2">
        {items.length === 0 && !loading && (
          <p className="text-sm text-white/60">还没有类别</p>
        )}
        {items.map((cat) => (
          <CategoryRow key={cat.id} category={cat} onChanged={refresh} />
        ))}
      </div>

      <div className="mt-6 border-t border-white/10 pt-4">
        <button
          className="text-sm text-rose-300 hover:text-rose-200"
          onClick={() => setConfirmPurge(true)}
        >
          清空已归档类别（不可撤销）
        </button>
      </div>

      <GlassOverlay
        open={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        title="确认清空？"
      >
        <p className="text-sm text-white/80">
          此操作会永久删除「已归档且无历史 session 引用」的类别。已有历史记录的归档类别会保留。
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <GlassButton onClick={() => setConfirmPurge(false)}>取消</GlassButton>
          <GlassButton
            variant="danger"
            onClick={async () => {
              const res = await fetch('/api/categories/purge', { method: 'DELETE' });
              if (res.ok) {
                const data = await res.json();
                console.log(`[categories] purged ${data.purged}`);
              }
              setConfirmPurge(false);
              await refresh();
            }}
          >
            确认清空
          </GlassButton>
        </div>
      </GlassOverlay>
    </GlassOverlay>
  );
}

function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), color }),
      });
      if (res.ok) {
        setName('');
        onCreated();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="新类别名称"
        maxLength={40}
        className="flex-1 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
      />
      <ColorPicker value={color} onChange={setColor} />
      <GlassButton variant="primary" disabled={submitting || !name.trim()}>
        添加
      </GlassButton>
    </form>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PRESET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`选择颜色 ${c}`}
          onClick={() => onChange(c)}
          className={[
            'h-6 w-6 rounded-full ring-2 transition',
            value === c ? 'ring-white' : 'ring-white/30 hover:ring-white/60',
          ].join(' ')}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

function CategoryRow({
  category,
  onChanged,
}: {
  category: Category;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState(category.color);

  async function save() {
    await fetch(`/api/categories/${category.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), color }),
    });
    setEditing(false);
    onChanged();
  }

  async function softDelete() {
    await fetch(`/api/categories/${category.id}`, { method: 'DELETE' });
    onChanged();
  }

  if (editing) {
    return (
      <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-sm text-white"
          />
          <ColorPicker value={color} onChange={setColor} />
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <GlassButton size="sm" onClick={() => setEditing(false)}>
            取消
          </GlassButton>
          <GlassButton size="sm" variant="primary" onClick={save}>
            保存
          </GlassButton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2.5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="inline-block h-3 w-3 rounded-full ring-1 ring-white/30"
          style={{ background: category.color }}
        />
        <span className="text-sm font-medium text-white/95">{category.name}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          className="text-xs text-white/70 hover:text-white"
          onClick={() => setEditing(true)}
        >
          编辑
        </button>
        <button
          className="text-xs text-rose-300/90 hover:text-rose-200"
          onClick={softDelete}
        >
          删除
        </button>
      </div>
    </div>
  );
}
