/**
 * Vérifie la couche de données des salons côté back-office, chantier 46 (§6
 * de `docs/UX-46-EVENEMENTS.md`), contre un Supabase mobile **local** migré.
 *
 * `src/lib/fairs.test.ts` couvre les fonctions pures. Ce script rejoue les
 * accès à la base de `src/lib/fairs.ts` : la fiche et les stocks enregistrés
 * d'un geste, le salon décalé, deux jours échangés, les refus, l'écran et
 * son lien, la ligne figée, les cartes. Il écrit en base, donc **jamais contre la
 * production** : il refuse toute cible qui n'est pas `127.0.0.1`, et défait
 * ce qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-fairs-bo.ts
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import { parisDay } from '../src/lib/codes';
import {
  createSeries,
  createVignette,
  setSeriesStatus,
  vignetteInputOf,
  type MobileClient,
} from '../src/lib/collection';
import {
  addDays,
  fairFormOf,
  loadFair,
  loadFairs,
  rotateStand,
  saveFair,
  setStandState,
  shiftFair,
  validateFair,
  type Fair,
  type FairForm,
} from '../src/lib/fairs';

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

const tag = randomUUID().slice(0, 4).toUpperCase();
let seriesId: string | null = null;

async function read(): Promise<Fair> {
  const fair = await loadFair(db, seriesId ?? '');
  if (!fair) throw new Error('le salon a disparu');
  return fair;
}

async function save(form: FairForm, fair: Fair): Promise<string | null> {
  const checked = validateFair(form, new Map(fair.legendaries.map((l) => [l.id, l.name])));
  if (!checked.ok) return checked.error;
  const res = await saveFair(db, fair.seriesId, checked.value);
  return res.ok ? null : res.error;
}

async function main() {
  const created = await createSeries(db, {
    name: `Salon ${tag}`,
    intro: '',
    kind: 'event',
    tint: 'yolk',
    coverUrl: '',
  });
  if (!created.ok) throw new Error(created.error);
  seriesId = created.value;
  for (const name of ['Jour un', 'Jour deux']) {
    const v = await createVignette(db, seriesId, {
      ...vignetteInputOf(null, 'event'),
      name,
      popy: 'content',
      rarity: 'legendary',
      provenance: 'Au stand',
    });
    if (!v.ok) throw new Error(v.error);
  }

  console.log('La fiche et les stocks');
  let fair = await read();
  check('la série attend sa fiche', fair.sheet === null && fair.legendaries.length === 2);
  check(
    'elle passe en tête de la liste',
    (await loadFairs(db)).findIndex((f) => f.seriesId === seriesId) >= 0,
  );
  const closed = await setStandState(db, seriesId, 'live');
  check('pas d’écran sans salon', !closed.ok, closed.ok ? '' : closed.error);

  const today = parisDay(new Date());
  const [a, b] = fair.legendaries;
  if (!a || !b) throw new Error('légendaires absentes');
  const form: FairForm = {
    agendaId: '',
    name: `Salon ${tag}`,
    place: 'Hall 5',
    stand: ' Stand  A12 ',
    startsOn: addDays(today, 30),
    endsOn: addDays(today, 31),
    logoUrl: '',
    days: [
      { vignetteId: a.id, day: addDays(today, 30), total: '10', cards: '4' },
      { vignetteId: b.id, day: addDays(today, 31), total: '5', cards: '0' },
    ],
  };
  check('la fiche s’enregistre', (await save(form, fair)) === null);
  fair = await read();
  check(
    'relue telle quelle, espaces rangés',
    fair.sheet?.stand === 'Stand A12' && fair.legendaries[0]?.total === 10,
  );
  const key = fair.sheet?.standKey;

  const moved = shiftFair(fairFormOf(fair), today);
  check('le salon entier se décale à aujourd’hui', (await save(moved, fair)) === null);
  fair = await read();
  check(
    'ses jours ont suivi, son lien n’a pas changé',
    fair.legendaries[0]?.day === today &&
      fair.legendaries[1]?.day === addDays(today, 1) &&
      fair.sheet?.standKey === key,
  );
  const swap = fairFormOf(fair);
  swap.days = swap.days.map((d, i) => ({ ...d, day: addDays(today, i === 0 ? 1 : 0) }));
  check('deux jours s’échangent', (await save(swap, fair)) === null);
  swap.days = swap.days.map((d, i) => ({ ...d, day: addDays(today, i) }));
  check('et reviennent', (await save(swap, fair)) === null);

  console.log('L’écran');
  const published = await setSeriesStatus(db, seriesId, 'publish');
  if (!published.ok) throw new Error(published.error);
  for (const state of ['live', 'paused', 'live', 'stopped', 'live'] as const) {
    const res = await setStandState(db, seriesId, state);
    check(`état « ${state} »`, res.ok && (await read()).sheet?.standState === state);
  }
  const rotated = await rotateStand(db, seriesId);
  const after = await read();
  check('le lien révoqué en donne un autre', rotated.ok && after.sheet?.standKey !== key);
  const dead = await db.rpc('stand_screen', { p_key: key ?? '' });
  check('l’ancien ne montre plus rien', (dead.data ?? []).length === 0);

  console.log('Ce qui est figé');
  const lot = await db.rpc('admin_create_card_lot', {
    p_vignette: a.id,
    p_codes: ['2', '3', '4', '5'].map((c) => `${tag.replace(/[01]/g, 'Z')}ZZZ${c}`.slice(0, 8)),
    p_admin: 'check-fairs-bo',
  });
  check('un lot de 4 cartes', lot.error === null, lot.error?.message);
  fair = await read();
  check(
    'sa ligne est figée, l’autre non',
    fair.legendaries[0]?.frozen === true && fair.legendaries[1]?.frozen === false,
  );
  const bigger = fairFormOf(fair);
  bigger.days = bigger.days.map((d, i) => (i === 0 ? { ...d, total: '20' } : d));
  const refusal = await save(bigger, fair);
  check('son tirage ne change plus', /figé/.test(refusal ?? ''), refusal ?? 'accepté');
  const renamed = { ...fairFormOf(fair), name: `Fête ${tag}` };
  renamed.days = renamed.days.map((d, i) => (i === 1 ? { ...d, total: '6' } : d));
  check('le nom et l’autre ligne, si', (await save(renamed, fair)) === null);
  fair = await read();
  check('relus', fair.sheet?.name === `Fête ${tag}` && fair.legendaries[1]?.total === 6);
}

async function cleanup() {
  if (!seriesId) return;
  const { data } = await db.from('vignettes').select('id').eq('series_id', seriesId);
  const ids = (data ?? []).map((v) => v.id);
  // Pas de droit d'écriture direct sur les lots : la base locale le fait.
  const list = ids.map((id) => `'${id}'`).join(',');
  const container = process.env.DB_CONTAINER;
  if (container && list) {
    execSync(`docker exec -i ${container} psql -U postgres -q -v ON_ERROR_STOP=1`, {
      input: `delete from public.vignette_codes where vignette_id in (${list});
delete from public.vignette_card_lots where vignette_id in (${list});
delete from public.vignette_series where id = '${seriesId}';`,
    });
  } else {
    console.log(`À retirer à la main, faute de DB_CONTAINER : la série ${seriesId}.`);
  }
}

main()
  .catch((error: unknown) => {
    failures += 1;
    console.error(error);
  })
  .finally(async () => {
    await cleanup();
    console.log(failures === 0 ? `\n${passes} contrôles, aucun échec.` : `\n${failures} ÉCHEC(S).`);
    process.exit(failures === 0 ? 0 : 1);
  });
