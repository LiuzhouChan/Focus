'use client';

import { useMemo, useState } from 'react';
import type { HeatmapDay } from '@/lib/analytics/queries';
import { formatMinutes } from '@/lib/time/format';

interface Props {
  data: HeatmapDay[];
}

const LEVELS = [0, 1, 121, 361, 601];

function levelFor(minutes: number): number {
  if (minutes >= 601) return 4;
  if (minutes >= 361) return 3;
  if (minutes >= 121) return 2;
  if (minutes >= 1) return 1;
  return 0;
}

const COLORS = [
  'bg-white/5',
  'bg-emerald-500/30',
  'bg-emerald-500/55',
  'bg-emerald-500/75',
  'bg-emerald-400/95',
];

export function Heatmap365({ data }: Props) {
  const [hover, setHover] = useState<HeatmapDay | null>(null);

  const weeks = useMemo(() => {
    // Pad start so the first column aligns to Sunday (or any consistent weekday).
    if (data.length === 0) return [] as HeatmapDay[][];
    const first = new Date(data[0].date + 'T00:00:00');
    const dow = first.getDay(); // 0=Sun
    const padded: (HeatmapDay | null)[] = Array(dow).fill(null);
    padded.push(...data);
    while (padded.length % 7 !== 0) padded.push(null);
    const out: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      out.push(padded.slice(i, i + 7));
    }
    return out;
  }, [data]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-white/65">
        <span>最近 365 天</span>
        <div className="flex items-center gap-1">
          <span>少</span>
          {COLORS.map((c, i) => (
            <span key={i} className={`h-3 w-3 rounded-sm ${c}`} />
          ))}
          <span>多</span>
        </div>
      </div>
      <div
        className="grid w-full gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
          gridAutoFlow: 'column',
        }}
      >
        {weeks.map((col, ci) => (
          <div key={ci} className="grid grid-rows-7 gap-[2px]">
            {col.map((d, ri) => (
              <div
                key={ri}
                onMouseEnter={() => d && setHover(d)}
                onMouseLeave={() => setHover(null)}
                className={[
                  'aspect-square w-full rounded-[2px] transition',
                  d ? COLORS[levelFor(d.minutes)] : 'opacity-0',
                ].join(' ')}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="min-h-[1.25rem] text-xs text-white/70">
        {hover ? (
          <>
            <span className="font-medium">{hover.date}</span> · {formatMinutes(hover.minutes)} · {hover.sessions} 次专注
          </>
        ) : (
          <span className="text-white/40">悬停查看每日详情</span>
        )}
      </div>
    </div>
  );
}
