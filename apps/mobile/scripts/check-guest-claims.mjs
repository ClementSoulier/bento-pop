/* eslint-env node */
/**
 * Contrôles « réclamer un profil invité, et le tampon d'invité », chantier
 * 35, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes : ce qu'il garde vit
 * dans les fonctions, les droits et les règles de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> \
 *   node scripts/check-guest-claims.mjs
 *
 * `DB_CONTAINER`, facultatif, ouvre le contrôle 13 : la revalidation des
 * pages web, lue dans la file de `pg_net` par `docker exec … psql`. Sans lui,
 * le contrôle est sauté, et le dit.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée,
 * comptes, profils, bentos et éditions, est retiré à la fin, même après un
 * échec.
 *
 * Ce que ces contrôles gardent, §6 et §7.1 de la spécification :
 *
 *    1. le tampon : posé d'office sur un profil invité, lisible par tous,
 *       fermé aux clients (D6, D15, D17) ;
 *    2. aucun accès client aux codes ni aux essais, ni aux fonctions du
 *       back-office (D9, D13) ;
 *    3. tirer un code : la forme, l'empreinte seule, un seul vivant, un
 *       profil invité seulement (D9) ;
 *    4. l'aperçu : il ne consomme rien, lit le code comme on le tape, et
 *       refuse d'une seule voix (D12) ;
 *    5. le plafond de 10 essais ratés par heure (D13) ;
 *    6. le compte gardé exigé, et les CGU sans profil (D3, D11) ;
 *    7. réclamer sans profil : l'identifiant change et tout suit (D10) ;
 *    8. réclamer avec un profil : la fusion (D2, D14) ;
 *    9. l'édition en double, qui refuse sans rien bouger (D14) ;
 *   10. un code ne sert qu'une fois, même par deux appels simultanés ;
 *   11. l'interrupteur (D27) ;
 *   12. supprimer un compte réclamé, et un profil invité qui a un code ;
 *   13. la revalidation des pages web (§6.6), avec `DB_CONTAINER`.
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createClient } from '@supabase/supabase-js';

const TARGET = process.env.TARGET;
const ANON_KEY = process.env.ANON_KEY;
const SERVICE_KEY = process.env.SERVICE_KEY;
const DB_CONTAINER = process.env.DB_CONTAINER;

if (!TARGET || !ANON_KEY || !SERVICE_KEY) {
  console.error('TARGET, ANON_KEY et SERVICE_KEY sont requis. Voir le docblock.');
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
/** Le lecteur du web : la clé anonyme, sans session, comme la landing. */
const web = anonClient();

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};
const section = (title) => console.log(`\n${title}`);

const tag = Math.random().toString(36).slice(2, 7);
/** Les comptes d'authentification créés. */
const created = new Set();
/** Les profils créés, membres ou invités, par identifiant. */
const profiles = new Set();
const editions = [];

/** Un compte anonyme neuf, comme au premier lancement de l'app. */
async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

/**
 * Garder son compte : l'adresse rattachée au compte anonyme, confirmée, comme
 * au bout de `keep.tsx` (chantier 28). L'identifiant ne change pas. Posée à la
 * clé de service pour ne pas dépendre de Mailpit, que `check-account.mjs`
 * contrôle déjà.
 */
async function keep(account, name) {
  const email = `c35-${name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, { email, email_confirm: true });
  if (error) throw new Error(`garder ${name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

const kept = async (name) => keep(await anonymous(), name);

/** Un profil, comme après la première publication : pseudo et règles. */
async function giveProfile(account, name) {
  const pseudo = `c35${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${name} : ${error.message}`);
  profiles.add(account.id);
  return { ...account, pseudo };
}

/** Un profil invité, comme le crée le back-office : sans compte, sans CGU. */
async function editorial(name, extra = {}) {
  const pseudo = `c35${name}${tag}`.slice(0, 20);
  const { data, error } = await admin
    .from('users')
    .insert({ pseudo, display_name: `Invité ${name}`, kind: 'editorial', ...extra })
    .select('id, pseudo, guest_badge_at')
    .single();
  if (error) throw new Error(`invité ${name} : ${error.message}`);
  profiles.add(data.id);
  return data;
}

async function giveBento(userId, { slug = 'mon-bento', primary = true, published = true, edition = null } = {}) {
  const { data, error } = await admin
    .from('bentos')
    .insert({
      user_id: userId,
      slug,
      is_primary: primary,
      published_at: published ? new Date(Date.now() - 86_400_000).toISOString() : null,
      edition_id: edition,
    })
    .select('id, published_at')
    .single();
  if (error) throw new Error(`bento ${slug} : ${error.message}`);
  return data;
}

async function insert(table, rows) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw new Error(`${table} : ${error.message}`);
}

/** Les succès : les déclencheurs en posent déjà, on complète sans doublon. */
async function grant(userId, key) {
  const { error } = await admin
    .from('account_achievements')
    .upsert({ user_id: userId, key, unlocked_at: new Date().toISOString() }, { onConflict: 'user_id,key', ignoreDuplicates: true });
  if (error) throw new Error(`succès : ${error.message}`);
}
const keysOf = async (userId) =>
  (await one(admin.from('account_achievements').select('key').eq('user_id', userId))).map((a) => a.key).sort();

const issue = async (userId) => {
  const { data, error } = await admin.rpc('admin_issue_guest_code', { p_user: userId, p_admin: 'recette@local' });
  return { code: data, error: error?.message ?? null };
};
const preview = async (client, code) => {
  const { data, error } = await client.rpc('preview_guest_claim', { p_code: code });
  return error ? { error: `levée : ${error.message}` } : data;
};
const claim = async (client, code, terms = new Date().toISOString()) => {
  const { data, error } = await client.rpc('claim_guest_profile', {
    p_code: code,
    ...(terms ? { p_terms_accepted_at: terms } : {}),
  });
  return error ? { error: `levée : ${error.message}` } : data;
};

const one = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
};
const userRow = (id) =>
  one(admin.from('users').select('*').eq('id', id).maybeSingle());
const codesOf = (userId) =>
  one(admin.from('guest_claim_codes').select('*').eq('user_id', userId).order('id'));

/** Lit la base par `psql` dans le conteneur ; seulement avec `DB_CONTAINER`. */
function psql(sql) {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql], {
    encoding: 'utf8',
  }).trim();
}

async function main() {
  // ── 1. Le tampon ─────────────────────────────────────────────────────
  section('1. Le tampon');
  const g0 = await editorial('badge');
  check('un profil invité naît avec son tampon', g0.guest_badge_at !== null);
  const g0b = await editorial('sansbadge', { guest_badge_at: null });
  check('même quand le créateur ne le pose pas', g0b.guest_badge_at !== null);
  const m0 = await giveProfile(await kept('membre0'), 'membre0');
  const m0row = await userRow(m0.id);
  check('un membre naît sans tampon', m0row.guest_badge_at === null);

  const listed = await one(web.from('users').select('id, pseudo').not('guest_badge_at', 'is', null));
  check('la liste des comptes à tampon se lit à la clé anonyme',
    listed.some((r) => r.id === g0.id) && !listed.some((r) => r.id === m0.id));

  let r = await m0.client.from('users').update({ guest_badge_at: new Date().toISOString() }).eq('id', m0.id).select('id');
  check('un membre ne se pose pas le tampon', r.error !== null || (r.data ?? []).length === 0, r.error?.message ?? 'accepté');
  r = await m0.client.from('users').update({ claimed_at: new Date().toISOString() }).eq('id', m0.id).select('id');
  check('ni la date de réclamation', r.error !== null || (r.data ?? []).length === 0, r.error?.message ?? 'accepté');
  check('rien n\'a changé', (await userRow(m0.id)).guest_badge_at === null && (await userRow(m0.id)).claimed_at === null);

  // ── 2. Aucun accès client ────────────────────────────────────────────
  section('2. Aucun accès client');
  for (const table of ['guest_claim_codes', 'guest_claim_attempts']) {
    const asWeb = await web.from(table).select('*').limit(1);
    const asMember = await m0.client.from(table).select('*').limit(1);
    check(`${table} fermée à la clé anonyme et à un compte`,
      asWeb.error !== null && asMember.error !== null,
      `${asWeb.error?.code ?? 'lu'} / ${asMember.error?.code ?? 'lu'}`);
  }
  r = await m0.client.from('guest_claim_codes').insert({ user_id: g0.id, pseudo: 'x', code_hash: '\\x00', created_by: 'x', expires_at: new Date().toISOString() });
  check('aucun compte n\'insère de code', r.error !== null, r.error?.code ?? 'accepté');
  r = await m0.client.rpc('admin_issue_guest_code', { p_user: g0.id, p_admin: 'pirate' });
  check('un compte ne tire pas de code', r.error !== null, r.error?.message ?? 'accepté');
  r = await m0.client.rpc('admin_revoke_guest_code', { p_user: g0.id });
  check('ni n\'en révoque', r.error !== null, r.error?.message ?? 'accepté');
  r = await web.rpc('preview_guest_claim', { p_code: 'AAAA-AAAA' });
  check('l\'aperçu exige une session', r.error !== null, r.error?.message ?? 'accepté');
  r = await web.rpc('claim_guest_profile', { p_code: 'AAAA-AAAA' });
  check('la réclamation aussi', r.error !== null, r.error?.message ?? 'accepté');
  for (const fn of ['guest_code_hash', 'guest_claim_too_many', 'revalidate_landing_paths']) {
    const args = fn === 'guest_code_hash' ? { p_code: 'x' } : fn === 'guest_claim_too_many' ? { p_user: m0.id } : { p_paths: [] };
    r = await m0.client.rpc(fn, args);
    check(`${fn} n'est pas ouverte aux clients`, r.error !== null, r.error?.message ?? 'accepté');
  }

  // ── 3. Tirer un code ─────────────────────────────────────────────────
  section('3. Tirer un code');
  const first = await issue(g0.id);
  check('un code de la forme XXXX-XXXX, en base 32 de Crockford',
    /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(first.code ?? ''), first.code ?? first.error);
  let codes = await codesOf(g0.id);
  check('un seul code rangé, échéance à 30 jours',
    codes.length === 1 && Math.abs(new Date(codes[0].expires_at) - Date.now() - 30 * 86_400_000) < 120_000);
  const raw = first.code.replace('-', '');
  check('seule l\'empreinte est rangée',
    !JSON.stringify(codes[0]).includes(raw) && typeof codes[0].code_hash === 'string' && codes[0].code_hash.length > 40);
  check('avec l\'admin qui l\'a tiré', codes[0].created_by === 'recette@local');
  const second = await issue(g0.id);
  codes = await codesOf(g0.id);
  check('en tirer un autre révoque le premier',
    codes.length === 2 && codes[0].revoked_at !== null && codes[1].revoked_at === null && second.code !== first.code);
  r = await issue(m0.id);
  // Un membre sans adresse en a un depuis le chantier 50, cf.
  // `check-account-recovery.mjs`.
  check('un membre gardé n\'a pas de code', r.error === 'guest_profile_kept', r.error ?? 'accepté');
  r = await issue('00000000-0000-4000-8000-000000000000');
  check('un profil inconnu non plus', r.error === 'guest_profile_not_found', r.error ?? 'accepté');
  const { data: revokedCount } = await admin.rpc('admin_revoke_guest_code', { p_user: g0.id });
  check('révoquer rend le nombre révoqué', revokedCount === 1, String(revokedCount));

  // ── 4. L'aperçu ──────────────────────────────────────────────────────
  section('4. L\'aperçu');
  const g4 = await editorial('apercu');
  const b4 = await giveBento(g4.id, { slug: 'le-bento' });
  const c4 = (await issue(g4.id)).code;
  const a4 = await anonymous();
  let p = await preview(a4.client, c4);
  check('un compte anonyme voit l\'aperçu',
    p?.pseudo === g4.pseudo && p.bento_id === b4.id && p.bento_slug === 'le-bento' && p.has_profile === false && p.guest_badge === true,
    JSON.stringify(p));
  p = await preview(a4.client, c4);
  check('l\'aperçu ne consomme rien', p?.pseudo === g4.pseudo && (await codesOf(g4.id))[0].used_at === null);
  const sloppy = ` ${c4.toLowerCase().replace('-', ' ').replace(/0/g, 'o').replace(/1/g, 'l')} `;
  p = await preview(a4.client, sloppy);
  check('le code se lit comme on le tape : casse, espaces, O pour 0, L pour 1', p?.pseudo === g4.pseudo, sloppy);
  p = await preview(m0.client, c4);
  check('un membre apprend que ce sera une fusion', p?.has_profile === true);

  const gExp = await editorial('echu');
  const cExp = (await issue(gExp.id)).code;
  await admin.from('guest_claim_codes').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('user_id', gExp.id);
  const gRev = await editorial('revoque');
  const cRev = (await issue(gRev.id)).code;
  await admin.rpc('admin_revoke_guest_code', { p_user: gRev.id });
  const a4b = await anonymous();
  const refusals = [];
  for (const [label, code] of [['inconnu', 'ZZZZ-ZZZZ'], ['échu', cExp], ['révoqué', cRev], ['vide', '']]) {
    refusals.push([label, await preview(a4b.client, code)]);
  }
  check('inconnu, échu, révoqué ou vide : la même erreur',
    refusals.every(([, v]) => v?.error === 'guest_code_invalid'),
    refusals.map(([l, v]) => `${l}=${v?.error}`).join(', '));

  // ── 5. Le plafond ────────────────────────────────────────────────────
  section('5. Le plafond');
  const a5 = await anonymous();
  for (let i = 0; i < 10; i += 1) await preview(a5.client, `XXXX-XX${String(i).padStart(2, '0')}`);
  p = await preview(a5.client, c4);
  check('le onzième essai de l\'heure est refusé, bon code compris', p?.error === 'guest_claim_rate_limited', JSON.stringify(p));
  p = await preview(a4.client, c4);
  check('un autre compte n\'est pas touché', p?.pseudo === g4.pseudo);
  const a5b = await anonymous();
  for (let i = 0; i < 9; i += 1) await preview(a5b.client, `YYYY-YY${String(i).padStart(2, '0')}`);
  p = await preview(a5b.client, c4);
  check('neuf essais ratés laissent passer le bon code', p?.pseudo === g4.pseudo, JSON.stringify(p));
  for (let i = 0; i < 6; i += 1) await preview(a5b.client, c4);
  p = await preview(a5b.client, c4);
  check('un bon code ne compte pas comme un essai raté', p?.pseudo === g4.pseudo, JSON.stringify(p));
  // La politique de confidentialité promet que les essais de plus d'un jour
  // s'effacent : ceux de tous les comptes, pas seulement de qui réessaie.
  const old = await anonymous();
  await insert('guest_claim_attempts', { user_id: old.id, at: new Date(Date.now() - 2 * 86_400_000).toISOString() });
  await preview(a4.client, 'QQQQ-QQQQ');
  const stale = await one(admin.from('guest_claim_attempts').select('at').eq('user_id', old.id));
  check('les essais de plus d\'un jour s\'effacent, ceux de tous les comptes', stale.length === 0, String(stale.length));

  // ── 6. Compte gardé et CGU ───────────────────────────────────────────
  section('6. Compte gardé et CGU');
  r = await claim(a4.client, c4);
  check('un compte anonyme ne réclame pas', r?.error === 'guest_claim_needs_kept_account', JSON.stringify(r));
  check('et le code reste vivant', (await codesOf(g4.id))[0].used_at === null);
  await keep(a4, 'a4');
  r = await claim(a4.client, c4, null);
  check('sans profil, les CGU sont exigées', r?.error === 'guest_claim_needs_terms', JSON.stringify(r));
  check('et le code reste vivant', (await codesOf(g4.id))[0].used_at === null);

  // ── 7. Réclamer sans profil ──────────────────────────────────────────
  section('7. Réclamer sans profil');
  const g7 = await editorial('reclame');
  await insert('pseudo_history', { pseudo: `c35ancien${tag}`, user_id: g7.id });
  const b7a = await giveBento(g7.id, { slug: 'mon-bento' });
  const b7b = await giveBento(g7.id, { slug: 'secondaire', primary: false });
  const fan = await giveProfile(await kept('fan'), 'fan');
  const waiting = await giveProfile(await kept('attente'), 'attente');
  await insert('account_follows', [
    { follower_id: fan.id, followed_id: g7.id, status: 'accepted', accepted_at: new Date().toISOString() },
    { follower_id: waiting.id, followed_id: g7.id, status: 'pending' },
  ]);
  await insert('bento_likes', { bento_id: b7a.id, user_id: fan.id });
  await insert('bento_comments', { bento_id: b7a.id, author_id: fan.id, body: 'Superbe', status: 'visible' });
  await grant(g7.id, 'first_follower');
  const keys7 = await keysOf(g7.id);
  await insert('account_links', { user_id: g7.id, instagram: `c35${tag}` });
  const claimer = await kept('claimer');
  // Un cœur posé avant de réclamer, sur un bento qui va devenir le sien.
  await insert('bento_likes', { bento_id: b7a.id, user_id: claimer.id });
  const c7 = (await issue(g7.id)).code;
  const terms = new Date(Date.now() - 5000).toISOString();
  r = await claim(claimer.client, c7, terms);
  check('la réclamation rend le pseudo, sans fusion', r?.pseudo === g7.pseudo && r?.merged === false, JSON.stringify(r));
  profiles.add(claimer.id);

  const after = await userRow(claimer.id);
  check('le profil invité a pris l\'identifiant du compte', after?.pseudo === g7.pseudo);
  check('l\'ancien identifiant n\'existe plus', (await userRow(g7.id)) === null);
  check('membre, CGU datées, réclamé, tampon gardé',
    after.kind === 'member' && after.terms_accepted_at !== null && Math.abs(new Date(after.terms_accepted_at) - new Date(terms)) < 1000
      && after.claimed_at !== null && after.guest_badge_at === g7.guest_badge_at,
    `${after.kind} ${after.terms_accepted_at} ${after.claimed_at} ${after.guest_badge_at}`);
  const bentos7 = await one(admin.from('bentos').select('id, user_id, slug, is_primary, published_at').in('id', [b7a.id, b7b.id]).order('slug'));
  check('les deux bentos ont suivi, slugs et principal gardés',
    bentos7.length === 2 && bentos7.every((b) => b.user_id === claimer.id)
      && bentos7.find((b) => b.id === b7a.id)?.is_primary === true && bentos7.find((b) => b.id === b7a.id)?.slug === 'mon-bento');
  check('sans changer leur date de publication', bentos7.find((b) => b.id === b7a.id)?.published_at === b7a.published_at);
  const follows7 = await one(admin.from('account_follows').select('follower_id, status').eq('followed_id', claimer.id).order('status'));
  check('les abonnés ont suivi, la demande en attente aussi',
    follows7.length === 2 && follows7.some((f) => f.follower_id === fan.id && f.status === 'accepted')
      && follows7.some((f) => f.follower_id === waiting.id && f.status === 'pending'));
  const likes7 = await one(admin.from('bento_likes').select('user_id').eq('bento_id', b7a.id));
  check('le cœur du fan reste, le sien est effacé',
    likes7.length === 1 && likes7[0].user_id === fan.id, likes7.map((l) => l.user_id).join(','));
  const comments7 = await one(admin.from('bento_comments').select('id').eq('bento_id', b7a.id));
  check('le commentaire reste', comments7.length === 1);
  const after7Keys = await keysOf(claimer.id);
  check('les succès ont suivi', keys7.length > 0 && keys7.every((k) => after7Keys.includes(k)), `${keys7} → ${after7Keys}`);
  check('les liens sociaux ont suivi',
    (await one(admin.from('account_links').select('instagram').eq('user_id', claimer.id)))[0]?.instagram === `c35${tag}`);
  const { data: oldResolved } = await web.rpc('resolve_pseudo', { p_pseudo: `c35ancien${tag}` });
  check('son ancien pseudo mène toujours à lui', oldResolved === g7.pseudo, String(oldResolved));
  const code7 = (await codesOf(claimer.id))[0];
  check('le code est servi, par lui', code7?.used_at !== null && code7?.used_by === claimer.id);
  p = await preview(claimer.client, c7);
  check('un code servi ne s\'ouvre plus', p?.error === 'guest_code_invalid', JSON.stringify(p));
  const { error: nameError } = await claimer.client.rpc('set_display_name', { p_display_name: 'Mon vrai nom' });
  check('les règles de la base le reconnaissent : il modifie son profil',
    nameError === null && (await userRow(claimer.id)).display_name === 'Mon vrai nom', nameError?.message);
  const feed7 = await one(web.from('bentos').select('id, users:user_id ( pseudo, kind )').eq('id', b7a.id));
  check('le web lit le bento sous son compte, sans l\'étiquette', feed7[0]?.users?.pseudo === g7.pseudo && feed7[0]?.users?.kind === 'member');

  // ── 8. Réclamer avec un profil : la fusion ───────────────────────────
  section('8. La fusion');
  const m8 = await giveProfile(await kept('membre8'), 'membre8');
  const own8 = await giveBento(m8.id, { slug: 'mon-bento' });
  const g8 = await editorial('fusion');
  await insert('pseudo_history', { pseudo: `c35vieux${tag}`, user_id: g8.id });
  const g8a = await giveBento(g8.id, { slug: 'mon-bento' });
  const g8b = await giveBento(g8.id, { slug: 'top-2024', primary: false });
  const both = await giveProfile(await kept('deux'), 'deux');
  const upgrade = await giveProfile(await kept('mieux'), 'mieux');
  const blocked = await giveProfile(await kept('bloque'), 'bloque');
  const now = new Date().toISOString();
  await insert('account_follows', [
    { follower_id: m8.id, followed_id: g8.id, status: 'accepted', accepted_at: now },
    { follower_id: both.id, followed_id: g8.id, status: 'accepted', accepted_at: now },
    { follower_id: both.id, followed_id: m8.id, status: 'accepted', accepted_at: now },
    { follower_id: upgrade.id, followed_id: g8.id, status: 'accepted', accepted_at: now },
    { follower_id: upgrade.id, followed_id: m8.id, status: 'pending' },
    { follower_id: blocked.id, followed_id: g8.id, status: 'accepted', accepted_at: now },
  ]);
  await insert('account_blocks', { blocker_id: m8.id, blocked_id: blocked.id });
  await insert('bento_likes', [
    { bento_id: g8a.id, user_id: m8.id },
    { bento_id: g8a.id, user_id: both.id },
  ]);
  await grant(g8.id, 'first_follower');
  await grant(m8.id, 'first_bento');
  const union8 = [...new Set([...(await keysOf(g8.id)), ...(await keysOf(m8.id))])].sort();
  await insert('account_links', { user_id: g8.id, tiktok: `c35${tag}` });
  const c8 = (await issue(g8.id)).code;
  r = await claim(m8.client, c8, null);
  check('la fusion rend son pseudo à lui', r?.pseudo === m8.pseudo && r?.merged === true, JSON.stringify(r));

  check('le profil invité a disparu', (await userRow(g8.id)) === null);
  const deletion = await one(admin.from('user_deletions').select('*').eq('deleted_user_id', g8.id));
  check('et le registre le dit', deletion.length === 1 && deletion[0].kind === 'editorial'
    && deletion[0].reason === 'Fusionné avec un compte' && deletion[0].deleted_by === 'reclamation');
  const bentos8 = await one(admin.from('bentos').select('id, slug, is_primary, user_id').eq('user_id', m8.id).order('slug'));
  const bySlug = Object.fromEntries(bentos8.map((b) => [b.slug, b]));
  check('il garde son principal', bySlug['mon-bento']?.id === own8.id && bySlug['mon-bento']?.is_primary === true);
  check('le bento invité au slug déjà pris devient « mon-bento-2 », secondaire',
    bySlug['mon-bento-2']?.id === g8a.id && bySlug['mon-bento-2']?.is_primary === false, bentos8.map((b) => b.slug).join(','));
  check('l\'autre garde son slug', bySlug['top-2024']?.id === g8b.id && bySlug['top-2024']?.is_primary === false);
  check('un seul principal', bentos8.filter((b) => b.is_primary).length === 1);
  const follows8 = await one(admin.from('account_follows').select('follower_id, status').eq('followed_id', m8.id));
  const f8 = Object.fromEntries(follows8.map((f) => [f.follower_id, f.status]));
  check('jamais soi-même', !(m8.id in f8));
  check('un abonné des deux ne compte qu\'une fois', f8[both.id] === 'accepted'
    && follows8.filter((f) => f.follower_id === both.id).length === 1);
  check('un abonnement accepté l\'emporte sur une demande', f8[upgrade.id] === 'accepted');
  check('un compte qu\'il a bloqué ne devient pas son abonné', !(blocked.id in f8));
  const likes8 = await one(admin.from('bento_likes').select('user_id').eq('bento_id', g8a.id));
  check('son cœur sur le bento invité est effacé, l\'autre reste',
    likes8.length === 1 && likes8[0].user_id === both.id);
  const ach8 = await keysOf(m8.id);
  check('les succès sont réunis', union8.includes('first_follower') && union8.every((k) => ach8.includes(k)), `${union8} → ${ach8}`);
  check('à défaut des siens, les liens de l\'invité',
    (await one(admin.from('account_links').select('tiktok').eq('user_id', m8.id)))[0]?.tiktok === `c35${tag}`);
  const after8 = await userRow(m8.id);
  check('il garde son pseudo, prend le tampon et la date',
    after8.pseudo === m8.pseudo && after8.guest_badge_at !== null && after8.claimed_at !== null && after8.kind === 'member');
  for (const old of [g8.pseudo, `c35vieux${tag}`]) {
    const { data } = await web.rpc('resolve_pseudo', { p_pseudo: old });
    check(`« ${old} » mène à lui`, data === m8.pseudo, String(data));
  }
  const takeover = await giveProfile(await kept('voleur'), 'voleur');
  const { error: stealError } = await takeover.client.rpc('change_pseudo', { p_pseudo: g8.pseudo, p_keep_avatar: null });
  check('personne d\'autre ne prend le pseudo invité',
    /pris/.test(stealError?.message ?? '') && (await userRow(takeover.id)).pseudo === takeover.pseudo, stealError?.message ?? 'accepté');
  check('le code a disparu avec le profil invité', (await one(admin.from('guest_claim_codes').select('id').eq('pseudo', g8.pseudo))).length === 0);

  // ── 9. L'édition en double ───────────────────────────────────────────
  section('9. L\'édition en double');
  const editionId = (await one(admin.from('editions').insert({ slug: `c35-${tag}`, title: 'Recette 35' }).select('id').single())).id;
  editions.push(editionId);
  const m9 = await giveProfile(await kept('membre9'), 'membre9');
  await giveBento(m9.id, { slug: 'mon-bento' });
  await giveBento(m9.id, { slug: 'semaine', primary: false, edition: editionId });
  const g9 = await editorial('edition');
  const g9b = await giveBento(g9.id, { slug: 'semaine-invite', edition: editionId });
  const c9 = (await issue(g9.id)).code;
  r = await claim(m9.client, c9);
  check('une édition composée des deux côtés refuse la fusion', r?.error === 'guest_claim_edition_conflict', JSON.stringify(r));
  check('et rien n\'a bougé',
    (await userRow(g9.id)) !== null && (await codesOf(g9.id))[0].used_at === null
      && (await one(admin.from('bentos').select('user_id').eq('id', g9b.id)))[0].user_id === g9.id);

  // ── 10. Un code, une fois ────────────────────────────────────────────
  section('10. Un code, une fois');
  const g10 = await editorial('course');
  await giveBento(g10.id);
  const c10 = (await issue(g10.id)).code;
  const r1 = await kept('course1');
  const r2 = await kept('course2');
  const [x, y] = await Promise.all([claim(r1.client, c10), claim(r2.client, c10)]);
  const wins = [x, y].filter((v) => v?.pseudo === g10.pseudo).length;
  const losses = [x, y].filter((v) => v?.error === 'guest_code_invalid').length;
  check('deux réclamations simultanées : une seule passe', wins === 1 && losses === 1, `${JSON.stringify(x)} ${JSON.stringify(y)}`);
  profiles.add(r1.id);
  profiles.add(r2.id);

  // ── 11. L'interrupteur ───────────────────────────────────────────────
  section('11. L\'interrupteur');
  const g11 = await editorial('pause');
  const c11 = (await issue(g11.id)).code;
  const a11 = await kept('pause');
  await admin.from('app_config').update({ guest_claims_enabled: false }).eq('id', 1);
  try {
    p = await preview(a11.client, c11);
    r = await claim(a11.client, c11);
    check('éteint, l\'aperçu et la réclamation sont refusés',
      p?.error === 'guest_claims_disabled' && r?.error === 'guest_claims_disabled', `${JSON.stringify(p)} ${JSON.stringify(r)}`);
    const badges = await one(web.from('users').select('id').not('guest_badge_at', 'is', null).eq('id', g11.id));
    check('le tampon reste', badges.length === 1);
  } finally {
    await admin.from('app_config').update({ guest_claims_enabled: true }).eq('id', 1);
  }
  r = await claim(a11.client, c11);
  check('rallumé, la réclamation passe', r?.pseudo === g11.pseudo, JSON.stringify(r));
  profiles.add(a11.id);

  // ── 12. Supprimer ────────────────────────────────────────────────────
  section('12. Supprimer');
  const { error: delError } = await a11.client.rpc('delete_own_account');
  check('un compte réclamé se supprime comme un autre',
    delError === null && (await userRow(a11.id)) === null, delError?.message);
  const g12 = await editorial('supprime');
  await issue(g12.id);
  const { error: adminDelError } = await admin.rpc('admin_delete_user', {
    target_id: g12.id, reason: 'Recette 35', admin_email: 'recette@local',
  });
  check('un profil invité qui a un code se supprime, son code avec',
    adminDelError === null && (await one(admin.from('guest_claim_codes').select('id').eq('pseudo', g12.pseudo))).length === 0,
    adminDelError?.message);

  // ── 13. La revalidation des pages web ────────────────────────────────
  //
  // La landing est jouée par un petit serveur local, que la base joint par
  // `host.docker.internal` : la file de `pg_net` se vide trop vite pour s'y
  // lire. On attend les demandes qui arrivent, chemins compris.
  section('13. La revalidation des pages web');
  if (!DB_CONTAINER) {
    console.log('  saut  DB_CONTAINER absent');
  } else {
    const received = [];
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        received.push({ url: req.url, auth: req.headers.authorization, body });
        res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    psql(`select vault.create_secret('http://host.docker.internal:${port}', 'landing_base_url'), vault.create_secret('recette', 'landing_revalidate_token')`);
    const pathsAfter = async (from, wanted) => {
      const deadline = Date.now() + 8000;
      for (;;) {
        const paths = received.slice(from).flatMap((r) => {
          try { return JSON.parse(r.body).paths ?? []; } catch { return []; }
        });
        if (wanted.every((w) => paths.includes(w)) || Date.now() > deadline) return paths;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    };
    // Créer un bento publié revalide déjà ses pages, en différé : on attend
    // que plus rien n'arrive avant de réclamer, sans quoi ces demandes-là
    // passeraient pour celles de la réclamation.
    const settle = async () => {
      let count = -1;
      let stableSince = Date.now();
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        if (received.length !== count) {
          count = received.length;
          stableSince = Date.now();
        } else if (Date.now() - stableSince > 2000) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };
    try {
      const g13 = await editorial('web');
      await giveBento(g13.id, { slug: 'mon-bento' });
      const c13 = (await issue(g13.id)).code;
      const a13 = await kept('web');
      await settle();
      const from1 = received.length;
      r = await claim(a13.client, c13);
      profiles.add(a13.id);
      const gp1 = g13.pseudo.toLowerCase();
      const want1 = [`/u/${gp1}`, `/u/${gp1}/mon-bento`];
      const paths1 = await pathsAfter(from1, want1);
      check('sans profil, les pages de son pseudo sont revalidées', want1.every((w) => paths1.includes(w)), paths1.join(' '));
      check('avec le jeton de la landing', received.slice(from1).every((q) => q.auth === 'Bearer recette' && q.url === '/api/revalidate'));

      const m13 = await giveProfile(await kept('web2'), 'web2');
      await giveBento(m13.id, { slug: 'mon-bento' });
      const g13b = await editorial('webfus');
      await giveBento(g13b.id, { slug: 'mon-bento' });
      const c13b = (await issue(g13b.id)).code;
      await settle();
      const from2 = received.length;
      await claim(m13.client, c13b);
      const gp = g13b.pseudo.toLowerCase();
      const mp = m13.pseudo.toLowerCase();
      const want2 = [`/u/${gp}`, `/u/${gp}/mon-bento`, `/u/${mp}`, `/u/${mp}/mon-bento-2`, '/sitemap.xml'];
      const paths2 = await pathsAfter(from2, want2);
      check('en fusion, les pages des deux pseudos sont revalidées', want2.every((w) => paths2.includes(w)), paths2.join(' '));
    } finally {
      psql(`delete from vault.secrets where name in ('landing_base_url', 'landing_revalidate_token')`);
      server.close();
    }
  }
}

async function cleanup() {
  // Un compte de test peut avoir pris un profil invité sans qu'on l'ait
  // prévu, sous un défaut : son identifiant est celui de son compte.
  const ids = [...new Set([...profiles, ...created])];
  if (ids.length) {
    await admin.from('user_deletions').delete().in('deleted_user_id', ids);
    await admin.from('users').delete().in('id', ids);
  }
  if (editions.length) await admin.from('editions').delete().in('id', editions);
  for (const id of created) await admin.auth.admin.deleteUser(id);
  await admin.from('user_deletions').delete().like('reason', 'Recette 35%');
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
