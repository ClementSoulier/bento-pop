/**
 * Les neuf Popys grisées des médailles à débloquer, chantier 42 (b01, b03) :
 * `packages/brand/assets/mascot/gris/popy-<nom>.png`, à côté des originaux.
 *
 * Le design grise la Popy par `filter: grayscale(1)` puis l'atténue de moitié
 * (`.mbp-achievement.is-locked img`). React Native 0.86 ne grise pas sur iOS
 * tant que `enableSwiftUIBasedFilters` est éteint, et ce drapeau est natif :
 * la mise à jour à distance ne peut pas l'allumer. Les images grisées, elles,
 * partent avec elle. L'atténuation reste à l'écran (`opacity`).
 *
 * Le gris est celui du filtre CSS `grayscale(1)` : la luminance des
 * composantes sRGB telles quelles, 0,2126 R + 0,7152 G + 0,0722 B, sans
 * toucher à la transparence. Mêmes dimensions que l'original : les découpes
 * de `popy-crops.ts` s'y appliquent.
 *
 * `sharp` vient de la landing, remonté à la racine du dépôt. Un dossier en
 * argument écrit ailleurs (pour comparer) : `node scripts/popy-gris.mjs /tmp/x`.
 *
 *   node scripts/popy-gris.mjs
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const mascot = join(here, '../../../packages/brand/assets/mascot');
const out = process.argv[2] ?? join(mascot, 'gris');
mkdirSync(out, { recursive: true });

const files = readdirSync(mascot).filter((name) => /^popy-[a-z-]+\.png$/.test(name));
for (const name of files) {
  const { data, info } = await sharp(join(mascot, name))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }
  const packed = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
  writeFileSync(join(out, name), packed);
  console.log(`${name}  ${Math.round(packed.length / 1024)} Ko`);
}
