import { NextResponse } from 'next/server';
import '@/lib/db/ensure-ready';
import { getActive } from '@/lib/sessions/queries';

export function GET() {
  const session = getActive() ?? null;
  return NextResponse.json({ session });
}
