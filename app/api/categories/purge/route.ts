import { NextResponse } from 'next/server';
import '@/lib/db/ensure-ready';
import { purgeArchivedWithoutSessions } from '@/lib/categories/queries';

export function DELETE() {
  const purged = purgeArchivedWithoutSessions();
  return NextResponse.json({ purged });
}
