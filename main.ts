// Sunbreak Curling Club — entrypoint the make.fun grader runs (Node 22).
// It hands the game in exactly as the bounty asks: copy game/ and
// screenshots/ from this repository into the output directory (/output in
// the grader, MAKEFUN_OUTPUT_DIR elsewhere), then write dossier.json with
// the kit's own buildDossier so the dossier matches the shipped files byte
// for byte. The copy is sorted and timestamp-free, so two runs of this
// program write identical bytes.
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// Caps from the competition gate: dossier text budget, at most 4
// screenshots of at most 256 KiB, game tree within 993 entries / 48 MiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listFiles(dir: string, base: string = dir): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full, base));
    else if (entry.isFile()) found.push(relative(base, full));
    else throw new Error(`refusing non-regular file in entry: ${full}`);
  }
  return found.sort();
}

function copyTree(name: string): number {
  const source = join(repoRoot, name);
  if (!existsSync(source) || !statSync(source).isDirectory()) {
    throw new Error(`missing ${name}/ directory next to main.ts`);
  }
  const files = listFiles(source);
  for (const rel of files) {
    const target = join(outputDir, name, rel);
    if (!resolve(target).startsWith(outputDir + sep)) {
      throw new Error(`path escapes output directory: ${rel}`);
    }
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(source, rel), target);
    // Sources may be read-only (0444) in the grader; make the copy
    // writable so a rerun can overwrite or clean it up.
    chmodSync(target, 0o644);
  }
  return files.length;
}

function main(): void {
  // Start from a clean output so stale files can never leak into a run,
  // but never delete anything outside the resolved output directory.
  if (outputDir === '/' || outputDir === repoRoot) {
    throw new Error(`refusing unsafe output directory: ${outputDir}`);
  }
  // The grader's /output itself cannot be removed (its parent is
  // read-only for the grader user), so empty its contents instead of
  // deleting and recreating the directory.
  mkdirSync(outputDir, { recursive: true });
  for (const entry of readdirSync(outputDir)) {
    rmSync(join(outputDir, entry), { recursive: true, force: true });
  }

  const gameFiles = copyTree('game');
  const shotFiles = copyTree('screenshots');
  if (shotFiles < 3 || shotFiles > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shotFiles}`);
  }

  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `sunbreak-curling: copied ${gameFiles} game files and ${shotFiles} screenshots, ` +
    `dossier.json ${dossier.length} bytes -> ${outputDir}`,
  );
}

main();
