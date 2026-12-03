// BONEWORDS hand-in: copies the game and its screenshots into the output
// directory, then writes the dossier the judge reads. Runs from any working
// directory: every path is resolved from this file's own location.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoDir, name);
  const to = join(outDir, name);
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  } else {
    mkdirSync(to, { recursive: true });
  }
}

try {
  mkdirSync(outDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`bonewords: dossier.json written (${dossier.length} bytes) from game/ and screenshots/`);
} catch (err) {
  console.error(`bonewords hand-in failed, no dossier written: ${(err as Error).message}`);
  process.exit(1);
}
