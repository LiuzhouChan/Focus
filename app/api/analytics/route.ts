import { NextResponse } from 'next/server';
import '@/lib/db/ensure-ready';
import {
  getHeatmap365d,
  getRangeStats,
  getSessionList,
  getStreak,
} from '@/lib/analytics/queries';
import { resolveRange, type RangeKey } from '@/lib/time/range';

const VALID_RANGES: RangeKey[] = ['today', 'week', 'month', '30d', '90d', 'all'];

export function GET(req: Request) {
  const url = new URL(req.url);
  const rangeParam = url.searchParams.get('range') ?? '30d';
  const range: RangeKey = VALID_RANGES.includes(rangeParam as RangeKey)
    ? (rangeParam as RangeKey)
    : '30d';

  const resolved = resolveRange(range);
  const stats = getRangeStats(resolved);
  const heatmap = getHeatmap365d();
  const streak = getStreak();
  const sessions = getSessionList(resolved, 200);

  return NextResponse.json({
    range,
    stats,
    heatmap,
    streak,
    sessions,
  });
}
