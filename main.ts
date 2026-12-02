// DUSTLINE RUSH — hand-in program.
//
// Runs the game headlessly (stages every screenshot, proves the race can
// reach lap 2 and be finished), then writes the entry dossier as
// deterministic canonical JSON. Run it from the repository root:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier is byte-identical across runs for the same tree.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { checkStages } from './game/src/shots.js';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || 'out');
const shotsPath = join(repoRoot, 'shots.json');
const dossierPath = join(outDir, 'dossier.json');

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main(): void {
  // 1. The shot list is the contract for the screenshots on disk.
  if (!existsSync(shotsPath)) fail(`shots.json is missing at ${shotsPath}`);
  let shots: unknown;
  try {
    shots = JSON.parse(readFileSync(shotsPath, 'utf8'));
  } catch (err) {
    fail(`shots.json does not parse: ${String(err)}`);
  }
  if (!Array.isArray(shots) || shots.length < 3) {
    fail(`shots.json must list at least 3 shots, found ${Array.isArray(shots) ? shots.length : 'none'}`);
  }
  for (const shot of shots as Array<Record<string, unknown>>) {
    if (typeof shot.name !== 'string' || typeof shot.query !== 'string') {
      fail('every shot in shots.json needs a string name and query');
    }
    if (!existsSync(join(repoRoot, 'screenshots', shot.name))) {
      fail(`screenshot listed in shots.json is missing: screenshots/${shot.name}`);
    }
  }
  console.log(`main.ts: ${shots.length} shots listed, all present on disk`);

  // 2. Prove the game itself plays: stage every shot in-process and check
  // the race reaches lap 2 mid-race and a finish afterwards.
  const stages = checkStages();
  if (!stages.ok) fail(`headless stage check failed: ${stages.problems.join('; ')}`);
  console.log(
    `main.ts: stages ok — play lap ${stages.play.lap} at ${stages.play.speed} u/s, ` +
    `finish at ${stages.finish.time.toFixed(2)}s, place ${stages.finish.place}`,
  );

  // 3. Build the dossier from this tree and write it out.
  const dossier = buildDossier(repoRoot, {
    text_max_bytes: 1024 * 1024,
    screenshots: { max: 4, max_bytes: 512 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(dossierPath, dossier);
  console.log(`main.ts: wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
