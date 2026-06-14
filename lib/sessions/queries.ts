import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { sessions, type Session } from '@/lib/db/schema';

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;
const EIGHT_HOURS_SECONDS = 8 * 60 * 60;

export class ActiveSessionConflict extends Error {
  constructor(public active: Session) {
    super('Another session is already running');
  }
}

export interface CreateRunningInput {
  categoryId: number;
  sceneId: string;
  /** null = open-ended (free-form) session */
  plannedDurationSeconds: number | null;
}

export function createRunning(input: CreateRunningInput): Session {
  try {
    return db
      .insert(sessions)
      .values({
        categoryId: input.categoryId,
        sceneId: input.sceneId,
        plannedDurationSeconds: input.plannedDurationSeconds,
        status: 'running',
        startAt: Date.now(),
      })
      .returning()
      .get();
  } catch (err) {
    const message = (err as Error).message ?? '';
    if (message.includes('UNIQUE') || message.includes('idx_active_session')) {
      const active = getActiveRaw();
      if (active) throw new ActiveSessionConflict(active);
    }
    throw err;
  }
}

function getActiveRaw(): Session | undefined {
  return db
    .select()
    .from(sessions)
    .where(eq(sessions.status, 'running'))
    .get();
}

/**
 * Return the active session, lazily abandoning expired open-ended ones first.
 */
export function getActive(): Session | undefined {
  abandonExpiredUntimed();
  return getActiveRaw();
}

/**
 * Auto-abandon open-ended sessions that have been running for over 8h.
 */
export function abandonExpiredUntimed(): number {
  const now = Date.now();
  const cutoff = now - EIGHT_HOURS_MS;

  const expired = db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.status, 'running'),
        isNull(sessions.plannedDurationSeconds),
        lt(sessions.startAt, cutoff),
      ),
    )
    .all();

  if (expired.length === 0) return 0;

  for (const row of expired) {
    const endAt = row.startAt + EIGHT_HOURS_MS;
    db.update(sessions)
      .set({
        endAt,
        actualDurationSeconds: EIGHT_HOURS_SECONDS,
        status: 'abandoned',
      })
      .where(eq(sessions.id, row.id))
      .run();
  }
  return expired.length;
}

export class SessionNotRunning extends Error {
  constructor() {
    super('Session is not in running state');
  }
}

function finalize(
  id: number,
  status: 'completed' | 'abandoned',
): Session {
  const current = db.select().from(sessions).where(eq(sessions.id, id)).get();
  if (!current) throw new Error('Session not found');
  if (current.status !== 'running') throw new SessionNotRunning();

  const endAt = Date.now();
  const elapsedSeconds = Math.max(0, Math.round((endAt - current.startAt) / 1000));

  return db
    .update(sessions)
    .set({
      endAt,
      actualDurationSeconds: elapsedSeconds,
      status,
    })
    .where(eq(sessions.id, id))
    .returning()
    .get();
}

export function complete(id: number): Session {
  return finalize(id, 'completed');
}

export function abandon(id: number): Session {
  return finalize(id, 'abandoned');
}

export function countRunning(): number {
  return (
    db
      .select({ n: sql<number>`COUNT(*)` })
      .from(sessions)
      .where(eq(sessions.status, 'running'))
      .get()?.n ?? 0
  );
}
