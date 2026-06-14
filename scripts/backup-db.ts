import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const DEFAULT_DB_PATH = './data/focus.db';

function main(): void {
  const dbPath = resolve(
    process.cwd(),
    process.env.DATABASE_PATH ?? DEFAULT_DB_PATH,
  );

  if (!existsSync(dbPath)) {
    console.error(`[backup] no database found at ${dbPath}`);
    process.exit(1);
  }

  const backupsDir = resolve(dirname(dbPath), 'backups');
  if (!existsSync(backupsDir)) mkdirSync(backupsDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = join(backupsDir, `focus.${timestamp}.db`);
  copyFileSync(dbPath, dest);
  console.log(dest);
}

main();
