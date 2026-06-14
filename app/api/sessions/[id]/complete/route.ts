import { NextResponse } from 'next/server';
import '@/lib/db/ensure-ready';
import { complete, SessionNotRunning } from '@/lib/sessions/queries';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: Request, ctx: RouteContext) {
  const { id: idStr } = await ctx.params;
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }

  try {
    const session = complete(id);
    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof SessionNotRunning) {
      return NextResponse.json({ error: 'Session not running' }, { status: 409 });
    }
    if ((err as Error).message === 'Session not found') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    throw err;
  }
}
