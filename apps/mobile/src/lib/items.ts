import { supabase } from '@/supabase/client';

/**
 * Wrapper sur le catalogue maison (table `items`) côté mobile.
 *
 * Remplace les anciens appels TMDb / MusicBrainz / Wikidata / OSM. La
 * recherche tape `search_items` (RPC SQL), la soumission insère une
 * ligne `items` avec `external_source='user'` → le trigger SQL force
 * `status='pending'` et remplit `submitted_by/submitted_at`.
 */

export type ItemSearchResult = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  imageUrl: string | null;
  imageCredit: string | null;
  score: number;
};

export type SimilarItem = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  imageUrl: string | null;
  score: number;
};


/**
 * Recherche fuzzy dans le catalogue validé. Retour vide si query trop
 * courte (évite de spammer Supabase pendant que l'utilisateur tape une
 * seule lettre — la borne basse côté SQL filtrerait quand même mais
 * autant économiser le round-trip).
 */
export async function searchItems(
  category: string,
  query: string,
): Promise<ItemSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const { data, error } = await supabase.rpc('search_items', {
    q,
    category_key: category,
    lim: 20,
  });
  if (error) throw new Error(`Search failed: ${error.message}`);

  return (data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    year: r.year,
    imageUrl: r.image_url,
    imageCredit: r.image_credit,
    score: r.score,
  }));
}

/**
 * Cherche les items validés proches d'une chaîne, pour le popup
 * anti-doublon AVANT soumission user. Threshold 0.4 par défaut côté SQL.
 */
export async function findSimilarItems(
  category: string,
  query: string,
): Promise<SimilarItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const { data, error } = await supabase.rpc('find_similar_items', {
    q,
    category_key: category,
  });
  if (error) throw new Error(`Similar lookup failed: ${error.message}`);

  return (data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    year: r.year,
    imageUrl: r.image_url,
    score: r.score,
  }));
}

/**
 * Soumet un item proposé par l'utilisateur. Le trigger SQL force
 * `status='pending'` et remplit `submitted_by` depuis `auth.uid()`.
 * Retourne l'ID du nouvel item (à utiliser pour `setBentoSlot`).
 *
 * Anti-spam basique côté client : trim + min length. Le serveur a déjà
 * une contrainte NOT NULL sur title mais on évite l'aller-retour pour
 * une chaîne vide.
 */
/**
 * Le plafond de propositions du jour est atteint : 30 par compte, posé par la
 * base (migration 20261201180000_garde_fous_clients.sql, code `54000`).
 */
export class ItemQuotaError extends Error {
  constructor() {
    super('Trop de propositions aujourd’hui.');
    this.name = 'ItemQuotaError';
  }
}

export async function submitItem(
  /**
   * `bento_categories.id` de la case ouverte. Le déclencheur
   * `items_set_type_from_case` en dérive le `type_id`, qui est la colonne
   * qui compte depuis le chantier 15 ; `category_id` n'est plus lu par
   * aucun client. Une case d'édition marche donc sans rien de plus.
   */
  caseId: number,
  rawTitle: string,
): Promise<string> {
  const title = rawTitle.trim();
  if (title.length < 2) {
    throw new Error('Titre trop court.');
  }
  const { data, error } = await supabase
    .from('items')
    .insert({
      category_id: caseId,
      external_source: 'user',
      title,
    })
    .select('id')
    .single();
  if (error?.code === '54000') throw new ItemQuotaError();
  if (error || !data) {
    throw new Error(`Soumission échouée : ${error?.message ?? 'inconnue'}`);
  }
  return data.id;
}
