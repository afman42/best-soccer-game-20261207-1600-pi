// Node 22, standard library only. Package the static game and real browser captures.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const source = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn() {
  const toSource = relative(output, source);
  if (toSource === '' || (toSource !== '..' && !toSource.startsWith('..' + sep))) {
    throw new Error('Choose an output directory that is not the source repository or its ancestor.');
  }
  for (const protectedTree of ['game', 'screenshots', 'vendor', '.git']) {
    const inside = relative(join(source, protectedTree), output);
    if (inside === '' || (!inside.startsWith('..' + sep) && inside !== '..')) throw new Error('Output cannot be inside a source asset directory.');
  }
  const pictures = readdirSync(join(source, 'screenshots')).filter(n => !n.startsWith('.'));
  if (pictures.length < 3 || pictures.length > 4) throw new Error(`Need 3 or 4 screenshots; found ${pictures.length}.`);
  // Validate the source first: failed caps leave the previous hand-in untouched.
  const expected = buildDossier(source, caps);
  mkdirSync(output, { recursive: true });
  for (const folder of ['game', 'screenshots']) {
    rmSync(join(output, folder), { recursive: true, force: true });
    cpSync(join(source, folder), join(output, folder), { recursive: true });
  }
  const dossier = join(output, 'dossier.json');
  if (existsSync(dossier)) rmSync(dossier);
  const actual = buildDossier(output, caps);
  if (!Buffer.from(actual).equals(Buffer.from(expected))) throw new Error('Copy verification failed.');
  writeFileSync(dossier, actual);
  console.log(`Lantern League ready: ${dossier}`);
}
try { handIn(); }
catch (error) {
  console.error(error instanceof DossierError ? `Dossier refused${error.limit ? ` (${error.limit})` : ''}: ${error.message}` : `Hand-in failed: ${(error as Error).message}`);
  process.exitCode = 1;
}
