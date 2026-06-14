import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { categories, sessions, type Category } from '@/lib/db/schema';
import {
  addDays,
  localDateKey,
  startOfLocalDay,
  type DateRange,
} from '@/lib/time/range';

export interface HeatmapDay {
  date: string; // YYYY-MM-DD
  minutes: number;
  sessions: number;
}

/** 365 days of completed-session minutes, indexed by local date. */
export function getHeatmap365d(): HeatmapDay[] {
  const todayStart = startOfLocalDay();
  const from = addDays(todayStart, -364);

  const rows = db
    .select({
      startAt: sessions.startAt,
      actual: sessions.actualDurationSeconds,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.status, 'completed'),
        gte(sessions.startAt, from),
      ),
    )
    .all();

  const map = new Map<string, { minutes: number; sessions: number }>();
  for (let i = 0; i < 365; i++) {
    map.set(localDateKey(addDays(from, i)), { minutes: 0, sessions: 0 });
  }
  for (const r of rows) {
    const key = localDateKey(r.startAt);
    const slot = map.get(key);
    if (!slot) continue;
    slot.minutes += Math.round((r.actual ?? 0) / 60);
    slot.sessions += 1;
  }

  return Array.from(map.entries()).map(([date, v]) => ({
    date,
    minutes: v.minutes,
    sessions: v.sessions,
  }));
}

export interface DailyMinutes {
  date: string;
  minutes: number;
  /** minutes broken down by category id (only categories that have any minutes that day) */
  byCategory: Record<number, number>;
}

export interface CategorySlice {
  categoryId: number;
  name: string;
  color: string;
  archived: boolean;
  minutes: number;
  completed: number;
  abandoned: number;
}

export interface SceneAbandonRate {
  sceneId: string;
  completed: number;
  abandoned: number;
  abandonRate: number; // 0..1
}

export interface RangeStats {
  range: DateRange;
  totalCompletedMinutes: number;
  totalCompletedSessions: number;
  totalAbandonedSessions: number;
  abandonRate: number; // 0..1 across the whole range
  dailyMinutes: DailyMinutes[];
  byCategory: CategorySlice[];
  bySceneAbandon: SceneAbandonRate[];
}

export function getRangeStats(range: DateRange): RangeStats {
  const inRange = and(
    gte(sessions.startAt, range.from),
    lte(sessions.startAt, range.to),
  );

  // Daily minutes (completed only), broken down by category for stacked rendering.
  const dailyRows = db
    .select({
      startAt: sessions.startAt,
      actual: sessions.actualDurationSeconds,
      categoryId: sessions.categoryId,
    })
    .from(sessions)
    .where(and(inRange, eq(sessions.status, 'completed')))
    .all();

  const dailyMap = new Map<string, { total: number; byCategory: Map<number, number> }>();
  for (const r of dailyRows) {
    const k = localDateKey(r.startAt);
    const minutes = Math.round((r.actual ?? 0) / 60);
    let slot = dailyMap.get(k);
    if (!slot) {
      slot = { total: 0, byCategory: new Map() };
      dailyMap.set(k, slot);
    }
    slot.total += minutes;
    slot.byCategory.set(
      r.categoryId,
      (slot.byCategory.get(r.categoryId) ?? 0) + minutes,
    );
  }
  const dailyMinutes = Array.from(dailyMap.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, v]) => ({
      date,
      minutes: v.total,
      byCategory: Object.fromEntries(v.byCategory),
    }));

  // By category (completed + abandoned).
  const categoryRows = db
    .select({
      categoryId: sessions.categoryId,
      status: sessions.status,
      actual: sessions.actualDurationSeconds,
    })
    .from(sessions)
    .where(inRange)
    .all();

  const categoryAggregate = new Map<
    number,
    { minutes: number; completed: number; abandoned: number }
  >();
  for (const r of categoryRows) {
    const slot =
      categoryAggregate.get(r.categoryId) ??
      { minutes: 0, completed: 0, abandoned: 0 };
    if (r.status === 'completed') {
      slot.completed += 1;
      slot.minutes += Math.round((r.actual ?? 0) / 60);
    } else if (r.status === 'abandoned') {
      slot.abandoned += 1;
    }
    categoryAggregate.set(r.categoryId, slot);
  }

  let byCategory: CategorySlice[] = [];
  if (categoryAggregate.size > 0) {
    const cats = db.select().from(categories).all();
    const catById = new Map<number, Category>(cats.map((c) => [c.id, c]));
    byCategory = Array.from(categoryAggregate.entries())
      .map(([categoryId, v]) => {
        const c = catById.get(categoryId);
        return {
          categoryId,
          name: c?.name ?? '(已删除)',
          color: c?.color ?? '#888888',
          archived: c?.deletedAt !== null && c?.deletedAt !== undefined,
          minutes: v.minutes,
          completed: v.completed,
          abandoned: v.abandoned,
        } satisfies CategorySlice;
      })
      .sort((a, b) => b.minutes - a.minutes);
  }

  // By scene abandon rate.
  const sceneRows = db
    .select({
      sceneId: sessions.sceneId,
      status: sessions.status,
    })
    .from(sessions)
    .where(inRange)
    .all();

  const sceneAggregate = new Map<
    string,
    { completed: number; abandoned: number }
  >();
  for (const r of sceneRows) {
    const slot =
      sceneAggregate.get(r.sceneId) ?? { completed: 0, abandoned: 0 };
    if (r.status === 'completed') slot.completed += 1;
    else if (r.status === 'abandoned') slot.abandoned += 1;
    sceneAggregate.set(r.sceneId, slot);
  }

  const bySceneAbandon: SceneAbandonRate[] = Array.from(
    sceneAggregate.entries(),
  )
    .map(([sceneId, v]) => {
      const total = v.completed + v.abandoned;
      return {
        sceneId,
        completed: v.completed,
        abandoned: v.abandoned,
        abandonRate: total === 0 ? 0 : v.abandoned / total,
      };
    })
    .sort((a, b) => b.abandonRate - a.abandonRate);

  const totalCompletedMinutes = byCategory.reduce(
    (sum, c) => sum + c.minutes,
    0,
  );
  const totalCompletedSessions = byCategory.reduce(
    (sum, c) => sum + c.completed,
    0,
  );
  const totalAbandonedSessions = byCategory.reduce(
    (sum, c) => sum + c.abandoned,
    0,
  );
  const totalDecided = totalCompletedSessions + totalAbandonedSessions;
  const abandonRate =
    totalDecided === 0 ? 0 : totalAbandonedSessions / totalDecided;

  return {
    range,
    totalCompletedMinutes,
    totalCompletedSessions,
    totalAbandonedSessions,
    abandonRate,
    dailyMinutes,
    byCategory,
    bySceneAbandon,
  };
}

export function getStreak(): number {
  // Walk back day by day from today; count consecutive days having ≥1 completed.
  const todayKey = localDateKey(Date.now());
  const completedDates = new Set(
    db
      .select({ startAt: sessions.startAt })
      .from(sessions)
      .where(eq(sessions.status, 'completed'))
      .all()
      .map((r) => localDateKey(r.startAt)),
  );

  let streak = 0;
  let cursor = startOfLocalDay();
  // If today is missing, the streak still counts back from yesterday (we
  // return the "unbroken" streak; the UI labels whether today maintains it).
  if (!completedDates.has(todayKey)) {
    cursor = addDays(cursor, -1);
  }

  while (completedDates.has(localDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export interface SessionListItem {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  categoryArchived: boolean;
  sceneId: string;
  plannedDurationSeconds: number | null;
  actualDurationSeconds: number | null;
  startAt: number;
  endAt: number | null;
  status: 'running' | 'completed' | 'abandoned';
}

export function getSessionList(
  range: DateRange,
  limit = 200,
  offset = 0,
): SessionListItem[] {
  const rows = db
    .select({
      id: sessions.id,
      categoryId: sessions.categoryId,
      categoryName: categories.name,
      categoryColor: categories.color,
      categoryDeletedAt: categories.deletedAt,
      sceneId: sessions.sceneId,
      plannedDurationSeconds: sessions.plannedDurationSeconds,
      actualDurationSeconds: sessions.actualDurationSeconds,
      startAt: sessions.startAt,
      endAt: sessions.endAt,
      status: sessions.status,
    })
    .from(sessions)
    .leftJoin(categories, eq(sessions.categoryId, categories.id))
    .where(
      and(
        gte(sessions.startAt, range.from),
        lte(sessions.startAt, range.to),
      ),
    )
    .orderBy(desc(sessions.startAt))
    .limit(limit)
    .offset(offset)
    .all();

  return rows.map((r) => ({
    id: r.id,
    categoryId: r.categoryId,
    categoryName: r.categoryName ?? '(已删除)',
    categoryColor: r.categoryColor ?? '#888',
    categoryArchived: r.categoryDeletedAt !== null,
    sceneId: r.sceneId,
    plannedDurationSeconds: r.plannedDurationSeconds,
    actualDurationSeconds: r.actualDurationSeconds,
    startAt: r.startAt,
    endAt: r.endAt,
    status: r.status as 'running' | 'completed' | 'abandoned',
  }));
}
