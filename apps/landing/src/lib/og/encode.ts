import 'server-only';
import type { ImageResponse } from 'next/og';
import { encodeJpeg } from './jpeg';
import { KeptImages, imageKey } from './kept';

/**
 * Construction de la réponse HTTP de l'image Open Graph.
 *
 * L'encodage lui-même vit dans `jpeg.ts`, testable ; ce module ajoute les
 * en-têtes et le repli. En cas d'échec de l'encodage on renvoie le PNG
 * d'origine plutôt que rien : un aperçu trop lourd vaut mieux qu'une
 * absence d'aperçu.
 */

/** Durée de cache annoncée aux robots d'aperçu et aux intermédiaires. */
const CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

export const OG_CONTENT_TYPE = 'image/jpeg';

function jpegResponse(jpeg: Uint8Array<ArrayBuffer>): Response {
  return new Response(jpeg, {
    headers: {
      'Content-Type': OG_CONTENT_TYPE,
      'Content-Length': String(jpeg.byteLength),
      'Cache-Control': CACHE_CONTROL,
    },
  });
}

/** Une centaine d'aperçus de 60 à 80 Ko : moins de 10 Mo de mémoire. */
const kept = new KeptImages(100);

/**
 * L'aperçu déjà fabriqué pour ce même contenu, ou celui que `build` fabrique.
 *
 * `shown` est tout ce que l'image montre, cf. `kept.ts`. Un aperçu incomplet,
 * une illustration ou une police n'ayant pas répondu à temps, est servi mais
 * jamais gardé : la demande suivante retente sa chance.
 */
export async function keptJpegResponse(
  shown: unknown,
  build: () => Promise<{ image: ImageResponse; complete: boolean }>,
): Promise<Response> {
  const key = imageKey(shown);
  const known = kept.get(key);
  if (known) return jpegResponse(new Uint8Array(known));

  const { image, complete } = await build();
  const response = await toJpegResponse(image);
  if (complete && response.headers.get('Content-Type') === OG_CONTENT_TYPE) {
    kept.set(key, new Uint8Array(await response.clone().arrayBuffer()));
  }
  return response;
}

export async function toJpegResponse(image: ImageResponse): Promise<Response> {
  const png = Buffer.from(await image.arrayBuffer());

  try {
    return jpegResponse(new Uint8Array(await encodeJpeg(png)));
  } catch (error) {
    console.error('[og] encodage JPEG échoué, PNG servi tel quel:', error);
    return new Response(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': CACHE_CONTROL },
    });
  }
}
