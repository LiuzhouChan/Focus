/**
 * Side-effect module: ensures DB schema is migrated and default categories
 * are seeded before any business-logic query runs. Safe to import multiple
 * times — work happens at most once per process.
 *
 * Import this from every API route handler:
 *   import '@/lib/db/ensure-ready';
 */

import { runMigrations } from './migrate';
import { runSeed } from '../../scripts/seed-runtime';

let prepared = false;

function prepare(): void {
  if (prepared) return;
  prepared = true;
  try {
    runMigrations();
    runSeed();
  } catch (err) {
    prepared = false;
    throw err;
  }
}

prepare();
