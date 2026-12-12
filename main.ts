// Lantern Cartographer — entry packager.
// Copies the static game and its screenshots into the output directory and
// writes dossier.json with the kit's buildDossier, so the handed-in dossier
// always matches the files beside it. Node standard library only.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
// Clear stale copies first so a renamed/removed file never lingers in the entry.
for (const stale of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(out, stale), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
const countFiles = (dir: string): number =>
  readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? countFiles(join(dir, e.name)) : 1), 0);
console.log(`game files: ${countFiles(join(out, 'game'))}, screenshots: ${countFiles(join(out, 'screenshots'))}`);

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Lantern Cartographer packed into ${out} (dossier ${dossier.length} bytes)`);
