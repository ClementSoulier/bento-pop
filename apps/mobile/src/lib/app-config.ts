import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';
import { withoutMissingColumn } from '@/lib/app-config-cache';
import { withTimeout } from '@/lib/with-timeout';
import { compareVersions, versionBoundsFor } from '@/lib/version';

export { compareVersions };

/**
 * Lecture de la config runtime de l'app (table publique `app_config`).
 *
 * Sert au boot et au retour foreground pour décider si l'app doit afficher
 * un écran maintenance / force update plutôt que l'UI normale. Lecture
 * publique : pas besoin d'auth (et c'est volontaire — l'utilisateur doit
 * voir la maintenance même si l'anonymous sign-in échoue).
 */

const FETCH_TIMEOUT_MS = 4000;

export type AppConfig = {
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  iosMinVersion: string;
  iosLatestVersion: string;
  androidMinVersion: string | null;
  androidLatestVersion: string | null;
  /**
   * Chantier 22 (D15) : éteint, l'app cache tout ce qui touche aux
   * commentaires, sans nouvelle version. La base refuse aussi d'en écrire.
   */
  commentsEnabled: boolean;
  /**
   * Chantier 12 (D10) : éteint, l'app cache les pourquoi et leur écran. La
   * base refuse aussi d'en écrire, et n'en rend plus aucun.
   */
  whysEnabled: boolean;
  /**
   * Chantier 23 (D22) : éteint, l'app cache le bouton « Suivre », les
   * nombres, les listes et le filtre « Abonnements ». La base refuse aussi
   * tout abonnement, et ne rend plus rien.
   */
  followsEnabled: boolean;
  /**
   * Chantier 24 (D13) : éteint, l'app retire l'onglet « Notifs » et sa
   * pastille. La base ne rend plus rien de la zone.
   */
  notificationsEnabled: boolean;
  /**
   * Chantier 25 (D9) : éteint, l'app cache les champs de « Modifier le
   * profil », le réglage et les glyphes. La base ne rend ni n'écrit plus
   * aucun lien.
   */
  socialLinksEnabled: boolean;
  /**
   * Chantier 27 (D18) : éteint, l'app cache la section « Succès » et les
   * lignes de « Notifs ». La base n'en rend plus aucun, et continue de les
   * poser.
   */
  achievementsEnabled: boolean;
  /**
   * Chantier 35 (D27) : éteint, l'app retire ses deux entrées « J'ai un code
   * d'invité ». La base refuse aussi l'aperçu et la réclamation ; le tampon
   * reste. Faux sur une base d'avant la migration : rien à réclamer.
   */
  guestClaimsEnabled: boolean;
  /**
   * Chantier 43 (§6.7) : allumé, une 2.5 montre l'onglet Collection à la place
   * de Notifs (D12 : jamais une 2.0.0). La base ne rend rien de la collection
   * éteinte. Faux sur une base d'avant la migration.
   */
  collectionEnabled: boolean;
  /**
   * Chantier 44 (D15) : allumé, et la collection aussi, l'album parle des
   * capsules ; éteint, celles reçues attendent. Faux sur une base d'avant la
   * migration.
   */
  capsulesEnabled: boolean;
  /**
   * Chantier 45 (D17) : allumé, et la collection aussi, l'app montre « J'ai un
   * code » ; éteint, aucun code ne marche ni ne se met de côté. Faux sur une
   * base d'avant la migration.
   */
  codesEnabled: boolean;
  /**
   * Chantier 47 (T4) : allumé, et la collection aussi, l'app montre l'échange ;
   * éteint, rien ne se propose ni ne s'accepte, les doubles restent. Faux sur
   * une base d'avant la migration.
   */
  tradesEnabled: boolean;
  /**
   * Chantier 54 (D13) : allumé, le cœur de son propre bento ouvre la liste de
   * ceux qui l'ont aimé ; éteint, il n'affiche que son nombre. Faux sur une base
   * d'avant la migration.
   */
  likersEnabled: boolean;
  /**
   * Chantier 58 (D19) : allumé, Quiz prend la place de Trouver dans la barre, et
   * Trouver s'ouvre par une loupe dans La table ; éteint, la barre et La table
   * sont celles d'avant, et la base refuse de jouer. Aucune garde de version :
   * rien de natif n'est nécessaire. Faux sur une base d'avant la migration.
   */
  quizEnabled: boolean;
  /**
   * Chantier 59 (R31) : allumé, et les quiz aussi, l'app montre la série ;
   * éteint, aucun écran n'en parle et aucune journée ne se perd. Faux sur une
   * base d'avant la migration.
   */
  streakEnabled: boolean;
  /**
   * Chantier 60 (D10) : allumé, et les quiz aussi, l'app montre le quiz d'une œuvre
   * et celui d'un bento ; éteint, rien n'en parle. Faux sur une base d'avant la
   * migration.
   */
  quizWorksEnabled: boolean;
};

/**
 * Verdict BLOQUANT. Chacune de ces valeurs (hors 'ok') remplace toute l'app
 * par un écran sans navigation. L'invitation douce à mettre à jour n'est
 * volontairement PAS ici : elle cohabite avec l'app, elle ne la remplace pas.
 * Cf. `deriveLatestVersion` et `state/app-status.ts`.
 */
export type AppStatus = 'ok' | 'maintenance' | 'force_update';

/**
 * Récupère la config depuis Supabase avec timeout. En cas d'échec
 * (réseau, downtime, RLS), renvoie `null` → l'appelant décide de
 * laisser passer (fail-open).
 *
 * Le PostgrestBuilder est thenable mais pas un vrai `Promise` selon TS, on
 * encapsule dans une fonction async pour rentrer dans la signature de
 * `withTimeout`.
 */
const CONFIG_COLUMNS =
  'maintenance_mode, maintenance_title, maintenance_message, ios_min_version, ios_latest_version, android_min_version, android_latest_version, comments_enabled, whys_enabled, follows_enabled, notifications_enabled, social_links_enabled, achievements_enabled';

/**
 * Les interrupteurs venus après la 2.0.0, du plus ancien au plus récent : ceux
 * du chantier 35, du 43, du 44, du 45, du 47, du 54, du 58, du 59, puis du 60.
 */
const LATER_COLUMNS = [
  'guest_claims_enabled',
  'collection_enabled',
  'capsules_enabled',
  'codes_enabled',
  'trades_enabled',
  'likers_enabled',
  'quiz_enabled',
  'streak_enabled',
  'quiz_works_enabled',
] as const;

export async function fetchAppConfig(): Promise<AppConfig | null> {
  const fetcher = async (columns: string) =>
    supabase.from('app_config').select(columns).eq('id', 1).maybeSingle();

  // Les interrupteurs récents d'abord. Sur une base d'avant leur migration,
  // une colonne manque et toute la lecture échouerait (`42703`) : la
  // maintenance et la mise à jour forcée ne se liraient plus. On relit alors
  // sans celle que la base nomme, et elle seule : les migrations ne se jouent
  // pas toujours dans l'ordre (celle du 58 passe en production avant le 54).
  let later: readonly string[] = LATER_COLUMNS;
  let result = await withTimeout(
    fetcher([CONFIG_COLUMNS, ...later].join(', ')),
    FETCH_TIMEOUT_MS,
    null,
  );
  while (result?.error?.code === '42703' && later.length > 0) {
    later = withoutMissingColumn(later, result.error.message);
    result = await withTimeout(
      fetcher([CONFIG_COLUMNS, ...later].join(', ')),
      FETCH_TIMEOUT_MS,
      null,
    );
  }
  if (!result || result.error || !result.data) return null;

  const r = result.data as unknown as Database['public']['Tables']['app_config']['Row'];
  return {
    maintenanceMode: r.maintenance_mode,
    maintenanceTitle: r.maintenance_title,
    maintenanceMessage: r.maintenance_message,
    iosMinVersion: r.ios_min_version,
    iosLatestVersion: r.ios_latest_version,
    androidMinVersion: r.android_min_version,
    androidLatestVersion: r.android_latest_version,
    commentsEnabled: r.comments_enabled,
    whysEnabled: r.whys_enabled,
    followsEnabled: r.follows_enabled,
    notificationsEnabled: r.notifications_enabled,
    socialLinksEnabled: r.social_links_enabled,
    achievementsEnabled: r.achievements_enabled,
    guestClaimsEnabled: r.guest_claims_enabled ?? false,
    collectionEnabled: r.collection_enabled ?? false,
    capsulesEnabled: r.capsules_enabled ?? false,
    codesEnabled: r.codes_enabled ?? false,
    tradesEnabled: r.trades_enabled ?? false,
    likersEnabled: r.likers_enabled ?? false,
    quizEnabled: r.quiz_enabled ?? false,
    streakEnabled: r.streak_enabled ?? false,
    quizWorksEnabled: r.quiz_works_enabled ?? false,
  };
}

/**
 * Version courante de l'app (depuis app.config.ts → expo.version).
 * Si absente (cas dev très tordu), on renvoie '0.0.0' → toute borne
 * min > 0.0.0 déclenchera le force update, ce qui est le comportement
 * conservateur souhaité.
 */
export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * Combine config + version + plateforme pour produire le verdict final.
 * `null` config → 'ok' (fail-open).
 */
export function deriveAppStatus(config: AppConfig | null): AppStatus {
  if (!config) return 'ok';
  if (config.maintenanceMode) return 'maintenance';

  const minVersion = versionBoundsFor(Platform.OS, config).min;
  if (!minVersion) return 'ok';

  const current = getCurrentAppVersion();
  return compareVersions(current, minVersion) < 0 ? 'force_update' : 'ok';
}

/**
 * Version la plus récente publiée sur le store de la plateforme courante.
 * `null` quand le back-office ne l'a pas renseignée, ce qui est le cas
 * d'Android en production aujourd'hui, et toujours sur le web.
 */
export function deriveLatestVersion(config: AppConfig | null): string | null {
  if (!config) return null;
  return versionBoundsFor(Platform.OS, config).latest;
}
