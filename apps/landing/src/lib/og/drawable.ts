import sharp from 'sharp';

/**
 * Une image que Satori sait dessiner.
 *
 * Satori ne lit ni le WebP ni l'AVIF : il ne saute pas l'image, il échoue, et
 * l'aperçu entier retombe sur celui de la marque. Or le back-office range les
 * images des vignettes en WebP. On les passe en PNG, qui garde la
 * transparence des photos détourées, à la taille où l'aperçu les montre.
 */

/** Plus large qu'aucune image de l'aperçu, qui fait 1200 × 630. */
const MAX_SIDE = 640;

const UNREADABLE = new Set(['image/webp', 'image/avif']);

export async function toDrawableImage(
  bytes: Buffer,
  contentType: string,
): Promise<{ bytes: Buffer; type: string }> {
  const type = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!UNREADABLE.has(type)) return { bytes, type: contentType };
  const png = await sharp(bytes)
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer();
  return { bytes: png, type: 'image/png' };
}
