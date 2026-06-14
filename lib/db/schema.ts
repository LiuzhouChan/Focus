import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull().default(1),
    name: text('name').notNull(),
    color: text('color').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: integer('created_at')
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    deletedAt: integer('deleted_at'),
  },
  (table) => ({
    idxUserDeleted: index('idx_categories_user_deleted').on(
      table.userId,
      table.deletedAt,
    ),
  }),
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export const SESSION_STATUSES = ['running', 'completed', 'abandoned'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const sessions = sqliteTable(
  'sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull().default(1),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id),
    sceneId: text('scene_id').notNull(),
    plannedDurationSeconds: integer('planned_duration_seconds'),
    actualDurationSeconds: integer('actual_duration_seconds'),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at'),
    status: text('status').notNull(),
    createdAt: integer('created_at')
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => ({
    statusCheck: check(
      'sessions_status_check',
      sql`${table.status} IN ('running', 'completed', 'abandoned')`,
    ),
    idxStartAt: index('idx_sessions_start_at').on(table.startAt),
    idxCategoryStart: index('idx_sessions_category_start').on(
      table.categoryId,
      table.startAt,
    ),
    // Partial unique index: at most one running session per user.
    uniqueRunning: uniqueIndex('idx_active_session')
      .on(table.userId)
      .where(sql`status = 'running'`),
  }),
);

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
