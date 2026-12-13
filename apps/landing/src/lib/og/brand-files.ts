import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Un fichier du paquet de marque, lu sur le disque pour une image d'aperçu
 * (chantier 48) : Satori ne charge rien par une adresse relative. Le
 * chemin part de l'app, ou de la racine du dépôt dans le build standalone,
 * comme Gasoek One (`fonts.ts`). Chaque fichier lu doit figurer dans
 * `outputFileTracingIncludes` de `next.config.ts`, sans quoi le build
 * standalone ne l'emporte pas.
 */
const cache = new Map<string, Promise<Buffer>>();

export function readBrandFile(relative: string): Promise<Buffer> {
  let read = cache.get(relative);
  if (!read) {
    read = readFile(path.join(process.cwd(), '../../packages/brand/assets', relative)).catch(() =>
      readFile(path.join(process.cwd(), 'packages/brand/assets', relative)),
    );
    // Un échec ne reste pas en cache : la lecture suivante réessaie.
    read.catch(() => cache.delete(relative));
    cache.set(relative, read);
  }
  return read;
}

/** Une image PNG du paquet de marque, en adresse de données ; `null` si elle manque. */
export async function brandPngDataUrl(relative: string): Promise<string | null> {
  try {
    return `data:image/png;base64,${(await readBrandFile(relative)).toString('base64')}`;
  } catch {
    return null;
  }
}
