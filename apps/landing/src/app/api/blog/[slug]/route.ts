import { NextResponse } from 'next/server';
import { getApiBlogPostRow } from '@/content/blog';
import { appCors, appPreflight } from '@/lib/app-cors';
import { isBlogSlug, toApiArticle } from '@/lib/blog-api';

/**
 * Un article entier, pour l'écran que l'app dessine elle-même (D1). Chantier
 * 36, cf. `docs/UX-36-ARTICLES-LA-TABLE.md` §6.
 *
 * Les champs de `/api/blog`, plus les auteurs, le document tel que rangé et
 * les épisodes liés au format de `/api/episodes`. 404 sans cache quand
 * l'article n'est pas visible, ou que son adresse ne peut pas en être une :
 * l'app montre alors son état vide, et un article remis en ligne se relit
 * aussitôt. 503 sans cache quand la base ne répond pas.
 */
export const dynamic = 'force-dynamic';

const notCached = () => ({
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
  ...appCors('GET'),
});

function notFound() {
  return NextResponse.json({ error: 'Article introuvable' }, { status: 404, headers: notCached() });
}

/** L'app web la lit aussi (chantier 51, D7). */
export function OPTIONS() {
  return appPreflight('GET');
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isBlogSlug(slug)) return notFound();

  const result = await getApiBlogPostRow(slug);
  if (!result) {
    return NextResponse.json(
      { error: 'Article indisponible' },
      { status: 503, headers: notCached() },
    );
  }

  // Le site lui-même, pour un épisode lié que sa plateforme n'a pas encore
  // repris : la même adresse que dans `/api/episodes`.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com';
  const article = result.row ? toApiArticle(result.row, Date.now(), siteUrl) : null;
  if (!article) return notFound();

  return NextResponse.json(
    { article },
    {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
        'X-Robots-Tag': 'noindex',
        ...appCors('GET'),
      },
    },
  );
}
