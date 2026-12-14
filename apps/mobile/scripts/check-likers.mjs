/**
 * Contrôles « voir qui a aimé son bento », chantier 54.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes : ce qu'il garde vit
 * dans les fonctions et les droits de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   node scripts/check-likers.mjs
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec, et l'interrupteur rendu à son état.
 *
 * Ce que ces contrôles gardent, §6 et §9 de `docs/UX-54-QUI-A-AIME.md` :
 *
 *    1. interrupteur éteint : aucune liste, aucun cœur qui donne un nom (D13) ;
 *    2. la liste : pseudo, nom, Popy, date, du plus récent au plus ancien, et
 *       le même total que le cœur (D1, D6, D9) ;
 *    3. ce qui reste sans nom : les cœurs d'avant, ceux d'une version plus
 *       ancienne, ceux d'un compte sans pseudo (D3, D5) ;
 *    4. personne d'autre ne lit rien : un autre compte, celui qui a aimé, un
 *       visiteur sans session, la table en direct (D2) ;
 *    5. rien pour un bento hors ligne, un bento inconnu, un propriétaire qui
 *       n'affiche pas les j'aime (D8) ;
 *    6. les comptes bloqués, dans les deux sens (D7) ;
 *    7. les pages : le curseur, les dates égales, 50 lignes au plus (D9) ;
 *    8. les règles de `set_like` tiennent pour `set_like_named` ;
 *    9. l'export (D12) et la suppression d'un compte ;
 *   10. les versions publiées : `bento_social` et `set_like` inchangées.
 */
import { createClient } from '@supabase/supabase-js';

const TARGET = process.env.TARGET;
const ANON_KEY = process.env.ANON_KEY;
const SERVICE_KEY = process.env.SERVICE_KEY;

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
/** Un visiteur : la clé anonyme, sans session. */
const visitor = anonClient();

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail && !ok ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
/** Les comptes que `delete_own_account` a inscrits au registre. */
const registered = [];
let switchBefore = null;

/** Un compte anonyme neuf, comme au premier lancement de l'app. */
async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

async function giveProfile(account, name, more = {}) {
  const pseudo = `c54${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString(), ...more });
  if (error) throw new Error(`profil : ${error.message}`);
  return { ...account, pseudo };
}

const member = async (name, more) => giveProfile(await anonymous(), name, more);

async function giveBento(account, { published = true, slug = 'mon-bento', primary = true } = {}) {
  const { data, error } = await admin
    .from('bentos')
    .insert({
      user_id: account.id,
      slug,
      is_primary: primary,
      published_at: published ? new Date().toISOString() : null,
    })
    .select('id')
    .single();
  if (error) throw new Error(`bento : ${error.message}`);
  return data.id;
}

/** Appelle une fonction ; rend `{ data, error }`, l'erreur réduite à son message. */
async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? error.message : null };
}

const row = (data) => (Array.isArray(data) ? data[0] : data);
/** Le cœur d'une app qui a prévenu, et celui d'une version plus ancienne. */
const like = (account, bento, on = true) =>
  call(account.client, 'set_like_named', { p_bento: bento, p_liked: on });
const oldLike = (account, bento, on = true) =>
  call(account.client, 'set_like', { p_bento: bento, p_liked: on });
const likers = (client, bento, more = {}) =>
  call(client, 'bento_likers', { p_bento: bento, ...more });
const heart = async (client, bento) =>
  row((await call(client, 'bento_social', { p_bentos: [bento] })).data)?.likes;
const pseudosOf = (r) => (r.data?.people ?? []).map((p) => p.pseudo);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function setSwitch(on) {
  const { error } = await admin.from('app_config').update({ likers_enabled: on }).eq('id', 1);
  if (error) throw new Error(`interrupteur : ${error.message}`);
}

/** La date d'un cœur, posée à la clé de service : l'ordre ne tient pas à la vitesse du script. */
async function dateLike(bento, account, at) {
  const { error } = await admin
    .from('bento_likes')
    .update({ created_at: at })
    .eq('bento_id', bento)
    .eq('user_id', account.id);
  if (error) throw new Error(`date : ${error.message}`);
}

async function run() {
  {
    const { data, error } = await admin
      .from('app_config')
      .select('likers_enabled')
      .eq('id', 1)
      .single();
    if (error)
      throw new Error(`interrupteur illisible, la migration est-elle jouée ? ${error.message}`);
    switchBefore = data.likers_enabled;
  }

  const owner = await member('owner');
  const bento = await giveBento(owner);
  const alice = await member('alice', { display_name: 'Alice', avatar: 'fille' });
  const bob = await member('bob');
  const carol = await member('carol');
  const ghost = await anonymous();
  let r;

  // ─── 1. L'interrupteur éteint (D13) ────────────────────────────────────
  console.log("L'interrupteur éteint");
  await setSwitch(false);
  r = await like(alice, bento);
  check(
    'un cœur se donne et se compte',
    row(r.data)?.likes === 1 && row(r.data)?.liked === true,
    r.error ?? '',
  );
  r = await likers(owner.client, bento);
  check(
    'aucune liste, même au propriétaire',
    r.data === null && r.error === null,
    JSON.stringify(r),
  );
  await setSwitch(true);
  r = await likers(owner.client, bento);
  check(
    'rallumé, le cœur donné éteint reste sans nom',
    r.data?.total === 1 && pseudosOf(r).length === 0,
    JSON.stringify(r),
  );

  // ─── 2. Ce qui reste sans nom (D3) ─────────────────────────────────────
  console.log("Les cœurs d'avant");
  await like(alice, bento);
  r = await likers(owner.client, bento);
  check(
    "redonner sans l'avoir retiré ne le nomme pas",
    pseudosOf(r).length === 0 && r.data?.total === 1,
    JSON.stringify(r),
  );
  await like(alice, bento, false);
  check('le retirer vide le cœur', (await heart(owner.client, bento)) === 0);
  await like(alice, bento);
  r = await likers(owner.client, bento);
  check(
    'retiré puis redonné, il donne le nom',
    same(pseudosOf(r), [alice.pseudo]),
    JSON.stringify(r),
  );
  await oldLike(bob, bento);
  r = await likers(owner.client, bento);
  check(
    "celui d'une version plus ancienne se compte, sans nom",
    r.data?.total === 2 && same(pseudosOf(r), [alice.pseudo]),
    JSON.stringify(r),
  );
  await oldLike(alice, bento);
  r = await likers(owner.client, bento);
  check(
    "une version plus ancienne n'efface pas un nom donné",
    same(pseudosOf(r), [alice.pseudo]),
    JSON.stringify(r),
  );
  await oldLike(bob, bento, false);
  await like(bob, bento);

  // ─── 3. La liste (D1, D6, D9) ──────────────────────────────────────────
  console.log('La liste');
  await like(carol, bento);
  await dateLike(bento, alice, '2026-12-20T10:00:00Z');
  await dateLike(bento, bob, '2026-12-21T10:00:00Z');
  await dateLike(bento, carol, '2026-12-22T10:00:00Z');
  r = await likers(owner.client, bento);
  check(
    'du plus récent au plus ancien',
    same(pseudosOf(r), [carol.pseudo, bob.pseudo, alice.pseudo]),
    JSON.stringify(pseudosOf(r)),
  );
  {
    const last = r.data?.people?.[2];
    check(
      'le compte, son nom, son Popy et la date',
      last?.user_id === alice.id &&
        last?.display_name === 'Alice' &&
        last?.avatar === 'fille' &&
        new Date(last?.liked_at).toISOString() === '2026-12-20T10:00:00.000Z',
      JSON.stringify(last),
    );
    check(
      'rien de plus',
      same(Object.keys(last ?? {}).sort(), [
        'avatar',
        'display_name',
        'liked_at',
        'pseudo',
        'user_id',
      ]),
      JSON.stringify(last),
    );
  }
  check(
    'le même nombre que le cœur',
    r.data?.total === (await heart(owner.client, bento)) && r.data?.total === 3,
  );

  // ─── 4. Un compte sans pseudo (D5) ─────────────────────────────────────
  console.log('Un compte sans pseudo');
  await like(ghost, bento);
  r = await likers(owner.client, bento);
  check(
    'il se compte, sans nom',
    r.data?.total === 4 && pseudosOf(r).length === 3,
    JSON.stringify(r),
  );
  const named = await giveProfile(ghost, 'ghost');
  r = await likers(owner.client, bento);
  check(
    'il paraît dès qu’il a un pseudo',
    pseudosOf(r).includes(named.pseudo) && pseudosOf(r).length === 4,
    JSON.stringify(pseudosOf(r)),
  );

  // ─── 5. Personne d'autre (D2) ──────────────────────────────────────────
  console.log("Personne d'autre");
  const other = await member('other');
  await giveBento(other);
  r = await likers(other.client, bento);
  check(
    "un autre compte, même avec un bento, n'a rien",
    r.data === null && r.error === null,
    JSON.stringify(r),
  );
  r = await likers(alice.client, bento);
  check("celui qui a aimé n'a rien", r.data === null && r.error === null, JSON.stringify(r));
  r = await likers(visitor, bento);
  check(
    'un visiteur sans session est refusé',
    r.data === null && /permission denied/.test(r.error ?? ''),
    JSON.stringify(r),
  );
  r = await call(visitor, 'set_like_named', { p_bento: bento, p_liked: true });
  check('et ne donne aucun cœur', /permission denied/.test(r.error ?? ''), JSON.stringify(r));
  for (const [who, client] of [
    ['un compte', owner.client],
    ['un visiteur', visitor],
  ]) {
    const read = await client.from('bento_likes').select('user_id, named').eq('bento_id', bento);
    check(
      `la table reste fermée à ${who}, en lecture`,
      read.error !== null && (read.data ?? []).length === 0,
      JSON.stringify(read.data),
    );
    const write = await client
      .from('bento_likes')
      .update({ named: true })
      .eq('bento_id', bento)
      .select();
    check(`et en écriture`, write.error !== null, JSON.stringify(write.data));
  }
  r = await call(owner.client, 'likers_open', {});
  check("l'interrupteur ne se lit pas par sa fonction", r.error !== null, JSON.stringify(r));

  // ─── 6. Hors ligne, inconnu, j'aime masqués (D8) ───────────────────────
  console.log('Rien à montrer');
  const draft = await giveBento(owner, { published: false, slug: 'brouillon', primary: false });
  await admin.from('bento_likes').insert({ bento_id: draft, user_id: alice.id, named: true });
  r = await likers(owner.client, draft);
  check(
    'un bento hors ligne ne rend rien, même à son propriétaire',
    r.data === null && r.error === null,
    JSON.stringify(r),
  );
  r = await likers(owner.client, crypto.randomUUID());
  check('un bento inconnu non plus', r.data === null && r.error === null, JSON.stringify(r));
  r = await likers(owner.client, null);
  check('ni aucun bento', r.data === null && r.error === null, JSON.stringify(r));
  await owner.client.from('users').update({ accept_likes: false }).eq('id', owner.id);
  r = await likers(owner.client, bento);
  check(
    "« Afficher les j'aime » éteint ferme la liste",
    r.data === null && r.error === null,
    JSON.stringify(r),
  );
  await owner.client.from('users').update({ accept_likes: true }).eq('id', owner.id);
  r = await likers(owner.client, bento);
  check(
    'rallumé, elle revient entière',
    r.data?.total === 4 && pseudosOf(r).length === 4,
    JSON.stringify(r),
  );

  // ─── 7. Les blocages (D7) ──────────────────────────────────────────────
  console.log('Les blocages');
  await call(owner.client, 'set_block', { p_blocked: bob.id, p_on: true });
  r = await likers(owner.client, bento);
  check(
    'un compte que je bloque quitte la liste, pas le nombre',
    !pseudosOf(r).includes(bob.pseudo) && pseudosOf(r).length === 3 && r.data?.total === 4,
    JSON.stringify(r),
  );
  await call(owner.client, 'set_block', { p_blocked: bob.id, p_on: false });
  await call(carol.client, 'set_block', { p_blocked: owner.id, p_on: true });
  r = await likers(owner.client, bento);
  check(
    'un compte qui me bloque aussi',
    !pseudosOf(r).includes(carol.pseudo) &&
      pseudosOf(r).includes(bob.pseudo) &&
      pseudosOf(r).length === 3 &&
      r.data?.total === 4,
    JSON.stringify(r),
  );
  await call(carol.client, 'set_block', { p_blocked: owner.id, p_on: false });
  r = await likers(owner.client, bento);
  check(
    'débloqué, il revient',
    pseudosOf(r).includes(carol.pseudo) && pseudosOf(r).length === 4,
    JSON.stringify(r),
  );

  // ─── 8. Les règles de `set_like` ───────────────────────────────────────
  console.log('Les règles du cœur');
  r = await like(owner, bento);
  check('jamais le sien', r.error === 'like_not_allowed', JSON.stringify(r));
  r = await like(alice, crypto.randomUUID());
  check('jamais un bento inconnu', r.error === 'bento_not_found', JSON.stringify(r));
  r = await like(bob, draft);
  check('jamais un bento hors ligne', r.error === 'bento_not_found', JSON.stringify(r));
  await call(owner.client, 'set_block', { p_blocked: other.id, p_on: true });
  r = await like(other, bento);
  check('jamais chez qui vous a bloqué', r.error === 'like_not_allowed', JSON.stringify(r));
  r = await like(bob, bento, false);
  check(
    'le retirer rend le nombre et l’état',
    row(r.data)?.likes === 3 && row(r.data)?.liked === false,
    JSON.stringify(r),
  );
  r = await likers(owner.client, bento);
  check(
    'et le retire de la liste',
    !pseudosOf(r).includes(bob.pseudo) && r.data?.total === 3,
    JSON.stringify(r),
  );

  // ─── 9. Les pages (D9) ─────────────────────────────────────────────────
  console.log('Les pages');
  const crowd = await giveBento(owner, { slug: 'foule', primary: false });
  {
    const people = [];
    for (let i = 0; i < 52; i += 1) {
      const email = `c54-foule-${i}-${tag}@recette.test`;
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (error || !data.user) throw new Error(`foule : ${error?.message}`);
      created.add(data.user.id);
      people.push({ id: data.user.id, pseudo: `f54x${i}x${tag}` });
    }
    const { error: e1 } = await admin
      .from('users')
      .insert(people.map((p) => ({ ...p, terms_accepted_at: new Date().toISOString() })));
    if (e1) throw new Error(`foule, profils : ${e1.message}`);
    // Tous à la même date : seul l'identifiant départage les pages.
    const { error: e2 } = await admin
      .from('bento_likes')
      .insert(
        people.map((p) => ({
          bento_id: crowd,
          user_id: p.id,
          named: true,
          created_at: '2026-12-20T10:00:00Z',
        })),
      );
    if (e2) throw new Error(`foule, cœurs : ${e2.message}`);

    r = await likers(owner.client, crowd, { p_limit: 1000 });
    check(
      '50 lignes au plus, le total entier',
      pseudosOf(r).length === 50 && r.data?.total === 52,
      `${pseudosOf(r).length} lignes`,
    );
    const last = r.data?.people?.at(-1);
    const next = await likers(owner.client, crowd, {
      p_before: last?.liked_at,
      p_before_id: last?.user_id,
    });
    const all = [...pseudosOf(r), ...pseudosOf(next)];
    check(
      'la suite, sans trou ni doublon, à dates égales',
      all.length === 52 && new Set(all).size === 52,
      `${all.length} lignes, ${new Set(all).size} comptes`,
    );
    check('la suite rend le même total', next.data?.total === 52, JSON.stringify(next.data?.total));
    r = await likers(owner.client, crowd, { p_limit: 0 });
    check('une ligne au moins', pseudosOf(r).length === 1, `${pseudosOf(r).length} lignes`);
    r = await likers(other.client, crowd, { p_before: last?.liked_at, p_before_id: last?.user_id });
    check(
      "la deuxième page d'un autre non plus",
      r.data === null && r.error === null,
      JSON.stringify(r),
    );
  }

  // ─── 10. L'export et la suppression (D12) ──────────────────────────────
  console.log("L'export et la suppression");
  await oldLike(carol, crowd);
  r = await call(carol.client, 'my_social_export', {});
  {
    const likes = r.data?.likes ?? [];
    check(
      'chaque cœur dit s’il donne un nom',
      likes.find((l) => l.bento_id === bento)?.named === true &&
        likes.find((l) => l.bento_id === crowd)?.named === false,
      JSON.stringify(likes),
    );
    check(
      'les autres parts toujours là',
      ['comments', 'blocks', 'whys', 'achievements'].every((k) => Array.isArray(r.data?.[k])) &&
        Array.isArray(r.data?.follows?.followers) &&
        'seen_at' in (r.data?.notifications ?? {}) &&
        'visible' in (r.data?.social_links ?? {}),
      JSON.stringify(Object.keys(r.data ?? {})),
    );
  }
  r = await call(owner.client, 'my_social_export', {});
  check('le sien ne dit pas qui a aimé ses bentos', !JSON.stringify(r.data).includes(alice.id), '');
  r = await call(named.client, 'delete_own_account', {});
  check('supprimer son compte', !r.error, r.error ?? '');
  created.delete(named.id);
  registered.push(named.id);
  r = await likers(owner.client, bento);
  check(
    'emporte son cœur et son nom',
    r.data?.total === 2 && pseudosOf(r).length === 2 && !pseudosOf(r).includes(named.pseudo),
    JSON.stringify(r),
  );

  // ─── 11. Les versions publiées ─────────────────────────────────────────
  console.log('Les versions publiées');
  r = await call(alice.client, 'bento_social', { p_bentos: [bento] });
  check(
    '`bento_social` rend les mêmes colonnes, sans nom',
    same(Object.keys(row(r.data) ?? {}).sort(), [
      'accepts_comments',
      'accepts_likes',
      'bento_id',
      'comments',
      'liked',
      'likes',
    ]),
    JSON.stringify(row(r.data)),
  );
  r = await oldLike(alice, bento, false);
  check(
    '`set_like` retire encore un cœur nommé',
    row(r.data)?.liked === false && row(r.data)?.likes === 1,
    JSON.stringify(r),
  );
}

async function cleanup() {
  if (switchBefore !== null) await setSwitch(switchBefore).catch(() => {});
  const ids = [...created];
  if (ids.length > 0) await admin.from('users').delete().in('id', ids);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  if (registered.length > 0)
    await admin.from('user_deletions').delete().in('deleted_user_id', registered);
}

try {
  await run();
} catch (error) {
  failures += 1;
  console.log(`  ECHEC le passage s'est interrompu : ${error.message}`);
} finally {
  await cleanup();
}

console.log(failures === 0 ? '\nAucun échec.' : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);
