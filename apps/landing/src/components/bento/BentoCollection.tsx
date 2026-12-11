import '@bento-pop/ui/vignette.css';
import localFont from 'next/font/local';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import {
  isAchievementPopy,
  optimizedImageUrl,
  type AlbumBox,
} from '@bento-pop/supabase-mobile/bento';
import { boxHTML, toCoreVignette, type BoxItem } from '@bento-pop/ui/vignette';
import type { PublicCollection } from '@/lib/bento/collection';
import { popyImage } from '@/lib/bento/popy';
import styles from './BentoCollection.module.css';

/**
 * Fredoka SemiCondensed, la police des noms sur les vignettes, comme dans
 * l'app et au back-office. Pas préchargée : elle ne sert qu'à l'étagère, sous
 * le pli, et le dessin tient avec Fredoka en attendant.
 */
const fredokaSemiCondensed = localFont({
  src: '../../../../../packages/brand/assets/fonts/google/fredoka-semicondensed-bold.ttf',
  weight: '700',
  variable: '--font-fredoka-sc',
  display: 'swap',
  preload: false,
});

/**
 * La largeur d'une boîte de l'étagère, en points. Le dessin du design se
 * mesure en points fixes : le même HTML sert à toutes les largeurs, calé sur
 * sa colonne par `zoom` (`BentoCollection.module.css`).
 */
const BOX_WIDTH = 140;

/** Les images des vignettes passent par l'optimiseur du site (D8 du 43) : deux fois la case la plus large. */
const CASE_IMAGE_PIXELS = 128;
const COVER_IMAGE_PIXELS = BOX_WIDTH * 2;

const optimized = (raw: string | null, pixels: number): string | null =>
  raw && /^https:\/\//.test(raw) ? optimizedImageUrl('', raw, pixels) : null;

const popySrc = (mood: string): string => popyImage(isAchievementPopy(mood) ? mood : 'content').src;

/** Une boîte de l'étagère, au dessin du design : ses cases, ou son couvercle quand elle est complète. */
function shelfBoxHTML(box: AlbumBox): string {
  const items: BoxItem[] = box.cases.map((c) => ({
    ...toCoreVignette(
      { ...c.vignette, imageUrl: optimized(c.vignette.imageUrl, CASE_IMAGE_PIXELS) },
      box.series,
    ),
    empty: c.copies === 0,
  }));
  return boxHTML(
    {
      title: box.series.name,
      tint: box.series.tint,
      items,
      illustration: optimized(box.series.coverUrl, COVER_IMAGE_PIXELS),
    },
    {
      width: BOX_WIDTH,
      mini: true,
      header: false,
      lid: box.complete ? 'closed' : 'none',
      static: true,
      popySrc,
      logoSrc: logo.src,
    },
  );
}

/** Le sceau de « Complète », Phosphor (MIT), comme dans l'app. */
function SealCheck({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden
      focusable="false"
      className={className}
    >
      <path d="M225.86,102.82c-3.77-3.94-7.67-8-9.14-11.57-1.36-3.27-1.44-8.69-1.52-13.94-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52-3.56-1.47-7.63-5.37-11.57-9.14C146.28,23.51,138.44,16,128,16s-18.27,7.51-25.18,14.14c-3.94,3.77-8,7.67-11.57,9.14C88,40.64,82.56,40.72,77.31,40.8c-9.76.15-20.82.31-28.51,8S41,67.55,40.8,77.31c-.08,5.25-.16,10.67-1.52,13.94-1.47,3.56-5.37,7.63-9.14,11.57C23.51,109.72,16,117.56,16,128s7.51,18.27,14.14,25.18c3.77,3.94,7.67,8,9.14,11.57,1.36,3.27,1.44,8.69,1.52,13.94.15,9.76.31,20.82,8,28.51s18.75,7.85,28.51,8c5.25.08,10.67.16,13.94,1.52,3.56,1.47,7.63,5.37,11.57,9.14C109.72,232.49,117.56,240,128,240s18.27-7.51,25.18-14.14c3.94-3.77,8-7.67,11.57-9.14,3.27-1.36,8.69-1.44,13.94-1.52,9.76-.15,20.82-.31,28.51-8s7.85-18.75,8-28.51c.08-5.25.16-10.67,1.52-13.94,1.47-3.56,5.37-7.63,9.14-11.57C232.49,146.28,240,138.44,240,128S232.49,109.73,225.86,102.82Zm-52.2,6.84-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z" />
    </svg>
  );
}

/**
 * « Sa collection », chantier 48 (w01, §6 de `docs/UX-48-WEB.md`) : juste
 * après « Succès », dans une carte crème comme elle. « 31 vignettes sur
 * 42 », la barre, les boîtes complètes, puis l'étagère : deux boîtes par
 * rangée sur téléphone, trois au-delà. Pas de bouton.
 *
 * Rendu au serveur, sans script. Rien collection éteinte, pour un compte pas
 * gardé ou sans vignette (D3) : la page reste celle d'avant. Le lecteur
 * d'écran lit le compte, puis chaque boîte par son libellé, « Les Popys, 7
 * vignettes sur 9 » ; le dessin, lui, est muet.
 */
export function BentoCollection({ collection }: { collection: PublicCollection | null }) {
  if (!collection) return null;
  const { owned, total, countLabel, completeLabel, percent, boxes } = collection;
  return (
    <section
      aria-labelledby="bento-collection"
      className={`${fredokaSemiCondensed.variable} mx-auto mt-10 w-full max-w-[420px] lg:max-w-[940px]`}
    >
      <div className="flex items-baseline justify-between gap-3 lg:max-w-[460px]">
        <h2
          id="bento-collection"
          className="font-display-sm text-[10px] tracking-[0.18em] text-bento-ink/70"
        >
          Sa collection
        </h2>
        <p
          aria-hidden
          data-count
          className="text-[12px] font-extrabold tabular-nums text-bento-ink/70"
        >
          {countLabel}
        </p>
      </div>
      <div className="mt-3 rounded-[22px] border-[2.5px] border-bento-ink bg-bento-cream px-4 pb-5 pt-4 shadow-stamp lg:max-w-[460px]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-bento-ink">
            <span className="text-[24px] font-extrabold tabular-nums leading-none">{owned}</span>
            <span className="text-[15px] text-bento-ink/70">
              {' '}
              vignette{owned > 1 ? 's' : ''} sur {total}
            </span>
          </p>
          {completeLabel ? (
            <p className="flex items-center gap-1 text-[13px] font-extrabold text-bento-ink">
              <SealCheck className="h-[14px] w-[14px] shrink-0" />
              {completeLabel}
            </p>
          ) : null}
        </div>
        <div
          aria-hidden
          className="mt-2.5 h-2 overflow-hidden rounded-full border border-bento-ink/25 bg-white/70"
        >
          <div className="h-full rounded-full bg-bento-ink" style={{ width: `${percent}%` }} />
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
          {boxes.map((box) => (
            <li key={box.series.id} className="flex min-w-0 flex-col">
              <div
                aria-hidden
                className={`mbp-scope ${styles.box}`}
                dangerouslySetInnerHTML={{ __html: shelfBoxHTML(box) }}
              />
              <p
                aria-hidden
                className="mt-2 font-display-sm text-[12px] leading-[1.25] text-bento-ink"
              >
                {box.series.name}
              </p>
              <p
                aria-hidden
                className="mt-0.5 flex items-center gap-1 text-[13px] text-bento-ink/70"
              >
                {box.complete ? (
                  <>
                    <SealCheck className="h-[13px] w-[13px] shrink-0 text-bento-ink" />
                    <span className="font-extrabold text-bento-ink">Complète</span>
                  </>
                ) : (
                  <span className="tabular-nums">{box.progressLabel}</span>
                )}
              </p>
              <span className="sr-only">
                {box.accessibilityLabel}
                {box.complete ? ', complète' : ''}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
