/**
 * Vérifie les lectures des succès de l'app, chantier 42 (lot 3, §8.1 de
 * `docs/UX-42-SUCCES-VISIBLES.md`), contre un Supabase mobile **local** migré.
 *
 * Ce sont les fonctions de l'app qui partent, pas des requêtes recopiées :
 * `fetchAchievementCatalogue`, `fetchAchievements`, `fetchAchievementProgress`
 * et `selectDeviceSettings`, avec un vrai `supabase-js`, puis le modèle pur
 * (`achievementViews`, « N sur M », le lecteur d'écran) sur ce qu'elles
 * rendent. Les tests couvrent le reste contre un bouchon ; ici, ce que le
 * bouchon ne sait pas : que la base rend bien ce que l'app attend, droits
 * compris, et les vrais codes d'erreur du repli (D12).
 *
 * Il crée un compte de test (connexion anonyme, profil, deux bentos, un
 * appareil) et le retire à la fin : **jamais contre la production**, il
 * refuse toute cible qui n'est pas `127.0.0.1`.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-achievements-app.ts
 */
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import {
  fetchAchievementCatalogue,
  fetchAchievementProgress,
  fetchAchievements,
  isMissingFunction,
} from '../src/lib/achievement-actions';
import {
  achievementAccessibilityLabel,
  achievementTally,
  achievementViews,
  tallyLabel,
} from '../src/lib/achievements';
import { pushTargetFromData } from '../src/lib/push';
import { selectDeviceSettings } from '../src/lib/push-settings';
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

const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} as never },
};
const client = () => createClient<Database>(TARGET, ANON, OPTIONS);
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
const tokens: string[] = [];

async function main() {
  console.log(`Cible : ${TARGET}`);
  const web = client();

  console.log('Le catalogue');
  const catalogue = await fetchAchievementCatalogue(web);
  const { data: table } = await admin.from('achievements').select('key, counter, active, position').order('position');
  const { data: owned } = await admin.from('account_achievements').select('key');
  const ownedKeys = new Set((owned ?? []).map((r) => r.key));
  // Le 43 cache les succès de la collection tant qu'elle est éteinte (D11),
  // ce qui est le cas d'une pile neuve.
  const { data: config } = await admin.from('app_config').select('collection_enabled').eq('id', 1).single();
  const collectionOpen = config?.collection_enabled === true;
  const expected = (table ?? [])
    .filter((a) => a.active || ownedKeys.has(a.key))
    .filter((a) => collectionOpen || !['distinct_vignettes', 'complete_boxes', 'trades'].includes(a.counter))
    .map((a) => a.key);
  check('lu en base, sans repli', catalogue.source === 'base');
  check(
    'les mêmes succès que la table, dans le même ordre, aucun sauté',
    JSON.stringify(catalogue.items.map((a) => a.key)) === JSON.stringify(expected),
    `${catalogue.items.length} contre ${expected.length}`,
  );
  check(
    'chaque compteur connu de cette version',
    catalogue.items.every((a) => a.counter !== null),
  );
  check(
    'les textes du push ne sortent pas',
    catalogue.items.every((a) => !('push_title' in a) && !('push_body' in a)),
  );

  console.log('Son profil, sa progression (b01)');
  const me = client();
  const { data: auth, error: authError } = await me.auth.signInAnonymously();
  if (authError || !auth.user) throw new Error(`connexion anonyme : ${authError?.message}`);
  const myId = auth.user.id;
  createdUsers.push(myId);
  const pseudo = `c42app${tag}`;
  const profile = await admin
    .from('users')
    .insert({ id: myId, pseudo, terms_accepted_at: new Date().toISOString() });
  if (profile.error) throw new Error(`profil : ${profile.error.message}`);
  for (const [slug, primary] of [
    ['premier', true],
    ['second', false],
  ] as const) {
    // `slug` et `is_primary` manquent volontairement au type d'insertion
    // (droits colonne du client) ; la clé service-role n'y est pas soumise,
    // comme au back-office.
    const row = { user_id: myId, slug, is_primary: primary, published_at: new Date().toISOString() };
    const res = await admin.from('bentos').insert(row as Database['public']['Tables']['bentos']['Insert']);
    if (res.error) throw new Error(`bento : ${res.error.message}`);
  }
  const progress = await fetchAchievementProgress(me);
  const value = (counter: string) => progress?.find((p) => p.counter === counter)?.value;
  check('deux bentos publiés', value('bentos_published') === 2, JSON.stringify(progress));
  check('ancienneté du jour : zéro', value('account_days') === 0);
  check('aucune ligne pour un compteur sans évènement', value('comments') === undefined);
  // Sans session, la base refuse : l'app ne l'appelle qu'avec la sienne
  // (`useAchievementProgress`), et personne ne lit celle d'un autre (D21 de la roadmap).
  const anonProgress = await fetchAchievementProgress(web).then(
    () => 'rendue',
    (e: Error) => e.message,
  );
  check('sans session : refusée', /permission denied/.test(anonProgress), anonProgress);

  const mine = await fetchAchievements(web, myId);
  const myViews = achievementViews({ catalogue, unlocked: mine, progress, isOwn: true });
  const firstBento = myViews.find((v) => v.key === 'first_bento');
  const threeBentos = myViews.find((v) => v.key === 'three_bentos');
  check('Premier bento posé par la publication, en tête', myViews[0]?.key === 'first_bento' && firstBento?.unlockedAt !== null);
  check('tous les actifs montrés', myViews.length === catalogue.items.filter((a) => a.active || mine.some((m) => m.key === a.key)).length);
  check(
    '« Trois bentos, à débloquer, 2 sur 3 bentos »',
    threeBentos !== undefined && achievementAccessibilityLabel(threeBentos) === 'Trois bentos, à débloquer, 2 sur 3 bentos',
    threeBentos ? achievementAccessibilityLabel(threeBentos) : '',
  );
  const ancien = myViews.find((v) => v.key === 'one_year');
  check(
    '« Ancien, à débloquer, 0 sur 365 jours »',
    ancien !== undefined && achievementAccessibilityLabel(ancien) === 'Ancien, à débloquer, 0 sur 365 jours',
  );

  // Après b01 : sur une pile neuve, le compte de test est alors le seul à
  // avoir des succès (recette du lot 6 du 43).
  console.log('Le profil d’un autre (b04)');
  const { data: holders } = await admin.from('account_achievements').select('user_id');
  const perUser = new Map<string, number>();
  for (const r of holders ?? []) perUser.set(r.user_id, (perUser.get(r.user_id) ?? 0) + 1);
  const [richest] = [...perUser.entries()].sort((a, b) => b[1] - a[1]);
  if (!richest) throw new Error('aucun compte n’a de succès sur cette pile');
  const [otherId, otherCount] = richest;
  const rows = await fetchAchievements(web, otherId);
  const views = achievementViews({ catalogue, unlocked: rows, isOwn: false });
  check('ses obtenus seuls', views.length === otherCount && views.every((v) => v.unlockedAt !== null), `${views.length}`);
  check('sans progression', views.every((v) => v.value === null));
  const tally = achievementTally(catalogue, rows);
  check(
    '« N sur M » : ses obtenus sur les actifs plus ses inactifs',
    tally !== null && tally.unlocked === otherCount && tally.total === catalogue.items.filter((a) => a.active).length + views.filter((v) => !v.active).length,
    tally ? tallyLabel(tally) : 'null',
  );

  console.log('Les réglages de l’appareil (D2)');
  const token = `ExponentPushToken[c42app${tag}]`;
  tokens.push(token);
  const registered = await me.rpc('register_push_token', { p_token: token, p_platform: 'ios' });
  check('appareil enregistré', registered.error === null, registered.error?.message ?? '');
  const before = await selectDeviceSettings(me, token);
  check('« Succès » allumé d’office', before?.achievements === true, JSON.stringify(before));
  const written = await me.from('push_tokens').update({ achievements: false }).eq('token', token).select('id');
  check('il se coupe, sur son appareil', written.error === null && (written.data?.length ?? 0) === 1, written.error?.message ?? '');
  const after = await selectDeviceSettings(me, token);
  check('relu coupé, les six autres inchangés', after?.achievements === false && after.transactional === true);
  const stranger = await selectDeviceSettings(web, token).then(
    (row) => (row === null ? 'rien' : 'lu'),
    (e: { code?: string }) => e.code ?? 'erreur',
  );
  check('sans session, la table est refusée', stranger === '42501', stranger);

  console.log('Les vrais codes du repli (D12)');
  const missingFn = await me.rpc('fonction_absente' as never);
  check('fonction absente : reconnue', isMissingFunction(missingFn.error), missingFn.error?.code ?? '');
  const missingCol = await me
    .from('push_tokens')
    .select('transactional, colonne_absente' as never)
    .eq('token', token)
    .maybeSingle();
  check('colonne absente : 42703', missingCol.error?.code === '42703', missingCol.error?.code ?? '');

  console.log('Le push d’un succès (§7.2)');
  check(
    'les données du back-office mènent au succès',
    JSON.stringify(pushTargetFromData({ type: 'achievement', key: 'three_bentos' })) ===
      JSON.stringify({ kind: 'achievement', key: 'three_bentos' }),
  );
}

async function cleanup() {
  if (tokens.length > 0) await admin.from('push_tokens').delete().in('token', tokens);
  for (const id of createdUsers) {
    await admin.from('users').delete().eq('id', id);
    await admin.auth.admin.deleteUser(id);
  }
  if (createdUsers.length > 0) await admin.from('user_deletions').delete().in('deleted_user_id', createdUsers);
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
