/**
 * Vérifie la couche de données de la rubrique « Collection (mobile) »,
 * chantier 43 (§7 de `docs/UX-43-ALBUM-VIGNETTES.md`), contre un Supabase
 * mobile **local** migré.
 *
 * `src/lib/collection.test.ts` couvre les fonctions pures. Ce script rejoue
 * les accès à la base de `src/lib/collection.ts` : l'interrupteur, une série
 * de sa création à son retrait, ses cases (ajout, ordre, retrait), la
 * publication, le don et le retrait d'un exemplaire, l'album d'un compte, le
 * suivi. Il écrit en base, donc **jamais contre la production** : il refuse
 * toute cible qui n'est pas `127.0.0.1`, et défait ce qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-collection-bo.ts
 *
 * Sans `SUPABASE_WORKDIR`, la pile de `apps/mobile`.
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import {
  createSeries,
  createVignette,
  deleteSeries,
  deleteVignette,
  effectiveStatus,
  giveVignette,
  groupAlbum,
  loadAccountAlbum,
  loadCollectionEnabled,
  loadCollectionStats,
  loadGiftableSeries,
  loadSeries,
  loadSeriesList,
  reorderSeries,
  reorderVignettes,
  revokeCopy,
  setCollectionEnabled,
  setSeriesStatus,
  updateSeries,
  updateVignette,
  vignetteInputOf,
  type MobileClient,
  type SeriesInput,
  type VignetteInput,
} from '../src/lib/collection';

const workdir = process.env.SUPABASE_WORKDIR;
const status = Object.fromEntries(
  execSync(`supabase status -o env${workdir ? ` --workdir "${workdir}"` : ''}`, {
    cwd: new URL('../../mobile', `file://${__dirname}/`).pathname,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .split('\n')
    .filter((line) => line.includes('='))
    .map((line) => {
      const cut = line.indexOf('=');
      return [line.slice(0, cut), line.slice(cut + 1).replace(/^"|"$/g, '')];
    }),
);
const URL_ = status.API_URL ?? '';
const SERVICE = status.SERVICE_ROLE_KEY ?? '';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(URL_) || !SERVICE) {
  console.error(`Cible refusée : « ${URL_} ». Ce script n'écrit que dans un Supabase local.`);
  process.exit(1);
}

const db: MobileClient = createClient<Database>(URL_, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} as never },
});

let failures = 0;
let passes = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${label}${detail ? `  (${detail})` : ''}`);
};

const tag = randomUUID().slice(0, 6);
const seriesIds: string[] = [];
const userIds: string[] = [];
const authIds: string[] = [];
let switchBefore: boolean | null = null;
let positionsBefore: { id: string; position: number }[] = [];

const serie = (over: Partial<SeriesInput> = {}): SeriesInput => ({
  name: `Contrôle BO ${tag}`,
  intro: 'Une boîte de contrôle.',
  kind: 'permanent',
  tint: 'shiso',
  coverUrl: '',
  ...over,
});

const fiche = (over: Partial<VignetteInput> = {}): VignetteInput => ({
  ...vignetteInputOf(null, 'permanent'),
  name: 'Case',
  popy: 'content',
  ...over,
});

/** Un membre gardé : une adresse confirmée, un profil de membre. */
async function keptMember(name: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email: `c43bo-${name}-${tag}@recette.test`,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`compte ${name} : ${error?.message}`);
  authIds.push(data.user.id);
  const res = await db.from('users').insert({
    id: data.user.id,
    pseudo: `c43bo${name}${tag}`.slice(0, 20),
    terms_accepted_at: new Date().toISOString(),
  });
  if (res.error) throw new Error(`profil ${name} : ${res.error.message}`);
  userIds.push(data.user.id);
  return data.user.id;
}

/** Un profil invité (éditorial), qui ne collectionne jamais. */
async function editorial(): Promise<string> {
  const id = randomUUID();
  const res = await db
    .from('users')
    .insert({ id, pseudo: `c43boguest${tag}`.slice(0, 20), kind: 'editorial' });
  if (res.error) throw new Error(`invité : ${res.error.message}`);
  userIds.push(id);
  return id;
}

async function cleanup() {
  // Les profils d'abord : leurs exemplaires partent avec eux, et les cases ne
  // sont plus retenues par une clé `restrict`.
  if (userIds.length > 0) await db.from('users').delete().in('id', userIds);
  for (const id of authIds) await db.auth.admin.deleteUser(id);
  if (seriesIds.length > 0) await db.from('vignette_series').delete().in('id', seriesIds);
  for (const p of positionsBefore) {
    await db.from('vignette_series').update({ position: p.position }).eq('id', p.id);
  }
  if (switchBefore !== null) {
    await db.from('app_config').update({ collection_enabled: switchBefore }).eq('id', 1);
  }
}

async function main() {
  console.log(`Cible : ${URL_}`);
  switchBefore = await loadCollectionEnabled(db);
  const { data: positions } = await db.from('vignette_series').select('id, position');
  positionsBefore = positions ?? [];

  console.log('L’interrupteur');
  {
    let res = await setCollectionEnabled(db, false);
    check('éteint', res.ok && (await loadCollectionEnabled(db)) === false);
    res = await setCollectionEnabled(db, true);
    check(
      'allumé, le rattrapage des succès rend un nombre',
      res.ok && typeof res.value.awarded === 'number' && (await loadCollectionEnabled(db)),
      JSON.stringify(res),
    );
  }

  console.log('Une série');
  const refused = await createSeries(db, serie({ tint: 'rouge' }));
  check('une teinte inconnue est refusée', !refused.ok, refused.ok ? '' : refused.error);
  const made = await createSeries(db, serie());
  check('créée en brouillon', made.ok, made.ok ? '' : made.error);
  if (!made.ok) throw new Error('création impossible');
  const sid = made.value;
  seriesIds.push(sid);
  let loaded = await loadSeries(db, sid);
  check(
    'relue avec sa teinte, à la suite des autres',
    loaded?.series.status === 'draft' &&
      loaded.series.tint === 'shiso' &&
      loaded.series.position >= Math.max(0, ...positionsBefore.map((p) => p.position)),
    `${loaded?.series.tint} ${loaded?.series.position}`,
  );
  {
    const res = await updateSeries(db, sid, serie({ name: `Boîte BO ${tag}`, tint: 'wasabi' }));
    check(
      'modifiée : le nom et la teinte, rien d’autre',
      res.ok && res.value.join(',') === 'nom,teinte',
      JSON.stringify(res),
    );
    const same = await updateSeries(db, sid, serie({ name: `Boîte BO ${tag}`, tint: 'wasabi' }));
    check('rien ne change, rien n’est écrit', same.ok && same.value.length === 0);
    const up = await reorderSeries(db, sid, 'up');
    check('remontée d’un cran', up.ok && up.value > 0, JSON.stringify(up));
  }

  console.log('Ses cases');
  const ids: string[] = [];
  for (const name of ['Alpha', 'Bravo', 'Charlie']) {
    const res = await createVignette(db, sid, fiche({ name }));
    check(`« ${name} » ajoutée`, res.ok, res.ok ? `case ${res.value.number}` : res.error);
    if (res.ok) ids.push(res.value.id);
  }
  const incomplete = await createVignette(db, sid, fiche({ name: 'Delta', popy: '' }));
  check('une case incomplète s’enregistre en brouillon', incomplete.ok);
  if (incomplete.ok) ids.push(incomplete.value.id);
  {
    const res = await setSeriesStatus(db, sid, 'publish');
    check(
      'la publication est refusée tant qu’une case est incomplète',
      !res.ok && /Case 4, « Delta » : il manque la Popy/.test(res.error),
      res.ok ? '' : res.error,
    );
    const legendary = await createVignette(db, sid, fiche({ name: 'Écho', rarity: 'legendary' }));
    check('pas de légendaire hors d’un événement', !legendary.ok);
    const removed = await deleteVignette(db, ids[3] ?? '');
    check('la case incomplète retirée', removed.ok, removed.ok ? '' : removed.error);
    ids.pop();
    const order = [ids[2], ids[0], ids[1]].filter((x): x is string => !!x);
    const moved = await reorderVignettes(db, sid, order);
    check('les cases rangées autrement', moved.ok && moved.value === 3, JSON.stringify(moved));
    loaded = await loadSeries(db, sid);
    check(
      'dans le nouvel ordre',
      loaded?.vignettes.map((v) => v.name).join(',') === 'Charlie,Alpha,Bravo',
      loaded?.vignettes.map((v) => v.name).join(','),
    );
  }

  console.log('La publication');
  {
    const res = await setSeriesStatus(db, sid, 'publish');
    check('publiée, complète', res.ok, res.ok ? '' : res.error);
    loaded = await loadSeries(db, sid);
    check('sortie', !!loaded && effectiveStatus(loaded.series) === 'published');
    const more = await createVignette(db, sid, fiche({ name: 'Delta' }));
    check('sortie, elle ne gagne plus de case', !more.ok);
    const less = await deleteVignette(db, ids[0] ?? '');
    check('ni n’en perd', !less.ok);
    const charlie = loaded?.vignettes.find((v) => v.name === 'Charlie');
    const emptied = charlie
      ? await updateVignette(db, charlie.id, { ...vignetteInputOf(charlie, 'permanent'), popy: '' })
      : { ok: true as const, value: { seriesId: '', changed: [] } };
    check(
      'une case sortie reste complète',
      !emptied.ok && /reste complète/.test(emptied.error),
      emptied.ok ? '' : emptied.error,
    );
    const list = await loadSeriesList(db);
    const row = list.rows.find((r) => r.id === sid);
    check(
      'la liste la montre : trois cases, aucune incomplète, aucun exemplaire',
      row?.size === 3 && row.incomplete === 0 && row.copies === 0,
      JSON.stringify(row && { size: row.size, incomplete: row.incomplete, copies: row.copies }),
    );
    const giftable = await loadGiftableSeries(db);
    check(
      'on peut en donner les trois cases',
      giftable.find((s) => s.id === sid)?.vignettes.length === 3,
    );
  }

  console.log('Le don et l’album');
  const member = await keptMember('kept');
  const guest = await editorial();
  const first = ids[0] ?? '';
  let copyId = '';
  {
    const refusedGuest = await giveVignette(db, guest, first);
    check(
      'un profil invité ne reçoit rien',
      !refusedGuest.ok,
      refusedGuest.ok ? '' : refusedGuest.error,
    );
    const res = await giveVignette(db, member, first);
    check('donnée à un compte gardé', res.ok, res.ok ? res.value.vignette : res.error);
    if (res.ok) copyId = res.value.copyId;
    const twice = await giveVignette(db, member, first);
    check('un double se donne aussi', twice.ok);
    const album = await loadAccountAlbum(db, member);
    const boxes = groupAlbum(album);
    check(
      'son album : deux exemplaires, une case sur trois',
      album.length === 2 && boxes[0]?.owned === 1 && boxes[0]?.size === 3 && !boxes[0]?.complete,
      JSON.stringify(boxes.map((b) => [b.owned, b.size])),
    );
    loaded = await loadSeries(db, sid);
    const alpha = loaded?.vignettes.find((v) => v.id === first);
    const rarity = alpha
      ? await updateVignette(db, alpha.id, {
          ...vignetteInputOf(alpha, 'permanent'),
          rarity: 'rare',
        })
      : { ok: true as const, value: { seriesId: '', changed: [] } };
    check('sa rareté est figée', !rarity.ok, rarity.ok ? '' : rarity.error);
    const text = alpha
      ? await updateVignette(db, alpha.id, {
          ...vignetteInputOf(alpha, 'permanent'),
          backText: 'Au dos.',
        })
      : { ok: false as const, error: 'introuvable' };
    check(
      'ses textes restent modifiables',
      text.ok && text.value.changed.join(',') === 'backText',
      JSON.stringify(text),
    );
    for (const id of ids.slice(1)) await giveVignette(db, member, id);
    const full = groupAlbum(await loadAccountAlbum(db, member));
    check('la boîte complète', full[0]?.complete === true, JSON.stringify(full[0]?.owned));
    const { count } = await db
      .from('account_achievements')
      .select('key', { count: 'exact', head: true })
      .eq('user_id', member)
      .eq('key', 'first_complete_box');
    check('Collectionneur posé, collection allumée', count === 1, String(count));
  }

  console.log('Le retrait');
  {
    const res = await revokeCopy(db, copyId);
    check('un exemplaire retiré', res.ok && res.value.userId === member, JSON.stringify(res));
    const again = await revokeCopy(db, copyId);
    check('pas deux fois', !again.ok && /déjà retiré/.test(again.error));
    const album = await loadAccountAlbum(db, member);
    const boxes = groupAlbum(album);
    check(
      'sa ligne reste ; l’autre exemplaire garde la boîte complète',
      album.some((c) => c.id === copyId && c.revokedAt !== null) && boxes[0]?.complete === true,
      JSON.stringify(boxes.map((b) => [b.owned, b.size])),
    );
  }

  console.log('Le suivi');
  {
    const stats = await loadCollectionStats(db);
    const list = await loadSeriesList(db);
    const row = list.rows.find((r) => r.id === sid);
    check(
      'la série : trois exemplaires vivants sur quatre donnés, complétée par un compte',
      row?.copies === 3 && row.completedBy === 1,
      JSON.stringify(row && { copies: row.copies, completedBy: row.completedBy }),
    );
    check(
      'les chiffres d’ensemble comptent le don et le retrait',
      stats.copies >= 3 && stats.revoked >= 1 && stats.bySource.gift >= 3 && stats.collectors >= 1,
      JSON.stringify(stats),
    );
  }

  console.log('Retirer, puis la fin');
  {
    const draft = await setSeriesStatus(db, sid, 'draft');
    check('pas de retour en brouillon avec des exemplaires', !draft.ok);
    const retired = await setSeriesStatus(db, sid, 'retire');
    check('retirée', retired.ok, retired.ok ? '' : retired.error);
    const gone = await deleteSeries(db, sid);
    check('une série sortie ne se supprime pas', !gone.ok);
    const back = await setSeriesStatus(db, sid, 'republish');
    check('republiée', back.ok, back.ok ? '' : back.error);
    const empty = await createSeries(db, serie({ name: `Vide ${tag}` }));
    if (empty.ok) seriesIds.push(empty.value);
    const deleted = empty.ok ? await deleteSeries(db, empty.value) : empty;
    check('un brouillon sans exemplaire se supprime', deleted.ok, deleted.ok ? '' : deleted.error);
  }
}

main()
  .catch((error: unknown) => {
    failures += 1;
    console.error(error);
  })
  .finally(async () => {
    await cleanup();
    console.log(`\n${passes} ok, ${failures} échec${failures > 1 ? 's' : ''}.`);
    process.exit(failures > 0 ? 1 : 0);
  });
