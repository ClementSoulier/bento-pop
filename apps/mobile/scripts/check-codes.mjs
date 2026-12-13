/**
 * Contrôles des codes, chantier 45, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes, gardés ou non :
 * ce qu'il garde vit dans les fonctions, les déclencheurs, les droits et les
 * règles de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-codes.mjs
 *
 * `DB_CONTAINER` est requis : les cartes, les garde-fous, les essais datés
 * et les droits passent par `psql`, les garde-fous dans des transactions
 * annulées.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec, et les interrupteurs remis comme il
 * les a trouvés.
 *
 * Ce que ces contrôles gardent, §6 et §14 de `docs/UX-45-CODES.md` :
 *
 *    1. personne ne lit ni n'écrit les tables, ni les gestes de l'équipe ;
 *    2. les droits des fonctions et leur `search_path` ;
 *    3. l'interrupteur, allumé par défaut, sous celui de la collection (D17) ;
 *    4. le code d'un épisode : sa fenêtre, sa provenance, sa fin par défaut
 *       (D21), et la case masquée aux visiteurs tant qu'aucun code ne s'est
 *       ouvert (D4, D16) ;
 *    5. l'usage : une fois par compte, un double si la vignette est déjà là
 *       (D23), O et 0, I, L et 1, capitales, espaces et tirets (D1) ; le mot
 *       ne sort jamais (D9) ;
 *    6. le code fini (D12) ;
 *    7. le code coupé : il ne marche plus, sauf à redire « déjà utilisé » à
 *       qui l'avait, ce qui est donné reste, la case reste visible, le mot
 *       ne revient pas (D8, D12, D16, D18) ;
 *    8. les garde-fous des codes, des séries et des usages (D7, D10) ;
 *    9. les cartes, à usage unique, mises de côté comprises (D2, D3) ;
 *   10. le plafond, partagé avec les codes d'invité, et l'heure de reprise
 *       (D11) ;
 *   11. les comptes pas encore gardés : la mise de côté, la remise même code
 *       fini, coupé ou éteint, une seule fois (D3, D14, D15) ;
 *   12. Collectionneur au passage ;
 *   13. le suivi de l'équipe ;
 *   14. le récap Discord (D19) ;
 *   15. la suppression d'un compte, et ce que lit la 2.0.0.
 */
import { execFileSync, spawn } from 'node:child_process';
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
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const at = (ms) => new Date(Date.now() + ms).toISOString();

const tag = Math.random().toString(36).slice(2, 8);
const TAG = tag.toUpperCase();
/** Un mot de 9 signes, propre au passage : trois lettres et l'étiquette. */
const word = (prefix) => `${prefix}${TAG}`;
/** Le même mot tapé autrement : minuscules, O en 0, I et L en 1, espacé, avec un tiret. */
const typedOtherwise = (w) =>
  w
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .toLowerCase()
    .replace(/^(.{3})/, '$1-')
    .split('')
    .join(' ');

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

/** Un script `psql` qui tourne à côté, pour tenir une transaction ouverte. */
function psqlAside(sql) {
  return new Promise((resolve) => {
    const child = spawn('docker', [...DOCKER_PSQL, '-qAt'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let errOut = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (errOut += d));
    child.on('close', (code) => resolve({ code, out: out.trim(), err: errOut.trim() }));
    child.stdin.end(sql);
  });
}

/** Les réglages d'une requête de l'app, au nom d'un compte. */
const asAccount = (account) =>
  `set local role authenticated;\nset local request.jwt.claims = '{"sub":"${account.id}","role":"authenticated"}';\n`;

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
  const pseudo = `c45${account.name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${account.name} : ${error.message}`);
  account.pseudo = pseudo;
  return account;
}

/** Garder son compte, comme au bout de `keep.tsx` (28) : l'adresse confirmée. */
async function keep(account) {
  const email = `c45-${account.name}-${tag}@recette.test`;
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

/** Le code d'un épisode, par le geste du back-office ; rend son identifiant. */
async function episodeCode(w, vignetteId, number, { opens = null, ends = null, season = 2 } = {}) {
  const r = await call(admin, 'admin_create_episode_code', {
    p_word: w,
    p_vignette: vignetteId,
    p_episode_id: crypto.randomUUID(),
    p_episode_number: number,
    p_episode_title: `Épisode ${number} ${tag}`,
    p_admin: 'check-codes',
    p_opens_at: opens,
    p_ends_at: ends,
    p_episode_season: season,
  });
  if (r.error) throw new Error(`code ${w} : ${r.error}`);
  return r.data;
}

/** Une carte, posée comme le fera le 46 : son empreinte seule. */
function card(code, vignetteId) {
  return psql(
    `insert into public.vignette_codes (kind, code_hash, vignette_id, created_by) values ('card', public.guest_code_hash('${code}'), '${vignetteId}', 'check-codes') returning id`,
  );
}

const use = async (account, code) =>
  (await call(account.client, 'use_vignette_code', { p_code: code })).data;
const preview = async (account, code) =>
  (await call(account.client, 'preview_vignette_code', { p_code: code })).data;
/** La remise ; une erreur est un échec, jamais un « rien remis ». */
const delivered = async (account) => {
  const r = await call(account.client, 'my_code_claims');
  if (r.error) check(`la remise de ${account.name} ne tombe pas en erreur`, false, r.error);
  return r.data ?? [];
};

const attemptsOf = (account) =>
  Number(psql(`select count(*) from public.guest_claim_attempts where user_id = '${account.id}'`));
const clearAttempts = (account) =>
  psql(`delete from public.guest_claim_attempts where user_id = '${account.id}'`);
const copiesOf = (account, vignetteId) =>
  Number(
    psql(
      `select count(*) from public.vignette_copies where user_id = '${account.id}' and vignette_id = '${vignetteId}' and revoked_at is null`,
    ),
  );

async function catalogueRow(client, vignetteId) {
  const { data, error } = await client.rpc('collection_catalogue');
  if (error) throw new Error(`catalogue : ${error.message}`);
  return { row: data.find((r) => r.vignette_id === vignetteId), all: data };
}

const err = (r) => r?.error ?? r?.result ?? 'rien';

async function run() {
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled, capsules_enabled, codes_enabled, achievements_enabled')
    .eq('id', 1)
    .single();
  configBefore = config;
  await setConfig({
    collection_enabled: true,
    capsules_enabled: true,
    codes_enabled: true,
    achievements_enabled: true,
  });

  // Une boîte de répliques (sept cases d'épisode), une boîte d'une case pour
  // Collectionneur, une boîte permanente pour les cartes, et ce que les
  // garde-fous refusent : une boîte d'épisode en brouillon, une boîte
  // d'édition, une légendaire.
  const sE = await series('Répliques', { kind: 'episode' });
  const e = [null];
  for (let n = 1; n <= 7; n += 1) e.push(await vignette(sE, n));
  const sSolo = await series('Solo', { kind: 'episode' });
  const solo = await vignette(sSolo, 1);
  const sCards = await series('Cartes');
  const p1 = await vignette(sCards, 1);
  await vignette(sCards, 2);
  const sDraft = await series('Brouillon', { kind: 'episode' });
  const d1 = await vignette(sDraft, 1);
  const sEdition = await series('Édition', { kind: 'edition' });
  const ed1 = await vignette(sEdition, 1);
  const sEvent = await series('Événement', { kind: 'event' });
  const leg = await vignette(sEvent, 1, { rarity: 'legendary' });
  for (const s of [sE, sSolo, sCards]) await publishSeries(s);

  const W1 = word('OIL');
  const W2 = word('EPB');
  const W4 = word('EPD');
  const W5 = word('EPE');
  const W6 = word('EPF');
  const W7 = word('EPG');
  const WS = word('SOL');
  const WD = word('BRO');

  const kept = await keptMember('garde');
  const second = await keptMember('second');
  const third = await keptMember('troisieme');
  const loose = await anonymousMember('anonyme');

  // ─── 1. Personne ne lit ni n'écrit les tables ───────────────────────────
  console.log("Les tables et les gestes de l'équipe, fermés aux clients");
  {
    for (const table of ['vignette_codes', 'vignette_code_claims']) {
      const read = await kept.client.from(table).select('id').limit(1);
      check(
        `${table} : lecture refusée à un compte`,
        read.error !== null,
        read.error?.code ?? 'lue',
      );
      const anonRead = await web.from(table).select('id').limit(1);
      check(
        `${table} : lecture refusée à la clé publique`,
        anonRead.error !== null,
        anonRead.error?.code ?? 'lue',
      );
    }
    const w = await kept.client
      .from('vignette_codes')
      .insert({ kind: 'card', code_hash: '\\x00', vignette_id: p1, created_by: 'moi' });
    check('un compte ne se crée pas de code', w.error !== null, w.error?.code ?? 'écrit');
    const gestures = {
      admin_create_episode_code: {
        p_word: 'MOIMEME',
        p_vignette: e[3],
        p_episode_id: crypto.randomUUID(),
        p_episode_number: 1,
        p_episode_title: 'Moi',
        p_admin: 'moi',
      },
      admin_update_episode_code: { p_code: crypto.randomUUID(), p_word: 'MOIMEME' },
      admin_cut_code: { p_code: crypto.randomUUID(), p_reason: 'Moi' },
      admin_code_stats: {},
      admin_code_attempts: {},
    };
    for (const [fn, args] of Object.entries(gestures)) {
      const r = await call(kept.client, fn, args);
      check(
        `un compte n'appelle pas ${fn}`,
        r.error !== null && /42501|PGRST202/.test(r.error),
        r.error ?? 'appelé',
      );
    }
    const inner = await call(kept.client, 'vignette_code_attempt', {
      p_uid: second.id,
      p_code: 'MOIMEME',
      p_use: true,
    });
    check(
      "ni le cœur de l'usage, au nom d'un autre",
      inner.error !== null,
      inner.error ?? 'appelé',
    );
    const retry = await call(kept.client, 'code_attempts_retry_at', { p_user: second.id });
    check("ni l'heure de reprise d'un autre", retry.error !== null, retry.error ?? 'lue');
    for (const fn of ['preview_vignette_code', 'use_vignette_code', 'my_code_claims']) {
      const args = fn === 'my_code_claims' ? {} : { p_code: 'MOIMEME' };
      const r = await call(web, fn, args);
      check(`${fn} demande un compte`, r.error !== null, r.error ?? 'appelée');
    }
  }

  // ─── 2. Les droits des fonctions ────────────────────────────────────────
  console.log('Les droits des fonctions');
  {
    const expected = {
      collection_catalogue: 'tt',
      preview_vignette_code: 'ft',
      use_vignette_code: 'ft',
      my_code_claims: 'ft',
    };
    const serviceOnly = [
      'admin_create_episode_code',
      'admin_update_episode_code',
      'admin_cut_code',
      'admin_code_stats',
      'admin_code_attempts',
      'episode_code_default_end',
      'episode_code_word',
      'episode_code_provenance',
    ];
    const internal = [
      'codes_open',
      'vignette_codes_guard',
      'vignette_series_codes_guard',
      'vignette_code_claims_guard',
      'code_attempts_retry_at',
      'vignette_copy_standing',
      'vignette_code_attempt',
      'daily_recap_code_counts',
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
    for (const table of ['vignette_codes', 'vignette_code_claims']) {
      const t = psql(
        `select c.relrowsecurity::text || has_table_privilege('anon', c.oid, 'select,insert,update,delete')::text || has_table_privilege('authenticated', c.oid, 'select,insert,update,delete')::text from pg_class c where c.oid = 'public.${table}'::regclass`,
      );
      check(`${table} : RLS active, aucun droit client`, t === 'truefalsefalse', t);
    }
  }

  // ─── 3. L'interrupteur (§6.6, D17) ──────────────────────────────────────
  console.log("L'interrupteur");
  {
    const def = psql(
      "select column_default from information_schema.columns where table_schema = 'public' and table_name = 'app_config' and column_name = 'codes_enabled'",
    );
    check('allumé par défaut', def === 'true', def);
    await episodeCode(W7, e[7], 147, { opens: at(-HOUR) });
    const before = attemptsOf(kept);
    await setConfig({ collection_enabled: false });
    check('collection éteinte : codes fermés', psql('select public.codes_open()') === 'f');
    check('collection éteinte : refusé, « disabled »', err(await use(kept, W7)) === 'disabled');
    await setConfig({ collection_enabled: true, codes_enabled: false });
    check('interrupteur éteint : codes fermés', psql('select public.codes_open()') === 'f');
    check('interrupteur éteint : refusé, « disabled »', err(await use(kept, W7)) === 'disabled');
    check(
      "ni l'aperçu",
      err(await preview(kept, 'NIMPORTEQUOI')) === 'disabled',
      err(await preview(kept, 'NIMPORTEQUOI')),
    );
    check('fermés, aucun essai ne compte', attemptsOf(kept) === before, `${attemptsOf(kept)}`);
    check('fermés, rien ne se donne', copiesOf(kept, e[7]) === 0);
    await setConfig({ codes_enabled: true });
    check('les deux allumés : ouverts', psql('select public.codes_open()') === 't');
  }

  // ─── 4. Le code d'un épisode et sa case (§6.1, §6.5) ────────────────────
  console.log("Le code d'un épisode, et sa case");
  {
    const c1 = await episodeCode(W1, e[1], 142, { opens: at(-HOUR) });
    const c2 = await episodeCode(W2, e[2], 143, { opens: at(2 * DAY) });
    await episodeCode(W4, e[4], 140, { opens: at(-8 * DAY), ends: at(-DAY) });
    const prov = psql(`select provenance from public.vignettes where id = '${e[1]}'`);
    check('la provenance vide se remplit', prov === "Code de l'épisode 142, saison 2", prov);
    const twins = psql(
      "select public.episode_code_provenance(1, 11) || '|' || public.episode_code_provenance(2, 11) || '|' || public.episode_code_provenance(null, 11) || '|' || public.episode_code_provenance(2, null)",
    );
    check(
      'deux épisodes 11, un par saison, deux provenances (D25)',
      twins ===
        "Code de l'épisode 11, saison 1|Code de l'épisode 11, saison 2|Code de l'épisode 11|Code d'un épisode",
      twins,
    );
    const end = psql(
      `select (k.ends_at = public.episode_code_default_end(k.opens_at))::text || ':' || to_char(k.ends_at at time zone 'Europe/Paris', 'HH24:MI:SS') || ':' || ((k.ends_at at time zone 'Europe/Paris')::date - (k.opens_at at time zone 'Europe/Paris')::date) from public.vignette_codes k where k.id = '${c2}'`,
    );
    check(
      'la fin par défaut : 23 h 59, heure de Paris, le septième jour (D21)',
      end === 'true:23:59:59:6',
      end,
    );
    const jan = psql(
      "select to_char(public.episode_code_default_end('2027-01-14 18:00+01') at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI')",
    );
    check('dit le 14 janvier, jusqu’au mercredi 20 (v07)', jan === '2027-01-20 23:59', jan);
    const dst = psql(
      "select to_char(public.episode_code_default_end('2026-03-26 10:00+01') at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI')",
    );
    check("à cheval sur l'heure d'été", dst === '2026-04-01 23:59', dst);
    const stored = psql(`select word from public.vignette_codes where id = '${c1}'`);
    check('le mot gardé en clair, en capitales', stored === W1, stored);

    const { row: r1, all } = await catalogueRow(web, e[1]);
    check(
      'code ouvert : la case se montre aux visiteurs',
      r1 && r1.vignette_hidden === false && r1.name === 'Case 1',
      JSON.stringify(r1),
    );
    check(
      'avec la saison, le numéro et la fenêtre de son code',
      r1?.code_episode_season === 2 &&
        r1?.code_episode_number === 142 &&
        r1?.code_opens_at !== null &&
        r1?.code_ends_at !== null,
    );
    const r2 = all.find((r) => r.vignette_id === e[2]);
    check(
      'code à venir : la case masquée aux visiteurs (D16)',
      r2 &&
        r2.vignette_hidden === true &&
        r2.name === null &&
        r2.content === null &&
        r2.popy === null &&
        r2.provenance === null &&
        r2.back_text === null,
      JSON.stringify(r2),
    );
    check(
      'avec sa rareté, la saison et le numéro de l’épisode, et la date du code',
      r2?.rarity === 'common' &&
        r2?.code_episode_season === 2 &&
        r2?.code_episode_number === 143 &&
        Math.abs(new Date(r2.code_opens_at).getTime() - Date.now() - 2 * DAY) < 60_000,
      JSON.stringify(r2),
    );
    const r3 = all.find((r) => r.vignette_id === e[3]);
    check(
      'sans code : masquée, sans date',
      r3?.vignette_hidden === true &&
        r3?.code_episode_number === null &&
        r3?.code_opens_at === null,
      JSON.stringify(r3),
    );
    const r4 = all.find((r) => r.vignette_id === e[4]);
    check('code fini : la case reste visible', r4?.vignette_hidden === false, JSON.stringify(r4));
    const leak = [W1, W2, W4, W7].filter((w) => JSON.stringify(all).includes(w));
    check('aucun mot dans le catalogue (D9)', leak.length === 0, leak.join(','));
    const { row: rk } = await catalogueRow(kept.client, e[2]);
    check('masquée aussi au compte connecté', rk?.vignette_hidden === true && rk?.name === null);

    const before = attemptsOf(loose);
    check(
      'un mot pas encore ouvert répond comme inconnu (D12)',
      err(await use(loose, W2)) === 'unknown',
    );
    check('et compte comme un raté', attemptsOf(loose) === before + 1, `${attemptsOf(loose)}`);
    check(
      "l'aperçu d'un mot pas ouvert aussi",
      err(await preview(loose, W2)) === 'unknown' && attemptsOf(loose) === before + 2,
    );
    clearAttempts(loose);

    // L'ouverture avancée à maintenant : la case se montre.
    const opened = await call(admin, 'admin_update_episode_code', {
      p_code: c2,
      p_opens_at: at(-60_000),
    });
    check("avant l'ouverture, la fenêtre se change", opened.error === null, opened.error ?? '');
    const { row: r2b } = await catalogueRow(web, e[2]);
    check('ouvert, la case se montre', r2b?.vignette_hidden === false && r2b?.name === 'Case 2');
  }

  // ─── 5. L'usage (§6.2) ──────────────────────────────────────────────────
  console.log("L'usage, une fois par compte");
  {
    const a = await use(kept, W1);
    check(
      'un compte gardé reçoit la vignette tout de suite',
      a?.result === 'added' && a?.vignette?.vignette_id === e[1],
      JSON.stringify(a),
    );
    check('« Nouvelle », un exemplaire', a?.is_new === true && a?.copies === 1);
    check(
      "la réponse dit l'épisode et la série",
      a?.code?.kind === 'episode' &&
        a?.code?.episode_season === 2 &&
        a?.code?.episode_number === 142 &&
        a?.vignette?.series_kind === 'episode' &&
        a?.vignette?.series_size === 7 &&
        a?.vignette?.number === 1,
      JSON.stringify(a?.code),
    );
    check('le mot ne sort pas de la réponse (D9)', !JSON.stringify(a).includes(W1));
    const src = psql(
      `select c.source || ':' || (k.delivered_at is not null)::text || ':' || (k.copy_id = c.id)::text from public.vignette_copies c join public.vignette_code_claims k on k.copy_id = c.id where c.user_id = '${kept.id}' and c.vignette_id = '${e[1]}'`,
    );
    check("l'exemplaire vient d'un code, l'usage est remis", src === 'code:true:true', src);

    const before = attemptsOf(kept);
    const again = await use(kept, W1);
    check(
      'une seconde fois : « déjà utilisé »',
      again?.error === 'already_yours' &&
        again?.waiting === false &&
        again?.vignette?.vignette_id === e[1],
      JSON.stringify(again),
    );
    check("l'aperçu aussi", err(await preview(kept, W1)) === 'already_yours');
    check('ni exemplaire de plus', copiesOf(kept, e[1]) === 1);
    check("et l'essai ne compte pas", attemptsOf(kept) === before);

    const typed = typedOtherwise(W1);
    const b = await use(second, typed);
    check(
      `O et 0, I, L et 1, minuscules, espaces et tiret se valent (« ${typed} »)`,
      b?.result === 'added',
      JSON.stringify(b),
    );
    const accented = await use(third, W1.replace('O', 'Ô'));
    check(
      "un accent n'est pas lu comme sa lettre : l'app les retire (D10)",
      err(accented) === 'unknown',
      err(accented),
    );
    clearAttempts(third);

    const g = await call(admin, 'admin_give_vignette', { p_user: third.id, p_vignette: e[1] });
    check('(un compte qui a déjà la vignette)', g.error === null, g.error ?? '');
    const c = await use(third, W1.toLowerCase());
    check(
      'une vignette déjà dans l’album donne un double (D23)',
      c?.result === 'added' && c?.is_new === false && c?.copies === 2,
      JSON.stringify(c),
    );

    const pv = await preview(second, W7);
    check(
      "l'aperçu dit la vignette, le compte gardé et son profil",
      pv?.error === undefined &&
        pv?.vignette?.vignette_id === e[7] &&
        pv?.kept === true &&
        pv?.has_profile === true &&
        pv?.code?.episode_season === 2 &&
        pv?.code?.episode_number === 147,
      JSON.stringify(pv),
    );
    check("l'aperçu ne consomme rien", copiesOf(second, e[7]) === 0);
    check(
      'ni ne crée d’usage',
      psql(
        `select count(*) from public.vignette_code_claims k join public.vignette_codes c on c.id = k.code_id where c.vignette_id = '${e[7]}'`,
      ) === '0',
    );

    // Un code ouvert dont la série n'est pas sortie : rien, sans raté.
    await episodeCode(WD, d1, 199, { opens: at(-HOUR) });
    const bd = attemptsOf(kept);
    check('série pas sortie : répond comme inconnu', err(await use(kept, WD)) === 'unknown');
    check("sans compter de raté : c'est un oubli de l'équipe", attemptsOf(kept) === bd);
    check(
      'ni ne met de côté',
      psql(`select count(*) from public.vignette_code_claims where user_id = '${kept.id}'`) === '1',
    );
  }

  // ─── 6. Le code fini (D12) ──────────────────────────────────────────────
  console.log('Le code fini');
  {
    const before = attemptsOf(kept);
    const x = await use(kept, W4);
    check(
      'fini : « expiré », avec sa fin et la vignette',
      x?.error === 'expired' &&
        x?.vignette?.vignette_id === e[4] &&
        new Date(x?.code?.ends_at).getTime() < Date.now(),
      JSON.stringify(x),
    );
    check("l'aperçu aussi", err(await preview(kept, W4)) === 'expired');
    check("l'essai ne compte pas", attemptsOf(kept) === before);
    check('rien ne se donne', copiesOf(kept, e[4]) === 0);
  }

  // ─── 7. Le code coupé (D8, D12, D16, D18) ───────────────────────────────
  console.log('Le code coupé');
  {
    const c1 = psql(`select id from public.vignette_codes where word = '${W1}'`);
    const cut = await call(admin, 'admin_cut_code', {
      p_code: c1,
      p_reason: 'Il a fui sur un forum',
    });
    check("l'équipe coupe un code", cut.error === null, cut.error ?? '');
    const before = attemptsOf(loose);
    check('coupé : répond comme inconnu', err(await use(loose, W1)) === 'unknown');
    check('et compte comme un raté', attemptsOf(loose) === before + 1);
    clearAttempts(loose);
    const keptBefore = attemptsOf(kept);
    const mine = await use(kept, W1);
    check(
      "coupé : qui l'avait déjà lit « déjà utilisé », sans raté",
      mine?.error === 'already_yours' &&
        mine?.waiting === false &&
        mine?.vignette?.vignette_id === e[1] &&
        attemptsOf(kept) === keptBefore,
      JSON.stringify(mine),
    );
    check("l'aperçu aussi", err(await preview(kept, W1)) === 'already_yours');
    check('ce qui est donné reste', copiesOf(kept, e[1]) === 1 && copiesOf(second, e[1]) === 1);
    const { row } = await catalogueRow(web, e[1]);
    check(
      'la case reste visible, et son code finit à sa coupure',
      row?.vignette_hidden === false &&
        Math.abs(new Date(row?.code_ends_at).getTime() - Date.now()) < 60_000,
      JSON.stringify(row),
    );
    const twice = await call(admin, 'admin_cut_code', { p_code: c1, p_reason: 'Encore' });
    check('un code se coupe une fois', twice.error !== null, twice.error ?? 'recoupé');
    const uncut = refused(
      `update public.vignette_codes set cut_at = null, cut_reason = null where id = '${c1}'`,
    );
    check('un code coupé le reste', /coupé le reste/.test(uncut ?? ''), uncut ?? 'découpé');
    const reuse = await call(admin, 'admin_create_episode_code', {
      p_word: typedOtherwise(W1),
      p_vignette: e[3],
      p_episode_id: crypto.randomUUID(),
      p_episode_number: 150,
      p_episode_title: 'Encore',
      p_admin: 'check-codes',
    });
    check(
      'un mot servi ne revient jamais, même coupé (D8)',
      /déjà servi/.test(reuse.error ?? ''),
      reuse.error ?? 'repris',
    );
    const fresh = await call(admin, 'admin_create_episode_code', {
      p_word: word('NEW'),
      p_vignette: e[1],
      p_episode_id: crypto.randomUUID(),
      p_episode_number: 151,
      p_episode_title: 'Nouveau',
      p_admin: 'check-codes',
      p_opens_at: at(3 * DAY),
    });
    check(
      'coupé, il laisse la place à un autre code (D7)',
      fresh.error === null,
      fresh.error ?? '',
    );
    const { row: again } = await catalogueRow(web, e[1]);
    check(
      'la case ouverte une fois reste visible, le nouveau code en tête (D16)',
      again?.vignette_hidden === false && again?.code_episode_number === 151,
      JSON.stringify(again),
    );
    check(
      'créé sans saison, comme le back-office d’avant : le numéro seul',
      again?.code_episode_season === null,
      JSON.stringify(again),
    );
  }

  // ─── 8. Les garde-fous (D7, D10) ────────────────────────────────────────
  console.log('Les garde-fous');
  {
    const make = (w, v, extra = {}) =>
      call(admin, 'admin_create_episode_code', {
        p_word: w,
        p_vignette: v,
        p_episode_id: crypto.randomUUID(),
        p_episode_number: 160,
        p_episode_title: 'Garde-fou',
        p_admin: 'check-codes',
        ...extra,
      });
    const perm = await make(word('PRM'), p1);
    check(
      "un code d'épisode donne une vignette d'une série d'épisode",
      /série d''?épisode/.test(perm.error ?? ''),
      perm.error ?? 'accepté',
    );
    const twice = await make(word('DBL'), e[2]);
    check(
      'une vignette, un code vivant (D7)',
      /déjà son code/.test(twice.error ?? ''),
      twice.error ?? 'accepté',
    );
    const ep = psql(`select episode_id from public.vignette_codes where word = '${W2}'`);
    const sameEp = await make(word('SEP'), e[3], { p_episode_id: ep });
    check(
      'un épisode, un code vivant (D7)',
      /déjà son code/.test(sameEp.error ?? ''),
      sameEp.error ?? 'accepté',
    );
    for (const [w, label] of [
      ['ABC', 'trois signes'],
      ['ABCDEFGHIJKLM', 'treize signes'],
      ['CRÊPE', 'un accent (D10)'],
      ['RA_MEN', 'un autre signe'],
    ]) {
      const r = await make(w, e[3]);
      check(`un mot refusé : ${label}`, /4 à 12/.test(r.error ?? ''), r.error ?? 'accepté');
    }
    const spaced = await make(
      ` ${word('spc')
        .toLowerCase()
        .replace(/^(.{3})/, '$1-')} `,
      e[3],
      {
        p_opens_at: at(5 * DAY),
      },
    );
    const sp = psql(`select word from public.vignette_codes where id = '${spaced.data}'`);
    check(
      'espaces et tirets retirés, en capitales',
      sp === word('SPC'),
      `${sp} ${spaced.error ?? ''}`,
    );

    // Avant l'ouverture : le mot et la vignette se changent.
    const renamed = await call(admin, 'admin_update_episode_code', {
      p_code: spaced.data,
      p_word: word('RNM'),
    });
    check("avant l'ouverture, le mot se change", renamed.error === null, renamed.error ?? '');
    const freed = await make(word('SPC'), e[5], { p_opens_at: at(5 * DAY) });
    check('le mot jamais ouvert redevient libre', freed.error === null, freed.error ?? '');
    if (freed.data) psql(`delete from public.vignette_codes where id = '${freed.data}'`);
    const toPerm = await call(admin, 'admin_update_episode_code', {
      p_code: spaced.data,
      p_vignette: p1,
    });
    check(
      'ni vers une vignette hors série d’épisode',
      /série d''?épisode/.test(toPerm.error ?? ''),
      toPerm.error ?? 'changée',
    );
    psql(`delete from public.vignette_codes where id = '${spaced.data}'`);

    // Ouvert : le mot, la vignette, l'épisode et l'ouverture sont figés.
    const c2 = psql(`select id from public.vignette_codes where word = '${W2}'`);
    for (const [args, label] of [
      [{ p_word: word('LAT') }, 'le mot'],
      [{ p_vignette: e[3] }, 'la vignette'],
      [{ p_opens_at: at(DAY) }, "l'ouverture"],
    ]) {
      const r = await call(admin, 'admin_update_episode_code', { p_code: c2, ...args });
      check(
        `ouvert, ${label} ne change plus`,
        /code ouvert garde/.test(r.error ?? ''),
        r.error ?? 'changé',
      );
    }
    const title = refused(
      `update public.vignette_codes set episode_title = 'Autre' where id = '${c2}'`,
    );
    check("ouvert, ni l'épisode", /code ouvert garde/.test(title ?? ''), title ?? 'changé');
    const season = refused(
      `update public.vignette_codes set episode_season = 1 where id = '${c2}'`,
    );
    check('ouvert, ni sa saison', /code ouvert garde/.test(season ?? ''), season ?? 'changée');
    const zero = await make(word('ZER'), e[3], { p_episode_season: 0 });
    check('une saison commence à 1', zero.error !== null, zero.error ?? 'acceptée');
    const cardSeason = refused(
      `insert into public.vignette_codes (kind, code_hash, vignette_id, episode_season, created_by) values ('card', public.guest_code_hash('SAI${TAG}'), '${p1}', 2, 'check-codes')`,
    );
    check('une carte n’a pas de saison', cardSeason !== null, cardSeason ?? 'acceptée');
    const longer = await call(admin, 'admin_update_episode_code', {
      p_code: c2,
      p_ends_at: at(9 * DAY),
    });
    check('ouvert, la fin se change encore', longer.error === null, longer.error ?? '');
    const c4 = psql(`select id from public.vignette_codes where word = '${W4}'`);
    const late = await call(admin, 'admin_update_episode_code', { p_code: c4, p_ends_at: at(DAY) });
    check(
      'fini, la fenêtre ne change plus',
      /fini ne change plus/.test(late.error ?? ''),
      late.error ?? 'rouvert',
    );
    const author = refused(
      `update public.vignette_codes set created_by = 'autre' where id = '${c2}'`,
    );
    check(
      "l'auteur d'un code ne change pas",
      /ne changent pas/.test(author ?? ''),
      author ?? 'changé',
    );
    const notYet = psql(`select id from public.vignette_codes where word = '${word('NEW')}'`);
    const bad = refused(
      `update public.vignette_codes set word = 'AUTREMOT' where id = '${notYet}'`,
    );
    check('le mot et son empreinte vont ensemble', bad !== null, bad ?? 'accepté');

    const toEdition = refused(
      `update public.vignette_series set kind = 'permanent' where id = '${sE}'`,
    );
    check(
      "une série qui porte des codes d'épisode le reste",
      /reste une série d''?épisode/.test(toEdition ?? ''),
      toEdition ?? 'changée',
    );
    const cEd = refused(
      `insert into public.vignette_codes (kind, code_hash, vignette_id, created_by) values ('card', public.guest_code_hash('EDI${TAG}'), '${ed1}', 'check-codes')`,
    );
    check(
      "une carte ne donne pas la vignette d'une édition",
      /édition/.test(cEd ?? ''),
      cEd ?? 'acceptée',
    );
    const cLeg = refused(
      `insert into public.vignette_codes (kind, code_hash, vignette_id, created_by) values ('card', public.guest_code_hash('LEG${TAG}'), '${leg}', 'check-codes')`,
    );
    check('ni une légendaire, avant le 46', /légendaire/.test(cLeg ?? ''), cLeg ?? 'acceptée');
    const cWord = refused(
      `insert into public.vignette_codes (kind, code_hash, word, vignette_id, created_by) values ('card', public.guest_code_hash('WRD${TAG}'), 'WRD${TAG}', '${p1}', 'check-codes')`,
    );
    check("une carte n'a pas de mot (D9)", cWord !== null, cWord ?? 'acceptée');

    const claim = psql(
      `select k.id from public.vignette_code_claims k where k.user_id = '${kept.id}' and k.delivered_at is not null limit 1`,
    );
    const undo = refused(
      `update public.vignette_code_claims set delivered_at = null, copy_id = null where id = '${claim}'`,
    );
    check("une remise ne s'annule pas", /ne s''?annule pas/.test(undo ?? ''), undo ?? 'annulée');
    const move = refused(
      `update public.vignette_code_claims set user_id = '${second.id}' where id = '${claim}'`,
    );
    check(
      'un usage ne change pas de compte',
      /ne change ni de code/.test(move ?? ''),
      move ?? 'déplacé',
    );
    const kind = psql(
      `select string_agg(distinct code_kind, ',') from public.vignette_code_claims where user_id = '${kept.id}'`,
    );
    check("la sorte du code se recopie dans l'usage", kind === 'episode', kind);
  }

  // ─── 9. Les cartes (D2, D3) ─────────────────────────────────────────────
  console.log('Les cartes, à usage unique');
  {
    const K1 = `K${TAG}Q`;
    const K2 = `M${TAG}Q`;
    const K3 = `N${TAG}Q`;
    card(K1, p1);
    card(K2, p1);
    card(K3, p1);
    const dashed = `${K1.slice(0, 4)}-${K1.slice(4)}`.toLowerCase();
    const a = await use(kept, dashed);
    check(
      `une carte donne sa vignette (« ${dashed} »)`,
      a?.result === 'added' && a?.code?.kind === 'card' && a?.vignette?.vignette_id === p1,
      JSON.stringify(a),
    );
    check(
      'sans épisode, ni saison, ni fin',
      a?.code?.episode_season === null &&
        a?.code?.episode_number === null &&
        a?.code?.ends_at === null,
    );
    const before = attemptsOf(second);
    check('servie, elle ne marche plus pour un autre', err(await use(second, K1)) === 'card_used');
    check('ni en aperçu', err(await preview(second, K1)) === 'card_used');
    check("et l'essai ne compte pas", attemptsOf(second) === before);
    check('pour son compte : « déjà utilisé »', err(await use(kept, K1)) === 'already_yours');

    const aside = await use(loose, K2);
    check(
      'mise de côté par un compte pas gardé',
      aside?.result === 'set_aside',
      JSON.stringify(aside),
    );
    check('elle ne sert plus à personne d’autre (D3)', err(await use(third, K2)) === 'card_used');

    const [r1, r2] = await Promise.all([use(kept, K3), use(second, K3)]);
    const outcomes = [err(r1), err(r2)].sort().join(',');
    check(
      'deux usages partis ensemble : un seul la reçoit',
      outcomes === 'added,card_used',
      outcomes,
    );
    const rows = psql(
      `select count(*) from public.vignette_code_claims k join public.vignette_codes c on c.id = k.code_id where c.code_hash = public.guest_code_hash('${K3}')`,
    );
    check('une seule ligne par carte', rows === '1', rows);
  }

  // ─── 10. Le plafond (§6.3, D11) ─────────────────────────────────────────
  console.log("Le plafond, partagé avec les codes d'invité");
  {
    const limited = await keptMember('plafond');
    for (let i = 0; i < 9; i += 1) {
      const r = await use(limited, `NOP${i}${TAG}`);
      if (err(r) !== 'unknown') check(`le raté ${i + 1} est inconnu`, false, err(r));
    }
    check('neuf ratés comptés', attemptsOf(limited) === 9, `${attemptsOf(limited)}`);
    check(
      'pas encore bloqué : pas d’heure de reprise',
      psql(`select coalesce(public.code_attempts_retry_at('${limited.id}')::text, 'null')`) ===
        'null',
    );
    const guest = await call(limited.client, 'preview_guest_claim', { p_code: `ZZ${TAG}` });
    check(
      "le dixième, sur un code d'invité",
      guest.data?.error === 'guest_code_invalid',
      JSON.stringify(guest.data ?? guest.error),
    );
    const blocked = await use(limited, W7);
    check(
      'dix ratés en une heure : même un bon code est refusé',
      blocked?.error === 'rate_limited',
      JSON.stringify(blocked),
    );
    const sameHour = blocked?.retry_at
      ? psql(
          `select ('${blocked.retry_at}'::timestamptz = min(at) + interval '1 hour')::text from public.guest_claim_attempts where user_id = '${limited.id}'`,
        )
      : 'absente';
    check(
      "avec l'heure de reprise : le premier raté, plus une heure",
      sameHour === 'true',
      `${blocked?.retry_at} ${sameHour}`,
    );
    check("l'aperçu aussi", err(await preview(limited, W7)) === 'rate_limited');
    const g2 = await call(limited.client, 'preview_guest_claim', { p_code: `ZZ${TAG}` });
    check(
      "le code d'invité aussi est bloqué : le plafond est le même",
      g2.data?.error === 'guest_claim_rate_limited',
      JSON.stringify(g2.data),
    );
    check(
      'un refus pour le plafond ne compte pas',
      attemptsOf(limited) === 10,
      `${attemptsOf(limited)}`,
    );
    check('rien ne se donne', copiesOf(limited, e[7]) === 0);

    const stats = await call(admin, 'admin_code_attempts');
    const s = stats.data?.[0];
    check(
      "l'équipe voit les ratés de la journée et les comptes bloqués",
      s && s.failed_last_day >= 10 && s.blocked_now >= 1,
      JSON.stringify(stats.data ?? stats.error),
    );

    clearAttempts(limited);
    // Une seule transaction : `now()` y est le même pour l'écriture et la lecture.
    const third12 = psql(
      `insert into public.guest_claim_attempts (user_id, at) select '${limited.id}', now() - make_interval(mins => 60 - g) from generate_series(1, 12) g; select (now() - make_interval(mins => 57) + interval '1 hour' - public.code_attempts_retry_at('${limited.id}'))::text`,
    )
      .split('\n')
      .pop();
    check(
      'douze ratés : la reprise quand il n’en reste que neuf dans l’heure',
      third12 === '00:00:00',
      third12,
    );
    clearAttempts(limited);
    psql(
      `insert into public.guest_claim_attempts (user_id, at) select '${limited.id}', now() - make_interval(mins => 61 + g) from generate_series(1, 10) g`,
    );
    const later = await use(limited, W7);
    check(
      "les ratés de plus d'une heure ne comptent plus",
      later?.result === 'added',
      JSON.stringify(later),
    );
    clearAttempts(limited);
  }

  // ─── 11. Les comptes pas encore gardés (§6.4, D3, D14, D15) ─────────────
  console.log('Les comptes pas encore gardés');
  {
    const c5 = await episodeCode(W5, e[5], 145, { opens: at(-HOUR) });
    const p = await preview(loose, W5);
    check(
      "l'aperçu dit le compte pas gardé, avec son profil",
      p?.kept === false && p?.has_profile === true,
      JSON.stringify(p),
    );
    const a = await use(loose, W5);
    check(
      'un compte pas gardé : le code est mis de côté',
      a?.result === 'set_aside' && a?.has_profile === true && a?.vignette?.vignette_id === e[5],
      JSON.stringify(a),
    );
    check('sans exemplaire', copiesOf(loose, e[5]) === 0);
    const again = await use(loose, W5);
    check(
      'une seconde fois : « déjà utilisé », en attente',
      again?.error === 'already_yours' && again?.waiting === true,
      JSON.stringify(again),
    );
    check("l'aperçu aussi", (await preview(loose, W5))?.waiting === true);
    check('pas gardé, rien ne se remet', (await delivered(loose)).length === 0);

    const bare = await anonymous('nu');
    const pb = await preview(bare, W5);
    check(
      'un compte sans profil : ni gardé, ni profil',
      pb?.kept === false && pb?.has_profile === false,
      JSON.stringify(pb),
    );
    const ab = await use(bare, W5);
    check(
      'il peut aussi mettre un code de côté',
      ab?.result === 'set_aside' && ab?.has_profile === false,
      JSON.stringify(ab),
    );

    // Le code finit, puis est coupé, et les codes s'éteignent : ce qui est
    // mis de côté arrive quand même (D15).
    const ended = await call(admin, 'admin_update_episode_code', {
      p_code: c5,
      p_ends_at: at(-1000),
    });
    check('(le code finit)', ended.error === null, ended.error ?? '');
    check(
      'fini, il ne se met plus de côté',
      err(await use(await anonymousMember('tard'), W5)) === 'expired',
    );
    const cut = await call(admin, 'admin_cut_code', { p_code: c5, p_reason: 'Fin de la recette' });
    check('(puis il est coupé)', cut.error === null, cut.error ?? '');
    const waiting = await use(bare, W5);
    check(
      "coupé : qui l'a mis de côté lit encore « t'attend »",
      waiting?.error === 'already_yours' && waiting?.waiting === true,
      JSON.stringify(waiting),
    );
    check(
      'coupé : un autre lit « ne correspond à rien »',
      err(await use(await anonymousMember('apres'), W5)) === 'unknown',
    );
    await setConfig({ codes_enabled: false });

    await keep(loose);
    const got = await delivered(loose);
    check(
      'gardé : la vignette arrive, code fini, coupé, codes éteints',
      got.length === 2 &&
        got.some(
          (r) =>
            r.vignette_id === e[5] &&
            r.code_kind === 'episode' &&
            r.episode_season === 2 &&
            r.episode_number === 145,
        ) &&
        got.some((r) => r.vignette_id === p1 && r.code_kind === 'card'),
      JSON.stringify(got),
    );
    check(
      'chacune « Nouvelle », un exemplaire',
      got.every((r) => r.is_new === true && r.copies === 1 && r.copy_id && r.delivered_at),
    );
    const src = psql(
      `select string_agg(source, ',') from public.vignette_copies where user_id = '${loose.id}'`,
    );
    check("les exemplaires viennent d'un code", src === 'code,code', src);
    check(
      'rappelée, rien de plus',
      (await delivered(loose)).length === 0 && copiesOf(loose, e[5]) === 1,
    );

    await setConfig({ collection_enabled: false, codes_enabled: true });
    await keep(bare);
    check('gardé sans profil : rien encore', (await delivered(bare)).length === 0);
    await profile(bare);
    check('collection éteinte : rien encore', (await delivered(bare)).length === 0);
    await setConfig({ collection_enabled: true });
    const late = await delivered(bare);
    check(
      'profil composé, collection allumée : elle arrive',
      late.length === 1 && late[0].vignette_id === e[5],
      JSON.stringify(late),
    );

    // Deux lectures parties ensemble ne remettent qu'une fois.
    await episodeCode(W6, e[6], 146, { opens: at(-HOUR) });
    const twin = await anonymousMember('jumeau');
    check('(mis de côté)', (await use(twin, W6))?.result === 'set_aside');
    await keep(twin);
    const [x, y] = await Promise.all([delivered(twin), delivered(twin)]);
    check(
      'deux lectures ensemble : une seule remise',
      x.length + y.length === 1 && copiesOf(twin, e[6]) === 1,
      `${x.length} + ${y.length}, ${copiesOf(twin, e[6])} exemplaire(s)`,
    );

    // Une remise tenue ouverte deux secondes : la seconde lecture attend
    // qu'elle finisse, puis ne trouve plus rien à remettre.
    const slow = await anonymousMember('lent');
    check('(mis de côté)', (await use(slow, W6))?.result === 'set_aside');
    await keep(slow);
    const holder = psqlAside(
      `begin;\n${asAccount(slow)}select count(*) from public.my_code_claims();\nselect pg_sleep(2);\ncommit;\n`,
    );
    await new Promise((resolve) => setTimeout(resolve, 700));
    const second = await psqlAside(
      `begin;\n${asAccount(slow)}select count(*) from public.my_code_claims();\ncommit;\n`,
    );
    const held = await holder;
    check(
      'une remise en cours fait attendre la seconde, qui ne remet rien',
      held.out === '1' && second.code === 0 && second.out === '0' && copiesOf(slow, e[6]) === 1,
      `${held.out} / ${second.code} ${second.out} ${second.err.slice(0, 120)}`,
    );
  }

  // ─── 12. Collectionneur au passage ──────────────────────────────────────
  console.log('Collectionneur au passage');
  {
    const collector = await keptMember('collection');
    await episodeCode(WS, solo, 200, { opens: at(-HOUR) });
    const has = () =>
      psql(
        `select count(*) from public.account_achievements where user_id = '${collector.id}' and key = 'first_complete_box'`,
      );
    check('(pas encore de boîte complète)', has() === '0');
    const r = await use(collector, WS);
    check('(le code de la boîte d’une case)', r?.result === 'added', JSON.stringify(r));
    check('la boîte complète donne Collectionneur', has() === '1');
    const capsule = psql(
      `select count(*) from public.capsules where user_id = '${collector.id}' and origin = 'achievement' and achievement_key = 'first_complete_box'`,
    );
    check('et sa capsule', capsule === '1', capsule);
  }

  // ─── 13. Le suivi de l'équipe (§6.7) ────────────────────────────────────
  console.log("Le suivi de l'équipe");
  {
    const { data, error } = await admin.rpc('admin_code_stats');
    const row = (w) => (data ?? []).find((r) => r.word === w);
    const r1 = row(W1);
    check(
      'par code : le mot, les comptes qui l’ont utilisé, la coupure',
      !error &&
        r1 &&
        r1.episode_season === 2 &&
        r1.used === 3 &&
        r1.waiting === 0 &&
        r1.cut_at &&
        r1.cut_reason,
      JSON.stringify(r1 ?? error),
    );
    const r5 = row(W5);
    check(
      'les mises de côté remises comptent comme usages',
      r5?.used === 2 && r5?.waiting === 0 && r5?.first_used_at && r5?.last_used_at,
      JSON.stringify(r5),
    );
    const r2 = row(W2);
    check('un code pas utilisé', r2?.used === 0 && r2?.first_used_at === null, JSON.stringify(r2));
    check(
      'seulement les codes d’épisode, le plus récent d’abord',
      (data ?? []).every((r) => r.word !== null) &&
        (data ?? []).every((r, i, list) => i === 0 || list[i - 1].created_at >= r.created_at),
    );
  }

  // ─── 14. Le récap Discord (§6.8, D19) ───────────────────────────────────
  console.log('Le récap Discord');
  {
    const given = Number(
      psql(
        "select count(*) from public.vignette_code_claims where delivered_at > now() - interval '24 hours'",
      ),
    );
    const figures = JSON.parse(psql('select public.daily_recap_figures(now())::text'));
    check(
      'collection allumée : les vignettes par code, et celles en attente',
      figures.codes_given === given &&
        figures.codes_set_aside > 0 &&
        Array.isArray(figures.codes_by_episode),
      JSON.stringify({ given, codes: figures.codes_given, aside: figures.codes_set_aside }),
    );
    const text = psql('select public.daily_recap_text(now(), public.daily_recap_figures(now()))');
    const line = text.split('\n').find((l) => l.includes('🔑')) ?? '';
    check(
      'une ligne, par épisode et cartes, et l’attente',
      line.startsWith(`• 🔑 Vignettes par code : **${given}** (`) &&
        line.includes('épisode 142 de la saison 2 : 3') &&
        line.includes('cartes : ') &&
        /, en attente : \*\*\d+\*\*$/.test(line),
      line,
    );
    const order = text.split('\n').map((l) => l.slice(0, 4));
    check(
      'après les capsules, avant le catalogue',
      text.indexOf('🔓') < text.indexOf('🔑') &&
        text.indexOf('🔑') < text.indexOf('Catalogue en ce moment'),
      order.join(' '),
    );
    await setConfig({ codes_enabled: false });
    check(
      'codes éteints, la ligne reste : les mises de côté arrivent encore',
      psql('select public.daily_recap_text(now(), public.daily_recap_figures(now()))').includes(
        '🔑',
      ),
    );
    await setConfig({ collection_enabled: false, codes_enabled: true });
    check(
      'collection éteinte : pas de ligne',
      !psql('select public.daily_recap_text(now(), public.daily_recap_figures(now()))').includes(
        '🔑',
      ),
    );
    await setConfig({ collection_enabled: true });
    const none = psql(
      'select public.daily_recap_text(now(), public.daily_recap_figures(now()) || \'{"codes_given": 0, "codes_set_aside": 0, "codes_by_episode": []}\'::jsonb)',
    )
      .split('\n')
      .find((l) => l.includes('🔑'));
    check('à zéro : ni détail, ni attente', none === '• 🔑 Vignettes par code : **0**', none);
  }

  // ─── 15. La suppression d'un compte, et la 2.0.0 ────────────────────────
  console.log("La suppression d'un compte, et ce que lit la 2.0.0");
  {
    const fk = psql(
      "select string_agg(c.conname || ':' || c.confdeltype::text, ',' order by c.conname) from pg_constraint c where c.conrelid = 'public.vignette_code_claims'::regclass and c.contype = 'f'",
    );
    check(
      'un usage suit son compte, et perd son exemplaire sans se perdre',
      fk ===
        'vignette_code_claims_code_id_fkey:r,vignette_code_claims_copy_id_fkey:n,vignette_code_claims_user_id_fkey:c',
      fk,
    );
    const gone = await keptMember('supprime');
    check('(un usage remis)', (await use(gone, W7))?.result === 'added');
    await admin.from('users').delete().eq('id', gone.id);
    const left = psql(
      `select count(*)::text || ':' || count(copy_id)::text || ':' || count(delivered_at)::text from public.vignette_code_claims where user_id = '${gone.id}'`,
    );
    check('son profil supprimé : l’usage reste, sans exemplaire', left === '1:0:1', left);
    check('il ne revient pas par la remise', (await delivered(gone)).length === 0);
    await admin.auth.admin.deleteUser(gone.id);
    created.delete(gone.id);
    const after = psql(
      `select count(*) from public.vignette_code_claims where user_id = '${gone.id}'`,
    );
    check('son compte supprimé : ses usages aussi', after === '0', after);

    const print = psql(
      "select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('list_notifications', 'notification_badge', 'notification_events', 'account_achievements_of', 'my_achievement_progress', 'achievement_candidates', 'award_achievements', 'award_achievement_to_all')",
    );
    check(
      'les huit fonctions que lit la 2.0.0 ne changent pas',
      print === FINGERPRINT_2_0_0,
      print,
    );
    const notif = psql(
      "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'notification_events%' and pg_get_functiondef(p.oid) like '%vignette_code%'",
    );
    check('aucune ligne de Notifs pour un code (D19)', notif === '0', notif);
  }
}

async function cleanup() {
  if (configBefore) await setConfig(configBefore).catch(() => {});
  const users = [...created];
  for (const id of seriesIds) {
    psql(
      `delete from public.vignette_code_claims k using public.vignette_codes c, public.vignettes v where k.code_id = c.id and v.id = c.vignette_id and v.series_id = '${id}'`,
    );
    psql(
      `delete from public.vignette_codes c using public.vignettes v where v.id = c.vignette_id and v.series_id = '${id}'`,
    );
  }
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
