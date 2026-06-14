'use client';

import { getSceneOrDefault } from '@/lib/scenes/registry';
import type { CategorySlice, RangeStats, SceneAbandonRate } from '@/lib/analytics/queries';
import { formatMinutes } from '@/lib/time/format';

function pct(n: number): string {
  return `${Math.round(n * 1000) / 10}%`;
}

export function AbandonStats({ stats }: { stats: RangeStats }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Tile label="完成总时长" value={formatMinutes(stats.totalCompletedMinutes)} />
        <Tile label="完成次数" value={`${stats.totalCompletedSessions}`} />
        <Tile label="放弃次数" value={`${stats.totalAbandonedSessions}`} />
        <Tile label="放弃率" value={pct(stats.abandonRate)} />
      </div>

      <Section title="按类别放弃率">
        {stats.byCategory.length === 0 ? (
          <p className="text-sm text-white/55">暂无数据</p>
        ) : (
          <div className="space-y-1">
            {stats.byCategory.map((c) => (
              <CategoryAbandonRow key={c.categoryId} item={c} />
            ))}
          </div>
        )}
      </Section>

      <Section title="按场景放弃率">
        {stats.bySceneAbandon.length === 0 ? (
          <p className="text-sm text-white/55">暂无数据</p>
        ) : (
          <div className="space-y-1">
            {stats.bySceneAbandon.map((s) => (
              <SceneAbandonRow key={s.sceneId} item={s} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 min-w-[8rem] rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3">
      <div className="text-xs text-white/60">{label}</div>
      <div className="text-xl font-semibold text-white">{value}</div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium text-white/80">{title}</h4>
      {children}
    </div>
  );
}

function CategoryAbandonRow({ item }: { item: CategorySlice }) {
  const total = item.completed + item.abandoned;
  const rate = total === 0 ? 0 : item.abandoned / total;
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm">
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-white/30"
          style={{ background: item.color }}
        />
        {item.name}
        {item.archived ? <span className="text-xs text-white/40">（已归档）</span> : null}
      </span>
      <span className="text-white/70">
        {item.abandoned}/{total} · {pct(rate)}
      </span>
    </div>
  );
}

function SceneAbandonRow({ item }: { item: SceneAbandonRate }) {
  const scene = getSceneOrDefault(item.sceneId);
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm">
      <span>{scene.name}</span>
      <span className="text-white/70">
        {item.abandoned}/{item.completed + item.abandoned} · {pct(item.abandonRate)}
      </span>
    </div>
  );
}
