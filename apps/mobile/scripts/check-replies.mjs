/**
 * Contrôles « répondre à un commentaire », chantier 62.
 *
 * Contre un Supabase **local**, jamais la production : le script refuse toute
 * cible qui n'est pas sur 127.0.0.1 ou localhost. Il passe par le vrai
 * `supabase-js`, à la clé anonyme, avec de vrais comptes : ce qu'il garde vit
 * dans les fonctions et les droits de la base.
 *
 *   eval "$(supabase status -o env --workdir <dossier> | sed 's/^/export /')"
 *   TARGET="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_KEY="$SERVICE_ROLE_KEY" \
 *   node scripts/check-replies.mjs
 *
 * Chaque « ok » est un comportement tenu, chaque « ECHEC » un défaut ; le
 * décompte final doit annoncer zéro échec. Tout ce que le script crée est
 * retiré à la fin, même après un échec, et les interrupteurs rendus à leur état.
 *
 * Ce que ces contrôles gardent, §3 et §5 de
 * `docs/UX-62-REPONDRE-AUX-COMMENTAIRES.md` :
 *
 *    1. répondre, et répondre à une réponse : un seul niveau, le bon fil (R1) ;
 *    2. l'ordre et les pages, par fils entiers (R4) ;
 *    3. l'app publiée : `post_comment` à deux paramètres, la liste à plat (R11) ;
 *    4. les refus : parti, masqué, d'un autre bento, bloqué, filtre, rythme
 *       (R5, R6) ;
 *    5. la tête supprimée ou masquée : le fil reste, le pseudo visé se tait (R7) ;
 *    6. les blocages à la lecture (R6) ;
 *    7. Notifs : qui est prévenu, une seule fois, groupé par commentaire (R2) ;
 *    8. le journal des push : qui, combien de lignes, et le geste relu avant
 *       l'envoi (R2) ;
 *    9. les nombres comptent les réponses, l'interrupteur ferme tout (R8, R13) ;
 *   10. la table fermée aux clients ; supprimer un compte laisse les réponses des
 *       autres.
 */
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const TARGET = process.env.TARGET;
const ANON_KEY = process.env.ANON_KEY;
const SERVICE_KEY = process.env.SERVICE_KEY;

if (!TARGET || !ANON_KEY || !SERVICE_KEY) {
  console.error('TARGET, ANON_KEY et SERVICE_KEY sont requis. Voir le docblock.');
  process.exit(1);
}
{
  const host = new URL(TARGET).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.error(`Refusé : ${TARGET} n'est pas local. Ce script écrit et supprime des comptes.`);
    process.exit(1);
  }
}

/** Même parade que `check-social.mjs` : ni WebSocket ni session rangée. */
const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: class {} },
};
const anonClient = () => createClient(TARGET, ANON_KEY, OPTIONS);
const admin = createClient(TARGET, SERVICE_KEY, OPTIONS);

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail && !ok ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};

const tag = Math.random().toString(36).slice(2, 8);
const created = new Set();
let commentsBefore = null;

/** Un compte gardé, son adresse confirmée, un profil et un bento publié : de quoi commenter. */
async function member(name) {
  const email = `c62-${name}-${tag}@recette.test`;
  // Tiré au hasard à chaque passage, jamais écrit dans le source.
  const password = randomBytes(18).toString('base64url');
  const made = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error || !made.data.user) throw new Error(`compte : ${made.error?.message}`);
  const id = made.data.user.id;
  created.add(id);
  const client = anonClient();
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) throw new Error(`connexion : ${signed.error.message}`);
  const pseudo = `c62${name}${tag}`.slice(0, 20);
  await must(
    admin.from('users').insert({ id, pseudo, terms_accepted_at: new Date().toISOString() }),
  );
  const bento = await must(
    admin
      .from('bentos')
      .insert({
        user_id: id,
        slug: 'mon-bento',
        is_primary: true,
        published_at: new Date().toISOString(),
      })
      .select('id')
      .single(),
  );
  return { client, id, pseudo, bentoId: bento.id };
}

/** Un compte qui s'en va, son profil d'abord, comme la suppression de l'app. */
async function leave(account) {
  await must(admin.from('users').delete().eq('id', account.id).select('id'));
  const { error } = await admin.auth.admin.deleteUser(account.id);
  if (error) throw new Error(`suppression : ${error.message}`);
  created.delete(account.id);
}

async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

/** Appelle une fonction ; rend `{ data, error }`, l'erreur réduite à son message. */
async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  return { data, error: error ? error.message : null };
}

const first = (data) => (Array.isArray(data) ? data[0] : data);

const post = (account, bentoId, body, replyTo) =>
  call(account.client, 'post_comment', {
    p_bento: bentoId,
    p_body: body,
    ...(replyTo === undefined ? {} : { p_reply_to: replyTo }),
  });

/** Écrit, ou arrête tout : pour poser une situation, pas pour la contrôler. */
async function write(account, bentoId, body, replyTo) {
  const r = await post(account, bentoId, body, replyTo);
  if (r.error) throw new Error(`commentaire « ${body} » : ${r.error}`);
  return first(r.data);
}

const threads = async (client, bentoId, more = {}) =>
  (await call(client, 'list_bento_threads', { p_bento: bentoId, ...more })).data ?? [];
const flat = async (client, bentoId) =>
  (await call(client, 'list_bento_comments', { p_bento: bentoId })).data ?? [];
const bodies = (rows) => rows.map((c) => c.body).join(' | ');

const notifs = async (account) =>
  (await call(account.client, 'list_notifications_v2', { p_limit: 50 })).data ?? [];
const journal = (commentId) =>
  must(
    admin
      .from('push_social_events')
      .select('id, kind, recipient_id, actor_id, bento_id')
      .eq('comment_id', commentId)
      .order('kind'),
  );
const verdict = async (eventId) =>
  (await call(admin, 'push_social_verdict', { p_event: eventId })).data;

async function block(account, target, on) {
  const r = await call(account.client, 'set_block', { p_blocked: target.id, p_on: on });
  if (r.error) throw new Error(`blocage : ${r.error}`);
}

const userSetting = (id, patch) =>
  must(admin.from('users').update(patch).eq('id', id).select('id'));
const commentsSwitch = (on) =>
  must(admin.from('app_config').update({ comments_enabled: on }).eq('id', 1).select('id'));
const hide = (id, on) =>
  must(
    admin
      .from('bento_comments')
      .update(
        on
          ? {
              status: 'hidden',
              hidden_reason: 'Essai',
              hidden_at: new Date().toISOString(),
              hidden_by: 'recette',
            }
          : { status: 'visible', hidden_reason: null, hidden_at: null, hidden_by: null },
      )
      .eq('id', id)
      .select('id'),
  );

async function run() {
  commentsBefore = (
    await must(admin.from('app_config').select('comments_enabled').eq('id', 1).single())
  ).comments_enabled;
  await commentsSwitch(true);

  const owner = await member('proprio');
  const mina = await member('mina');
  const joko = await member('joko');
  const cam = await member('cam');
  const B = owner.bentoId;

  // ─── 1. Répondre ───────────────────────────────────────────────────────
  console.log('1. Répondre');
  const root = await write(mina, B, 'Twin Peaks, je valide');
  check(
    'un commentaire n’a pas de fil',
    root.thread_id === null && root.reply_to === null,
    JSON.stringify(root),
  );
  const other = await write(cam, B, 'One More Time, le choix du cœur');
  const reply = await write(owner, B, 'Oui, deux fois', root.id);
  check(
    'une réponse porte le fil de son commentaire',
    reply.thread_id === root.id && reply.reply_to === root.id,
  );
  check(
    'la date du fil est celle de sa tête',
    reply.thread_at === root.created_at,
    `${reply.thread_at} / ${root.created_at}`,
  );
  check('et le pseudo visé', reply.reply_to_pseudo === mina.pseudo, reply.reply_to_pseudo);
  const nested = await write(joko, B, 'Pareil, je m’en remets pas', reply.id);
  check(
    'répondre à une réponse reste dans le même fil',
    nested.thread_id === root.id,
    nested.thread_id,
  );
  check(
    'en visant la réponse',
    nested.reply_to === reply.id && nested.reply_to_pseudo === owner.pseudo,
  );
  const self = await write(mina, B, 'Et la saison 3 ?', root.id);
  check('on répond à son propre commentaire', self.thread_id === root.id);

  // ─── 2. L'ordre et les pages ───────────────────────────────────────────
  console.log('2. L’ordre et les pages');
  let list = await threads(cam.client, B);
  check(
    'le fil entier, puis le commentaire suivant',
    bodies(list) ===
      'Twin Peaks, je valide | Oui, deux fois | Pareil, je m’en remets pas | Et la saison 3 ? | One More Time, le choix du cœur',
    bodies(list),
  );
  check(
    'le pseudo visé se lit',
    list[2]?.reply_to_pseudo === owner.pseudo,
    JSON.stringify(list[2]),
  );
  check('les droits aussi', list[4]?.is_mine && list[4]?.can_delete && !list[0]?.can_delete);
  let page = await threads(cam.client, B, { p_limit: 1 });
  check(
    'une page d’un fil : le plus récent',
    bodies(page) === 'One More Time, le choix du cœur',
    bodies(page),
  );
  page = await threads(cam.client, B, { p_limit: 1, p_before: page[0].created_at });
  check(
    'la page d’avant : l’autre fil, en entier',
    page.length === 4 && page[0].id === root.id,
    bodies(page),
  );
  page = await threads(cam.client, B, { p_limit: 1, p_before: page[0].created_at });
  check('puis plus rien', page.length === 0, bodies(page));
  {
    // 60 fils anciens, une réponse récente au plus vieux : il ne remonte pas.
    const base = Date.now() - 40 * 24 * 3600e3;
    const rows = Array.from({ length: 60 }, (_, i) => ({
      bento_id: cam.bentoId,
      author_id: mina.id,
      body: `Fil ${i}`,
      created_at: new Date(base + i * 60e3).toISOString(),
    }));
    const made = await must(admin.from('bento_comments').insert(rows).select('id, body'));
    const oldest = made.find((c) => c.body === 'Fil 0');
    await write(joko, cam.bentoId, 'Tardive', oldest.id);
    const p1 = await threads(owner.client, cam.bentoId);
    check(
      '50 fils au plus par page',
      p1.length === 50 && p1[0].body === 'Fil 10' && p1[49].body === 'Fil 59',
      `${p1.length}, ${p1[0]?.body}`,
    );
    const p2 = await threads(owner.client, cam.bentoId, { p_before: p1[0].created_at });
    check(
      'la suivante : les dix autres et la réponse à sa place',
      p2.length === 11 && p2[0].body === 'Fil 0' && p2[1].body === 'Tardive',
      bodies(p2.slice(0, 3)),
    );
  }

  {
    // Une date de tête qui ne serait plus celle du fil ne le montre pas deux fois.
    const moved = await write(joko, joko.bentoId, 'Déplacé');
    await write(cam, joko.bentoId, 'Sa réponse', moved.id);
    await must(
      admin
        .from('bento_comments')
        .update({ created_at: new Date(Date.now() - 3600e3).toISOString() })
        .eq('id', moved.id)
        .select('id'),
    );
    const seen = await threads(owner.client, joko.bentoId);
    check('un fil ne se montre qu’une fois', bodies(seen) === 'Déplacé | Sa réponse', bodies(seen));
  }

  // ─── 3. L'app publiée ──────────────────────────────────────────────────
  console.log('3. L’app publiée (2.0.0)');
  const old = await post(cam, B, 'Écrit par la 2.0.0');
  check(
    '`post_comment` à deux paramètres écrit toujours',
    !old.error && first(old.data)?.thread_id === null,
    old.error ?? '',
  );
  list = await flat(cam.client, B);
  check(
    'la liste à plat rend tout, du plus récent au plus ancien',
    list.length === 6 && list[0].body === 'Écrit par la 2.0.0',
    bodies(list),
  );
  check(
    'sans colonne de plus',
    !('thread_id' in (list[0] ?? {})),
    Object.keys(list[0] ?? {}).join(','),
  );
  await call(cam.client, 'delete_comment', { p_comment: first(old.data).id });

  // ─── 4. Les refus ──────────────────────────────────────────────────────
  console.log('4. Les refus');
  const gone = 'comment_reply_gone';
  let r = await post(joko, B, 'Trop tard', '00000000-0000-4000-8000-000000000000');
  check('un commentaire qui n’existe pas', r.error === gone, r.error ?? 'accepté');
  r = await post(joko, mina.bentoId, 'Mauvais bento', root.id);
  check('un commentaire d’un autre bento', r.error === gone, r.error ?? 'accepté');
  await hide(other.id, true);
  r = await post(joko, B, 'À un masqué', other.id);
  check('un commentaire masqué', r.error === gone, r.error ?? 'accepté');
  r = await post(cam, B, 'À mon masqué', other.id);
  check('même le sien', r.error === gone, r.error ?? 'accepté');
  await hide(other.id, false);
  await block(mina, joko, true);
  r = await post(joko, B, 'Tu m’as bloqué', root.id);
  check('à qui nous a bloqué', r.error === 'comment_reply_not_allowed', r.error ?? 'accepté');
  r = await post(mina, B, 'Je t’ai bloqué', nested.id);
  check('à qui l’on a bloqué : on ne le voit pas', r.error === gone, r.error ?? 'accepté');
  await block(mina, joko, false);
  r = await post(joko, B, 'va voir www.exemple.com', root.id);
  check(
    'le filtre vaut pour une réponse',
    r.error === 'comment_refused_filter',
    r.error ?? 'accepté',
  );
  r = await post(joko, B, '   ', root.id);
  check('la longueur aussi', r.error === 'comment_invalid', r.error ?? 'accepté');
  {
    const fast = await member('vite');
    let last = null;
    for (let i = 0; i < 6; i += 1) last = await post(fast, B, `Rafale ${i}`, root.id);
    check(
      'et le rythme : la sixième de la minute',
      last.error === 'comment_too_fast',
      last.error ?? 'acceptée',
    );
    await leave(fast);
  }
  await userSetting(owner.id, { accept_comments: false });
  r = await post(joko, B, 'Fermé', root.id);
  check(
    'un bento qui refuse les commentaires',
    r.error === 'comments_closed',
    r.error ?? 'accepté',
  );
  check('et n’en montre plus', (await threads(joko.client, B)).length === 0);
  await userSetting(owner.id, { accept_comments: true });

  // ─── 5. Notifs ─────────────────────────────────────────────────────────
  console.log('5. Notifs');
  const toRoot = async () =>
    (await notifs(mina)).find((n) => n.group_key === `comment_reply:${root.id}`);
  let line = await toRoot();
  check(
    'la personne à qui l’on répond le lit',
    line?.kind === 'comment_reply' && line?.detail === 'Oui, deux fois',
    JSON.stringify(line),
  );
  check(
    'de qui, sur quel bento',
    line?.actor_pseudos?.[0] === owner.pseudo && line?.bento_id === B,
  );
  check('pas pour sa propre réponse', line?.events === 1, `${line?.events}`);
  const mine = await notifs(owner);
  line = mine.find((n) => n.kind === 'comment_reply');
  check(
    'le propriétaire à qui l’on répond : une réponse',
    line?.detail === 'Pareil, je m’en remets pas',
    JSON.stringify(line),
  );
  const said = mine.find((n) => n.kind === 'comment' && n.bento_id === B);
  check(
    'et pas aussi un commentaire',
    said?.events === 3 && !said?.actor_pseudos?.includes(joko.pseudo),
    JSON.stringify(said),
  );
  await write(cam, B, 'Moi aussi, deux fois', reply.id);
  line = (await notifs(owner)).find((n) => n.kind === 'comment_reply');
  check(
    'deux réponses au même commentaire, une ligne',
    line?.events === 2 && line?.actors === 2,
    JSON.stringify(line),
  );
  check(
    'la date est celle de la plus récente',
    (await threads(owner.client, B)).some((c) => c.created_at === line?.latest_at),
    line?.latest_at,
  );
  {
    const v1 = (await call(owner.client, 'list_notifications', { p_limit: 50 })).data ?? [];
    const c = v1.find((n) => n.kind === 'comment' && n.bento_id === B);
    check(
      'la 2.0.0 garde ses lignes d’avant',
      !v1.some((n) => n.kind === 'comment_reply') && c?.events === 5,
      JSON.stringify(c),
    );
  }
  await block(owner, cam, true);
  line = (await notifs(owner)).find((n) => n.kind === 'comment_reply');
  check('une réponse d’un compte bloqué se tait', line?.events === 1, JSON.stringify(line));
  await block(owner, cam, false);
  await hide(reply.id, true);
  check('une réponse masquée aussi', (await toRoot()) === undefined);
  await hide(reply.id, false);
  await block(owner, joko, true);
  {
    const late = await write(cam, B, 'Je passe', self.id);
    await block(owner, cam, true);
    check(
      'ni celle d’un compte que le propriétaire a bloqué',
      (await notifs(mina)).find(
        (n) => n.kind === 'comment_reply' && n.group_key.endsWith(self.id),
      ) === undefined,
    );
    await block(owner, cam, false);
    await call(cam.client, 'delete_comment', { p_comment: late.id });
  }
  await block(owner, joko, false);

  // ─── 6. Le journal des push ────────────────────────────────────────────
  console.log('6. Les push');
  let events = await journal(reply.id);
  check(
    'le propriétaire répond : une seule personne prévenue',
    events.length === 1 && events[0].kind === 'comment_reply' && events[0].recipient_id === mina.id,
    JSON.stringify(events),
  );
  events = await journal(nested.id);
  check(
    'on répond au propriétaire : une fois, « a répondu »',
    events.length === 1 &&
      events[0].kind === 'comment_reply' &&
      events[0].recipient_id === owner.id,
    JSON.stringify(events),
  );
  events = await journal(self.id);
  check(
    'se répondre à soi-même ne prévient que le propriétaire',
    events.length === 1 && events[0].kind === 'comment' && events[0].recipient_id === owner.id,
    JSON.stringify(events),
  );
  const both = await write(joko, B, 'Je suis d’accord', other.id);
  events = await journal(both.id);
  check(
    'sinon les deux : la personne et le propriétaire',
    events.length === 2 &&
      events[0].kind === 'comment' &&
      events[0].recipient_id === owner.id &&
      events[1].kind === 'comment_reply' &&
      events[1].recipient_id === cam.id,
    JSON.stringify(events),
  );
  events = await journal(root.id);
  check('un commentaire simple : comme avant', events.length === 1 && events[0].kind === 'comment');
  const E = (await journal(both.id)).find((e) => e.kind === 'comment_reply');
  check(
    'une réponse visible peut partir',
    (await verdict(E.id)) === null,
    `${await verdict(E.id)}`,
  );
  {
    const { data, error } = await admin.rpc('push_social_take', { p_ids: [E.id] });
    const m = first(data);
    check(
      'le message porte l’auteur et le texte',
      !error &&
        m?.kind === 'comment_reply' &&
        m?.actor_pseudo === joko.pseudo &&
        m?.comment_body === 'Je suis d’accord' &&
        m?.bento_id === B &&
        m?.comment_id === both.id,
      error?.message ?? JSON.stringify(m),
    );
    const again = await admin.rpc('push_social_take', { p_ids: [E.id] });
    check('une seule fois', (again.data ?? []).length === 0);
  }
  await hide(both.id, true);
  check('masquée : « hidden »', (await verdict(E.id)) === 'hidden');
  await hide(both.id, false);
  await block(cam, joko, true);
  check('bloquée : « blocked »', (await verdict(E.id)) === 'blocked');
  await block(cam, joko, false);
  await block(owner, joko, true);
  check('bloquée par le propriétaire : « blocked »', (await verdict(E.id)) === 'blocked');
  await block(owner, joko, false);
  await userSetting(owner.id, { accept_comments: false });
  check('commentaires refusés : « setting »', (await verdict(E.id)) === 'setting');
  await userSetting(owner.id, { accept_comments: true });
  await commentsSwitch(false);
  check('commentaires éteints : « disabled »', (await verdict(E.id)) === 'disabled');
  check('plus rien à lire', (await threads(cam.client, B)).length === 0);
  await commentsSwitch(true);
  await call(cam.client, 'delete_comment', { p_comment: other.id });
  check(
    'le commentaire visé supprimé : « undone »',
    (await verdict(E.id)) === 'undone',
    `${await verdict(E.id)}`,
  );

  // ─── 7. La tête n'est plus là ──────────────────────────────────────────
  console.log('7. Un commentaire parti');
  list = await threads(cam.client, B);
  const orphan = list.find((c) => c.id === both.id);
  check(
    'sa réponse reste, dans son fil',
    orphan?.thread_id === other.id && orphan?.thread_at === other.created_at,
    JSON.stringify(orphan),
  );
  check(
    'sans commentaire ni pseudo visé',
    orphan?.reply_to === null && orphan?.reply_to_pseudo === null,
  );
  check('et à sa place : le fil est le dernier', list.at(-1)?.id === both.id, bodies(list));
  check(
    'la ligne de Notifs est partie avec',
    !(await notifs(cam)).some((n) => n.kind === 'comment_reply'),
  );
  r = await post(mina, B, 'Encore moi', both.id);
  check('on répond encore dans ce fil', first(r.data)?.thread_id === other.id, r.error ?? '');
  await hide(root.id, true);
  list = await threads(cam.client, B);
  check(
    'une tête masquée : les réponses restent',
    !list.some((c) => c.id === root.id) && list.some((c) => c.id === reply.id),
  );
  check('et ne disent plus à qui', list.find((c) => c.id === reply.id)?.reply_to === null);
  list = await threads(mina.client, B);
  check(
    'son auteur la voit, avec le motif',
    list.find((c) => c.id === root.id)?.hidden_reason === 'Essai',
  );
  await hide(root.id, false);

  // ─── 8. Les blocages à la lecture ──────────────────────────────────────
  console.log('8. Les blocages');
  await block(cam, owner, true);
  list = await threads(cam.client, B);
  const toBlocked = list.find((c) => c.id === nested.id);
  check(
    'les réponses d’un compte bloqué disparaissent',
    !list.some((c) => c.author_id === owner.id),
  );
  check(
    'une réponse à lui reste, sans son pseudo',
    toBlocked && toBlocked.reply_to_pseudo === null,
    JSON.stringify(toBlocked),
  );
  await block(cam, owner, false);

  // ─── 9. Les nombres ────────────────────────────────────────────────────
  console.log('9. Les nombres');
  const count = first((await call(cam.client, 'bento_social', { p_bentos: [B] })).data)?.comments;
  list = await threads(cam.client, B);
  check('la bulle compte les réponses', count === list.length, `${count} / ${list.length}`);

  // ─── 10. La table, et un compte qui part ───────────────────────────────
  console.log('10. La table fermée, un compte supprimé');
  {
    const read = await mina.client.from('bento_comments').select('id, thread_id');
    check(
      'aucune lecture directe',
      Boolean(read.error) || read.data.length === 0,
      read.error?.code,
    );
    const wrote = await mina.client
      .from('bento_comments')
      .insert({
        bento_id: B,
        author_id: mina.id,
        body: 'direct',
        thread_id: root.id,
        thread_at: root.created_at,
      });
    check('aucune écriture directe', Boolean(wrote.error), 'acceptée');
    const visitor = await anonClient().rpc('list_bento_threads', { p_bento: B });
    check('sans session, rien', Boolean(visitor.error), JSON.stringify(visitor.data));
    const half = await admin
      .from('bento_comments')
      .insert({ bento_id: B, author_id: mina.id, body: 'bancal', thread_id: root.id });
    check('un fil sans date est refusé', Boolean(half.error), 'accepté');
  }
  {
    await leave(mina);
    list = await threads(cam.client, B);
    check(
      'ses commentaires partis, les réponses des autres restent',
      list.some((c) => c.id === reply.id && c.reply_to === null) &&
        !list.some((c) => c.author_id === mina.id),
      bodies(list),
    );
  }
}

async function cleanup() {
  const ids = [...created];
  if (ids.length > 0) await admin.from('users').delete().in('id', ids);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  if (commentsBefore !== null) await commentsSwitch(commentsBefore);
}

try {
  await run();
} catch (e) {
  console.error('Arrêt :', e.message);
  failures += 1;
} finally {
  await cleanup();
}
console.log(failures === 0 ? '\nAucun échec.' : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);
