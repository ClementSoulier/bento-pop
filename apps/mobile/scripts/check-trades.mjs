/**
 * Contrôles des échanges de vignettes, chantier 47, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Même montage que
 * `check-events.mjs` : le vrai `supabase-js`, à la clé anonyme, avec de vrais
 * comptes ; `psql` pour vieillir un échange et pour les garde-fous.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-trades.mjs
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut. Tout ce
 * que le script crée est retiré à la fin, et les interrupteurs remis.
 *
 * Ce que ces contrôles gardent, §3 et §6 de `docs/UX-47-ECHANGE.md` :
 *
 *    1. tables et gestes de l'équipe fermés aux clients ; `search_path` ;
 *    2. à distance : les abonnés mutuels, leurs doubles qui me manquent ;
 *    3. les refus et leur ordre (§3.4) ;
 *    4. l'échange qui se fait : l'exemplaire, sa date, son histoire (§3.3) ;
 *    5. un double proposé ne l'est pas deux fois ; partis ensemble, un seul
 *       échange se fait ;
 *    6. refuser, annuler, laisser expirer ;
 *    7. en vrai : le jeton, le choix, les deux confirmations (§3.6) ;
 *    8. un blocage, un compte supprimé (T8) ;
 *    9. l'histoire et « un autre compte » (D40) ;
 *   10. Notifs et le journal des push (§3.8) ;
 *   11. le récap et le compteur de succès ;
 *   12. l'annulation par l'équipe, un compte coupé (§6).
 */
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const TARGET = process.env.TARGET;
const ANON_KEY = process.env.ANON_KEY;
const SERVICE_KEY = process.env.SERVICE_KEY;
const DB_CONTAINER = process.env.DB_CONTAINER;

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

const DAY = 24 * 60 * 60 * 1000;

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
const seriesIds = [];
const accounts = new Map();
let configBefore = null;

const DOCKER_PSQL = [
  'exec',
  '-i',
  DB_CONTAINER,
  'psql',
  '-U',
  'postgres',
  '-d',
  'postgres',
  '-v',
  'ON_ERROR_STOP=1',
];

function psql(sql) {
  return execFileSync('docker', [...DOCKER_PSQL, '-Atc', sql], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

/** Joue `sql` dans une transaction annulée ; rend le message d'erreur, ou `null`. */
function refused(sql) {
  try {
    execFileSync('docker', [...DOCKER_PSQL, '-qAt'], {
      input: `begin;\n${sql};\nrollback;\n`,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return null;
  } catch (error) {
    return String(error.stderr ?? error.message)
      .replace(/\s+/g, ' ')
      .trim();
  }
}

async function call(client, fn, args = {}) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? `${error.code ?? ''} ${error.message}` : null };
}

async function anonymous(name) {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  const account = { client, id: data.user.id, name };
  accounts.set(name, account);
  return account;
}

async function profile(account) {
  const pseudo = `c47${account.name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${account.name} : ${error.message}`);
  account.pseudo = pseudo;
  return account;
}

/** Garder son compte, comme au bout de `keep.tsx` (28) : l'adresse confirmée. */
async function keep(account) {
  const email = `c47-${account.name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, {
    email,
    email_confirm: true,
  });
  if (error) throw new Error(`garder ${account.name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

const anonymousMember = async (name) => profile(await anonymous(name));
const keptMember = async (name) => keep(await anonymousMember(name));

async function setConfig(patch) {
  const { error } = await admin.from('app_config').update(patch).eq('id', 1);
  if (error) throw new Error(`interrupteurs : ${error.message}`);
}

async function series(name, extra = {}) {
  const { data, error } = await admin
    .from('vignette_series')
    .insert({ name: `${name} ${tag}`, position: 900, ...extra })
    .select('id')
    .single();
  if (error) throw new Error(`série ${name} : ${error.message}`);
  seriesIds.push(data.id);
  return data.id;
}

async function vignette(seriesId, number, extra = {}) {
  const { data, error } = await admin
    .from('vignettes')
    .insert({
      series_id: seriesId,
      number,
      name: `Case ${number}`,
      content: 'popy',
      popy: 'content',
      ...extra,
    })
    .select('id')
    .single();
  if (error) throw new Error(`vignette ${number} : ${error.message}`);
  return data.id;
}

async function publishSeries(id) {
  const { error } = await admin
    .from('vignette_series')
    .update({ status: 'published' })
    .eq('id', id);
  if (error) throw new Error(`publication : ${error.message}`);
}

const rpc = async (account, fn, args = {}) => {
  const r = await call(account.client, fn, args);
  if (r.error) return { error: r.error };
  return r.data;
};
const err = (r) => r?.error ?? r?.result ?? 'rien';
const count = (sql) => Number(psql(sql));

/** Donne `n` exemplaires de `vignetteId`, du plus ancien au plus récent. */
async function give(account, vignetteId, n = 1) {
  const ids = [];
  for (let i = 0; i < n; i += 1) {
    const { data, error } = await admin
      .from('vignette_copies')
      .insert({
        vignette_id: vignetteId,
        user_id: account.id,
        source: 'gift',
        obtained_at: new Date(Date.now() - (30 - i) * DAY).toISOString(),
      })
      .select('id')
      .single();
    if (error) throw new Error(`exemplaire : ${error.message}`);
    ids.push(data.id);
  }
  return ids;
}
const owned = (account, vignetteId) =>
  count(
    `select count(*) from public.vignette_copies where user_id = '${account.id}' and vignette_id = '${vignetteId}' and revoked_at is null`,
  );
const follow = async (a, b) => {
  await call(a.client, 'set_follow', { p_user: b.id, p_on: true });
};
const mutual = async (a, b) => {
  await follow(a, b);
  await follow(b, a);
};
const propose = (a, b, g, r) => rpc(a, 'propose_trade', { p_to: b.id, p_give: g, p_get: r });
const answer = (a, id, accept) => rpc(a, 'answer_trade', { p_trade: id, p_accept: accept });
const statusOf = (id) => psql(`select status from public.vignette_trades where id = '${id}'`);
const age = (id, interval) =>
  psql(
    `update public.vignette_trades set created_at = created_at - interval '${interval}', expires_at = expires_at - interval '${interval}' where id = '${id}'`,
  );
const kinds = async (account) => {
  const { data } = await account.client.rpc('list_notifications_v2');
  return (data ?? []).filter((r) => r.kind.startsWith('trade_'));
};
const pushes = (tradeId) =>
  psql(
    `select coalesce(string_agg(kind, ',' order by created_at, kind), '') from public.push_social_events where trade_id = '${tradeId}'`,
  );

async function run() {
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled, trades_enabled, notifications_enabled, follows_enabled')
    .eq('id', 1)
    .single();
  configBefore = config;
  await setConfig({
    collection_enabled: true,
    trades_enabled: true,
    notifications_enabled: true,
    follows_enabled: true,
  });

  const s = await series('Échange');
  const v = {};
  for (let i = 1; i <= 8; i += 1) v[i] = await vignette(s, i, { name: `Case ${i}` });
  await publishSeries(s);

  const ana = await keptMember('ana');
  const bob = await keptMember('bob');

  // ─── 1. Les droits ───────────────────────────────────────────────────────
  console.log('Les droits');
  {
    for (const t of ['vignette_trades', 'vignette_copy_moves', 'vignette_trade_bans']) {
      const r = await ana.client.from(t).select('*').limit(1);
      check(`${t} fermée aux clients`, r.error?.code === '42501', r.error?.code ?? 'lisible');
    }
    const open_ = psql(
      "select string_agg(p.proname, ',' order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') and (p.proname like '%trade%' or p.proname in ('my_vignette_history', 'my_collection_export'))",
    );
    check(
      'les clients ont treize gestes, pas un de plus',
      open_ ===
        'answer_trade,cancel_trade,choose_live_trade,confirm_live_trade,my_collection_export,my_trade,my_trades,my_vignette_history,propose_trade,read_live_trade,start_live_trade,trade_offers,trade_partners',
      open_,
    );
    const anon_ = psql(
      "select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') and (p.proname like '%trade%' or p.proname in ('my_vignette_history', 'my_collection_export'))",
    );
    check('un visiteur, aucun', anon_ === '0', anon_);
    const path = psql(
      "select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like '%trade%' or p.proname in ('my_vignette_history', 'my_collection_export', 'vignette_copies_guard', 'push_social_message', 'push_social_take', 'push_social_due', 'push_social_verdict')) and not coalesce(p.proconfig @> array['search_path=\"\"'], false)",
    );
    check('un `search_path` vide partout', path === '0', `${path} sans`);
  }

  // ─── 2. À distance ───────────────────────────────────────────────────────
  console.log('À distance : avec qui, et quoi');
  await give(ana, v[1], 3);
  await give(ana, v[2], 1);
  await give(bob, v[3], 2);
  await give(bob, v[2], 2);
  await give(bob, v[4], 1);
  {
    check('sans abonnement, personne', (await rpc(ana, 'trade_partners')).length === 0);
    check('proposer : « pas mutuels »', err(await propose(ana, bob, v[1], v[3])) === 'not_mutual');
    await follow(ana, bob);
    check('un seul sens ne suffit pas', err(await propose(ana, bob, v[1], v[3])) === 'not_mutual');
    await follow(bob, ana);
    const [p] = await rpc(ana, 'trade_partners', { p_give: v[2] });
    check(
      'Bob : 3 vignettes, 1 double qui me manque, il a déjà la mienne',
      p?.user_id === bob.id && p.vignettes === 3 && p.offers === 1 && p.has_give === true,
      JSON.stringify(p),
    );
    const offers = await rpc(ana, 'trade_offers', { p_user: bob.id });
    check(
      'ses doubles qui me manquent, rien d’autre',
      offers.offers?.length === 1 &&
        offers.offers[0].vignette.vignette_id === v[3] &&
        offers.offers[0].copies === 2,
      JSON.stringify(offers).slice(0, 200),
    );
    const keys = Object.keys(offers.offers[0].vignette).sort();
    const { data: cat } = await ana.client.rpc('collection_catalogue');
    const catKeys = Object.keys(cat[0]);
    check(
      'dessinée avec les colonnes du catalogue',
      keys.every((k) => catKeys.includes(k)),
      keys.filter((k) => !catKeys.includes(k)).join(','),
    );
  }

  // ─── 3. Les refus ────────────────────────────────────────────────────────
  console.log('Les refus');
  {
    check(
      'mon seul exemplaire ne part pas',
      err(await propose(ana, bob, v[2], v[3])) === 'not_double',
    );
    check('son seul exemplaire non plus', err(await propose(ana, bob, v[1], v[4])) === 'gone');
    check('ni une vignette que j’ai déjà', err(await propose(ana, bob, v[1], v[2])) === 'gone');
    check(
      'une vignette contre elle-même',
      /trade_invalid/.test(err(await propose(ana, bob, v[1], v[1]))),
    );
    check('à soi-même', /trade_invalid/.test(err(await propose(ana, ana, v[1], v[3]))));
    const loose = await anonymousMember('pasgarde');
    await mutual(loose, bob);
    check('un compte pas gardé', err(await propose(loose, bob, v[1], v[3])) === 'needs_account');
    await mutual(ana, loose);
    check('vers un compte pas gardé', err(await propose(ana, loose, v[1], v[3])) === 'impossible');
    check('il n’est pas dans la liste', (await rpc(ana, 'trade_partners')).length === 1);
    await setConfig({ trades_enabled: false });
    check('interrupteur éteint', err(await propose(ana, bob, v[1], v[3])) === 'disabled');
    check('mes échanges se taisent', (await rpc(ana, 'my_trades')).length === 0);
    await setConfig({ trades_enabled: true });
  }

  // ─── 4. L'échange se fait ────────────────────────────────────────────────
  console.log("L'échange se fait");
  let firstTrade;
  {
    const bobCopies = psql(
      `select string_agg(id::text, ',' order by obtained_at) from public.vignette_copies where user_id = '${bob.id}' and vignette_id = '${v[3]}'`,
    ).split(',');
    const sent = await propose(ana, bob, v[1], v[3]);
    firstTrade = sent.trade?.id;
    check(
      'la proposition, vue par Ana',
      sent.result === 'proposed' &&
        sent.trade.mine === true &&
        sent.trade.status === 'open' &&
        sent.trade.give.vignette_id === v[1] &&
        sent.trade.get.vignette_id === v[3] &&
        sent.trade.give_copies === 3 &&
        sent.trade.other.pseudo === bob.pseudo,
      err(sent),
    );
    const left = new Date(sent.trade.expires_at) - Date.now();
    check('trois jours pour répondre (D37)', Math.abs(left - 3 * DAY) < 60_000);
    const [seen] = await rpc(bob, 'my_trades');
    check(
      'la même, vue par Bob, à l’envers',
      seen?.id === firstTrade &&
        seen.mine === false &&
        seen.give.vignette_id === v[3] &&
        seen.get.vignette_id === v[1] &&
        seen.other_has === false,
    );
    check('Ana ne s’accepte pas elle-même', err(await answer(ana, firstTrade, true)) === 'unknown');
    check('rien n’a bougé', owned(ana, v[1]) === 3 && owned(bob, v[3]) === 2);
    const done = await answer(bob, firstTrade, true);
    check('Bob accepte', done.result === 'done' && done.trade.status === 'done', err(done));
    check(
      'un contre un',
      owned(ana, v[1]) === 2 &&
        owned(ana, v[3]) === 1 &&
        owned(bob, v[3]) === 1 &&
        owned(bob, v[1]) === 1,
    );
    check(
      'le plus récent part, le premier reste (T2)',
      psql(`select user_id from public.vignette_copies where id = '${bobCopies[0]}'`) === bob.id &&
        psql(`select user_id from public.vignette_copies where id = '${bobCopies[1]}'`) === ana.id,
    );
    const mine = (await rpc(ana, 'my_collection')).find((c) => c.vignette_id === v[3]);
    check(
      'il arrive « par un échange », neuf, daté d’aujourd’hui',
      mine?.source === 'trade' &&
        mine.seen_at === null &&
        Date.now() - Date.parse(mine.obtained_at) < 60_000,
      JSON.stringify(mine),
    );
    check('accepter deux fois', err(await answer(bob, firstTrade, true)) === 'closed');
    check('rien de plus n’a bougé', owned(ana, v[1]) === 2);
  }

  // ─── 5. Un double, une seule fois ────────────────────────────────────────
  console.log('Un double ne se propose pas deux fois');
  {
    const cam = await keptMember('cam');
    const dan = await keptMember('dan');
    await mutual(ana, cam);
    await mutual(ana, dan);
    await give(cam, v[5], 2);
    await give(dan, v[6], 2);
    const one = await propose(ana, cam, v[1], v[5]);
    const two = await propose(ana, dan, v[1], v[6]);
    check(
      'le second refus nomme la première proposition (x08-3)',
      one.result === 'proposed' &&
        two.error === 'in_play' &&
        two.trade_id === one.trade.id &&
        two.pseudo === cam.pseudo,
      JSON.stringify(two),
    );
    await rpc(ana, 'cancel_trade', { p_trade: one.trade.id });
    check(
      'annulée, le double est libre',
      (await propose(ana, dan, v[1], v[6])).result === 'proposed',
    );
    check(
      'une proposition annulée ne s’accepte plus',
      err(await answer(cam, one.trade.id, true)) === 'closed',
    );
    const again = (await rpc(ana, 'my_trades')).find((t) => t.status === 'open');
    await rpc(ana, 'cancel_trade', { p_trade: again.id });

    // Deux demandes du même double de Cam, acceptées ensemble : il n'en a
    // qu'un de libre.
    const eli = await keptMember('eli');
    await mutual(eli, cam);
    await give(eli, v[7], 2);
    const a = await propose(ana, cam, v[1], v[5]);
    const b = await propose(eli, cam, v[7], v[5]);
    check(
      'deux comptes demandent le même double (T5)',
      a.result === 'proposed' && b.result === 'proposed',
    );
    const [ra, rb] = await Promise.all([
      answer(cam, a.trade.id, true),
      answer(cam, b.trade.id, true),
    ]);
    const results = [err(ra), err(rb)].sort().join(',');
    check('acceptées ensemble, une seule se fait', results === 'done,not_double', results);
    check('Cam garde le sien', owned(cam, v[5]) === 1);
    const open_ = statusOf(a.trade.id) === 'open' ? [ana, a] : [eli, b];
    await rpc(open_[0], 'cancel_trade', { p_trade: open_[1].trade.id });
    const spare = owned(ana, v[1]);
    if (spare < 2) await give(ana, v[1], 2 - spare);

    const twice = await propose(ana, dan, v[1], v[6]);
    const both = await Promise.all([
      answer(dan, twice.trade.id, true),
      answer(dan, twice.trade.id, true),
    ]);
    check(
      'la même, acceptée deux fois ensemble',
      both.map(err).sort().join(',') === 'closed,done',
      both.map(err).join(','),
    );
  }

  // ─── 6. Refuser, expirer, les limites ────────────────────────────────────
  console.log('Refuser, expirer, les limites');
  {
    const fay = await keptMember('fay');
    const gus = await keptMember('gus');
    await mutual(fay, gus);
    await give(fay, v[1], 30);
    await give(gus, v[2], 30);
    const no = await propose(fay, gus, v[1], v[2]);
    const refused_ = await answer(gus, no.trade.id, false);
    check('refusée', refused_.result === 'refused' && refused_.trade.status === 'refused');
    check(
      'le double est libre',
      (await rpc(fay, 'my_trades')).every((t) => t.status !== 'open'),
    );

    const old = await propose(fay, gus, v[1], v[2]);
    check('la même demande ne se répète pas', err(await propose(fay, gus, v[1], v[2])) === 'gone');
    age(old.trade.id, '3 days 1 minute');
    const stale = (await rpc(gus, 'my_trades')).find((t) => t.id === old.trade.id);
    check('échue, elle se lit « expirée » avant le ménage', stale?.status === 'expired');
    check('et ne s’accepte plus', err(await answer(gus, old.trade.id, true)) === 'closed');
    psql('select public.trades_sweep()');
    check('le ménage l’écrit', statusOf(old.trade.id) === 'expired');
    check(
      'et son push, une fois',
      pushes(old.trade.id) === 'trade_offer,trade_expired',
      pushes(old.trade.id),
    );
    psql('select public.trades_sweep()');
    check('un second passage ne redit rien', pushes(old.trade.id) === 'trade_offer,trade_expired');

    // Cinq échanges par jour (D38), à distance et en vrai ensemble.
    const insertDone = (from, to, mode, when = 'now()') =>
      psql(
        `insert into public.vignette_trades (mode, status, from_user, to_user, give_vignette, get_vignette, token_hash, expires_at, closed_at) values ('${mode}', 'done', '${from.id}', '${to.id}', '${v[1]}', '${v[2]}', ${mode === 'live' ? 'extensions.gen_random_bytes(32)' : 'null'}, now(), ${when})`,
      );
    for (const mode of ['remote', 'remote', 'live', 'live']) insertDone(fay, gus, mode);
    insertDone(fay, gus, 'remote', "public.trade_day_start() - interval '1 second'");
    const fifth = await propose(fay, gus, v[1], v[2]);
    check(
      'quatre aujourd’hui et un hier soir : encore un',
      fifth.result === 'proposed',
      err(fifth),
    );
    const hal = await keptMember('hal');
    await mutual(hal, gus);
    await mutual(hal, fay);
    await give(hal, v[3], 4);
    await give(hal, v[8], 4);
    const toHal = await propose(gus, hal, v[2], v[3]);
    check('le cinquième passe', (await answer(gus, fifth.trade.id, true)).result === 'done');
    check('le sixième attend minuit', err(await propose(fay, hal, v[1], v[3])) === 'daily_limit');
    check(
      'accepter la demande d’un compte arrivé à cinq',
      err(await answer(hal, toHal.trade.id, true)) === 'other_limit',
    );
    check(
      'la refuser reste possible',
      (await answer(hal, toHal.trade.id, false)).result === 'refused',
    );

    // Vingt propositions par jour (T6).
    psql(
      `insert into public.vignette_trades (mode, status, from_user, to_user, give_vignette, get_vignette, expires_at, closed_at) select 'remote', 'cancelled', '${hal.id}', '${fay.id}', '${v[3]}', '${v[1]}', now(), now() from generate_series(1, 20)`,
    );
    const ida = await keptMember('ida');
    await mutual(hal, ida);
    await give(ida, v[5], 2);
    check(
      'la vingt et unième proposition',
      err(await propose(hal, ida, v[3], v[5])) === 'proposal_limit',
    );
  }

  // ─── 7. En vrai ──────────────────────────────────────────────────────────
  console.log('En vrai');
  const jon = await keptMember('jon');
  const kim = await keptMember('kim');
  await give(jon, v[1], 3);
  await give(kim, v[2], 2);
  await give(kim, v[3], 2);
  await give(jon, v[3], 1);
  {
    const live = await rpc(jon, 'start_live_trade', { p_give: v[1] });
    check(
      'un jeton de 12 signes, deux minutes (D39)',
      live.result === 'started' &&
        /^[A-HJ-NP-Z2-9]{12}$/.test(live.token) &&
        Math.abs(new Date(live.trade.expires_at) - new Date(live.trade.now) - 120_000) < 5_000,
      live.token,
    );
    check(
      'jamais gardé en clair',
      count(
        `select count(*) from public.vignette_trades t where t.id = '${live.trade.id}' and to_jsonb(t)::text like '%${live.token}%'`,
      ) === 0,
    );
    check('pas encore dans « Mes échanges »', (await rpc(jon, 'my_trades')).length === 0);
    check(
      'mon propre code',
      err(await rpc(jon, 'read_live_trade', { p_token: live.token })) === 'own',
    );
    check(
      'un code inventé',
      err(await rpc(kim, 'read_live_trade', { p_token: 'AAAABBBBCCCC' })) === 'unknown',
    );
    const read = await rpc(kim, 'read_live_trade', { p_token: live.token.toLowerCase() });
    check(
      'Kim lit la proposition, sans être abonné',
      read.trade?.get.vignette_id === v[1] &&
        read.trade.other.pseudo === jon.pseudo &&
        read.trade.give === null,
      err(read),
    );
    check(
      'ses doubles, celui qui manque à Jon d’abord',
      read.choices?.map((c) => `${c.vignette.vignette_id === v[2]}:${c.other_has}`).join(',') ===
        'true:false,false:true',
      JSON.stringify(read.choices?.map((c) => [c.vignette.name, c.other_has])),
    );
    check(
      'confirmer avant le choix',
      err(await rpc(jon, 'confirm_live_trade', { p_trade: live.trade.id, p_get: v[2] })) ===
        'changed',
    );
    const chosen = await rpc(kim, 'choose_live_trade', { p_token: live.token, p_give: v[2] });
    check(
      'Kim choisit',
      chosen.result === 'chosen' && chosen.trade.give.vignette_id === v[2],
      err(chosen),
    );
    const lou = await keptMember('lou');
    await give(lou, v[4], 2);
    check(
      'un troisième lit le même code',
      err(await rpc(lou, 'read_live_trade', { p_token: live.token })) === 'taken',
    );
    check(
      'et ne choisit pas',
      err(await rpc(lou, 'choose_live_trade', { p_token: live.token, p_give: v[4] })) === 'taken',
    );
    const jonSees = await rpc(jon, 'my_trade', { p_trade: live.trade.id });
    check(
      'Jon voit le choix',
      jonSees.get?.vignette_id === v[2] && jonSees.other.pseudo === kim.pseudo,
    );
    const ok1 = await rpc(jon, 'confirm_live_trade', { p_trade: live.trade.id, p_get: v[2] });
    check(
      'Jon confirme, rien ne bouge',
      ok1.result === 'confirmed' && ok1.trade.me_ok && owned(jon, v[1]) === 3,
    );
    await rpc(kim, 'choose_live_trade', { p_token: live.token, p_give: v[3] });
    const after = await rpc(jon, 'my_trade', { p_trade: live.trade.id });
    check(
      'Kim change d’avis : la confirmation tombe',
      after.me_ok === false && after.get.vignette_id === v[3],
    );
    check(
      'confirmer l’ancien choix',
      err(await rpc(jon, 'confirm_live_trade', { p_trade: live.trade.id, p_get: v[2] })) ===
        'changed',
    );
    await rpc(kim, 'choose_live_trade', { p_token: live.token, p_give: v[2] });
    const [c1, c2] = await Promise.all([
      rpc(jon, 'confirm_live_trade', { p_trade: live.trade.id, p_get: v[2] }),
      rpc(kim, 'confirm_live_trade', { p_trade: live.trade.id, p_get: v[1] }),
    ]);
    check(
      'les deux confirment ensemble : un seul échange',
      [c1, c2].map(err).sort().join(',') === 'confirmed,done',
      [c1, c2].map(err).join(','),
    );
    check(
      'un contre un',
      owned(jon, v[1]) === 2 && owned(jon, v[2]) === 1 && owned(kim, v[2]) === 1,
    );
    check(
      'dans « Mes échanges » des deux',
      (await rpc(jon, 'my_trades')).length === 1 && (await rpc(kim, 'my_trades')).length === 1,
    );
    check(
      'rouvrir le lien : déjà fait',
      err(await rpc(kim, 'read_live_trade', { p_token: live.token })) === 'closed',
    );

    const first = await rpc(jon, 'start_live_trade', { p_give: v[1] });
    const second = await rpc(jon, 'start_live_trade', { p_give: v[1] });
    check(
      'un nouveau code annule le précédent',
      err(await rpc(kim, 'read_live_trade', { p_token: first.token })) === 'stale',
    );
    age(second.trade.id, '2 minutes 1 second');
    check(
      'deux minutes passées',
      err(await rpc(kim, 'read_live_trade', { p_token: second.token })) === 'stale',
    );
    const loose = await anonymousMember('loose');
    const third = await rpc(jon, 'start_live_trade', { p_give: v[1] });
    check(
      'un compte pas gardé',
      err(await rpc(loose, 'read_live_trade', { p_token: third.token })) === 'needs_account',
    );
    const gone = await rpc(kim, 'choose_live_trade', { p_token: third.token, p_give: v[3] });
    await rpc(kim, 'cancel_trade', { p_trade: gone.trade.id });
    check(
      'l’autre annule, Jon le voit',
      (await rpc(jon, 'my_trade', { p_trade: third.trade.id })).status === 'cancelled',
    );
    psql(
      `update public.vignette_trades set created_at = now() - interval '2 days' where id = '${third.trade.id}'`,
    );
    psql('select public.trades_sweep()');
    check('le ménage efface les codes jamais servis', statusOf(third.trade.id) === '');
    check('et garde l’échange fait', statusOf(live.trade.id) === 'done');
  }

  // ─── 8. Un blocage, un compte supprimé ───────────────────────────────────
  console.log('Un blocage, un compte supprimé');
  {
    const max = await keptMember('max');
    const nor = await keptMember('nor');
    await mutual(max, nor);
    await give(max, v[1], 4);
    await give(nor, v[2], 2);
    await give(nor, v[3], 2);
    const sent = await propose(max, nor, v[1], v[2]);
    await call(nor.client, 'set_block', { p_blocked: max.id, p_on: true });
    const seen = (await rpc(max, 'my_trades')).find((t) => t.id === sent.trade.id);
    check(
      'bloqué : la proposition se lit « refusée » (T8)',
      seen?.status === 'refused',
      seen?.status,
    );
    check(
      'sans push ni Notif',
      pushes(sent.trade.id) === 'trade_offer' && (await kinds(max)).length === 0,
    );
    check('proposer : le refus neutre', err(await propose(max, nor, v[1], v[2])) === 'impossible');
    const live = await rpc(nor, 'start_live_trade', { p_give: v[3] });
    check(
      'en vrai aussi, des deux côtés',
      err(await rpc(max, 'read_live_trade', { p_token: live.token })) === 'impossible',
    );

    const oli = await keptMember('oli');
    await mutual(max, oli);
    await give(oli, v[5], 2);
    const open_ = await propose(max, oli, v[1], v[5]);
    await admin.from('users').delete().eq('id', oli.id);
    const left = (await rpc(max, 'my_trades')).find((t) => t.id === open_.trade.id);
    check(
      'compte supprimé : la proposition se ferme',
      left?.status === 'cancelled' && left.other === null,
      JSON.stringify([left?.status, left?.other]),
    );
  }

  // ─── 9. L'histoire ───────────────────────────────────────────────────────
  console.log("L'histoire d'un exemplaire");
  {
    const pam = await keptMember('pam');
    await mutual(jon, pam);
    await give(pam, v[6], 2);
    // L'exemplaire de la case 2 : donné à Kim, échangé à Jon en vrai. Jon en
    // reçoit un autre, puis échange le dernier arrivé avec Pam.
    const own = await rpc(jon, 'my_vignette_history', { p_vignette: v[2] });
    check(
      'd’où il vient, et chaque passage',
      own?.origin.source === 'gift' &&
        own.origin.pseudo === kim.pseudo &&
        own.moves.length === 1 &&
        own.moves[0].mode === 'live' &&
        own.moves[0].from === kim.pseudo &&
        own.moves[0].to_me === true,
      JSON.stringify(own),
    );
    await admin.from('users').update({ searchable: false }).eq('id', kim.id);
    const shy = await rpc(jon, 'my_vignette_history', { p_vignette: v[2] });
    check(
      'hors de Trouver : « un autre compte » (D40)',
      shy.origin.pseudo === null && shy.moves[0].from === null,
    );
    check(
      'rien sur la vignette d’un autre',
      (await rpc(pam, 'my_vignette_history', { p_vignette: v[2] })) === null,
    );
    const plain = await rpc(pam, 'my_vignette_history', { p_vignette: v[6] });
    check(
      'jamais échangé : une origine, aucun passage',
      plain.origin.me === true && plain.moves.length === 0,
    );

    // Par un code d'épisode : le numéro et sa saison (D25 du 45).
    const sE = await series('Répliques', { kind: 'episode' });
    const vE = await vignette(sE, 1);
    await publishSeries(sE);
    const word = `R${tag}`.toUpperCase();
    const made = await call(admin, 'admin_create_episode_code', {
      p_word: word,
      p_vignette: vE,
      p_episode_id: crypto.randomUUID(),
      p_episode_number: 11,
      p_episode_title: 'Le onzième',
      p_admin: 'check-trades',
      p_opens_at: new Date(Date.now() - DAY).toISOString(),
      p_ends_at: null,
      p_episode_season: 2,
    });
    const zoe = await keptMember('zoe');
    const used = await call(zoe.client, 'use_vignette_code', { p_code: word });
    const coded = await rpc(zoe, 'my_vignette_history', { p_vignette: vE });
    check(
      'par un code : l’épisode et sa saison',
      coded?.origin?.source === 'code' &&
        coded.origin.episode_season === 2 &&
        coded.origin.episode_number === 11,
      JSON.stringify([made.error, used.error ?? used.data?.result, coded?.origin]),
    );
    check(
      'un don n’a ni l’un ni l’autre',
      plain.origin.episode_season === null && plain.origin.episode_number === null,
    );

    // « Exporter mes données » : la collection entière, sans l'interrupteur.
    const held = Number(
      psql(
        `select count(*) from public.vignette_copies where user_id = '${jon.id}' and revoked_at is null`,
      ),
    );
    psql('update public.app_config set trades_enabled = false, collection_enabled = false');
    const mine = await rpc(jon, 'my_collection_export');
    const hers = await rpc(pam, 'my_collection_export');
    psql('update public.app_config set trades_enabled = true, collection_enabled = true');
    check(
      'l’export porte toute ma collection et mes échanges, même en pause',
      mine.vignettes.length === held && held > 0 && mine.trades.length > 0,
      `${mine.vignettes.length} sur ${held}, ${mine.trades.length} échanges`,
    );
    check(
      'et rien de celle d’un autre',
      hers.vignettes.length === 2 && hers.trades.length === 0 && hers.codes.length === 0,
      JSON.stringify(hers),
    );
  }

  // ─── 10. Notifs et les push ──────────────────────────────────────────────
  console.log('Notifs et les push');
  {
    const ana1 = await kinds(ana);
    const accepted = ana1.find((r) => r.group_key === `trade:trade_accepted:${firstTrade}`);
    check(
      'Ana : « Bob a accepté », ce qu’elle a donné et reçu',
      accepted?.actor_pseudos[0] === bob.pseudo &&
        JSON.stringify(JSON.parse(accepted.detail)) ===
          JSON.stringify([firstTrade, 'Case 1', 'Case 3']),
      accepted?.detail,
    );
    const bob1 = await kinds(bob);
    const offer = bob1.find((r) => r.group_key === `trade:trade_offer:${firstTrade}`);
    check(
      'Bob : « Ana te propose », vu de son côté',
      JSON.parse(offer?.detail ?? '[]')[1] === 'Case 3',
      offer?.detail,
    );
    check(
      'le journal des push',
      pushes(firstTrade) === 'trade_offer,trade_accepted',
      pushes(firstTrade),
    );
    const take = (kind) =>
      psql(
        `with w as (select id from public.push_social_events where trade_id = '${firstTrade}' and kind = '${kind}') select row_to_json(m) from w, lateral public.push_social_take(array[w.id]) m`,
      );
    const late = take('trade_offer');
    check('une proposition déjà acceptée ne s’annonce plus', late === '');
    const msg = JSON.parse(take('trade_accepted') || '{}');
    check(
      'l’accord, écrit pour Ana',
      msg.recipient_id === ana.id &&
        msg.actor_pseudo === bob.pseudo &&
        msg.trade_give === 'Case 1' &&
        msg.trade_get === 'Case 3' &&
        msg.trade_id === firstTrade,
      JSON.stringify(msg),
    );
    const { error } = await ana.client
      .from('push_tokens')
      .update({ trades: false })
      .eq('user_id', ana.id);
    check('le réglage « Échanges » s’écrit par l’app', !error, error?.message ?? '');
  }

  // ─── 11. Le récap et le compteur ─────────────────────────────────────────
  console.log('Le récap et le compteur de succès');
  {
    const c = JSON.parse(psql('select row_to_json(x) from public.daily_recap_trade_counts() x'));
    check(
      'les échanges du jour, par façon',
      c.remote >= 3 && c.live >= 1 && c.trades_open === true,
      JSON.stringify(c),
    );
    const text = psql('select public.daily_recap_text(now(), public.daily_recap_figures())');
    check(
      'une ligne du récap',
      /🔁 Échanges faits : \*\*\d+\*\* \(à distance \d+, en vrai \d+\)/.test(text),
      text.split('\n').find((l) => l.includes('🔁')),
    );
    await setConfig({ trades_enabled: false });
    const off = psql('select public.daily_recap_text(now(), public.daily_recap_figures())');
    check('aucune interrupteur éteint', !off.includes('🔁'));
    await setConfig({ trades_enabled: true });
    const n = count(
      `select count(*) from public.achievement_events('${ana.id}') where counter = 'trades'`,
    );
    check(
      'le compteur « échanges réussis »',
      n ===
        count(
          `select count(*) from public.vignette_trades where status = 'done' and (from_user = '${ana.id}' or to_user = '${ana.id}')`,
        ) && n > 0,
      String(n),
    );
  }

  // ─── 12. L'équipe ────────────────────────────────────────────────────────
  console.log("L'équipe");
  {
    const voidIt = (id, reason = 'Compte piraté') =>
      call(admin, 'admin_void_trade', {
        p_trade: id,
        p_reason: reason,
        p_admin: 'equipe@recette.test',
      });
    const quinn = await keptMember('quinn');
    const rae = await keptMember('rae');
    await mutual(quinn, rae);
    await give(quinn, v[1], 2);
    await give(rae, v[2], 2);
    const before = psql(
      `select string_agg(id::text || user_id::text || source || obtained_at::text, ',' order by id) from public.vignette_copies where user_id in ('${quinn.id}', '${rae.id}')`,
    );
    const t = await propose(quinn, rae, v[1], v[2]);
    check(
      'un échange ouvert ne s’annule pas ici',
      /seul un échange fait/.test((await voidIt(t.trade.id)).error ?? ''),
    );
    await answer(rae, t.trade.id, true);
    check('sans motif', !!(await voidIt(t.trade.id, ' ')).error);
    const v1 = await voidIt(t.trade.id);
    const after = psql(
      `select string_agg(id::text || user_id::text || source || obtained_at::text, ',' order by id) from public.vignette_copies where user_id in ('${quinn.id}', '${rae.id}')`,
    );
    check('chacun retrouve le sien, comme avant', !v1.error && before === after, v1.error ?? '');
    check(
      '« annulé » des deux côtés',
      (await rpc(quinn, 'my_trades'))[0].status === 'voided' &&
        (await rpc(rae, 'my_trades'))[0].status === 'voided',
    );
    check(
      'et une ligne dans Notifs (T10)',
      (await kinds(quinn))[0]?.kind === 'trade_voided' &&
        (await kinds(rae))[0]?.kind === 'trade_voided',
    );
    const h = await rpc(quinn, 'my_vignette_history', { p_vignette: v[1] });
    check(
      'l’histoire oublie le passage annulé',
      h.moves.length === 0 && h.origin.source === 'gift',
    );
    check('deux fois', !!(await voidIt(t.trade.id)).error);

    const sol = await keptMember('sol');
    await mutual(sol, quinn);
    await give(sol, v[7], 2);
    const t1 = await propose(quinn, rae, v[1], v[2]);
    await answer(rae, t1.trade.id, true);
    await give(quinn, v[2], 1);
    psql(
      `update public.vignette_copies set obtained_at = now() - interval '40 days' where user_id = '${quinn.id}' and vignette_id = '${v[2]}' and source = 'gift'`,
    );
    const t2 = await propose(quinn, sol, v[2], v[7]);
    await answer(sol, t2.trade.id, true);
    check(
      'reparti dans un autre échange : refusé',
      /reparti/.test((await voidIt(t1.trade.id)).error ?? ''),
    );
    check(
      'le dernier d’abord, puis le premier',
      !(await voidIt(t2.trade.id)).error && !(await voidIt(t1.trade.id)).error,
    );

    const ban = (account, on) =>
      call(admin, 'admin_set_trade_ban', {
        p_user: account.id,
        p_on: on,
        p_reason: 'Abus répété',
        p_admin: 'equipe@recette.test',
      });
    const waiting = await propose(sol, quinn, v[7], v[1]);
    await ban(quinn, true);
    check('coupé : ses échanges en cours se ferment', statusOf(waiting.trade.id) === 'refused');
    check('lui lit « suspendu »', err(await propose(quinn, sol, v[1], v[7])) === 'suspended');
    check(
      'les autres, le refus neutre (T11)',
      err(await propose(sol, quinn, v[7], v[1])) === 'impossible',
    );
    await ban(quinn, false);
    check('rendu', (await propose(sol, quinn, v[7], v[1])).result === 'proposed');
    const g = refused(
      `update public.vignette_trades set status = 'open', closed_at = null where id = '${t1.trade.id}'`,
    );
    check('un échange fini le reste', /un échange fini le reste/.test(g ?? ''), g ?? 'accepté');
    const loose = await anonymousMember('tard');
    const g2 = refused(
      `update public.vignette_copies set user_id = '${loose.id}' where user_id = '${sol.id}'`,
    );
    check(
      'un exemplaire ne va qu’à un compte gardé',
      /réservé aux comptes gardés/.test(g2 ?? ''),
      g2 ?? 'accepté',
    );
  }
}

async function cleanup() {
  if (configBefore) await setConfig(configBefore).catch(() => {});
  for (const id of seriesIds) {
    const mine = `in (select v.id from public.vignettes v where v.series_id = '${id}')`;
    psql(`delete from public.vignette_trades where give_vignette ${mine}`);
    psql(
      `delete from public.vignette_code_claims where code_id in (select k.id from public.vignette_codes k where k.vignette_id ${mine})`,
    );
    psql(`delete from public.vignette_codes where vignette_id ${mine}`);
    psql(`delete from public.vignette_copies where vignette_id ${mine}`);
    await admin.from('vignette_series').delete().eq('id', id);
  }
  for (const id of created) {
    await admin.from('capsules').delete().eq('user_id', id);
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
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
