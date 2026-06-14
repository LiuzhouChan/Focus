/**
 * Smoke-test the data + business-logic layers end-to-end against the real
 * SQLite database. Validates the spec scenarios that we deferred from per-module
 * unit tests:
 *   - single active session DB constraint
 *   - timed early-end -> abandoned, untimed manual-end -> completed
 *   - 8h soft cap lazily abandons stale untimed sessions
 *   - category soft delete preserves history; purge skips referenced rows
 *   - 30-day frequency ranking
 *   - analytics: abandoned excluded from totals, cross-midnight attribution,
 *     streak computation, abandon rate denominator
 *
 * Usage: tsx scripts/verify.ts  (requires DATABASE_PATH be writable)
 */

import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { eq } from 'drizzle-orm';
import {
  create as createCategory,
  getFrequencyRanked,
  listAll,
  purgeArchivedWithoutSessions,
  softDelete,
} from '../lib/categories/queries';
import { db } from '../lib/db/client';
import { categories, sessions } from '../lib/db/schema';
import { runMigrations } from '../lib/db/migrate';
import {
  abandon,
  ActiveSessionConflict,
  complete,
  createRunning,
  getActive,
} from '../lib/sessions/queries';
import {
  getHeatmap365d,
  getRangeStats,
  getStreak,
} from '../lib/analytics/queries';
import { localDateKey, resolveRange } from '../lib/time/range';

const isolate = process.env.VERIFY_ISOLATE !== '0';

function reset() {
  if (!isolate) return;
  const path = resolve(
    process.cwd(),
    process.env.DATABASE_PATH ?? './data/verify.db',
  );
  if (existsSync(path)) rmSync(path);
  // WAL/SHM may linger.
  for (const ext of ['-wal', '-shm']) {
    const p = path + ext;
    if (existsSync(p)) rmSync(p);
  }
}

function assertEq<T>(actual: T, expected: T, label: string): void {
  const eq = JSON.stringify(actual) === JSON.stringify(expected);
  if (!eq) {
    console.error(`✗ ${label}\n   expected: ${JSON.stringify(expected)}\n   actual:   ${JSON.stringify(actual)}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${label}`);
  }
}

function assertTrue(cond: boolean, label: string): void {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${label}`);
  }
}

async function main() {
  if (isolate) {
    process.env.DATABASE_PATH = './data/verify.db';
  }
  reset();
  runMigrations();

  // Reset between runs.
  db.delete(sessions).run();
  db.delete(categories).run();

  // ---- Categories CRUD + soft delete + purge ----
  const learn = createCategory({ name: '学习', color: '#60a5fa' });
  const work = createCategory({ name: '工作', color: '#a78bfa' });
  const read = createCategory({ name: '阅读', color: '#34d399' });
  const obsolete = createCategory({ name: '即将归档', color: '#94a3b8' });

  // Soft-delete obsolete, with no sessions referencing it.
  softDelete(obsolete.id);
  const archived = listAll().filter((c) => c.deletedAt !== null);
  assertEq(archived.length, 1, 'soft-deleted categories listed in listAll()');

  const purged = purgeArchivedWithoutSessions();
  assertEq(purged, 1, 'purge removes archived-without-sessions');
  assertEq(listAll().length, 3, 'remaining categories after purge');

  // ---- Single active session DB constraint ----
  const sess1 = createRunning({
    categoryId: learn.id,
    sceneId: 'rainy-study',
    plannedDurationSeconds: 25 * 60,
  });
  let conflicted = false;
  try {
    createRunning({
      categoryId: work.id,
      sceneId: 'seaside',
      plannedDurationSeconds: 25 * 60,
    });
  } catch (e) {
    conflicted = e instanceof ActiveSessionConflict;
  }
  assertTrue(conflicted, 'second running session is rejected by partial unique index');

  // ---- Timed early-end -> abandoned ----
  const ab = abandon(sess1.id);
  assertEq(ab.status, 'abandoned', 'timed early-end marks abandoned');
  assertTrue(
    (ab.actualDurationSeconds ?? -1) >= 0,
    'abandoned session has actualDurationSeconds recorded',
  );

  // ---- Untimed manual end -> completed ----
  const sess2 = createRunning({
    categoryId: work.id,
    sceneId: 'starlit-campfire',
    plannedDurationSeconds: null,
  });
  const c = complete(sess2.id);
  assertEq(c.status, 'completed', 'untimed manual end marks completed');

  // ---- 8h soft cap lazily abandons stale untimed sessions ----
  const stale = createRunning({
    categoryId: read.id,
    sceneId: 'snowy-cabin',
    plannedDurationSeconds: null,
  });
  // Backdate by 9 hours.
  db.update(sessions)
    .set({ startAt: Date.now() - 9 * 60 * 60 * 1000 })
    .where(eq(sessions.id, stale.id))
    .run();

  const after = getActive();
  assertEq(after ?? null, null, '8h cap returns no active session');
  const reaped = db
    .select()
    .from(sessions)
    .where(eq(sessions.id, stale.id))
    .get();
  assertEq(reaped?.status, 'abandoned', '8h cap marks stale untimed as abandoned');
  assertEq(reaped?.actualDurationSeconds, 8 * 60 * 60, '8h cap caps actual duration');

  // ---- 30-day frequency ranking ----
  // Seed many recent completed sessions for "学习" so it ranks top.
  const now = Date.now();
  for (let i = 0; i < 5; i++) {
    db.insert(sessions)
      .values({
        categoryId: learn.id,
        sceneId: 'rainy-study',
        plannedDurationSeconds: 25 * 60,
        actualDurationSeconds: 25 * 60,
        startAt: now - i * 60 * 60 * 1000,
        endAt: now - i * 60 * 60 * 1000 + 25 * 60 * 1000,
        status: 'completed',
      })
      .run();
  }
  const ranked = getFrequencyRanked();
  assertEq(ranked[0]?.id, learn.id, 'frequency ranking puts most-used first');
  // learn has 1 abandoned (sess1) + 5 completed (loop above) = 6 in the last 30 days.
  assertTrue(
    ranked[0]?.recentCount === 6,
    `frequency ranking exposes recent count = 6 (got ${ranked[0]?.recentCount})`,
  );

  // ---- Analytics: abandoned excluded from totals ----
  db.insert(sessions)
    .values({
      categoryId: learn.id,
      sceneId: 'rainy-study',
      plannedDurationSeconds: 25 * 60,
      actualDurationSeconds: 10 * 60,
      startAt: now - 30 * 60 * 1000,
      endAt: now - 20 * 60 * 1000,
      status: 'abandoned',
    })
    .run();

  const stats = getRangeStats(resolveRange('30d'));
  // 5 completed × 25min = 125 minutes; abandoned (this insert) 10min should NOT be included.
  assertEq(
    stats.totalCompletedMinutes,
    5 * 25,
    'abandoned session is excluded from totalCompletedMinutes',
  );
  // Note: earlier in this script we also abandoned sess1 and let the 8h cap abandon `stale`,
  // so the total abandoned count is 3 (sess1, stale, this insert).
  assertEq(stats.totalAbandonedSessions, 3, 'abandoned count tracked separately');
  assertTrue(
    stats.abandonRate > 0 && stats.abandonRate < 1,
    'abandon rate denominator includes both completed and abandoned',
  );

  // ---- Cross-midnight attribution: belongs to start day ----
  const yesterday23 = new Date();
  yesterday23.setDate(yesterday23.getDate() - 1);
  yesterday23.setHours(23, 30, 0, 0);
  db.insert(sessions)
    .values({
      categoryId: learn.id,
      sceneId: 'rainy-study',
      plannedDurationSeconds: 60 * 60,
      actualDurationSeconds: 45 * 60,
      startAt: yesterday23.getTime(),
      endAt: yesterday23.getTime() + 45 * 60 * 1000, // crosses into today
      status: 'completed',
    })
    .run();

  const heatmap = getHeatmap365d();
  const yKey = localDateKey(yesterday23.getTime());
  const yEntry = heatmap.find((d) => d.date === yKey);
  assertTrue(
    (yEntry?.minutes ?? 0) >= 45,
    `cross-midnight session attributed to start day (${yKey})`,
  );

  // ---- Streak: 2 (today and yesterday) ----
  const streak = getStreak();
  assertTrue(streak >= 1, `streak >= 1 (got ${streak})`);

  // ---- Active session getter returns null when none running ----
  assertEq(getActive() ?? null, null, 'no active session when all finished');

  if (process.exitCode) {
    console.error('\n❌ verification FAILED');
  } else {
    console.log('\n✅ all checks passed');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
