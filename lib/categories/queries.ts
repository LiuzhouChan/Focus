import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import {
  categories,
  sessions,
  type Category,
} from '@/lib/db/schema';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface CategoryWithFrequency extends Category {
  recentCount: number;
}

export function listActive(): Category[] {
  return db
    .select()
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .all();
}

export function listAll(): Category[] {
  return db
    .select()
    .from(categories)
    .orderBy(
      sql`${categories.deletedAt} IS NOT NULL`,
      asc(categories.sortOrder),
      asc(categories.id),
    )
    .all();
}

/**
 * Return active categories ordered by usage frequency over the last 30 days
 * (descending). New categories with zero recent usage fall back to created_at order.
 */
export function getFrequencyRanked(): CategoryWithFrequency[] {
  const since = Date.now() - THIRTY_DAYS_MS;

  const countExpr = sql<number>`COALESCE(SUM(CASE WHEN ${sessions.startAt} >= ${since} THEN 1 ELSE 0 END), 0)`;

  const rows = db
    .select({
      id: categories.id,
      userId: categories.userId,
      name: categories.name,
      color: categories.color,
      sortOrder: categories.sortOrder,
      createdAt: categories.createdAt,
      deletedAt: categories.deletedAt,
      recentCount: countExpr,
    })
    .from(categories)
    .leftJoin(sessions, eq(sessions.categoryId, categories.id))
    .where(isNull(categories.deletedAt))
    .groupBy(categories.id)
    .orderBy(desc(countExpr), asc(categories.createdAt))
    .all();

  return rows.map((r) => ({ ...r, recentCount: Number(r.recentCount) })) as CategoryWithFrequency[];
}

export function getById(id: number): Category | undefined {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

export interface CreateCategoryInput {
  name: string;
  color: string;
  sortOrder?: number;
}

export function create(input: CreateCategoryInput): Category {
  const maxSort =
    input.sortOrder ??
    (db
      .select({ max: sql<number>`COALESCE(MAX(${categories.sortOrder}), -1)` })
      .from(categories)
      .get()?.max ?? -1) + 1;

  return db
    .insert(categories)
    .values({
      name: input.name,
      color: input.color,
      sortOrder: maxSort,
    })
    .returning()
    .get();
}

export interface UpdateCategoryInput {
  name?: string;
  color?: string;
  sortOrder?: number;
}

export function update(id: number, input: UpdateCategoryInput): Category | undefined {
  const patch: Partial<typeof categories.$inferInsert> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.color !== undefined) patch.color = input.color;
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (Object.keys(patch).length === 0) return getById(id);

  return db
    .update(categories)
    .set(patch)
    .where(eq(categories.id, id))
    .returning()
    .get();
}

export function softDelete(id: number): Category | undefined {
  return db
    .update(categories)
    .set({ deletedAt: Date.now() })
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .returning()
    .get();
}

/**
 * Hard-delete all soft-deleted categories that have no session referencing them.
 * Returns the number of rows deleted.
 */
export function purgeArchivedWithoutSessions(): number {
  const candidates = db
    .select({ id: categories.id })
    .from(categories)
    .where(sql`${categories.deletedAt} IS NOT NULL`)
    .all();

  if (candidates.length === 0) return 0;

  const referenced = new Set(
    db
      .select({ categoryId: sessions.categoryId })
      .from(sessions)
      .where(
        inArray(
          sessions.categoryId,
          candidates.map((c) => c.id),
        ),
      )
      .all()
      .map((r) => r.categoryId),
  );

  const purgable = candidates.filter((c) => !referenced.has(c.id));
  if (purgable.length === 0) return 0;

  db.delete(categories)
    .where(
      inArray(
        categories.id,
        purgable.map((c) => c.id),
      ),
    )
    .run();
  return purgable.length;
}
