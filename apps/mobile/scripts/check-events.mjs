/**
 * Contrôles des événements, chantier 46, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Même montage que
 * `check-codes.mjs` : le vrai `supabase-js`, à la clé anonyme, avec de vrais
 * comptes ; `psql` pour fabriquer un jeton d'une autre tranche et pour les
 * garde-fous.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-events.mjs
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut. Tout ce
 * que le script crée est retiré à la fin, et les interrupteurs remis.
 *
 * Ce que ces contrôles gardent, §3 et §6 de `docs/UX-46-EVENEMENTS.md` :
 *
 *    1. tables et gestes de l'équipe fermés aux clients ; `search_path` ;
 *    2. la fiche d'un salon et ses garde-fous ;
 *    3. les jours et les tirages, figés dès le premier départ (E6) ;
 *    4. l'écran du stand : la clé, les états, le jeton (§3.5) ;
 *    5. le QR : l'ordre des numéros, une fois par compte, la tranche (E3),
 *       les refus et leur ordre (§3.4) ;
 *    6. un compte pas gardé : rien de donné, rien de mis de côté (E4) ;
 *    7. les numéros partis ensemble : ni double, ni dépassement (D33) ;
 *    8. les cartes : leur numéro, « déjà la tienne » sans les consommer, la
 *       mise de côté, la coupure (§3.6, E5, E7) ;
 *    9. le lien de l'écran révoqué ;
 *   10. le catalogue et la collection d'un compte (§3.7).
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
  const pseudo = `c46${account.name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${account.name} : ${error.message}`);
  account.pseudo = pseudo;
  return account;
}

/** Garder son compte, comme au bout de `keep.tsx` (28) : l'adresse confirmée. */
async function keep(account) {
  const email = `c46-${account.name}-${tag}@recette.test`;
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

const use = async (account, code) =>
  (await call(account.client, 'use_vignette_code', { p_code: code })).data;
const open = async (account, code) =>
  (await call(account.client, 'open_vignette_link', { p_code: code })).data;
const preview = async (account, code) =>
  (await call(account.client, 'preview_vignette_code', { p_code: code })).data;
const err = (r) => r?.error ?? r?.result ?? 'rien';
const count = (sql) => Number(psql(sql));
const missesOf = (account) =>
  count(`select count(*) from public.guest_claim_attempts where user_id = '${account.id}'`);
const copiesOf = (account, vignetteId) =>
  psql(
    `select coalesce(string_agg(source || ':' || serial, ',' order by serial), '') from public.vignette_copies where user_id = '${account.id}' and vignette_id = '${vignetteId}' and revoked_at is null`,
  );

/** Un jour du salon, à Paris, compté depuis aujourd'hui. */
const day = (n) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(Date.now() + n * DAY);

/** Le jeton qu'affichait l'écran il y a `back` tranches. */
const token = (seriesId, back = 0) =>
  psql(
    `select public.stand_token(stand_code, stand_secret, public.stand_window(now()) - ${back}) from public.vignette_events where series_id = '${seriesId}'`,
  );
const keyOf = (seriesId) =>
  psql(`select stand_key from public.vignette_events where series_id = '${seriesId}'`);
const screen = async (key) => {
  const { data, error } = await web.rpc('stand_screen', { p_key: key });
  if (error) throw new Error(`écran : ${error.message}`);
  return data[0] ?? null;
};

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const cardCode = () =>
  Array.from({ length: 8 }, () => ALPHABET[Math.floor(Math.random() * 32)]).join('');

const saveEvent = (seriesId, patch = {}) =>
  call(admin, 'admin_save_event', {
    p_series: seriesId,
    p_agenda: null,
    p_name: 'Faux Salon',
    p_place: 'Hall 5',
    p_stand: 'Stand A12',
    p_starts_on: day(0),
    p_ends_on: day(2),
    p_logo_url: null,
    ...patch,
  });
const setDay = (vignetteId, d, total, cards) =>
  call(admin, 'admin_set_event_day', {
    p_vignette: vignetteId,
    p_day: d,
    p_total: total,
    p_cards: cards,
  });
const stand = (seriesId, state) =>
  call(admin, 'admin_set_stand_state', { p_series: seriesId, p_state: state });

async function run() {
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled, codes_enabled')
    .eq('id', 1)
    .single();
  configBefore = config;
  await setConfig({ collection_enabled: true, codes_enabled: true });

  const s = await series('Salon', { kind: 'event' });
  const v1 = await vignette(s, 1, { rarity: 'legendary', name: 'Jour un' });
  const v2 = await vignette(s, 2, { rarity: 'legendary', name: 'Jour deux' });
  const v3 = await vignette(s, 3, { rarity: 'common' });
  const sPlain = await series('Permanente');
  await vignette(sPlain, 1);

  // ─── 1. Les droits ───────────────────────────────────────────────────────
  console.log('Les droits');
  {
    const someone = await anonymous('droits');
    for (const t of [
      'vignette_events',
      'vignette_event_days',
      'vignette_event_receipts',
      'vignette_card_lots',
    ]) {
      const r = await someone.client.from(t).select('*').limit(1);
      check(`${t} fermée aux clients`, r.error?.code === '42501', r.error?.code ?? 'lisible');
    }
    const open_ = psql(
      "select string_agg(p.proname, ',' order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') and (p.proname like '%stand%' or p.proname like '%event_%' or p.proname like '%card_lot%' or p.proname = 'open_vignette_link') and p.proname not in ('notification_events', 'vignette_copy_standing')",
    );
    check(
      "les clients n'ont que le lien et l'écran",
      open_ === 'open_vignette_link,stand_screen',
      open_,
    );
    const anon_ = psql(
      "select has_function_privilege('anon', 'public.open_vignette_link(text)', 'execute')::text || has_function_privilege('anon', 'public.stand_screen(text)', 'execute')::text",
    );
    check("un visiteur lit l'écran, n'ouvre pas de lien", anon_ === 'falsetrue', anon_);
    const path = psql(
      "select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'stand%' or p.proname like 'admin_%event%' or p.proname like 'admin_%stand%' or p.proname like 'admin_%card_lot' or p.proname in ('open_vignette_link', 'event_owned_answer', 'vignette_code_attempt', 'my_code_claims', 'collection_catalogue', 'account_collection_of')) and not coalesce(p.proconfig @> array['search_path=\"\"'], false)",
    );
    check('un `search_path` vide partout', path === '0', `${path} sans`);
  }

  // ─── 2. La fiche d'un salon ──────────────────────────────────────────────
  console.log("La fiche d'un salon");
  {
    const plain = await saveEvent(sPlain);
    check(
      "une série permanente n'a pas de salon",
      /événement/.test(plain.error ?? ''),
      plain.error,
    );
    const long = await saveEvent(s, { p_name: 'Un nom de dix-neuf s' });
    check('un nom de plus de 18 signes est refusé', long.error !== null, long.error ?? 'accepté');
    const back = await saveEvent(s, { p_ends_on: day(-1) });
    check('une fin avant le début aussi', back.error !== null, back.error ?? 'acceptée');
    const early = await setDay(v1, day(0), 5, 2);
    check('pas de tirage sans salon', /salon/.test(early.error ?? ''), early.error ?? 'accepté');
    const ok = await saveEvent(s);
    check('le salon est créé', ok.error === null, ok.error ?? '');
    const key = keyOf(s);
    await saveEvent(s, { p_stand: '  Stand B4 ' });
    const row = psql(
      `select stand || '|' || stand_state from public.vignette_events where series_id = '${s}'`,
    );
    check("une retouche garde le lien et l'état", keyOf(s) === key && row === 'Stand B4|off', row);
    const kind = refused(`update public.vignette_series set kind = 'permanent' where id = '${s}'`);
    check('la série reste une série de salon', kind !== null, kind ?? 'acceptée');
  }

  // ─── 3. Les jours et les tirages ─────────────────────────────────────────
  console.log('Les jours et les tirages');
  {
    const none = await stand(s, 'live');
    check("l'écran ne s'ouvre pas sans légendaire du jour", none.error !== null, none.error);
    const common = await setDay(v3, day(1), 5, 0);
    check('une courante est refusée', /légendaire/.test(common.error ?? ''), common.error);
    const outside = await setDay(v1, day(5), 5, 0);
    check('un jour hors du salon aussi', /jour du salon/.test(outside.error ?? ''), outside.error);
    const many = await setDay(v1, day(0), 5, 6);
    check("plus de cartes que d'exemplaires aussi", many.error !== null, many.error);
    const first = await setDay(v1, day(0), 5, 2);
    check('5 exemplaires, dont 2 cartes', first.error === null, first.error ?? '');
    const same = await setDay(v2, day(0), 4, 0);
    check('une seule légendaire par jour (D32)', same.error !== null, same.error ?? 'acceptée');
    const second = await setDay(v2, day(1), 4, 3);
    check('la suivante, le lendemain', second.error === null, second.error ?? '');
    const shrink = await saveEvent(s, { p_ends_on: day(0) });
    check('le salon ne raccourcit pas sous un jour prévu', shrink.error !== null, shrink.error);
    const days = (a, b) => [
      { vignette_id: v1, day: a, total: 5, cards: 2 },
      { vignette_id: v2, day: b, total: 4, cards: 3 },
    ];
    const read = () =>
      psql(
        `select string_agg(d.day::text, ',' order by v.number) from public.vignette_event_days d join public.vignettes v on v.id = d.vignette_id where d.series_id = '${s}'`,
      );
    const moved = await saveEvent(s, {
      p_starts_on: day(20),
      p_ends_on: day(22),
      p_days: days(day(20), day(21)),
    });
    check(
      "un salon entier se décale d'un geste, fiche et jours ensemble",
      moved.error === null && read() === `${day(20)},${day(21)}`,
      moved.error ?? read(),
    );
    const swapped = await saveEvent(s, { p_days: days(day(1), day(0)) });
    check(
      "deux jours s'échangent d'un geste",
      swapped.error === null && read() === `${day(1)},${day(0)}`,
      swapped.error ?? read(),
    );
    const half = await saveEvent(s, { p_name: 'Moitié', p_days: days(day(0), day(0)) });
    check(
      "refusé, rien n'a changé : ni la fiche, ni les jours",
      half.error !== null &&
        read() === `${day(1)},${day(0)}` &&
        psql(`select name from public.vignette_events where series_id = '${s}'`) === 'Faux Salon',
      half.error ?? read(),
    );
    const alien = await saveEvent(sPlain, { p_days: days(day(0), day(1)) });
    check("les jours d'une autre série sont refusés", alien.error !== null, alien.error);
    await saveEvent(s, { p_days: days(day(0), day(1)) });
    const rarity = refused(`update public.vignettes set rarity = 'rare' where id = '${v1}'`);
    check('une légendaire de salon le reste', rarity !== null, rarity ?? 'acceptée');
  }

  // ─── 4. L'écran du stand ─────────────────────────────────────────────────
  console.log("L'écran du stand");
  const key = keyOf(s);
  {
    check('une mauvaise clé ne rend rien', (await screen('0'.repeat(32))) === null);
    const off = await screen(key);
    check(
      'éteint : « bientôt », sans jeton',
      off.state === 'soon' && off.token === null,
      off.state,
    );
    await stand(s, 'live');
    const draft = await screen(key);
    check(
      'série pas sortie : pas de jeton',
      draft.state === 'paused' && draft.token === null,
      draft.state,
    );
    await publishSeries(s);
    const live = await screen(key);
    check(
      'allumé : un jeton, 3 exemplaires au QR sur 5',
      live.state === 'live' &&
        live.remaining === 3 &&
        live.total === 5 &&
        live.vignette_name === 'Jour un',
      JSON.stringify(live),
    );
    check(
      "le jeton fait 12 signes de l'alphabet",
      /^[A-HJ-NP-Z2-9]{12}$/.test(live.token),
      live.token,
    );
    check(
      'il dit le temps qui reste',
      Number(live.token_seconds_left) > 0 && Number(live.token_seconds_left) <= 30,
      live.token_seconds_left,
    );
    check('deux tranches, deux jetons', token(s, 0) !== token(s, 1));
    await stand(s, 'paused');
    const paused = await screen(key);
    check(
      'en pause : pas de jeton',
      paused.state === 'paused' && paused.token === null,
      paused.state,
    );
    await stand(s, 'live');
    await setConfig({ codes_enabled: false });
    const cut = await screen(key);
    check(
      "l'interrupteur des codes coupe l'écran",
      cut.state === 'paused' && cut.token === null,
      cut.state,
    );
    await setConfig({ codes_enabled: true });
  }

  // ─── 5. Le QR ────────────────────────────────────────────────────────────
  console.log('Le QR du stand');
  const ana = await keptMember('ana');
  const bob = await keptMember('bob');
  {
    const look = await preview(ana, token(s));
    check("l'aperçu ne donne rien", look?.kept === true && copiesOf(ana, v1) === '', err(look));
    const got = await open(ana, token(s));
    check(
      'le lien donne tout de suite, numéro 1 sur 5 (E8)',
      got?.result === 'added' &&
        got.code.serial === 1 &&
        got.code.total === 5 &&
        got.code.event_name === 'Faux Salon',
      JSON.stringify(got),
    );
    check("l'exemplaire vient du salon", copiesOf(ana, v1) === 'event:1', copiesOf(ana, v1));
    const again = await open(ana, token(s));
    check(
      'une seule fois par compte, et son numéro rappelé (D32)',
      again?.error === 'event_owned' && again.code.serial === 1 && again.copy_id === got.copy_id,
      JSON.stringify(again),
    );
    const typed = token(s)
      .toLowerCase()
      .replace(/(.{4})/g, '$1 ');
    const stale = await use(bob, token(s, 3));
    check('un QR trop vieux est refusé', stale?.error === 'stand_stale', err(stale));
    check('ce refus ne compte pas comme un raté', missesOf(bob) === 0, String(missesOf(bob)));
    const late = await use(bob, token(s, 1));
    check('la tranche précédente vaut encore (E3)', late?.code?.serial === 2, JSON.stringify(late));
    check(
      'tapé en minuscules, espacé : le même jeton',
      (await use(bob, typed))?.error === 'event_owned',
    );
    const t = token(s);
    const forged = t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A');
    const fake = await use(bob, forged);
    check('une signature fausse est un code inconnu', fake?.error === 'unknown', err(fake));
    check('et compte comme un raté', missesOf(bob) === 1, String(missesOf(bob)));
    const revoked = psql(
      `update public.vignette_copies set revoked_at = now() where user_id = '${bob.id}' and vignette_id = '${v1}' returning serial`,
    );
    const back = await open(bob, token(s));
    check(
      'retirée, elle ne se regagne pas (E7)',
      revoked.startsWith('2') && back?.error === 'event_owned' && back.copy_id === null,
      JSON.stringify(back),
    );
    const frozen = await setDay(v1, day(0), 50, 2);
    check('le tirage est figé (E6)', /figé/.test(frozen.error ?? ''), frozen.error ?? 'accepté');
  }

  // ─── 6. Un compte pas encore gardé ───────────────────────────────────────
  console.log('Un compte pas encore gardé');
  const zoe = await anonymousMember('zoe');
  {
    const r = await open(zoe, token(s));
    check(
      '« garde ton compte d’abord » (E4)',
      r?.error === 'needs_account' && r.has_profile === true,
      err(r),
    );
    const left = psql(
      `select (select count(*) from public.vignette_event_receipts where user_id = '${zoe.id}') + (select count(*) from public.vignette_code_claims where user_id = '${zoe.id}')`,
    );
    check('rien de donné, rien de mis de côté', left === '0' && copiesOf(zoe, v1) === '', left);
  }

  // ─── 7. Le dernier numéro ────────────────────────────────────────────────
  console.log('Le dernier numéro, à plusieurs');
  {
    const crowd = [];
    for (const n of ['c1', 'c2', 'c3', 'c4']) crowd.push(await keptMember(n));
    const t = token(s);
    const answers = await Promise.all(crowd.map((a) => open(a, t)));
    const added = answers.filter((a) => a?.result === 'added');
    const out = answers.filter((a) => a?.error === 'event_sold_out');
    check(
      'un seul des quatre a le numéro 3, les autres « toutes parties »',
      added.length === 1 && added[0].code.serial === 3 && out.length === 3,
      answers.map(err).join(','),
    );
    const sold = await screen(key);
    check(
      "l'écran dit que tout est parti, sans jeton",
      sold.state === 'sold_out' &&
        sold.remaining === 0 &&
        sold.token === null &&
        sold.last_day === false,
      JSON.stringify(sold),
    );
  }

  // ─── 8. Les cartes ───────────────────────────────────────────────────────
  console.log('Les cartes');
  const codes = [cardCode(), cardCode()];
  {
    const lot = (vignetteId, list) =>
      call(admin, 'admin_create_card_lot', {
        p_vignette: vignetteId,
        p_codes: list,
        p_admin: 'check-events',
      });
    const short = await lot(v1, [cardCode()]);
    check('il faut autant de codes que de cartes', short.error !== null, short.error);
    const shape = await lot(v1, [cardCode(), 'OOOO1111']);
    check("un code hors de l'alphabet est refusé", shape.error !== null, shape.error);
    const made = await lot(v1, codes);
    check('le lot est tiré', made.error === null, made.error ?? '');
    const serials = psql(
      `select string_agg(serial::text, ',' order by serial) from public.vignette_codes where lot_id = '${made.data}'`,
    );
    check('les cartes ont les derniers numéros (D33)', serials === '4,5', serials);
    const clear = count(
      `select count(*) from public.vignette_codes k where k.lot_id = '${made.data}' and (k.word is not null or k::text like '%${codes[0]}%')`,
    );
    check('la base ne garde pas le code en clair', clear === 0, String(clear));
    check('un second lot est refusé', (await lot(v1, [cardCode(), cardCode()])).error !== null);

    const owned = await use(ana, codes[0]);
    check('« déjà la tienne », la carte reste bonne', owned?.error === 'event_owned', err(owned));
    const look = await preview(zoe, codes[0]);
    check(
      'son aperçu dit le numéro 4 sur 5',
      look?.code?.serial === 4 && look.code.total === 5,
      JSON.stringify(look),
    );
    const aside = await use(zoe, codes[0]);
    check('un compte pas gardé la met de côté', aside?.result === 'set_aside', err(aside));
    const twin = await use(zoe, codes[1]);
    check(
      'la seconde carte lui dit que la première attend',
      twin?.error === 'event_owned' && twin.waiting === true,
      JSON.stringify(twin),
    );
    await keep(zoe);
    const claims = await call(zoe.client, 'my_code_claims');
    check(
      'son compte gardé, elle arrive avec son numéro',
      claims.data?.length === 1 && copiesOf(zoe, v1) === 'code:4',
      copiesOf(zoe, v1),
    );
    const dan = await keptMember('dan');
    const direct = await use(dan, codes[1]);
    check(
      'un compte gardé la reçoit tout de suite',
      direct?.result === 'added' && copiesOf(dan, v1) === 'code:5',
    );
    check('elle ne sert pas deux fois', (await use(bob, codes[1]))?.error === 'card_used');

    const three = [cardCode(), cardCode(), cardCode()];
    const tomorrow = await lot(v2, three);
    check('le lot du lendemain est tiré', tomorrow.error === null, tomorrow.error ?? '');
    const soon = await use(ana, three[0]);
    check(
      'une carte ne marche pas avant son jour (E5)',
      soon?.error !== undefined && copiesOf(ana, v2) === '',
      err(soon),
    );
    psql(
      `update public.vignette_codes set opens_at = now() - interval '1 minute' where lot_id = '${tomorrow.data}'`,
    );
    const [one, two] = await Promise.all([use(ana, three[0]), use(ana, three[1])]);
    const gave = [one, two].filter((r) => r?.result === 'added').length;
    const kept = [one, two].filter((r) => r?.error === 'event_owned').length;
    check(
      'deux cartes ensemble : une seule sert',
      gave === 1 && kept === 1,
      `${err(one)},${err(two)}`,
    );
    const unused = count(
      `select count(*) from public.vignette_codes k where k.lot_id = '${tomorrow.data}' and not exists (select 1 from public.vignette_code_claims c where c.code_id = k.id)`,
    );
    check("l'autre n'est pas consommée", unused === 2, String(unused));
    const cut = await call(admin, 'admin_cut_card_lot', {
      p_lot: tomorrow.data,
      p_reason: 'Carton perdu',
    });
    check(
      'couper le lot coupe les deux cartes qui restent',
      cut.data === 2,
      String(cut.data ?? cut.error),
    );
    const dead = await use(dan, two?.result === 'added' ? three[0] : three[1]);
    check(
      'une carte coupée ne marche plus',
      dead?.error !== undefined && copiesOf(dan, v2) === '',
      err(dead),
    );
    const stats = await call(admin, 'admin_event_stats', { p_series: s });
    const [d1, d2] = stats.data ?? [];
    check(
      'le suivi : 3 au QR, 2 cartes utilisées ; puis 1 utilisée, 2 coupées',
      d1?.qr_given === 3 && d1.cards_used === 2 && d2?.cards_used === 1 && d2.cards_cut === 2,
      JSON.stringify(stats.data),
    );
    const list = await call(admin, 'admin_card_lot', { p_lot: made.data });
    check(
      'chaque carte dit qui l’a utilisée',
      list.data?.length === 2 &&
        list.data[0].pseudo === zoe.pseudo &&
        list.data[1].pseudo === dan.pseudo,
      JSON.stringify(list.data?.map((r) => [r.serial, r.pseudo])),
    );
    const move = refused(
      `update public.vignette_codes set serial = 9 where lot_id = '${made.data}' and serial = 4`,
    );
    check('une carte garde son numéro', move !== null, move ?? 'acceptée');
    const bare = refused(
      `insert into public.vignette_codes (kind, code_hash, vignette_id, created_by) values ('card', public.guest_code_hash('${cardCode()}'), '${v1}', 'check')`,
    );
    check('pas de carte légendaire sans numéro', /numéro/.test(bare ?? ''), bare ?? 'acceptée');
    const twice = refused(
      `insert into public.vignette_copies (vignette_id, user_id, source, serial) values ('${v1}', '${dan.id}', 'event', 2)`,
    );
    check(
      'un numéro retiré ne ressort pas (E7)',
      /vignette_copies_serial_once/.test(twice ?? ''),
      twice ?? 'accepté',
    );
  }

  // ─── 9. La fin, et le lien révoqué ───────────────────────────────────────
  console.log('La fin du salon, et le lien révoqué');
  {
    const eve = await keptMember('eve');
    const t = token(s);
    await stand(s, 'stopped');
    const over = await open(eve, t);
    check(
      'arrêté : « c’est terminé »',
      over?.error === 'event_over' && over.code.event_name === 'Faux Salon',
      err(over),
    );
    check("l'écran le dit aussi", (await screen(key)).state === 'over');
    await stand(s, 'live');
    await call(admin, 'admin_rotate_stand', { p_series: s });
    check("l'ancien lien ne rend plus rien", (await screen(key)) === null);
    check('le nouveau marche', (await screen(keyOf(s)))?.state === 'sold_out');
    check('un jeton de l’ancien est inconnu', (await open(eve, t))?.error === 'unknown');
  }

  // ─── 10. Ce que lisent l'app et le site ──────────────────────────────────
  console.log("Ce que lisent l'app et le site");
  {
    const { data: rows } = await web.rpc('collection_catalogue');
    const row = rows.find((r) => r.vignette_id === v1);
    check(
      'le catalogue porte le salon, le jour et le tirage',
      row?.event_name === 'Faux Salon' &&
        row.event_starts_on === day(0) &&
        row.event_day === day(0) &&
        row.event_total === 5,
      JSON.stringify([row?.event_name, row?.event_starts_on, row?.event_day, row?.event_total]),
    );
    const plain = rows.find((r) => r.series_kind !== 'event');
    check('rien hors des salons', !plain || plain.event_name === null);
    const { data: mine } = await web.rpc('account_collection_of', { p_user: ana.id });
    check(
      "la page d'un compte a son numéro",
      mine?.find((r) => r.vignette_id === v1)?.serial === 1,
      JSON.stringify(mine),
    );
  }
}

async function cleanup() {
  if (configBefore) await setConfig(configBefore).catch(() => {});
  for (const id of seriesIds) {
    const mine = `in (select v.id from public.vignettes v where v.series_id = '${id}')`;
    psql(
      `delete from public.vignette_code_claims k using public.vignette_codes c where k.code_id = c.id and c.vignette_id ${mine}`,
    );
    psql(`delete from public.vignette_codes where vignette_id ${mine}`);
    psql(`delete from public.vignette_card_lots where vignette_id ${mine}`);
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
