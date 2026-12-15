import { NextResponse } from 'next/server';
import { getApiBlogRows } from '@/content/blog';
import { appCors, appPreflight } from '@/lib/app-cors';
import { toApiArticleSummaries } from '@/lib/blog-api';

/**
 * Les 30 derniers articles du blog, pour « La table » de l'app. Chantier 36,
 * cf. `docs/UX-36-ARTICLES-LA-TABLE.md` §6.
 *
 * Sur le modèle de `/api/episodes` : calculée à chaque lecture, pour qu'un
 * article programmé entre dans la réponse à la minute où sa date passe ;
 * publique et sans jeton, elle ne rend que ce que `/blog` montre déjà, et
 * seulement les champs de la carte. `robots.ts` ferme déjà `/api/` aux
 * moteurs.
 *
 * La base injoignable, elle répond 503 sans cache : l'app affiche alors son
 * fil sans article, et le redemande à la prochaine ouverture.
 */
export const dynamic = 'force-dynamic';

/** L'app web la lit aussi (chantier 51, D7). */
export function OPTIONS() {
  return appPreflight('GET');
}

export async function GET() {
  const rows = await getApiBlogRows();
  if (!rows) {
    return NextResponse.json(
      { error: 'Articles indisponibles' },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...appCors('GET') },
      },
    );
  }

  return NextResponse.json(
    { articles: toApiArticleSummaries(rows, Date.now()) },
    {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
        'X-Robots-Tag': 'noindex',
        ...appCors('GET'),
      },
    },
  );
}
