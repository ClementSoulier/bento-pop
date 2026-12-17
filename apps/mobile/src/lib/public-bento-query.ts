import type { QueryClient } from '@tanstack/react-query';
import { withAbortTimeout } from './abort-timeout';
import { ACHIEVEMENTS_QUERY_ROOT } from './achievement-actions';
import { FEED_QUERY_KEY } from './feed';
import { BENTO_MATCHES_QUERY_ROOT } from './matches';
import {
  loadPublicAccount,
  pickPublicBento,
  type PublicBentoClient,
  type PublicBentoResult,
  type PublicBentoRow,
} from './public-bento';

/**
 * Cache de la page bento publique.
 *
 * Pur, pour que ce qui compte se vérifie sous `node:test` : la remise à zéro
 * après une mutation, qui ne se voit à l'écran que le temps d'un aller-retour,
 * et la politique d'abandon, qui ne se voit que sur un mauvais réseau.
 *
 * Cf. `docs/UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md` §5.3 et §6.3.
 */

/** Préfixe de toutes les pages publiques en cache. */
export const PUBLIC_BENTO_QUERY_ROOT = 'public-bento';

/**
 * Cinq minutes : un bento publié change rarement, et les changements qui
 * comptent viennent de son propriétaire, sur cet appareil, qui remet alors le
 * cache à zéro.
 */
export const PUBLIC_BENTO_STALE_TIME_MS = 5 * 60 * 1000;

/**
 * 5 s par tentative et un seul réessai : « Connexion perdue » s'affiche en
 * 11 s au plus sur un réseau qui ne répond pas, la seconde du milieu étant la
 * pause de React Query avant de réessayer. La politique globale de
 * `query-client.ts` réessaie deux fois sans aucun délai d'abandon.
 */
export const PUBLIC_BENTO_TIMEOUT_MS = 5000;
export const PUBLIC_BENTO_RETRIES = 1;

/**
 * En minuscules : `@Dark_Hifus` et `@dark_hifus` sont le même bento, et
 * doivent partager une entrée de cache au lieu d'en occuper deux.
 *
 * Une entrée par compte, pas par bento : la réponse porte déjà tous ses bentos
 * publiés, cases comprises, et la page en change sur place, sans requête (D1
 * du retour de recette de la 2.0.0, 1er décembre 2026). Le slug, qui faisait
 * partie de la clé depuis le chantier 16, choisit désormais dans la réponse,
 * par le `select` de `publicBentoQueryOptions` : `/u/x` et `/u/x/hebdo-38`
 * partagent leur entrée sans jamais montrer l'un pour l'autre.
 */
export function publicBentoQueryKey(pseudo: string) {
  return [PUBLIC_BENTO_QUERY_ROOT, pseudo.trim().toLowerCase()] as const;
}

/**
 * Réessayer une panne, jamais un refus. Une 4xx est une requête que PostgREST
 * refusera encore : la réessayer ne ferait que retarder l'écran d'erreur.
 */
export function shouldRetryPublicBento(failureCount: number, error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) return false;
  return failureCount < PUBLIC_BENTO_RETRIES;
}

/**
 * Options de `useQuery` pour une page publique : le compte se charge, et
 * `select` en tire le bento que `slug` nomme, le principal sans lui. Changer de
 * slug ne relance rien : la même réponse, un autre choix. Le délai est un
 * paramètre pour les tests.
 */
export function publicBentoQueryOptions(
  client: PublicBentoClient,
  pseudo: string,
  slug: string | null = null,
  timeoutMs: number = PUBLIC_BENTO_TIMEOUT_MS,
) {
  return {
    queryKey: publicBentoQueryKey(pseudo),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<PublicBentoRow | null> =>
      withAbortTimeout((attempt) => loadPublicAccount(client, pseudo, { signal: attempt }), timeoutMs, signal),
    select: (row: PublicBentoRow | null): PublicBentoResult => pickPublicBento(row, slug),
    staleTime: PUBLIC_BENTO_STALE_TIME_MS,
    retry: shouldRetryPublicBento,
  };
}

/**
 * À appeler après toute mutation qui change ce que montrent le fil ou une page
 * publique.
 *
 * Deux traitements, pas un. Le fil est **invalidé** : il resert son contenu
 * pendant qu'il se rafraîchit, ce qui convient à une liste. Les pages
 * publiques sont **remises à zéro** : une réponse périmée y dirait « rien en
 * ligne » juste après la publication, ou l'ancien film juste après un
 * changement de case. `invalidateQueries` sert l'ancienne réponse au premier
 * rendu, `resetQueries` rend le squelette ; les tests le vérifient. Les mêmes goûts
 * aussi : ils suivent les cases, et gardaient ceux d'avant cinq minutes.
 *
 * Le préfixe entier, parce que `bento-actions.ts` ne connaît que l'`id` de
 * l'utilisateur, pas son pseudo, et que le cache ne tient que quelques
 * entrées de 2 Ko.
 */
export function refreshPublicViews(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: FEED_QUERY_KEY });
  void queryClient.resetQueries({ queryKey: [PUBLIC_BENTO_QUERY_ROOT] });
  void queryClient.resetQueries({ queryKey: [BENTO_MATCHES_QUERY_ROOT] });
  // Publier pose un succès (chantier 27, D10) : sa page le montre aussitôt.
  void queryClient.invalidateQueries({ queryKey: [ACHIEVEMENTS_QUERY_ROOT] });
}
