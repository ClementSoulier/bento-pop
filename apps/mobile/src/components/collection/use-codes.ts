import { useCallback } from 'react';
import { router, type Href } from 'expo-router';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CatalogueVignette } from '@bento-pop/supabase-mobile/bento';
import type {
  VignetteCodeAbout,
  VignetteCodeRefusal,
  VignetteCodeUse,
  VignetteCodeVignette,
} from '@bento-pop/supabase-mobile/types';
import { drawnVignette } from '@/lib/capsules';
import { codeVignetteArt, parseCodeLink, parseCodeUse, type CodeOrigin } from '@/lib/codes';
import type { Album, MyAlbumData } from '@/lib/collection';
import { COLLECTION_QUERY_ROOT, myAlbumKey } from '@/lib/collection-actions';
import { fetchMyAlbum } from '@/lib/collection-store';
import { useAppStatus } from '@/state/app-status';
import { useInAppNotice } from '@/state/in-app-notice';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

/**
 * Les codes dans l'app, chantier 45 (§8.1 de `docs/UX-45-CODES.md`) :
 * utiliser un code tapé (D13 : d'un coup, sans aperçu), prévisualiser celui
 * d'un lien (q04), et ouvrir leurs écrans. La remise des codes mis de côté
 * est dans `code-claims.ts`.
 */

/** Ce qu'un code tapé a donné. */
export type CodeOutcome =
  | {
      kind: 'added';
      vignette: CatalogueVignette;
      series: { id: string; name: string; size: number };
      isNew: boolean;
      copies: number;
      /** D'où vient la vignette : l'étiquette de la révélation. */
      about: CodeOrigin;
      /** L'album relu : « Voir dans l'album » l'attend. */
      refreshed: Promise<void>;
    }
  | {
      /** Un compte pas encore gardé : la vignette arrivera quand il le sera (D3, D14). */
      kind: 'set_aside';
      vignette: VignetteCodeVignette;
      about: VignetteCodeAbout;
      hasProfile: boolean;
    }
  | { kind: 'refused'; refusal: VignetteCodeRefusal };

/** Ce que donnerait le code d'un lien (q04), sans rien consommer, ou ce qu'a donné un QR du stand. */
export type CodeLinkOutcome =
  | Extract<CodeOutcome, { kind: 'added' }>
  | {
      kind: 'offer';
      vignette: VignetteCodeVignette;
      about: VignetteCodeAbout;
      /** Un compte gardé : « L'ajouter » donnera la vignette tout de suite. */
      kept: boolean;
      hasProfile: boolean;
    }
  | { kind: 'refused'; refusal: VignetteCodeRefusal };

/** La base n'a pas répondu, ou pas lisiblement : rien n'est dit du code. */
export class CodeUseError extends Error {}

/**
 * Ouvrir un lien (§6.2, q04 ; chantier 46, E8) : ce que la vignette rejoint et
 * si le compte est gardé, ou son refus, avec la même phrase que q03. Un QR du
 * stand, lui, a déjà donné sa vignette : il y a la queue derrière. Le compte
 * anonyme naît ici s'il n'existe pas. Un code inconnu compte comme un raté,
 * comme à la saisie. Lève `CodeUseError` sans réponse lisible.
 */
export function useOpenCodeLink() {
  const client = useQueryClient();
  const ensureAccount = useSession((s) => s.ensureAccount);
  return useCallback(
    async (code: string): Promise<CodeLinkOutcome> => {
      const account = await ensureAccount();
      if (account.userId === null) throw new CodeUseError('pas de compte');
      const { data, error } = await supabase.rpc('open_vignette_link', { p_code: code });
      if (error) throw new CodeUseError(error.message);
      const opened = parseCodeLink(data);
      if (!opened) throw new CodeUseError('réponse illisible');
      if (opened.kind === 'use') {
        // Un QR du stand ne met rien de côté (E4).
        if (opened.use.error !== undefined || opened.use.result !== 'added') {
          throw new CodeUseError('réponse illisible');
        }
        return addedOutcome(client, account.userId, opened.use);
      }
      const result = opened.preview;
      if (result.error !== undefined) {
        if (result.error === 'disabled') void useAppStatus.getState().refresh();
        return { kind: 'refused', refusal: result };
      }
      return {
        kind: 'offer',
        vignette: result.vignette,
        about: result.code,
        kept: result.kept,
        hasProfile: result.has_profile,
      };
    },
    [client, ensureAccount],
  );
}

/** Une vignette donnée : l'album relu, et ce que montre sa révélation. */
async function addedOutcome(
  client: QueryClient,
  userId: string,
  result: Extract<VignetteCodeUse, { result: 'added' }>,
): Promise<Extract<CodeOutcome, { kind: 'added' }>> {
  const fresh = await client
    .fetchQuery({
      queryKey: myAlbumKey(userId),
      queryFn: () => fetchMyAlbum(supabase, userId),
      staleTime: 0,
    })
    .catch(() => null);
  const known = fresh ?? client.getQueryData<MyAlbumData>(myAlbumKey(userId)) ?? null;
  const found = drawnVignette(known?.catalogue ?? [], result.vignette.vignette_id);
  const shown = found && !found.vignette.episodeCode?.upcoming ? found : null;
  const refreshed = client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] }).catch(() => {});
  return {
    kind: 'added',
    vignette: shown?.vignette ?? codeVignetteArt(result.vignette),
    series: shown
      ? { id: shown.series.id, name: shown.series.name, size: shown.series.size }
      : {
          id: result.vignette.series_id,
          name: result.vignette.series_name,
          size: result.vignette.series_size,
        },
    isNew: result.is_new,
    copies: result.copies,
    about: result.code,
    refreshed,
  };
}

/**
 * Utiliser un code (§6.2) : la base le vérifie et donne la vignette, ou la
 * met de côté pour un compte pas encore gardé. Le compte anonyme naît ici
 * s'il n'existe pas, comme pour un code d'invité. Après une vignette donnée,
 * l'album se relit : la case d'un épisode tout juste ouvert y était encore
 * masquée (D16). Lève `CodeUseError` sans réponse lisible.
 */
export function useRedeemCode() {
  const client = useQueryClient();
  const ensureAccount = useSession((s) => s.ensureAccount);
  return useCallback(
    async (code: string): Promise<CodeOutcome> => {
      const account = await ensureAccount();
      if (account.userId === null) throw new CodeUseError('pas de compte');
      const userId = account.userId;
      const { data, error } = await supabase.rpc('use_vignette_code', { p_code: code });
      if (error) throw new CodeUseError(error.message);
      const result = parseCodeUse(data);
      if (!result) throw new CodeUseError('réponse illisible');
      if (result.error !== undefined) {
        // Éteints pendant que l'écran était ouvert : la configuration se relit,
        // « J'ai un code » quitte l'album.
        if (result.error === 'disabled') void useAppStatus.getState().refresh();
        return { kind: 'refused', refusal: result };
      }
      if (result.result === 'set_aside') {
        return {
          kind: 'set_aside',
          vignette: result.vignette,
          about: result.code,
          hasProfile: result.has_profile,
        };
      }
      return addedOutcome(client, userId, result);
    },
    [client, ensureAccount],
  );
}

/** « Voir la série » d'un refus du stand (chantier 46, e03) : elle prend la place de la feuille. */
export function openCodeSeries(seriesId: string): void {
  router.replace({ pathname: '/album/[seriesId]', params: { seriesId } });
}

/** « J'ai un code » (q01) ; une modale devant (les commentaires) se referme d'abord. */
export function openCodeScreen(): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
  router.push('/code');
}

/**
 * « Voir la vignette » d'un refus (q03) : sa fiche quand elle est dans
 * l'album, sinon sa case vide, qui dit comment l'obtenir autrement. Depuis
 * la feuille d'un lien (q04), elle prend sa place (`replace`).
 */
export function openCodeVignette(
  album: Album | null,
  vignette: { id: string; seriesId: string },
  { replace = false }: { replace?: boolean } = {},
): void {
  const go = (href: Href) => (replace ? router.replace(href) : router.push(href));
  const owned = album?.boxes.some((b) =>
    b.cases.some((c) => c.vignette.id === vignette.id && c.copies > 0),
  );
  if (owned) {
    go({ pathname: '/album/vignette/[vignetteId]', params: { vignetteId: vignette.id } });
    return;
  }
  go({
    pathname: '/album/[seriesId]',
    params: { seriesId: vignette.seriesId, case: vignette.id },
  });
}
