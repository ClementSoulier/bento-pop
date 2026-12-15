import {
  CATEGORY_BY_ID,
  MAIN_CASES,
  type CaseMeta,
  paletteKeyForItem,
} from '@bento-pop/supabase-mobile/bento';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { BentoItems } from './tile-data';
import type { Database } from '@/supabase/types';
import { relativeDate } from './relative-date';

/**
 * Couche de données du fil « La table ».
 *
 * **Le client Supabase est un paramètre, pas un import.** Le reste de l'app
 * importe le singleton de `@/supabase/client`, qui tire au chargement
 * `react-native-url-polyfill`, AsyncStorage et `expo-constants`, et qui jette
 * si les variables d'environnement manquent. Un module qui l'importe est
 * inchargeable dans node, donc intestable ailleurs que sur un appareil.
 *
 * Or c'est précisément la forme de la requête qu'il faut verrouiller ici : la
 * syntaxe du `.or()` de pagination est ce qui casse en silence, et une erreur
 * PostgREST se solde par un fil vide sans message. Le client injecté permet de
 * pointer un vrai `supabase-js` sur un bouchon HTTP et d'exercer le
 * constructeur d'URL réel.
 *
 * `bento-actions.ts` et `pseudo.ts` gagneraient à suivre. C'est du ressort du
 * chantier 5, qui réécrit de toute façon le flux de publication.
 */

export type FeedClient = SupabaseClient<Database>;

/**
 * Clé du fil dans le cache React Query. Partagée avec les mutations qui
 * l'invalident (`public-bento-query.ts`) : écrite deux fois à la main, elle
 * pourrait changer d'un côté et l'invalidation rater en silence.
 */
export const FEED_QUERY_KEY = ['feed'] as const;

/**
 * Huit bentos par page : environ 15 Ko mesurés, et cinq écrans de défilement
 * avant l'appel suivant.
 */
export const PAGE_SIZE = 8;

/**
 * Les champs demandés sont exactement ceux qu'une case rend (`BentoTile`). `year`,
 * `external_source` et `external_id` sont volontairement absents : ils
 * n'apparaissent nulle part dans le fil et alourdiraient chaque page.
 */
const FEED_SELECT = `
  id,
  slug,
  is_primary,
  published_at,
  is_featured,
  edition_id,
  user_id,
  users:user_id ( pseudo, display_name, kind, avatar ),
  editions (
    title,
    bento_categories ( key, prompt, stamp, gender, display_order )
  ),
  bento_items (
    category_id,
    bento_categories ( key ),
    items ( id, title, subtitle, image_url, image_credit )
  )
` as const;

export type FeedRow = {
  id: string;
  slug: string;
  is_primary: boolean;
  published_at: string | null;
  is_featured: boolean;
  edition_id?: number | null;
  user_id?: string;
  users: {
    pseudo: string;
    display_name: string | null;
    kind: string;
    /** Le Popy choisi, chantier 21 ; absent d'une réponse d'avant sa migration. */
    avatar?: string | null;
  } | null;
  editions?: {
    title: string;
    bento_categories: {
      key: string; prompt: string; stamp: string; gender: string | null; display_order: number;
    }[] | null;
  } | null;
  bento_items:
    | {
        category_id: number;
        bento_categories?: { key: string } | null;
        items: {
          id: string;
          title: string;
          subtitle: string | null;
          image_url: string | null;
          image_credit: string | null;
        } | null;
      }[]
    | null;
};

export type FeedBento = {
  bentoId: string;
  /**
   * Adresse du bento, chantier 16. La carte du fil portait déjà `bentoId` et
   * le jetait en naviguant : deux bentos d'un même compte donnaient deux
   * cartes menant à la même page, dont une montrait autre chose que ce
   * qu'elle affichait.
   */
  slug: string;
  isPrimary: boolean;
  /** Le compte du bento, pour le blocage par compte (chantier 21, D8). */
  userId: string | null;
  pseudo: string;
  displayName: string | null;
  /** Son Popy choisi, ou `null` pour celui du pseudo (chantier 21, D7). */
  avatar: string | null;
  isFeatured: boolean;
  /**
   * Bento composé par l'équipe pour un créateur rencontré hors de l'app.
   *
   * L'information ne se déduit d'aucune autre : sans elle, le fil attribue à
   * quelqu'un une composition qu'il n'a pas faite dans l'app.
   */
  isGuest: boolean;
  /**
   * Chaîne renvoyée par PostgREST, **opaque**. Ne jamais la reconstruire via
   * `new Date(...).toISOString()` : cf. `cursorOf`.
   */
  publishedAt: string;
  slots: BentoItems;
  /** Les cases du bento, vides comprises. Leur nombre fait la disposition. */
  cases: readonly CaseMeta[];
  /** Le titre de l'édition composée, ou `null` pour un bento libre. */
  editionTitle: string | null;
};

export type FeedCursor = { publishedAt: string; id: string };

export type FeedPage = {
  bentos: FeedBento[];
  /** `null` quand la page est incomplète, donc qu'il n'y a plus rien après. */
  nextCursor: FeedCursor | null;
};

/**
 * Ligne PostgREST vers modèle de vue. Pure, pour être testable sans réseau.
 *
 * Renvoie `null` quand la ligne ne peut pas produire un post exploitable :
 *
 * - `users` nul (relation cassée) : la carte mènerait à un cul-de-sac ;
 * - `published_at` nul : impossible via le filtre de `loadFeedPage`, mais le
 *   type l'autorise et le fil trie dessus ;
 * - zéro case lisible : une boîte entièrement vide occuperait un écran entier
 *   sans rien apprendre.
 *
 * Une case isolée manquante n'écarte pas la ligne : la case est simplement
 * absente de `slots`, et le plateau y rend une case vide. C'est ce qui
 * arrive quand un item est `pending`, la RLS le masquant à tout le monde sauf
 * à son auteur.
 */
export function mapFeedRow(row: FeedRow): FeedBento | null {
  const user = row.users;
  if (!user || !row.published_at) return null;

  const slots: BentoItems = {};
  for (const link of row.bento_items ?? []) {
    // La clé jointe d'abord, la table des six en repli : une case d'édition
    // n'est pas dans `CATEGORY_BY_ID`.
    const cat = link.bento_categories?.key ?? CATEGORY_BY_ID[link.category_id];
    const item = link.items;
    if (!cat || !item) continue;
    slots[cat] = {
      title: item.title,
      subtitle: item.subtitle ?? undefined,
      imageUrl: item.image_url ?? undefined,
      imageCredit: item.image_credit ?? undefined,
      paletteKey: paletteKeyForItem(item.id),
    };
  }
  if (Object.keys(slots).length === 0) return null;

  return {
    bentoId: row.id,
    slug: row.slug,
    isPrimary: row.is_primary,
    userId: row.user_id ?? null,
    pseudo: user.pseudo,
    displayName: user.display_name,
    avatar: user.avatar ?? null,
    isFeatured: row.is_featured,
    // Comparaison à la chaîne plutôt qu'au type : une valeur inconnue,
    // ajoutée en base avant que les clients ne soient déployés, doit se lire
    // comme « pas invité » et non faire planter le mapping.
    isGuest: user.kind === 'editorial',
    publishedAt: row.published_at,
    slots,
    // Les cases du bento, vides comprises : leur nombre décide de la
    // disposition. Celles de l'édition, ou les six du bento principal.
    cases: row.edition_id != null
      ? [...(row.editions?.bento_categories ?? [])]
          .sort((a, b) => a.display_order - b.display_order)
          .map((c) => ({
            key: c.key, prompt: c.prompt, stamp: c.stamp,
            gender: c.gender === 'f' ? ('f' as const) : ('m' as const),
          }))
      : MAIN_CASES,
    editionTitle: row.editions?.title ?? null,
  };
}

/**
 * Curseur de pagination, repris **mot pour mot** de la réponse PostgREST.
 *
 * Le faire transiter par `new Date(x).toISOString()` le tronquerait à la
 * milliseconde. `published_at` est un `timestamptz`, donc en précision
 * microseconde : un curseur ramené de `.227431` à `.227` exclurait toutes les
 * lignes situées entre les deux, qui disparaîtraient du fil sans trace.
 */
export function cursorOf(row: FeedRow): FeedCursor | null {
  if (!row.published_at) return null;
  return { publishedAt: row.published_at, id: row.id };
}

/**
 * Le nom d'un bento dans la bande de son compte : celui de l'édition, « Bento
 * principal » pour le principal, l'adresse d'un bento libre sinon (chantier 21,
 * D2). Le pseudo, lui, est déjà en tête de page.
 */
export function accountBentoTitle(bento: {
  editionTitle: string | null;
  isPrimary: boolean;
  slug: string;
}): string {
  if (bento.editionTitle) return bento.editionTitle;
  return bento.isPrimary ? 'Bento principal' : bento.slug;
}

/**
 * Libellé lu par VoiceOver pour un post entier.
 *
 * Le post est un seul élément accessible : le laisser ouvert ferait parcourir
 * une soixantaine de vues par bento, le rendre opaque sans libellé viderait le
 * fil de son contenu pour un utilisateur non voyant. L'énumération donne tout
 * en un balayage, sur un élément activable.
 */
export function feedAccessibilityLabel(bento: FeedBento, now?: number, guestBadge = false): string {
  const when = relativeDate(bento.publishedAt, now);
  // Ce que dit l'étiquette, en tête : le libellé contient ce qu'on lit à
  // l'écran. Le tampon d'invité, juste après le pseudo (chantier 35, D23).
  const lead = `Bento de @${bento.pseudo}${guestBadge ? ', invité de Bento Pop' : ''}`;
  const parts = [when ? `${lead}, publié ${when}.` : `${lead}.`];
  // Même priorité qu'à l'écran, cf. `stickerFor` : « invité » d'abord, parce que
  // c'est la seule information qu'un lecteur ne peut déduire de rien d'autre,
  // puis l'édition, qui dit pourquoi la boîte n'a pas les six cases.
  if (bento.isGuest) parts.push("Bento invité, composé par l'équipe.");
  else if (bento.editionTitle) parts.push(`Édition « ${bento.editionTitle} ».`);
  else if (bento.isFeatured) parts.push("Coup de cœur de l'équipe.");
  // Les cases de CE bento, dans l'ordre de la boîte, chacune nommée par son
  // intitulé : « Film » pour le principal, la question pour une édition. La
  // boucle parcourait les six du principal, et un bento d'édition s'annonçait
  // sans rien de ce qu'il contient, recette du 16 septembre 2026.
  for (const c of bento.cases) {
    const slot = bento.slots[c.key];
    // Les cases vides sont omises, sinon VoiceOver énoncerait « Film
    // undefined » sur un bento incomplet.
    if (!slot) continue;
    parts.push(`${c.prompt} : ${slot.title}.`);
  }
  return parts.join(' ');
}

/**
 * Charge une page du fil, triée `published_at desc` avec `id` en départage.
 *
 * Le départage n'est pas cosmétique : la pagination par curseur exige un ordre
 * total, sans quoi deux bentos publiés à la même microseconde se
 * chevaucheraient ou se sauteraient d'une page à l'autre.
 *
 * Pas de `range()` : un décalage numérique produit doublons et trous dès
 * qu'une ligne est insérée en tête pendant le défilement, ce qui est le
 * comportement normal d'un fil trié par date de publication.
 *
 * Le `.not('published_at', 'is', null)` explicite est nécessaire malgré le
 * tri : la RLS `bentos_read_published` laisse aussi passer le brouillon de
 * l'utilisateur courant, qui apparaîtrait en tête du fil public.
 */
export async function loadFeedPage(
  client: FeedClient,
  cursor?: FeedCursor | null,
): Promise<FeedPage> {
  let query = client.from('bentos').select(FEED_SELECT).not('published_at', 'is', null);

  if (cursor) query = query.or(afterCursor(cursor));

  const { data, error } = await query
    .order('published_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE);

  return toFeedPage(data, error);
}

/**
 * Clé du fil des abonnements, par compte : un changement de compte (28) ne
 * montre pas les abonnements du précédent. Sous `FEED_QUERY_KEY`, donc
 * relue avec « La table » par les mutations qui l'invalident.
 */
export const followingFeedQueryKey = (userId: string | null) =>
  [...FEED_QUERY_KEY, 'following', userId] as const;

/**
 * Une page du fil des abonnements, chantier 23 (D1, D7) : `following_bentos`
 * rend des lignes de `bentos`, sous la règle de lecture de la table, que
 * PostgREST complète avec la sélection du fil, trie et pagine comme « La
 * table ». Mêmes pages, même curseur, donc un bento s'y lit pareil.
 */
export async function loadFollowingPage(
  client: FeedClient,
  cursor?: FeedCursor | null,
): Promise<FeedPage> {
  let query = client.rpc('following_bentos').select(FEED_SELECT);
  if (cursor) query = query.or(afterCursor(cursor));

  const { data, error } = await query
    .order('published_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE);

  return toFeedPage(data, error);
}

/**
 * Des bentos en ligne par leur identifiant, pour les résultats de Trouver montrés en
 * boîtes (chantier 51). L'ordre reste à l'appelant.
 */
export async function loadBentosById(
  client: FeedClient,
  ids: readonly string[],
): Promise<FeedBento[]> {
  const { data, error } = await client
    .from('bentos')
    .select(FEED_SELECT)
    .not('published_at', 'is', null)
    .in('id', [...ids]);
  return toFeedPage(data, error).bentos;
}

/** Parmi combien de coups de cœur chercher un bento aux six cases lisibles. */
const SHOWCASE_AMONG = 6;

/**
 * Le bento que montre l'accueil d'un ordinateur (chantier 51, planche 5) : le dernier
 * coup de cœur de l'équipe, ses six cases remplies ; `null` quand il n'y en a pas.
 */
export async function loadShowcase(client: FeedClient): Promise<FeedBento | null> {
  const { data, error } = await client
    .from('bentos')
    .select(FEED_SELECT)
    .not('published_at', 'is', null)
    .eq('is_featured', true)
    .is('edition_id', null)
    .order('published_at', { ascending: false })
    .limit(SHOWCASE_AMONG);
  const { bentos } = toFeedPage(data, error);
  return bentos.find((bento) => bento.cases.every((entry) => bento.slots[entry.key])) ?? null;
}

/**
 * Ce qui vient après le curseur, dans l'ordre du fil.
 *
 * `.or()` du client et jamais une URL construite à la main : le `+` du
 * décalage horaire, laissé brut, est décodé en espace et PostgREST répond
 * `22007 invalid input syntax for type timestamp with time zone`.
 * `supabase-js` passe par `URL.searchParams`, qui l'encode en `%2B`.
 */
function afterCursor(cursor: FeedCursor): string {
  return (
    `published_at.lt.${cursor.publishedAt},` +
    `and(published_at.eq.${cursor.publishedAt},id.lt.${cursor.id})`
  );
}

function toFeedPage(data: unknown, error: { message: string } | null): FeedPage {
  // On lève au lieu de renvoyer une liste vide. `loadFeaturedBentos` faisait
  // `if (error || !data) return []`, ce qui rendait une panne réseau
  // indiscernable d'une base vide : l'écran affichait « pas encore de
  // contenu » pendant que Supabase était tombé.
  if (error) throw new Error(`Feed load failed: ${error.message}`);

  // Le `Database` écrit à la main ne décrit pas les relations imbriquées, donc
  // le type inféré par PostgREST n'est pas exploitable. Une seule assertion
  // ici, sur la forme documentée par `FEED_SELECT`, plutôt qu'un `as` par
  // champ dans le mapping.
  const rows = (data ?? []) as unknown as FeedRow[];

  const bentos = rows.map(mapFeedRow).filter((b): b is FeedBento => b !== null);

  // Le curseur vient de la **dernière ligne brute**, pas du dernier bento
  // retenu. Si la dernière ligne est écartée par `mapFeedRow`, la reprendre
  // depuis le dernier bento retenu redemanderait indéfiniment la même page.
  const last = rows.length === PAGE_SIZE ? rows[rows.length - 1] : undefined;

  return { bentos, nextCursor: last ? cursorOf(last) : null };
}
