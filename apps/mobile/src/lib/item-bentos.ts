import type { SupabaseClient } from '@supabase/supabase-js';
import { withAbortTimeout } from './abort-timeout';
import { isBlockedAccount, type BlockedAccounts } from './blocked-accounts';
import { isViewerAccount, type ViewerAccount } from './viewer-account';
import type { Database } from '@/supabase/types';

/**
 * Qui d'autre a choisi cet item : les bentos publiés qui le contiennent, pour la
 * ligne « Dans 9 autres bentos » de la feuille d'une case. Chantier 53, cf.
 * `docs/UX-53-SAVOIR-PLUS-CASE.md` §5.
 *
 * **Aucune migration** : la base sait déjà répondre, par l'index
 * `bento_items_item_idx` et les règles de lecture en place. Les deux fonctions
 * qui comptaient des items ne convenaient pas : `search_bentos` cherche un texte,
 * et prend donc « Maison » dans « La Maison du Bonheur » ; `shared_items` ne
 * rend que les douze plus choisis.
 *
 * **Le client est un paramètre, pas un import**, comme dans `matches.ts`.
 */

export type ItemBentosClient = SupabaseClient<Database>;

/** Un bento publié qui contient l'item, et son compte. */
export type ItemBento = {
  bentoId: string;
  slug: string;
  isPrimary: boolean;
  userId: string | null;
  pseudo: string;
  displayName: string | null;
  /** Son Popy choisi, ou `null` pour celui du pseudo (chantier 21, D7). */
  avatar: string | null;
};

export const ITEM_BENTOS_QUERY_ROOT = 'item-bentos';

/**
 * Le plus choisi était dans 10 bentos au 14 décembre 2026. Au-delà de cent, la
 * ligne dit « plus de » plutôt qu'un nombre faux.
 */
export const ITEM_BENTOS_LIMIT = 100;

/** Comme les matchs : au-delà, la ligne ne s'affiche pas, et la feuille suffit. */
export const ITEM_BENTOS_TIMEOUT_MS = 5000;
export const ITEM_BENTOS_STALE_MS = 5 * 60 * 1000;

export function itemBentosQueryKey(itemId: string) {
  return [ITEM_BENTOS_QUERY_ROOT, itemId] as const;
}

/**
 * Les jointures sont internes : un bento en brouillon, ou dont le compte s'est
 * retiré de la recherche (D6 du chantier 20), emporte sa ligne avec lui.
 */
const ITEM_BENTOS_SELECT =
  'bentos!inner ( id, slug, is_primary, users!inner ( id, pseudo, display_name, avatar ) )';

const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** Une ligne de `bento_items` et ses jointures, vérifiée, ou `null`. */
export function parseItemBentoRow(raw: unknown): ItemBento | null {
  const bento = (raw as { bentos?: unknown } | null)?.bentos as Record<string, unknown> | undefined;
  const user = bento?.users as Record<string, unknown> | undefined;
  if (!bento || !user || !nonEmpty(bento.id) || !nonEmpty(bento.slug) || !nonEmpty(user.pseudo)) {
    return null;
  }
  return {
    bentoId: bento.id,
    slug: bento.slug,
    isPrimary: bento.is_primary === true,
    userId: nonEmpty(user.id) ? user.id : null,
    pseudo: user.pseudo,
    displayName: nonEmpty(user.display_name) ? user.display_name.trim() : null,
    avatar: nonEmpty(user.avatar) ? user.avatar : null,
  };
}

/**
 * Charge les bentos d'un item, les plus récents d'abord. Lève sur une erreur,
 * comme `loadMatches` : la feuille se tait alors, elle ne dit pas « personne ».
 */
export async function loadItemBentos(
  client: ItemBentosClient,
  itemId: string,
  signal?: AbortSignal,
): Promise<ItemBento[]> {
  let request = client
    .from('bento_items')
    .select(ITEM_BENTOS_SELECT)
    .eq('item_id', itemId)
    .not('bentos.published_at', 'is', null)
    .is('bentos.users.searchable', true)
    .order('added_at', { ascending: false })
    .limit(ITEM_BENTOS_LIMIT)
    .retry(false);
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw new Error(`Item bentos load failed: ${error.message}`);
  return ((data ?? []) as unknown[]).flatMap((row) => parseItemBentoRow(row) ?? []);
}

/**
 * Options de `useQuery`. `enabled` reste à la feuille : la lecture ne part que
 * quand elle s'ouvre, jamais pour les six cases d'un bento qu'on regarde.
 */
export function itemBentosQueryOptions(
  client: ItemBentosClient,
  itemId: string,
  timeoutMs: number = ITEM_BENTOS_TIMEOUT_MS,
) {
  return {
    queryKey: itemBentosQueryKey(itemId),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<ItemBento[]> =>
      withAbortTimeout((attempt) => loadItemBentos(client, itemId, attempt), timeoutMs, signal),
    staleTime: ITEM_BENTOS_STALE_MS,
    retry: false,
  };
}

/**
 * « Dans N autres bentos » : ni celui qu'on regarde, ni les siens, ni ceux des
 * comptes bloqués, les mêmes règles que la liste de Trouver où la ligne mène. Un
 * item posé dans deux cases d'un même bento ne le compte qu'une fois.
 *
 * `capped` : la lecture s'est arrêtée à sa limite, le nombre est un minimum.
 */
export function otherBentos(
  rows: readonly ItemBento[],
  current: { bentoId: string },
  blocked: BlockedAccounts,
  viewer: ViewerAccount,
): { bentos: ItemBento[]; capped: boolean } {
  const seen = new Set<string>([current.bentoId]);
  const bentos = rows.filter((row) => {
    if (seen.has(row.bentoId)) return false;
    seen.add(row.bentoId);
    return !isBlockedAccount(blocked, row) && !isViewerAccount(viewer, row);
  });
  return { bentos, capped: rows.length >= ITEM_BENTOS_LIMIT };
}
