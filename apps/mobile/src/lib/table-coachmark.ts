/**
 * Quelle bulle La table montre sous son en-tête, chantiers 43 (la cloche) et 58
 * (la loupe, D17). Pur, testé sous `node:test`.
 */

export type TableCoachmark = 'bell' | 'loupe';

export type CoachmarkSide = {
  /** Son bouton est dans l'en-tête. */
  on: boolean;
  /** Ce téléphone l'a déjà vue ; `null` tant que ce n'est pas lu. */
  seen: boolean | null;
};

/**
 * Jamais deux bulles ensemble : celle de la cloche passe d'abord. Tant qu'on ne
 * sait pas si elle est due, on attend. Et quand elle vient de paraître, la loupe
 * laisse passer ce lancement : deux « Compris » d'affilée ne se lisent plus.
 */
export function tableCoachmark(
  bell: CoachmarkSide,
  loupe: CoachmarkSide,
  bellShownThisRun: boolean,
): TableCoachmark | null {
  if (bell.on && bell.seen === false) return 'bell';
  if (bell.on && (bell.seen === null || bellShownThisRun)) return null;
  return loupe.on && loupe.seen === false ? 'loupe' : null;
}
