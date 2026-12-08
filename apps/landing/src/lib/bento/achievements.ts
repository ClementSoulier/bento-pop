import {
  ACHIEVEMENT_TINT_HEX,
  POPY_ACCENTS,
  achievementLabel,
  countAchievements,
  shownAchievements,
  type CatalogueAchievement,
} from '@bento-pop/supabase-mobile/bento';
import type { AchievementPopy } from '@bento-pop/supabase-mobile/types';

/**
 * Les succès sur la page publique d'un compte, chantier 42 (§9 de
 * `docs/UX-42-SUCCES-VISIBLES.md`), sans réseau ni image : ce que la section
 * montre, comme le profil d'un autre dans l'app (b04).
 *
 * Le catalogue vient de la base (`achievement_catalogue`) : l'équipe crée ses
 * succès au back-office, chacun avec sa Popy et sa teinte. Ses obtenus seuls,
 * dans l'ordre du back-office, et « 4 sur 11 ». Sans le catalogue, avant la
 * migration du chantier ou en panne, la page d'avant (D12) : les huit du
 * code, leurs couleurs d'avant, sans compte.
 */

/** Une médaille : son nom sous la Popy, sur sa couleur, et ce que lit le lecteur d'écran. */
export type PublicMedal = {
  key: string;
  title: string;
  popy: AchievementPopy;
  /** Le fond du rond, en hexadécimal. */
  color: string;
  label: string;
};

export type PublicAchievements = {
  medals: readonly PublicMedal[];
  /** « 4 sur 11 », ou `null` sans le catalogue de la base. */
  tally: { unlocked: number; total: number } | null;
};

/** Rien à montrer : la section ne s'affiche pas (D11 du chantier 27). */
export const NO_ACHIEVEMENTS: PublicAchievements = { medals: [], tally: null };

type UnlockedRow = { key: string; unlocked_at: string };

/**
 * Les succès d'un compte, prêts à montrer. `catalogue` vaut `null` quand la
 * base ne l'a pas rendu : le repli. Une clé obtenue que le catalogue ne
 * connaît pas ne se montre pas ; l'interrupteur éteint vide le catalogue
 * comme les obtenus, et la section disparaît.
 */
export function publicAchievements(
  rows: readonly UnlockedRow[] | null | undefined,
  catalogue: readonly CatalogueAchievement[] | null,
): PublicAchievements {
  if (catalogue === null) {
    const medals = shownAchievements(rows).map((medal) => ({
      key: medal.key,
      title: medal.title,
      popy: medal.popy,
      color: POPY_ACCENTS[medal.popy],
      label: achievementLabel(medal.key),
    }));
    return medals.length === 0 ? NO_ACHIEVEMENTS : { medals, tally: null };
  }
  const unlocked = new Set((rows ?? []).map((row) => row.key));
  const medals = catalogue
    .filter((a) => unlocked.has(a.key))
    .map((a) => ({
      key: a.key,
      title: a.title,
      popy: a.popy,
      color: ACHIEVEMENT_TINT_HEX[a.tint],
      label: a.title,
    }));
  if (medals.length === 0) return NO_ACHIEVEMENTS;
  return { medals, tally: countAchievements(catalogue, unlocked) };
}
