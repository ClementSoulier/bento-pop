import type { AppConfig } from './app-config';

/**
 * La dernière configuration lue, gardée sur le téléphone (chantier 43, D13) :
 * hors connexion, chaque interrupteur garde sa dernière valeur connue, au lieu
 * de revenir à sa valeur par défaut et de faire basculer la barre d'onglets.
 *
 * Sans React ni stockage, testé sous `node:test` ; `state/app-status.ts` la
 * range et la relit. Seuls les interrupteurs s'en servent : la maintenance et
 * la mise à jour forcée ne se décident jamais sur une valeur gardée.
 */

/**
 * Les colonnes à redemander quand la base refuse la lecture faute d'en connaître
 * une (`42703`, « column app_config.likers_enabled does not exist ») : toutes,
 * sauf celle qu'elle nomme. Message pas reconnu : sans la plus récente, pour que
 * la relecture finisse toujours par aboutir.
 */
export function withoutMissingColumn(
  columns: readonly string[],
  message: string,
): readonly string[] {
  const missing = /column (?:\w+\.)?"?(\w+)"? does not exist/.exec(message)?.[1];
  return missing && columns.includes(missing)
    ? columns.filter((column) => column !== missing)
    : columns.slice(0, -1);
}

export const APP_CONFIG_CACHE_KEY = 'bp_app_config_last';

/**
 * La valeur d'un champ que la copie n'a pas, celle d'une base qui ne connaît
 * pas encore l'interrupteur : allumés jusqu'au chantier 27, éteints depuis le
 * 35 (rien à réclamer, pas de collection).
 */
const DEFAULTS: AppConfig = {
  maintenanceMode: false,
  maintenanceTitle: '',
  maintenanceMessage: '',
  iosMinVersion: '0.0.0',
  iosLatestVersion: '0.0.0',
  androidMinVersion: null,
  androidLatestVersion: null,
  commentsEnabled: true,
  whysEnabled: true,
  followsEnabled: true,
  notificationsEnabled: true,
  socialLinksEnabled: true,
  achievementsEnabled: true,
  guestClaimsEnabled: false,
  collectionEnabled: false,
  capsulesEnabled: false,
  codesEnabled: false,
  tradesEnabled: false,
  likersEnabled: false,
  quizEnabled: false,
  streakEnabled: false,
  quizWorksEnabled: false,
};

export function serializeAppConfig(config: AppConfig): string {
  return JSON.stringify(config);
}

/**
 * La copie relue : `null` si elle manque ou ne se lit pas. Un champ absent ou
 * d'un autre type prend sa valeur par défaut, un champ inconnu se laisse.
 */
export function parseStoredAppConfig(raw: string | null): AppConfig | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const stored = value as Record<string, unknown>;
  const config = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof AppConfig)[]) {
    const fallback = DEFAULTS[key];
    const v = stored[key];
    const fits =
      fallback === null ? v === null || typeof v === 'string' : typeof v === typeof fallback;
    if (fits) (config as Record<string, unknown>)[key] = v;
  }
  return config;
}
