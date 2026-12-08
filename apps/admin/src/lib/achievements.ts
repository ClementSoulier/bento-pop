/**
 * Les succès de l'app mobile, côté back-office. Chantier 42, §7.1 de
 * `docs/UX-42-SUCCES-VISIBLES.md`.
 *
 * Depuis la migration `20261207200000_succes_en_base.sql`, un succès est une
 * ligne de `achievements` : un compteur de la liste fermée, un seuil, ses
 * textes, sa Popy et sa teinte. Il naît inactif ; l'activer l'accorde à ceux
 * qui le méritent déjà (`award_achievement_to_all`, daté des données, sans
 * push) ; le désactiver le retire de la liste à débloquer sans le reprendre.
 * La base fige le compteur et le seuil dès qu'un compte l'a, et refuse de
 * supprimer un succès obtenu.
 *
 * Deux moitiés, comme `catalogue-types.ts`. Les fonctions pures d'abord,
 * testées par `achievements.test.ts` : validation, clé tirée du titre,
 * blocages, ordre. Les accès à la base ensuite, qui prennent leur client en
 * paramètre pour être rejoués contre le Supabase local par
 * `scripts/check-achievements-bo.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isAchievementCounter,
  isAchievementPopy,
  isAchievementTint,
} from '@bento-pop/supabase-mobile/bento';
import type {
  AchievementCounter,
  AchievementPopy,
  AchievementTint,
  Database,
} from '@bento-pop/supabase-mobile/types';

export type MobileClient = SupabaseClient<Database>;

// ─── Les règles, sans base ───────────────────────────────────────────────

/** Les limites de la base, en caractères (`char_length`). */
export const ACHIEVEMENT_TEXT_MAX = {
  title: 24,
  rule: 160,
  reward: 200,
  tip: 200,
  pushTitle: 60,
  pushBody: 140,
} as const;

export type AchievementTextField = keyof typeof ACHIEVEMENT_TEXT_MAX;

export const ACHIEVEMENT_TEXT_LABELS: Record<AchievementTextField, string> = {
  title: 'Titre',
  rule: 'Règle',
  reward: 'Récompense',
  tip: 'Conseil',
  pushTitle: 'Titre du push',
  pushBody: 'Texte du push',
};

export const THRESHOLD_MAX = 100_000;

/** Ce que la fiche envoie, tel que saisi. */
export type AchievementInput = {
  counter: string;
  threshold: number | string;
  title: string;
  rule: string;
  reward: string;
  tip: string;
  pushTitle: string;
  pushBody: string;
  popy: string;
  tint: string;
};

/** Ce qui s'écrit en base, nettoyé et vérifié. */
export type AchievementValues = {
  counter: AchievementCounter;
  threshold: number;
  title: string;
  rule: string;
  reward: string;
  tip: string;
  pushTitle: string;
  pushBody: string;
  popy: AchievementPopy;
  tint: AchievementTint;
};

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

/** En caractères, comme `char_length` : un emoji compte pour un. */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** Espaces de bord retirés, retours à la ligne et espaces multiples resserrés. */
function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Vérifie une fiche avant l'écriture, avec les mêmes limites que la base :
 * un message lisible plutôt qu'une contrainte violée.
 */
export function validateAchievementInput(input: AchievementInput): Checked<AchievementValues> {
  if (!isAchievementCounter(input.counter)) return { ok: false, error: 'Choisis un compteur.' };
  const threshold =
    typeof input.threshold === 'number' ? input.threshold : Number(String(input.threshold).trim());
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > THRESHOLD_MAX) {
    return {
      ok: false,
      error: `Seuil : un nombre entier de 1 à ${THRESHOLD_MAX.toLocaleString('fr-FR')}.`,
    };
  }
  const texts = {} as Record<AchievementTextField, string>;
  for (const field of Object.keys(ACHIEVEMENT_TEXT_MAX) as AchievementTextField[]) {
    const value = clean(input[field] ?? '');
    const max = ACHIEVEMENT_TEXT_MAX[field];
    if (!value) return { ok: false, error: `${ACHIEVEMENT_TEXT_LABELS[field]} : à remplir.` };
    if (charCount(value) > max) {
      return { ok: false, error: `${ACHIEVEMENT_TEXT_LABELS[field]} : ${max} caractères au plus.` };
    }
    texts[field] = value;
  }
  if (!isAchievementPopy(input.popy)) return { ok: false, error: 'Choisis une Popy.' };
  if (!isAchievementTint(input.tint)) return { ok: false, error: 'Choisis une teinte.' };
  return {
    ok: true,
    value: { counter: input.counter, threshold, ...texts, popy: input.popy, tint: input.tint },
  };
}

/** Le format de la base : une lettre, puis lettres, chiffres, `_`, 3 à 40 signes. */
export const ACHIEVEMENT_KEY_PATTERN = /^[a-z][a-z0-9_]{2,39}$/;

/** `/collection/succes/nouveau` est la page de création : aucune clé ne la masque. */
const RESERVED_KEYS = new Set(['nouveau']);

/**
 * La clé d'un succès créé au back-office, tirée de son titre et définitive :
 * « Habitué des éditions » donne `habitue_des_editions`. Une clé prise reçoit
 * `_2`, `_3`…
 */
export function achievementKeyFromTitle(title: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  let base = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!/^[a-z]/.test(base)) base = `succes_${base}`.replace(/_+$/, '');
  if (base.length < 3) base = `succes_${base}`.replace(/_+$/, '');
  base = base.slice(0, 36).replace(/_+$/, '');

  if (!used.has(base) && !RESERVED_KEYS.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const candidate = `${base}_${n}`;
    if (!used.has(candidate) && !RESERVED_KEYS.has(candidate)) return candidate;
  }
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

/** Pourquoi le compteur et le seuil sont grisés, ou `null`. */
export function lockReason(holders: number): string | null {
  if (holders <= 0) return null;
  return `Obtenu par ${plural(holders, 'compte', 'comptes')} : le compteur et le seuil ne changent plus.`;
}

/** Pourquoi un succès ne se supprime pas, ou `null`. */
export function deletionBlocker(row: { active: boolean; holders: number }): string | null {
  if (row.holders > 0) {
    return `Obtenu par ${plural(row.holders, 'compte', 'comptes')} : il ne se supprime pas. Désactivé, il reste à ceux qui l'ont.`;
  }
  if (row.active) return 'Actif : désactive-le avant de le supprimer.';
  return null;
}

/** La place d'un succès créé : après le dernier, de dix en dix. */
export function nextPosition(rows: readonly { position: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.position), 0) + 10;
}

/**
 * Monte ou descend un succès d'un cran, et renumérote de dix en dix : rend
 * seulement les lignes dont la place change. Rien quand il est déjà au bout.
 */
export function moveAchievement(
  rows: readonly { key: string; position: number }[],
  key: string,
  direction: 'up' | 'down',
): { key: string; position: number }[] {
  const order = [...rows].sort((a, b) => a.position - b.position || a.key.localeCompare(b.key));
  const from = order.findIndex((r) => r.key === key);
  const to = direction === 'up' ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= order.length) return [];
  const moved = order[from];
  const other = order[to];
  if (!moved || !other) return [];
  order[from] = other;
  order[to] = moved;
  return order.flatMap((row, index) => {
    const position = (index + 1) * 10;
    return row.position === position ? [] : [{ key: row.key, position }];
  });
}

// ─── La base ─────────────────────────────────────────────────────────────

export type AchievementRow = {
  key: string;
  counter: AchievementCounter;
  threshold: number;
  title: string;
  rule: string;
  reward: string;
  tip: string;
  pushTitle: string;
  pushBody: string;
  popy: AchievementPopy;
  tint: AchievementTint;
  position: number;
  active: boolean;
  /** Le nombre de comptes qui l'ont. */
  holders: number;
};

export type Done<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const COLUMNS =
  'key, counter, threshold, title, rule, reward, tip, push_title, push_body, popy, tint, position, active';

type DbRow = Database['public']['Tables']['achievements']['Row'];

function fromDb(
  row: Pick<
    DbRow,
    | 'key'
    | 'counter'
    | 'threshold'
    | 'title'
    | 'rule'
    | 'reward'
    | 'tip'
    | 'push_title'
    | 'push_body'
    | 'popy'
    | 'tint'
    | 'position'
    | 'active'
  >,
  holders: number,
): AchievementRow {
  return {
    key: row.key,
    counter: row.counter,
    threshold: row.threshold,
    title: row.title,
    rule: row.rule,
    reward: row.reward,
    tip: row.tip,
    pushTitle: row.push_title,
    pushBody: row.push_body,
    popy: row.popy,
    tint: row.tint,
    position: row.position,
    active: row.active,
    holders,
  };
}

function toDb(values: AchievementValues) {
  return {
    counter: values.counter,
    threshold: values.threshold,
    title: values.title,
    rule: values.rule,
    reward: values.reward,
    tip: values.tip,
    push_title: values.pushTitle,
    push_body: values.pushBody,
    popy: values.popy,
    tint: values.tint,
  };
}

/** Le message de la base, traduit quand on le reconnaît. */
function dbError(error: { message: string; code?: string }): string {
  if (/compteur et seuil figés/.test(error.message)) {
    return 'Ce succès a été obtenu : le compteur et le seuil ne changent plus.';
  }
  if (error.code === '23503') return 'Ce succès a été obtenu : il ne se supprime pas.';
  if (error.code === '23505') return 'Cette clé existe déjà.';
  return error.message;
}

async function countHolders(db: MobileClient, key: string): Promise<number> {
  const { count, error } = await db
    .from('account_achievements')
    .select('key', { count: 'exact', head: true })
    .eq('key', key);
  if (error) throw new Error(`comptes du succès ${key} : ${error.message}`);
  return count ?? 0;
}

/** Tous les succès, dans l'ordre, avec le nombre de comptes qui ont chacun. */
export async function loadAchievements(db: MobileClient): Promise<AchievementRow[]> {
  const { data, error } = await db
    .from('achievements')
    .select(COLUMNS)
    .order('position')
    .order('key');
  if (error) throw new Error(`lecture des succès : ${error.message}`);
  const rows = data ?? [];
  const holders = await Promise.all(rows.map((r) => countHolders(db, r.key)));
  return rows.map((row, index) => fromDb(row, holders[index] ?? 0));
}

export async function loadAchievement(
  db: MobileClient,
  key: string,
): Promise<AchievementRow | null> {
  const { data, error } = await db
    .from('achievements')
    .select(COLUMNS)
    .eq('key', key)
    .maybeSingle();
  if (error) throw new Error(`lecture du succès ${key} : ${error.message}`);
  if (!data) return null;
  return fromDb(data, await countHolders(db, key));
}

/** L'interrupteur des succès, `app_config.achievements_enabled`. */
export async function loadAchievementsEnabled(db: MobileClient): Promise<boolean> {
  const { data, error } = await db
    .from('app_config')
    .select('achievements_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw new Error(`lecture de l'interrupteur des succès : ${error.message}`);
  return data?.achievements_enabled ?? false;
}

export async function setAchievementsEnabled(db: MobileClient, enabled: boolean): Promise<Done> {
  const { error } = await db
    .from('app_config')
    .update({ achievements_enabled: enabled })
    .eq('id', 1);
  return error ? { ok: false, error: error.message } : { ok: true, value: undefined };
}

/** Crée un succès, inactif, à la suite des autres ; rend sa clé. */
export async function createAchievement(
  db: MobileClient,
  input: AchievementInput,
): Promise<Done<string>> {
  const checked = validateAchievementInput(input);
  if (!checked.ok) return checked;
  const { data: existing, error: readError } = await db
    .from('achievements')
    .select('key, position');
  if (readError) return { ok: false, error: readError.message };
  const rows = existing ?? [];
  const key = achievementKeyFromTitle(
    checked.value.title,
    rows.map((r) => r.key),
  );
  const { error } = await db.from('achievements').insert({
    key,
    ...toDb(checked.value),
    position: nextPosition(rows),
    active: false,
  });
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: key };
}

/**
 * Enregistre la fiche. Le compteur et le seuil d'un succès obtenu ne bougent
 * pas : refusé ici avec la raison, et par le garde de la base sinon.
 */
export async function updateAchievement(
  db: MobileClient,
  key: string,
  input: AchievementInput,
): Promise<Done<{ before: AchievementRow; changed: string[] }>> {
  const checked = validateAchievementInput(input);
  if (!checked.ok) return checked;
  const before = await loadAchievement(db, key);
  if (!before) return { ok: false, error: 'Ce succès n’existe plus.' };
  const v = checked.value;
  if (before.holders > 0 && (v.counter !== before.counter || v.threshold !== before.threshold)) {
    return { ok: false, error: lockReason(before.holders) ?? 'Compteur et seuil figés.' };
  }
  const changed = (Object.keys(v) as (keyof AchievementValues)[]).filter(
    (field) => v[field] !== before[field],
  );
  if (changed.length === 0) return { ok: true, value: { before, changed } };
  const { error } = await db.from('achievements').update(toDb(v)).eq('key', key);
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: { before, changed } };
}

/**
 * Active un succès et l'accorde à ceux qui le méritent déjà, datés de leurs
 * données et sans push (D4) ; rend leur nombre. Si l'accord échoue, le
 * succès redevient inactif : rien n'est à moitié fait.
 */
export async function activateAchievement(db: MobileClient, key: string): Promise<Done<number>> {
  const { data, error } = await db
    .from('achievements')
    .update({ active: true })
    .eq('key', key)
    .eq('active', false)
    .select('key');
  if (error) return { ok: false, error: dbError(error) };
  if (!data || data.length === 0)
    return { ok: false, error: 'Ce succès est déjà actif, ou n’existe plus.' };
  const award = await db.rpc('award_achievement_to_all', { p_key: key });
  if (award.error) {
    await db.from('achievements').update({ active: false }).eq('key', key);
    return {
      ok: false,
      error: `Accord impossible, le succès reste inactif : ${award.error.message}`,
    };
  }
  return { ok: true, value: Number(award.data ?? 0) };
}

/** Le retire de la liste à débloquer ; ceux qui l'ont le gardent. */
export async function deactivateAchievement(db: MobileClient, key: string): Promise<Done<number>> {
  const { data, error } = await db
    .from('achievements')
    .update({ active: false })
    .eq('key', key)
    .eq('active', true)
    .select('key');
  if (error) return { ok: false, error: dbError(error) };
  if (!data || data.length === 0)
    return { ok: false, error: 'Ce succès est déjà inactif, ou n’existe plus.' };
  return { ok: true, value: await countHolders(db, key) };
}

/** Supprime un succès inactif que personne n'a ; rend son titre. */
export async function deleteAchievement(db: MobileClient, key: string): Promise<Done<string>> {
  const row = await loadAchievement(db, key);
  if (!row) return { ok: false, error: 'Ce succès n’existe plus.' };
  const blocker = deletionBlocker(row);
  if (blocker) return { ok: false, error: blocker };
  const { error } = await db.from('achievements').delete().eq('key', key).eq('active', false);
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: row.title };
}

/** Monte ou descend un succès d'un cran ; rend le nombre de places changées. */
export async function reorderAchievement(
  db: MobileClient,
  key: string,
  direction: 'up' | 'down',
): Promise<Done<number>> {
  const { data, error } = await db.from('achievements').select('key, position');
  if (error) return { ok: false, error: error.message };
  const updates = moveAchievement(data ?? [], key, direction);
  for (const u of updates) {
    const res = await db.from('achievements').update({ position: u.position }).eq('key', u.key);
    if (res.error) return { ok: false, error: res.error.message };
  }
  return { ok: true, value: updates.length };
}
