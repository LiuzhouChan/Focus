import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, getDbPath } from './client';

const MIGRATIONS_FOLDER = resolve(process.cwd(), 'lib/db/migrations');

function hasPendingMigrations(): boolean {
  if (!existsSync(MIGRATIONS_FOLDER)) return false;
  // Heuristic: any .sql files present means there *might* be pending work.
  // The migrator itself is idempotent (tracks state in __drizzle_migrations).
  return readdirSync(MIGRATIONS_FOLDER).some((f) => f.endsWith('.sql'));
}

function backupDb(): string | null {
  const dbPath = getDbPath();
  if (!existsSync(dbPath)) return null;

  const backupsDir = resolve(dirname(dbPath), 'backups');
  if (!existsSync(backupsDir)) mkdirSync(backupsDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = join(backupsDir, `focus.${timestamp}.db`);
  copyFileSync(dbPath, dest);
  return dest;
}

let migrated = false;

export function runMigrations(): void {
  if (migrated) return;
  migrated = true;

  if (!hasPendingMigrations()) return;

  const backupPath = backupDb();
  if (backupPath) {
    console.log(`[migrate] backup saved to ${backupPath}`);
  }

  try {
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log('[migrate] migrations applied');
  } catch (err) {
    migrated = false;
    throw err;
  }
}
