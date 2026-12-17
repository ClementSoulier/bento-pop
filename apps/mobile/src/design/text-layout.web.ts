import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CutEdge, TextLayoutHandler } from './text-layout';
import { mergeLines, sameLines, type MeasuredLine } from './text-lines';

/**
 * `onTextLayout` dans un navigateur (chantier 51, lot 2) : `react-native-web`
 * l'ignore, et tout ce qui se règle sur la largeur d'un mot, un titre qui
 * rapetisse ou deux boutons qui s'empilent, ne se réglait sur rien.
 *
 * Les lignes sont relues après chaque rendu, quand le texte change de taille et quand
 * une police arrive, et ne sont rendues que si elles ont changé : un relevé ne peut
 * pas tourner en boucle. Un texte caché, un onglet qu'on ne regarde pas, ne mesure rien ; il se
 * mesure en reparaissant.
 */
export function useTextLayout(onTextLayout: TextLayoutHandler | undefined) {
  const node = useRef<HTMLElement | null>(null);
  const known = useRef<readonly MeasuredLine[]>([]);
  const handler = useRef(onTextLayout);
  handler.current = onTextLayout;
  const measures = onTextLayout !== undefined;

  const read = useCallback(() => {
    if (!node.current || !handler.current) return;
    const lines = linesOf(node.current);
    if (lines.length === 0 || sameLines(known.current, lines)) return;
    known.current = lines;
    handler.current({ nativeEvent: { lines } } as unknown as Parameters<TextLayoutHandler>[0]);
  }, []);

  useLayoutEffect(read);
  useLayoutEffect(() => {
    if (!measures || !node.current) return;
    const observer = new ResizeObserver(read);
    observer.observe(node.current);
    // Firefox n'a pas toujours fini de charger la police au premier rendu : la copie
    // invisible garde alors sa taille, et seule la police dit qu'il faut remesurer.
    document.fonts.addEventListener('loadingdone', read);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', read);
    };
  }, [measures, read]);

  return measures ? { ref: node as never } : undefined;
}

/**
 * Un titre coupé à deux lignes garde, dans un navigateur, la troisième en dessous :
 * l'accent d'une capitale y dépasse de l'interligne serré des cases, et un trait
 * restait sous les points de suspension. On rogne ce que l'accent prend, et
 * seulement quand une ligne est cachée : sinon une virgule y passerait aussi.
 */
export function useCutEdge(maxLines: number): CutEdge {
  const [lines, setLines] = useState(0);
  const onTextLayout = useCallback<TextLayoutHandler>(
    (event) => setLines(event.nativeEvent.lines.length),
    [],
  );
  return { onTextLayout, style: lines > maxLines ? CUT : null };
}

const CUT = { clipPath: 'inset(0 0 0.11em 0)' };

/**
 * Les lignes d'un élément, dans l'ordre. Un retour à la ligne écrit dans le texte
 * rend le texte de sa ligne ; une ligne coupée par le navigateur, sa largeur
 * seulement : personne ne lit l'autre.
 */
function linesOf(element: HTMLElement): MeasuredLine[] {
  // Dans un plateau réduit, le navigateur rend des largeurs réduites : on les
  // ramène à celles de la mise en page, comme React Native.
  const scale = element.offsetWidth
    ? element.getBoundingClientRect().width / element.offsetWidth || 1
    : 1;
  const pieces: MeasuredLine[] = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    let start = 0;
    for (const chunk of text.data.split('\n')) {
      range.setStart(text, start);
      range.setEnd(text, start + chunk.length);
      start += chunk.length + 1;
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0);
      for (const rect of rects) {
        pieces.push({
          text: rects.length === 1 ? chunk : '',
          x: rect.left / scale,
          y: rect.top / scale,
          width: rect.width / scale,
          height: rect.height / scale,
        });
      }
    }
  }
  return mergeLines(pieces);
}
