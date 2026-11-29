// Package the entry: copy the playable game and its screenshots into the output
// directory, then write the dossier that describes them. Node 22, stdlib only.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

try {
  mkdirSync(out, { recursive: true });
  for (const dir of ['game', 'screenshots']) {
    cpSync(dir, join(out, dir), { recursive: true });
  }
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier error: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
