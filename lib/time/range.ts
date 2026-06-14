/**
 * Returns the local-time start-of-day (00:00:00) for a given Date,
 * as a unix-ms timestamp.
 */
export function startOfLocalDay(d: Date = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** YYYY-MM-DD in local time. */
export function localDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type RangeKey = 'today' | 'week' | 'month' | '30d' | '90d' | 'all';

export interface DateRange {
  from: number;
  to: number;
}

export function resolveRange(key: RangeKey): DateRange {
  const now = Date.now();
  const todayStart = startOfLocalDay(new Date(now));

  switch (key) {
    case 'today':
      return { from: todayStart, to: now };
    case 'week': {
      const d = new Date(todayStart);
      // ISO-ish week, Monday-start. Use Sunday=0 -> shift to Monday.
      const day = d.getDay();
      const monOffset = day === 0 ? -6 : 1 - day;
      d.setDate(d.getDate() + monOffset);
      return { from: d.getTime(), to: now };
    }
    case 'month': {
      const d = new Date(todayStart);
      d.setDate(1);
      return { from: d.getTime(), to: now };
    }
    case '30d':
      return { from: addDays(todayStart, -29), to: now };
    case '90d':
      return { from: addDays(todayStart, -89), to: now };
    case 'all':
      return { from: 0, to: now };
  }
}
