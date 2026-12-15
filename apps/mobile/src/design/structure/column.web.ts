import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { useWindowDimensions } from 'react-native';
import { useSegments } from 'expo-router';
import { size } from '../tokens';
import {
  BESIDE_MIN,
  COLUMNS,
  NAV_ICONS_WIDTH,
  PANEL_WIDTH,
  SIDES,
  SIDE_FROM,
  SIDE_GAP,
  WIDE_FROM,
  besideWidth,
  columnWidth,
  floatingFrame,
  layerPlace,
  navShape,
  showsNav,
  sideWidth,
  type Column,
  type FloatingFrame,
  type FloatingIn,
  type LayerPlace,
  type NavShape,
  type Side,
} from './wide-rules';

/**
 * La largeur d'un écran dans un navigateur (chantier 51, D12). Sous 768 points,
 * celle de la fenêtre, comme dans l'app ; au-delà, celle de sa colonne.
 *
 * Deux moitiés qui disent la même chose : le CSS centre ce que l'écran pose, et
 * `useScreenWidth` donne cette largeur à ce qui se calcule, un plateau ou une
 * boîte.
 */

export const FrameWidth = createContext<number | null>(null);

export function useScreenWidth(column?: Column, beside?: boolean): number {
  const { width } = useWindowDimensions();
  const nav = showsNav(useSegments());
  const frame = useContext(FrameWidth);
  if (beside) return besideWidth(width, nav);
  if (column) return columnWidth(width, column, nav);
  return frame ?? width;
}

export function useSideWidth(side: Side): number | null {
  return sideWidth(useWindowDimensions().width, side);
}

/** Ce que porte la seconde colonne, d'où le CSS tire la place à lui laisser. */
export function sideProps(side: Side): object {
  return { dataSet: { side } };
}

export const STAYS: object = { position: 'sticky', top: 24 };

export function useNavShape(): NavShape {
  return navShape(useWindowDimensions().width);
}

/** Sur un ordinateur, l'écran commence à la hauteur du logotype, pas au ras de la fenêtre. */
export function useScreenAir(): number {
  return useNavShape() === 'bar' ? 0 : 20;
}

/** Les panneaux ouverts à droite : tant qu'il y en a un, les écrans se serrent à gauche. */
let panels = 0;
let sliding: ReturnType<typeof setTimeout> | undefined;

/** Les écrans glissent avec le panneau, et seulement alors : élargir la fenêtre ne traîne pas. */
function slide(open: false | 'over' | 'beside') {
  const root = document.documentElement;
  root.dataset.sliding = 'true';
  if (open) root.dataset.panel = open;
  else delete root.dataset.panel;
  clearTimeout(sliding);
  sliding = setTimeout(() => delete root.dataset.sliding, 400);
}

export function useLayerPlace(
  height: 'auto' | 'large' | 'full',
  visible: boolean,
  beside = false,
): LayerPlace {
  const place = layerPlace(useWindowDimensions().width, height);
  const pushes = visible && place === 'panel';
  useEffect(() => {
    if (!pushes) return;
    panels += 1;
    if (panels === 1) slide(beside ? 'beside' : 'over');
    return () => {
      panels -= 1;
      if (panels === 0) slide(false);
    };
  }, [pushes, beside]);
  return place;
}

export function useFloatingFrame(within: FloatingIn = 'screen'): FloatingFrame {
  const { width } = useWindowDimensions();
  return floatingFrame(width, showsNav(useSegments()), within);
}

export function ColumnFrame({ column, children }: { column: Column; children?: ReactNode }) {
  return createElement(FrameWidth.Provider, { value: useScreenWidth(column) }, children);
}

export function columnProps(column: Column, light = false): object {
  return { dataSet: light ? { column, ground: 'light' } : { column } };
}

export const LIGHT_GROUND: object = { dataSet: { ground: 'light' } };

export const LIVE_BESIDE: object = { dataSet: { live: 'true' } };

export const KEEP_CLEAR: object = { dataSet: { clear: 'true' } };

/** La place d'un message d'une ou deux lignes, et l'air entre lui et le bouton. */
const MESSAGE = { height: 76, gap: 8 };

/**
 * Sur un ordinateur, le composer tient entier dans la fenêtre, son bouton en bas :
 * un message passager se pose au-dessus de lui. Mesuré à chaque message (`token`) ;
 * `null`, rien à mesurer.
 */
export function useClearBottom(bottom: number, token: unknown): number {
  const wide = useNavShape() !== 'bar';
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box =
      wide && token !== null
        ? document.querySelector('[data-clear]')?.getBoundingClientRect()
        : undefined;
    const under =
      box && box.height > 0 && window.innerHeight - box.bottom < bottom + MESSAGE.height;
    setTop(under ? window.innerHeight - box.top : null);
  }, [wide, bottom, token]);
  return top === null ? bottom : Math.max(bottom, top + MESSAGE.gap);
}

export const FULL_BLEED: object = { dataSet: { bleed: 'true' } };

export const COLUMN_INSET: object = { dataSet: { inset: 'true' } };

/**
 * Les marges d'ordinateur, posées par le navigateur et non par chaque écran.
 *
 * - Une liste ou une page qui défile (`data-scroll`, les `ScrollView` du design)
 *   garde toute la largeur et rentre son contenu : la molette marche partout, et
 *   la barre de défilement reste au bord de la fenêtre.
 * - Ce qui est posé à côté d'elle, une barre ou un pied de page, se range dans la
 *   même colonne, sans perdre ses propres marges.
 * - Un panneau ouvert à droite pousse la colonne vers la gauche, autant que la
 *   place le permet, sans jamais la rétrécir : rien ne se remet en page. Le composer,
 *   lui, se resserre à côté de sa recherche : toutes ses cases restent à portée.
 * - Une seconde colonne (`data-side`) se range à droite du fil, les deux centrés
 *   ensemble ; un panneau prend sa place, et le fil se recentre dans le reste.
 * - Un formulaire se tient au milieu de la fenêtre, ses boutons sous ses champs
 *   plutôt qu'au bas de l'écran.
 * - Un panneau `data-live` laisse vivre l'écran à côté de lui : les cadres qui le
 *   portent, et qui couvrent toute la fenêtre, laissent passer la souris.
 */
const BESIDE = ':not(svg):not([data-bleed]):not([data-scroll]):not(:has([data-scroll]))';
const PLACED = `[data-column] > ${BESIDE}, [data-column] :has([data-scroll]) > ${BESIDE}`;
const CARRIES = 'div:has([data-live]):not(:has([data-column]))';
const LIVE = `${CARRIES} { pointer-events: none !important; }
${CARRIES} > :not(:has([data-live])), [data-live] { pointer-events: auto !important; }`;
const CSS = `${LIVE}
@media (min-width: ${WIDE_FROM}px) {
${Object.entries(COLUMNS)
  .map(
    ([name, width]) => `[data-column='${name}'] { --column: ${width}px; }
[data-column='${name}'] [data-inset] { --column: ${width - 2 * size['screen-margin']}px; }`,
  )
  .join('\n')}
[data-column], [data-column] [data-inset] {
  --before: max(0px, calc((100% - var(--column) - var(--side, 0px) - var(--panel, 0px)) / 2));
  --after: max(0px, calc(100% - var(--column) - var(--before)));
}
:root[data-panel] { --panel: min(${PANEL_WIDTH}px, calc(100vw - ${NAV_ICONS_WIDTH + BESIDE_MIN}px)); }
:root[data-panel='beside'] [data-column='feed'] {
  --column: min(${COLUMNS.feed}px, calc(100% - var(--panel)));
}
${PLACED} {
  margin-left: var(--before) !important;
  margin-right: var(--after) !important;
}
[data-column] [data-scroll] {
  padding-left: var(--before) !important;
  padding-right: var(--after) !important;
}
@media (prefers-reduced-motion: no-preference) {
  :root[data-sliding] :is(${PLACED}, [data-column] [data-scroll]) {
    transition: margin 320ms ease, padding 320ms ease;
  }
}
[data-column='form'] { justify-content: center; }
[data-column='form'] [data-scroll] { flex: 0 1 auto !important; }
}
@media (min-width: ${SIDE_FROM}px) {
[data-column]:has([data-side='aside']) { --side: ${SIDE_GAP + SIDES.aside}px; }
[data-column]:has([data-side='page']) {
  --side: min(${SIDE_GAP + SIDES.page}px, calc(100% - ${COLUMNS.feed + size['screen-margin']}px));
}
:root[data-panel] [data-column] { --side: 0px; }
[data-side] { transition: opacity 200ms ease, visibility 200ms; }
:root[data-panel] [data-side] { opacity: 0; visibility: hidden; }
}`;

if (typeof document !== 'undefined' && !document.getElementById('colonnes')) {
  const style = document.createElement('style');
  style.id = 'colonnes';
  style.textContent = CSS;
  document.head.append(style);
}
