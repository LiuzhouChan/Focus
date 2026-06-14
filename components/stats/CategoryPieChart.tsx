'use client';

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { CategorySlice } from '@/lib/analytics/queries';
import { formatMinutes } from '@/lib/time/format';

export function CategoryPieChart({ data }: { data: CategorySlice[] }) {
  const slices = data.filter((d) => d.minutes > 0);
  if (slices.length === 0) {
    return (
      <p className="text-sm text-white/55">本时段内没有按类别记录的专注</p>
    );
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="minutes"
            nameKey={(d: CategorySlice) =>
              d.archived ? `${d.name}（已归档）` : d.name
            }
            innerRadius={48}
            outerRadius={92}
            stroke="rgba(15,23,42,0.45)"
            strokeWidth={2}
          >
            {slices.map((s, i) => (
              <Cell key={i} fill={s.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: 'rgba(15,23,42,0.92)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 12,
              color: '#f1f5f9',
              fontSize: 12,
            }}
            formatter={(v: number, name: string) => [formatMinutes(v), name]}
          />
          <Legend
            wrapperStyle={{ color: '#cbd5e1', fontSize: 12 }}
            iconType="circle"
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
