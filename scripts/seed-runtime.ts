import { db } from '../lib/db/client';
import { categories } from '../lib/db/schema';

export const DEFAULT_CATEGORIES = [
  { name: '学习', color: '#60a5fa', sortOrder: 0 },
  { name: '工作', color: '#a78bfa', sortOrder: 1 },
  { name: '阅读', color: '#34d399', sortOrder: 2 },
  { name: '锻炼', color: '#fb923c', sortOrder: 3 },
] as const;

let seeded = false;

export function runSeed(): void {
  if (seeded) return;
  seeded = true;

  try {
    const existing = db.select({ id: categories.id }).from(categories).limit(1).all();
    if (existing.length > 0) return;

    db.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ ...c }))).run();
    console.log('[seed] inserted default categories');
  } catch (err) {
    seeded = false;
    // Don't crash startup if the table doesn't exist yet (migrations skipped).
    console.warn('[seed] skipped:', (err as Error).message);
  }
}
