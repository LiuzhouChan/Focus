import { runMigrations } from '../lib/db/migrate';
import { runSeed } from './seed-runtime';

runMigrations();
runSeed();
console.log('[seed] done');
