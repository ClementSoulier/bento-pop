/**
 * Contrôles du socle de la collection, chantier 43, lot 1.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes, gardés ou non :
 * ce qu'il garde vit dans les fonctions, les déclencheurs, les droits et les
 * règles de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   DB_CONTAINER=supabase_db_<project_id> node scripts/check-collection.mjs
 *
 * `DB_CONTAINER` est requis : les contrôles qui passent par `psql` (une
 * transaction qui réordonne, les clés étrangères, un retrait qu'on voudrait
 * annuler) en ont besoin.
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec, et l'interrupteur remis comme il
 * était.
 *
 * Ce que ces contrôles gardent, §6 et §14 de `docs/UX-43-ALBUM-VIGNETTES.md` :
 *
 *    1. personne ne lit ni n'écrit les tables, ni les gestes de l'équipe ;
 *    2. l'interrupteur, éteint par défaut, cache tout (§6.7, D11) ;
 *    3. « Les Popys », en brouillon (D3) ;
 *    4. la publication refusée tant qu'une case est incomplète (§6.1, D5) ;
 *    5. programmée, sortie à son heure (D7) ;
 *    6. la composition figée hors brouillon, l'ordre libre (§6.1) ;
 *    7. la légendaire, réservée aux séries d'événement (§6.2) ;
 *    8. le don : aux comptes gardés seuls, d'une série sortie (D6, §6.5) ;
 *    9. les lectures : le catalogue, sa collection, celle d'un autre (§6.4) ;
 *   10. « Nouvelle » qui s'éteint (D20) ;
 *   11. la rareté figée, rien de supprimé (§6.2) ;
 *   12. le retrait d'un exemplaire (D10) ;
 *   13. une série retirée reste chez ceux qui l'ont (§6.1) ;
 *   14. les compteurs et Collectionneur (§6.6, D11) ;
 *   15. Notifs : la 2.5 voit le don, la 2.0.0 rien (D14) ;
 *   16. la réclamation d'un invité et la suppression d'un compte (D23, D24).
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

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
const editorials = [];
const seriesIds = [];
let switchBefore = false;

function psql(sql) {
  return execFileSync(
    'docker',
    [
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
      '-Atc',
      sql,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  ).trim();
}

/** `psql` qui doit échouer : rend le message d'erreur, ou `null` s'il a réussi. */
function psqlError(sql) {
  try {
    psql(sql);
    return null;
  } catch (error) {
    return String(error.stderr ?? error.message);
  }
}

async function call(client, fn, args = {}) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? `${error.code ?? ''} ${error.message}` : null };
}

async function anonymous() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  created.add(data.user.id);
  return { client, id: data.user.id };
}

async function profile(account, name) {
  const pseudo = `c43${name}${tag}`.slice(0, 20);
  const { error } = await admin
    .from('users')
    .insert({ id: account.id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (error) throw new Error(`profil ${name} : ${error.message}`);
  return { ...account, pseudo };
}

/** Garder son compte, comme au bout de `keep.tsx` (28) : l'adresse confirmée. */
async function keep(account, name) {
  const email = `c43-${name}-${tag}@recette.test`;
  const { error } = await admin.auth.admin.updateUserById(account.id, {
    email,
    email_confirm: true,
  });
  if (error) throw new Error(`garder ${name} : ${error.message}`);
  await account.client.auth.refreshSession();
  return account;
}

const keptMember = async (name) => profile(await keep(await anonymous(), name), name);
const anonymousMember = async (name) => profile(await anonymous(), name);

async function collectionSwitch(on) {
  const { error } = await admin.from('app_config').update({ collection_enabled: on }).eq('id', 1);
  if (error) throw new Error(`interrupteur : ${error.message}`);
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

const setStatus = (id, status, extra = {}) =>
  admin
    .from('vignette_series')
    .update({ status, ...extra })
    .eq('id', id);

const give = (user, vignetteId) =>
  call(admin, 'admin_give_vignette', { p_user: user.id, p_vignette: vignetteId });

async function run() {
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled')
    .eq('id', 1)
    .single();
  switchBefore = config?.collection_enabled ?? false;
  await collectionSwitch(false);

  const kept = await keptMember('garde');
  const other = await keptMember('autre');
  const loose = await anonymousMember('anonyme');

  // ─── 1. Personne ne lit ni n'écrit les tables ───────────────────────────
  console.log("Les tables et les gestes de l'équipe, fermés aux clients");
  for (const table of ['vignette_series', 'vignettes', 'vignette_copies']) {
    const read = await kept.client.from(table).select('id').limit(1);
    check(`${table} : lecture refusée à un compte`, read.error !== null, read.error?.code ?? 'lue');
    const anonRead = await web.from(table).select('id').limit(1);
    check(
      `${table} : lecture refusée à la clé publique`,
      anonRead.error !== null,
      anonRead.error?.code ?? 'lue',
    );
  }
  {
    const w = await kept.client
      .from('vignette_copies')
      .insert({ vignette_id: crypto.randomUUID(), user_id: kept.id, source: 'gift' });
    check("un compte ne se donne pas d'exemplaire", w.error !== null, w.error?.code ?? 'écrit');
    const g = await call(kept.client, 'admin_give_vignette', {
      p_user: kept.id,
      p_vignette: crypto.randomUUID(),
    });
    check(
      "un compte n'appelle pas le don de l'équipe",
      g.error !== null && /42501|PGRST202/.test(g.error),
      g.error ?? 'appelé',
    );
    const r = await call(web, 'admin_revoke_copy', { p_copy: crypto.randomUUID() });
    check("la clé publique n'appelle pas le retrait", r.error !== null, r.error ?? 'appelé');
    const s = await call(web, 'my_collection');
    check('sa collection demande un compte', s.error !== null, s.error ?? 'lue');
  }

  // ─── 2. L'interrupteur, éteint par défaut ───────────────────────────────
  console.log("L'interrupteur");
  {
    const def = psql(
      "select column_default from information_schema.columns where table_schema = 'public' and table_name = 'app_config' and column_name = 'collection_enabled'",
    );
    check('éteint par défaut', def === 'false', def);
    const open = psql('select public.collection_open()');
    check('collection_open() suit la colonne', open === 'f', open);
  }

  // ─── 3. Les Popys, en brouillon (D3) ────────────────────────────────────
  console.log('« Les Popys »');
  {
    const row = psql(
      "select s.status || '|' || s.kind || '|' || s.tint || '|' || count(v.*) || '|' || string_agg(v.rarity, ',' order by v.number) || '|' || bool_and(public.vignette_complete(v)) from public.vignette_series s join public.vignettes v on v.series_id = s.id where s.name = 'Les Popys' group by s.status, s.kind, s.tint",
    );
    check(
      'en brouillon, rose, neuf vignettes complètes, raretés du design',
      row === 'draft|permanent|sakura|9|common,rare,common,common,common,rare,common,common,shiny|true',
      row,
    );
    const special = psql(
      "select count(*) from public.vignettes v join public.vignette_series s on s.id = v.series_id where s.name = 'Les Popys' and (v.back_text ~ '[\\u00a0\\u202f]' or v.name ~ '[\\u00a0\\u202f]')",
    );
    check('aucune espace insécable cachée dans leurs textes', special === '0', special);
  }

  // ─── 4. La publication ──────────────────────────────────────────────────
  console.log('La publication');
  const box = await series('Boîte');
  {
    let r = await setStatus(box, 'published');
    check(
      'une série vide ne se publie pas',
      /sans vignette/.test(r.error?.message ?? ''),
      r.error?.message ?? 'publiée',
    );

    const v1 = await vignette(box, 1);
    const v2 = await vignette(box, 2, { content: 'cutout', popy: null });
    r = await setStatus(box, 'published');
    check(
      'une photo détourée sans image bloque la publication',
      /incomplète/.test(r.error?.message ?? ''),
      r.error?.message ?? 'publiée',
    );

    await admin
      .from('vignettes')
      .update({
        image_url: 'https://supabase.bento-pop.com/storage/v1/object/public/vignettes/x.png',
        is_guest: true,
      })
      .eq('id', v2);
    r = await setStatus(box, 'published');
    check(
      'un invité sans accord écrit bloque la publication',
      /incomplète/.test(r.error?.message ?? ''),
      r.error?.message ?? 'publiée',
    );

    await admin
      .from('vignettes')
      .update({
        guest_consent_at: '2026-12-01',
        guest_consent_note: 'Courriel rangé dans le dossier Invités.',
      })
      .eq('id', v2);

    // La photo pleine (lot 4 bis) : une image, comme la détourée ; la série
    // se publie plus bas avec elle, complète.
    const image = 'https://supabase.bento-pop.com/storage/v1/object/public/vignettes/photos/x.webp';
    const full = await admin
      .from('vignettes')
      .update({ content: 'full', image_url: null })
      .eq('id', v2);
    check('la photo pleine est un contenu', full.error === null, full.error?.message ?? '');
    r = await setStatus(box, 'published');
    check(
      'une photo pleine sans image bloque la publication',
      /incomplète/.test(r.error?.message ?? ''),
      r.error?.message ?? 'publiée',
    );
    await admin.from('vignettes').update({ image_url: image }).eq('id', v2);
    const unknown = await admin.from('vignettes').update({ content: 'plein' }).eq('id', v2);
    check(
      'un contenu inconnu est refusé',
      unknown.error !== null,
      unknown.error?.code ?? 'accepté',
    );

    await admin.from('vignettes').update({ number: 3 }).eq('id', v2);
    r = await setStatus(box, 'published');
    check(
      'des cases qui ne se suivent pas bloquent la publication',
      /se suivent/.test(r.error?.message ?? ''),
      r.error?.message ?? 'publiée',
    );
    await admin.from('vignettes').update({ number: 2 }).eq('id', v2);

    const long = await admin
      .from('vignettes')
      .update({ back_text: 'x'.repeat(221) })
      .eq('id', v1);
    check(
      'un dos de 221 signes est refusé (D30)',
      long.error !== null,
      long.error?.code ?? 'accepté',
    );
    const name = await admin
      .from('vignettes')
      .update({ name: 'n'.repeat(41) })
      .eq('id', v1);
    check(
      'un nom de 41 signes est refusé (D9)',
      name.error !== null,
      name.error?.code ?? 'accepté',
    );

    r = await setStatus(box, 'published');
    check('complète, elle se publie', r.error === null, r.error?.message ?? '');
    const at = psql(`select publish_at <= now() from public.vignette_series where id = '${box}'`);
    check('publiée, elle prend son heure de sortie', at === 't', at);
  }

  // ─── 5. Programmée (D7) ─────────────────────────────────────────────────
  console.log('Une série programmée');
  const later = await series('Plus tard');
  {
    await vignette(later, 1);
    let r = await setStatus(later, 'scheduled');
    check('programmée sans date, refusée', r.error !== null, r.error?.code ?? 'acceptée');
    r = await setStatus(later, 'scheduled', {
      publish_at: new Date(Date.now() + 3600_000).toISOString(),
    });
    check('programmée dans une heure, acceptée', r.error === null, r.error?.message ?? '');
  }

  // ─── 6. La composition figée ────────────────────────────────────────────
  console.log('La composition, figée hors brouillon');
  {
    const add = await admin
      .from('vignettes')
      .insert({ series_id: box, number: 3, name: 'De trop', content: 'popy', popy: 'nani' });
    check(
      'pas de case ajoutée à une série publiée',
      /brouillon/.test(add.error?.message ?? ''),
      add.error?.message ?? 'ajoutée',
    );
    const ids = psql(
      `select string_agg(id::text, ',' order by number) from public.vignettes where series_id = '${box}'`,
    ).split(',');
    const del = await admin.from('vignettes').delete().eq('id', ids[0]);
    check(
      "pas de case retirée d'une série publiée",
      /brouillon/.test(del.error?.message ?? ''),
      del.error?.message ?? 'retirée',
    );
    const move = await admin.from('vignettes').update({ series_id: later }).eq('id', ids[0]);
    check(
      'une vignette ne change pas de série',
      /change pas de série/.test(move.error?.message ?? ''),
      move.error?.message ?? 'déplacée',
    );
    const empty = await admin.from('vignettes').update({ image_url: null }).eq('id', ids[1]);
    check(
      'publiée, une case reste complète',
      /incomplète/.test(empty.error?.message ?? ''),
      empty.error?.message ?? 'vidée',
    );
    const swap = psqlError(
      `begin; update public.vignettes set number = 2 where id = '${ids[0]}'; update public.vignettes set number = 1 where id = '${ids[1]}'; commit;`,
    );
    check("l'ordre se change, deux cases échangées d'un coup", swap === null, swap ?? '');
    psql(
      `begin; update public.vignettes set number = 1 where id = '${ids[0]}'; update public.vignettes set number = 2 where id = '${ids[1]}'; commit;`,
    );
  }

  // ─── 7. La légendaire ───────────────────────────────────────────────────
  console.log('La légendaire');
  const event = await series('Salon', { kind: 'event' });
  {
    const plain = await series('Brouillon');
    const bad = await admin
      .from('vignettes')
      .insert({
        series_id: plain,
        number: 1,
        name: 'Légende',
        content: 'popy',
        popy: 'nani',
        rarity: 'legendary',
      });
    check(
      "refusée hors d'une série d'événement",
      /événement/.test(bad.error?.message ?? ''),
      bad.error?.message ?? 'acceptée',
    );
    const legend = await vignette(event, 1, { rarity: 'legendary' });
    check("acceptée dans une série d'événement", typeof legend === 'string');
    const kind = await admin.from('vignette_series').update({ kind: 'permanent' }).eq('id', event);
    check(
      "une série qui a une légendaire reste d'événement",
      /reste une série d'événement/.test(kind.error?.message ?? ''),
      kind.error?.message ?? 'changée',
    );
    await setStatus(event, 'published');
    const g = await give(kept, legend);
    check(
      'une légendaire ne se donne pas sans son numéro (46)',
      /numéro/.test(g.error ?? ''),
      g.error ?? 'donnée',
    );
  }

  // ─── 8. Le don (D6, §6.5) ───────────────────────────────────────────────
  console.log("Le don d'une vignette");
  const [v1, v2] = psql(
    `select string_agg(id::text, ',' order by number) from public.vignettes where series_id = '${box}'`,
  ).split(',');
  const popys = psql(
    "select string_agg(v.id::text, ',' order by v.number) from public.vignettes v join public.vignette_series s on s.id = v.series_id where s.name = 'Les Popys'",
  ).split(',');
  let firstCopy;
  {
    let g = await give(loose, v1);
    check('refusé à un compte anonyme', /comptes gardés/.test(g.error ?? ''), g.error ?? 'donné');
    const guest = { id: crypto.randomUUID(), pseudo: `c43guest${tag}`.slice(0, 20) };
    const e = await admin
      .from('users')
      .insert({ id: guest.id, pseudo: guest.pseudo, kind: 'editorial' });
    if (e.error) throw new Error(`profil éditorial : ${e.error.message}`);
    editorials.push(guest.id);
    g = await give(guest, v1);
    check('refusé à un profil éditorial', /comptes gardés/.test(g.error ?? ''), g.error ?? 'donné');
    g = await give(kept, popys[0]);
    check("refusé d'une série en brouillon", /pas sortie/.test(g.error ?? ''), g.error ?? 'donné');
    const later1 = psql(`select id from public.vignettes where series_id = '${later}'`);
    g = await give(kept, later1);
    check(
      "refusé d'une série programmée pas encore sortie",
      /pas sortie/.test(g.error ?? ''),
      g.error ?? 'donné',
    );
    g = await give(kept, crypto.randomUUID());
    check(
      'refusé pour une vignette introuvable',
      /introuvable/.test(g.error ?? ''),
      g.error ?? 'donné',
    );
    g = await give(kept, v1);
    check('donné à un compte gardé', g.error === null && typeof g.data === 'string', g.error ?? '');
    firstCopy = g.data;
    g = await give(kept, v1);
    check('un double se donne aussi', g.error === null, g.error ?? '');
  }

  // ─── 9. Les lectures, collection éteinte puis allumée ───────────────────
  console.log('Les lectures');
  {
    let r = await call(web, 'collection_catalogue');
    check(
      'éteinte : le catalogue est vide',
      !r.error && (r.data ?? []).length === 0,
      r.error ?? `${r.data?.length}`,
    );
    r = await call(kept.client, 'my_collection');
    check(
      'éteinte : sa collection est vide',
      !r.error && (r.data ?? []).length === 0,
      r.error ?? `${r.data?.length}`,
    );

    await collectionSwitch(true);
    r = await call(web, 'collection_catalogue');
    const mine = (r.data ?? []).filter((x) => x.series_id === box);
    check(
      "allumée : la série publiée, ses deux cases, dans l'ordre",
      !r.error && mine.map((x) => x.number).join(',') === '1,2',
      r.error ?? JSON.stringify(mine.map((x) => x.number)),
    );
    check(
      'la taille de la boîte accompagne chaque case',
      mine.every((x) => x.series_size === 2),
    );
    check(
      'la teinte de la série aussi, jaune par défaut',
      mine.length > 0 && mine.every((x) => x.series_tint === 'yolk'),
      JSON.stringify(mine.map((x) => x.series_tint)),
    );
    check(
      'ni brouillon ni programmée à venir',
      !(r.data ?? []).some((x) => x.series_id === later || x.series_name === 'Les Popys'),
    );
    check(
      "l'accord d'un invité n'en sort pas",
      mine.every((x) => !('guest_consent_note' in x) && !('is_guest' in x)),
    );

    r = await call(kept.client, 'my_collection');
    const copies = (r.data ?? []).filter((x) => x.vignette_id === v1);
    check(
      'sa collection : deux exemplaires, le don en provenance',
      !r.error && copies.length === 2 && copies.every((x) => x.source === 'gift'),
      r.error ?? JSON.stringify(copies),
    );
    r = await call(web, 'account_collection_of', { p_user: kept.id });
    const row = (r.data ?? []).find((x) => x.vignette_id === v1);
    check(
      "celle d'un autre, publique : « 2 exemplaires »",
      !r.error && row?.copies === 2,
      r.error ?? JSON.stringify(r.data),
    );
    r = await call(web, 'account_collection_of', { p_user: loose.id });
    check('rien pour un compte non gardé', !r.error && (r.data ?? []).length === 0, r.error ?? '');

    await setStatus(later, 'scheduled', {
      publish_at: new Date(Date.now() - 60_000).toISOString(),
    });
    r = await call(web, 'collection_catalogue');
    check(
      'programmée, elle sort à son heure',
      (r.data ?? []).some((x) => x.series_id === later),
    );
  }

  // ─── 10. « Nouvelle » (D20) ─────────────────────────────────────────────
  console.log('« Nouvelle »');
  {
    let r = await call(kept.client, 'my_collection');
    check(
      "un exemplaire reçu n'est pas encore vu",
      (r.data ?? []).every((x) => x.seen_at === null),
    );
    // Un autre compte d'abord, quand les siens sont encore « Nouvelle ».
    r = await call(other.client, 'mark_vignettes_seen', { p_series: box });
    check("un autre compte n'éteint que les siens", r.data === 0, r.error ?? `${r.data}`);
    r = await call(kept.client, 'mark_vignettes_seen', { p_series: box });
    check('ouvrir la série éteint ses deux exemplaires', r.data === 2, r.error ?? `${r.data}`);
    r = await call(kept.client, 'mark_vignettes_seen', { p_series: box });
    check('une seconde fois, rien', r.data === 0, r.error ?? `${r.data}`);
  }

  // ─── 11. La rareté figée, rien de supprimé ──────────────────────────────
  console.log('La rareté figée, rien de supprimé');
  {
    const rare = await admin.from('vignettes').update({ rarity: 'rare' }).eq('id', v1);
    check(
      "la rareté d'une vignette qui a des exemplaires ne change plus",
      /rareté figée/.test(rare.error?.message ?? ''),
      rare.error?.message ?? 'changée',
    );
    const free = await admin
      .from('vignettes')
      .update({ rarity: 'rare', name: 'Case 2 retouchée' })
      .eq('id', v2);
    check(
      'sans exemplaire, elle change ; le nom reste libre',
      free.error === null,
      free.error?.message ?? '',
    );
    const draft = await setStatus(box, 'draft');
    check(
      'une série qui a des exemplaires ne revient pas en brouillon',
      /brouillon/.test(draft.error?.message ?? ''),
      draft.error?.message ?? 'revenue',
    );
    const del = await admin.from('vignette_series').delete().eq('id', box);
    const still = psql(`select count(*) from public.vignette_series where id = '${box}'`);
    check(
      'une série qui a des exemplaires ne se supprime pas',
      del.error !== null && still === '1',
      `${del.error?.code ?? 'supprimée'} ${del.error?.message ?? ''}`,
    );
  }

  // ─── 12. Le retrait (D10) ───────────────────────────────────────────────
  console.log("Le retrait d'un exemplaire");
  {
    let r = await call(admin, 'admin_revoke_copy', { p_copy: firstCopy });
    check("retiré par l'équipe", r.error === null, r.error ?? '');
    r = await call(kept.client, 'my_collection');
    check(
      'il ne compte plus dans sa collection',
      (r.data ?? []).filter((x) => x.vignette_id === v1).length === 1,
    );
    r = await call(admin, 'admin_revoke_copy', { p_copy: firstCopy });
    check('un second retrait est refusé', /déjà retiré/.test(r.error ?? ''), r.error ?? 'retiré');
    const undo = psqlError(
      `update public.vignette_copies set revoked_at = null where id = '${firstCopy}'`,
    );
    check("un retrait ne s'annule pas", /le reste/.test(undo ?? ''), undo ?? 'annulé');
    const kept1 = psql(`select count(*) from public.vignette_copies where id = '${firstCopy}'`);
    check("la ligne reste, pour le journal et l'histoire", kept1 === '1', kept1);
  }

  // ─── 13. Une série retirée ──────────────────────────────────────────────
  console.log('Une série retirée');
  {
    await setStatus(box, 'retired');
    let r = await call(web, 'collection_catalogue');
    check('elle quitte le catalogue public', !(r.data ?? []).some((x) => x.series_id === box));
    r = await call(kept.client, 'collection_catalogue');
    check(
      "elle reste dans l'album de celui qui l'a",
      (r.data ?? []).some((x) => x.series_id === box && x.series_retired === true),
    );
    r = await call(web, 'collection_catalogue', { p_owner: kept.id });
    check(
      'et dans sa collection vue par un autre',
      (r.data ?? []).some((x) => x.series_id === box),
    );
    r = await call(other.client, 'collection_catalogue');
    check("pas chez un compte qui ne l'a pas", !(r.data ?? []).some((x) => x.series_id === box));
    const g = await give(other, v2);
    check(
      "une vignette d'une série retirée se donne encore (support)",
      g.error === null,
      g.error ?? '',
    );
    await setStatus(box, 'published');
  }

  // ─── 14. Les compteurs et Collectionneur (§6.6, D11) ────────────────────
  console.log('Les compteurs et Collectionneur');
  {
    let r = await call(kept.client, 'my_achievement_progress');
    const value = (counter) => (r.data ?? []).find((x) => x.counter === counter)?.value ?? 0;
    check(
      'une vignette différente comptée',
      value('distinct_vignettes') === 1,
      JSON.stringify(r.data),
    );
    check('aucune boîte complète', value('complete_boxes') === 0);

    const g = await give(kept, v2);
    check('la dernière case donnée', g.error === null, g.error ?? '');
    r = await call(kept.client, 'my_achievement_progress');
    check('deux vignettes différentes', value('distinct_vignettes') === 2, JSON.stringify(r.data));
    check('une boîte complète', value('complete_boxes') === 1);
    const got = psql(
      `select a.unlocked_at = c.obtained_at from public.account_achievements a, public.vignette_copies c where a.user_id = '${kept.id}' and a.key = 'first_complete_box' and c.user_id = a.user_id and c.vignette_id = '${v2}'`,
    );
    check('Collectionneur gagné, daté de la dernière case', got === 't', got || 'absent');
    r = await call(web, 'achievement_catalogue');
    check(
      'allumée, Collectionneur est au catalogue',
      (r.data ?? []).some((x) => x.key === 'first_complete_box'),
    );

    const copy2 = psql(
      `select id from public.vignette_copies where user_id = '${kept.id}' and vignette_id = '${v2}'`,
    );
    await call(admin, 'admin_revoke_copy', { p_copy: copy2 });
    r = await call(kept.client, 'my_achievement_progress');
    check("l'exemplaire retiré, la boîte n'est plus complète", value('complete_boxes') === 0);
    const still = psql(
      `select count(*) from public.account_achievements where user_id = '${kept.id}' and key = 'first_complete_box'`,
    );
    check('mais Collectionneur reste, comme tout succès', still === '1', still);

    await collectionSwitch(false);
    r = await call(web, 'achievement_catalogue');
    check(
      'éteinte, Collectionneur quitte le catalogue',
      !(r.data ?? []).some((x) => x.key === 'first_complete_box'),
    );
    r = await call(kept.client, 'my_achievement_progress');
    check(
      'éteinte, les deux compteurs se taisent',
      !(r.data ?? []).some((x) => ['distinct_vignettes', 'complete_boxes'].includes(x.counter)),
    );
    const sameOthers = (r.data ?? []).every(
      (x) => !['distinct_vignettes', 'complete_boxes'].includes(x.counter),
    );
    check('les compteurs du 42 restent', sameOthers);

    // Éteinte, un don compte au rallumage, par l'accord à tous du 42.
    const g2 = await give(other, v1);
    check("éteinte, l'équipe peut encore donner", g2.error === null, g2.error ?? '');
    const none = psql(
      `select count(*) from public.account_achievements where user_id = '${other.id}' and key = 'first_complete_box'`,
    );
    check('éteinte, la boîte complète ne pose rien', none === '0', none);
    await collectionSwitch(true);
    const all = await call(admin, 'award_achievement_to_all', { p_key: 'first_complete_box' });
    check(
      "rallumée, l'accord à tous la rattrape",
      all.error === null && all.data >= 1,
      all.error ?? `${all.data}`,
    );
  }

  // ─── 15. Notifs (D14) ───────────────────────────────────────────────────
  console.log('Notifs');
  {
    let r = await call(kept.client, 'list_notifications_v2');
    const gifts = (r.data ?? []).filter((x) => x.kind === 'vignette_gift');
    check(
      'la 2.5 voit le don, la vignette en détail',
      !r.error && gifts.length >= 1 && gifts.every((x) => x.detail === v1 || x.detail === v2),
      r.error ?? JSON.stringify(gifts),
    );
    check(
      "un exemplaire retiré n'y est plus",
      !gifts.some((x) => x.group_key === `vignette_gift:${firstCopy}`),
    );
    r = await call(kept.client, 'list_notifications');
    check(
      'la 2.0.0 ne reçoit aucune sorte nouvelle',
      !r.error && !(r.data ?? []).some((x) => x.kind === 'vignette_gift'),
      r.error ?? '',
    );
    const badge = await call(kept.client, 'notification_badge');
    const badge2 = await call(kept.client, 'notification_badge_v2');
    check(
      'la cloche de la 2.5 compte le don, celle de la 2.0.0 non',
      badge2.data > badge.data,
      `${badge.data} / ${badge2.data}`,
    );
    await collectionSwitch(false);
    r = await call(kept.client, 'list_notifications_v2');
    check('éteinte, le don quitte Notifs', !(r.data ?? []).some((x) => x.kind === 'vignette_gift'));
    await collectionSwitch(true);
  }

  // ─── 16. Réclamation et suppression (D23, D24) ──────────────────────────
  console.log("Réclamation d'un invité, suppression d'un compte");
  {
    const fk = psql(
      "select confupdtype::text || confdeltype::text from pg_constraint where conrelid = 'public.vignette_copies'::regclass and confrelid = 'public.users'::regclass",
    );
    check('les exemplaires suivent un identifiant changé, et la suppression', fk === 'cc', fk);
    const restrict = psql(
      "select confdeltype from pg_constraint where conrelid = 'public.vignette_copies'::regclass and confrelid = 'public.vignettes'::regclass",
    );
    check('une vignette qui a des exemplaires ne se supprime pas', restrict === 'r', restrict);
    await admin.from('users').delete().eq('id', other.id);
    const left = psql(`select count(*) from public.vignette_copies where user_id = '${other.id}'`);
    check('supprimer un compte supprime ses exemplaires', left === '0', left);
  }

  // ─── 17. Réordonner les cases (§7.1) ────────────────────────────────────
  console.log('Réordonner les cases');
  {
    const s = await series('Ordre');
    const a = await vignette(s, 1, { name: 'Alpha' });
    const b = await vignette(s, 2, { name: 'Bravo' });
    const c = await vignette(s, 3, { name: 'Charlie' });
    await setStatus(s, 'published');
    const order = () =>
      psql(
        `select string_agg(name, ',' order by number) from public.vignettes where series_id = '${s}'`,
      );

    let r = await call(admin, 'admin_reorder_vignettes', { p_series: s, p_order: [c, a, b] });
    check(
      'publiée, trois cases changent de place en un geste',
      r.error === null && r.data === 3 && order() === 'Charlie,Alpha,Bravo',
      r.error ?? `${r.data} ${order()}`,
    );
    r = await call(admin, 'admin_reorder_vignettes', { p_series: s, p_order: [c, b, a] });
    check(
      'seules les cases qui bougent comptent',
      r.error === null && r.data === 2 && order() === 'Charlie,Bravo,Alpha',
      r.error ?? `${r.data} ${order()}`,
    );
    r = await call(admin, 'admin_reorder_vignettes', { p_series: s, p_order: [c, b] });
    check(
      'un ordre incomplet est refusé',
      r.error !== null && /22023/.test(r.error),
      r.error ?? 'accepté',
    );
    r = await call(admin, 'admin_reorder_vignettes', { p_series: s, p_order: [c, c, b] });
    check('une case nommée deux fois est refusée', r.error !== null, r.error ?? 'acceptée');
    const foreign = await vignette(await series('Ailleurs'), 1);
    r = await call(admin, 'admin_reorder_vignettes', { p_series: s, p_order: [c, b, foreign] });
    check("la case d'une autre série est refusée", r.error !== null, r.error ?? 'acceptée');
    check('rien ne bouge après un refus', order() === 'Charlie,Bravo,Alpha', order());
    r = await call(kept.client, 'admin_reorder_vignettes', { p_series: s, p_order: [a, b, c] });
    check(
      "un compte n'appelle pas le geste de l'équipe",
      r.error !== null && /42501|PGRST202/.test(r.error),
      r.error ?? 'appelé',
    );
  }
}

async function cleanup() {
  await collectionSwitch(switchBefore).catch(() => {});
  const users = [...created, ...editorials];
  if (users.length > 0) {
    await admin.from('account_achievements').delete().in('user_id', users);
    await admin.from('vignette_copies').delete().in('user_id', users);
  }
  for (const id of seriesIds) {
    psql(
      `delete from public.vignette_copies c using public.vignettes v where v.id = c.vignette_id and v.series_id = '${id}'`,
    );
    await admin.from('vignette_series').delete().eq('id', id);
  }
  for (const id of created) {
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
  if (editorials.length > 0) await admin.from('users').delete().in('id', editorials);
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
