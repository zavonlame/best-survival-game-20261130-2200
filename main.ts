// Emberfall — Survive the Ashen Wilds. The hand-in program for the
// best-survival-game bounty (Node 22, standard library only): it copies the
// game's static files and its screenshots beside this file into the output
// directory and writes the dossier the judge reads, using the kit's vendored
// library. It runs twice on the grader and both runs must write the same
// bytes, so it reads nothing but the repository and writes nothing but the
// output: no network, no browser, no clock, no randomness of its own.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// What this entry is, in one line, for anyone reading the hand-in: a
// complete survival game, not a demo — gathering, crafting, hunger, cold,
// night creatures with glowing eyes, weather, and a beacon to light.
const ENTRY_TEXT = 'Emberfall: a top-down 2D survival game — gather wood, stone and berries, craft a campfire, a lean-to and a torch, survive the ashwraith nights, and light the beacon at the stone circle to win.';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses exactly where the gate would.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Copy a tree of plain files, refusing anything that is not one.
function copyPlainTree(from: string, to: string, label: string): void {
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      mkdirSync(dst, { recursive: true });
      copyPlainTree(src, dst, label);
    } else if (entry.isFile()) {
      cpSync(src, dst);
    } else {
      fail(`${label}/${entry.name} is not a plain file or directory`);
    }
  }
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) fail('game/ is missing');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) fail('screenshots/ is missing');

  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  copyPlainTree(gameDir, join(outDir, 'game'), 'game');
  copyPlainTree(shotsDir, join(outDir, 'screenshots'), 'screenshots');

  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  } catch (err) {
    if (err instanceof DossierError) {
      fail(`no dossier.json written: buildDossier refuses this entry: ${err.message}`);
    }
    throw err;
  }

  console.log(`main.ts: wrote ${outDir} — ${ENTRY_TEXT}`);
}

main();
