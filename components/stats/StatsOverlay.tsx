'use client';

import { useEffect, useState } from 'react';
import type {
  HeatmapDay,
  RangeStats,
  SessionListItem,
} from '@/lib/analytics/queries';
import { localDateKey } from '@/lib/time/range';
import type { RangeKey } from '@/lib/time/range';
import { GlassOverlay } from '@/components/ui/GlassOverlay';
import { AbandonStats } from './AbandonStats';
import { CategoryPieChart } from './CategoryPieChart';
import { DailyBarChart } from './DailyBarChart';
import { Heatmap365 } from './Heatmap365';
import { SessionList } from './SessionList';
import { StreakBadge } from './StreakBadge';
import { TimeRangePicker } from './TimeRangePicker';

interface AnalyticsResponse {
  range: RangeKey;
  stats: RangeStats;
  heatmap: HeatmapDay[];
  streak: number;
  sessions: SessionListItem[];
}

interface StatsOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function StatsOverlay({ open, onClose }: StatsOverlayProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(`/api/analytics?range=${range}`, { cache: 'no-store' })
      .then((r) => r.json() as Promise<AnalyticsResponse>)
      .then(setData)
      .finally(() => setLoading(false));
  }, [open, range]);

  const todayKey = localDateKey(Date.now());
  const hasToday = data
    ? data.heatmap.some((d) => d.date === todayKey && d.minutes > 0)
    : false;

  return (
    <GlassOverlay
      open={open}
      onClose={onClose}
      title="数据统计"
      toolbar={<TimeRangePicker value={range} onChange={setRange} />}
    >
      {!data && loading && (
        <p className="text-sm text-white/60">加载中…</p>
      )}
      {data && (
        <div className="space-y-7">
          <div className="flex flex-wrap items-center gap-3">
            <StreakBadge streak={data.streak} hasToday={hasToday} />
          </div>

          <section>
            <h3 className="mb-3 text-sm font-medium text-white/80">每日热力图</h3>
            <Heatmap365 data={data.heatmap} />
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-medium text-white/80">
                每日专注时长
              </h3>
              <DailyBarChart
                data={data.stats.dailyMinutes}
                categories={data.stats.byCategory}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium text-white/80">
                类别占比
              </h3>
              <CategoryPieChart data={data.stats.byCategory} />
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-medium text-white/80">放弃率</h3>
            <AbandonStats stats={data.stats} />
          </section>

          <section>
            <h3 className="mb-3 text-sm font-medium text-white/80">
              历史记录（最近 200 条）
            </h3>
            <SessionList items={data.sessions} />
          </section>
        </div>
      )}
    </GlassOverlay>
  );
}
