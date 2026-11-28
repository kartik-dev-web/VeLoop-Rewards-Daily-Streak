// Usage: npm run assets   (reads ../../Daily_Streak/*.png, writes src/assets/rewards/*.webp)
// Originals are never modified. Re-run whenever the supplied assets change.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '../../../Daily_Streak');
const OUT = path.resolve(here, '../src/assets/rewards');

// [source file, output name, max width px (≈2-3x the largest display size)]
const JOBS = [
  ['VEs_Coin.png', 'coin', 360],
  ['Day-4.png', 'gift-box', 360],
  ['Day-5.png', 'amazon-card', 420],
  ['Day-7.png', 'crown', 420],
  ['Top_Left.png', 'hero-gift', 640],
  ['Top_right.png', 'hero-crown', 820],
  ['Mobile_Hero.png', 'hero-mobile', 1100],
  ['Flame.png', 'flame', 160],
  ['Stay_Active.png', 'why-stay-active', 200],
  ['Bigger_Streak.png', 'why-bigger-streak', 200],
  ['Exclusive-reward.png', 'why-exclusive', 200],
  ['Trust.png', 'why-trust', 200],
];

await mkdir(OUT, { recursive: true });
for (const [file, name, width] of JOBS) {
  const out = path.join(OUT, `${name}.webp`);
  const info = await sharp(path.join(SRC, file))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 85, alphaQuality: 90, effort: 5 })
    .toFile(out);
  console.log(`${name}.webp  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
}
