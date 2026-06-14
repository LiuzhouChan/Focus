'use client';

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategorySlice,
  DailyMinutes,
} from '@/lib/analytics/queries';
import { formatMinutes } from '@/lib/time/format';

interface DailyBarChartProps {
  data: DailyMinutes[];
  /** Categories that appear in the range (used for color + name lookup). */
  categories: CategorySlice[];
}

export function DailyBarChart({ data, categories }: DailyBarChartProps) {
  // Flatten each day's byCategory map into named props for Recharts.
  const flat = useMemo(
    () =>
      data.map((d) => {
        const row: Record<string, string | number> = { date: d.date };
        for (const cat of categories) {
          row[`c${cat.categoryId}`] = d.byCategory[cat.categoryId] ?? 0;
        }
        return row;
      }),
    [data, categories],
  );

  if (data.length === 0 || categories.length === 0) {
    return (
      <p className="text-sm text-white/55">
        当前时间范围内还没有完成的专注记录
      </p>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={flat} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="date"
            stroke="rgba(255,255,255,0.6)"
            tick={{ fontSize: 11 }}
            tickFormatter={(v: string) => v.slice(5)}
          />
          <YAxis stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.05)' }}
            contentStyle={{
              background: 'rgba(15,23,42,0.92)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 12,
              color: '#f1f5f9',
              fontSize: 12,
            }}
            formatter={(v: number, name: string) => {
              if (!v) return ['', ''] as [string, string];
              return [formatMinutes(v), name];
            }}
          />
          <Legend
            wrapperStyle={{ color: '#cbd5e1', fontSize: 12 }}
            iconType="circle"
          />
          {categories.map((cat, i) => (
            <Bar
              key={cat.categoryId}
              dataKey={`c${cat.categoryId}`}
              name={cat.archived ? `${cat.name}（已归档）` : cat.name}
              stackId="day"
              fill={cat.color}
              radius={i === categories.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
