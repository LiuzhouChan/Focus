import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import manifest from '../lib/scenes/scenes.manifest.json' with { type: 'json' };

interface SceneEntry {
  id: string;
  bgUrl: string;
  audioUrl: string;
}

interface Manifest {
  scenes: SceneEntry[];
  bell?: { url: string; path: string };
}

const m = manifest as Manifest;

async function downloadIfMissing(url: string, destAbs: string): Promise<void> {
  if (existsSync(destAbs)) {
    console.log(`  skip  ${destAbs} (exists)`);
    return;
  }
  mkdirSync(dirname(destAbs), { recursive: true });

  console.log(`  fetch ${url}`);
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
      Referer: 'https://pixabay.com/',
      Accept: '*/*',
    },
    redirect: 'follow',
  });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed (${res.status}) ${url}`);
  }

  const tmp = `${destAbs}.part`;
  await pipeline(
    Readable.fromWeb(res.body as never),
    createWriteStream(tmp),
  );
  // Rename only on success so partial files never look complete.
  const { renameSync } = await import('node:fs');
  renameSync(tmp, destAbs);
  console.log(`  saved ${destAbs}`);
}

function publicScenePath(sceneId: string, file: string): string {
  return resolve(process.cwd(), 'public', 'scenes', sceneId, file);
}

async function main() {
  for (const scene of m.scenes) {
    console.log(`[scene] ${scene.id}`);
    try {
      await downloadIfMissing(scene.bgUrl, publicScenePath(scene.id, 'bg.jpg'));
      await downloadIfMissing(
        scene.audioUrl,
        publicScenePath(scene.id, 'ambient.mp3'),
      );
    } catch (err) {
      console.warn(
        `  warn  failed for scene "${scene.id}": ${(err as Error).message}`,
      );
    }
  }

  if (m.bell) {
    console.log('[bell]');
    const bellDest = resolve(process.cwd(), 'public', m.bell.path.replace(/^\//, ''));
    try {
      await downloadIfMissing(m.bell.url, bellDest);
    } catch (err) {
      console.warn(`  warn  failed for bell: ${(err as Error).message}`);
    }
  }

  console.log('[scenes] done');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
