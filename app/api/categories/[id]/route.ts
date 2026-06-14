import { NextResponse } from 'next/server';
import { z } from 'zod';
import '@/lib/db/ensure-ready';
import { getById, softDelete, update } from '@/lib/categories/queries';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const UpdateCategorySchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  color: z.string().regex(HEX_COLOR).optional(),
  sortOrder: z.number().int().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseId(value: string): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });

  if (!getById(id)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = UpdateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const category = update(id, parsed.data);
  return NextResponse.json({ category });
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });

  const result = softDelete(id);
  if (!result) {
    return NextResponse.json({ error: 'Not found or already archived' }, { status: 404 });
  }
  return NextResponse.json({ category: result });
}
