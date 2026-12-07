/**
 * Vérifie la couche de données de la page « Succès (mobile) », chantier 42,
 * contre un Supabase mobile **local** migré.
 *
 * `src/lib/achievements.test.ts` couvre les fonctions pures. Ce script rejoue
 * les accès à la base de `src/lib/achievements.ts` : créer, modifier, activer
 * (l'accord à tous), désactiver, supprimer, réordonner, l'interrupteur. Il
 * écrit en base, donc **jamais contre la production** : il refuse toute cible
 * qui n'est pas `127.0.0.1`, et défait ce qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-achievements-bo.ts
 *
 * Sans `SUPABASE_WORKDIR`, la pile de `apps/mobile`.
 */
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import {
  activateAchievement,
  createAchievement,
  deactivateAchievement,
  deleteAchievement,
  loadAchievement,
  loadAchievements,
  loadAchievementsEnabled,
  reorderAchievement,
  setAchievementsEnabled,
  updateAchievement,
  type AchievementInput,
  type MobileClient,
} from '../src/lib/achievements';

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

const created: string[] = [];

const fiche = (over: Partial<AchievementInput> = {}): AchievementInput => ({
  counter: 'bentos_published',
  threshold: 2,
  title: 'Recette double',
  rule: 'Publie deux bentos.',
  reward: 'Deux bentos publiés.',
  tip: 'Une édition compte aussi.',
  pushTitle: 'Succès débloqué : Recette double',
  pushBody: 'Deux bentos publiés.',
  popy: 'malade',
  tint: 'wasabi',
  ...over,
});

async function holdersOf(key: string): Promise<number> {
  const { count } = await db
    .from('account_achievements')
    .select('key', { count: 'exact', head: true })
    .eq('key', key);
  return count ?? 0;
}

/** Les membres qui ont au moins `n` bentos publiés, comptés sans la base. */
async function membersWithBentos(n: number): Promise<number> {
  const { data: members } = await db.from('users').select('id').eq('kind', 'member');
  const ids = new Set((members ?? []).map((m) => m.id));
  const perUser = new Map<string, number>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db
      .from('bentos')
      .select('user_id')
      .not('published_at', 'is', null)
      .range(from, from + 999);
    for (const b of data ?? []) {
      if (ids.has(b.user_id)) perUser.set(b.user_id, (perUser.get(b.user_id) ?? 0) + 1);
    }
    if (!data || data.length < 1000) break;
  }
  return [...perUser.values()].filter((c) => c >= n).length;
}

async function cleanup() {
  for (const key of created) {
    await db.from('account_achievements').delete().eq('key', key);
    await db.from('achievements').delete().eq('key', key);
  }
  await setAchievementsEnabled(db, true);
}

async function main() {
  console.log(`Cible : ${URL_}`);

  console.log('La liste');
  const before = await loadAchievements(db);
  check(
    'les onze du 42, dans l’ordre',
    before.length >= 11 && before[0]?.key === 'first_bento',
    String(before.length),
  );
  const positions = before.map((r) => r.position);
  check(
    'triés par place',
    positions.every((p, i) => i === 0 || p >= (positions[i - 1] ?? 0)),
  );
  const firstBento = before.find((r) => r.key === 'first_bento');
  check(
    'le nombre de comptes de chacun',
    firstBento !== undefined && firstBento.holders === (await holdersOf('first_bento')),
    String(firstBento?.holders),
  );
  check('l’interrupteur allumé', await loadAchievementsEnabled(db));

  console.log('Créer');
  const made = await createAchievement(db, fiche());
  check(
    'créé, la clé tirée du titre',
    made.ok && made.value === 'recette_double',
    JSON.stringify(made),
  );
  if (!made.ok) throw new Error('création impossible');
  created.push(made.value);
  const row = await loadAchievement(db, made.value);
  check(
    'inactif, après les autres',
    row?.active === false && row.position > Math.max(...positions),
    JSON.stringify(row),
  );
  check('personne ne l’a', row?.holders === 0);
  const twin = await createAchievement(db, fiche({ threshold: 99 }));
  check(
    'même titre : une autre clé',
    twin.ok && twin.value === 'recette_double_2',
    JSON.stringify(twin),
  );
  if (twin.ok) created.push(twin.value);
  const bad = await createAchievement(db, fiche({ title: 'x'.repeat(25) }));
  check(
    'un titre trop long est refusé, rien n’est écrit',
    !bad.ok && created.length === 2,
    JSON.stringify(bad),
  );

  console.log('Modifier');
  const edit = await updateAchievement(
    db,
    made.value,
    fiche({ tip: 'Les éditions comptent.', threshold: 3 }),
  );
  check(
    'personne ne l’a : textes et seuil changent',
    edit.ok && edit.value.changed.includes('tip') && edit.value.changed.includes('threshold'),
    JSON.stringify(edit.ok ? edit.value.changed : edit),
  );
  const back = await updateAchievement(db, made.value, fiche());
  check(
    'revenu au seuil de 2',
    back.ok && (await loadAchievement(db, made.value))?.threshold === 2,
  );
  const same = await updateAchievement(db, made.value, fiche());
  check('rien de changé : aucune écriture', same.ok && same.value.changed.length === 0);

  console.log('Activer');
  const expected = await membersWithBentos(2);
  const activated = await activateAchievement(db, made.value);
  check(
    'accordé à ceux qui ont deux bentos, comptés à part',
    activated.ok && activated.value === expected && expected > 0,
    `${JSON.stringify(activated)} contre ${expected}`,
  );
  check('autant de lignes posées', (await holdersOf(made.value)) === expected);
  check('actif', (await loadAchievement(db, made.value))?.active === true);
  const again = await activateAchievement(db, made.value);
  check('déjà actif : refusé', !again.ok, JSON.stringify(again));

  console.log('Figé une fois obtenu');
  const frozen = await updateAchievement(db, made.value, fiche({ threshold: 5 }));
  check(
    'le seuil ne change plus',
    !frozen.ok && /ne changent plus/.test(frozen.error),
    JSON.stringify(frozen),
  );
  const counter = await updateAchievement(db, made.value, fiche({ counter: 'followers' }));
  check('le compteur non plus', !counter.ok);
  const direct = await db.from('achievements').update({ threshold: 7 }).eq('key', made.value);
  check(
    'la base le refuse aussi, sans passer par la page',
    direct.error !== null,
    direct.error?.message ?? '',
  );
  const texts = await updateAchievement(
    db,
    made.value,
    fiche({ title: 'Recette au carré', popy: 'gene' }),
  );
  check('les textes et la Popy restent libres', texts.ok);
  check(
    'nouveau titre, même clé',
    (await loadAchievement(db, made.value))?.title === 'Recette au carré',
  );

  console.log('Supprimer');
  const blockedActive = await deleteAchievement(db, made.value);
  check(
    'obtenu : il ne se supprime pas',
    !blockedActive.ok && /ne se supprime pas/.test(blockedActive.error),
  );
  if (twin.ok) {
    const draftDeleted = await deleteAchievement(db, twin.value);
    check(
      'un brouillon que personne n’a se supprime',
      draftDeleted.ok,
      JSON.stringify(draftDeleted),
    );
    check('disparu', (await loadAchievement(db, twin.value)) === null);
  }

  console.log('Désactiver');
  const holders = await holdersOf(made.value);
  const off = await deactivateAchievement(db, made.value);
  check(
    'désactivé, rend ceux qui le gardent',
    off.ok && off.value === holders,
    JSON.stringify(off),
  );
  check('personne ne le perd', (await holdersOf(made.value)) === holders);
  const offDelete = await deleteAchievement(db, made.value);
  check('inactif mais obtenu : toujours pas supprimable', !offDelete.ok);
  const { data: catalogue } = await db.rpc('achievement_catalogue');
  check(
    'au catalogue de l’app, puisque des comptes l’ont (D8)',
    (catalogue ?? []).some((c) => c.key === made.value && c.active === false),
  );

  console.log('L’ordre');
  const rows = await loadAchievements(db);
  const index = rows.findIndex((r) => r.key === made.value);
  const above = rows[index - 1]?.key;
  const moved = await reorderAchievement(db, made.value, 'up');
  const after = await loadAchievements(db);
  check(
    'monté d’un cran, à la place de son voisin',
    moved.ok &&
      after.findIndex((r) => r.key === made.value) === index - 1 &&
      after[index]?.key === above,
    JSON.stringify(moved),
  );
  const down = await reorderAchievement(db, made.value, 'down');
  check(
    'redescendu',
    down.ok && (await loadAchievements(db)).findIndex((r) => r.key === made.value) === index,
  );
  const last = await loadAchievements(db);
  const lastKey = last[last.length - 1]?.key ?? '';
  const none = await reorderAchievement(db, lastKey, 'down');
  check('le dernier ne descend pas', none.ok && none.value === 0);

  console.log('L’interrupteur');
  check(
    'éteint',
    (await setAchievementsEnabled(db, false)).ok && !(await loadAchievementsEnabled(db)),
  );
  const { data: hidden } = await db.rpc('achievement_catalogue');
  check('le catalogue de l’app est vide', (hidden ?? []).length === 0);
  check(
    'rallumé',
    (await setAchievementsEnabled(db, true)).ok && (await loadAchievementsEnabled(db)),
  );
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
