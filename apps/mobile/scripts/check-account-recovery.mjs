/* eslint-env node */
/**
 * Contrôles « récupérer un compte perdu avec un code de l'équipe »,
 * chantier 50. Le code des invités garde les siens, `check-guest-claims.mjs`,
 * à lancer aussi : les deux passent par les mêmes fonctions.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> \
 *   node scripts/check-account-recovery.mjs
 *
 * `DB_CONTAINER` est requis : les motifs de pseudo, les codes de vignettes et
 * la file de `pg_net` se lisent par `docker exec … psql`.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec.
 *
 * Ce que ces contrôles gardent :
 *
 *   1. tirer un code : un membre sans adresse seulement, 7 jours ;
 *   2. l'aperçu : il dit la récupération et le profil qui s'y fondra, et
 *      reste juste pour la 2.0.0 ;
 *   3. les refus : compte du demandeur pas gardé, compte gardé après le
 *      tirage, son propre compte, code déjà servi ;
 *   4. récupérer sans profil : tout revient, l'ancien compte disparaît ;
 *   5. récupérer avec un profil refait : l'ancien l'emporte, le refait se
 *      fond dedans ;
 *   6. l'édition composée des deux côtés, qui refuse sans rien bouger ;
 *   7. un pseudo devenu interdit depuis, qui n'empêche rien ;
 *   8. les codes de vignettes mis de côté, qui suivent ; la légendaire d'un
 *      salon (46), reçue une seule fois quand même ; les échanges (47), leur
 *      histoire, et l'échange coupé, qui suivent aussi ;
 *   9. deux appels simultanés, un seul sert ;
 *  10. les pages web revalidées, et aucun push de succès.
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createClient } from '@supabase/supabase-js';

const { TARGET, ANON_KEY, SERVICE_KEY, DB_CONTAINER } = process.env;

if (!TARGET || !ANON_KEY || !SERVICE_KEY || !DB_CONTAINER) {
  console.error('TARGET, ANON_KEY, SERVICE_KEY et DB_CONTAINER sont requis. Voir le docblock.');
  process.exit(1);
}
{
  const host = new URL(TARGET).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.error(`Refusé : ${TARGET} n'est pas local. Ce script écrit et supprime des comptes.`);
    process.exit(1);
  }
}

/** Même parade que `check-social.mjs` : ni WebSocket ni session rangée. */
const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} },
};
const anonClient = () => createClient(TARGET, ANON_KEY, OPTIONS);
const admin = createClient(TARGET, SERVICE_KEY, OPTIONS);

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};
const section = (title) => console.log(`\n${title}`);

const tag = Math.random().toString(36).slice(2, 7);
const created = new Set();
const editions = [];
const items = [];
const seriesIds = [];
const patterns = [];
let configBefore = null;

async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

/** Garder son compte, comme au bout de `keep.tsx` (chantier 28). */
async function keep(account, name) {
  const email = `c50-${name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, {
    email,
    email_confirm: true,
  });
  if (error) throw new Error(`garder ${name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}
const kept = async (name) => keep(await anonymous(), name);

async function giveProfile(account, name, extra = {}) {
  const pseudo = `c50${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString(), ...extra });
  if (error) throw new Error(`profil ${name} : ${error.message}`);
  return { ...account, pseudo };
}

async function insert(table, rows) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw new Error(`${table} : ${error.message}`);
}
const one = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
};

async function giveBento(
  userId,
  { slug = 'mon-bento', primary = true, published = true, edition = null } = {},
) {
  return one(
    admin
      .from('bentos')
      .insert({
        user_id: userId,
        slug,
        is_primary: primary,
        published_at: published ? new Date(Date.now() - 86_400_000).toISOString() : null,
        edition_id: edition,
      })
      .select('id')
      .single(),
  );
}

async function giveItem(userId, title) {
  const row = await one(
    admin
      .from('items')
      .insert({
        title: `${title} ${tag}`,
        type_id: 1,
        external_source: 'user',
        status: 'pending',
        submitted_by: userId,
      })
      .select('id')
      .single(),
  );
  items.push(row.id);
  return row.id;
}

const issue = async (userId) => {
  const { data, error } = await admin.rpc('admin_issue_guest_code', {
    p_user: userId,
    p_admin: 'recette@local',
  });
  return { code: data, error: error?.message ?? null };
};
const preview = async (client, code) => {
  const { data, error } = await client.rpc('preview_guest_claim', { p_code: code });
  return error ? { error: `levée : ${error.message}` } : data;
};
const claim = async (client, code, terms = null) => {
  const { data, error } = await client.rpc('claim_guest_profile', {
    p_code: code,
    ...(terms ? { p_terms_accepted_at: terms } : {}),
  });
  return error ? { error: `levée : ${error.message}` } : data;
};
const userRow = (id) => one(admin.from('users').select('*').eq('id', id).maybeSingle());
const attemptsOf = async (id) =>
  (await one(admin.from('guest_claim_attempts').select('at').eq('user_id', id))).length;
const authExists = async (id) => {
  const { data } = await admin.auth.admin.getUserById(id);
  return Boolean(data?.user);
};

function psql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql],
    {
      encoding: 'utf8',
    },
  ).trim();
}
const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;

/** La collection et les codes ouverts, le temps des contrôles 8 bis et 8 ter. */
async function openCollection() {
  configBefore ??= await one(admin.from('app_config').select('*').eq('id', 1).single());
  await admin
    .from('app_config')
    .update({ collection_enabled: true, codes_enabled: true })
    .eq('id', 1);
}

async function publishedSeries(name, size) {
  const { id } = await one(
    admin
      .from('vignette_series')
      .insert({ name: `${name} ${tag}`, position: 951 })
      .select('id')
      .single(),
  );
  seriesIds.push(id);
  const ids = [];
  for (let number = 1; number <= size; number += 1) {
    const row = await one(
      admin
        .from('vignettes')
        .insert({ series_id: id, number, name: `Case ${number}`, content: 'popy', popy: 'content' })
        .select('id')
        .single(),
    );
    ids.push(row.id);
  }
  await one(
    admin.from('vignette_series').update({ status: 'published' }).eq('id', id).select('id'),
  );
  return ids;
}

/** Un salon d'aujourd'hui : une légendaire de 10, dont les `cards` derniers en cartes. */
async function fairWithCards(cards) {
  const { id } = await one(
    admin
      .from('vignette_series')
      .insert({ name: `Salon ${tag}`, position: 952, kind: 'event' })
      .select('id')
      .single(),
  );
  seriesIds.push(id);
  const { id: vignetteId } = await one(
    admin
      .from('vignettes')
      .insert({
        series_id: id,
        number: 1,
        name: 'Légendaire',
        content: 'popy',
        popy: 'content',
        rarity: 'legendary',
      })
      .select('id')
      .single(),
  );
  await one(
    admin.from('vignette_series').update({ status: 'published' }).eq('id', id).select('id'),
  );
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(Date.now());
  const saved = await admin.rpc('admin_save_event', {
    p_series: id,
    p_agenda: null,
    p_name: 'Recette',
    p_place: 'Paris',
    p_stand: null,
    p_starts_on: today,
    p_ends_on: today,
    p_logo_url: null,
    p_days: [{ vignette_id: vignetteId, day: today, total: 10, cards }],
  });
  if (saved.error) throw new Error(`salon : ${saved.error.message}`);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes = Array.from({ length: cards }, () =>
    Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * 32)]).join(''),
  );
  const lot = await admin.rpc('admin_create_card_lot', {
    p_vignette: vignetteId,
    p_codes: codes,
    p_admin: 'recette@local',
  });
  if (lot.error) throw new Error(`cartes : ${lot.error.message}`);
  return { vignetteId, codes };
}

async function main() {
  const now = new Date().toISOString();
  const longAgo = '2026-05-20T10:00:00+00:00';

  // ── 1. Tirer un code ─────────────────────────────────────────────────
  section('1. Tirer un code');
  const lost1 = await giveProfile(await anonymous(), 'perdu1');
  const first = await issue(lost1.id);
  check(
    'un membre sans adresse a son code',
    /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(first.code ?? ''),
    first.error ?? '',
  );
  const row1 = (await one(admin.from('guest_claim_codes').select('*').eq('user_id', lost1.id)))[0];
  check(
    'valable 7 jours',
    Math.abs(new Date(row1.expires_at) - Date.now() - 7 * 86_400_000) < 120_000,
    row1.expires_at,
  );
  const safe = await giveProfile(await kept('garde'), 'garde');
  const refused = await issue(safe.id);
  check(
    "un compte gardé n'en a pas",
    refused.error === 'guest_profile_kept',
    refused.error ?? 'accepté',
  );
  check(
    "et rien n'est rangé",
    (await one(admin.from('guest_claim_codes').select('id').eq('user_id', safe.id))).length === 0,
  );
  for (const [fn, args] of Object.entries({
    admin_issue_guest_code: { p_user: lost1.id, p_admin: 'pirate' },
    is_claimable_profile: { p_user: lost1.id },
    absorb_profile: { p_source: lost1.id, p_target: safe.id },
    carry_account_rows: { p_from: lost1.id, p_to: safe.id },
  })) {
    const r = await safe.client.rpc(fn, args);
    check(`${fn} n'est pas ouverte aux comptes`, r.error !== null, r.error?.code ?? 'acceptée');
  }

  // ── 2. L'aperçu ──────────────────────────────────────────────────────
  section("2. L'aperçu");
  const bento1 = await giveBento(lost1.id);
  const fresh = await anonymous();
  let p = await preview(fresh.client, first.code);
  check(
    "il montre l'ancien profil",
    p.pseudo === lost1.pseudo && p.bento_id === bento1.id,
    JSON.stringify(p),
  );
  check("il dit que c'est une récupération", p.recovery === true && p.merge_pseudo === null);
  check('sans profil, rien à fondre', p.has_profile === false);
  p = await preview(safe.client, first.code);
  check('avec un profil refait, il le nomme', p.merge_pseudo === safe.pseudo);
  check("et la 2.0.0 ne lit pas une fusion à l'envers", p.has_profile === false);
  p = await preview(lost1.client, first.code);
  check(
    "son propre compte n'est pas perdu",
    p.error === 'guest_claim_own_profile',
    JSON.stringify(p),
  );
  check("et l'essai ne compte pas", (await attemptsOf(lost1.id)) === 0);
  const guest = await one(
    admin
      .from('users')
      .insert({ pseudo: `c50inv${tag}`, kind: 'editorial' })
      .select('id, pseudo')
      .single(),
  );
  created.add(guest.id);
  p = await preview(safe.client, (await issue(guest.id)).code);
  check(
    'un profil invité reste un profil invité',
    p.recovery === false && p.has_profile === true && p.merge_pseudo === null,
    JSON.stringify(p),
  );

  // ── 3. Les refus ─────────────────────────────────────────────────────
  section('3. Les refus');
  let r = await claim(fresh.client, first.code, now);
  check(
    "le demandeur garde d'abord son compte",
    r.error === 'guest_claim_needs_kept_account',
    JSON.stringify(r),
  );
  const late = await giveProfile(await anonymous(), 'tard');
  const lateCode = (await issue(late.id)).code;
  await keep(late, 'tard');
  p = await preview(safe.client, lateCode);
  check(
    "un compte gardé après le tirage n'est plus perdu, à l'aperçu",
    p.error === 'guest_code_invalid',
    JSON.stringify(p),
  );
  r = await claim(safe.client, lateCode, now);
  check('ni à la récupération', r.error === 'guest_code_invalid', JSON.stringify(r));
  check('ces deux essais comptent', (await attemptsOf(safe.id)) === 2);
  check(
    "et son compte n'a pas bougé",
    (await userRow(late.id))?.pseudo === late.pseudo &&
      (await userRow(safe.id))?.pseudo === safe.pseudo,
  );
  r = await claim(late.client, lateCode, now);
  check(
    'réclamer son propre compte se refuse',
    r.error === 'guest_claim_own_profile',
    JSON.stringify(r),
  );

  // ── 4. Récupérer sans profil ─────────────────────────────────────────
  section('4. Récupérer sans profil');
  const friend = await giveProfile(await kept('ami'), 'ami');
  const enemy = await giveProfile(await kept('ennemi'), 'ennemi');
  const friendBento = await giveBento(friend.id);
  const lost = await giveProfile(await anonymous(), 'ancien', {
    display_name: "Nom d'avant",
    avatar: 'diable',
    created_at: longAgo,
    terms_accepted_at: longAgo,
    searchable: false,
  });
  const lostBento = await giveBento(lost.id);
  await insert('bento_likes', [
    { bento_id: friendBento.id, user_id: lost.id },
    { bento_id: lostBento.id, user_id: friend.id },
  ]);
  await insert('bento_comments', {
    bento_id: friendBento.id,
    author_id: lost.id,
    body: 'Trop bien',
  });
  await insert('account_follows', [
    { follower_id: friend.id, followed_id: lost.id, status: 'accepted', accepted_at: now },
    { follower_id: lost.id, followed_id: friend.id, status: 'accepted', accepted_at: now },
  ]);
  await insert('account_blocks', [{ blocker_id: lost.id, blocked_id: enemy.id }]);
  await insert('reports', [
    {
      reporter_id: lost.id,
      target_kind: 'account',
      target_pseudo: enemy.pseudo,
      target_user_id: enemy.id,
      reason_code: 'spam',
    },
    {
      reporter_id: enemy.id,
      target_kind: 'account',
      target_pseudo: lost.pseudo,
      target_user_id: lost.id,
      reason_code: 'spam',
    },
  ]);
  await insert('push_tokens', {
    user_id: lost.id,
    token: `ExponentPushToken[perdu-${tag}]`,
    platform: 'ios',
  });
  const proposed = await giveItem(lost.id, 'Proposition');
  const lostCode = (await issue(lost.id)).code;
  const back = await kept('retour');
  r = await claim(back.client, lostCode);
  check(
    'il retrouve son pseudo, sans renvoyer de CGU',
    r.pseudo === lost.pseudo && r.merged === false,
    JSON.stringify(r),
  );
  let me = await userRow(back.id);
  check(
    "nom, Popy, réglages, ancienneté et CGU d'avant",
    me?.display_name === "Nom d'avant" &&
      me?.avatar === 'diable' &&
      me?.searchable === false &&
      me?.created_at === longAgo &&
      me?.terms_accepted_at === longAgo,
    JSON.stringify(me),
  );
  check(
    "ni tampon d'invité, ni date de réclamation",
    me?.guest_badge_at === null && me?.claimed_at === null,
  );
  check(
    'son bento le suit',
    (await one(admin.from('bentos').select('user_id').eq('id', lostBento.id).single())).user_id ===
      back.id,
  );
  check(
    'ses commentaires aussi',
    (await one(admin.from('bento_comments').select('id').eq('author_id', back.id))).length === 1,
  );
  check(
    'ses cœurs aussi',
    (await one(admin.from('bento_likes').select('bento_id').eq('user_id', back.id)))
      .map((l) => l.bento_id)
      .join() === friendBento.id,
  );
  const pairs = await one(
    admin
      .from('account_follows')
      .select('follower_id, followed_id')
      .or(`follower_id.eq.${back.id},followed_id.eq.${back.id}`),
  );
  check('abonnés et abonnements aussi', pairs.length === 2, JSON.stringify(pairs));
  check(
    'ses blocages aussi',
    (await one(admin.from('account_blocks').select('blocked_id').eq('blocker_id', back.id)))
      .map((b) => b.blocked_id)
      .join() === enemy.id,
  );
  check(
    'ses propositions au catalogue aussi',
    (await one(admin.from('items').select('submitted_by').eq('id', proposed).single()))
      .submitted_by === back.id,
  );
  check(
    "les signalements qu'il a faits aussi",
    (await one(admin.from('reports').select('id').eq('reporter_id', back.id))).length === 1,
  );
  check(
    "et ceux qui le visent ne s'effacent pas",
    (await one(admin.from('reports').select('id').eq('target_user_id', back.id))).length === 1,
  );
  check(
    "l'ancien compte n'existe plus",
    (await userRow(lost.id)) === null && !(await authExists(lost.id)),
  );
  check(
    'ni son appareil',
    (await one(admin.from('push_tokens').select('id').eq('user_id', lost.id))).length === 0,
  );
  const dead = await lost.client.auth.refreshSession();
  check(
    "l'ancien téléphone ne peut plus rouvrir sa session",
    dead.error !== null,
    dead.error?.message ?? 'rouverte',
  );
  const used = (
    await one(admin.from('guest_claim_codes').select('used_at, used_by').eq('user_id', back.id))
  )[0];
  check('le code est servi, et par qui', used?.used_at !== null && used?.used_by === back.id);
  check(
    'rien au registre des suppressions',
    (await one(admin.from('user_deletions').select('id').in('deleted_user_id', [lost.id, back.id])))
      .length === 0,
  );
  const again = await kept('encore');
  r = await claim(again.client, lostCode, now);
  check('il ne sert pas deux fois', r.error === 'guest_code_invalid', JSON.stringify(r));
  check(
    'gardé, il ne se redonne plus par un code',
    (await issue(back.id)).error === 'guest_profile_kept',
  );

  // ── 5. Récupérer avec un profil refait ───────────────────────────────
  section('5. Récupérer avec un profil refait');
  const old = await giveProfile(await anonymous(), 'vieux', {
    display_name: 'Vieux nom',
    avatar: 'nani',
    created_at: longAgo,
  });
  const redo = await giveProfile(await kept('refait'), 'refait', {
    display_name: 'Nom refait',
    avatar: 'fille',
  });
  const oldMain = await giveBento(old.id, { slug: 'mon-bento' });
  const oldTop = await giveBento(old.id, { slug: 'top-2025', primary: false });
  const redoMain = await giveBento(redo.id, { slug: 'mon-bento' });
  await insert('pseudo_history', { pseudo: `c50hist${tag}`, user_id: redo.id });
  const fan = await giveProfile(await kept('fan'), 'fan');
  await insert('account_follows', [
    { follower_id: fan.id, followed_id: redo.id, status: 'accepted', accepted_at: now },
    { follower_id: friend.id, followed_id: old.id, status: 'accepted', accepted_at: now },
    { follower_id: friend.id, followed_id: redo.id, status: 'accepted', accepted_at: now },
    { follower_id: redo.id, followed_id: old.id, status: 'accepted', accepted_at: now },
    // Le profil refait suit quelqu'un que l'ancien compte avait bloqué.
    { follower_id: redo.id, followed_id: enemy.id, status: 'accepted', accepted_at: now },
  ]);
  await insert('account_blocks', [
    { blocker_id: old.id, blocked_id: enemy.id },
    { blocker_id: enemy.id, blocked_id: old.id },
    { blocker_id: enemy.id, blocked_id: redo.id },
  ]);
  // `account_blocks_drop_follows` n'a vu que l'ancien compte : l'abonnement
  // du refait tient encore, sauf celui qu'`enemy` vient de couper.
  await admin
    .from('account_follows')
    .upsert({ follower_id: redo.id, followed_id: enemy.id, status: 'accepted', accepted_at: now });
  await insert('bento_likes', [
    { bento_id: friendBento.id, user_id: old.id },
    { bento_id: friendBento.id, user_id: redo.id },
    { bento_id: oldMain.id, user_id: redo.id },
    { bento_id: redoMain.id, user_id: old.id },
    { bento_id: redoMain.id, user_id: friend.id },
  ]);
  await insert('bento_comments', [
    { bento_id: friendBento.id, author_id: old.id, body: 'Avant' },
    { bento_id: friendBento.id, author_id: redo.id, body: 'Après' },
  ]);
  await insert('account_links', { user_id: redo.id, tiktok: `c50${tag}` });
  await insert('push_tokens', {
    user_id: redo.id,
    token: `ExponentPushToken[refait-${tag}]`,
    platform: 'android',
  });
  const redoItem = await giveItem(redo.id, 'Proposée après');
  for (const [id, key] of [
    [old.id, 'first_follower'],
    [redo.id, 'first_bento'],
  ]) {
    await admin
      .from('account_achievements')
      .upsert(
        { user_id: id, key, unlocked_at: longAgo },
        { onConflict: 'user_id,key', ignoreDuplicates: true },
      );
  }
  // Une capsule et une vignette sur le compte gardé, comme en 2.5.
  const series = await one(
    admin
      .from('vignette_series')
      .insert({ name: `Récup ${tag}`, position: 950 })
      .select('id')
      .single(),
  );
  seriesIds.push(series.id);
  const vignette = await one(
    admin
      .from('vignettes')
      .insert({ series_id: series.id, number: 1, name: 'Case 1', content: 'popy', popy: 'content' })
      .select('id')
      .single(),
  );
  await one(
    admin.from('vignette_series').update({ status: 'published' }).eq('id', series.id).select('id'),
  );
  await insert('vignette_copies', { vignette_id: vignette.id, user_id: redo.id, source: 'gift' });
  await insert('capsules', { user_id: redo.id, origin: 'gift', gift_reason: 'Recette' });
  const capsulesBefore = (await one(admin.from('capsules').select('id').eq('user_id', redo.id)))
    .length;

  const oldCode = (await issue(old.id)).code;
  r = await claim(redo.client, oldCode);
  check(
    "l'ancien pseudo l'emporte",
    r.pseudo === old.pseudo && r.merged === true,
    JSON.stringify(r),
  );
  me = await userRow(redo.id);
  check(
    'avec son nom, sa Popy et son ancienneté',
    me?.display_name === 'Vieux nom' && me?.avatar === 'nani' && me?.created_at === longAgo,
    JSON.stringify(me),
  );
  const mine = await one(
    admin.from('bentos').select('id, slug, is_primary').eq('user_id', redo.id),
  );
  const byId = Object.fromEntries(mine.map((b) => [b.id, b]));
  check(
    "son bento principal d'avant le reste, à la même adresse",
    byId[oldMain.id]?.is_primary === true && byId[oldMain.id]?.slug === 'mon-bento',
  );
  check('son autre bento aussi', byId[oldTop.id]?.slug === 'top-2025');
  check(
    'le bento refait arrive en secondaire',
    byId[redoMain.id]?.is_primary === false && byId[redoMain.id]?.slug === 'mon-bento-2',
    JSON.stringify(mine),
  );
  const history = (await one(admin.from('pseudo_history').select('pseudo').eq('user_id', redo.id)))
    .map((h) => h.pseudo)
    .sort();
  check(
    'le pseudo refait et ses anciens mènent à lui',
    history.join() === [`c50hist${tag}`, redo.pseudo].sort().join(),
    history.join(),
  );
  const likes = await one(
    admin
      .from('bento_likes')
      .select('bento_id, user_id')
      .in('bento_id', [friendBento.id, oldMain.id, redoMain.id]),
  );
  check(
    'un seul cœur par bento, aucun sur les siens',
    likes.filter((l) => l.user_id === redo.id).length === 1 &&
      likes.some((l) => l.user_id === redo.id && l.bento_id === friendBento.id),
    JSON.stringify(likes),
  );
  check(
    "le cœur d'un autre reste",
    likes.some((l) => l.user_id === friend.id && l.bento_id === redoMain.id),
  );
  const follows = await one(
    admin
      .from('account_follows')
      .select('follower_id, followed_id')
      .or(`follower_id.eq.${redo.id},followed_id.eq.${redo.id}`),
  );
  check(
    'les abonnés des deux, chacun une fois',
    follows
      .filter((f) => f.followed_id === redo.id)
      .map((f) => f.follower_id)
      .sort()
      .join() === [fan.id, friend.id].sort().join(),
    JSON.stringify(follows),
  );
  check("plus d'abonnement à un compte bloqué", !follows.some((f) => f.followed_id === enemy.id));
  const blocks = await one(
    admin
      .from('account_blocks')
      .select('blocker_id, blocked_id')
      .or(`blocker_id.eq.${redo.id},blocked_id.eq.${redo.id}`),
  );
  check(
    'un blocage dans chaque sens, sans doublon',
    blocks.length === 2 &&
      blocks.some((b) => b.blocker_id === redo.id && b.blocked_id === enemy.id) &&
      blocks.some((b) => b.blocker_id === enemy.id && b.blocked_id === redo.id),
    JSON.stringify(blocks),
  );
  check(
    'les commentaires des deux',
    (await one(admin.from('bento_comments').select('id').eq('author_id', redo.id))).length === 2,
  );
  const keys = (
    await one(admin.from('account_achievements').select('key').eq('user_id', redo.id))
  ).map((a) => a.key);
  check(
    'les succès des deux',
    keys.includes('first_follower') && keys.includes('first_bento'),
    keys.join(),
  );
  check(
    'à défaut des siens, les liens du refait',
    (await one(admin.from('account_links').select('tiktok').eq('user_id', redo.id)))[0]?.tiktok ===
      `c50${tag}`,
  );
  check(
    'sa vignette reste à lui',
    (await one(admin.from('vignette_copies').select('id').eq('user_id', redo.id))).length === 1,
  );
  const capsulesAfter = await one(
    admin.from('capsules').select('id, origin').eq('user_id', redo.id),
  );
  check(
    'ses capsules aussi',
    capsulesBefore > 0 && capsulesAfter.filter((c) => c.origin === 'gift').length === 1,
    JSON.stringify(capsulesAfter),
  );
  check(
    'son téléphone reçoit toujours les push',
    (await one(admin.from('push_tokens').select('id').eq('user_id', redo.id))).length === 1,
  );
  check(
    'sa proposition récente garde son auteur',
    (await one(admin.from('items').select('submitted_by').eq('id', redoItem).single()))
      .submitted_by === redo.id,
  );
  check(
    'un seul profil reste',
    (await userRow(old.id)) === null &&
      !(await authExists(old.id)) &&
      psql(
        `select count(*) from public.users where pseudo in (${quote(old.pseudo)}, ${quote(redo.pseudo)})`,
      ) === '1',
  );
  check(
    'rien au registre des suppressions',
    (await one(admin.from('user_deletions').select('id').in('deleted_user_id', [old.id, redo.id])))
      .length === 0,
  );
  const rename = await redo.client.rpc('change_pseudo', { p_pseudo: redo.pseudo });
  check(
    'il peut reprendre le pseudo refait, il est à lui',
    rename.error === null,
    rename.error?.message ?? '',
  );

  // ── 6. L'édition en double ───────────────────────────────────────────
  section("6. L'édition composée des deux côtés");
  const edition = (
    await one(
      admin
        .from('editions')
        .insert({ slug: `c50-${tag}`, title: 'Recette 50' })
        .select('id')
        .single(),
    )
  ).id;
  editions.push(edition);
  const old6 = await giveProfile(await anonymous(), 'ed1');
  const redo6 = await giveProfile(await kept('ed2'), 'ed2');
  await giveBento(old6.id, { slug: 'edition', edition });
  await giveBento(redo6.id, { slug: 'edition', edition });
  const code6 = (await issue(old6.id)).code;
  r = await claim(redo6.client, code6);
  check('elle refuse', r.error === 'guest_claim_edition_conflict', JSON.stringify(r));
  check(
    'sans rien bouger',
    (await userRow(old6.id))?.pseudo === old6.pseudo &&
      (await userRow(redo6.id))?.pseudo === redo6.pseudo &&
      (await authExists(old6.id)),
  );
  check(
    "le code reste vivant, l'essai ne compte pas",
    (await attemptsOf(redo6.id)) === 0 &&
      (await preview(redo6.client, code6)).pseudo === old6.pseudo,
  );

  // ── 7. Un pseudo interdit depuis ─────────────────────────────────────
  section('7. Un pseudo devenu interdit');
  const old7 = await giveProfile(await anonymous(), 'banni');
  const redo7 = await giveProfile(await kept('neuf'), 'neuf');
  patterns.push(
    psql(
      `insert into public.blocked_pseudo_patterns (pattern, label) values ('^${old7.pseudo}$', 'recette') returning id`,
    ).split('\n')[0],
  );
  r = await claim(redo7.client, (await issue(old7.id)).code);
  check('il revient quand même, il était là avant', r.pseudo === old7.pseudo, JSON.stringify(r));

  // ── 7 bis. Un ancien compte sans bento ───────────────────────────────
  section('7 bis. Un ancien compte sans bento');
  const oldEmpty = await giveProfile(await anonymous(), 'vide1');
  const redoFull = await giveProfile(await kept('vide2'), 'vide2');
  const onlyBento = await giveBento(redoFull.id);
  r = await claim(redoFull.client, (await issue(oldEmpty.id)).code);
  const adopted = await one(
    admin.from('bentos').select('id, slug, is_primary').eq('user_id', redoFull.id),
  );
  check(
    'le bento du profil refait devient son principal',
    r.pseudo === oldEmpty.pseudo &&
      adopted.length === 1 &&
      adopted[0].id === onlyBento.id &&
      adopted[0].is_primary === true &&
      adopted[0].slug === 'mon-bento',
    JSON.stringify(adopted),
  );

  // ── 8. Les codes de vignettes mis de côté ────────────────────────────
  section('8. Les codes mis de côté');
  if (psql("select to_regclass('public.vignette_code_claims') is not null") === 't') {
    const card = psql(
      `insert into public.vignette_codes (kind, code_hash, vignette_id, created_by) values ('card', public.guest_code_hash('RECUP${tag}'), '${vignette.id}', 'recette') returning id`,
    ).split('\n')[0];
    const old8 = await giveProfile(await anonymous(), 'cote');
    psql(
      `insert into public.vignette_code_claims (code_id, user_id) values ('${card}', '${old8.id}')`,
    );
    const new8 = await kept('cote2');
    r = await claim(new8.client, (await issue(old8.id)).code);
    check(
      'une carte mise de côté suit le compte',
      r.pseudo === old8.pseudo &&
        psql(`select user_id from public.vignette_code_claims where code_id = '${card}'`) ===
          new8.id,
      JSON.stringify(r),
    );
  } else {
    console.log("  sauté : la base n'a pas encore les codes de vignettes");
  }

  // ── 8 bis. La légendaire d'un salon ──────────────────────────────────
  section("8 bis. La légendaire d'un salon");
  if (psql("select to_regclass('public.vignette_event_receipts') is not null") === 't') {
    await openCollection();
    const { vignetteId: legend, codes } = await fairWithCards(3);
    const use = async (account, code) =>
      (await account.client.rpc('use_vignette_code', { p_code: code })).data;
    const received = (id) =>
      psql(
        `select count(*) from public.vignette_event_receipts where vignette_id = '${legend}' and user_id = '${id}'`,
      );

    const oldA = await giveProfile(await anonymous(), 'salon1');
    const newA = await kept('salon2');
    const aside = await use(oldA, codes[0]);
    check('(témoin : la carte est mise de côté)', aside?.result === 'set_aside', aside?.error);
    r = await claim(newA.client, (await issue(oldA.id)).code);
    check(
      'la carte mise de côté et le fait de l’avoir reçue suivent',
      r.pseudo === oldA.pseudo && received(newA.id) === '1' && received(oldA.id) === '0',
      JSON.stringify(r),
    );
    await newA.client.rpc('my_code_claims');
    check(
      'la légendaire arrive, avec son numéro',
      psql(
        `select string_agg(serial::text, ',') from public.vignette_copies where vignette_id = '${legend}' and user_id = '${newA.id}'`,
      ) === '8',
    );
    const again = await use(newA, codes[1]);
    check('une seconde carte lui est refusée', again?.error === 'event_owned', again?.result);

    // La même légendaire des deux côtés : la seconde carte se libère.
    const oldB = await giveProfile(await anonymous(), 'salon3');
    const newB = await giveProfile(await kept('salon4'), 'salon4');
    await use(oldB, codes[1]);
    await use(newB, codes[2]);
    r = await claim(newB.client, (await issue(oldB.id)).code);
    await newB.client.rpc('my_code_claims');
    check(
      'reçue des deux côtés : un seul exemplaire',
      r.pseudo === oldB.pseudo &&
        psql(
          `select string_agg(serial::text, ',') from public.vignette_copies where vignette_id = '${legend}' and user_id = '${newB.id}'`,
        ) === '10',
      JSON.stringify(r),
    );
    const other = await giveProfile(await kept('salon5'), 'salon5');
    const freed = await use(other, codes[1]);
    check(
      "l'autre carte est bonne pour quelqu'un d'autre",
      freed?.result === 'added' && freed?.code?.serial === 9,
      freed?.error,
    );
  } else {
    console.log("  sauté : la base n'a pas encore les événements");
  }

  // ── 8 ter. Les échanges ──────────────────────────────────────────────
  section('8 ter. Les échanges');
  if (psql("select to_regclass('public.vignette_trades') is not null") === 't') {
    await openCollection();
    await admin.from('app_config').update({ trades_enabled: true }).eq('id', 1);
    const s = await publishedSeries('Échanges', 4);
    const give = async (account, v, n = 1) => {
      for (let i = 0; i < n; i += 1) {
        await insert('vignette_copies', { vignette_id: v, user_id: account.id, source: 'gift' });
      }
    };
    const mutual = async (a, b) =>
      insert('account_follows', [
        { follower_id: a.id, followed_id: b.id, status: 'accepted', accepted_at: now },
        { follower_id: b.id, followed_id: a.id, status: 'accepted', accepted_at: now },
      ]);
    const propose = async (from, to, g, w) => {
      const { data, error } = await from.client.rpc('propose_trade', {
        p_to: to.id,
        p_give: g,
        p_get: w,
      });
      const id = data?.trade?.id;
      if (!id) throw new Error(`proposition : ${data?.error ?? error?.message}`);
      return id;
    };
    const tradeOf = (id) => one(admin.from('vignette_trades').select('*').eq('id', id).single());

    const lost = await giveProfile(await anonymous(), 'troc1');
    const redoT = await giveProfile(await kept('troc2'), 'troc2');
    const mate = await giveProfile(await kept('troc3'), 'troc3');
    const foe = await giveProfile(await kept('troc4'), 'troc4');
    await mutual(redoT, mate);
    await mutual(redoT, foe);
    await give(redoT, s[0], 4);
    await give(redoT, s[2], 1);
    await give(mate, s[1], 3);
    await give(foe, s[1], 2);
    // Une vignette que l'équipe lui a retirée.
    psql(
      `update public.vignette_copies set revoked_at = now() where user_id = '${redoT.id}' and vignette_id = '${s[2]}'`,
    );

    const doneId = await propose(redoT, mate, s[0], s[1]);
    const accepted = (await mate.client.rpc('answer_trade', { p_trade: doneId, p_accept: true }))
      .data;
    check(
      '(témoin : un échange se fait)',
      (await tradeOf(doneId)).status === 'done',
      accepted?.error,
    );
    // Deux propositions encore ouvertes : l'une à un ami, l'autre venue d'un
    // compte que l'ancien profil avait bloqué.
    await give(mate, s[3], 2);
    const openId = await propose(redoT, mate, s[0], s[3]);
    const foeId = await propose(foe, redoT, s[1], s[0]);
    const before = psql(
      `select string_agg(id::text, ',' order by id) from public.vignette_copies where user_id = '${redoT.id}'`,
    );
    await insert('account_blocks', { blocker_id: lost.id, blocked_id: foe.id });
    // L'ancien profil gagne « premier abonné » pendant la fusion, en recevant
    // les abonnés du refait, qui a déjà la capsule de ce succès. Il reçoit
    // avec elle celle de la semaine, que le refait a déjà aussi.
    await insert('bento_comments', [
      { bento_id: friendBento.id, author_id: lost.id, body: 'Cette semaine' },
      { bento_id: friendBento.id, author_id: redoT.id, body: 'Cette semaine aussi' },
    ]);
    const capsuleIds = (origin) =>
      psql(
        `select coalesce(string_agg(id::text, ',' order by id), '') from public.capsules where user_id = '${redoT.id}' and origin = '${origin}'`,
      );
    const weekBefore = capsuleIds('week');
    const earnedBefore = capsuleIds('achievement').split(',');
    check(
      '(témoin : le profil refait a sa capsule de la semaine et celles de ses succès)',
      weekBefore.length === 36 && earnedBefore[0].length === 36,
      `${weekBefore} ; ${earnedBefore.length}`,
    );

    r = await claim(redoT.client, (await issue(lost.id)).code);
    check('le compte revient', r.pseudo === lost.pseudo && r.merged === true, JSON.stringify(r));
    const afterCopies = psql(
      `select string_agg(id::text, ',' order by id) from public.vignette_copies where user_id = '${redoT.id}'`,
    );
    check(
      'ses vignettes sont toujours à lui, la retirée comprise',
      before.split(',').length === 5 && afterCopies === before,
      `${before.split(',').length} avant, ${afterCopies.split(',').length} après`,
    );
    check(
      'ses capsules aussi, sans en gagner une seconde pour la même chose',
      capsuleIds('week') === weekBefore &&
        earnedBefore.every((id) => capsuleIds('achievement').includes(id)),
      capsuleIds('week'),
    );
    const done = await tradeOf(doneId);
    check(
      "l'échange fait garde ses deux noms",
      done.status === 'done' && done.from_user === redoT.id && done.to_user === mate.id,
      JSON.stringify(done),
    );
    check(
      "l'histoire des exemplaires aussi",
      psql(
        `select count(*) from public.vignette_copy_moves where trade_id = '${doneId}' and '${redoT.id}' in (from_user, to_user) and '${mate.id}' in (from_user, to_user)`,
      ) === '2',
    );
    check(
      "l'échange compte toujours dans sa journée",
      psql(`select public.trades_done_today('${redoT.id}')`) === '1',
    );
    const seen = (await mate.client.rpc('my_trade', { p_trade: openId })).data;
    check(
      'sa proposition reste ouverte, sous le pseudo retrouvé',
      seen?.status === 'open' && seen?.other?.pseudo === lost.pseudo,
      JSON.stringify(seen?.other),
    );
    const foeTrade = await tradeOf(foeId);
    check(
      "celle d'un compte bloqué se ferme",
      foeTrade.status === 'cancelled' || foeTrade.status === 'refused',
      foeTrade.status,
    );
    const voided = await admin.rpc('admin_void_trade', {
      p_trade: doneId,
      p_reason: 'Recette',
      p_admin: 'recette@local',
    });
    check(
      "l'équipe peut encore annuler l'échange fait",
      voided.error === null && (await tradeOf(doneId)).status === 'voided',
      voided.error?.message,
    );

    // L'échange coupé par l'équipe ne se rend pas en récupérant un compte.
    const lostBan = await giveProfile(await anonymous(), 'troc5');
    const banned = await giveProfile(await kept('troc6'), 'troc6');
    await admin.rpc('admin_set_trade_ban', {
      p_user: banned.id,
      p_on: true,
      p_reason: 'Recette',
      p_admin: 'recette@local',
    });
    r = await claim(banned.client, (await issue(lostBan.id)).code);
    check(
      "l'échange coupé le reste",
      r.pseudo === lostBan.pseudo &&
        psql(`select reason from public.vignette_trade_bans where user_id = '${banned.id}'`) ===
          'Recette',
      JSON.stringify(r),
    );
  } else {
    console.log("  sauté : la base n'a pas encore les échanges");
  }

  // ── 9. Deux appels simultanés ────────────────────────────────────────
  section('9. Deux appels simultanés');
  const old9 = await giveProfile(await anonymous(), 'course');
  const code9 = (await issue(old9.id)).code;
  const [a9, b9] = [await kept('course1'), await kept('course2')];
  const both = await Promise.all([claim(a9.client, code9), claim(b9.client, code9)]);
  check(
    'un seul sert',
    both.filter((x) => x.pseudo === old9.pseudo).length === 1 &&
      both.filter((x) => x.error === 'guest_code_invalid').length === 1,
    JSON.stringify(both),
  );

  // ── 10. Les pages web, et les push ───────────────────────────────────
  section('10. Les pages web, et les push');
  const received = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      received.push({ url: request.url, body });
      response.end('{}');
    });
  });
  await new Promise((resolve) => server.listen(0, '0.0.0.0', resolve));
  const base = `http://host.docker.internal:${server.address().port}`;
  const secrets = [
    'landing_base_url',
    'landing_revalidate_token',
    'push_webhook_url',
    'push_webhook_token',
  ];
  const settle = async () => {
    let count = -1;
    let stable = Date.now();
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline && Date.now() - stable < 2000) {
      if (received.length !== count) {
        count = received.length;
        stable = Date.now();
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };
  psql(
    `select vault.create_secret(${quote(base)}, n) from unnest(array['landing_base_url', 'push_webhook_url']) n`,
  );
  psql(
    `select vault.create_secret('recette', n) from unnest(array['landing_revalidate_token', 'push_webhook_token']) n`,
  );
  try {
    const old10 = await giveProfile(await anonymous(), 'web1');
    const redo10 = await giveProfile(await kept('web2'), 'web2');
    await giveBento(old10.id);
    await giveBento(redo10.id);
    // Un succès gagné hier par le profil refait : il a déjà eu son push.
    await admin
      .from('account_achievements')
      .upsert(
        { user_id: redo10.id, key: 'first_follower', unlocked_at: now },
        { onConflict: 'user_id,key', ignoreDuplicates: true },
      );
    await settle();
    check(
      '(témoin : un succès neuf envoie bien un push)',
      received.some((q) => q.url === '/api/push' && q.body.includes('first_follower')),
    );
    const code10 = (await issue(old10.id)).code;
    const from = received.length;
    await claim(redo10.client, code10);
    await settle();
    const after = received.slice(from);
    const paths = after
      .filter((q) => q.url === '/api/revalidate')
      .flatMap((q) => JSON.parse(q.body).paths ?? []);
    const [o, n] = [old10.pseudo.toLowerCase(), redo10.pseudo.toLowerCase()];
    const wanted = [
      `/u/${o}`,
      `/u/${o}/mon-bento`,
      `/u/${o}/mon-bento-2`,
      `/u/${n}`,
      `/u/${n}/mon-bento`,
      '/sitemap.xml',
    ];
    check(
      'les pages des deux pseudos sont revalidées',
      wanted.every((w) => paths.includes(w)),
      [...new Set(paths)].join(' '),
    );
    check(
      'aucun push de succès',
      !after.some((q) => q.url === '/api/push' && q.body.includes('achievement')),
      after
        .filter((q) => q.url === '/api/push')
        .map((q) => q.body)
        .join(' '),
    );
  } finally {
    psql(`delete from vault.secrets where name in (${secrets.map(quote).join(', ')})`);
    server.close();
  }
}

async function cleanup() {
  const ids = [...created];
  if (configBefore) {
    const { id, updated_at: _, ...config } = configBefore;
    await admin.from('app_config').update(config).eq('id', id);
  }
  for (const id of seriesIds) {
    if (psql("select to_regclass('public.vignette_code_claims') is not null") === 't') {
      psql(
        `delete from public.vignette_code_claims k using public.vignette_codes c, public.vignettes v where k.code_id = c.id and v.id = c.vignette_id and v.series_id = '${id}'`,
      );
      psql(
        `delete from public.vignette_codes c using public.vignettes v where v.id = c.vignette_id and v.series_id = '${id}'`,
      );
    }
    if (psql("select to_regclass('public.vignette_card_lots') is not null") === 't') {
      psql(
        `delete from public.vignette_card_lots l using public.vignettes v where v.id = l.vignette_id and v.series_id = '${id}'`,
      );
    }
  }
  await admin.from('reports').delete().in('reporter_id', ids);
  await admin.from('capsules').delete().in('user_id', ids);
  await admin.from('vignette_copies').delete().in('user_id', ids);
  await admin.from('users').delete().in('id', ids);
  for (const id of seriesIds) await admin.from('vignette_series').delete().eq('id', id);
  if (items.length) await admin.from('items').delete().in('id', items);
  if (editions.length) await admin.from('editions').delete().in('id', editions);
  for (const id of patterns) psql(`delete from public.blocked_pseudo_patterns where id = '${id}'`);
  for (const id of created) await admin.auth.admin.deleteUser(id);
  const left = psql(`select count(*) from public.users where pseudo ilike 'c50%${tag}'`);
  if (left !== '0') {
    failures += 1;
    console.error(`\nMénage incomplet : ${left} profil(s) de recette restent.`);
  }
}

try {
  await main();
} catch (error) {
  failures += 1;
  console.error(`\nInterrompu : ${error.stack ?? error.message}`);
} finally {
  await cleanup();
}

console.log(`\n${failures === 0 ? 'Aucun échec.' : `${failures} échec(s).`}`);
process.exit(failures === 0 ? 0 : 1);
