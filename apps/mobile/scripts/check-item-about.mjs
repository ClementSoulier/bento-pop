/**
 * Vérifie la migration `20261215300000_item_about.sql` contre une pile Supabase
 * **locale** (chantier 53, le texte d'une fiche).
 *
 * Il écrit en base : il refuse toute cible qui n'est pas `127.0.0.1`.
 *
 *   TARGET=http://127.0.0.1:<port> ANON_KEY=… SERVICE_KEY=… \
 *     node apps/mobile/scripts/check-item-about.mjs
 */
const TARGET = process.env.TARGET;
const ANON_KEY = process.env.ANON_KEY;
const SERVICE_KEY = process.env.SERVICE_KEY;
if (!TARGET || !ANON_KEY || !SERVICE_KEY) {
  console.error('TARGET, ANON_KEY et SERVICE_KEY sont requis. Voir le docblock.');
  process.exit(1);
}
if (new URL(TARGET).hostname !== '127.0.0.1') {
  console.error('Pile locale seulement.');
  process.exit(1);
}

let checks = 0;
let failures = 0;
const check = (label, ok, detail = '') => {
  checks += 1;
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${!ok && detail ? ` : ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const service = { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` };
const anon = { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}` };

async function rest(path, { as = service, method = 'GET', body, prefer } = {}) {
  const response = await fetch(`${TARGET}/rest/v1/${path}`, {
    method,
    headers: { ...as, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

/** Un compte anonyme, comme celui d'un membre. */
async function signIn() {
  const response = await fetch(`${TARGET}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'content-type': 'application/json' },
    body: '{}',
  });
  const session = await response.json();
  if (!session.access_token) throw new Error(`connexion anonyme : ${JSON.stringify(session)}`);
  return { apikey: ANON_KEY, authorization: `Bearer ${session.access_token}` };
}

const ABOUT = 'Autrice, compositrice et pianiste, elle chante en français.';
const mark = `recette-53-${Date.now()}`;
const created = [];

async function addItem(title, extra = {}) {
  const { status, data } = await rest('items', {
    method: 'POST',
    prefer: 'return=representation',
    body: { title: `${title} ${mark}`, category_id: 3, external_source: 'admin', ...extra },
  });
  if (status !== 201) throw new Error(`création : ${status} ${JSON.stringify(data)}`);
  created.push(data[0].id);
  return data[0];
}
const read = async (id, as = service) =>
  (await rest(`items?id=eq.${id}&select=about,about_checked_at,status`, { as })).data?.[0];

try {
  console.log('\nUne fiche');
  const item = await addItem('Matild', { status: 'validated' });
  check('naît sans texte', item.about === null && item.about_checked_at === null);
  const set = (body) => rest(`items?id=eq.${item.id}`, { method: 'PATCH', body });
  check('reçoit son texte du service', (await set({ about: ABOUT })).status === 204);
  check('le montre à tout le monde', (await read(item.id, anon))?.about === ABOUT);
  check('refuse un texte vide', (await set({ about: '   ' })).status === 400);
  check('refuse plus de 400 signes', (await set({ about: 'a'.repeat(401) })).status === 400);
  check('accepte 400 signes', (await set({ about: 'a'.repeat(400) })).status === 204);
  check('redevient vide', (await set({ about: null })).status === 204);
  await set({ about: ABOUT });

  console.log('\nUn membre');
  const member = await signIn();
  for (const [who, as] of [
    ['sans compte', anon],
    ['connecté', member],
  ]) {
    await rest(`items?id=eq.${item.id}`, { as, method: 'PATCH', body: { about: 'Faux.' } });
    check(`${who}, ne change pas un texte`, (await read(item.id))?.about === ABOUT);
  }
  const proposed = await rest('items', {
    as: member,
    method: 'POST',
    prefer: 'return=representation',
    body: {
      title: `Proposé ${mark}`,
      category_id: 3,
      external_source: 'user',
      about: 'Un texte glissé dans une proposition, sans passer par l’équipe.',
      about_checked_at: new Date().toISOString(),
    },
  });
  const pending = proposed.data?.[0];
  if (pending?.id) created.push(pending.id);
  check('propose toujours un item', proposed.status === 201, JSON.stringify(proposed.data));
  check('en attente', pending?.status === 'pending');
  check('sans pouvoir en écrire le texte', pending?.about === null);
  check('ni la date de passe', pending?.about_checked_at === null);

  console.log('\nUne fusion');
  const loser = await addItem('Matilde', { status: 'validated', about: 'Le texte du doublon.' });
  const merged = await rest('rpc/admin_merge_items', {
    method: 'POST',
    body: { canonical_id: item.id, loser_ids: [loser.id] },
  });
  check('passe toujours', merged.status === 204 || merged.status === 200, `${merged.status}`);
  check('garde le texte de la fiche gardée', (await read(item.id))?.about === ABOUT);
  check('marque le doublon', (await read(loser.id))?.status === 'merged');

  console.log('\nLes lectures de l’app');
  const bento = 'users?select=id,bentos(id,bento_items(category_id,items(id,title,subtitle';
  check(
    'celle d’avant marche encore',
    (await rest(`${bento},image_url))))&limit=1`, { as: anon })).status === 200,
  );
  check(
    'celle du chantier 53 marche aussi',
    (await rest(`${bento},image_url,about))))&limit=1`, { as: anon })).status === 200,
  );
  const search = await rest('rpc/search_items', {
    as: member,
    method: 'POST',
    body: { q: 'Matild', category_key: 'artist' },
  });
  check(
    'la recherche d’items trouve la fiche',
    search.data?.some?.((row) => row.id === item.id) === true,
    `${search.status} ${JSON.stringify(search.data)}`,
  );
} finally {
  // Les doublons d'abord : ils pointent vers la fiche gardée.
  for (const id of created.reverse()) await rest(`items?id=eq.${id}`, { method: 'DELETE' });
  const left = await rest(`items?title=like.*${mark}&select=id`);
  check('rien ne reste de la vérification', left.data?.length === 0);
}

console.log(`\n${checks - failures} contrôles sur ${checks}.`);
process.exit(failures > 0 ? 1 : 0);
