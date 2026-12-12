import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import type { AlbumBox } from '@bento-pop/supabase-mobile/bento';
import { boxHTML } from '@bento-pop/ui/vignette';
import '@bento-pop/ui/vignette.css';
import { BentoCallToAction, BentoPageShell } from '@/components/bento/BentoPageShell';
import { CALL_TO_ACTION_BLURB, COLLECTION_BLURB } from '@/components/bento/BentoPublicView';
import { StampLink } from '@/components/StampButton';
import { boxItems, optimizedVignetteImage, vignettePopySrc } from '@/components/vignette/draw';
import { fredokaSemiCondensed } from '@/components/vignette/font';
import { boxDescription, boxPath, boxTitle } from '@/lib/bento/box';
import { getCompleteBox } from '@/lib/bento/box-lookup';
import { bentoPath } from '@/lib/bento/metadata';
import { canonicalPseudo, needsCanonicalRedirect } from '@/lib/bento/pseudo';
import { smartAppBanner } from '@/lib/bento/stores';
import styles from './page.module.css';

/**
 * La boîte partagée, `bento-pop.com/boite/<pseudo>/<série>`, chantier 48
 * (w02, §8 de `docs/UX-48-WEB.md`) : ce qu'ouvre le lien de « Partager la
 * boîte » quand l'image ne part pas (D10). La boîte complète, son nom, à qui
 * elle est, « Voir sa collection » et « Compose le tien » ; son aperçu de
 * lien est `opengraph-image.tsx`.
 *
 * Hors de `/u/` (D5) : la 2.0.0 prend `/u/*` et s'ouvrirait sur un écran
 * qu'elle ne connaît pas. Une boîte pas complète, un compte pas gardé, la
 * collection éteinte : 404.
 */

export const revalidate = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com';

/** La largeur du dessin, en points ; `page.module.css` la cale sur sa colonne. */
const BOX_WIDTH = 360;
const CASE_IMAGE_PIXELS = 384;

type PageProps = { params: Promise<{ pseudo: string; serie: string }> };

/**
 * Aucune boîte au build : elles naissent des partages. La liste, même vide,
 * est ce qui dit à Next de garder la page en cache après sa première visite ;
 * sans elle, `revalidate` ne fait rien et chaque visite relit la base.
 */
export function generateStaticParams(): Array<{ pseudo: string; serie: string }> {
  return [];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { pseudo: requested, serie } = await params;
  if (needsCanonicalRedirect(requested)) return {};
  const lookup = await getCompleteBox(requested, serie);
  if (lookup.kind !== 'found') {
    return lookup.kind === 'moved'
      ? {}
      : { title: 'Boîte introuvable', robots: { index: false, follow: true } };
  }
  const path = boxPath(lookup.pseudo, serie);
  const title = boxTitle(lookup.box, lookup.pseudo);
  const description = boxDescription(lookup.box, lookup.pseudo);
  return {
    title,
    description,
    alternates: { canonical: path },
    // Une page de partage, pas une page à trouver par un moteur : la page du
    // compte, elle, suit sa règle d'indexation.
    robots: { index: false, follow: true },
    openGraph: { type: 'website', title, description, url: path },
    twitter: { card: 'summary_large_image', title, description },
    other: {
      'apple-itunes-app': smartAppBanner(`${SITE_URL}${bentoPath(canonicalPseudo(lookup.pseudo))}`),
    },
  };
}

function sharedBoxHTML(box: AlbumBox): string {
  return boxHTML(
    {
      title: box.series.name,
      tint: box.series.tint,
      items: boxItems(box, CASE_IMAGE_PIXELS),
      illustration: optimizedVignetteImage(box.series.coverUrl, BOX_WIDTH * 2),
    },
    {
      width: BOX_WIDTH,
      header: false,
      // La boîte ouverte : ses vignettes, pas son couvercle.
      lid: 'open',
      static: true,
      popySrc: vignettePopySrc,
      logoSrc: logo.src,
    },
  );
}

export default async function SharedBoxPage({ params }: PageProps) {
  const { pseudo: requested, serie } = await params;
  // Avant toute lecture, comme la page d'un compte : la casse se corrige
  // sans toucher la base.
  if (needsCanonicalRedirect(requested)) permanentRedirect(boxPath(requested, serie));

  const lookup = await getCompleteBox(requested, serie);
  if (lookup.kind === 'moved') permanentRedirect(boxPath(lookup.pseudo, serie));
  if (lookup.kind !== 'found') notFound();

  const { box, pseudo, hasCollectionPage } = lookup;
  const accountPath = bentoPath(canonicalPseudo(pseudo));

  return (
    <BentoPageShell pseudo={pseudo}>
      <div className="mx-auto grid w-full max-w-[420px] items-center gap-8 lg:max-w-[1040px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:order-2">
          <p className="inline-block -rotate-2 rounded-[12px] bg-bento-ink px-3.5 py-1.5 font-display-sm text-[13px] tracking-[0.08em] text-bento-yellow">
            Boîte complète
          </p>
          <h1 className="mt-4 font-display text-[clamp(36px,9vw,64px)] text-bento-ink [overflow-wrap:anywhere]">
            {box.series.name}
          </h1>
          <p className="mt-3 text-[18px] font-bold leading-[1.4] text-bento-ink">
            {`${box.series.size} sur ${box.series.size} dans la collection de `}
            <Link href={accountPath} className="underline underline-offset-4">
              {`@${pseudo}`}
            </Link>
          </p>
          {hasCollectionPage ? (
            <div className="mt-6">
              <StampLink href={`${accountPath}#bento-collection`}>Voir sa collection</StampLink>
            </div>
          ) : null}
        </div>
        <div className="flex justify-center lg:order-1">
          <div
            className={`${fredokaSemiCondensed.variable} mbp-scope ${styles.box}`}
            dangerouslySetInnerHTML={{ __html: sharedBoxHTML(box) }}
          />
        </div>
      </div>
      <div className="mx-auto mt-12 w-full max-w-[420px]">
        <BentoCallToAction
          heading="Compose le tien"
          blurb={CALL_TO_ACTION_BLURB}
          more={COLLECTION_BLURB}
        />
      </div>
    </BentoPageShell>
  );
}
