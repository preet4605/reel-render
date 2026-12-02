import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const cacheDirs = [
  process.env.FILM_STUDIO_CACHE,
  path.join(os.homedir(), '.cache', 'film-studio'),
  '/root/.cache/film-studio',
].filter(Boolean);

const candidates = [
  new URL('../package.json', import.meta.url),
  ...cacheDirs.map((d) => path.join(d, 'package.json')),
];

let mod = null;
for (const target of candidates) {
  try {
    mod = createRequire(target)('@napi-rs/canvas');
    break;
  } catch (_) {}
}

if (!mod) {
  throw new Error(
    `Missing @napi-rs/canvas (checked engine/node_modules and ${cacheDirs.join(', ')}). Run scripts/setup_phone.sh.`
  );
}

export const { createCanvas, GlobalFonts, loadImage, Image, Path2D } = mod;
export default mod;
