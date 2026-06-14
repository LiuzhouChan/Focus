import { NextResponse } from 'next/server';
import { z } from 'zod';
import '@/lib/db/ensure-ready';
import {
  create,
  getFrequencyRanked,
  listAll,
} from '@/lib/categories/queries';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const CreateCategorySchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(HEX_COLOR, '颜色必须是 #RRGGBB 格式'),
});

export function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get('all') === '1') {
    return NextResponse.json({ items: listAll() });
  }
  return NextResponse.json({ items: getFrequencyRanked() });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = CreateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const category = create(parsed.data);
  return NextResponse.json({ category }, { status: 201 });
}
