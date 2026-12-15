'use client';

import { SliderArrow } from '@/components/slider/SliderArrow';
import { SLIDER_EDGE, useSliderTrack } from '@/components/slider/useSliderTrack';

/** Écart entre deux cartes, en px : sert au pas des flèches. */
const GAP = 20;

/**
 * Piste horizontale de l'agenda : les dates défilent de côté au lieu de
 * s'empiler, pour que la section garde la même hauteur quel que soit le
 * nombre de salons. Les cartes (`AgendaCard`) restent rendues côté serveur
 * et arrivent en `children`.
 */
export function AgendaSlider({ children }: { children: React.ReactNode }) {
  const { trackRef, atStart, atEnd, syncEdges, scrollByPage } = useSliderTrack(GAP);
  // Tout tient à l'écran (peu de dates, grand écran) : rien à faire défiler.
  const fits = atStart && atEnd;

  return (
    <>
      {/* Le haut de la piste laisse dépasser la pastille de statut, le bas
          l'ombre « stamp » ; la marge négative rend au titre son écart. */}
      <ul
        ref={trackRef}
        onScroll={syncEdges}
        aria-label="Dates de l'agenda"
        className="-mt-5 flex snap-x snap-mandatory overflow-x-auto pt-5 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ gap: GAP, paddingInline: SLIDER_EDGE, scrollPaddingInline: SLIDER_EDGE }}
      >
        {children}
      </ul>
      {fits ? null : (
        <div className="mt-5 flex justify-center gap-3">
          <SliderArrow
            dir={-1}
            disabled={atStart}
            onClick={() => scrollByPage(-1)}
            label="Dates précédentes"
            tone="light"
          />
          <SliderArrow
            dir={1}
            disabled={atEnd}
            onClick={() => scrollByPage(1)}
            label="Dates suivantes"
            tone="light"
          />
        </div>
      )}
    </>
  );
}
