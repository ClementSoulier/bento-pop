/* eslint-env node */
/**
 * Contrôles « les push des abonnés, des j'aime et des commentaires »,
 * chantier 40, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes, et à la clé de
 * service pour ce que le back-office appellera : ce qu'il garde vit dans les
 * déclencheurs, les fonctions et les droits de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> \
 *   node scripts/check-push-social.mjs
 *
 * `DB_CONTAINER`, facultatif, ouvre les contrôles 4 et 9 : l'appel au
 * back-office, reçu par un petit serveur local que la base joint par
 * `host.docker.internal`, et la purge de nuit. Sans lui, ils sont sautés, et
 * le script le dit.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec.
 *
 * Ce que ces contrôles gardent, §5.2, §5.3 et §6 de la spécification :
 *
 *    1. les quatre réglages par appareil, allumés d'office, réglables, remis
 *       à leur défaut au changement de propriétaire (D3) ;
 *    2. aucun accès client au journal ni aux fonctions de l'envoi ;
 *    3. le journal : une ligne par geste, jamais vers soi, jamais deux fois
 *       (D9), jamais pour un geste rapporté (D11, D24), la première
 *       publication seule (D13) ;
 *    4. l'appel au back-office, un par geste, toutes ses lignes ensemble ;
 *    5. le geste relu : défait, bloqué, masqué, dépublié, réglage ou
 *       interrupteur éteint (D10, D12) ;
 *    6. prendre au geste : une fois, même à deux appels simultanés ; un
 *       j'aime attend si un push de j'aime est parti dans l'heure (D8) ;
 *    7. le battement : les j'aime groupés une heure après, les gestes ratés
 *       repris, les trop vieux rangés (D2, D17) ;
 *    8. les tickets et la santé acceptent la sorte `social` ;
 *    9. la purge de nuit, à 30 jours (D9) ;
 *   10. supprimer un compte emporte son journal ;
 *   11. la réclamation d'un profil invité (chantier 35) passe, sans profil
 *       comme en fusion, et rien ne sonne de ce qu'elle déplace (D24, D25).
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

/**
 * `supabase-js` construit un client temps réel dès `createClient`, qui
 * réclame un WebSocket natif absent de Node 20 : même parade que
 * `check-account.mjs`. Sans stockage, aucune session n'est rangée.
 */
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
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const tag = Math.random().toString(36).slice(2, 7);
/** Les comptes d'authentification créés. */
const created = new Set();
/** Les profils créés, par identifiant. */
const profiles = new Set();
let healthBefore = null;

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
 * au bout de `keep.tsx` (chantier 28), posée à la clé de service.
 */
async function kept(name) {
  const account = await anonymous();
  const email = `c40-${name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, { email, email_confirm: true });
  if (error) throw new Error(`garder ${name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

/** Un profil et son bento publié, comme après la première publication. */
async function member(name, { approval = false, published = true } = {}) {
  const account = await kept(name);
  const pseudo = `c40${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString(), follow_approval: approval });
  if (error) throw new Error(`profil ${name} : ${error.message}`);
  profiles.add(account.id);
  const bento = await giveBento(account.id, { slug: 'mon-bento', primary: true, published });
  return { ...account, pseudo, bentoId: bento.id };
}

/** Un profil invité, comme le crée le back-office : sans compte (chantier 35). */
async function editorial(name) {
  const pseudo = `c40${name}${tag}`.slice(0, 20);
  const { data, error } = await admin
    .from('users')
    .insert({ pseudo, display_name: `Invité ${name}`, kind: 'editorial' })
    .select('id, pseudo')
    .single();
  if (error) throw new Error(`invité ${name} : ${error.message}`);
  profiles.add(data.id);
  return data;
}

/**
 * Un bento, publié maintenant, à une date passée (`ago`, en millisecondes),
 * ou pas du tout.
 */
async function giveBento(userId, { slug, primary = false, published = true, ago = 0 }) {
  const { data, error } = await admin
    .from('bentos')
    .insert({
      user_id: userId,
      slug,
      is_primary: primary,
      published_at: published ? new Date(Date.now() - ago).toISOString() : null,
    })
    .select('id')
    .single();
  if (error) throw new Error(`bento ${slug} : ${error.message}`);
  return data;
}

async function publish(bentoId, on) {
  const { error } = await admin
    .from('bentos')
    .update({ published_at: on ? new Date().toISOString() : null })
    .eq('id', bentoId);
  if (error) throw new Error(`publication : ${error.message}`);
}

const one = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
};

/** Appelle une fonction ; rend `{ data, error }`, l'erreur réduite à son message. */
async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? error.message : null };
}
const must = async (client, fn, args) => {
  const r = await call(client, fn, args);
  if (r.error) throw new Error(`${fn} : ${r.error}`);
  return r.data;
};

const like = (account, bentoId, on = true) => must(account.client, 'set_like', { p_bento: bentoId, p_liked: on });
const follow = (account, userId, on = true) => must(account.client, 'set_follow', { p_user: userId, p_on: on });
const comment = async (account, bentoId, body) => {
  const data = await must(account.client, 'post_comment', { p_bento: bentoId, p_body: body });
  const id = (Array.isArray(data) ? data[0] : data)?.id;
  if (!id) throw new Error(`commentaire : ${JSON.stringify(data)}`);
  return id;
};
const block = (account, userId, on = true) => must(account.client, 'set_block', { p_blocked: userId, p_on: on });

async function userSetting(userId, column, value) {
  const { error } = await admin.from('users').update({ [column]: value }).eq('id', userId);
  if (error) throw new Error(`réglage ${column} : ${error.message}`);
}
async function appSwitch(column, value) {
  const { error } = await admin.from('app_config').update({ [column]: value }).eq('id', 1);
  if (error) throw new Error(`interrupteur ${column} : ${error.message}`);
}

/** Les lignes du journal d'un destinataire, d'une sorte, plus anciennes d'abord. */
const journal = (recipientId, kind) => {
  let q = admin.from('push_social_events').select('*').eq('recipient_id', recipientId).order('created_at');
  if (kind) q = q.eq('kind', kind);
  return one(q);
};
const eventRow = async (id) => one(admin.from('push_social_events').select('*').eq('id', id).single());
const verdict = (id) => must(admin, 'push_social_verdict', { p_event: id });
const take = async (ids) => (await must(admin, 'push_social_take', { p_ids: ids })) ?? [];
const due = async () => (await must(admin, 'push_social_due', {})) ?? [];

/** Lit et écrit la base par `psql` dans le conteneur ; seulement avec `DB_CONTAINER`. */
function psql(sql) {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql], {
    encoding: 'utf8',
  }).trim();
}

/** Deux items du catalogue local, de catégories différentes, pour remplir des cases. */
async function twoItems() {
  const items = await one(admin.from('items').select('id, category_id').not('category_id', 'is', null).limit(50));
  const picked = [];
  for (const item of items) {
    if (!picked.some((p) => p.category_id === item.category_id)) picked.push(item);
    if (picked.length === 2) break;
  }
  if (picked.length < 2) throw new Error('le catalogue local n’a pas deux catégories');
  return picked;
}

async function main() {
  const owner = await member('proprio');
  const fan = await member('fan');
  const closed = await member('ferme', { approval: true });
  const visitor = await anonymous();

  // ── 1. Les réglages par appareil ─────────────────────────────────────
  section('1. Les réglages par appareil (D3)');
  const token = `ExponentPushToken[c40-${tag}-a]`;
  let r = await call(owner.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
  const dev = r.data;
  check(
    'un appareil neuf a ses quatre réglages allumés',
    !r.error && dev?.social_followers && dev?.social_likes && dev?.social_comments && dev?.social_following,
    r.error ?? JSON.stringify(dev),
  );
  {
    const { error } = await owner.client
      .from('push_tokens')
      .update({ social_likes: false, social_following: false })
      .eq('id', dev.id);
    const back = await one(admin.from('push_tokens').select('*').eq('id', dev.id).single());
    check('son titulaire les règle', !error && !back.social_likes && !back.social_following && back.social_comments, error?.message ?? '');
    const { data: other } = await fan.client.from('push_tokens').update({ social_comments: false }).eq('id', dev.id).select();
    const again = await one(admin.from('push_tokens').select('social_comments').eq('id', dev.id).single());
    check('personne d’autre', (other ?? []).length === 0 && again.social_comments === true);
  }
  r = await call(owner.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
  check('le même compte qui revient les garde', !r.error && r.data?.social_likes === false, r.error ?? '');
  r = await call(fan.client, 'register_push_token', { p_token: token, p_platform: 'ios' });
  check(
    'un autre compte sur le téléphone les retrouve allumés',
    !r.error && r.data?.user_id === fan.id && r.data?.social_likes && r.data?.social_following,
    r.error ?? JSON.stringify(r.data),
  );

  // ── 2. Aucun accès client ────────────────────────────────────────────
  section('2. Aucun accès client');
  for (const [who, client] of [
    ['un compte', fan.client],
    ['la clé anonyme', anonClient()],
  ]) {
    const { data, error } = await client.from('push_social_events').select('id').limit(1);
    check(`${who} ne lit pas le journal`, Boolean(error) || (data ?? []).length === 0, error?.code ?? `${data?.length} ligne(s)`);
    const { error: insertError } = await client
      .from('push_social_events')
      .insert({ kind: 'follow', recipient_id: owner.id, actor_id: fan.id });
    check(`${who} n’y écrit pas`, Boolean(insertError));
    for (const [fn, args] of [
      ['push_social_take', { p_ids: [] }],
      ['push_social_due', {}],
      ['push_social_verdict', { p_event: owner.id }],
      ['push_social_record', { p_kind: 'follow', p_recipient: owner.id, p_actor: fan.id, p_bento: null, p_comment: null }],
      ['push_social_post', { p_ids: [] }],
      ['push_social_message', { p_ids: [], p_likes: 1 }],
    ]) {
      const res = await call(client, fn, args);
      check(`${who} n’exécute pas ${fn}`, Boolean(res.error));
    }
  }
  {
    const { error } = await admin.from('push_social_events').select('id').limit(1);
    check('la clé de service lit le journal', !error, error?.message ?? '');
  }

  // ── 3. Le journal des gestes ─────────────────────────────────────────
  section('3. Le journal des gestes (D9, D11, D13, D24)');
  await like(visitor, owner.bentoId);
  let rows = await journal(owner.id, 'like');
  check(
    'un j’aime, même d’un compte sans profil, écrit une ligne',
    rows.length === 1 && rows[0].actor_id === visitor.id && rows[0].bento_id === owner.bentoId && !rows[0].sent_at && !rows[0].skipped,
    JSON.stringify(rows),
  );
  await like(visitor, owner.bentoId, false);
  await like(visitor, owner.bentoId, true);
  rows = await journal(owner.id, 'like');
  check('retiré puis remis, il ne s’écrit pas deux fois', rows.length === 1, `${rows.length} ligne(s)`);
  await like(fan, owner.bentoId);
  rows = await journal(owner.id, 'like');
  check('un deuxième compte, une deuxième ligne', rows.length === 2);

  const c1 = await comment(fan, owner.bentoId, 'Trop bien, Dune en premier !');
  rows = await journal(owner.id, 'comment');
  check('un commentaire écrit une ligne, le commentaire avec', rows.length === 1 && rows[0].comment_id === c1 && rows[0].actor_id === fan.id, JSON.stringify(rows));
  await comment(owner, owner.bentoId, 'Merci à tous');
  rows = await journal(owner.id, 'comment');
  check('commenter son propre bento ne s’écrit pas', rows.length === 1, `${rows.length} ligne(s)`);
  const ownLikes = await one(admin.from('push_social_events').select('id').eq('actor_id', owner.id));
  check('rien au journal vers soi-même', ownLikes.length === 0);

  await follow(fan, owner.id);
  rows = await journal(owner.id, 'follow');
  check('suivre un compte ouvert écrit « follow »', rows.length === 1 && rows[0].actor_id === fan.id);
  await follow(fan, owner.id, false);
  await follow(fan, owner.id, true);
  rows = await journal(owner.id, 'follow');
  check('défait puis refait, une seule ligne (D9)', rows.length === 1, `${rows.length} ligne(s)`);

  await follow(fan, closed.id);
  rows = await journal(closed.id);
  check('suivre un compte qui valide écrit « follow_request »', rows.length === 1 && rows[0].kind === 'follow_request', JSON.stringify(rows.map((x) => x.kind)));
  await must(closed.client, 'answer_follow', { p_follower: fan.id, p_accept: true });
  rows = await journal(closed.id);
  check('accepter la demande n’écrit rien de plus', rows.length === 1, JSON.stringify(rows.map((x) => x.kind)));

  // La fusion d'un profil invité (chantier 35) réinsère des abonnements à
  // leur date d'origine : ils ne doivent pas sonner.
  {
    const old = await member('ancien');
    const { error } = await admin.from('account_follows').insert({
      follower_id: old.id,
      followed_id: fan.id,
      status: 'accepted',
      created_at: new Date(Date.now() - 86_400_000).toISOString(),
      accepted_at: new Date(Date.now() - 86_400_000).toISOString(),
    });
    if (error) throw new Error(`abonnement rapporté : ${error.message}`);
    rows = await journal(fan.id, 'follow');
    check('un abonnement rapporté à sa date d’origine ne s’écrit pas (D24)', rows.length === 0, `${rows.length} ligne(s)`);
  }

  // Publications : `fan` suit `owner`, accepté ; `requester` attend chez `closed`.
  const requester = await member('demandeur');
  await follow(requester, closed.id);
  const second = await giveBento(owner.id, { slug: 'second', published: false });
  await publish(second.id, true);
  rows = await journal(fan.id, 'followed_bento');
  check(
    'une première publication écrit une ligne par abonné accepté',
    rows.length === 1 && rows[0].bento_id === second.id && rows[0].actor_id === owner.id,
    JSON.stringify(rows),
  );
  await publish(second.id, false);
  await publish(second.id, true);
  rows = await journal(fan.id, 'followed_bento');
  check('dépublier puis republier ne réécrit rien (D13)', rows.length === 1, `${rows.length} ligne(s)`);
  const third = await giveBento(owner.id, { slug: 'troisieme' });
  rows = await journal(fan.id, 'followed_bento');
  check('un bento créé déjà publié s’écrit aussi', rows.some((x) => x.bento_id === third.id));
  const closedBento = await giveBento(closed.id, { slug: 'second' });
  rows = await journal(requester.id, 'followed_bento');
  const fanOnClosed = (await journal(fan.id, 'followed_bento')).filter((x) => x.bento_id === closedBento.id);
  check('un abonné en attente n’est pas prévenu, un accepté oui', rows.length === 0 && fanOnClosed.length === 1, `${rows.length} / ${fanOnClosed.length}`);
  const backdated = await giveBento(owner.id, { slug: 'rapporte', ago: 86_400_000 });
  rows = (await journal(fan.id, 'followed_bento')).filter((x) => x.bento_id === backdated.id);
  check('une publication rapportée à sa date ne s’écrit pas (D24)', rows.length === 0);

  // ── 4. L'appel au back-office ────────────────────────────────────────
  section('4. L’appel au back-office (§6.2, D23)');
  if (!DB_CONTAINER) {
    console.log('  saut  DB_CONTAINER absent');
  } else {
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
    const port = server.address().port;
    psql(
      `select vault.create_secret('http://host.docker.internal:${port}', 'push_webhook_url'), vault.create_secret('recette', 'push_webhook_token')`,
    );
    const socialAfter = async (from, count) => {
      const deadline = Date.now() + 8000;
      for (;;) {
        const got = received.slice(from).flatMap((q) => {
          try {
            const body = JSON.parse(q.body);
            return body.type === 'social' ? [{ ...body, url: q.url, auth: q.auth }] : [];
          } catch {
            return [];
          }
        });
        if (got.length >= count || Date.now() > deadline) return got;
        await sleep(200);
      }
    };
    try {
      const liker = await anonymous();
      let from = received.length;
      await like(liker, owner.bentoId);
      const likeRow = (await journal(owner.id, 'like')).find((x) => x.actor_id === liker.id);
      let got = await socialAfter(from, 1);
      check(
        'un j’aime appelle /api/push, avec son identifiant et le jeton',
        got.length === 1 && got[0].url === '/api/push' && got[0].auth === 'Bearer recette' && JSON.stringify(got[0].ids) === JSON.stringify([likeRow?.id]),
        JSON.stringify(got),
      );
      const late = await member('abonne2');
      from = received.length;
      await follow(late, owner.id);
      got = await socialAfter(from, 1);
      check('un abonnement appelle aussi', got.length === 1, `${got.length} appel(s)`);
      from = received.length;
      const fourth = await giveBento(owner.id, { slug: 'quatrieme' });
      got = await socialAfter(from, 1);
      const pubIds = (await one(admin.from('push_social_events').select('id').eq('bento_id', fourth.id))).map((x) => x.id).sort();
      check(
        'une publication à deux abonnés : un seul appel, ses deux lignes',
        got.length === 1 && pubIds.length === 2 && JSON.stringify([...got[0].ids].sort()) === JSON.stringify(pubIds),
        JSON.stringify(got.map((g) => g.ids)),
      );
      from = received.length;
      await like(liker, owner.bentoId, false);
      await like(liker, owner.bentoId, true);
      await sleep(1500);
      got = await socialAfter(from, 0);
      check('un geste déjà au journal n’appelle plus', got.length === 0, `${got.length} appel(s)`);
    } finally {
      psql(`delete from vault.secrets where name in ('push_webhook_url', 'push_webhook_token')`);
      server.close();
    }
  }

  // ── 5. Le geste relu ─────────────────────────────────────────────────
  section('5. Le geste relu (D10, D12)');
  const L = (await journal(owner.id, 'like')).find((x) => x.actor_id === visitor.id);
  check('un j’aime présent peut partir', (await verdict(L.id)) === null);
  await like(visitor, owner.bentoId, false);
  check('retiré : « undone »', (await verdict(L.id)) === 'undone');
  await like(visitor, owner.bentoId, true);
  check('remis : il peut repartir', (await verdict(L.id)) === null);
  await userSetting(owner.id, 'accept_likes', false);
  check('le propriétaire refuse les j’aime : « setting »', (await verdict(L.id)) === 'setting');
  await userSetting(owner.id, 'accept_likes', true);
  await block(owner, visitor.id);
  check('le propriétaire a bloqué l’auteur : « blocked »', (await verdict(L.id)) === 'blocked');
  await block(owner, visitor.id, false);
  await block(visitor, owner.id);
  check('l’auteur a bloqué le propriétaire : « blocked »', (await verdict(L.id)) === 'blocked');
  await block(visitor, owner.id, false);
  await publish(owner.bentoId, false);
  check('le bento dépublié : « unpublished »', (await verdict(L.id)) === 'unpublished');
  await publish(owner.bentoId, true);
  await appSwitch('notifications_enabled', false);
  check('l’interrupteur des notifications éteint : « disabled »', (await verdict(L.id)) === 'disabled');
  await appSwitch('notifications_enabled', true);

  const C = (await journal(owner.id, 'comment'))[0];
  check('un commentaire visible peut partir', (await verdict(C.id)) === null);
  await one(admin.from('bento_comments').update({ status: 'hidden', hidden_at: new Date().toISOString() }).eq('id', C.comment_id).select('id'));
  check('masqué par l’équipe : « hidden »', (await verdict(C.id)) === 'hidden');
  await one(admin.from('bento_comments').update({ status: 'visible', hidden_at: null }).eq('id', C.comment_id).select('id'));
  await userSetting(owner.id, 'accept_comments', false);
  check('le propriétaire refuse les commentaires : « setting »', (await verdict(C.id)) === 'setting');
  await userSetting(owner.id, 'accept_comments', true);
  await appSwitch('comments_enabled', false);
  check('les commentaires éteints : « disabled »', (await verdict(C.id)) === 'disabled');
  await appSwitch('comments_enabled', true);

  const F = (await journal(owner.id, 'follow'))[0];
  check('un abonnement présent peut partir', (await verdict(F.id)) === null);
  await follow(fan, owner.id, false);
  check('défait : « undone »', (await verdict(F.id)) === 'undone');
  const B = (await journal(fan.id, 'followed_bento')).find((x) => x.bento_id === second.id);
  check('la publication d’un compte qu’on ne suit plus : « undone »', (await verdict(B.id)) === 'undone');
  await follow(fan, owner.id, true);
  check('refait : il peut repartir', (await verdict(F.id)) === null);
  check('la publication aussi', (await verdict(B.id)) === null);
  await appSwitch('follows_enabled', false);
  check('les abonnements éteints : « disabled »', (await verdict(F.id)) === 'disabled');
  await appSwitch('follows_enabled', true);

  const requestRow = (await journal(closed.id, 'follow_request'))[0];
  check('une demande acceptée avant l’envoi : « undone »', (await verdict(requestRow.id)) === 'undone');
  const pending = (await journal(closed.id, 'follow_request')).find((x) => x.actor_id === requester.id);
  check('une demande en attente peut partir', pending && (await verdict(pending.id)) === null);
  check('un identifiant inconnu : « missing »', (await verdict(crypto.randomUUID())) === 'missing');

  // ── 6. Prendre au geste ──────────────────────────────────────────────
  section('6. Prendre au geste (D8, D21)');
  const star = await member('vedette');
  const [i1, i2] = await twoItems();
  await one(
    admin
      .from('bento_items')
      .insert([
        { bento_id: star.bentoId, category_id: i1.category_id, item_id: i1.id, added_at: new Date().toISOString() },
        { bento_id: star.bentoId, category_id: i2.category_id, item_id: i2.id, added_at: new Date().toISOString() },
      ])
      .select('bento_id'),
  );
  const a1 = await anonymous();
  const a2 = await anonymous();
  const a3 = await anonymous();
  await like(a1, star.bentoId);
  const x1 = (await journal(star.id, 'like'))[0];
  let msgs = await take([x1.id]);
  check(
    'le premier j’aime part, sans nommer personne',
    msgs.length === 1 && msgs[0].kind === 'like' && msgs[0].likes === 1 && msgs[0].actor_pseudo === null &&
      msgs[0].bento_slug === 'mon-bento' && msgs[0].bento_owner_pseudo === star.pseudo && msgs[0].recipient_id === star.id,
    JSON.stringify(msgs),
  );
  check('il compte les cases du bento', msgs[0]?.cases === 2, String(msgs[0]?.cases));
  check('la ligne est marquée envoyée', Boolean((await eventRow(x1.id)).sent_at));
  msgs = await take([x1.id]);
  check('reprise, elle ne repart pas', msgs.length === 0);
  await like(a2, star.bentoId);
  const x2 = (await journal(star.id, 'like')).find((x) => x.actor_id === a2.id);
  msgs = await take([x2.id]);
  const x2after = await eventRow(x2.id);
  check('le j’aime suivant de l’heure attend', msgs.length === 0 && !x2after.sent_at && !x2after.skipped, JSON.stringify(x2after));

  const c2 = await comment(fan, star.bentoId, 'Quel bento');
  const cRow = (await journal(star.id, 'comment')).find((x) => x.comment_id === c2);
  msgs = await take([cRow.id]);
  check(
    'un commentaire part, son texte et son auteur avec',
    msgs.length === 1 && msgs[0].comment_body === 'Quel bento' && msgs[0].actor_pseudo === fan.pseudo && msgs[0].likes === null,
    JSON.stringify(msgs),
  );
  await follow(fan, star.id);
  const fRow = (await journal(star.id, 'follow'))[0];
  await follow(fan, star.id, false);
  msgs = await take([fRow.id]);
  check('un geste défait avant l’envoi ne part pas, et le dit', msgs.length === 0 && (await eventRow(fRow.id)).skipped === 'undone');

  const c3 = await comment(fan, star.bentoId, 'Encore un');
  const c3Row = (await journal(star.id, 'comment')).find((x) => x.comment_id === c3);
  const both = await Promise.all([take([c3Row.id]), take([c3Row.id])]);
  check('deux appels simultanés : un seul push', both.flat().length === 1, `${both.flat().length}`);

  const fresh = await member('frais');
  const b1 = await anonymous();
  const b2 = await anonymous();
  await Promise.all([like(b1, fresh.bentoId), like(b2, fresh.bentoId)]);
  const freshRows = await journal(fresh.id, 'like');
  const race = await Promise.all(freshRows.map((x) => take([x.id])));
  check('deux j’aime simultanés sur un bento : un seul part tout de suite', race.flat().length === 1, `${race.flat().length}`);

  // ── 7. Le battement ──────────────────────────────────────────────────
  section('7. Le battement (D2, D8, D17)');
  await like(a3, star.bentoId);
  const x3 = (await journal(star.id, 'like')).find((x) => x.actor_id === a3.id);
  await take([x3.id]);
  let ticks = (await due()).filter((m) => m.bento_id === star.bentoId);
  check('moins d’une heure après le premier : rien', ticks.length === 0, JSON.stringify(ticks));
  const backInTime = async (bentoId) =>
    one(
      admin
        .from('push_social_events')
        .update({ sent_at: new Date(Date.now() - 61 * 60_000).toISOString() })
        .eq('bento_id', bentoId)
        .eq('kind', 'like')
        .not('sent_at', 'is', null)
        .select('id'),
    );
  await backInTime(star.bentoId);
  ticks = (await due()).filter((m) => m.bento_id === star.bentoId);
  check(
    'une heure après : un seul push, « 2 personnes »',
    ticks.length === 1 && ticks[0].likes === 2 && [...ticks[0].event_ids].sort().join() === [x2.id, x3.id].sort().join(),
    JSON.stringify(ticks),
  );
  check('ses lignes sont marquées envoyées', Boolean((await eventRow(x2.id)).sent_at && (await eventRow(x3.id)).sent_at));
  ticks = (await due()).filter((m) => m.bento_id === star.bentoId);
  check('le battement suivant ne renvoie rien', ticks.length === 0);

  const a4 = await anonymous();
  await like(a4, star.bentoId);
  const x4 = (await journal(star.id, 'like')).find((x) => x.actor_id === a4.id);
  await take([x4.id]);
  await like(a4, star.bentoId, false);
  await backInTime(star.bentoId);
  ticks = (await due()).filter((m) => m.bento_id === star.bentoId);
  check('un j’aime retiré pendant l’attente ne compte pas', ticks.length === 0 && (await eventRow(x4.id)).skipped === 'undone', JSON.stringify(ticks));

  {
    const other = await member('tardif');
    await follow(other, star.id);
    const lateRow = (await journal(star.id, 'follow')).find((x) => x.actor_id === other.id);
    // Le déclencheur n'a pas pu joindre le back-office : la ligne attend.
    await one(
      admin
        .from('push_social_events')
        .update({ created_at: new Date(Date.now() - 2 * 60_000).toISOString() })
        .eq('id', lateRow.id)
        .select('id'),
    );
    ticks = (await due()).filter((m) => m.event_ids.includes(lateRow.id));
    check('un geste que le déclencheur n’a pas passé est repris (D17)', ticks.length === 1 && ticks[0].kind === 'follow' && ticks[0].actor_pseudo === other.pseudo, JSON.stringify(ticks));

    const expired = await member('vieux');
    await follow(expired, star.id);
    const oldRow = (await journal(star.id, 'follow')).find((x) => x.actor_id === expired.id);
    await one(
      admin
        .from('push_social_events')
        .update({ created_at: new Date(Date.now() - 25 * 3_600_000).toISOString() })
        .eq('id', oldRow.id)
        .select('id'),
    );
    ticks = (await due()).filter((m) => m.event_ids.includes(oldRow.id));
    check('passé 24 heures, il se range sans partir', ticks.length === 0 && (await eventRow(oldRow.id)).skipped === 'expired');
  }

  // ── 8. Les tickets et la santé ───────────────────────────────────────
  section('8. Les tickets et la santé (§6.4)');
  {
    const device = (await one(admin.from('push_tokens').select('id').eq('token', token).single())).id;
    const { error } = await admin
      .from('push_tickets')
      .insert({ ticket_id: `c40-${tag}`, token_id: device, kind: 'social', social_event_id: x1.id });
    check('un ticket de sorte « social », relié à son geste', !error, error?.message ?? '');
    const { error: badKind } = await admin.from('push_tickets').insert({ ticket_id: `c40-${tag}-x`, token_id: device, kind: 'autre' });
    check('une sorte inconnue reste refusée', Boolean(badKind));
    const { error: oldKind } = await admin.from('push_tickets').insert({ ticket_id: `c40-${tag}-i`, token_id: device, kind: 'item_moderated' });
    check('les sortes du 17 restent acceptées', !oldKind, oldKind?.message ?? '');
    healthBefore = await one(admin.from('push_health').select('*').eq('id', true).single());
    const { error: healthError } = await admin.from('push_health').update({ last_sent_kind: 'social' }).eq('id', true);
    check('la santé retient un envoi social', !healthError, healthError?.message ?? '');
  }

  // ── 9. La purge de nuit ──────────────────────────────────────────────
  section('9. La purge de nuit (D9)');
  if (!DB_CONTAINER) {
    console.log('  saut  DB_CONTAINER absent');
  } else {
    const rowsNow = await journal(star.id, 'comment');
    const [oldId, youngId] = [rowsNow[0].id, rowsNow[1].id];
    psql(`update public.push_social_events set created_at = now() - interval '31 days' where id = '${oldId}'`);
    psql(`update public.push_social_events set created_at = now() - interval '29 days' where id = '${youngId}'`);
    psql('select public.push_purge()');
    const left = (await journal(star.id, 'comment')).map((x) => x.id);
    check('passé 30 jours, la ligne part ; avant, elle reste', !left.includes(oldId) && left.includes(youngId), JSON.stringify(left));
  }

  // ── 10. Supprimer un compte ──────────────────────────────────────────
  section('10. Supprimer un compte');
  {
    const before = (await journal(star.id)).length;
    await admin.from('users').delete().eq('id', star.id);
    await admin.auth.admin.deleteUser(star.id);
    created.delete(star.id);
    profiles.delete(star.id);
    const after = (await journal(star.id)).length;
    check('le journal du destinataire part avec lui', before > 0 && after === 0, `${before} → ${after}`);
  }

  // ── 11. La réclamation d'un profil invité ────────────────────────────
  section('11. La réclamation d’un profil invité (chantier 35, D24, D25)');
  {
    const issue = (guestId) => must(admin, 'admin_issue_guest_code', { p_user: guestId, p_admin: 'recette@local' });
    const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

    // Sans profil : le profil invité prend l'identifiant du compte, et le
    // j'aime que le compte lui avait laissé devient un geste vers soi.
    const guest = await editorial('invite');
    const guestBento = await giveBento(guest.id, { slug: 'son-bento', primary: true, ago: 86_400_000 });
    const claimer = await kept('reclame');
    await like(claimer, guestBento.id);
    const [row] = await journal(guest.id, 'like');
    check('son j’aime au profil invité s’écrit', row?.actor_id === claimer.id, JSON.stringify(row));
    const r = await call(claimer.client, 'claim_guest_profile', {
      p_code: await issue(guest.id),
      p_terms_accepted_at: new Date().toISOString(),
    });
    profiles.add(claimer.id);
    check('la réclamation passe quand même', !r.error && r.data?.merged === false, JSON.stringify(r));
    if (row) {
      const moved = await one(admin.from('push_social_events').select('*').eq('id', row.id).maybeSingle());
      check(
        'sa ligne suit le profil, devenue un geste vers soi',
        moved?.recipient_id === claimer.id && moved?.actor_id === claimer.id,
        JSON.stringify(moved),
      );
      check('elle ne part pas : « undone »', (await verdict(row.id)) === 'undone');
      const got = await take([row.id]);
      check('prise, elle se range sans partir', got.length === 0 && (await eventRow(row.id)).skipped === 'undone');
    }

    // La règle seule, sans le j'aime effacé qui la masque : un commentaire du
    // propriétaire sur son bento, inscrit vers lui-même, ne part pas non plus.
    const ownComment = await comment(claimer, guestBento.id, 'Mon bento à moi');
    const { data: selfRow, error: selfError } = await admin
      .from('push_social_events')
      .insert({ kind: 'comment', recipient_id: claimer.id, actor_id: claimer.id, bento_id: guestBento.id, comment_id: ownComment })
      .select('id')
      .single();
    check(
      'un geste vers soi, d’où qu’il vienne : « undone »',
      !selfError && (await verdict(selfRow.id)) === 'undone',
      selfError?.message ?? '',
    );

    // Avec un profil : la fusion efface l'invité et son journal, et les
    // abonnés qu'elle reprend à leur date ne sonnent pas (D24).
    const guest2 = await editorial('invite2');
    await giveBento(guest2.id, { slug: 'son-bento', primary: true, ago: 86_400_000 });
    const fan = await member('fidele');
    await follow(fan, guest2.id);
    const before = await journal(guest2.id, 'follow');
    check('un abonnement à l’invité s’écrit', before.length === 1, `${before.length} ligne(s)`);
    await one(
      admin
        .from('account_follows')
        .update({ created_at: days(2), accepted_at: days(2) })
        .eq('follower_id', fan.id)
        .eq('followed_id', guest2.id)
        .select('follower_id'),
    );
    const merger = await member('fusion');
    const r2 = await call(merger.client, 'claim_guest_profile', { p_code: await issue(guest2.id) });
    check('la fusion passe', !r2.error && r2.data?.merged === true, JSON.stringify(r2));
    check('le journal de l’invité part avec lui', (await journal(guest2.id)).length === 0);
    const inherited = (await journal(merger.id, 'follow')).filter((e) => e.actor_id === fan.id);
    const followsNow = await one(
      admin.from('account_follows').select('status').eq('follower_id', fan.id).eq('followed_id', merger.id),
    );
    check(
      'son abonné, repris à sa date, ne sonne pas',
      followsNow.length === 1 && inherited.length === 0,
      `${followsNow.length} abonnement(s), ${inherited.length} ligne(s)`,
    );
  }
}

async function cleanup() {
  await appSwitch('notifications_enabled', true).catch(() => {});
  await appSwitch('comments_enabled', true).catch(() => {});
  await appSwitch('follows_enabled', true).catch(() => {});
  if (healthBefore) {
    await admin
      .from('push_health')
      .update({ last_sent_kind: healthBefore.last_sent_kind })
      .eq('id', true)
      .then(() => {});
  }
  if (DB_CONTAINER) {
    try {
      psql(`delete from vault.secrets where name in ('push_webhook_url', 'push_webhook_token')`);
    } catch {
      // déjà retirés
    }
  }
  for (const id of profiles) await admin.from('users').delete().eq('id', id);
  for (const id of created) await admin.auth.admin.deleteUser(id);
  if (created.size > 0) {
    await admin.from('push_social_events').delete().in('actor_id', [...created]);
  }
}

try {
  await main();
} catch (error) {
  failures += 1;
  console.log(`  ECHEC le passage s'est interrompu : ${error.stack ?? error.message}`);
} finally {
  await cleanup();
}

console.log(failures === 0 ? '\nAucun échec.' : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);
