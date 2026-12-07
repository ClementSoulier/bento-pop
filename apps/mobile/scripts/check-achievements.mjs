/**
 * Contrôles des succès, chantier 27, lot 1, puis chantier 42, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes : ce qu'il garde vit
 * dans les fonctions, les déclencheurs, les droits et les règles de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-achievements.mjs
 *
 * `DB_CONTAINER`, facultatif, ouvre les contrôles qui passent par `psql` :
 * le push, reçu par un petit serveur local que la base joint par
 * `host.docker.internal`, la tâche du matin et les contraintes. Sans lui,
 * ils sont sautés, et le script le dit.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec. Les gestes se posent à la clé de
 * service, datés : les déclencheurs les voient comme ceux de l'app.
 *
 * Ce que ces contrôles gardent, §2, §4, §5 et §8 de la spécification :
 *
 *    1. personne ne pose ni ne lit la table (D8, DoD 5) ;
 *    2. les bentos : premier, trois, le même item dix fois (D4, D9, DoD 1) ;
 *    3. les items proposés : un, cinq, dix validés, fusions comprises ;
 *    4. les abonnés : un, dix ;
 *    5. acquis pour toujours (D3, DoD 4) ;
 *    6. le rattrapage, aux dates des données (D16, DoD 3) ;
 *    7. la lecture publique (D2, D13) ;
 *    8. « Notifs » (D14, DoD 2) ;
 *    9. l'interrupteur (D18) ;
 *   10. un profil éditorial (D21) ;
 *   11. l'export, et supprimer son compte (D17) ;
 *   12. les versions publiées (D19, DoD 7).
 *
 * Puis ceux du 42, §6 et §14 de `docs/UX-42-SUCCES-VISIBLES.md` :
 *
 *   13. le catalogue, lu par tous, fermé au reste (§6.1) ;
 *   14. la clé immuable, le seuil figé, rien de supprimé (§6.1, DoD 5) ;
 *   15. la progression, pour soi seul (§6.2) ;
 *   16. Commentateur, sous les bentos des autres (D1) ;
 *   17. Habitué des éditions ;
 *   18. Ancien, au geste et le matin (D3) ;
 *   19. un succès créé, activé, accordé à tous, désactivé (D4, D7) ;
 *   20. le push et son réglage (D2, §6.5) ;
 *   21. les versions publiées (§10, DoD 7).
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
const web = anonClient();

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
const editorials = [];
const itemIds = [];
const registered = [];

/** La sélection du fil, recopiée de `src/lib/feed.ts`. */
const FEED_SELECT = `
  id, slug, is_primary, published_at, is_featured, edition_id, user_id,
  users:user_id ( pseudo, display_name, kind, avatar ),
  editions ( title, bento_categories ( key, prompt, stamp, gender, display_order ) ),
  bento_items ( category_id, bento_categories ( key ), items ( id, title, subtitle, image_url, image_credit ) )
`;

const DAY = 24 * 60 * 60 * 1000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const sameInstant = (a, b) => a != null && b != null && new Date(a).getTime() === new Date(b).getTime();

async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

async function member(name) {
  const account = await anonymous();
  const pseudo = `c27${name}${tag}`.slice(0, 20);
  const { error } = await admin.from('users').insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil : ${error.message}`);
  return { ...account, pseudo };
}

async function bento(account, { at = null, slug = 'mon-bento', primary = true } = {}) {
  const { data, error } = await admin
    .from('bentos')
    .insert({ user_id: account.id, slug, is_primary: primary, published_at: at })
    .select('id')
    .single();
  if (error) throw new Error(`bento : ${error.message}`);
  return data.id;
}

async function teamItem(title) {
  const { data, error } = await admin
    .from('items')
    .insert({ title: `${title} ${tag}`, type_id: 1, external_source: 'admin', status: 'validated', metadata: {} })
    .select('id')
    .single();
  if (error) throw new Error(`item : ${error.message}`);
  itemIds.push(data.id);
  return data.id;
}

async function propose(account, title) {
  const { data, error } = await admin
    .from('items')
    .insert({ title: `${title} ${tag}`, type_id: 1, external_source: 'user', submitted_by: account.id, metadata: {} })
    .select('id')
    .single();
  if (error) throw new Error(`proposition : ${error.message}`);
  itemIds.push(data.id);
  return data.id;
}

async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? error.message : null };
}

/** Ses succès, lus en base : { clé: date }. */
async function stored(account) {
  const { data } = await admin.from('account_achievements').select('key, unlocked_at').eq('user_id', account.id);
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.unlocked_at]));
}

async function achievementsSwitch(on) {
  const { error } = await admin.from('app_config').update({ achievements_enabled: on }).eq('id', 1);
  if (error) throw new Error(`interrupteur : ${error.message}`);
}

async function run() {
  const alice = await member('alice');
  const bob = await member('bob');
  let r;

  // ─── 1. Personne ne pose ni ne lit la table (D8) ───────────────────────
  console.log('Personne ne pose ni ne lit la table');
  {
    const { error: readError } = await alice.client.from('account_achievements').select('key').limit(1);
    check('aucune lecture directe', readError !== null, readError ? '' : 'lecture acceptée');
    const { error: insertError } = await alice.client
      .from('account_achievements')
      .insert({ user_id: alice.id, key: 'ten_followers', unlocked_at: new Date().toISOString() });
    check('aucune écriture directe', insertError !== null, insertError ? '' : 'insertion acceptée');
    r = await call(alice.client, 'award_achievements', { p_user: alice.id });
    check('ni la pose par l\'API', r.error !== null, r.error ? '' : 'appel accepté');
    r = await call(alice.client, 'achievement_candidates', { p_user: alice.id });
    check('ni la lecture des règles', r.error !== null, r.error ? '' : 'appel accepté');
  }

  // ─── 2. Les bentos (D4, D9) ────────────────────────────────────────────
  console.log('Les bentos');
  const draft = await bento(alice);
  check('un brouillon ne gagne rien', Object.keys(await stored(alice)).length === 0);
  const firstAt = ago(30 * DAY);
  await admin.from('bentos').update({ published_at: firstAt }).eq('id', draft);
  check('publier : « Premier bento », daté de la publication', sameInstant((await stored(alice)).first_bento, firstAt), JSON.stringify(await stored(alice)));
  await bento(alice, { slug: 'brouillon', primary: false });
  await bento(alice, { at: ago(20 * DAY), slug: 'deux', primary: false });
  check('deux bentos et un brouillon : pas encore trois', !(await stored(alice)).three_bentos);
  const thirdAt = ago(10 * DAY);
  await bento(alice, { at: thirdAt, slug: 'trois', primary: false });
  check('trois : « Trois bentos », daté du troisième', sameInstant((await stored(alice)).three_bentos, thirdAt));
  {
    const fan = await member('fan');
    const film = await teamItem('Film fétiche');
    let tenthAt = null;
    for (let i = 1; i <= 10; i += 1) {
      const at = ago((30 - i) * DAY);
      const id = await bento(fan, { at, slug: i === 1 ? 'mon-bento' : `bento-${i}`, primary: i === 1 });
      const { error } = await admin.from('bento_items').insert({ bento_id: id, category_id: 1, item_id: film });
      if (error) throw new Error(`case : ${error.message}`);
      if (i === 9) check('neuf fois le même item : pas encore', !(await stored(fan)).same_item_ten);
      if (i === 10) tenthAt = at;
    }
    check('dix : « Inconditionnel », daté du dixième bento', sameInstant((await stored(fan)).same_item_ten, tenthAt), JSON.stringify(await stored(fan)));
  }

  // ─── 3. Les items proposés ─────────────────────────────────────────────
  console.log('Les items proposés');
  {
    const ids = [];
    for (let i = 1; i <= 10; i += 1) ids.push(await propose(bob, `Proposé ${i}`));
    check('en attente, rien', !(await stored(bob)).first_item);
    await admin.from('items').update({ status: 'validated' }).eq('id', ids[0]);
    const { data: first } = await admin.from('items').select('validated_at').eq('id', ids[0]).single();
    check('un validé : « Défricheur », daté de sa validation', sameInstant((await stored(bob)).first_item, first.validated_at));
    await admin.from('items').update({ status: 'rejected', rejected_reason: 'Non' }).eq('id', ids[1]);
    check('un refus ne compte pas', !(await stored(bob)).five_items);
    const kept = await teamItem('Gardé');
    r = await call(admin, 'admin_merge_items', { canonical_id: kept, loser_ids: [ids[2]] });
    for (const id of ids.slice(3, 6)) await admin.from('items').update({ status: 'validated' }).eq('id', id);
    check('cinq, fusion comprise : « Éclaireur »', !!(await stored(bob)).five_items, JSON.stringify(Object.keys(await stored(bob))));
    for (const id of ids.slice(6)) await admin.from('items').update({ status: 'validated' }).eq('id', id);
    check('neuf : pas encore « Pionnier »', !(await stored(bob)).ten_items);
    const extra = await propose(bob, 'Dixième');
    await admin.from('items').update({ status: 'validated' }).eq('id', extra);
    check('dix : « Pionnier »', !!(await stored(bob)).ten_items);
  }

  // ─── 4. Les abonnés ────────────────────────────────────────────────────
  console.log('Les abonnés');
  {
    const star = await member('star');
    const fans = [];
    for (let i = 1; i <= 10; i += 1) fans.push(await member(`f${i}`));
    r = await call(fans[0].client, 'set_follow', { p_user: star.id, p_on: true });
    const { data: link } = await admin
      .from('account_follows')
      .select('accepted_at')
      .eq('follower_id', fans[0].id)
      .eq('followed_id', star.id)
      .single();
    check('un abonné : « Premier abonné », daté de l\'accord', sameInstant((await stored(star)).first_follower, link?.accepted_at));
    for (const f of fans.slice(1, 8)) await call(f.client, 'set_follow', { p_user: star.id, p_on: true });
    await admin.from('users').update({ follow_approval: true }).eq('id', star.id);
    await call(fans[9].client, 'set_follow', { p_user: star.id, p_on: true });
    await call(fans[8].client, 'set_follow', { p_user: star.id, p_on: true });
    check('huit, et deux demandes : rien de plus', !(await stored(star)).ten_followers);
    await call(star.client, 'answer_follow', { p_follower: fans[8].id, p_accept: true });
    check('neuf, et une demande : pas encore dix', !(await stored(star)).ten_followers);
    await call(star.client, 'answer_follow', { p_follower: fans[9].id, p_accept: true });
    check('acceptée : « Dix abonnés »', !!(await stored(star)).ten_followers);

    // ─── 5. Acquis pour toujours (D3) ────────────────────────────────────
    console.log('Acquis pour toujours');
    for (const f of fans) await call(f.client, 'set_follow', { p_user: star.id, p_on: false });
    check('perdre ses abonnés ne retire rien', !!(await stored(star)).first_follower && !!(await stored(star)).ten_followers);
  }
  {
    const before = await stored(alice);
    await admin.from('bentos').update({ published_at: null }).eq('user_id', alice.id);
    const after = await stored(alice);
    check('dépublier ne retire rien', sameInstant(after.first_bento, before.first_bento) && sameInstant(after.three_bentos, before.three_bentos));
    await admin.from('bentos').update({ published_at: ago(5 * DAY) }).eq('id', draft);
    const again = await stored(alice);
    check('republier ne redate ni ne retire rien', sameInstant(again.first_bento, before.first_bento) && sameInstant(again.three_bentos, before.three_bentos));
  }

  // ─── 6. Le rattrapage (D16) ────────────────────────────────────────────
  console.log('Le rattrapage');
  {
    const before = await stored(bob);
    await admin.from('account_achievements').delete().eq('user_id', bob.id);
    r = await call(admin, 'award_achievements', { p_user: bob.id });
    const after = await stored(bob);
    check('rejoué, il pose ce qui manque', !r.error && Object.keys(after).sort().join() === Object.keys(before).sort().join(), r.error ?? JSON.stringify(Object.keys(after)));
    check('aux dates des données', Object.keys(before).every((k) => sameInstant(after[k], before[k])));
    r = await call(admin, 'award_achievements', { p_user: bob.id });
    check('rejoué encore, rien de plus', Object.keys(await stored(bob)).length === Object.keys(after).length);
  }

  // ─── 7. La lecture publique (D2, D13) ──────────────────────────────────
  console.log('La lecture publique');
  r = await call(web, 'account_achievements_of', { p_user: bob.id });
  check('le web lit les succès d\'un compte', !r.error && (r.data ?? []).some((x) => x.key === 'first_item'), r.error ?? JSON.stringify(r.data));
  check('du plus ancien au plus récent', (r.data ?? []).every((x, i, a) => i === 0 || a[i - 1].unlocked_at <= x.unlocked_at));
  r = await call(alice.client, 'account_achievements_of', { p_user: bob.id });
  check('un autre compte aussi', (r.data ?? []).length > 0);

  // ─── 8. « Notifs » (D14) ───────────────────────────────────────────────
  console.log('Notifs');
  {
    r = await call(bob.client, 'list_notifications', {});
    const rows = (r.data ?? []).filter((x) => x.kind === 'achievement');
    check('chaque succès, une ligne', !r.error && rows.length === Object.keys(await stored(bob)).length, r.error ?? String(rows.length));
    check('sa clé en détail', rows.some((x) => x.detail === 'first_item' && x.group_key === 'achievement:first_item'));
    const n = (await call(bob.client, 'notification_badge', {})).data;
    check('et comptés nouveaux', typeof n === 'number' && n >= rows.length, String(n));
  }

  // ─── 9. L'interrupteur (D18) ───────────────────────────────────────────
  console.log('L\'interrupteur');
  await achievementsSwitch(false);
  let late;
  try {
    r = await call(web, 'account_achievements_of', { p_user: bob.id });
    check('éteint, rien ne se lit', !r.error && (r.data ?? []).length === 0);
    r = await call(bob.client, 'list_notifications', {});
    check('ni dans « Notifs »', !(r.data ?? []).some((x) => x.kind === 'achievement'));
    late = await member('late');
    await bento(late, { at: ago(DAY) });
    check('les succès se posent toujours', !!(await stored(late)).first_bento);
  } finally {
    await achievementsSwitch(true);
  }
  r = await call(web, 'account_achievements_of', { p_user: late.id });
  check('rallumé, rien ne manque', (r.data ?? []).some((x) => x.key === 'first_bento'));

  // ─── 10. Un profil éditorial (D21) ─────────────────────────────────────
  console.log('Un profil éditorial');
  {
    const guest = { id: crypto.randomUUID(), pseudo: `c27guest${tag}`.slice(0, 20) };
    const { error } = await admin.from('users').insert({ id: guest.id, pseudo: guest.pseudo, kind: 'editorial' });
    if (error) throw new Error(`profil éditorial : ${error.message}`);
    editorials.push(guest.id);
    await bento(guest, { at: ago(DAY) });
    check('il ne gagne rien', Object.keys(await stored(guest)).length === 0);
  }

  // ─── 11. L'export, et supprimer son compte (D17) ───────────────────────
  console.log('L\'export et la suppression');
  r = await call(bob.client, 'my_social_export', {});
  check('l\'export rend ses succès', !r.error && Array.isArray(r.data?.achievements) && r.data.achievements.some((x) => x.key === 'first_item'), r.error ?? '');
  check('les parts d\'avant toujours là', !!r.data?.social_links && !!r.data?.notifications && !!r.data?.follows);
  {
    const leaver = await member('leaver');
    await bento(leaver, { at: ago(DAY) });
    const had = Object.keys(await stored(leaver)).length > 0;
    r = await call(leaver.client, 'delete_own_account', {});
    check('supprimer son compte efface ses succès', had && !r.error && Object.keys(await stored(leaver)).length === 0, r.error ?? '');
    created.delete(leaver.id);
    registered.push(leaver.id);
  }

  // ─── 12. Les versions publiées (D19) ───────────────────────────────────
  console.log('Les versions publiées');
  {
    // Qu'une pose en échec ne bloque pas la publication se prouve en base,
    // par un défaut injecté : `defauts.sh`, à la fin.
    const { data, error: readError } = await web.from('bentos').select(FEED_SELECT).eq('id', draft).maybeSingle();
    check('la sélection du fil lit toujours un bento', !readError && data?.id === draft, readError?.message ?? '');
    const { data: profile, error: profileError } = await web.from('users').select('pseudo').eq('id', alice.id).maybeSingle();
    check('et un profil', !profileError && profile?.pseudo === alice.pseudo, profileError?.message ?? '');
  }
}

// ─── Chantier 42 ───────────────────────────────────────────────────────

/** Les onze succès que la migration du 42 pose, dans l'ordre du back-office. */
const SEEDED = [
  'first_bento', 'three_bentos', 'same_item_ten', 'first_item', 'five_items', 'ten_items',
  'first_follower', 'ten_followers', 'ten_comments', 'five_edition_bentos', 'one_year',
];
const testKeys = [];
const editionIds = [];
const tokens = [];
const HOUR = 60 * 60 * 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Lit et écrit la base par `psql` dans le conteneur ; seulement avec `DB_CONTAINER`. */
function psql(sql) {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql], {
    encoding: 'utf8',
  }).trim();
}

/** Une ligne valide du catalogue, inactive, à compléter. */
const achievementRow = (key) => ({
  key,
  counter: 'followers',
  threshold: 1,
  title: 'Essai',
  rule: 'Une règle.',
  reward: 'Une récompense.',
  tip: 'Un conseil.',
  push_title: 'Succès débloqué : Essai',
  push_body: 'Bravo.',
  popy: 'malade',
  tint: 'thon',
  position: 999,
  active: false,
});

/** Un succès créé comme au back-office, retiré à la fin. */
async function newAchievement({ suffix, ...fields }) {
  const key = `c42_${suffix}_${tag}`;
  const { error } = await admin.from('achievements').insert({ ...achievementRow(key), ...fields });
  if (error) throw new Error(`succès : ${error.message}`);
  testKeys.push(key);
  return key;
}

async function edition(n) {
  const { data, error } = await admin
    .from('editions')
    .insert({ slug: `c42-${tag}-${n}`, title: `C42 ${n}`, released_at: ago(n * DAY) })
    .select('id')
    .single();
  if (error) throw new Error(`édition : ${error.message}`);
  editionIds.push(data.id);
  return data.id;
}

/** Un commentaire posé à la clé de service, daté, comme les autres gestes. */
async function comment(author, bentoId, at, status = 'visible') {
  const row = { bento_id: bentoId, author_id: author.id, body: `Commentaire ${tag}`, created_at: at, status };
  if (status === 'hidden') Object.assign(row, { hidden_at: at, hidden_reason: 'Hors sujet' });
  const { data, error } = await admin.from('bento_comments').insert(row).select('id').single();
  if (error) throw new Error(`commentaire : ${error.message}`);
  return data.id;
}

/**
 * Garder son compte, comme au bout de `keep.tsx` (chantier 28) : commenter
 * l'exige (D3 du 22). L'adresse posée à la clé de service, la session relue.
 */
async function keep(account) {
  const email = `c42-${account.pseudo}@recette.test`.toLowerCase();
  const { error } = await admin.auth.admin.updateUserById(account.id, { email, email_confirm: true });
  if (error) throw new Error(`garder : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

async function progress(account) {
  const r = await call(account.client, 'my_achievement_progress', {});
  return { error: r.error, map: Object.fromEntries((r.data ?? []).map((x) => [x.counter, x.value])) };
}

async function ageAccount(account, ms) {
  const createdAt = ago(ms);
  const { error } = await admin.from('users').update({ created_at: createdAt }).eq('id', account.id);
  if (error) throw new Error(`ancienneté : ${error.message}`);
  return createdAt;
}

/** Le back-office, remplacé par un serveur local que la base appelle. */
async function withWebhook(fn) {
  const received = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      received.push({ url: req.url, auth: req.headers.authorization, body });
      res.writeHead(202, { 'Content-Type': 'application/json' }).end('{}');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  psql(`delete from vault.secrets where name in ('push_webhook_url', 'push_webhook_token')`);
  psql(
    `select vault.create_secret('http://host.docker.internal:${server.address().port}', 'push_webhook_url'), vault.create_secret('recette', 'push_webhook_token')`,
  );
  const calls = async (from, count, wait = 8000) => {
    const deadline = Date.now() + wait;
    for (;;) {
      const got = received.slice(from).flatMap((q) => {
        try {
          const body = JSON.parse(q.body);
          return body.type === 'achievement' ? [{ ...body, url: q.url, auth: q.auth }] : [];
        } catch {
          return [];
        }
      });
      if (got.length >= count || Date.now() > deadline) return got;
      await sleep(200);
    }
  };
  try {
    await fn({ received, calls });
  } finally {
    psql(`delete from vault.secrets where name in ('push_webhook_url', 'push_webhook_token')`);
    server.close();
  }
}

async function run42() {
  let r;

  // ─── 13. Le catalogue (§6.1) ───────────────────────────────────────────
  console.log('Le catalogue');
  {
    r = await call(web, 'achievement_catalogue', {});
    const rows = r.data ?? [];
    const keys = rows.map((x) => x.key);
    check('le web lit les onze succès du 42', !r.error && SEEDED.every((k) => keys.includes(k)), r.error ?? keys.join());
    check('dans l\'ordre du back-office', SEEDED.every((k, i) => i === 0 || keys.indexOf(SEEDED[i - 1]) < keys.indexOf(k)));
    const first = rows.find((x) => x.key === 'first_bento');
    check(
      'chacun avec son compteur, son seuil, ses textes, sa Popy et sa teinte',
      first?.title === 'Premier bento' && first?.counter === 'bentos_published' && first?.threshold === 1 &&
        first?.popy === 'content' && first?.tint === 'yolk' && first?.active === true &&
        !!first?.rule && !!first?.reward && !!first?.tip,
      JSON.stringify(first),
    );
    check('sans les textes du push', !!first && !('push_title' in first) && !('push_body' in first));
    const d20 = {
      three_bentos: ['content', 'thon'],
      same_item_ten: ['fille', 'ume'],
      five_items: ['intello', 'wasabi'],
      ten_items: ['intello', 'shiso'],
      ten_followers: ['fille', 'yolk'],
      ten_comments: ['nani', 'ramune'],
      five_edition_bentos: ['gene', 'sakura'],
      one_year: ['intello-enerve', 'shiso'],
    };
    check(
      'les Popys et les teintes du design (D20 de la roadmap)',
      Object.entries(d20).every(([k, [popy, tint]]) => {
        const x = rows.find((y) => y.key === k);
        return x?.popy === popy && x?.tint === tint;
      }),
    );
    const pairs = new Set(rows.filter((x) => SEEDED.includes(x.key)).map((x) => `${x.popy}/${x.tint}`));
    check('onze médailles toutes différentes', pairs.size === 11, String(pairs.size));
    const talk = rows.find((x) => x.key === 'ten_comments');
    check('la règle de Commentateur dit « sous les bentos des autres » (D1)', (talk?.rule ?? '').includes('sous les bentos des autres'), talk?.rule);
    const old = rows.find((x) => x.key === 'one_year');
    check(
      'celles d\'Ancien, « le jour de tes un an » (D3)',
      (old?.rule ?? '').includes('le jour de tes un an') && (old?.tip ?? '').includes('le jour de tes un an'),
    );
    check(
      'les seuils du design',
      rows.find((x) => x.key === 'ten_comments')?.threshold === 10 &&
        rows.find((x) => x.key === 'five_edition_bentos')?.threshold === 5 &&
        rows.find((x) => x.key === 'one_year')?.threshold === 365,
    );

    const someone = await member('cat');
    const { error: readError } = await someone.client.from('achievements').select('key').limit(1);
    check('la table ne se lit pas directement', readError !== null, readError ? '' : 'lecture acceptée');
    const { error: webRead } = await web.from('achievements').select('key').limit(1);
    check('ni par le web', webRead !== null, webRead ? '' : 'lecture acceptée');
    const { error: insertError } = await someone.client
      .from('achievements')
      .insert({ ...achievementRow(`c42_pirate_${tag}`), active: true });
    check('ni ne s\'écrit', insertError !== null, insertError ? '' : 'insertion acceptée');
    for (const fn of ['achievement_events', 'achievement_candidates']) {
      r = await call(someone.client, fn, { p_user: someone.id });
      check(`${fn} fermée aux clients`, r.error !== null, r.error ? '' : 'appel accepté');
    }
    r = await call(someone.client, 'award_achievement_to_all', { p_key: 'first_bento' });
    check('l\'accord à tous fermé aux comptes', r.error !== null, r.error ? '' : 'appel accepté');
    r = await call(web, 'award_achievement_to_all', { p_key: 'first_bento' });
    check('et au web', r.error !== null, r.error ? '' : 'appel accepté');
    r = await call(someone.client, 'achievements_daily', {});
    check('la tâche du matin aussi', r.error !== null, r.error ? '' : 'appel accepté');

    await achievementsSwitch(false);
    try {
      r = await call(web, 'achievement_catalogue', {});
      check('interrupteur éteint, le catalogue est vide', !r.error && (r.data ?? []).length === 0, r.error ?? String(r.data?.length));
    } finally {
      await achievementsSwitch(true);
    }
  }

  // ─── 14. La clé, le seuil, la suppression (§6.1) ───────────────────────
  console.log('La clé, le seuil, la suppression');
  {
    const update = async (key, values) => (await admin.from('achievements').update(values).eq('key', key)).error;
    // Un défaut qui laisse passer un changement ne doit pas fausser la suite :
    // la valeur d'origine est remise aussitôt.
    let e = await update('first_bento', { threshold: 2 });
    if (!e) await update('first_bento', { threshold: 1 });
    check('le seuil d\'un succès obtenu ne change pas', e !== null, e ? '' : 'accepté');
    e = await update('first_bento', { counter: 'followers' });
    if (!e) await update('first_bento', { counter: 'bentos_published' });
    check('ni son compteur', e !== null, e ? '' : 'accepté');
    e = await update('first_bento', { key: 'premier_bento' });
    if (!e) await update('premier_bento', { key: 'first_bento' });
    check('ni sa clé', e !== null, e ? '' : 'accepté');
    e = (await admin.from('achievements').delete().eq('key', 'first_bento')).error;
    check('il ne se supprime pas', e !== null, e ? '' : 'supprimé');
    const { data: before } = await admin.from('achievements').select('title, tint, updated_at').eq('key', 'first_bento').single();
    e = await update('first_bento', { title: 'Premier bento !', tint: 'ume' });
    const { data: changed } = await admin.from('achievements').select('title, tint, updated_at').eq('key', 'first_bento').single();
    check(
      'son titre et sa teinte, si, datés',
      !e && changed?.title === 'Premier bento !' && changed?.tint === 'ume' && changed?.updated_at > before?.updated_at,
      e?.message ?? JSON.stringify(changed),
    );
    await update('first_bento', { title: before.title, tint: before.tint });

    const draft = await newAchievement({ suffix: 'brouillon', counter: 'followers', threshold: 3 });
    e = await update(draft, { threshold: 4, counter: 'comments' });
    check('un brouillon jamais obtenu change de seuil et de compteur', !e, e?.message ?? '');
    e = (await admin.from('achievements').delete().eq('key', draft)).error;
    check('et se supprime', !e, e?.message ?? '');
    if (!e) testKeys.splice(testKeys.indexOf(draft), 1);

    const bad = {
      'une Popy inconnue': { popy: 'pikachu' },
      'une teinte inconnue': { tint: 'rouge' },
      'un compteur inconnu': { counter: 'likes' },
      'un titre de 25 signes': { title: 'Un titre bien trop longgg' },
      'un titre entouré d\'espaces': { title: ' Essai' },
      'un seuil nul': { threshold: 0 },
      'une clé en majuscules': { key: `C42_${tag}` },
      'un titre de push de 61 signes': { push_title: 'x'.repeat(61) },
      'une règle vide': { rule: '' },
    };
    let n = 0;
    for (const [label, values] of Object.entries(bad)) {
      n += 1;
      const key = `c42_mauvais_${tag}_${n}`;
      const { error } = await admin.from('achievements').insert({ ...achievementRow(key), ...values });
      if (!error) testKeys.push(values.key ?? key);
      check(`refusé : ${label}`, error !== null, error ? '' : 'accepté');
    }
  }

  // ─── 15. La progression, pour soi seul (§6.2) ──────────────────────────
  console.log('La progression');
  {
    const p = await member('prog');
    const other = await member('voisin');
    const ob = await bento(other, { at: ago(5 * DAY) });
    const pb = await bento(p, { at: ago(4 * DAY) });
    await bento(p, { at: ago(3 * DAY), slug: 'deux', primary: false });
    for (let i = 0; i < 3; i += 1) await comment(p, ob, ago((3 - i) * DAY));
    await comment(p, pb, ago(DAY));
    await comment(p, ob, ago(DAY), 'hidden');
    await call(other.client, 'set_follow', { p_user: p.id, p_on: true });
    const pr = await progress(p);
    check(
      'sa progression : 2 bentos, 3 commentaires chez les autres, 1 abonné',
      !pr.error && pr.map.bentos_published === 2 && pr.map.comments === 3 && pr.map.followers === 1,
      pr.error ?? JSON.stringify(pr.map),
    );
    check('ses jours d\'ancienneté', pr.map.account_days === 0, JSON.stringify(pr.map));
    check('un compteur sans évènement n\'a pas de ligne', pr.map.items_validated === undefined && pr.map.edition_bentos_published === undefined);
    r = await call(web, 'my_achievement_progress', {});
    check('le web n\'y a pas accès', r.error !== null, r.error ? '' : JSON.stringify(r.data));
    await achievementsSwitch(false);
    try {
      const off = await progress(p);
      check('interrupteur éteint, rien', !off.error && Object.keys(off.map).length === 0, off.error ?? JSON.stringify(off.map));
    } finally {
      await achievementsSwitch(true);
    }
  }

  // ─── 16. Commentateur (D1) ─────────────────────────────────────────────
  console.log('Commentateur');
  {
    const talker = await member('talk');
    const host = await member('hote');
    const hb = await bento(host, { at: ago(30 * DAY) });
    const tb = await bento(talker, { at: ago(30 * DAY) });
    for (let i = 1; i <= 4; i += 1) await comment(talker, tb, ago((25 - i) * DAY));
    for (let i = 1; i <= 9; i += 1) await comment(talker, hb, ago((20 - i) * DAY));
    check('neuf chez les autres et quatre chez soi : pas encore', !(await stored(talker)).ten_comments);
    const hiddenAt = ago(10 * DAY);
    const hiddenId = await comment(talker, hb, hiddenAt, 'hidden');
    check('un dixième masqué ne compte pas', !(await stored(talker)).ten_comments);
    await admin.from('bento_comments').update({ status: 'visible', hidden_at: null, hidden_reason: null }).eq('id', hiddenId);
    check('rendu visible, il compte : « Commentateur », daté de lui', sameInstant((await stored(talker)).ten_comments, hiddenAt), JSON.stringify(await stored(talker)));
    await admin.from('bento_comments').update({ status: 'hidden', hidden_at: ago(0), hidden_reason: 'Non' }).eq('id', hiddenId);
    check('masqué de nouveau, le succès reste', !!(await stored(talker)).ten_comments);

    const fast = await keep(await member('rapide'));
    await bento(fast, { at: ago(DAY) });
    for (let i = 1; i <= 9; i += 1) await comment(fast, hb, ago((12 - i) * HOUR));
    r = await call(fast.client, 'post_comment', { p_bento: hb, p_body: 'Le dixième' });
    check('le dixième écrit dans l\'app, par post_comment : « Commentateur »', !r.error && !!(await stored(fast)).ten_comments, r.error ?? '');
  }

  // ─── 17. Habitué des éditions ──────────────────────────────────────────
  console.log('Habitué des éditions');
  {
    const fid = await member('fidele');
    await bento(fid, { at: ago(60 * DAY) });
    const fifthAt = ago(5 * DAY);
    for (let i = 1; i <= 5; i += 1) {
      const ed = await edition(i);
      const { error } = await admin.from('bentos').insert({
        user_id: fid.id,
        slug: `edition-${i}`,
        is_primary: false,
        edition_id: ed,
        published_at: i === 5 ? null : ago((50 - i * 5) * DAY),
      });
      if (error) throw new Error(`bento d'édition : ${error.message}`);
      if (i === 4) check('quatre bentos d\'édition : pas encore', !(await stored(fid)).five_edition_bentos);
    }
    check('un cinquième en brouillon ne compte pas', !(await stored(fid)).five_edition_bentos);
    await admin.from('bentos').update({ published_at: fifthAt }).eq('user_id', fid.id).eq('slug', 'edition-5');
    const got = await stored(fid);
    check('le cinquième publié : « Habitué des éditions », daté de lui', sameInstant(got.five_edition_bentos, fifthAt), JSON.stringify(got));
    check('et « Trois bentos », éditions comprises', !!got.three_bentos);
    const pr = await progress(fid);
    check('sa progression : 5 bentos d\'édition sur 6 bentos', pr.map.edition_bentos_published === 5 && pr.map.bentos_published === 6, JSON.stringify(pr.map));
  }

  // ─── 18. Ancien (D3) ───────────────────────────────────────────────────
  console.log('Ancien');
  {
    const vet = await member('ancien');
    const createdAt = await ageAccount(vet, 400 * DAY);
    check('un an passé, sans geste ni matin : rien encore', !(await stored(vet)).one_year);
    const pr = await progress(vet);
    check('la progression compte 400 jours', pr.map.account_days === 400 || pr.map.account_days === 399, JSON.stringify(pr.map));
    await bento(vet, { at: ago(DAY) });
    const expected = new Date(new Date(createdAt).getTime() + 365 * DAY).toISOString();
    check('au premier geste : « Ancien », daté du jour des un an', sameInstant((await stored(vet)).one_year, expected), JSON.stringify(await stored(vet)));
    const almost = await member('presque');
    await ageAccount(almost, 364 * DAY + 20 * HOUR);
    await bento(almost, { at: ago(HOUR) });
    check('un geste à quelques heures des un an : pas encore « Ancien »', !(await stored(almost)).one_year, JSON.stringify(await stored(almost)));

    if (!DB_CONTAINER) {
      console.log('  saut  DB_CONTAINER absent (la tâche du matin)');
    } else {
      check('la tâche est planifiée à 8 h et 9 h UTC', psql(`select schedule from cron.job where jobname = 'achievements-daily'`) === '0 8,9 * * *');
      const sleeper = await member('dormeur');
      await ageAccount(sleeper, 365 * DAY + 3 * HOUR);
      const young = await member('jeune');
      await ageAccount(young, 364 * DAY);
      check('à 9 h à Paris, l\'hiver, elle ne fait rien', psql(`select public.achievements_daily('2026-12-07 08:00+00', false)`) === '0');
      check('à 10 h l\'été non plus, à 11 h', psql(`select public.achievements_daily('2026-07-07 09:00+00', false)`) === '0');
      check('ni posé', !(await stored(sleeper)).one_year);
      const n = Number(psql(`select public.achievements_daily('2026-12-07 09:00+00', false)`));
      check('à 10 h à Paris : « Ancien » à qui a un an', n >= 1 && !!(await stored(sleeper)).one_year, String(n));
      check('pas à 364 jours', !(await stored(young)).one_year);
      check('relancée, rien de plus', psql(`select public.achievements_daily(now(), true)`) === '0');
    }
  }

  // ─── 19. Un succès créé au back-office (D4, D7) ────────────────────────
  console.log('Un succès créé au back-office');
  {
    const two = await member('deux');
    await bento(two, { at: ago(9 * DAY) });
    const secondAt = ago(8 * DAY);
    await bento(two, { at: secondAt, slug: 'deux', primary: false });
    const key = await newAchievement({ suffix: 'double', counter: 'bentos_published', threshold: 2 });
    r = await call(web, 'achievement_catalogue', {});
    check('inactif, il n\'est pas au catalogue', !(r.data ?? []).some((x) => x.key === key));
    await bento(two, { at: ago(7 * DAY), slug: 'trois', primary: false });
    check('ni posé à personne', !(await stored(two))[key]);
    r = await call(admin, 'award_achievement_to_all', { p_key: key });
    check('inactif, l\'accord à tous est refusé', r.error !== null, r.error ? '' : String(r.data));
    await admin.from('achievements').update({ active: true }).eq('key', key);
    r = await call(admin, 'award_achievement_to_all', { p_key: key });
    check('activé, accordé à ceux qui le méritent, daté de leurs données', !r.error && r.data >= 1 && sameInstant((await stored(two))[key], secondAt), r.error ?? `${r.data}, ${JSON.stringify(await stored(two))}`);
    const { count } = await admin.from('account_achievements').select('user_id', { count: 'exact', head: true }).eq('key', key);
    check('le nombre rendu est celui des comptes servis', count === r.data, `${count} contre ${r.data}`);
    r = await call(admin, 'award_achievement_to_all', { p_key: key });
    check('rejoué, rien de plus', !r.error && r.data === 0, r.error ?? String(r.data));
    r = await call(web, 'achievement_catalogue', {});
    check('au catalogue, actif', (r.data ?? []).some((x) => x.key === key && x.active === true));
    const late2 = await member('tard');
    await bento(late2, { at: ago(2 * DAY) });
    await bento(late2, { at: ago(DAY), slug: 'deux', primary: false });
    check('puis il se gagne au geste', !!(await stored(late2))[key]);
    await admin.from('achievements').update({ active: false }).eq('key', key);
    const late3 = await member('troptard');
    await bento(late3, { at: ago(2 * DAY) });
    await bento(late3, { at: ago(DAY), slug: 'deux', primary: false });
    check('désactivé, il ne se gagne plus', !(await stored(late3))[key]);
    check('mais reste à ceux qui l\'ont', !!(await stored(two))[key] && !!(await stored(late2))[key]);
    r = await call(web, 'achievement_catalogue', {});
    check('et au catalogue, inactif, pour leurs médailles', (r.data ?? []).some((x) => x.key === key && x.active === false));
    r = await call(web, 'account_achievements_of', { p_user: two.id });
    check('leurs pages le montrent toujours', (r.data ?? []).some((x) => x.key === key));
  }

  // ─── 20. Le push et son réglage (D2, §6.5) ─────────────────────────────
  console.log('Le push');
  {
    const a = await member('jeton');
    const b = await member('jetondeux');
    const token = `ExponentPushToken[c42-${tag}]`;
    tokens.push(token);
    r = await call(a.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
    check('un appareil a « Succès » allumé d\'office', !r.error && r.data?.achievements === true, r.error ?? JSON.stringify(r.data));
    const { error: offError } = await a.client.from('push_tokens').update({ achievements: false, social_likes: false }).eq('token', token);
    r = await call(a.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
    check('son titulaire l\'éteint, et il le reste', !offError && r.data?.achievements === false, offError?.message ?? JSON.stringify(r.data));
    check('les réglages du 40 se règlent toujours', r.data?.social_likes === false);
    r = await call(b.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
    check('un autre compte sur ce téléphone : tout rallumé', r.data?.achievements === true && r.data?.social_likes === true, JSON.stringify(r.data));
  }
  if (!DB_CONTAINER) {
    console.log('  saut  DB_CONTAINER absent (l\'appel au back-office)');
  } else {
    check(
      'les tickets et la santé acceptent « achievement »',
      psql(`select string_agg(pg_get_constraintdef(oid), ' | ') from pg_constraint where conname in ('push_tickets_kind_check', 'push_health_last_sent_kind_check')`)
        .split(' | ')
        .filter((d) => d.includes("'achievement'")).length === 2,
    );
    await withWebhook(async ({ received, calls }) => {
      const pusher = await member('push');
      let from = received.length;
      await bento(pusher, { at: new Date().toISOString() });
      let got = await calls(from, 1);
      check(
        'un succès gagné appelle /api/push, son compte, sa clé, le jeton',
        got.length === 1 && got[0].url === '/api/push' && got[0].auth === 'Bearer recette' && got[0].userId === pusher.id && got[0].key === 'first_bento',
        JSON.stringify(got),
      );

      const key = await newAchievement({ suffix: 'silence', counter: 'bentos_published', threshold: 1, active: true });
      from = received.length;
      r = await call(admin, 'award_achievement_to_all', { p_key: key });
      got = await calls(from, 1, 2500);
      check('l\'accord à tous ne sonne pas (D4)', !r.error && r.data >= 1 && got.length === 0, `${r.error ?? r.data} posés, ${got.length} appel(s)`);
      await admin.from('achievements').update({ active: false }).eq('key', key);

      const oldie = await member('vieux');
      from = received.length;
      await admin.from('account_achievements').insert({ user_id: oldie.id, key: 'ten_items', unlocked_at: ago(3 * DAY) });
      got = await calls(from, 1, 2500);
      check('un déblocage daté de trois jours ne sonne pas', got.length === 0, `${got.length} appel(s)`);

      await achievementsSwitch(false);
      try {
        const quiet = await member('calme');
        from = received.length;
        await bento(quiet, { at: new Date().toISOString() });
        got = await calls(from, 1, 2500);
        check('interrupteur éteint : posé, sans appel', !!(await stored(quiet)).first_bento && got.length === 0, `${got.length} appel(s)`);
      } finally {
        await achievementsSwitch(true);
      }

      const anniv = await member('anniv');
      await ageAccount(anniv, 365 * DAY + 2 * HOUR);
      from = received.length;
      psql(`select public.achievements_daily(now(), true)`);
      got = await calls(from, 1);
      check('le matin, « Ancien » sonne', got.some((g) => g.userId === anniv.id && g.key === 'one_year'), JSON.stringify(got));

      const host = await member('hotepush');
      const hb = await bento(host, { at: ago(DAY) });
      const writer = await keep(await member('plume'));
      await bento(writer, { at: ago(DAY) });
      for (let i = 1; i <= 9; i += 1) await comment(writer, hb, ago((12 - i) * HOUR));
      from = received.length;
      r = await call(writer.client, 'post_comment', { p_bento: hb, p_body: 'Le dixième' });
      got = await calls(from, 1);
      check('le dixième commentaire sonne « Commentateur »', !r.error && got.some((g) => g.userId === writer.id && g.key === 'ten_comments'), r.error ?? JSON.stringify(got));
    });
  }

  // ─── 21. Les versions publiées, après le 42 (§10) ──────────────────────
  console.log('Les versions publiées, après le 42');
  {
    const v = await member('version');
    const host = await member('hoteversion');
    const hb = await bento(host, { at: ago(20 * DAY) });
    await bento(v, { at: ago(20 * DAY) });
    for (let i = 1; i <= 10; i += 1) await comment(v, hb, ago((15 - i) * DAY));
    r = await call(web, 'account_achievements_of', { p_user: v.id });
    check(
      'account_achievements_of rend toujours (key, unlocked_at), nouvelles clés comprises',
      !r.error && (r.data ?? []).some((x) => x.key === 'ten_comments') && (r.data ?? []).every((x) => Object.keys(x).sort().join() === 'key,unlocked_at'),
      r.error ?? JSON.stringify(r.data),
    );
    r = await call(v.client, 'list_notifications', {});
    check('Notifs : une ligne par succès, la clé neuve en détail', !r.error && (r.data ?? []).some((x) => x.kind === 'achievement' && x.detail === 'ten_comments'), r.error ?? '');
    r = await call(v.client, 'my_social_export', {});
    check('l\'export les rend', !r.error && (r.data?.achievements ?? []).some((x) => x.key === 'ten_comments'), r.error ?? '');
  }
}

async function cleanup() {
  await achievementsSwitch(true).catch(() => {});
  for (const id of [...created]) {
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
  if (editorials.length > 0) await admin.from('users').delete().in('id', editorials);
  if (itemIds.length > 0) await admin.from('items').delete().in('id', itemIds);
  if (registered.length > 0) await admin.from('user_deletions').delete().in('deleted_user_id', registered);
  if (testKeys.length > 0) {
    await admin.from('account_achievements').delete().in('key', testKeys);
    await admin.from('achievements').delete().in('key', testKeys);
  }
  if (editionIds.length > 0) await admin.from('editions').delete().in('id', editionIds);
  if (tokens.length > 0) await admin.from('push_tokens').delete().in('token', tokens);
}

try {
  await run();
  await run42();
} catch (error) {
  failures += 1;
  console.log(`  ECHEC le passage s'est interrompu : ${error.message}`);
} finally {
  await cleanup();
}

console.log(failures === 0 ? '\nAucun échec.' : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);
