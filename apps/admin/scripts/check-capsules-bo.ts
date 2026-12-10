/**
 * Vérifie la couche de données des capsules côté back-office, chantier 44
 * (§7 de `docs/UX-44-CAPSULES.md`), contre un Supabase mobile **local** migré.
 *
 * `src/lib/capsules.test.ts` et les tests des push couvrent les fonctions
 * pures. Ce script rejoue les accès à la base de `src/lib/capsules.ts` et de
 * l'annonce d'une série : l'interrupteur, « Dans les capsules », les séries en
 * jeu, la capsule offerte, le suivi, la vignette d'une édition et la boîte du
 * mois, l'annonce par push et le texte du push d'un succès (Expo simulé).
 * Il écrit en base, donc **jamais
 * contre la production** : il refuse toute cible qui n'est pas `127.0.0.1`,
 * et défait ce qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-capsules-bo.ts
 *
 * Sans `SUPABASE_WORKDIR`, la pile de `apps/mobile`.
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import {
  capsulePool,
  createEditionVignette,
  giveCapsule,
  loadAccountCapsules,
  loadCapsuleActivity,
  loadCapsulesEnabled,
  loadEditionVignetteState,
  loadPoolSeries,
  setCapsulesEnabled,
  setEditionVignette,
  setSeriesInCapsules,
} from '../src/lib/capsules';
import {
  createSeries,
  createVignette,
  loadCollectionEnabled,
  loadSeries,
  setSeriesStatus,
  updateSeries,
  vignetteInputOf,
  type MobileClient,
} from '../src/lib/collection';
import {
  type PushSender,
  announceSeries,
  notifyAchievement,
  seriesAudience,
} from '../src/lib/push/pipeline';
import { createSupabasePushStore } from '../src/lib/push/store';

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
const editionIds: number[] = [];
let before: { collection: boolean; capsules: boolean } | null = null;
let healthBefore: unknown[] | null = null;

/** Un membre gardé : une adresse confirmée, un profil de membre. */
async function keptMember(name: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email: `c44bo-${name}-${tag}@recette.test`,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`compte ${name} : ${error?.message}`);
  authIds.push(data.user.id);
  const res = await db.from('users').insert({
    id: data.user.id,
    pseudo: `c44bo${name}${tag}`.slice(0, 20),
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
    .insert({ id, pseudo: `c44boguest${tag}`.slice(0, 20), kind: 'editorial' });
  if (res.error) throw new Error(`invité : ${res.error.message}`);
  userIds.push(id);
  return id;
}

/** Une édition de mai 2020, un mois où aucune boîte n'existe. */
async function edition(day: number): Promise<number> {
  const res = await db
    .from('editions')
    .insert({
      slug: `c44-${tag}-${day}`,
      title: `Contrôle ${tag} du ${day} mai`,
      released_at: `2020-05-${String(day).padStart(2, '0')}T16:00:00Z`,
    } as never)
    .select('id')
    .single();
  if (res.error || !res.data) throw new Error(`édition ${day} : ${res.error?.message}`);
  editionIds.push(res.data.id);
  return res.data.id;
}

/** Une case complète, pour pouvoir publier sa boîte. */
const complete = (id: string) => db.from('vignettes').update({ popy: 'content' }).eq('id', id);

async function cleanup() {
  // Les profils d'abord : capsules et exemplaires partent avec eux, et les
  // cases ne sont plus retenues ; puis les séries, enfin les éditions.
  if (userIds.length > 0) await db.from('users').delete().in('id', userIds);
  for (const id of authIds) await db.auth.admin.deleteUser(id);
  if (seriesIds.length > 0) await db.from('vignette_series').delete().in('id', seriesIds);
  if (editionIds.length > 0) {
    const left = await db.from('vignettes').select('series_id').in('edition_id', editionIds);
    const boxes = [...new Set((left.data ?? []).map((v) => v.series_id))];
    if (boxes.length > 0) await db.from('vignette_series').delete().in('id', boxes);
    await db.from('editions').delete().in('id', editionIds);
  }
  if (before) {
    await db
      .from('app_config')
      .update({ collection_enabled: before.collection, capsules_enabled: before.capsules })
      .eq('id', 1);
  }
  if (healthBefore) {
    await db.from('push_health').upsert(healthBefore as never);
  }
}

async function main() {
  console.log(`Cible : ${URL_}`);
  before = {
    collection: await loadCollectionEnabled(db),
    capsules: await loadCapsulesEnabled(db),
  };
  healthBefore = (await db.from('push_health').select('*')).data ?? [];
  await db.from('app_config').update({ collection_enabled: true }).eq('id', 1);

  console.log('L’interrupteur');
  {
    let res = await setCapsulesEnabled(db, false);
    check('éteint', res.ok && (await loadCapsulesEnabled(db)) === false);
    res = await setCapsulesEnabled(db, true);
    check('rallumé', res.ok && (await loadCapsulesEnabled(db)) === true);
  }

  const member = await keptMember('membre');
  const guest = await editorial();

  console.log('« Dans les capsules » et les séries en jeu');
  let sid = '';
  {
    const created = await createSeries(db, {
      name: `Capsules ${tag}`,
      intro: '',
      kind: 'permanent',
      tint: 'shiso',
      coverUrl: '',
    });
    if (!created.ok) throw new Error(created.error);
    sid = created.value;
    seriesIds.push(sid);
    for (const [name, rarity] of [
      ['Alpha', 'common'],
      ['Bravo', 'rare'],
    ] as const) {
      const v = await createVignette(db, sid, {
        ...vignetteInputOf(null, 'permanent'),
        name,
        popy: 'content',
        rarity,
      });
      if (!v.ok) throw new Error(v.error);
    }
    const on = await setSeriesInCapsules(db, sid, true);
    check('cochée', on.ok && on.value.changed, JSON.stringify(on));
    const again = await setSeriesInCapsules(db, sid, true);
    check('cochée deux fois : rien ne change', again.ok && !again.value.changed);

    let pool = capsulePool(await loadPoolSeries(db));
    check('en brouillon : pas en jeu', !pool.vignettes.some((v) => v.seriesId === sid));
    const pub = await setSeriesStatus(db, sid, 'publish');
    check('publiée', pub.ok, pub.ok ? '' : pub.error);
    pool = capsulePool(await loadPoolSeries(db));
    check(
      'sortie et cochée : ses deux vignettes en jeu',
      pool.vignettes.filter((v) => v.seriesId === sid).length === 2,
    );

    const loaded = await loadSeries(db, sid);
    if (!loaded) throw new Error('série introuvable');
    const kind = await updateSeries(db, sid, {
      name: loaded.series.name,
      intro: loaded.series.intro ?? '',
      kind: 'event',
      tint: loaded.series.tint,
      coverUrl: loaded.series.coverUrl ?? '',
    });
    check(
      'cochée, elle ne change pas de type',
      !kind.ok && /Dans les capsules/.test(kind.error),
      kind.ok ? 'acceptée' : kind.error,
    );

    const off = await setSeriesInCapsules(db, sid, false);
    pool = capsulePool(await loadPoolSeries(db));
    check('décochée : hors du tirage', off.ok && !pool.vignettes.some((v) => v.seriesId === sid));
    await setSeriesInCapsules(db, sid, true);
  }

  console.log('La capsule offerte');
  {
    const refused = await giveCapsule(db, guest, 'Test');
    check(
      'pas à un profil invité',
      !refused.ok && /comptes gardés/.test(refused.error),
      refused.ok ? 'acceptée' : refused.error,
    );
    const given = await giveCapsule(db, member, `Test : contrôle ${tag}`);
    check('à un compte gardé', given.ok, given.ok ? '' : given.error);
    const capsules = await loadAccountCapsules(db, member);
    const gift = capsules.find((c) => c.origin === 'gift');
    check(
      'sur sa fiche, avec son motif, en attente',
      !!gift && gift.giftReason === `Test : contrôle ${tag}` && gift.openedAt === null,
      JSON.stringify(gift),
    );
    const activity = await loadCapsuleActivity(db);
    check(
      'le suivi la compte : donnée cette semaine, en attente',
      activity.byOrigin.gift.thisWeek.given >= 1 && activity.byOrigin.gift.waiting >= 1,
      JSON.stringify(activity.byOrigin.gift),
    );
  }

  console.log('La vignette d’une édition et la boîte du mois');
  {
    const e1 = await edition(4);
    const e2 = await edition(11);
    const e3 = await edition(18);
    // Le membre publie le bento de la première, avant la suivante.
    const bento = await db.from('bentos').insert({
      user_id: member,
      edition_id: e1,
      slug: `c44-${tag}`,
      is_primary: false,
      published_at: '2020-05-05T10:00:00Z',
      first_published_at: '2020-05-05T10:00:00Z',
    });
    check('un bento publié à temps', !bento.error, bento.error?.message ?? '');

    let state = await loadEditionVignetteState(db, e1);
    check(
      'sans vignette ; la boîte du mois n’existe pas encore',
      !!state &&
        state.current === null &&
        state.box === null &&
        state.boxName === 'Éditions de mai 2020',
      JSON.stringify(state && { boxName: state.boxName, box: state.box }),
    );
    check('un compte a publié', state?.publishers === 1, String(state?.publishers));

    const made = await createEditionVignette(db, e1);
    check(
      'sa vignette créée, la boîte née',
      made.ok && made.value.boxCreated,
      JSON.stringify(made),
    );
    if (!made.ok) throw new Error(made.error);
    check(
      'boîte en brouillon : le geste ne compte aucune capsule de l’édition',
      made.value.granted === 0,
    );
    const box = made.value.seriesId;
    state = await loadEditionVignetteState(db, e1);
    check('boîte en brouillon : aucune capsule de l’édition encore', state?.capsules === 0);
    const v1 = await db
      .from('vignettes')
      .select('name, provenance, rarity')
      .eq('id', made.value.vignetteId)
      .single();
    check(
      'la case porte le titre et la date de l’édition',
      v1.data?.name === `Contrôle ${tag} du 4 mai` &&
        v1.data.provenance === 'Édition du lundi 4 mai' &&
        v1.data.rarity === 'common',
      JSON.stringify(v1.data),
    );
    check('elle est sa vignette', state?.current?.id === made.value.vignetteId);
    const twice = await createEditionVignette(db, e1);
    check('pas deux vignettes', !twice.ok && /déjà sa vignette/.test(twice.error));

    // La boîte renommée : une autre édition du mois la retrouve par ses vignettes.
    await db
      .from('vignette_series')
      .update({ name: `Mai ${tag}` })
      .eq('id', box);
    const made2 = await createEditionVignette(db, e2);
    check(
      'la deuxième édition du mois va dans la même boîte, même renommée',
      made2.ok && made2.value.seriesId === box && !made2.value.boxCreated,
      JSON.stringify(made2),
    );

    // Retirée, la case reste dans la boîte et redevient un choix.
    const removed = await setEditionVignette(db, e2, null);
    state = await loadEditionVignetteState(db, e2);
    check(
      'retirée : l’édition n’a plus de vignette, la case redevient un choix',
      removed.ok &&
        state?.current === null &&
        !!made2.ok &&
        state.choices.some((c) => c.vignettes.some((v) => v.id === made2.value.vignetteId)),
    );
    if (made2.ok) {
      const back = await setEditionVignette(db, e2, made2.value.vignetteId);
      check('choisie de nouveau', back.ok);
    }

    // La boîte sort : la capsule de la première arrive à celui qui l'a publiée.
    for (const id of [made.value.vignetteId, made2.ok ? made2.value.vignetteId : '']) {
      if (id) await complete(id);
    }
    const out = await setSeriesStatus(db, box, 'publish');
    check('la boîte publiée', out.ok, out.ok ? '' : out.error);
    const regranted = await setEditionVignette(db, e1, made.value.vignetteId);
    check(
      'rechoisie, elle donne sa capsule au compte qui a publié à temps',
      regranted.ok && regranted.value === 1,
      JSON.stringify(regranted),
    );
    state = await loadEditionVignetteState(db, e1);
    check('la fiche compte la capsule', state?.capsules === 1, String(state?.capsules));
    const capsules = await loadAccountCapsules(db, member);
    check(
      'la fiche du compte la montre',
      capsules.some(
        (c) =>
          c.origin === 'edition' &&
          c.editionId === e1 &&
          c.editionTitle === `Contrôle ${tag} du 4 mai`,
      ),
    );

    const closed = await createEditionVignette(db, e3);
    check(
      'boîte sortie : plus de case nouvelle',
      !closed.ok && /plus en brouillon/.test(closed.error),
      closed.ok ? 'acceptée' : closed.error,
    );

    // Une vignette qui a des exemplaires ne change plus d'édition.
    await db
      .from('vignette_copies')
      .insert({ vignette_id: made.value.vignetteId, user_id: member, source: 'gift' });
    const frozen = await setEditionVignette(db, e1, null);
    check(
      'avec des exemplaires, elle reste à son édition',
      !frozen.ok && /figée/.test(frozen.error),
      frozen.ok ? 'acceptée' : frozen.error,
    );
    const permanent = await setEditionVignette(
      db,
      e3,
      (await loadSeries(db, sid))?.vignettes[0]?.id ?? null,
    );
    check(
      'une vignette permanente ne devient pas celle d’une édition',
      !permanent.ok && /série d’édition|série d'édition/.test(permanent.error),
      permanent.ok ? 'acceptée' : permanent.error,
    );
    const inCapsules = await setSeriesInCapsules(db, box, true);
    check('une boîte d’éditions n’entre pas dans les capsules', !inCapsules.ok);
  }

  console.log('L’annonce d’une série (Expo simulé)');
  {
    const store = createSupabasePushStore(db);
    const sent: string[] = [];
    let n = 0;
    const sender: PushSender = {
      send: async (messages) => {
        sent.push(...messages.map((m) => m.to));
        return messages.map(() => ({ status: 'ok' as const, id: `c44-${tag}-${++n}` }));
      },
      receipts: async () => ({}),
    };
    const deps = { store, sender, now: () => new Date() };

    const token = `ExponentPushToken[c44-${tag}]`;
    const t = await db
      .from('push_tokens')
      .insert({ user_id: member, token, platform: 'ios', editorial: true });
    check('un appareil qui accepte les nouveautés', !t.error, t.error?.message ?? '');
    await db
      .from('user_telemetry')
      .upsert({ user_id: member, app_version: '2.0.0', platform: 'ios' });
    let audience = await seriesAudience(deps, new Date());
    check('une app 2.0.0 ne la reçoit pas', !audience.some((a) => a.token === token));
    await db.from('user_telemetry').update({ app_version: '2.5.0' }).eq('user_id', member);
    audience = await seriesAudience(deps, new Date());
    check(
      'une app 2.5.0 la reçoit',
      audience.some((a) => a.token === token),
    );

    await db.from('app_config').update({ collection_enabled: false }).eq('id', 1);
    const off = await announceSeries(sid, deps);
    check(
      'collection éteinte : refusée',
      off.state === 'refused' && off.reason === 'collection-off',
      JSON.stringify(off),
    );
    await db.from('app_config').update({ collection_enabled: true }).eq('id', 1);

    const res = await announceSeries(sid, deps);
    check(
      'annoncée, et l’appareil du membre parmi les destinataires',
      res.state === 'sent' && sent.includes(token),
      JSON.stringify(res),
    );
    const row = await db.from('vignette_series').select('announced_at').eq('id', sid).single();
    check('l’heure de l’annonce posée', !!row.data?.announced_at);
    const tickets = await db.from('push_tickets').select('kind').like('ticket_id', `c44-${tag}-%`);
    check(
      'ses tickets rangés sous la bonne sorte',
      (tickets.data ?? []).length > 0 &&
        (tickets.data ?? []).every((x) => x.kind === 'collection_series'),
      JSON.stringify(tickets.data ?? tickets.error),
    );
    const again = await announceSeries(sid, deps);
    check(
      'une seule fois',
      again.state === 'refused' && again.reason === 'already-announced',
      JSON.stringify(again),
    );
    await db.from('push_tickets').delete().like('ticket_id', `c44-${tag}-%`);
  }

  console.log('Le push d’un succès qui donne une capsule (lot 5, Expo simulé)');
  {
    const store = createSupabasePushStore(db);
    const bodies: string[] = [];
    let n = 0;
    const sender: PushSender = {
      send: async (messages) => {
        bodies.push(...messages.map((m) => m.body));
        return messages.map(() => ({ status: 'ok' as const, id: `c44a-${tag}-${++n}` }));
      },
      receipts: async () => ({}),
    };
    const deps = { store, sender, now: () => new Date() };
    const fan = await keptMember('fan');
    const token = `ExponentPushToken[c44a-${tag}]`;
    await db
      .from('push_tokens')
      .insert({ user_id: fan, token, platform: 'ios', achievements: true });
    await db.from('user_telemetry').upsert({ user_id: fan, app_version: '2.5.0', platform: 'ios' });
    const won = await db
      .from('account_achievements')
      .insert({ user_id: fan, key: 'first_follower', unlocked_at: new Date().toISOString() });
    check('le succès posé', !won.error, won.error?.message ?? '');

    let read = await store.achievement(fan, 'first_follower');
    check(
      'la base lui a donné sa capsule, lue par le push',
      read?.capsule === true,
      JSON.stringify(read),
    );
    let out = await notifyAchievement({ userId: fan, key: 'first_follower' }, deps);
    check(
      'app 2.5.0 : « Une capsule t’attend dans ta collection. »',
      out.state === 'sent' && bodies.at(-1) === 'Une capsule t’attend dans ta collection.',
      `${JSON.stringify(out)} ${bodies.at(-1)}`,
    );

    await db.from('user_telemetry').update({ app_version: '2.0.0' }).eq('user_id', fan);
    out = await notifyAchievement({ userId: fan, key: 'first_follower' }, deps);
    check(
      'app 2.0.0 : le texte du back-office',
      out.state === 'sent' && !!bodies.at(-1) && !/capsule/i.test(bodies.at(-1) ?? ''),
      bodies.at(-1),
    );

    await db.from('user_telemetry').update({ app_version: '2.5.0' }).eq('user_id', fan);
    await setCapsulesEnabled(db, false);
    read = await store.achievement(fan, 'first_follower');
    out = await notifyAchievement({ userId: fan, key: 'first_follower' }, deps);
    check(
      'capsules éteintes : pas de capsule annoncée',
      read?.capsule === false && out.state === 'sent' && !/capsule/i.test(bodies.at(-1) ?? ''),
      `${JSON.stringify(read)} ${bodies.at(-1)}`,
    );
    await setCapsulesEnabled(db, true);
    await db.from('push_tickets').delete().like('ticket_id', `c44a-${tag}-%`);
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
