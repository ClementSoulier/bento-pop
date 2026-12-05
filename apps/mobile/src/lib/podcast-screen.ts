import { ARTICLE_SITE, articleDateLabel } from './articles';
import type { FeedEpisode } from './episodes';
import { clampPosition, formatClock, formatSpeed, type Chapter } from './player-rules';

/**
 * Ce que l'écran d'un podcast (chantier 37, §5.2, « le plateau jaune ») dit et
 * calcule, sans React : le titre et l'invité, la ligne du dessous, la jauge,
 * ses crans, ce qu'elle lit au lecteur d'écran, les chapitres, le partage.
 *
 * Toutes les positions et les durées sont en secondes.
 */

/**
 * Le titre publié se termine souvent par l'invité, après « | » :
 * « D'Hokusai à Dandadan : l'histoire du manga à travers les âges 📜 | Edouard
 * Kamykowska ». L'écran montre le titre seul, puis « avec Edouard Kamykowska ».
 */
export function splitEpisodeTitle(raw: string): { title: string; guest: string | null } {
  const at = raw.lastIndexOf('|');
  if (at < 0) return { title: raw.trim(), guest: null };
  const title = raw.slice(0, at).trim();
  const guest = raw.slice(at + 1).trim();
  if (!title) return { title: raw.trim(), guest: null };
  return { title, guest: guest || null };
}

/**
 * « avec Edouard Kamykowska · 24 nov. 2026 », ou la date seule. Le point reste
 * au bout de la première ligne quand la date passe à la suivante (200 %).
 */
export function podcastSubline(episode: Pick<FeedEpisode, 'title' | 'publishedAt'>): string {
  const { guest } = splitEpisodeTitle(episode.title);
  return [guest ? `avec ${guest}` : '', articleDateLabel(episode.publishedAt)]
    .filter(Boolean)
    .join('\u00a0· ');
}

/**
 * Le même, pour le lecteur d'écran : la pastille de la scène, que le lecteur
 * d'écran ne voit pas, puis l'invité et la date, le mois en entier.
 * « Saison 2, épisode 6, avec Edouard Kamykowska, publié le 24 novembre 2026 ».
 */
export function podcastSublineSpoken(
  episode: Pick<FeedEpisode, 'title' | 'publishedAt' | 'season' | 'episodeNumber'>,
): string {
  const { guest } = splitEpisodeTitle(episode.title);
  const date = articleDateLabel(episode.publishedAt, true);
  const number =
    episode.episodeNumber != null
      ? `Saison ${episode.season}, épisode ${episode.episodeNumber}`
      : `Saison ${episode.season}`;
  return [number, guest ? `avec ${guest}` : '', date ? `publié le ${date}` : '']
    .filter(Boolean)
    .join(', ');
}

/** « −27:18 », le temps restant à droite de la jauge ; vide sans durée connue. */
export function remainingClock(position: number, duration: number): string {
  if (duration <= 0) return '';
  return `−${formatClock(duration - clampPosition(position, duration))}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** « 12 minutes 30 », « 1 heure 2 minutes », « 45 secondes » : un instant dit. */
export function spokenClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${plural(h, 'heure')} ${plural(m, 'minute')}` : plural(h, 'heure');
  if (m > 0) return s > 0 ? `${plural(m, 'minute')} ${s}` : plural(m, 'minute');
  return plural(s, 'seconde');
}

/** Le départ d'un chapitre lu : « à 12 minutes 30 », « au début » pour le premier. */
export function spokenChapterStart(seconds: number): string {
  return seconds > 0 ? `à ${spokenClock(seconds)}` : 'au début';
}

/** Ce que lit la jauge (§5.5) : « 12 minutes 30 sur 48 minutes ». */
export function scrubberValueText(position: number, duration: number): string {
  const at = spokenClock(clampPosition(position, duration));
  return duration > 0 ? `${at} sur ${spokenClock(duration)}` : at;
}

/** « Vitesse, 1,5 fois » (§5.5). */
export function speedAccessibilityLabel(speed: number): string {
  return `Vitesse, ${formatSpeed(speed).replace('×', '')} fois`;
}

/** Les chapitres dans l'ordre, ceux d'avant zéro ou d'après la fin écartés. */
export function sortedChapters(chapters: readonly Chapter[], duration: number): Chapter[] {
  return [...chapters]
    .filter((c) => c.startSeconds >= 0 && (duration <= 0 || c.startSeconds < duration))
    .sort((a, b) => a.startSeconds - b.startSeconds);
}

/** Les crans de la jauge, de 0 à 1 : un par chapitre, sauf celui du tout début. */
export function chapterTicks(chapters: readonly Chapter[], duration: number): number[] {
  if (duration <= 0) return [];
  return sortedChapters(chapters, duration)
    .filter((c) => c.startSeconds > 0)
    .map((c) => c.startSeconds / duration);
}

/** Le rang du chapitre en cours dans `sortedChapters`, -1 avant le premier. */
export function currentChapterIndex(sorted: readonly Chapter[], position: number): number {
  let index = -1;
  sorted.forEach((chapter, i) => {
    if (chapter.startSeconds <= position) index = i;
  });
  return index;
}

/** La ligne sous la jauge : « 7. Akira Toriyama, le révolutionnaire du shōnen ». */
export function chapterLine(sorted: readonly Chapter[], index: number): string {
  const chapter = sorted[index];
  return chapter ? `${index + 1}. ${chapter.label}` : '';
}

/** La position sous le doigt, de 0 à la durée, pour un point `x` d'une jauge de `width`. */
export function positionAt(x: number, width: number, duration: number): number {
  if (width <= 0 || duration <= 0) return 0;
  return clampPosition((Math.min(Math.max(x, 0), width) / width) * duration, duration);
}

/** La page publique du podcast (D19), qui a son propre lecteur. */
export function podcastPublicUrl(slug: string): string {
  return `${ARTICLE_SITE}/podcasts/${slug}`;
}

/** Ce que donne « Partager », comme pour un article : l'adresse à part sur iOS. */
export function podcastShareContent(
  episode: Pick<FeedEpisode, 'title' | 'slug'>,
  os: string,
): { title?: string; message: string; url?: string } {
  const url = podcastPublicUrl(episode.slug);
  const { title } = splitEpisodeTitle(episode.title);
  return os === 'ios' ? { message: title, url } : { title, message: `${title}\n${url}` };
}

/**
 * La hauteur de l'image dans le plateau. Elle prend toute la largeur laissée
 * par les marges, sauf quand la scène est trop basse (l'iPhone SE, le texte
 * agrandi) : elle se réduit alors pour que le titre, la jauge et les commandes
 * tiennent sans défiler (§5.2).
 */
export function plateImageHeight(sceneWidth: number, sceneHeight: number): number {
  const frame = (PLATE_PADDING + PLATE_BORDER) * 2;
  const byWidth = ((sceneWidth - SCENE_SIDE * 2 - frame) * 9) / 16;
  const byHeight = sceneHeight - SCENE_VERTICAL_ROOM - frame;
  // En points entiers : les bords de l'image tombent sur des pixels pleins.
  return Math.floor(Math.max(PLATE_MIN_IMAGE, Math.min(byWidth, byHeight)));
}

/** Les marges de la scène, de chaque côté du plateau. */
export const SCENE_SIDE = 24;
/** Le liseré crème du plateau autour de l'image. */
export const PLATE_PADDING = 9;
/** Le contour encre du plateau. */
export const PLATE_BORDER = 2.5;
/** Au-dessus du plateau, la place de Popy ; en dessous, celle de la pastille. */
export const SCENE_VERTICAL_ROOM = 88;
/** En deçà, l'image ne se réduit plus : la page défile. */
export const PLATE_MIN_IMAGE = 96;
