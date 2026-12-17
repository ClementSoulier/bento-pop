import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/supabase/types';

/**
 * Tout ce que l'export contient, lu en base. Le client est un paramètre, comme
 * dans `search.ts`, pour que la lecture se teste.
 *
 * **Une lecture ratée arrête l'export.** Supabase ne lève pas : sans réseau, il
 * rend `error` et `data` à `null`, et l'app partageait un fichier vide sans le
 * dire (recette du 14 décembre 2026). Un export à moitié vide serait pire
 * encore : sur un droit à la portabilité, personne ne saurait ce qui manque.
 */
export type ExportClient = SupabaseClient<Database>;

type Answer<T> = { data: T; error: { message: string; code?: string } | null };

/** La réponse, ou une erreur que `userErrorMessage` sait lire. */
function read<T>({ data, error }: Answer<T>): T {
  if (error) throw new Error(error.message);
  return data;
}

/** La fonction n'existe pas encore dans cette base : rien à exporter. */
const MISSING_FUNCTION = 'PGRST202';

export async function loadExportPayload(
  client: ExportClient,
  userId: string,
  account: { email: string | null },
  now: Date = new Date(),
) {
  // 1. Profil
  const profile = read(await client.from('users').select('*').eq('id', userId).maybeSingle());

  // 2. Les bentos, au pluriel depuis le chantier 16.
  //
  // `maybeSingle()` rendait UN bento, et c'était juste tant qu'un compte n'en
  // avait qu'un. À partir du deuxième, cette lecture aurait levé un 406 et
  // l'export d'une personne aurait échoué, ou pire, aurait omis une partie de
  // ses données : sur un export au titre de l'article 20 du RGPD, c'est la
  // seule chose qu'on ne peut pas se permettre.
  const bentos = read(
    await client
      .from('bentos')
      .select(
        `id, slug, is_primary, is_featured, featured_order, published_at, created_at, updated_at,
       bento_items (
         category_id, added_at,
         items ( id, title, subtitle, year, image_url, external_source, external_id, metadata )
       )`,
      )
      .eq('user_id', userId)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true }),
  );

  // 3. Ses anciens pseudos, chantier 21 (D16) : la table n'a pas d'accès
  // client, la fonction ne rend que ceux du compte connecté.
  const pseudoHistory = read(await client.rpc('my_pseudo_history'));

  // 4. Ses commentaires, ses likes et ses blocages, chantier 22 (D21), ses
  // pourquoi, chantier 12 (D13), masqués compris, ses abonnements et ses
  // abonnés, chantier 23 (D15), demandes comprises, la date de lecture de sa
  // zone, chantier 24 (D17), ses liens Instagram et TikTok, chantier 25
  // (D13), et ses succès, chantier 27 (D17) : la fonction ne rend que les
  // siens.
  const social = read(await client.rpc('my_social_export'));

  // 5. Sa collection, chantier 47 : ses vignettes, ses capsules, ses codes et
  // ses échanges. Une base pas encore migrée n'en rend rien.
  const collectionAnswer = await client.rpc('my_collection_export');
  const collection =
    collectionAnswer.error?.code === MISSING_FUNCTION ? null : read(collectionAnswer);

  // 6. Ses quiz, chantier 58 : ses parties, ses réponses et ses signalements, et
  // sa série, chantier 59 (ses jours, son record, ses jokers), même éteints. Rien non plus d'une base pas encore migrée.
  const quizAnswer = await client.rpc('my_quiz_export');
  const quiz = quizAnswer.error?.code === MISSING_FUNCTION ? null : read(quizAnswer);

  return {
    exported_at: now.toISOString(),
    // 2 : la clé `bento`, scalaire, devient `bentos`, un tableau. Un lecteur
    // de l'ancien format le verrait sinon comme un export sans bento. La clé
    // `pseudo_history`, ajoutée au chantier 21, ni `account`, au chantier 28,
    // ni `comments`, `likes` et `blocked_accounts`, au chantier 22, ni
    // `whys`, au chantier 12, ni `follows`, au chantier 23, ni
    // `notifications`, au chantier 24, ni `social_links`, au chantier 25, ni
    // `achievements`, au chantier 27, ni `collection`, au chantier 47, ni
    // `quiz`, au chantier 58, ne changent rien pour lui.
    schema_version: 2,
    profile,
    account,
    bentos: bentos ?? [],
    pseudo_history: pseudoHistory ?? [],
    comments: social?.comments ?? [],
    likes: social?.likes ?? [],
    blocked_accounts: social?.blocks ?? [],
    whys: social?.whys ?? [],
    follows: social?.follows ?? { following: [], followers: [] },
    notifications: social?.notifications ?? { seen_at: null },
    social_links: social?.social_links ?? { instagram: null, tiktok: null, visible: null },
    achievements: social?.achievements ?? [],
    collection: collection ?? { vignettes: [], capsules: [], codes: [], trades: [] },
    quiz: quiz ?? { runs: [], reports: [] },
  };
}
