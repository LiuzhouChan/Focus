import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export type DB = BetterSQLite3Database<typeof schema> & {
  $client: Database.Database;
};

const DEFAULT_DB_PATH = './data/focus.db';

function resolveDbPath(): string {
  const raw = process.env.DATABASE_PATH ?? DEFAULT_DB_PATH;
  return resolve(process.cwd(), raw);
}

function ensureParentDir(filePath: string): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function createConnection(): DB {
  const dbPath = resolveDbPath();
  ensureParentDir(dbPath);

  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('synchronous = NORMAL');

  const db = drizzle(sqlite, { schema }) as DB;
  // Expose underlying connection for migrations / backup tooling.
  (db as DB).$client = sqlite;
  return db;
}

// HMR-friendly singleton: reuse the connection across dev hot reloads
// to avoid leaking native handles.
declare global {
  // eslint-disable-next-line no-var
  var __focusDb__: DB | undefined;
}

export const db: DB =
  globalThis.__focusDb__ ??
  (globalThis.__focusDb__ = createConnection());

export function getDbPath(): string {
  return resolveDbPath();
}
