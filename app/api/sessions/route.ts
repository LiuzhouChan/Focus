import { NextResponse } from 'next/server';
import { z } from 'zod';
import '@/lib/db/ensure-ready';
import { getById as getCategoryById } from '@/lib/categories/queries';
import {
  ActiveSessionConflict,
  createRunning,
} from '@/lib/sessions/queries';

const ALLOWED_DURATIONS = new Set([5, 15, 25, 45, 60]);

const CreateSessionSchema = z.object({
  categoryId: z.number().int().positive(),
  sceneId: z.string().min(1),
  plannedDurationSeconds: z.number().int().positive().nullable(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = CreateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { categoryId, sceneId, plannedDurationSeconds } = parsed.data;

  if (
    plannedDurationSeconds !== null &&
    !ALLOWED_DURATIONS.has(plannedDurationSeconds / 60)
  ) {
    return NextResponse.json(
      { error: 'plannedDurationSeconds must be one of 5/15/25/45/60 minutes, or null' },
      { status: 400 },
    );
  }

  const category = getCategoryById(categoryId);
  if (!category || category.deletedAt !== null) {
    return NextResponse.json(
      { error: 'Category not found or archived' },
      { status: 400 },
    );
  }

  try {
    const session = createRunning({ categoryId, sceneId, plannedDurationSeconds });
    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    if (err instanceof ActiveSessionConflict) {
      return NextResponse.json(
        { error: 'Another session is already running', active: err.active },
        { status: 409 },
      );
    }
    throw err;
  }
}
