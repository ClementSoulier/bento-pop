import type { AchievementPopy, StandScreenRow } from '@bento-pop/supabase-mobile/types';

/**
 * L'écran du stand d'un salon, chantier 46 (e04, §5 de
 * `docs/UX-46-EVENEMENTS.md`) : ce qu'il montre, calculé à part du dessin.
 * Aucun accès réseau ici, tout est testé sans navigateur.
 */

/** Le lien que porte le QR : celui que l'app ouvre, sur le domaine public. */
export const STAND_LINK = 'https://bento-pop.com/vignette/';

/** L'écran redemande son état toutes les trois secondes : il suit le back-office en moins de cinq. */
export const POLL_MS = 3000;

/**
 * Sans nouvelles depuis ce temps, la connexion est perdue et le QR s'en va.
 * Un jeton vaut sa tranche et la suivante (trente secondes au moins) : un QR
 * retiré au bout de huit secondes n'a donc jamais eu le temps de périmer.
 */
export const LOST_AFTER_MS = 8000;

/** La durée d'un jeton, en secondes : la barre se vide en ce temps. */
export const TOKEN_SECONDS = 30;

export type StandView = {
  readonly state: StandScreenRow['state'];
  readonly event: string;
  readonly logoUrl: string | null;
  readonly popy: AchievementPopy;
  readonly remaining: number;
  readonly lastDay: boolean;
  readonly token: string | null;
  /** Les secondes avant le jeton suivant, à l'instant de la réponse. */
  readonly secondsLeft: number;
};

/** La clé du lien, telle que la base la tire : 32 signes. */
export function isStandKey(value: string): boolean {
  return /^[A-Za-z0-9]{32}$/.test(value);
}

/** La ligne de `stand_screen`, prête à dessiner. Un « ouvert » sans jeton se lit « en pause ». */
export function standView(row: StandScreenRow): StandView {
  const live = row.state === 'live' && Boolean(row.token);
  return {
    state: row.state === 'live' && !live ? 'paused' : row.state,
    event: row.event_name,
    logoUrl: row.logo_url,
    popy: row.popy ?? 'content',
    remaining: Math.max(0, row.remaining ?? 0),
    lastDay: row.last_day,
    token: live ? row.token : null,
    secondsLeft: Math.min(TOKEN_SECONDS, Math.max(0, Number(row.token_seconds_left ?? 0))),
  };
}

/** Quand redemander l'état : dans trois secondes, ou dès la fin du jeton si elle vient avant. */
export function nextPollDelay(view: StandView | null): number {
  if (view?.state !== 'live') return POLL_MS;
  return Math.min(POLL_MS, Math.round(view.secondsLeft * 1000) + 150);
}

/** « Nouveau code dans 23 s » : jamais zéro, le suivant arrive. */
export function countdownText(secondsLeft: number): string {
  return `Nouveau code dans ${Math.max(1, Math.ceil(secondsLeft))}\u00a0s`;
}

/** « 163 exemplaires restants aujourd'hui ». */
export function remainingText(count: number): string {
  const s = count > 1 ? 's' : '';
  return `${count} exemplaire${s} restant${s} aujourd’hui`;
}

export type StandMessage = {
  readonly popy: AchievementPopy;
  readonly title: string;
  readonly text: string;
};

/** Le message qui remplace le QR et la consigne ; `null` quand l'écran donne des vignettes. */
export function standMessage(
  view: Pick<StandView, 'state' | 'event' | 'lastDay'>,
): StandMessage | null {
  switch (view.state) {
    case 'live':
      return null;
    case 'soon':
      return {
        popy: 'content',
        title: 'C’est pour bientôt',
        text: 'Le code s’affiche ici dès l’ouverture du stand.',
      };
    case 'paused':
      return {
        popy: 'content',
        title: 'Une petite pause',
        text: 'Le code revient dans un instant\u00a0: garde ton téléphone à la main.',
      };
    case 'sold_out':
      return {
        popy: 'nani',
        title: 'Toutes sont parties',
        text: view.lastDay
          ? 'Les exemplaires du jour ont trouvé preneur. Merci d’être passé\u00a0!'
          : 'Les exemplaires du jour ont trouvé preneur. On remet ça demain, dès l’ouverture.',
      };
    case 'over':
      return {
        popy: 'fille',
        // « Japan Expo 2027 » se remercie sans son année.
        title: `Merci, ${view.event.replace(/\s+20\d\d$/, '')}\u00a0!`,
        // Le dessin ajoute l'échange : il attend le chantier 47.
        text: 'L’événement est terminé\u00a0: ses vignettes ne se donnent plus.',
      };
  }
}

/** Le lien n'existe plus : il a été révoqué au back-office pendant que l'écran tournait. */
export const REVOKED_MESSAGE: StandMessage = {
  popy: 'gene',
  title: 'Ce lien ne marche plus',
  text: 'Ouvre le nouveau lien de l’écran, dans le back-office.',
};

export const LOST_TEXT = 'Connexion perdue, on réessaie';
