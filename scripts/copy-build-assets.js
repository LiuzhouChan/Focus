// Copy assets required at runtime by .next/standalone/server.js.
// Next.js produces standalone/, but the bundle expects public/ and
// .next/static/ to sit next to server.js. We mirror them here.

import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const standaloneDir = resolve(root, '.next/standalone');

if (!existsSync(standaloneDir)) {
  console.warn('[copy-build-assets] no .next/standalone — skipping');
  process.exit(0);
}

const targets = [
  {
    src: resolve(root, 'public'),
    dst: resolve(standaloneDir, 'public'),
    optional: true,
  },
  {
    src: resolve(root, '.next/static'),
    dst: resolve(standaloneDir, '.next/static'),
    optional: false,
  },
];

for (const { src, dst, optional } of targets) {
  if (!existsSync(src)) {
    if (optional) {
      console.log(`[copy-build-assets] skip (missing) ${src}`);
      continue;
    }
    console.error(`[copy-build-assets] required asset missing: ${src}`);
    process.exit(1);
  }
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true });
  console.log(`[copy-build-assets] ${src} -> ${dst}`);
}
