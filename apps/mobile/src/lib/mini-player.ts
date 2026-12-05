/**
 * Le mini-lecteur (chantier 37, §5.3) : ce qu'il dit, où il se montre, et sa
 * hauteur, que les toasts enjambent. Pur, testé sous `node:test`.
 */
import { textStyle } from '@/design/type';
import { clampPosition, formatClock } from './player-rules';
import { scrubberValueText, splitEpisodeTitle } from './podcast-screen';
import { showsTabBar } from './tab-routes';

/** Le filet de progression, sur le bord haut. */
export const MINI_BAR = 5;
export const MINI_PADDING_V = 9;
/** Le bouton rond de lecture. */
export const MINI_BUTTON = 44;

/**
 * La hauteur de la rangée : le bouton, ou le titre et le temps l'un sous
 * l'autre quand la police grandit.
 */
export function miniPlayerRowHeight(fontScale: number): number {
  const text =
    textStyle('label-m', fontScale).lineHeight + textStyle('caption', fontScale).lineHeight;
  return Math.max(MINI_BUTTON, Math.ceil(text));
}

/**
 * La taille de texte où la vignette laisse sa place au temps : les tailles
 * d'accessibilité d'iOS (1,79 et plus ; la dernière ordinaire vaut 1,35),
 * et 1,8 et 2 sous Android. À 200 % au SE, « 0:14 sur 39:47 » ne tenait plus
 * à côté d'elle (D47).
 */
export const MINI_THUMB_SCALE_LIMIT = 1.5;

/** La vignette est-elle là, d'après la taille du texte (D47). */
export function miniPlayerShowsThumb(fontScale: number): boolean {
  return fontScale < MINI_THUMB_SCALE_LIMIT;
}

/** La hauteur du mini-lecteur, filet compris, sans la zone sûre. */
export function miniPlayerHeight(fontScale: number): number {
  return MINI_BAR + MINI_PADDING_V * 2 + miniPlayerRowHeight(fontScale);
}

/** « 12:30 sur 39:48 ». */
export function miniPlayerClock(position: number, duration: number): string {
  if (duration <= 0) return formatClock(Math.max(0, position));
  return `${formatClock(clampPosition(position, duration))} sur ${formatClock(duration)}`;
}

/**
 * Ce que dit le lecteur d'écran de l'épisode du mini-lecteur, son titre en
 * entier : « D'Hokusai à Dandadan…, 12 minutes 30 sur 39 minutes 48 ».
 */
export function miniPlayerSpoken(title: string, position: number, duration: number): string {
  return `${splitEpisodeTitle(title).title}, ${scrubberValueText(position, duration)}`;
}

/**
 * Le mini-lecteur est-il à l'écran, d'après la route de devant : avec la barre
 * d'onglets, sur un onglet, la page d'un compte ou un article ; et au bas de
 * l'écran d'un autre épisode que celui qu'on écoute (D33). Jamais sur l'écran
 * de l'épisode chargé, qui le remplace, ni ailleurs.
 */
export function miniPlayerShown({
  firstSegment,
  routeSlug,
  loadedSlug,
}: {
  firstSegment: string | undefined;
  routeSlug: string | undefined;
  loadedSlug: string | null | undefined;
}): boolean {
  if (!loadedSlug) return false;
  if (showsTabBar(firstSegment)) return true;
  return firstSegment === 'podcast' && routeSlug !== loadedSlug;
}
