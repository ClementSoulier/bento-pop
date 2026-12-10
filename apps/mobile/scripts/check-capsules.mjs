/**
 * Contrôles des capsules, chantier 44, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes, gardés ou non :
 * ce qu'il garde vit dans les fonctions, les déclencheurs, les droits et les
 * règles de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-capsules.mjs
 *
 * `DB_CONTAINER` est requis : le tirage sur 20 000 ouvertures, les reports
 * et les droits passent par `psql`, dans des transactions annulées.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec, et les interrupteurs remis comme il
 * les a trouvés.
 *
 * Ce que ces contrôles gardent, §6 et §14 de `docs/UX-44-CAPSULES.md` :
 *
 *    1. personne ne lit ni n'écrit la table, ni les gestes de l'équipe ;
 *    2. les droits des fonctions et leur `search_path` ;
 *    3. l'interrupteur, allumé par défaut, sous celui de la collection (D15) ;
 *    4. la semaine de Paris, heure d'été comprise (D6) ;
 *    5. la capsule de la semaine : chaque geste, une par semaine, le geste
 *       d'avant le compte gardé, la semaine passée qui ne se rattrape pas
 *       (D6, D7) ;
 *    6. une capsule par succès, au geste et après coup (D1, D13) ;
 *    7. les comptes gardés seuls (D6 du 43) ;
 *    8. les chances et le report (D9, D22) ;
 *    9. le tirage sur 20 000 ouvertures, dans les marges des chances ;
 *   10. l'ouverture : rejouée, Nouvelle ou double, aucune vignette en jeu
 *       (D9, D10, D19) ;
 *   11. les éditions : à temps ou en retard, la vignette choisie après coup,
 *       la silhouette masquée aux visiteurs (D1 à D3, D12, D20) ;
 *   12. la capsule offerte, et celle qui reste (D16, D18) ;
 *   13. la provenance figée, l'ouverture définitive ;
 *   14. Notifs : la 2.5 voit les capsules, la 2.0.0 rien (D17) ;
 *   15. fermées, les capsules attendent (D15) ;
 *   16. la réclamation d'un invité, la suppression d'un compte, le type de
 *       push de l'annonce d'une série, et ce que lit la 2.0.0.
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

/** L'empreinte des huit fonctions que lit la 2.0.0, la même qu'en production le 8 décembre. */
const FINGERPRINT_2_0_0 = '113e881275a68316cea2b0ca20d1ddfb';
const DRAWS = 20000;
const DAY = 24 * 60 * 60 * 1000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
const seriesIds = [];
const editionIds = [];
const itemIds = [];
const accounts = new Map();
let configBefore = null;
let foreignPool = [];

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

/** Un script entier, lu sur l'entrée standard : chaque `select` y rend sa ligne. */
function psqlScript(sql) {
  return execFileSync('docker', [...DOCKER_PSQL, '-qAt'], {
    input: sql,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();
}

async function call(client, fn, args = {}) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? `${error.code ?? ''} ${error.message}` : null };
}

const first = (data) => (Array.isArray(data) ? data[0] : data);

async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

async function profile(account, name) {
  const pseudo = `c44${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${name} : ${error.message}`);
  const named = { ...account, pseudo, name };
  accounts.set(name, named);
  return named;
}

/** Garder son compte, comme au bout de `keep.tsx` (28) : l'adresse confirmée. */
async function keep(account) {
  const email = `c44-${account.name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, {
    email,
    email_confirm: true,
  });
  if (error) throw new Error(`garder ${account.name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

const anonymousMember = async (name) => profile(await anonymous(), name);
const keptMember = async (name) => keep(await anonymousMember(name));

async function setConfig(patch) {
  const { error } = await admin.from('app_config').update(patch).eq('id', 1);
  if (error) throw new Error(`interrupteurs : ${error.message}`);
}

async function bento(
  account,
  { at = new Date().toISOString(), slug = 'mon-bento', primary = true, edition = null } = {},
) {
  const { data, error } = await admin
    .from('bentos')
    .insert({
      user_id: account.id,
      slug,
      is_primary: primary,
      published_at: at,
      edition_id: edition,
    })
    .select('id')
    .single();
  if (error) throw new Error(`bento : ${error.message}`);
  return data.id;
}

async function teamItem(title) {
  const { data, error } = await admin
    .from('items')
    .insert({
      title: `${title} ${tag}`,
      type_id: 1,
      external_source: 'admin',
      status: 'validated',
      metadata: {},
    })
    .select('id')
    .single();
  if (error) throw new Error(`item : ${error.message}`);
  itemIds.push(data.id);
  return data.id;
}

async function propose(account, title) {
  const { data, error } = await admin
    .from('items')
    .insert({
      title: `${title} ${tag}`,
      type_id: 1,
      external_source: 'user',
      submitted_by: account.id,
      metadata: {},
    })
    .select('id')
    .single();
  if (error) throw new Error(`proposition : ${error.message}`);
  itemIds.push(data.id);
  return data.id;
}

async function comment(author, bentoId) {
  const { data, error } = await admin
    .from('bento_comments')
    .insert({
      bento_id: bentoId,
      author_id: author.id,
      body: `Commentaire ${tag}`,
      status: 'visible',
    })
    .select('id')
    .single();
  if (error) throw new Error(`commentaire : ${error.message}`);
  return data.id;
}

async function edition(n, releasedAt) {
  const { data, error } = await admin
    .from('editions')
    .insert({ slug: `c44-${tag}-${n}`, title: `C44 ${n} ${tag}`, released_at: releasedAt })
    .select('id, title')
    .single();
  if (error) throw new Error(`édition : ${error.message}`);
  editionIds.push(data.id);
  return data;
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

const inCapsules = (ids, on) =>
  admin.from('vignette_series').update({ in_capsules: on }).in('id', ids);

/** Ses capsules, lues à la clé de service : `origin:raison`, dans l'ordre d'arrivée. */
async function capsulesOf(account) {
  const { data, error } = await admin
    .from('capsules')
    .select(
      'id, origin, week_trigger, achievement_key, edition_id, gift_reason, opened_at, copy_id',
    )
    .eq('user_id', account.id)
    .order('granted_at')
    .order('id');
  if (error) throw new Error(`capsules : ${error.message}`);
  return data;
}
const ofOrigin = (list, origin) => list.filter((c) => c.origin === origin);
const weekLabel = (list) =>
  ofOrigin(list, 'week')
    .map((c) => c.week_trigger)
    .join(',');

const achievementsOf = (account) =>
  psql(`select count(*) from public.account_achievements where user_id = '${account.id}'`);

async function run() {
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled, capsules_enabled')
    .eq('id', 1)
    .single();
  configBefore = config;
  await setConfig({ collection_enabled: true, capsules_enabled: true });

  // Le tirage ne doit voir que les séries du script : les autres séries en
  // jeu sur la pile sont mises de côté, et remises à la fin.
  foreignPool = psql(
    "select coalesce(string_agg(id::text, ','), '') from public.vignette_series where in_capsules",
  )
    .split(',')
    .filter(Boolean);
  if (foreignPool.length > 0) await inCapsules(foreignPool, false);

  // Les vignettes en jeu : trois courantes, deux rares, une brillante.
  const sC = await series('Courantes', { in_capsules: true });
  const commons = [await vignette(sC, 1), await vignette(sC, 2), await vignette(sC, 3)];
  const sR = await series('Rares', { in_capsules: true });
  const rares = [
    await vignette(sR, 1, { rarity: 'rare' }),
    await vignette(sR, 2, { rarity: 'rare' }),
  ];
  const sS = await series('Brillante', { in_capsules: true });
  const shiny = await vignette(sS, 1, { rarity: 'shiny' });
  for (const s of [sC, sR, sS]) await publishSeries(s);
  const pool = new Set([...commons, ...rares, shiny]);

  const kept = await keptMember('garde');
  const loose = await anonymousMember('anonyme');

  // ─── 1. Personne ne lit ni n'écrit la table ─────────────────────────────
  console.log("La table et les gestes de l'équipe, fermés aux clients");
  {
    const read = await kept.client.from('capsules').select('id').limit(1);
    check('capsules : lecture refusée à un compte', read.error !== null, read.error?.code ?? 'lue');
    const anonRead = await web.from('capsules').select('id').limit(1);
    check(
      'capsules : lecture refusée à la clé publique',
      anonRead.error !== null,
      anonRead.error?.code ?? 'lue',
    );
    const w = await kept.client
      .from('capsules')
      .insert({ user_id: kept.id, origin: 'gift', gift_reason: 'Moi' });
    check('un compte ne se donne pas de capsule', w.error !== null, w.error?.code ?? 'écrit');
    const g = await call(kept.client, 'admin_give_capsule', { p_user: kept.id, p_reason: 'Moi' });
    check(
      "un compte n'appelle pas le don de l'équipe",
      g.error !== null && /42501|PGRST202/.test(g.error),
      g.error ?? 'appelé',
    );
    const e = await call(kept.client, 'admin_set_edition_vignette', {
      p_edition: 1,
      p_vignette: null,
    });
    check(
      "ni le choix de la vignette d'une édition",
      e.error !== null && /42501|PGRST202/.test(e.error),
      e.error ?? 'appelé',
    );
    const gr = await call(kept.client, 'grant_capsules', { p_user: kept.id });
    check('ni la pose des capsules', gr.error !== null, gr.error ?? 'appelée');
    const dr = await call(kept.client, 'capsule_draw', { p_roll: 0.99, p_pick: 0 });
    check('ni le tirage', dr.error !== null, dr.error ?? 'appelé');
    for (const fn of ['my_capsules', 'my_capsule_week']) {
      const r = await call(web, fn);
      check(`${fn} demande un compte`, r.error !== null, r.error ?? 'lue');
    }
    const o = await call(web, 'open_capsule', { p_capsule: crypto.randomUUID() });
    check("la clé publique n'ouvre rien", o.error !== null, o.error ?? 'ouverte');
  }

  // ─── 2. Les droits des fonctions ────────────────────────────────────────
  console.log('Les droits des fonctions');
  {
    const expected = {
      collection_catalogue: 'tt',
      open_capsule: 'ft',
      my_capsules: 'ft',
      my_capsule_week: 'ft',
    };
    const serviceOnly = ['admin_give_capsule', 'admin_set_edition_vignette'];
    const internal = [
      'capsules_open',
      'paris_week_start',
      'vignettes_edition_guard',
      'vignette_series_edition_guard',
      'capsules_guard',
      'grant_capsules',
      'grant_capsules_safely',
      'capsules_on_bento',
      'capsules_on_bento_item',
      'capsules_on_comment',
      'capsules_on_item',
      'capsules_on_achievement',
      'capsule_odds',
      'capsule_pool',
      'capsule_draw',
      'notification_events_v2',
      'daily_recap_capsule_counts',
      'daily_recap_figures',
      'daily_recap_text',
    ];
    const names = [...Object.keys(expected), ...serviceOnly, ...internal];
    const rows = psql(
      `select p.proname || '|' || has_function_privilege('anon', p.oid, 'execute')::text || '|' || has_function_privilege('authenticated', p.oid, 'execute')::text || '|' || has_function_privilege('service_role', p.oid, 'execute')::text || '|' || coalesce(array_to_string(p.proconfig, ' '), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (${names.map((x) => `'${x}'`).join(', ')}) order by p.proname`,
    )
      .split('\n')
      .map((line) => line.split('|'));
    check(
      'chaque fonction existe, une fois',
      rows.length === names.length,
      `${rows.length} / ${names.length}`,
    );
    const b = (v) => (v === 'true' ? 't' : 'f');
    const wrong = rows.filter(([name, anon, auth, service, conf]) => {
      const pair = b(anon) + b(auth);
      if (!/search_path=""/.test(conf)) return true;
      if (name in expected) return pair !== expected[name];
      if (serviceOnly.includes(name)) return pair !== 'ff' || service !== 'true';
      return pair !== 'ff';
    });
    check(
      'les bons droits, et search_path vide partout',
      wrong.length === 0,
      wrong.map((r) => r.join('|')).join(' ; '),
    );
    const table = psql(
      "select c.relrowsecurity::text || has_table_privilege('anon', c.oid, 'select,insert,update,delete')::text || has_table_privilege('authenticated', c.oid, 'select,insert,update,delete')::text from pg_class c where c.oid = 'public.capsules'::regclass",
    );
    check('la table : RLS active, aucun droit client', table === 'truefalsefalse', table);
  }

  // ─── 3. L'interrupteur (§6.7, D15) ──────────────────────────────────────
  console.log("L'interrupteur");
  {
    const def = psql(
      "select column_default from information_schema.columns where table_schema = 'public' and table_name = 'app_config' and column_name = 'capsules_enabled'",
    );
    check('allumé par défaut', def === 'true', def);
    await setConfig({ collection_enabled: false });
    check('collection éteinte : capsules fermées', psql('select public.capsules_open()') === 'f');
    await setConfig({ collection_enabled: true, capsules_enabled: false });
    check('interrupteur éteint : capsules fermées', psql('select public.capsules_open()') === 'f');
    await setConfig({ capsules_enabled: true });
    check('les deux allumés : ouvertes', psql('select public.capsules_open()') === 't');
  }

  // ─── 4. La semaine de Paris (D6) ────────────────────────────────────────
  console.log('La semaine de Paris');
  {
    const cases = [
      ['2026-12-13 23:30:00+00', '2026-12-14', 'lundi 0 h 30 à Paris, dimanche à Londres'],
      ['2026-12-13 22:59:59+00', '2026-12-07', 'dimanche 23 h 59 à Paris'],
      ['2026-12-14 22:59:59+00', '2026-12-14', 'lundi 23 h 59 à Paris'],
      ['2026-03-29 22:30:00+00', '2026-03-30', "lundi 0 h 30, à l'heure d'été"],
      ['2026-03-29 21:59:59+00', '2026-03-23', "dimanche 23 h 59, à l'heure d'été"],
      ['2026-10-25 23:00:00+00', '2026-10-26', "lundi 0 h, au retour de l'heure d'hiver"],
    ];
    const got = psql(
      `select string_agg(public.paris_week_start(x::timestamptz)::text, ',' order by n) from unnest(array[${cases.map(([at]) => `'${at}'`).join(', ')}]) with ordinality as t(x, n)`,
    ).split(',');
    cases.forEach(([, want, label], i) => check(label, got[i] === want, got[i]));
  }

  // Le lundi 0 h de la semaine, heure de Paris, et une heure avant.
  const weekStartMs = Number(
    psql(
      "select floor(extract(epoch from (public.paris_week_start(now())::timestamp at time zone 'Europe/Paris')) * 1000)::bigint",
    ),
  );
  const lastWeek = new Date(weekStartMs - 60 * 60 * 1000).toISOString();

  // ─── 5. La capsule de la semaine (D6, D7) ───────────────────────────────
  console.log('La capsule de la semaine');
  const pub = await keptMember('publie');
  const pubBento = await bento(pub);
  const com = await keptMember('commente');
  const itm = await keptMember('propose');
  let comCommentId;
  {
    let list = await capsulesOf(pub);
    check('publier un bento la donne', weekLabel(list) === 'publish', weekLabel(list) || 'aucune');
    await bento(pub, { slug: 'deux', primary: false });
    await comment(pub, pubBento);
    list = await capsulesOf(pub);
    check(
      'une seule par semaine, quels que soient les gestes',
      ofOrigin(list, 'week').length === 1,
      weekLabel(list),
    );
    const week = psql(
      `select week_start::text from public.capsules where user_id = '${pub.id}' and origin = 'week'`,
    );
    check(
      'datée du lundi de la semaine en cours',
      week === psql('select public.paris_week_start(now())::text'),
      week,
    );

    const ret = await anonymousMember('retouche');
    const retBento = await bento(ret, { at: lastWeek });
    await keep(ret);
    const { error } = await admin
      .from('bento_items')
      .insert({ bento_id: retBento, category_id: 1, item_id: await teamItem('Film') });
    if (error) throw new Error(`case : ${error.message}`);
    list = await capsulesOf(ret);
    check(
      'changer une case d’un bento publié la donne',
      weekLabel(list) === 'retouch',
      weekLabel(list) || 'aucune',
    );

    comCommentId = await comment(com, pubBento);
    list = await capsulesOf(com);
    check('commenter la donne', weekLabel(list) === 'comment', weekLabel(list) || 'aucune');

    await propose(itm, 'Proposé');
    list = await capsulesOf(itm);
    check('proposer un item la donne', weekLabel(list) === 'item', weekLabel(list) || 'aucune');

    const drafter = await keptMember('brouillon');
    const draftBento = await bento(drafter, { at: null });
    const slot = await admin
      .from('bento_items')
      .insert({ bento_id: draftBento, category_id: 1, item_id: await teamItem('Brouillon') });
    if (slot.error) throw new Error(`case : ${slot.error.message}`);
    list = await capsulesOf(drafter);
    check("remplir un bento en brouillon n'en donne pas", list.length === 0, JSON.stringify(list));

    const early = await anonymousMember('avant');
    await bento(early);
    list = await capsulesOf(early);
    check("un compte pas encore gardé n'en reçoit pas", list.length === 0, JSON.stringify(list));
    await keep(early);
    const r = await call(early.client, 'my_capsules');
    list = await capsulesOf(early);
    check(
      "gardé dans la semaine, le geste d'avant la donne à la lecture (D7)",
      !r.error && weekLabel(list) === 'publish',
      r.error ?? (weekLabel(list) || 'aucune'),
    );
    const wk = first((await call(early.client, 'my_capsule_week')).data);
    check(
      'my_capsule_week : la semaine reçue, pas ouverte',
      wk?.received_at != null &&
        wk?.opened_at == null &&
        wk?.week_start === psql('select public.paris_week_start(now())::text'),
      JSON.stringify(wk),
    );

    const late = await anonymousMember('tard');
    await bento(late, { at: lastWeek });
    await keep(late);
    await call(late.client, 'my_capsules');
    list = await capsulesOf(late);
    check(
      'une semaine passée ne se rattrape pas',
      ofOrigin(list, 'week').length === 0,
      weekLabel(list),
    );
    const wk2 = first((await call(late.client, 'my_capsule_week')).data);
    check(
      'my_capsule_week : rien reçu cette semaine',
      wk2 != null && wk2.received_at == null,
      JSON.stringify(wk2),
    );
  }

  // ─── 6. Une capsule par succès (D1, D13) ────────────────────────────────
  console.log('Une capsule par succès');
  {
    let list = await capsulesOf(pub);
    const own = Number(achievementsOf(pub));
    check(
      'le succès gagné au geste donne sa capsule tout de suite',
      own >= 1 && ofOrigin(list, 'achievement').length === own,
      `${ofOrigin(list, 'achievement').length} / ${own}`,
    );

    const key = psql(
      `select a.key from public.achievements a where not exists (select 1 from public.account_achievements x where x.user_id = '${kept.id}' and x.key = a.key) order by a.position limit 1`,
    );
    const { error } = await admin
      .from('account_achievements')
      .insert({ user_id: kept.id, key, unlocked_at: new Date().toISOString() });
    if (error) throw new Error(`succès posé : ${error.message}`);
    list = await capsulesOf(kept);
    check(
      "un succès posé hors d'un geste, comme l'accord à tous, donne la sienne",
      ofOrigin(list, 'achievement')
        .map((c) => c.achievement_key)
        .join(',') === key,
      `${key} → ${JSON.stringify(list.map((c) => c.achievement_key))}`,
    );

    const ret = await anonymousMember('ancien');
    await bento(ret, { at: lastWeek });
    const before = Number(achievementsOf(ret));
    await keep(ret);
    await call(ret.client, 'my_capsules');
    list = await capsulesOf(ret);
    check(
      'les succès gagnés avant le compte gardé donnent les leurs à la lecture',
      before >= 1 && ofOrigin(list, 'achievement').length === before,
      `${ofOrigin(list, 'achievement').length} / ${before}`,
    );
    await call(ret.client, 'my_capsules');
    list = await capsulesOf(ret);
    check('relue, la liste ne double rien', ofOrigin(list, 'achievement').length === before);

    await setConfig({ collection_enabled: false });
    const dark = await keptMember('eteinte');
    await bento(dark);
    list = await capsulesOf(dark);
    const darkAch = Number(achievementsOf(dark));
    check(
      'collection éteinte : le succès est posé, sans capsule',
      darkAch >= 1 && list.length === 0,
      `${darkAch} / ${list.length}`,
    );
    await setConfig({ collection_enabled: true });
    const r = await call(dark.client, 'my_capsules');
    list = await capsulesOf(dark);
    check(
      "à l'allumage, le succès et la semaine donnent les leurs",
      !r.error && ofOrigin(list, 'achievement').length === darkAch && weekLabel(list) === 'publish',
      r.error ?? JSON.stringify(list.map((c) => c.origin)),
    );
    check(
      'my_capsules les rend fermées, la plus ancienne d’abord',
      Array.isArray(r.data) &&
        r.data.length === list.length &&
        r.data.every((c, i) => c.capsule_id === list[i].id),
      JSON.stringify(r.data?.map((c) => c.origin)),
    );
    const ach = r.data?.find((c) => c.origin === 'achievement');
    check(
      'la capsule d’un succès porte son titre',
      typeof ach?.achievement_title === 'string' && ach.achievement_title.length > 0,
      JSON.stringify(ach),
    );
  }

  // ─── 7. Les comptes gardés seuls (D6 du 43) ─────────────────────────────
  console.log('Les comptes gardés seuls');
  {
    await bento(loose);
    await call(loose.client, 'my_capsules');
    const list = await capsulesOf(loose);
    check(
      "un compte anonyme n'en reçoit aucune, même ses succès",
      list.length === 0 && Number(achievementsOf(loose)) >= 1,
      `${list.length}`,
    );
    const g = await call(admin, 'admin_give_capsule', { p_user: loose.id, p_reason: 'Concours' });
    check(
      "l'équipe ne lui en offre pas",
      g.error !== null && /gardés/.test(g.error),
      g.error ?? 'offerte',
    );
    const n = psql(`select public.grant_capsules('${loose.id}')`);
    check('la pose ne fait rien pour lui', n === '0', n);
  }

  // ─── 8. Les chances et le report (D9, D22) ──────────────────────────────
  console.log('Les chances et le report');
  {
    const odds = psql(
      "select string_agg(rarity || ':' || chance, ',' order by rank) from public.capsule_odds()",
    );
    check('85 / 12 / 3, jamais de légendaire', odds === 'common:0.85,rare:0.12,shiny:0.03', odds);
    const draft = await series('Brouillon en jeu', { in_capsules: true });
    await vignette(draft, 1);
    const inPool = psql(`select count(*) from public.capsule_pool() where series_id = '${draft}'`);
    check("une série en brouillon n'est pas en jeu", inPool === '0', inPool);
    const edSeries = psql(
      `select count(*) from public.capsule_pool() p join public.vignette_series s on s.id = p.series_id where s.kind <> 'permanent'`,
    );
    check("aucune série d'édition, d'épisode ou d'événement en jeu", edSeries === '0', edSeries);

    const draw = (roll, pick, without = []) =>
      psqlScript(`begin;
${without.length ? `update public.vignette_series set in_capsules = false where id in (${without.map((x) => `'${x}'`).join(', ')});` : ''}
select coalesce((select v.rarity from public.vignettes v where v.id = public.capsule_draw(${roll}, ${pick})), 'rien');
rollback;`);
    const cases = [
      [0, 0, [], 'common', 'tirage 0 : courante'],
      [0.8499, 0.5, [], 'common', 'tirage 0,8499 : courante'],
      [0.85, 0.5, [], 'rare', 'tirage 0,85 : rare'],
      [0.9699, 0.5, [], 'rare', 'tirage 0,9699 : rare'],
      [0.97, 0.5, [], 'shiny', 'tirage 0,97 : brillante'],
      [0.9999, 0.9999, [], 'shiny', 'tirage 0,9999 : brillante'],
      [0.98, 0, [sS], 'rare', 'sans brillante, sa part va à la rare'],
      [0.98, 0, [sS, sR], 'common', 'sans brillante ni rare, à la courante'],
      [0.9, 0, [sR], 'common', 'sans rare, sa part va à la courante'],
      [0.5, 0, [sC], 'rare', 'sans courante, sa part va à la rare, au-dessus'],
      [0.5, 0, [sC, sR], 'shiny', 'sans courante ni rare, à la brillante'],
      [0.5, 0, [sC, sR, sS], 'rien', 'aucune vignette en jeu : aucun tirage'],
    ];
    for (const [roll, pick, without, want, label] of cases) {
      const got = draw(roll, pick, without);
      check(label, got === want, got);
    }
    const picks = psql(
      `select count(distinct public.capsule_draw(0.1, x / 3.0 + 0.01)) from generate_series(0, 2) x`,
    );
    check('le second nombre choisit parmi les courantes, chacune', picks === '3', picks);
  }

  // ─── 9. Le tirage sur 20 000 ouvertures ─────────────────────────────────
  console.log(`Le tirage sur ${DRAWS.toLocaleString('fr-FR')} ouvertures`);
  {
    const lucky = await keptMember('chances');
    const started = Date.now();
    const out = psqlScript(`begin;
alter table public.vignette_copies disable trigger vignette_copies_achievements;
insert into public.capsules (user_id, origin, gift_reason)
select '${lucky.id}', 'gift', 'Banc des chances' from generate_series(1, ${DRAWS});
select set_config('request.jwt.claims', '{"sub":"${lucky.id}","role":"authenticated"}', true) is not null;
create temp table tirage on commit drop as
  select o.vignette_id, o.is_new, o.copies
  from public.capsules c
  cross join lateral public.open_capsule(c.id) o
  where c.user_id = '${lucky.id}' and c.gift_reason = 'Banc des chances';
select coalesce(jsonb_agg(x), '[]') from (
  select t.vignette_id, v.rarity, count(*)::integer as n
  from tirage t join public.vignettes v on v.id = t.vignette_id
  group by t.vignette_id, v.rarity
) x;
select count(*) filter (where is_new) || '|' || max(copies) from tirage;
rollback;`);
    const lines = out.split('\n');
    let rows;
    try {
      rows = JSON.parse(lines[1] ?? '');
    } catch {
      throw new Error(`banc des chances illisible : ${out.slice(0, 300)}`);
    }
    const [newCount] = (lines[2] ?? '').split('|');
    const total = rows.reduce((s, r) => s + r.n, 0);
    console.log(`        (${((Date.now() - started) / 1000).toFixed(1)} s, annulé ensuite)`);
    check(`${DRAWS} ouvertures, une vignette chacune`, total === DRAWS, `${total}`);
    check(
      'toutes parmi les vignettes en jeu',
      rows.every((r) => pool.has(r.vignette_id)),
      JSON.stringify(rows.map((r) => r.vignette_id)),
    );
    check('« Nouvelle » une fois par vignette', Number(newCount) === pool.size, newCount);
    const margin = (p) => 4.5 * Math.sqrt((p * (1 - p)) / DRAWS);
    const share = { common: 0.85, rare: 0.12, shiny: 0.03 };
    const sizes = { common: commons.length, rare: rares.length, shiny: 1 };
    for (const [rarity, p] of Object.entries(share)) {
      const n = rows.filter((r) => r.rarity === rarity).reduce((s, r) => s + r.n, 0);
      const got = n / DRAWS;
      check(
        `${rarity} : ${(got * 100).toFixed(2)} % pour ${p * 100} %`,
        Math.abs(got - p) <= margin(p),
        `marge ${(margin(p) * 100).toFixed(2)} points`,
      );
      const each = p / sizes[rarity];
      const off = rows.filter(
        (r) => r.rarity === rarity && Math.abs(r.n / DRAWS - each) > margin(each),
      );
      check(
        `${rarity} : chaque vignette à ${(each * 100).toFixed(2)} %, la même chance`,
        off.length === 0 && rows.filter((r) => r.rarity === rarity).length === sizes[rarity],
        off.map((r) => `${((r.n / DRAWS) * 100).toFixed(2)} %`).join(', '),
      );
    }
    const left = psql(`select count(*) from public.capsules where user_id = '${lucky.id}'`);
    check('rien ne reste du banc des chances', left === '0', left);
  }

  // ─── 10. L'ouverture (§6.4, D9, D10, D19) ───────────────────────────────
  console.log("L'ouverture");
  {
    const waiting = (await call(pub.client, 'my_capsules')).data ?? [];
    const target = waiting[0];
    const copiesBefore = psql(
      `select count(*) from public.vignette_copies where user_id = '${pub.id}'`,
    );
    let r = await call(pub.client, 'open_capsule', { p_capsule: target?.capsule_id });
    const opened = first(r.data);
    check(
      'ouverte : une vignette en jeu, Nouvelle, un exemplaire',
      !r.error && pool.has(opened?.vignette_id) && opened?.is_new === true && opened?.copies === 1,
      r.error ?? JSON.stringify(opened),
    );
    const source = psql(
      `select source from public.vignette_copies where id = '${opened?.copy_id}'`,
    );
    check("l'exemplaire vient d'une capsule", source === 'capsule', source);
    r = await call(pub.client, 'open_capsule', { p_capsule: target?.capsule_id });
    const again = first(r.data);
    check(
      'rappelée, elle rend le même résultat sans tirer deux fois (D10)',
      !r.error &&
        again?.copy_id === opened?.copy_id &&
        again?.vignette_id === opened?.vignette_id &&
        again?.opened_at === opened?.opened_at,
      r.error ?? JSON.stringify(again),
    );
    const copiesAfter = psql(
      `select count(*) from public.vignette_copies where user_id = '${pub.id}'`,
    );
    check(
      'un seul exemplaire posé',
      Number(copiesAfter) === Number(copiesBefore) + 1,
      `${copiesBefore} → ${copiesAfter}`,
    );
    const still = ((await call(pub.client, 'my_capsules')).data ?? []).some(
      (c) => c.capsule_id === target?.capsule_id,
    );
    check('ouverte, elle quitte la liste', !still);
    const progress = (await call(pub.client, 'my_achievement_progress')).data ?? [];
    check(
      'elle compte pour les vignettes différentes du 43',
      progress.some((x) => x.counter === 'distinct_vignettes' && x.value === 1),
      JSON.stringify(progress.filter((x) => x.counter === 'distinct_vignettes')),
    );

    const other = waiting[1];
    r = await call(com.client, 'open_capsule', { p_capsule: other?.capsule_id });
    check(
      "la capsule d'un autre compte reste fermée",
      r.error !== null && /introuvable/.test(r.error),
      r.error ?? 'ouverte',
    );

    // Seule la brillante en jeu : deux capsules, Nouvelle puis double.
    await inCapsules([sC, sR], false);
    const gifts = [];
    for (let i = 0; i < 2; i += 1)
      gifts.push(
        (await call(admin, 'admin_give_capsule', { p_user: com.id, p_reason: 'Doublon' })).data,
      );
    const a = first((await call(com.client, 'open_capsule', { p_capsule: gifts[0] })).data);
    const b = first((await call(com.client, 'open_capsule', { p_capsule: gifts[1] })).data);
    check(
      'la même vignette deux fois : Nouvelle, puis double « ×2 »',
      a?.vignette_id === shiny &&
        a?.is_new === true &&
        b?.vignette_id === shiny &&
        b?.is_new === false &&
        b?.copies === 2,
      JSON.stringify([a, b]),
    );
    const again2 = first((await call(com.client, 'open_capsule', { p_capsule: gifts[0] })).data);
    check(
      'rappelée, la première reste Nouvelle',
      again2?.is_new === true && again2?.copies === 2,
      JSON.stringify(again2),
    );

    // Aucune vignette en jeu : la capsule reste fermée (D9).
    await inCapsules([sS], false);
    const empty = (await call(admin, 'admin_give_capsule', { p_user: com.id, p_reason: 'Vide' }))
      .data;
    r = await call(com.client, 'open_capsule', { p_capsule: empty });
    const closed = psql(`select opened_at is null from public.capsules where id = '${empty}'`);
    check(
      'aucune vignette en jeu : refusée, la capsule reste fermée',
      r.error !== null && /aucune vignette/.test(r.error) && closed === 't',
      r.error ?? 'ouverte',
    );
    await inCapsules([sC, sR, sS], true);
    r = await call(com.client, 'open_capsule', { p_capsule: empty });
    check(
      'les vignettes revenues, elle s’ouvre',
      !r.error && pool.has(first(r.data)?.vignette_id),
      r.error ?? '',
    );
  }

  // ─── 11. Les éditions (D1 à D3, D12, D20) ───────────────────────────────
  console.log('Les éditions');
  {
    const e1 = await edition(1, ago(20 * DAY));
    const e2 = await edition(2, ago(10 * DAY));
    const e3 = await edition(3, new Date(Date.now() + 3 * DAY).toISOString());
    const e4 = await edition(4, null);
    // Jusqu'au dernier bento d'édition publié par le contrôle, il y a huit
    // jours : une édition de la pile dans la fenêtre fausserait « à temps ».
    const between = psql(
      `select count(*) from public.editions where released_at > '${ago(20 * DAY)}' and released_at < '${ago(8 * DAY)}' and id not in (${editionIds.join(', ')})`,
    );
    check('aucune autre édition entre celles du banc', between === '0', between);

    const box = await series('Éditions de janvier', { kind: 'edition' });
    const [v1, v2, v3, v4] = [
      await vignette(box, 1),
      await vignette(box, 2),
      await vignette(box, 3, { back_text: 'Le thème secret.' }),
      await vignette(box, 4),
    ];

    // Les garde-fous.
    const perm = await vignette(await series('Permanente'), 1);
    let w = await admin.from('vignettes').update({ edition_id: e1.id }).eq('id', perm);
    check(
      "la vignette d'une édition vit dans une série d'édition",
      w.error !== null,
      w.error?.message ?? 'acceptée',
    );
    w = await admin.from('vignette_series').update({ in_capsules: true }).eq('id', box);
    check(
      "une série d'édition n'entre pas dans les capsules",
      w.error !== null,
      w.error?.code ?? 'acceptée',
    );

    let r = await call(admin, 'admin_set_edition_vignette', { p_edition: e1.id, p_vignette: v1 });
    check(
      'choisie en brouillon, sans capsule tant que la boîte ne sort pas',
      r.error === null && r.data === 0,
      r.error ?? `${r.data}`,
    );
    w = await admin.from('vignettes').update({ edition_id: e1.id }).eq('id', v2);
    check('une vignette par édition', w.error !== null, w.error?.code ?? 'acceptée');
    w = await admin.from('vignette_series').update({ kind: 'permanent' }).eq('id', box);
    check(
      "une boîte qui porte des éditions reste une série d'édition",
      w.error !== null,
      w.error?.message ?? 'acceptée',
    );
    await call(admin, 'admin_set_edition_vignette', { p_edition: e3.id, p_vignette: v3 });
    await call(admin, 'admin_set_edition_vignette', { p_edition: e4.id, p_vignette: v4 });

    const onTime = await keptMember('atemps');
    await bento(onTime, { at: ago(15 * DAY), edition: e1.id, slug: 'edition-1', primary: false });
    const tooLate = await keptMember('lent');
    await bento(tooLate, { at: ago(5 * DAY), edition: e1.id, slug: 'edition-1', primary: false });
    const lastOne = await keptMember('derniere');
    await bento(lastOne, { at: ago(8 * DAY), edition: e2.id, slug: 'edition-2', primary: false });

    await call(onTime.client, 'my_capsules');
    check(
      "boîte en brouillon : pas encore de capsule d'édition",
      ofOrigin(await capsulesOf(onTime), 'edition').length === 0,
    );
    await publishSeries(box);
    r = await call(onTime.client, 'my_capsules');
    let eds = ofOrigin(await capsulesOf(onTime), 'edition');
    check(
      "la boîte sortie, publié avant l'édition suivante : la capsule arrive (D1, D2)",
      eds.length === 1 && eds[0].edition_id === e1.id,
      JSON.stringify(eds),
    );
    const line = r.data?.find((c) => c.origin === 'edition');
    check(
      "elle porte le titre de l'édition et sa vignette",
      line?.edition_title === e1.title && line?.edition_vignette_id === v1,
      JSON.stringify(line),
    );
    await call(tooLate.client, 'my_capsules');
    check(
      "publié après la sortie de l'édition suivante : composable, sans capsule",
      ofOrigin(await capsulesOf(tooLate), 'edition').length === 0,
    );

    r = await call(admin, 'admin_set_edition_vignette', { p_edition: e2.id, p_vignette: v2 });
    eds = ofOrigin(await capsulesOf(lastOne), 'edition');
    check(
      "la vignette choisie après coup donne sa capsule à ceux qui l'ont publiée à temps",
      r.error === null && r.data >= 1 && eds.length === 1 && eds[0].edition_id === e2.id,
      r.error ?? `${r.data} ${JSON.stringify(eds)}`,
    );

    const ed = (await capsulesOf(onTime)).find((c) => c.origin === 'edition');
    r = await call(onTime.client, 'open_capsule', { p_capsule: ed?.id });
    check(
      'elle donne la vignette de son édition, sans hasard',
      !r.error && first(r.data)?.vignette_id === v1,
      r.error ?? JSON.stringify(r.data),
    );
    r = await call(admin, 'admin_set_edition_vignette', { p_edition: e1.id, p_vignette: v3 });
    check(
      "une vignette qui a des exemplaires ne change plus d'édition",
      r.error !== null && /figée/.test(r.error),
      r.error ?? 'changée',
    );

    // La silhouette (D3, D20) : la base masque, l'écran n'a rien à cacher.
    const cat = (await call(web, 'collection_catalogue')).data ?? [];
    const row = (id) => cat.find((x) => x.vignette_id === id);
    const hidden = row(v3);
    check(
      'édition à venir : ni nom, ni contenu, ni dos pour un visiteur',
      hidden?.vignette_hidden === true &&
        [
          hidden.name,
          hidden.content,
          hidden.popy,
          hidden.image_url,
          hidden.back_text,
          hidden.provenance,
          hidden.quote_text,
        ].every((x) => x == null),
      JSON.stringify(hidden),
    );
    check(
      'seulement sa case, sa rareté et la date de son édition',
      hidden?.number === 3 &&
        hidden?.rarity === 'common' &&
        hidden?.edition_id === e3.id &&
        hidden?.edition_released_at != null,
      JSON.stringify(hidden),
    );
    check(
      'une édition sans date reste masquée',
      row(v4)?.vignette_hidden === true && row(v4)?.name == null,
      JSON.stringify(row(v4)),
    );
    check(
      'une édition sortie se montre',
      row(v1)?.vignette_hidden === false &&
        row(v1)?.name === 'Case 1' &&
        row(v1)?.edition_id === e1.id,
      JSON.stringify(row(v1)),
    );
    const capsRow = cat.find((x) => x.series_id === sC);
    check(
      'le catalogue dit si une série est dans les capsules',
      capsRow?.series_in_capsules === true && row(v1)?.series_in_capsules === false,
    );
    const mine = ((await call(onTime.client, 'collection_catalogue')).data ?? []).find(
      (x) => x.vignette_id === v3,
    );
    check('masquée aussi pour un compte', mine?.vignette_hidden === true && mine?.name == null);
  }

  // ─── 12. La capsule offerte, et celle qui reste (D16, D18) ──────────────
  console.log('La capsule offerte, et celle qui reste');
  {
    const g = await call(admin, 'admin_give_capsule', {
      p_user: kept.id,
      p_reason: '  Concours de Noël  ',
    });
    const reason = psql(`select gift_reason from public.capsules where id = '${g.data}'`);
    check(
      "l'équipe en offre une, motif nettoyé",
      g.error === null && reason === 'Concours de Noël',
      g.error ?? reason,
    );
    let r = await call(admin, 'admin_give_capsule', { p_user: kept.id, p_reason: '' });
    check('un motif vide est refusé', r.error !== null, r.error ?? 'offerte');
    r = await call(admin, 'admin_give_capsule', { p_user: kept.id, p_reason: null });
    check('un motif absent aussi', r.error !== null, r.error ?? 'offerte');
    const twice = await call(admin, 'admin_give_capsule', { p_user: kept.id, p_reason: 'Encore' });
    check(
      'les capsules offertes ne sont pas limitées',
      twice.error === null && ofOrigin(await capsulesOf(kept), 'gift').length === 2,
    );
    const opened = first((await call(kept.client, 'open_capsule', { p_capsule: g.data })).data);
    check(
      'elle se tire comme celle de la semaine',
      pool.has(opened?.vignette_id),
      JSON.stringify(opened),
    );

    await admin.from('bento_comments').delete().eq('id', comCommentId);
    check(
      'un commentaire supprimé ne reprend pas sa capsule (D18)',
      weekLabel(await capsulesOf(com)) === 'comment',
    );
  }

  // ─── 13. La provenance figée, l'ouverture définitive ────────────────────
  console.log("La provenance figée, l'ouverture définitive");
  {
    const list = await capsulesOf(pub);
    const shut = list.find((c) => !c.opened_at);
    const open = list.find((c) => c.opened_at);
    // Des changements de forme valide : seul le garde-fou les refuse.
    const week = list.find((c) => c.origin === 'week');
    let w = await admin.from('capsules').update({ week_start: '2026-11-30' }).eq('id', week.id);
    check(
      'une capsule ne change pas de semaine',
      w.error !== null && /provenance/.test(w.error.message),
      w.error?.message ?? 'changée',
    );
    w = await admin
      .from('capsules')
      .update({ granted_at: '2026-01-01T00:00:00Z' })
      .eq('id', shut.id);
    check(
      "ni de date d'arrivée",
      w.error !== null && /provenance/.test(w.error.message),
      w.error?.message ?? 'changée',
    );
    w = await admin.from('capsules').update({ opened_at: null, copy_id: null }).eq('id', open.id);
    check('une capsule ouverte le reste', w.error !== null, w.error?.message ?? 'refermée');
    w = await admin
      .from('capsules')
      .update({ opened_at: new Date().toISOString() })
      .eq('id', shut.id);
    check('ouverte sans exemplaire : refusé', w.error !== null, w.error?.code ?? 'acceptée');
    w = await admin.from('capsules').insert({
      user_id: kept.id,
      origin: 'week',
      week_start: '2026-12-07',
      week_trigger: 'publish',
      gift_reason: 'Les deux',
    });
    check('une provenance à la fois', w.error !== null, w.error?.code ?? 'acceptée');
  }

  // ─── 14. Notifs (D17) ───────────────────────────────────────────────────
  console.log('Notifs');
  {
    let r = await call(pub.client, 'list_notifications_v2');
    let caps = (r.data ?? []).filter((x) => x.kind === 'capsule');
    const ach = ofOrigin(await capsulesOf(pub), 'achievement').map((c) => `capsule:${c.id}`);
    check(
      'la 2.5 voit la capsule de la semaine, pas celle d’un succès',
      !r.error &&
        caps.length === 1 &&
        caps[0].detail === 'week|' &&
        !caps.some((x) => ach.includes(x.group_key)),
      r.error ?? JSON.stringify(caps),
    );
    r = await call((await findAccount('atemps')).client, 'list_notifications_v2');
    caps = (r.data ?? []).filter((x) => x.kind === 'capsule');
    check(
      "celle d'une édition, avec son titre",
      caps.some((x) => x.detail.startsWith('edition|C44 1')),
      JSON.stringify(caps.map((x) => x.detail)),
    );
    r = await call(kept.client, 'list_notifications_v2');
    caps = (r.data ?? []).filter((x) => x.kind === 'capsule');
    check(
      'une capsule offerte',
      caps.filter((x) => x.detail === 'gift|').length === 2,
      JSON.stringify(caps.map((x) => x.detail)),
    );
    r = await call(pub.client, 'list_notifications');
    check(
      'la 2.0.0 ne reçoit aucune sorte nouvelle',
      !r.error && !(r.data ?? []).some((x) => x.kind === 'capsule' || x.kind === 'vignette_gift'),
      r.error ?? '',
    );
    const badge = await call(kept.client, 'notification_badge');
    const badge2 = await call(kept.client, 'notification_badge_v2');
    check(
      'la cloche de la 2.5 compte les capsules, celle de la 2.0.0 non',
      badge2.data > badge.data,
      `${badge.data} / ${badge2.data}`,
    );
    await setConfig({ capsules_enabled: false });
    r = await call(kept.client, 'list_notifications_v2');
    check(
      'fermées, les capsules quittent Notifs',
      !(r.data ?? []).some((x) => x.kind === 'capsule'),
    );
    await setConfig({ capsules_enabled: true });
  }

  // ─── 15. Fermées, les capsules attendent (D15) ──────────────────────────
  console.log('Fermées, les capsules attendent');
  {
    const waitingBefore = ((await call(pub.client, 'my_capsules')).data ?? []).length;
    await setConfig({ capsules_enabled: false });
    let r = await call(pub.client, 'my_capsules');
    check(
      'my_capsules ne rend rien',
      !r.error && (r.data ?? []).length === 0,
      r.error ?? JSON.stringify(r.data),
    );
    const shut = (await capsulesOf(pub)).find((c) => !c.opened_at);
    r = await call(pub.client, 'open_capsule', { p_capsule: shut?.id });
    check('aucune ne s’ouvre', r.error !== null && /fermées/.test(r.error), r.error ?? 'ouverte');
    const wk = await call(pub.client, 'my_capsule_week');
    check(
      'la semaine ne se lit plus',
      !wk.error && (wk.data ?? []).length === 0,
      wk.error ?? JSON.stringify(wk.data),
    );
    const quiet = await keptMember('fermee');
    await bento(quiet);
    check('aucune n’arrive au geste', (await capsulesOf(quiet)).length === 0);
    await setConfig({ capsules_enabled: true });
    r = await call(pub.client, 'my_capsules');
    check(
      'rouvertes, celles reçues attendent toujours',
      (r.data ?? []).length === waitingBefore,
      `${(r.data ?? []).length} / ${waitingBefore}`,
    );
    await call(quiet.client, 'my_capsules');
    check(
      'et le geste de la semaine donne la sienne',
      weekLabel(await capsulesOf(quiet)) === 'publish',
    );
    await setConfig({ collection_enabled: false });
    r = await call(pub.client, 'my_capsules');
    check(
      'collection éteinte : rien non plus',
      !r.error && (r.data ?? []).length === 0,
      r.error ?? '',
    );
    await setConfig({ collection_enabled: true });
  }

  // ─── 16. Réclamation, suppression, push, la 2.0.0 ───────────────────────
  console.log("Réclamation d'un invité, suppression d'un compte, push, la 2.0.0");
  {
    const fk = psql(
      "select confupdtype::text || confdeltype::text from pg_constraint where conrelid = 'public.capsules'::regclass and confrelid = 'public.users'::regclass",
    );
    check('les capsules suivent un identifiant changé, et la suppression', fk === 'cc', fk);
    const gone = await keptMember('supprime');
    await bento(gone);
    await admin.from('users').delete().eq('id', gone.id);
    const left = psql(`select count(*) from public.capsules where user_id = '${gone.id}'`);
    check('supprimer un compte supprime ses capsules', left === '0', left);
    const kinds = psql(
      "select string_agg(conname, ',' order by conname) from pg_constraint where conname in ('push_tickets_kind_check', 'push_health_last_sent_kind_check') and pg_get_constraintdef(oid) like '%collection_series%' and pg_get_constraintdef(oid) like '%achievement%'",
    );
    check(
      "le push de l'annonce d'une série a son type",
      kinds === 'push_health_last_sent_kind_check,push_tickets_kind_check',
      kinds,
    );
    const announced = psql(
      "select data_type || ':' || is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'vignette_series' and column_name = 'announced_at'",
    );
    check(
      "l'heure de l'annonce d'une série, vide au départ",
      announced === 'timestamp with time zone:YES',
      announced,
    );
    const announceRights = psql(
      "select has_column_privilege('authenticated', 'public.vignette_series', 'announced_at', 'UPDATE')::text || has_column_privilege('anon', 'public.vignette_series', 'announced_at', 'UPDATE')::text",
    );
    check(
      "seul le back-office pose l'heure de l'annonce",
      announceRights === 'falsefalse',
      announceRights,
    );
    const print = psql(
      "select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('list_notifications', 'notification_badge', 'notification_events', 'account_achievements_of', 'my_achievement_progress', 'achievement_candidates', 'award_achievements', 'award_achievement_to_all')",
    );
    check(
      'les huit fonctions que lit la 2.0.0 ne changent pas',
      print === FINGERPRINT_2_0_0,
      print,
    );
  }
}

async function findAccount(name) {
  const account = accounts.get(name);
  if (!account) throw new Error(`compte ${name} introuvable`);
  return account;
}

async function cleanup() {
  if (configBefore) await setConfig(configBefore).catch(() => {});
  // Une requête Supabase se laisse attendre, mais n'a pas de `.catch`.
  if (foreignPool.length > 0) await inCapsules(foreignPool, true).then(undefined, () => {});
  const users = [...created];
  if (users.length > 0) {
    await admin.from('capsules').delete().in('user_id', users);
    await admin.from('account_achievements').delete().in('user_id', users);
    await admin.from('vignette_copies').delete().in('user_id', users);
  }
  for (const id of seriesIds) {
    psql(
      `delete from public.capsules c using public.vignette_copies k, public.vignettes v where c.copy_id = k.id and v.id = k.vignette_id and v.series_id = '${id}'`,
    );
    psql(
      `delete from public.vignette_copies c using public.vignettes v where v.id = c.vignette_id and v.series_id = '${id}'`,
    );
    await admin.from('vignette_series').delete().eq('id', id);
  }
  for (const id of created) {
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
  if (itemIds.length > 0) await admin.from('items').delete().in('id', itemIds);
  if (editionIds.length > 0) {
    psql(`delete from public.capsules where edition_id in (${editionIds.join(', ')})`);
    await admin.from('editions').delete().in('id', editionIds);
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
