/**
 * Les règles du lecteur de podcasts (chantier 37), sans React ni module
 * natif : reprise, sauts, chapitres, vitesses, attente. Le magasin
 * (`state/player.ts`) les applique, `player-runtime.ts` fait jouer le son.
 *
 * Toutes les positions et les durées sont en secondes.
 */

/** Ce que le lecteur a besoin de savoir d'un épisode. */
export type PlayableEpisode = {
  id: string;
  slug: string;
  title: string;
  /** Le fichier, en https, lu par plages (D5). */
  audioUrl: string;
  /** La pochette carrée, ou `null`. */
  coverUrl: string | null;
  /** L'image du mini-lecteur : la miniature 16:9, ou la pochette recadrée (D39). */
  imageUrl?: string | null;
  durationSeconds: number | null;
};

export type Chapter = { label: string; startSeconds: number };

/** D7 : les sauts, à l'écran comme sur l'écran verrouillé. */
export const SKIP_BACK_SECONDS = 15;
export const SKIP_FORWARD_SECONDS = 30;

/** D28 : les vitesses du lecteur du site, dans l'ordre où la pastille tourne. */
export const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;

/** D12 : au-delà, l'épisode est écouté et repart du début. */
export const LISTENED_RATIO = 0.95;

/** En deçà, rien à reprendre : l'épisode n'est pas commencé. */
export const RESUME_MIN_SECONDS = 5;

/** D35 : vingt secondes d'attente sans avancer, et la lecture se met en pause. */
export const STALL_MS = 20_000;

/** La reprise est rangée toutes les dix secondes de lecture. */
export const SAVE_EVERY_MS = 10_000;

/** Autant de reprises gardées, les plus récentes : le flux compte 23 podcasts. */
export const PROGRESS_LIMIT = 60;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** La position ramenée dans l'épisode ; sans durée connue, seul le début borne. */
export function clampPosition(position: number, duration: number): number {
  const from = Math.max(0, finite(position));
  return duration > 0 ? Math.min(from, duration) : from;
}

/** Où mène un saut : jamais avant le début ni après la fin. */
export function skipTarget(position: number, delta: number, duration: number): number {
  return clampPosition(finite(position) + delta, duration);
}

/** Ce qui reste, ou `null` sans durée connue. */
export function remainingSeconds(position: number, duration: number): number | null {
  return duration > 0 ? Math.max(0, duration - clampPosition(position, duration)) : null;
}

/** La part écoutée, de 0 à 1 ; 0 sans durée connue. */
export function playedRatio(position: number, duration: number): number {
  return duration > 0 ? clampPosition(position, duration) / duration : 0;
}

/** D12. Une durée inconnue n'est jamais écoutée. */
export function isListened(position: number, duration: number): boolean {
  return duration > 0 && playedRatio(position, duration) >= LISTENED_RATIO;
}

/** Le chapitre à cet instant, ou `null` avant le premier. */
export function chapterAt(chapters: readonly Chapter[], position: number): Chapter | null {
  let current: Chapter | null = null;
  for (const chapter of [...chapters].sort((a, b) => a.startSeconds - b.startSeconds)) {
    if (chapter.startSeconds > position) break;
    current = chapter;
  }
  return current;
}

/** La vitesse suivante ; une vitesse inconnue revient à la première. */
export function nextSpeed(current: number): number {
  const index = PLAYBACK_SPEEDS.findIndex((speed) => speed === current);
  return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length] ?? 1;
}

/** « 1,25× » : la virgule française. */
export function formatSpeed(speed: number): string {
  return `${String(speed).replace('.', ',')}×`;
}

/** « 12:04 », « 1:02:03 ». */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(finite(seconds)));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** La lecture attend-elle depuis trop longtemps (D35) ? */
export function hasStalled(lastAdvanceMs: number, nowMs: number): boolean {
  return nowMs - lastAdvanceMs >= STALL_MS;
}

// ─── La reprise, rangée par épisode (D11) ──────────────────────────────────

export type EpisodeProgress = { position: number; duration: number; at: number };
export type ProgressMap = Record<string, EpisodeProgress>;

/** Ce qui est rangé : une position commencée, pas encore écoutée. */
export function isResumable(progress: EpisodeProgress | undefined): progress is EpisodeProgress {
  return (
    progress !== undefined &&
    progress.position >= RESUME_MIN_SECONDS &&
    !isListened(progress.position, progress.duration)
  );
}

/** D'où repart l'épisode : sa reprise, sinon le début. */
export function resumePosition(progress: EpisodeProgress | undefined): number {
  return isResumable(progress) ? progress.position : 0;
}

/**
 * La reprise d'un épisode mise à jour, ou retirée s'il n'est pas commencé ou
 * s'il est écouté. Les plus anciennes partent au-delà de `PROGRESS_LIMIT`.
 */
export function withProgress(
  map: ProgressMap,
  episodeId: string,
  next: EpisodeProgress,
): ProgressMap {
  const { [episodeId]: _previous, ...rest } = map;
  if (!isResumable(next)) return rest;
  const kept = Object.entries(rest)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, PROGRESS_LIMIT - 1);
  return { ...Object.fromEntries(kept), [episodeId]: next };
}

/** Ce que le téléphone a rangé ; une entrée illisible est écartée, seule. */
export function parseProgress(raw: string | null): ProgressMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const map: ProgressMap = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      const entry = value as Partial<EpisodeProgress> | null;
      if (
        typeof entry?.position !== 'number' ||
        typeof entry.duration !== 'number' ||
        typeof entry.at !== 'number'
      ) {
        continue;
      }
      const progress = { position: entry.position, duration: entry.duration, at: entry.at };
      if (isResumable(progress)) map[id] = progress;
    }
    return map;
  } catch {
    return {};
  }
}
