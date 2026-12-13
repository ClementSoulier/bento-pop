/**
 * Vérifie la couche de données des codes côté back-office, chantier 45 (§7 de
 * `docs/UX-45-CODES.md`), contre un Supabase mobile **local** migré.
 *
 * `src/lib/codes.test.ts` couvre les fonctions pures. Ce script rejoue les
 * accès à la base de `src/lib/codes.ts` : l'interrupteur, l'empreinte d'un mot
 * et la fin par défaut comparées à celles de la base, les cases d'épisode à
 * choisir, la création d'un code et ses refus, les mots servis, le suivi, les
 * codes d'un compte, les changements selon l'état, la coupure, les essais
 * ratés. Il écrit en base, donc **jamais contre la production** : il refuse
 * toute cible qui n'est pas `127.0.0.1`, et défait ce qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-codes-bo.ts
 *
 * Sans `SUPABASE_WORKDIR`, la pile de `apps/mobile`.
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import {
  CODES_NOT_MIGRATED,
  availableWords,
  checkCodeWord,
  codeHash,
  codeWordOf,
  codeWordProblem,
  codesError,
  createEpisodeCode,
  cutCode,
  defaultCodeEnd,
  defaultLastDay,
  loadAccountCodes,
  loadCodeAttempts,
  loadCodesByEpisode,
  loadCodesEnabled,
  loadEpisodeCases,
  loadEpisodeCode,
  loadEpisodeCodes,
  parisInputOf,
  setCodesEnabled,
  updateEpisodeCode,
  validateEpisodeCode,
  wordsTaken,
  type EpisodeCodeValues,
  type SiteEpisode,
} from '../src/lib/codes';
import {
  createSeries,
  createVignette,
  loadCollectionEnabled,
  setSeriesStatus,
  vignetteInputOf,
  type MobileClient,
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

const tag = randomUUID().slice(0, 6).toUpperCase();
const seriesIds: string[] = [];
const userIds: string[] = [];
const authIds: string[] = [];
const codeIds: string[] = [];
let before: { collection: boolean; codes: boolean } | null = null;

/** Un compte avec une adresse ; gardé s'il a aussi un profil de membre. */
async function account(name: string, withProfile: boolean): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email: `c45bo-${name}-${tag.toLowerCase()}@recette.test`,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`compte ${name} : ${error?.message}`);
  authIds.push(data.user.id);
  if (withProfile) {
    const res = await db.from('users').insert({
      id: data.user.id,
      pseudo: `c45bo${name}${tag}`.toLowerCase().slice(0, 20),
      terms_accepted_at: new Date().toISOString(),
    });
    if (res.error) throw new Error(`profil ${name} : ${res.error.message}`);
    userIds.push(data.user.id);
  }
  return data.user.id;
}

/** Une série et ses cases ; publiée si demandé. Rend les identifiants des cases. */
async function series(
  name: string,
  kind: 'episode' | 'permanent',
  cases: { name: string; provenance: string }[],
  publish: boolean,
): Promise<string[]> {
  const created = await createSeries(db, {
    name: `${name} ${tag}`,
    intro: '',
    kind,
    tint: 'shiso',
    coverUrl: '',
  });
  if (!created.ok) throw new Error(created.error);
  seriesIds.push(created.value);
  const ids: string[] = [];
  for (const c of cases) {
    const v = await createVignette(db, created.value, {
      ...vignetteInputOf(null, kind),
      name: c.name,
      popy: 'content',
      provenance: c.provenance,
    });
    if (!v.ok) throw new Error(v.error);
    ids.push(v.value.id);
  }
  if (publish) {
    const pub = await setSeriesStatus(db, created.value, 'publish');
    if (!pub.ok) throw new Error(pub.error);
  }
  return ids;
}

/** Ce que la base répond quand l'app utilise un code, au nom d'un compte. */
async function attempt(uid: string, code: string): Promise<Record<string, unknown>> {
  const { data, error } = await db.rpc(
    'vignette_code_attempt' as never,
    { p_uid: uid, p_code: code, p_use: true } as never,
  );
  if (error) throw new Error(`usage de ${code} : ${error.message}`);
  return data as Record<string, unknown>;
}

async function provenance(vignetteId: string): Promise<string | null> {
  const { data } = await db.from('vignettes').select('provenance').eq('id', vignetteId).single();
  return data?.provenance ?? null;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Un code d'épisode tel que le formulaire le donnerait, ouvert à `opensIn` de maintenant. */
function values(word: string, vignetteId: string, opensIn: number): EpisodeCodeValues {
  const opensAt = new Date(Date.now() + opensIn);
  const checked = validateEpisodeCode(
    {
      episodeId: randomUUID(),
      word,
      vignetteId,
      opening: parisInputOf(opensAt),
      lastDay: defaultLastDay(opensAt),
    },
    new Date(),
  );
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
}

const episode = (number: number | null): SiteEpisode => ({
  id: randomUUID(),
  season: 2,
  number,
  title: `Contrôle ${tag} ${number ?? 'sans numéro'}`,
});

async function create(
  v: EpisodeCodeValues,
  ep: SiteEpisode,
): Promise<{ ok: true; value: string } | { ok: false; error: string }> {
  const res = await createEpisodeCode(db, v, ep, 'check-codes-bo');
  if (res.ok) codeIds.push(res.value);
  return res;
}

async function cleanup() {
  // Les usages d'abord (ils retiennent leur code), puis les codes (ils
  // retiennent leur vignette), les profils et leurs exemplaires, les comptes,
  // enfin les séries.
  if (codeIds.length > 0) {
    await db.from('vignette_code_claims').delete().in('code_id', codeIds);
    await db.from('vignette_codes').delete().in('id', codeIds);
  }
  if (userIds.length > 0) await db.from('users').delete().in('id', userIds);
  for (const id of authIds) await db.auth.admin.deleteUser(id);
  if (seriesIds.length > 0) await db.from('vignette_series').delete().in('id', seriesIds);
  if (before) {
    await db
      .from('app_config')
      .update({ collection_enabled: before.collection, codes_enabled: before.codes })
      .eq('id', 1);
  }
}

async function main() {
  console.log(`Cible : ${URL_}`);
  before = {
    collection: await loadCollectionEnabled(db),
    codes: await loadCodesEnabled(db),
  };
  await db.from('app_config').update({ collection_enabled: true }).eq('id', 1);

  console.log('L’interrupteur');
  {
    let res = await setCodesEnabled(db, false);
    check('éteint', res.ok && (await loadCodesEnabled(db)) === false);
    res = await setCodesEnabled(db, true);
    check('rallumé', res.ok && (await loadCodesEnabled(db)) === true);
  }

  console.log('Le mot et la fenêtre, comme la base');
  {
    const words = ['mochi', 'M0CH1', 'k7mx-2qpa', 'LOL', 'crêpe', 'Ra Mu-Ne'];
    const mismatches: string[] = [];
    for (const w of words) {
      const { data } = await db.rpc('guest_code_hash' as never, { p_code: w } as never);
      if ((data as unknown as string) !== (await codeHash(w))) mismatches.push(w);
    }
    check(
      'l’empreinte d’un mot est celle de guest_code_hash',
      mismatches.length === 0,
      mismatches.join(', '),
    );

    const typed = ['ramune', ' ra-mu ne ', 'abc', 'crêpe', 'A'.repeat(13), 'K7MX2QPA', 'mo_chi'];
    const wrong: string[] = [];
    for (const w of typed) {
      const { data } = await db.rpc('episode_code_word', { p_word: w });
      const ours = codeWordProblem(w) === null ? codeWordOf(w) : null;
      if ((data ?? null) !== ours) wrong.push(`${w} → ${String(data)} / ${String(ours)}`);
    }
    check(
      'un mot accepté ou refusé comme episode_code_word',
      wrong.length === 0,
      wrong.join(' ; '),
    );

    const instants = [
      '2027-01-14T17:00:00Z',
      '2027-01-13T23:30:00Z',
      '2026-03-26T09:00:00Z',
      '2026-10-22T21:59:00Z',
      '2026-10-22T22:00:00Z',
      '2026-12-28T10:00:00Z',
      '2027-03-27T23:00:00Z',
    ];
    const ends: string[] = [];
    for (const at of instants) {
      const { data } = await db.rpc('episode_code_default_end', { p_opens_at: at });
      const sql = new Date(data as string).toISOString();
      const ours = defaultCodeEnd(new Date(at)).toISOString();
      if (sql !== ours) ends.push(`${at} : ${sql} / ${ours}`);
    }
    check(
      'la fin par défaut est celle de episode_code_default_end, été et hiver',
      ends.length === 0,
      ends.join(' ; '),
    );
  }

  const [e1, e2, e3] = await series(
    'Répliques',
    'episode',
    [
      { name: 'Première', provenance: '' },
      { name: 'Deuxième', provenance: 'Déjà dite' },
      { name: 'Troisième', provenance: '' },
    ],
    true,
  );
  const [d1] = await series('Brouillon', 'episode', [{ name: 'À venir', provenance: '' }], false);
  const [p1] = await series('Permanente', 'permanent', [{ name: 'Fixe', provenance: 'x' }], true);
  if (!e1 || !e2 || !e3 || !d1 || !p1) throw new Error('cases manquantes');

  console.log('Les cases à choisir');
  {
    const cases = await loadEpisodeCases(db);
    const mine = cases.filter((s) => seriesIds.includes(s.seriesId));
    check(
      'les séries d’épisode seules, avec leurs cases',
      mine.length === 2 && mine.every((s) => s.cases.length > 0),
      mine.map((s) => s.seriesName).join(', '),
    );
    const draft = mine.find((s) => s.cases.some((c) => c.vignette.id === d1));
    check(
      'la série en brouillon le dit',
      draft?.released === false && draft.statusLabel === 'Brouillon',
      JSON.stringify(draft && { released: draft.released, label: draft.statusLabel }),
    );
    check(
      'aucune case n’a encore de code',
      mine.every((s) => s.cases.every((c) => c.liveWord === null)),
    );
  }

  const W1 = `MOCHI${tag}`;
  const W1bis = `m0ch1-${tag.toLowerCase()}`;
  const W2 = `RAMUNE${tag}`;
  const W2b = `DANGO${tag}`;
  const W3 = `YUZU${tag}`;
  const W4 = `UMAMI${tag}`;
  const ep1 = episode(900);
  const ep2 = episode(901);
  const ep3 = episode(null);

  console.log('Créer un code et ses refus');
  let c1 = '';
  let c2 = '';
  let c3 = '';
  {
    const words = await availableWords(db);
    check(
      'des mots proposés, tous valides',
      words.length > 0 && words.every((w) => codeWordProblem(w) === null),
    );
    check('le mot n’a pas encore servi', !(await wordsTaken(db, [W1])).has(W1));

    const res = await create(values(W1, e1, -HOUR), ep1);
    check('créé, ouvert depuis une heure', res.ok, res.ok ? '' : res.error);
    c1 = res.ok ? res.value : '';
    check(
      'la provenance vide se remplit',
      (await provenance(e1)) === "Code de l'épisode 900, saison 2",
    );

    const taken = await wordsTaken(db, [W1, W1bis]);
    check('servi, même tapé autrement (o et 0, i et 1)', taken.has(W1) && taken.has(W1bis));
    const typed = await checkCodeWord(db, W1bis);
    check('le mot tapé autrement se dit déjà servi', typed.taken && typed.problem === null);
    const accent = await checkCodeWord(db, 'crêpes');
    check(
      'un accent : la forme sans accent proposée',
      accent.problem === 'Pas d’accent dans un code : « CREPES » ?',
    );

    const again = await create(values(W1bis, e2, -HOUR), ep2);
    check(
      'un mot servi : refusé',
      !again.ok && again.error === 'Ce mot a déjà servi.',
      again.ok ? 'accepté' : again.error,
    );
    const sameCase = await create(values(`AUTRE${tag}`, e1, -HOUR), ep2);
    check(
      'une vignette qui a son code : refusée',
      !sameCase.ok && sameCase.error === 'Cette vignette a déjà son code.',
      sameCase.ok ? 'acceptée' : sameCase.error,
    );
    const sameEpisode = await create(values(`AUTRE${tag}`, e2, -HOUR), ep1);
    check(
      'un épisode qui a son code : refusé',
      !sameEpisode.ok && sameEpisode.error === 'Cet épisode a déjà son code.',
      sameEpisode.ok ? 'accepté' : sameEpisode.error,
    );
    const permanent = await create(values(`AUTRE${tag}`, p1, -HOUR), ep2);
    check(
      'une vignette d’une série permanente : refusée',
      !permanent.ok && /série d’épisode|série d'épisode/.test(permanent.error),
      permanent.ok ? 'acceptée' : permanent.error,
    );

    const r2 = await create(values(W2, e2, 2 * DAY), ep2);
    check('un second, à venir', r2.ok, r2.ok ? '' : r2.error);
    c2 = r2.ok ? r2.value : '';
    check('une provenance écrite reste', (await provenance(e2)) === 'Déjà dite');

    const r3 = await create(values(W3, d1, -HOUR), ep3);
    check('un troisième sur la série en brouillon', r3.ok, r3.ok ? '' : r3.error);
    c3 = r3.ok ? r3.value : '';
    check('sans numéro : « Code d’un épisode »', (await provenance(d1)) === "Code d'un épisode");

    const cases = await loadEpisodeCases(db);
    const e1case = cases.flatMap((s) => s.cases).find((c) => c.vignette.id === e1);
    check('la case a désormais son code', e1case?.liveWord === W1, String(e1case?.liveWord));
  }

  console.log('Le suivi');
  {
    const codes = (await loadEpisodeCodes(db)).filter((c) => codeIds.includes(c.id));
    check(
      'les trois, le plus récent d’abord',
      codes.map((c) => c.id).join() === [c3, c2, c1].join(),
    );
    const byId = new Map(codes.map((c) => [c.id, c]));
    check(
      'leur état : ouvert, à venir, ouvert',
      byId.get(c1)?.state === 'open' &&
        byId.get(c2)?.state === 'upcoming' &&
        byId.get(c3)?.state === 'open',
    );
    const one = byId.get(c1);
    check(
      'l’épisode recopié et la vignette au cadre',
      one?.episodeSeason === 2 &&
        one.episodeNumber === 900 &&
        one.episodeTitle === ep1.title &&
        one.vignette?.name === 'Première' &&
        one.vignette.number === 1 &&
        one.vignette.seriesSize === 3 &&
        one.vignette.released &&
        one.vignette.core.name === 'Première',
      JSON.stringify(one?.vignette && { ...one.vignette, core: undefined }),
    );
    check(
      'la série en brouillon se voit',
      byId.get(c3)?.vignette?.released === false && byId.get(c3)?.episodeNumber === null,
    );
    check('personne encore', one?.used === 0 && one.waiting === 0 && one.firstUsedAt === null);
    const byEpisode = await loadCodesByEpisode(db);
    check(
      'le code de chaque épisode',
      byEpisode.get(ep1.id)?.id === c1 && byEpisode.get(ep2.id)?.id === c2,
    );
  }

  console.log('Les usages et la fiche d’un compte');
  const kept = await account('garde', true);
  const loose = await account('pasgarde', false);
  {
    const failedBefore = (await loadCodeAttempts(db)).failedLastDay;
    const a = await attempt(kept, W1bis);
    check('un compte gardé : la vignette ajoutée', a.result === 'added', JSON.stringify(a));
    const b = await attempt(loose, W1.toLowerCase());
    check('un compte pas gardé : mise de côté', b.result === 'set_aside', JSON.stringify(b));
    const draft = await attempt(kept, W3);
    check(
      'série pas sortie : comme un mot inconnu',
      draft.error === 'unknown',
      JSON.stringify(draft),
    );
    await attempt(kept, `INCONNU${tag}`);
    await attempt(kept, `INCONNU${tag}`);

    const one = await loadEpisodeCode(db, c1);
    check(
      'le suivi : un compte, un mis de côté, premier et dernier usage',
      one?.used === 1 && one.waiting === 1 && one.firstUsedAt !== null && one.lastUsedAt !== null,
      JSON.stringify(one && { used: one.used, waiting: one.waiting }),
    );
    const attempts = await loadCodeAttempts(db);
    check(
      'les ratés de la journée : les deux mots inconnus, pas la série pas sortie',
      attempts.failedLastDay - failedBefore === 2,
      `${failedBefore} → ${attempts.failedLastDay}`,
    );

    const mine = await loadAccountCodes(db, kept);
    check(
      'ses codes : le mot, l’épisode, la vignette, remise',
      mine.length === 1 &&
        mine[0]?.word === W1 &&
        mine[0].episodeSeason === 2 &&
        mine[0].episodeNumber === 900 &&
        mine[0].vignette?.name === 'Première' &&
        mine[0].deliveredAt !== null &&
        !mine[0].revoked,
      JSON.stringify(mine),
    );
    const waiting = await loadAccountCodes(db, loose);
    check(
      'mis de côté : en attente d’un compte gardé',
      waiting.length === 1 && waiting[0]?.deliveredAt === null,
      JSON.stringify(waiting),
    );
    const copy = await db
      .from('vignette_code_claims')
      .select('copy_id')
      .eq('user_id', kept)
      .single();
    if (copy.data?.copy_id) {
      await db
        .from('vignette_copies')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', copy.data.copy_id);
    }
    const revoked = await loadAccountCodes(db, kept);
    check('un exemplaire retiré se dit', revoked[0]?.revoked === true, JSON.stringify(revoked[0]));
  }

  console.log('Changer un code');
  {
    let code = await loadEpisodeCode(db, c2);
    if (!code) throw new Error('code 2 introuvable');
    const nothing = await updateEpisodeCode(db, code, {
      word: code.word.toLowerCase(),
      vignetteId: e2,
      opensAt: new Date(code.opensAt),
      endsAt: new Date(code.endsAt),
    });
    check('rien de changé : rien d’écrit', nothing.ok && nothing.value.length === 0);

    const opensAt = new Date(Date.now() + 3 * DAY);
    const res = await updateEpisodeCode(db, code, {
      word: W2b,
      vignetteId: e3,
      opensAt,
      endsAt: defaultCodeEnd(opensAt),
    });
    check(
      'à venir : le mot, la vignette, l’ouverture et la fin changent',
      res.ok && res.value.join() === 'mot,vignette,ouverture,fin',
      res.ok ? res.value.join() : res.error,
    );
    code = await loadEpisodeCode(db, c2);
    check(
      'relu tel quel',
      code?.word === codeWordOf(W2b) &&
        code.vignette?.id === e3 &&
        Date.parse(code.opensAt) === opensAt.getTime() &&
        Date.parse(code.endsAt) === defaultCodeEnd(opensAt).getTime(),
    );
    check(
      'la nouvelle vignette prend sa provenance',
      (await provenance(e3)) === "Code de l'épisode 901, saison 2",
    );
    check('l’ancien mot est libre de nouveau', !(await wordsTaken(db, [W2])).has(W2));
    check('le nouveau ne l’est plus', (await wordsTaken(db, [W2b])).has(W2b));
    check(
      'la case quittée garde la provenance écrite à la main',
      (await provenance(e2)) === 'Déjà dite',
    );
    if (!code) throw new Error('code 2 introuvable');
    const back = await updateEpisodeCode(db, code, { vignetteId: e2 });
    check(
      'rendu à sa première case : la case quittée perd la provenance écrite par la base',
      back.ok && (await provenance(e3)) === null && (await provenance(e2)) === 'Déjà dite',
      back.ok ? String(await provenance(e3)) : back.error,
    );

    const open = await loadEpisodeCode(db, c1);
    if (!open) throw new Error('code 1 introuvable');
    const word = await updateEpisodeCode(db, open, { word: `AUTRE${tag}` });
    check(
      'ouvert : le mot ne change plus',
      !word.ok &&
        word.error === 'Un code ouvert garde son mot, sa vignette, son épisode et son ouverture.',
      word.ok ? 'changé' : word.error,
    );
    const later = new Date(Date.parse(open.endsAt) + 2 * DAY);
    const end = await updateEpisodeCode(db, open, { endsAt: later });
    check(
      'ouvert : la fin change encore',
      end.ok && end.value.join() === 'fin',
      end.ok ? end.value.join() : end.error,
    );
  }

  console.log('Couper un code');
  {
    const res = await cutCode(db, c1, 'Le mot a fuité');
    check('coupé', res.ok, res.ok ? '' : res.error);
    const code = await loadEpisodeCode(db, c1);
    check(
      'coupé, avec son motif ; ce qui est donné reste',
      code?.state === 'cut' &&
        code.cutReason === 'Le mot a fuité' &&
        code.used === 1 &&
        code.waiting === 1,
      JSON.stringify(code && { state: code.state, used: code.used, waiting: code.waiting }),
    );
    const twice = await cutCode(db, c1, 'Encore');
    check(
      'deux fois : refusé',
      !twice.ok && twice.error === 'Code introuvable ou déjà coupé.',
      twice.ok ? 'accepté' : twice.error,
    );
    const cases = await loadEpisodeCases(db);
    check(
      'sa case se choisit de nouveau',
      cases.flatMap((s) => s.cases).find((c) => c.vignette.id === e1)?.liveWord === null,
    );
    check('l’épisode montre le code coupé', (await loadCodesByEpisode(db)).get(ep1.id)?.id === c1);

    const reused = await create(values(W1, e1, -HOUR), ep1);
    check(
      'son mot ne revient jamais (D8)',
      !reused.ok && reused.error === 'Ce mot a déjà servi.',
      reused.ok ? 'accepté' : reused.error,
    );
    const fresh = await create(values(W4, e1, -HOUR), ep1);
    check('un nouveau code pour l’épisode et la case', fresh.ok, fresh.ok ? '' : fresh.error);
    check(
      'l’épisode montre le nouveau',
      fresh.ok && (await loadCodesByEpisode(db)).get(ep1.id)?.id === fresh.value,
    );
  }

  console.log('Une base sans le 45');
  {
    const { error } = await db.rpc('admin_code_stats_absente' as never);
    check(
      'une fonction absente : « la migration n’est pas jouée »',
      error !== null && codesError(error) === CODES_NOT_MIGRATED,
      error ? `${error.code} ${error.message}` : 'pas d’erreur',
    );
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
