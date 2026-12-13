import { createMobileAnonClient, type MobileClient } from '@/lib/supabase/mobile';
import { compareOthers } from './others';
import { isValidPseudo } from './pseudo';
import { parseAchievementCatalogue, type CaseMeta } from '@bento-pop/supabase-mobile/bento';
import { NO_ACHIEVEMENTS, publicAchievements, type PublicAchievements } from './achievements';
import { NO_COLLECTION, siteCollection, type SiteCollection } from './collection';
import {
  bentoCases,
  mapBentoItems,
  mapBentoWhys,
  type BentoSlots,
  type BentoWhys,
  type RawBentoItemRow,
  type RawCaseRow,
} from './map';

/**
 * Accès aux bentos publics du projet Supabase mobile.
 *
 * Coquille impure : elle interroge Supabase et délègue toute la logique de
 * transformation aux fonctions pures de `map.ts`, qui sont testées
 * unitairement. Ce qui reste ici est couvert par les tests d'intégration
 * HTTP du lot 7.
 */

/**
 * `users.searchable` arrive avec la migration du chantier 20, `users.avatar`
 * avec celle du chantier 21, que Clément applique en production. La landing,
 * elle, se redéploie d'elle-même à la fusion : si elle part la première,
 * PostgREST refuse la colonne inconnue (`42703`), et toutes les pages de
 * bento rendraient 404 dans l'intervalle. Sur ce refus, la lecture se refait
 * sans la colonne : le compte se lit « dans la recherche » et sans Popy
 * choisi, les valeurs par défaut des migrations.
 */
const UNDEFINED_COLUMN = '42703';

/**
 * `bento_whys` arrive avec la migration du chantier 12. Avant, PostgREST ne
 * connaît pas la relation (`PGRST200`) et refuse toute la requête : la
 * lecture se refait sans les pourquoi, et la page se rend comme avant.
 */
const MISSING_RELATION = 'PGRST200';

/**
 * `resolve_pseudo` arrive avec la même migration du chantier 21. Avant, un
 * ancien pseudo n'existe pas, et PostgREST ne trouve pas la fonction
 * (`PGRST202`) : la page dit « introuvable », comme aujourd'hui. De même
 * pour `follow_summary`, du chantier 23 : la ligne de date reste sans
 * nombre.
 */
const MISSING_FUNCTION = 'PGRST202';

/**
 * Colonnes lues, en une seule requête. `id` sert aux nombres d'abonnés du
 * chantier 23, lus à part : la colonne existe depuis toujours, aucun repli
 * ne la retire.
 */
const BENTO_SELECT = `
  id,
  pseudo,
  display_name,
  kind,
  searchable,
  avatar,
  guest_badge_at,
  bentos (
    id,
    slug,
    is_primary,
    edition_id,
    published_at,
    is_featured,
    editions (
      slug,
      title,
      bento_categories ( key, prompt, stamp, gender, display_order )
    ),
    bento_items (
      category_id,
      bento_categories ( key ),
      items ( id, title, subtitle, year, image_url, image_credit ),
      bento_whys ( body )
    )
  )
` as const;

/**
 * La même, sans le tampon d'invité : le repli d'avant la migration du
 * chantier 35. La plus récente, donc essayée la première.
 */
const BENTO_SELECT_BEFORE_35 = BENTO_SELECT.replace(/^\s*guest_badge_at,\n/m, '');

/** Sans les pourquoi non plus : le repli d'avant la migration du chantier 12. */
const BENTO_SELECT_BEFORE_12 = BENTO_SELECT_BEFORE_35.replace(
  /items \( id, title, subtitle, year, image_url, image_credit \),\n\s*bento_whys \( body \)/,
  'items ( id, title, subtitle, year, image_url, image_credit )',
);

/** Sans `avatar` non plus : le repli d'avant la migration du chantier 21. */
const BENTO_SELECT_BEFORE_21 = BENTO_SELECT_BEFORE_12.replace(/^\s*avatar,\n/m, '');

/** Sans `searchable` non plus : le repli d'avant la migration du chantier 20. */
const BENTO_SELECT_BEFORE_20 = BENTO_SELECT_BEFORE_21.replace(/^\s*searchable,\n/m, '');

export type PublicBento = {
  /** L'identifiant du bento, que compte l'image de visite. Chantier 8. */
  readonly id: string;
  /** Le compte, dont la page lit les nombres d'abonnés. Chantier 23 (D16). */
  readonly ownerId: string;
  /** Casse canonique, telle que stockée en base. */
  readonly pseudo: string;
  /** Adresse du bento : `/u/<pseudo>/<slug>`. Chantier 16. */
  readonly slug: string;
  /** Celui que `/u/<pseudo>` met en avant. */
  readonly isPrimary: boolean;
  readonly displayName: string | null;
  /** Le Popy choisi, ou `null` pour celui du pseudo. Chantier 21 (D7). */
  readonly avatar: string | null;
  readonly publishedAt: string;
  readonly isFeatured: boolean;
  /**
   * Le compte apparaît dans la recherche, chantier 20. Éteint, même un bento
   * mis en avant passe en `noindex` et sort du sitemap (D7).
   */
  readonly searchable: boolean;
  /**
   * Bento composé par l'équipe pour un créateur rencontré hors de l'app.
   *
   * Affiché parce que l'information ne se déduit d'aucune autre : sans elle,
   * la page attribue à une personne réelle une composition qu'elle n'a pas
   * faite elle-même.
   */
  readonly isGuest: boolean;
  /**
   * Le tampon d'invité, chantier 35 (D5, D6) : le compte est passé dans
   * l'émission, qu'il ait réclamé son profil ou non. Faux sur une base d'avant
   * la migration.
   */
  readonly guestBadge: boolean;
  readonly slots: BentoSlots;
  /**
   * Les cases de ce bento, dans l'ordre de la boîte, vides comprises.
   *
   * Leur nombre décide de la disposition. Six pour le bento principal, de
   * deux à six pour une édition.
   */
  readonly cases: readonly CaseMeta[];
  /** L'édition composée, ou `null` pour un bento libre. */
  readonly edition: { readonly slug: string; readonly title: string } | null;
  /** Les pourquoi des cases, chantier 12 (D4). Vide sur une base d'avant. */
  readonly whys: BentoWhys;
};

/**
 * Résultat de la résolution d'une URL `/u/<pseudo>`.
 *
 * `unpublished` est un état à part entière, pas une erreur : le profil
 * existe mais son bento n'est pas publié. La page répond alors 200 avec
 * l'écran « pas encore terminé » (décision produit, cf. spec §6.5.1).
 */
export type BentoLookup =
  | {
      readonly kind: 'published';
      readonly bento: PublicBento;
      /**
       * Les autres bentos publiés du compte, sans celui de `bento`, en
       * entier : le principal d'abord, puis du plus récent au plus ancien
       * (chantier 21, D2).
       */
      readonly others: readonly OtherBento[];
    }
  | {
      readonly kind: 'unpublished';
      /** Le compte : une boîte complète se partage sans bento publié (chantier 48). */
      readonly ownerId: string;
      readonly pseudo: string;
      readonly displayName: string | null;
      readonly avatar: string | null;
      /** Le tampon d'invité, chantier 35 : il suit le pseudo, publié ou non. */
      readonly guestBadge: boolean;
    }
  /**
   * Un ancien pseudo, que son compte a quitté : la page redirige pour
   * toujours vers celui d'aujourd'hui (chantier 21, D6).
   */
  | { readonly kind: 'moved'; readonly pseudo: string }
  | { readonly kind: 'not-found' };

type RawBentoRow = {
  readonly id: string;
  readonly slug: string;
  readonly is_primary: boolean;
  /** L'édition composée, ou `null` pour un bento libre. Chantier 13. */
  readonly edition_id: number | null;
  readonly published_at: string | null;
  readonly is_featured: boolean;
  /**
   * L'édition, avec **toutes** ses cases, vides comprises.
   *
   * Imbriquée dans la même requête plutôt que lue à part : les cases vides
   * n'ont pas de ligne `bento_items`, et sans elles la disposition serait
   * déduite des seules cases remplies. Une boîte incomplète rétrécirait au
   * lieu de montrer des emplacements.
   */
  readonly editions: {
    readonly slug: string;
    readonly title: string;
    readonly bento_categories: readonly RawCaseRow[] | null;
  } | null;
  readonly bento_items: readonly RawBentoItemRow[] | null;
};

type RawUserRow = {
  readonly id: string;
  readonly pseudo: string;
  readonly display_name: string | null;
  readonly kind: string;
  /** Absente avant la migration du chantier 20 : cf. `UNDEFINED_COLUMN`. */
  readonly searchable?: boolean;
  /** Absente avant la migration du chantier 21, de même. */
  readonly avatar?: string | null;
  /** Absente avant la migration du chantier 35, de même. */
  readonly guest_badge_at?: string | null;
  // Relation « to-one » côté PostgREST, mais certaines versions du client
  // la typent en tableau. On accepte les deux et on normalise.
  readonly bentos: RawBentoRow | readonly RawBentoRow[] | null;
};

type FeaturedRow = {
  readonly featured_order: number | null;
  readonly slug: string;
  readonly is_primary: boolean;
  readonly users: { readonly pseudo: string; readonly searchable?: boolean } | null;
};

/** Une adresse de bento indexable : `/u/<pseudo>` ou `/u/<pseudo>/<slug>`. */
export type FeaturedBento = {
  readonly pseudo: string;
  readonly slug: string;
  readonly isPrimary: boolean;
};

/**
 * Un autre bento du compte, en entier : la page le nomme dans la bande sous
 * l'identité, et le montre dans la liste sous la boîte (chantier 21, D2).
 */
export type OtherBento = FeaturedBento & {
  readonly id: string;
  /**
   * Le titre de l'édition composée, ou `null` pour un bento libre. C'est lui
   * qui nomme le lien : le slug est une adresse, pas un titre. Chantier 13.
   */
  readonly editionTitle: string | null;
  readonly publishedAt: string;
  readonly slots: BentoSlots;
  /** Ses cases, vides comprises, comme celles de `PublicBento`. */
  readonly cases: readonly CaseMeta[];
};

/**
 * Les types `Raw*` ci-dessus sont posés via `overrideTypes<…, { merge: false }>()`
 * plutôt que laissés à l'inférence : le `Database` du projet mobile est
 * écrit à la main et sa table `users` déclare `Relationships: []`. PostgREST
 * sait joindre `bentos`, mais le typage de supabase-js n'a pas de quoi le
 * déduire et produirait un `SelectQueryError`. À supprimer le jour où les
 * types seront régénérés par `supabase gen types` avec les relations
 * complètes (cf. le script `gen-types` du package).
 */
function bentoRows(raw: RawUserRow['bentos']): readonly RawBentoRow[] {
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw as RawBentoRow];
}

/**
 * Le bento que l'adresse demande, choisi **explicitement**.
 *
 * Ce qui remplace `firstBento`, et pourquoi. `raw[0]` prenait la première
 * ligne rendue par une requête sans `order by` : avec deux bentos, la page
 * pouvait changer de bento d'une régénération ISR à l'autre, et un brouillon
 * arrivé en tête masquait un bento publié en forçant un `noindex`. Ici :
 *
 * - avec un `slug`, c'est celui-là ou rien ;
 * - sans slug, le principal, et à défaut le plus ancien publié, jamais « le
 *   premier venu ».
 *
 * Les chaînes `published_at` sont ISO : l'ordre lexicographique est l'ordre
 * chronologique.
 */
type PublishedRow = RawBentoRow & { readonly published_at: string };

function pickBento(
  rows: readonly RawBentoRow[],
  slug: string | null,
): { chosen: PublishedRow | null; others: readonly PublishedRow[] } {
  const published = rows
    .filter((row): row is PublishedRow => Boolean(row.published_at))
    .slice()
    .sort((a, b) => a.published_at.localeCompare(b.published_at));

  const chosen = slug
    ? (published.find((row) => row.slug === slug) ?? null)
    : (published.find((row) => row.is_primary) ?? published[0] ?? null);

  // Les autres dans l'ordre de la liste qui les montre, cf. `compareOthers`,
  // et non dans celui du choix : la bande suivait jusque-là le second.
  return {
    chosen,
    others: chosen ? published.filter((row) => row.id !== chosen.id).sort(compareOthers) : [],
  };
}

/**
 * Le pseudo d'aujourd'hui d'un compte qui a porté celui-ci, ou `null`
 * (chantier 21, D6). Une erreur, la fonction absente avant la migration
 * comprise, se lit « personne » : la page dit « introuvable », comme avant.
 */
async function resolveMovedPseudo(client: MobileClient, pseudo: string): Promise<string | null> {
  const { data, error } = await client.rpc('resolve_pseudo', { p_pseudo: pseudo });
  if (error) {
    console.warn('[bento/queries] pseudo resolution failed:', error.message);
    return null;
  }
  return typeof data === 'string' && data.toLowerCase() !== pseudo.toLowerCase() ? data : null;
}

/**
 * Résout un pseudo d'URL en bento affichable.
 *
 * Le `client` est injectable pour les tests ; en production, l'appelant
 * laisse la valeur par défaut.
 */
export async function lookupPublicBento(
  requestedPseudo: string,
  slug: string | null = null,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<BentoLookup> {
  // Garde-fou avant toute I/O. Vaut aussi comme protection : `_` est
  // autorisé par la contrainte SQL et reste un joker `ilike`.
  if (!isValidPseudo(requestedPseudo)) return { kind: 'not-found' };

  // Variables d'env absentes : la page 404 et le reste du site continue.
  if (!client) return { kind: 'not-found' };

  const read = (select: string) =>
    client
      .from('users')
      .select(select)
      // `ilike` sans joker explicite, mais `_` en entrée en est un : `a_c`
      // matcherait `abc`. On ne peut pas s'en remettre à `maybeSingle()`
      // (qui échouerait sur 2 lignes) ni à la première ligne venue. On
      // ramène donc un petit lot et on exige l'égalité exacte ci-dessous.
      // L'index unique sur `lower(pseudo)` garantit au plus une vraie
      // correspondance.
      .ilike('pseudo', requestedPseudo)
      .limit(5)
      .overrideTypes<RawUserRow[], { merge: false }>();

  // Chaque migration manquante retire ce qu'elle apporte, la plus récente
  // d'abord.
  let { data, error } = await read(BENTO_SELECT);
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read(BENTO_SELECT_BEFORE_35));
  if (error?.code === MISSING_RELATION) ({ data, error } = await read(BENTO_SELECT_BEFORE_12));
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read(BENTO_SELECT_BEFORE_21));
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read(BENTO_SELECT_BEFORE_20));

  if (error) {
    // Panne réseau ou Supabase indisponible. On log côté serveur et on
    // rend un 404 plutôt qu'une erreur 500 : une page de partage cassée
    // vaut mieux qu'une page d'erreur, et les scrapers sociaux ne
    // réessaient pas sur un 500.
    console.error('[bento/queries] lookup failed:', error.message);
    return { kind: 'not-found' };
  }

  const wanted = requestedPseudo.toLowerCase();
  const user = (data ?? []).find((row) => row.pseudo.toLowerCase() === wanted);
  if (!user) {
    const moved = await resolveMovedPseudo(client, requestedPseudo);
    return moved ? { kind: 'moved', pseudo: moved } : { kind: 'not-found' };
  }

  const { chosen: bento, others } = pickBento(bentoRows(user.bentos), slug);

  // `bentos_read_published` masque déjà les bentos non publiés au client
  // anon : `bento` est donc `null` aussi bien pour « pas de bento du tout »
  // que pour « bento en cours ». Le test `published_at` est une ceinture,
  // pas la vraie garantie. Avec un `slug`, c'est aussi « rien à cette
  // adresse » : l'appelant en fait un 404 de segment plutôt qu'un repli sur
  // le principal.
  if (!bento?.published_at) {
    return {
      kind: 'unpublished',
      ownerId: user.id,
      pseudo: user.pseudo,
      displayName: user.display_name,
      avatar: user.avatar ?? null,
      guestBadge: Boolean(user.guest_badge_at),
    };
  }

  return {
    kind: 'published',
    others: others.map((row) => ({
      id: row.id,
      pseudo: user.pseudo,
      slug: row.slug,
      isPrimary: row.is_primary,
      editionTitle: row.editions?.title ?? null,
      publishedAt: row.published_at,
      slots: mapBentoItems(row.bento_items ?? []),
      cases: bentoCases(row.editions?.bento_categories, row.edition_id !== null),
    })),
    bento: {
      id: bento.id,
      ownerId: user.id,
      pseudo: user.pseudo,
      slug: bento.slug,
      isPrimary: bento.is_primary,
      displayName: user.display_name,
      avatar: user.avatar ?? null,
      publishedAt: bento.published_at,
      isFeatured: bento.is_featured,
      searchable: user.searchable !== false,
      // Comparaison à la chaîne : une valeur inconnue, ajoutée en base avant
      // le déploiement de la landing, doit se lire « pas invité » plutôt que
      // faire échouer la page.
      isGuest: user.kind === 'editorial',
      guestBadge: Boolean(user.guest_badge_at),
      slots: mapBentoItems(bento.bento_items ?? []),
      // La liste complète des cases, vides comprises : c'est elle qui décide
      // de la disposition. Celles de l'édition quand il en compose une, les
      // six du bento principal sinon.
      cases: bentoCases(bento.editions?.bento_categories, bento.edition_id !== null),
      edition: bento.editions
        ? { slug: bento.editions.slug, title: bento.editions.title }
        : null,
      whys: mapBentoWhys(bento.bento_items ?? []),
    },
  };
}

/**
 * Le compteur de visites d'un bento, tel qu'un visiteur a le droit de le
 * voir : `null` si son propriétaire le masque. Chantier 8.
 *
 * Lu à part de `lookupPublicBento`, que les images de partage appellent
 * aussi et qui n'en ont pas l'usage. Une lecture en échec rend `null`, et la
 * page s'affiche sans compteur : c'est aussi ce qui se passe tant que la
 * migration du chantier n'est pas appliquée.
 */
export async function readBentoVisits(
  bentoId: string,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<number | null> {
  if (!client) return null;
  const { data, error } = await client.rpc('bento_visit_count', { p_bento: bentoId });
  if (error) {
    console.warn('[bento/queries] visit count failed:', error.message);
    return null;
  }
  return typeof data === 'number' ? data : null;
}

/** Les nombres d'abonnés que montre la page web, chantier 23 (D16). */
export type FollowCounts = { readonly followers: number; readonly following: number };

/**
 * Les abonnés et les abonnements d'un compte, lus à la clé anonyme : ni
 * demandes ni lien de qui lit, que la base ne rend qu'à une session. Lus à
 * part, comme les visites. `null` en panne, l'interrupteur éteint, ou avant la
 * migration du chantier, quand PostgREST ne trouve pas la fonction : la ligne
 * de date reste alors celle d'avant.
 */
export async function readFollowCounts(
  userId: string,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<FollowCounts | null> {
  if (!client) return null;
  const { data, error } = await client.rpc('follow_summary', { p_user: userId });
  if (error) {
    if (error.code !== MISSING_FUNCTION) {
      console.warn('[bento/queries] follow counts failed:', error.message);
    }
    return null;
  }
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { followers: row.followers, following: row.following } : null;
}

/** Les pseudos Instagram et TikTok d'un compte, chantier 25 (D15). */
export type SocialLinks = { readonly instagram: string | null; readonly tiktok: string | null };

/**
 * Les liens d'un compte, lus à la clé anonyme : la base ne les rend que s'il
 * les montre (D3). Lus à part, comme les abonnés. `null` sans lien, masqués,
 * en panne, l'interrupteur éteint, ou avant la migration du chantier, quand
 * PostgREST ne trouve pas la fonction : la page reste alors celle d'avant.
 */
export async function readSocialLinks(
  userId: string,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<SocialLinks | null> {
  if (!client) return null;
  const { data, error } = await client.rpc('social_links', { p_user: userId });
  if (error) {
    if (error.code !== MISSING_FUNCTION) {
      console.warn('[bento/queries] social links failed:', error.message);
    }
    return null;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || (!row.instagram && !row.tiktok)) return null;
  return { instagram: row.instagram ?? null, tiktok: row.tiktok ?? null };
}

/**
 * Les succès d'un compte, chantier 27 (D13), lus à la clé anonyme et prêts à
 * montrer. Lus à part, comme les réseaux. Vides sans succès, en panne,
 * l'interrupteur éteint, ou avant la migration du chantier 27, quand
 * PostgREST ne trouve pas la fonction : la page reste alors celle d'avant.
 *
 * Depuis le chantier 42 (§9), avec le catalogue de la base, lu en même
 * temps : sa Popy et sa teinte, et « 4 sur 11 ». Sans lui, avant la
 * migration du 42 ou en panne, les huit du code, comme avant (D12).
 */
export async function readAchievements(
  userId: string,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<PublicAchievements> {
  if (!client) return NO_ACHIEVEMENTS;
  const [unlocked, catalogue] = await Promise.all([
    client.rpc('account_achievements_of', { p_user: userId }),
    client.rpc('achievement_catalogue'),
  ]);
  if (unlocked.error) {
    if (unlocked.error.code !== MISSING_FUNCTION) {
      console.warn('[bento/queries] achievements failed:', unlocked.error.message);
    }
    return NO_ACHIEVEMENTS;
  }
  if (catalogue.error && catalogue.error.code !== MISSING_FUNCTION) {
    console.warn('[bento/queries] achievement catalogue failed:', catalogue.error.message);
  }
  return publicAchievements(
    Array.isArray(unlocked.data) ? unlocked.data : [],
    catalogue.error ? null : parseAchievementCatalogue(catalogue.data),
  );
}

/**
 * La collection d'un compte, chantier 48 (§6) : le catalogue et ce qu'il
 * possède, lus ensemble à la clé anonyme, comme ses succès. Rien en panne,
 * collection éteinte, ou avant la migration du chantier 43, quand PostgREST
 * ne trouve pas les fonctions : la page reste celle d'avant.
 */
export async function readCollection(
  userId: string,
  client: MobileClient | null = createMobileAnonClient(),
): Promise<SiteCollection> {
  if (!client) return NO_COLLECTION;
  const [catalogue, holdings] = await Promise.all([
    client.rpc('collection_catalogue', { p_owner: userId }),
    client.rpc('account_collection_of', { p_user: userId }),
  ]);
  for (const read of [catalogue, holdings]) {
    if (read.error) {
      if (read.error.code !== MISSING_FUNCTION) {
        console.warn('[bento/queries] collection failed:', read.error.message);
      }
      return NO_COLLECTION;
    }
  }
  return siteCollection(catalogue.data, holdings.data);
}

/**
 * Pseudos des bentos mis en avant par l'équipe.
 *
 * Sert à `generateStaticParams` (pré-rendu au build) et au `sitemap.ts` :
 * ce sont les seules pages indexables, cf. la politique d'indexation de la
 * spec §8. Renvoie un tableau vide si Supabase est injoignable, ce qui
 * dégrade le pré-rendu sans casser le build.
 */
export async function listFeaturedPseudos(
  client: MobileClient | null = createMobileAnonClient(),
): Promise<FeaturedBento[]> {
  if (!client) return [];

  const read = (users: string) =>
    client
      .from('bentos')
      .select(`featured_order, slug, is_primary, users:user_id ( ${users} )`)
      .eq('is_featured', true)
      .not('published_at', 'is', null)
      .order('featured_order', { ascending: true, nullsFirst: false })
      .overrideTypes<FeaturedRow[], { merge: false }>();

  // Même repli que `lookupPublicBento`, cf. `UNDEFINED_COLUMN`.
  let { data, error } = await read('pseudo, searchable');
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read('pseudo'));

  if (error) {
    console.error('[bento/queries] featured list failed:', error.message);
    return [];
  }

  // Une entrée par bento, et non par personne : un compte peut en avoir
  // plusieurs mis en avant, et chacun a sa propre adresse. Dédoublonné sur
  // l'adresse, parce que deux bentos d'un même compte produisaient sinon deux
  // fois `/u/<pseudo>` dans le sitemap et dans `generateStaticParams`.
  const vues = new Set<string>();
  const sorties: FeaturedBento[] = [];
  for (const row of data ?? []) {
    const pseudo = row.users?.pseudo;
    if (!pseudo) continue;
    // Retiré de la recherche, il sort aussi du sitemap, mis en avant ou non
    // (chantier 20, D7).
    if (row.users?.searchable === false) continue;
    const cle = `${pseudo.toLowerCase()}/${row.is_primary ? '' : row.slug}`;
    if (vues.has(cle)) continue;
    vues.add(cle);
    sorties.push({ pseudo, slug: row.slug, isPrimary: row.is_primary });
  }
  return sorties;
}
