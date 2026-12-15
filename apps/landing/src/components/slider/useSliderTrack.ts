'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Marge latérale d'une piste pleine largeur : alignée sur le conteneur de
 * 1320 px (moins ses 28 px de gouttière) sur grand écran, 28 px en dessous.
 */
export const SLIDER_EDGE = 'max(28px, calc((100vw - 1264px) / 2))';

/**
 * Mécanique commune aux carrousels de la home (shorts des invités, agenda) :
 * une piste `<ul>` qui défile à l'horizontale, deux flèches qui avancent
 * d'une « page » et s'éteignent en bout de course.
 *
 * `gap` est l'écart entre deux cartes, en px : il sert au pas des flèches.
 */
export function useSliderTrack(gap: number) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const syncEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft < 8);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    syncEdges();
    window.addEventListener('resize', syncEdges);
    return () => window.removeEventListener('resize', syncEdges);
  }, [syncEdges]);

  /** Avance d'une « page » de cartes, moins une pour garder un repère. */
  const scrollByPage = useCallback(
    (dir: -1 | 1) => {
      const el = trackRef.current;
      if (!el) return;
      const card = el.querySelector('li');
      const step = card ? card.offsetWidth + gap : 300;
      const perPage = Math.max(1, Math.floor(el.clientWidth / step) - 1);
      // L'option JS passe outre le `scroll-behavior` de globals.css : on
      // respecte ici « réduire les animations ».
      const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollBy({ left: dir * step * perPage, behavior: calme ? 'auto' : 'smooth' });
    },
    [gap],
  );

  return { trackRef, atStart, atEnd, syncEdges, scrollByPage };
}
