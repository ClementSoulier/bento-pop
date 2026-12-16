/**
 * Vérifie les lectures de la collection de l'app, chantier 43 (lot 3, §8.1 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`), contre un Supabase mobile **local** migré.
 *
 * Ce sont les fonctions de l'app qui partent, pas des requêtes recopiées :
 * `fetchMyAlbumRaw`, `fetchNotifications` et `fetchNotificationBadge` en v1
 * et en v2, avec un vrai `supabase-js`, puis la bibliothèque pure (le
 * catalogue, l'album, « ×2 », « Nouvelle », « 7/9 », la copie gardée, la
 * ligne du don) sur ce qu'elles rendent. Les tests couvrent le reste contre
 * un bouchon ; ici, ce que le bouchon ne sait pas : que la base rend bien ce
 * que l'app attend, droits et interrupteur compris.
 *
 * Il crée trois comptes (deux gardés, un anonyme), deux séries publiées et
 * leurs exemplaires, allume l'interrupteur, puis retire tout et remet
 * l'interrupteur comme il était : **jamais contre la production**, il refuse
 * toute cible qui n'est pas `127.0.0.1`.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-collection-app.ts
 */
import { execSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { parseCollectionCatalogue } from '@bento-pop/supabase-mobile/bento';
import {
  albumFromRaw,
  buildAlbum,
  holdingsFromAccount,
  holdingsFromMine,
  parseAccountCollection,
  parseAlbumCache,
  parseMyCollection,
  serializeAlbumCache,
} from '../src/lib/collection';
import { fetchMyAlbumRaw } from '../src/lib/collection-actions';
import { fetchNotificationBadge, fetchNotifications } from '../src/lib/notification-actions';
import { isKnownNotification, toNotification } from '../src/lib/notifications';
import type { Database } from '../src/supabase/types';

const workdir = process.env.SUPABASE_WORKDIR;
const status = Object.fromEntries(
  execSync(`supabase status -o env${workdir ? ` --workdir "${workdir}"` : ''}`, {
    cwd: new URL('..', `file://${__dirname}/`).pathname,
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
const TARGET = status.API_URL ?? '';
const ANON = status.ANON_KEY ?? '';
const SERVICE = status.SERVICE_ROLE_KEY ?? '';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(TARGET) || !ANON || !SERVICE) {
  console.error(`Cible refusée : « ${TARGET} ». Ce script n'écrit que dans un Supabase local.`);
  process.exit(1);
}

type Client = SupabaseClient<Database>;
const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} as never },
};
const client = (): Client => createClient<Database>(TARGET, ANON, OPTIONS);
const admin = createClient<Database>(TARGET, SERVICE, OPTIONS);

let failures = 0;
let passes = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${label}${detail ? `  (${detail})` : ''}`);
};

const tag = Math.random().toString(36).slice(2, 8);
const createdUsers: string[] = [];
const seriesIds: string[] = [];
let switchBefore: boolean | null = null;

type Account = { client: Client; id: string; pseudo: string };

async function member(name: string, kept: boolean): Promise<Account> {
  const c = client();
  const { data, error } = await c.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`connexion anonyme : ${error?.message}`);
  const id = data.user.id;
  createdUsers.push(id);
  if (kept) {
    const res = await admin.auth.admin.updateUserById(id, {
      email: `c43app-${name}-${tag}@recette.test`,
      email_confirm: true,
    });
    if (res.error) throw new Error(`garder ${name} : ${res.error.message}`);
    await c.auth.refreshSession();
  }
  const pseudo = `c43a${name}${tag}`.slice(0, 20);
  const res = await admin
    .from('users')
    .insert({ id, pseudo, terms_accepted_at: new Date().toISOString() });
  if (res.error) throw new Error(`profil ${name} : ${res.error.message}`);
  return { client: c, id, pseudo };
}

async function setSwitch(on: boolean) {
  const { error } = await admin.from('app_config').update({ collection_enabled: on }).eq('id', 1);
  if (error) throw new Error(`interrupteur : ${error.message}`);
}

/** Une série publiée de `size` cases, ses vignettes dans l'ordre. */
async function publishedSeries(name: string, size: number, rarity: 'common' | 'rare' = 'common') {
  const s = await admin
    .from('vignette_series')
    .insert({ name: `${name} ${tag}`, position: 900 + seriesIds.length, tint: 'shiso' })
    .select('id')
    .single();
  if (s.error) throw new Error(`série ${name} : ${s.error.message}`);
  seriesIds.push(s.data.id);
  const ids: string[] = [];
  for (let n = 1; n <= size; n += 1) {
    const v = await admin
      .from('vignettes')
      .insert({
        series_id: s.data.id,
        number: n,
        name: `${name} ${n}`,
        content: 'popy',
        popy: 'content',
        rarity: n === 2 ? 'rare' : rarity,
      })
      .select('id')
      .single();
    if (v.error) throw new Error(`vignette ${n} : ${v.error.message}`);
    ids.push(v.data.id);
  }
  const p = await admin.from('vignette_series').update({ status: 'published' }).eq('id', s.data.id);
  if (p.error) throw new Error(`publication ${name} : ${p.error.message}`);
  return { id: s.data.id, name: `${name} ${tag}`, vignettes: ids };
}

async function give(account: Account, vignetteId: string) {
  const { error } = await admin.rpc('admin_give_vignette', {
    p_user: account.id,
    p_vignette: vignetteId,
  });
  if (error) throw new Error(`don : ${error.message}`);
}

async function main() {
  console.log(`Cible : ${TARGET}`);
  const web = client();
  const { data: config } = await admin
    .from('app_config')
    .select('collection_enabled')
    .eq('id', 1)
    .single();
  switchBefore = config?.collection_enabled ?? false;
  await setSwitch(false);

  const kept = await member('garde', true);
  const other = await member('autre', true);
  const loose = await member('anon', false);

  console.log('L’interrupteur, lu comme l’app le lit (D12, D13)');
  const read = await web.from('app_config').select('collection_enabled').eq('id', 1).single();
  check(
    'lisible par la clé publique, éteint',
    read.data?.collection_enabled === false,
    read.error?.message ?? '',
  );

  console.log('Collection éteinte : rien');
  {
    const raw = await fetchMyAlbumRaw(kept.client);
    const album = albumFromRaw(raw, 'x', false);
    check('ni catalogue ni exemplaires', album.catalogue.length === 0 && album.mine.length === 0);
  }

  await setSwitch(true);
  const s1 = await publishedSeries('Boîte', 3);
  const s2 = await publishedSeries('Ancienne', 1);
  const [v1, v2, v3] = s1.vignettes;
  const [w1] = s2.vignettes;
  if (!v1 || !v2 || !v3 || !w1) throw new Error('vignettes manquantes');

  console.log('Le catalogue (§8.1)');
  const webRaw = await fetchMyAlbumRaw(web).catch(() => null);
  check(
    'sans session, sa collection est refusée : l’app ne la lit qu’avec la sienne',
    webRaw === null,
  );
  const looseRaw = await fetchMyAlbumRaw(loose.client);
  const catalogue = parseCollectionCatalogue(looseRaw.catalogue);
  const rawSeries = new Set(
    (looseRaw.catalogue as { series_id: string }[]).map((r) => r.series_id),
  );
  check(
    'aucune série sautée par la lecture tolérante',
    catalogue.length === rawSeries.size,
    `${catalogue.length} sur ${rawSeries.size}`,
  );
  const box = catalogue.find((s) => s.id === s1.id);
  check(
    'la série publiée, ses trois cases dans l’ordre, sa teinte',
    box !== undefined &&
      box.size === 3 &&
      box.vignettes.map((v) => v.number).join() === '1,2,3' &&
      box.vignettes[1]?.rarity === 'rare' &&
      box.tint === 'shiso',
  );
  const { data: drafts } = await admin
    .from('vignette_series')
    .select('id')
    .neq('status', 'published')
    .neq('status', 'scheduled');
  check(
    'aucun brouillon ni retirée non possédée',
    (drafts ?? []).every((d) => !rawSeries.has(d.id)),
  );

  console.log('Son album : les doubles, « Nouvelle », « 2/3 » (§8.1)');
  await give(kept, v1);
  await give(kept, v1);
  await give(kept, v2);
  await give(kept, w1);
  {
    const raw = await fetchMyAlbumRaw(kept.client);
    const data = albumFromRaw(raw, 'x', false);
    check(
      'quatre exemplaires, tous lisibles',
      data.mine.length === 4 && parseMyCollection(raw.mine).length === 4,
    );
    const album = buildAlbum(data.catalogue, holdingsFromMine(data.mine));
    const b = album.boxes.find((x) => x.series.id === s1.id);
    const first = b?.cases[0];
    check('« ×2 » et « Nouvelle » sur la case 1', first?.badge === '×2' && first.isNew === true);
    check('la case 3 vide', b?.cases[2]?.copies === 0 && b.cases[2].badge === null);
    check(
      '« 2/3 », pas complète',
      b?.progressLabel === '2/3' && b.complete === false,
      b?.progressLabel,
    );
    check(
      'le lecteur d’écran de la boîte',
      b?.accessibilityLabel === `${s1.name}, 2 vignettes sur 3`,
      b?.accessibilityLabel,
    );
    check(
      'le compte de l’album',
      album.owned === album.boxes.reduce((n, x) => n + x.owned, 0) && album.owned >= 3,
      album.countLabel,
    );

    console.log('L’album gardé sur le téléphone (D21)');
    const back = parseAlbumCache(serializeAlbumCache(raw, '2026-12-08T12:00:00.000Z'));
    const again = back ? buildAlbum(back.catalogue, holdingsFromMine(back.mine)) : null;
    check(
      'relu à l’identique, marqué hors connexion',
      back?.offline === true &&
        again?.countLabel === album.countLabel &&
        again.newCount === album.newCount,
    );

    console.log('Quoi de neuf ? (D14, D18)');
    const names = new Map(
      data.catalogue.flatMap((s) => s.vignettes.map((v) => [v.id, v.name] as const)),
    );
    const lookup = (id: string) => {
      const name = names.get(id);
      return name ? { name } : null;
    };
    const v2rows = await fetchNotifications(kept.client, null);
    const gifts = v2rows.filter((r) => r.kind === 'vignette_gift');
    check('la 2.5 voit les quatre dons', gifts.length === 4, `${gifts.length}`);
    check('toutes ses sortes connues de cette version', v2rows.every(isKnownNotification));
    const line = gifts.find((r) => r.detail === v2);
    const n = line
      ? toNotification(line, { id: kept.id, pseudo: kept.pseudo }, undefined, lookup)
      : null;
    check(
      'la ligne nomme la vignette et mène à la collection',
      n?.text === "L'équipe t'a donné une vignette : Boîte 2" && n.target?.kind === 'collection',
      n?.text,
    );
    // Ce que lit la 2.0.0, qui n'appelle que les premières fonctions.
    const v1rows = (await kept.client.rpc('list_notifications')).data ?? [];
    check(
      'la 2.0.0 n’en voit aucun',
      v1rows.every((r) => String(r.kind) !== 'vignette_gift'),
    );
    const badge2 = await fetchNotificationBadge(kept.client);
    const badge1 = (await kept.client.rpc('notification_badge')).data ?? 0;
    check(
      'le compteur de la 2.5 les compte, pas celui de la 2.0.0',
      badge2 - badge1 === 4,
      `${badge2} et ${badge1}`,
    );
  }

  console.log('« Nouvelle » s’éteint à l’ouverture de la série (D20)');
  {
    const seen = await kept.client.rpc('mark_vignettes_seen', { p_series: s1.id });
    check('trois exemplaires vus', seen.data === 3, seen.error?.message ?? String(seen.data));
    const data = albumFromRaw(await fetchMyAlbumRaw(kept.client), 'x', false);
    const b = buildAlbum(data.catalogue, holdingsFromMine(data.mine)).boxes.find(
      (x) => x.series.id === s1.id,
    );
    check('plus de « Nouvelle » dans la boîte', b?.hasNew === false);
  }

  console.log('La boîte complète');
  await give(kept, v3);
  {
    const data = albumFromRaw(await fetchMyAlbumRaw(kept.client), 'x', false);
    const album = buildAlbum(data.catalogue, holdingsFromMine(data.mine));
    const b = album.boxes.find((x) => x.series.id === s1.id);
    check('« 3/3 », complète', b?.complete === true && b.progressLabel === '3/3');
    check('comptée parmi les boîtes complètes', album.completeBoxes >= 2, `${album.completeBoxes}`);
  }

  console.log('Une série retirée reste chez qui l’a (§6.1)');
  {
    const r = await admin.from('vignette_series').update({ status: 'retired' }).eq('id', s2.id);
    check('retirée', r.error === null, r.error?.message ?? '');
    const mine = albumFromRaw(await fetchMyAlbumRaw(kept.client), 'x', false);
    const theirs = albumFromRaw(await fetchMyAlbumRaw(other.client), 'x', false);
    const keptBox = buildAlbum(mine.catalogue, holdingsFromMine(mine.mine)).boxes.find(
      (x) => x.series.id === s2.id,
    );
    check(
      'dans son album, marquée retirée',
      keptBox?.series.retired === true && keptBox.owned === 1,
    );
    check(
      'absente du catalogue d’un autre',
      theirs.catalogue.every((s) => s.id !== s2.id),
    );
  }

  console.log('La collection d’un autre (v10, préparée)');
  {
    const rows = parseAccountCollection(
      (await web.rpc('account_collection_of', { p_user: kept.id })).data,
    );
    const cat = parseCollectionCatalogue(
      (await web.rpc('collection_catalogue', { p_owner: kept.id })).data,
    );
    const album = buildAlbum(cat, holdingsFromAccount(rows));
    const b = album.boxes.find((x) => x.series.id === s1.id);
    check('ses doubles, sans « Nouvelle »', b?.cases[0]?.badge === '×2' && album.newCount === 0);
    check(
      'sa série retirée aussi',
      album.boxes.some((x) => x.series.id === s2.id),
    );
    const looseRows = (await web.rpc('account_collection_of', { p_user: loose.id })).data ?? [];
    check('un compte non gardé n’a pas de collection', looseRows.length === 0);
  }

  console.log('Collection coupée de nouveau');
  await setSwitch(false);
  {
    const data = albumFromRaw(await fetchMyAlbumRaw(kept.client), 'x', false);
    check('l’album se vide', data.catalogue.length === 0 && data.mine.length === 0);
    const rows = await fetchNotifications(kept.client, null);
    check(
      'Quoi de neuf ? ne montre plus les dons',
      rows.every((r) => r.kind !== 'vignette_gift'),
    );
  }
}

async function cleanup() {
  if (switchBefore !== null) await setSwitch(switchBefore).catch(() => {});
  if (createdUsers.length > 0) {
    await admin.from('vignette_copies').delete().in('user_id', createdUsers);
    await admin.from('account_achievements').delete().in('user_id', createdUsers);
  }
  for (const id of seriesIds) await admin.from('vignette_series').delete().eq('id', id);
  for (const id of createdUsers) {
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
  if (createdUsers.length > 0)
    await admin.from('user_deletions').delete().in('deleted_user_id', createdUsers);
}

main()
  .catch((error) => {
    failures += 1;
    console.error('  ÉCHEC le passage s’est interrompu :', error);
  })
  .finally(async () => {
    await cleanup();
    console.log(failures === 0 ? `\n${passes} contrôles, aucun échec.` : `\n${failures} échec(s).`);
    process.exit(failures === 0 ? 0 : 1);
  });
