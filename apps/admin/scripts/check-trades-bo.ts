/**
 * Vérifie la couche de données des échanges côté back-office, chantier 47 (§6
 * de `docs/UX-47-ECHANGE.md`), contre un Supabase mobile **local** migré.
 *
 * `src/lib/trades.test.ts` couvre les fonctions pures. Ce script rejoue les
 * accès à la base de `src/lib/trades.ts` : l'interrupteur, le journal et ses
 * filtres, l'annulation qui rend les exemplaires, celle que la base refuse,
 * l'échange coupé puis rendu. Les échanges eux-mêmes se font par les fonctions
 * de l'app, avec de vrais comptes. Il écrit en base, donc **jamais contre la
 * production** : il refuse toute cible qui n'est pas `127.0.0.1`, et défait ce
 * qu'il a fait.
 *
 *   SUPABASE_WORKDIR=<dossier de la pile> npx tsx scripts/check-trades-bo.ts
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import {
  createSeries,
  createVignette,
  giveVignette,
  setSeriesStatus,
  vignetteInputOf,
  type MobileClient,
} from '../src/lib/collection';
import {
  loadAccountTrades,
  loadTrade,
  loadTradeStats,
  loadTrades,
  loadTradesEnabled,
  setTradeBan,
  setTradesEnabled,
  voidTrade,
} from '../src/lib/trades';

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
const ANON = status.ANON_KEY ?? '';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(URL_) || !SERVICE || !ANON) {
  console.error(`Cible refusée : « ${URL_} ». Ce script n'écrit que dans un Supabase local.`);
  process.exit(1);
}

const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} as never },
};
const db: MobileClient = createClient<Database>(URL_, SERVICE, OPTIONS);

let failures = 0;
let passes = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${label}${detail ? `  (${detail})` : ''}`);
};
const must = <T>(res: { ok: true; value: T } | { ok: false; error: string }, what: string): T => {
  if (!res.ok) throw new Error(`${what} : ${res.error}`);
  return res.value;
};

const tag = randomUUID().slice(0, 6);
const ADMIN = 'recette@exemple.test';

/** Un compte gardé de recette, et son client connecté. */
async function member(name: string) {
  const email = `${name}-${tag}@exemple.test`;
  const password = randomUUID();
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(`compte : ${created.error?.message}`);
  const id = created.data.user.id;
  const pseudo = `${name}_${tag}`;
  const profile = await db.from('users').insert({ id, pseudo, display_name: name } as never);
  if (profile.error) throw new Error(`profil : ${profile.error.message}`);
  const client = createClient<Database>(URL_, ANON, OPTIONS);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw new Error(`session : ${session.error.message}`);
  return { id, pseudo, client };
}
type Member = Awaited<ReturnType<typeof member>>;

async function main() {
  const config = await db
    .from('app_config')
    .select('collection_enabled, trades_enabled')
    .eq('id', 1)
    .single();
  if (config.error) throw new Error(config.error.message);
  const members: Member[] = [];
  let seriesId: string | null = null;

  try {
    console.log('L’interrupteur (T4)');
    await db.from('app_config').update({ collection_enabled: true }).eq('id', 1);
    must(await setTradesEnabled(db, false), 'éteindre');
    check('éteint', (await loadTradesEnabled(db)) === false);
    must(await setTradesEnabled(db, true), 'ouvrir');
    check('ouvert', (await loadTradesEnabled(db)) === true);

    console.log('Deux comptes, un échange fait');
    const [lea, sam, tim] = [await member('lea'), await member('sam'), await member('tim')];
    members.push(lea, sam, tim);
    const pairs = [
      [lea, sam],
      [sam, lea],
      [sam, tim],
      [tim, sam],
    ] as const;
    for (const [a, b] of pairs) {
      const follow = await db
        .from('account_follows')
        .insert({ follower_id: a.id, followed_id: b.id, status: 'accepted' } as never);
      if (follow.error) throw new Error(`abonnement : ${follow.error.message}`);
    }
    seriesId = must(
      await createSeries(db, {
        name: `Recette ${tag}`,
        intro: '',
        kind: 'permanent',
        tint: 'yolk',
        coverUrl: '',
      }),
      'série',
    );
    const vignettes: string[] = [];
    for (const name of ['Une', 'Deux', 'Trois']) {
      vignettes.push(
        must(
          await createVignette(db, seriesId, {
            ...vignetteInputOf(null, 'permanent'),
            name,
            popy: 'content',
            provenance: 'Recette',
          }),
          'vignette',
        ).id,
      );
    }
    must(await setSeriesStatus(db, seriesId, 'publish'), 'publier');
    const [une, deux, trois] = vignettes as [string, string, string];
    for (const [who, what] of [
      [lea, une],
      [lea, une],
      [sam, deux],
      [sam, deux],
    ] as const) {
      must(await giveVignette(db, who.id, what), 'don');
    }
    const propose = async (from: Member, to: Member, give: string, get: string) => {
      const res = await from.client.rpc('propose_trade', {
        p_to: to.id,
        p_give: give,
        p_get: get,
      } as never);
      const trade = (res.data as { trade?: { id: string } } | null)?.trade;
      if (res.error || !trade) {
        throw new Error(`proposer : ${res.error?.message ?? JSON.stringify(res.data)}`);
      }
      return trade.id;
    };
    const live = await lea.client.rpc('start_live_trade', { p_give: une } as never);
    const qr = (live.data as { trade?: { id: string } } | null)?.trade?.id;
    const shown = await loadTrades(db, { status: null, pseudo: lea.pseudo, page: 1 });
    check('un QR que personne n’a lu n’est pas au journal', !!qr && shown.total === 0);
    await lea.client.rpc('cancel_trade', { p_trade: qr } as never);
    const first = await propose(lea, sam, une, deux);
    const before = await loadTradeStats(db);
    const answer = await sam.client.rpc('answer_trade', {
      p_trade: first,
      p_accept: true,
    } as never);
    if (answer.error) throw new Error(`accepter : ${answer.error.message}`);
    const after = await loadTradeStats(db);
    check(
      'les chiffres : un de fait en plus, un en attente en moins',
      after.done === before.done + 1 &&
        after.open === before.open - 1 &&
        after.lastWeek === before.lastWeek + 1,
      JSON.stringify(after),
    );

    console.log('Le journal et ses filtres');
    const byPseudo = await loadTrades(db, { status: null, pseudo: lea.pseudo, page: 1 });
    const row = byPseudo.rows[0];
    check(
      'par pseudo : cet échange, les deux comptes et les deux vignettes',
      byPseudo.total === 1 &&
        row?.id === first &&
        row.from.pseudo === lea.pseudo &&
        row.to.pseudo === sam.pseudo &&
        row.give?.name === 'Une' &&
        row.get?.name === 'Deux',
      JSON.stringify(row),
    );
    const other = await loadTrades(db, { status: null, pseudo: sam.pseudo, page: 1 });
    check('par l’autre compte aussi', other.rows[0]?.id === first);
    const refused = await loadTrades(db, { status: 'refused', pseudo: lea.pseudo, page: 1 });
    check('par état : rien de refusé', refused.total === 0 && refused.rows.length === 0);
    const nobody = await loadTrades(db, { status: null, pseudo: `personne_${tag}`, page: 1 });
    check('un pseudo inconnu : rien', nobody.total === 0);
    const joker = await loadTrades(db, { status: null, pseudo: `le%${tag}`, page: 1 });
    check('un joker ne trouve personne', joker.total === 0);
    const far = await loadTrades(db, { status: null, pseudo: lea.pseudo, page: 400 });
    check('une page trop loin : vide, pas une panne', far.rows.length === 0);
    console.log('Annuler un échange (§6)');
    const owners = async () => {
      const copies = await db
        .from('vignette_copies')
        .select('vignette_id, user_id, source')
        .in('vignette_id', [une, deux]);
      const of = (who: Member, what: string) =>
        (copies.data ?? []).filter((c) => c.user_id === who.id && c.vignette_id === what).length;
      return [of(lea, une), of(lea, deux), of(sam, une), of(sam, deux)].join(',');
    };
    check('fait : chacun a les deux', (await owners()) === '1,1,1,1', await owners());
    must(await voidTrade(db, first, 'Test : recette', ADMIN), 'annuler');
    check('annulé : chacun reprend les siens', (await owners()) === '2,0,0,2', await owners());
    const voided = await loadTrade(db, first);
    check(
      'le journal porte l’état, la date et le motif',
      voided?.status === 'voided' &&
        voided.voidedAt !== null &&
        voided.voidReason === 'Test : recette',
    );
    const twice = await voidTrade(db, first, 'Test : recette', ADMIN);
    check(
      'deux fois : refusé, en une phrase',
      !twice.ok && twice.error === 'Seul un échange fait s’annule.',
      twice.ok ? '' : twice.error,
    );

    // Sam a déjà une « Une » : celle que Léa lui donne est la plus récente,
    // c'est elle qui repart chez Tim.
    must(await giveVignette(db, sam.id, une), 'don');
    for (let i = 0; i < 2; i += 1) must(await giveVignette(db, tim.id, trois), 'don');
    const accept = async (who: Member, id: string) => {
      const res = await who.client.rpc('answer_trade', { p_trade: id, p_accept: true } as never);
      if (res.error || !(res.data as { trade?: unknown } | null)?.trade) {
        throw new Error(`accepter : ${res.error?.message ?? JSON.stringify(res.data)}`);
      }
    };
    const second = await propose(lea, sam, une, deux);
    await accept(sam, second);
    const third = await propose(sam, tim, une, trois);
    await accept(tim, third);
    const gone = await voidTrade(db, second, 'Test : recette', ADMIN);
    check(
      'l’exemplaire est reparti : refusé, rien ne bouge',
      !gone.ok &&
        gone.error === 'Un des deux exemplaires est reparti ou n’existe plus.' &&
        (await loadTrade(db, second))?.status === 'done',
      gone.ok ? '' : gone.error,
    );
    const last = await voidTrade(db, third, 'Test : recette', ADMIN);
    const again = await voidTrade(db, second, 'Test : recette', ADMIN);
    check(
      'le dernier annulé, le premier s’annule à son tour',
      last.ok && again.ok && (await owners()) === '2,0,1,2',
      await owners(),
    );

    console.log('Couper et rendre l’échange d’un compte (§6)');
    const open = await propose(lea, sam, une, deux);
    must(await setTradeBan(db, lea.id, true, 'Test : recette', ADMIN), 'couper');
    const account = await loadAccountTrades(db, lea.id);
    check(
      'sa fiche : coupé, motif et auteur, sa proposition fermée',
      account.ban?.reason === 'Test : recette' &&
        account.ban.by === ADMIN &&
        account.rows.find((t) => t.id === open)?.status !== 'open',
      account.rows.find((t) => t.id === open)?.status,
    );
    check('les chiffres comptent la coupure', (await loadTradeStats(db)).suspended >= 1);
    const blocked = await lea.client.rpc('propose_trade', {
      p_to: sam.id,
      p_give: une,
      p_get: deux,
    } as never);
    check(
      'elle ne peut plus proposer',
      (blocked.data as { error?: string } | null)?.error === 'suspended',
      JSON.stringify(blocked.data),
    );
    must(await setTradeBan(db, lea.id, false, 'Test : recette', ADMIN), 'rendre');
    check('rendu', (await loadAccountTrades(db, lea.id)).ban === null);
    const unknown = await setTradeBan(db, randomUUID(), true, 'Test : recette', ADMIN);
    check('un compte inconnu : refusé', !unknown.ok, unknown.ok ? '' : unknown.error);
  } finally {
    // Le profil d'abord : `public.users` ne suit pas le compte supprimé.
    for (const m of members) {
      await db.from('users').delete().eq('id', m.id);
      await db.auth.admin.deleteUser(m.id);
    }
    if (seriesId) {
      const gone = await db.from('vignette_series').delete().eq('id', seriesId);
      if (gone.error) console.error(`ménage de la série : ${gone.error.message}`);
    }
    await db.from('app_config').update(config.data).eq('id', 1);
  }
}

main()
  .catch((error: unknown) => {
    failures += 1;
    console.error(error);
  })
  .finally(() => {
    console.log(failures === 0 ? `\n${passes} contrôles, aucun échec.` : `\n${failures} échec(s).`);
    process.exit(failures === 0 ? 0 : 1);
  });
