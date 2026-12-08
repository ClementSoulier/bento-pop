// Les droits du bucket `vignettes` (chantier 43, §6.9 et D8 de
// `docs/UX-43-ALBUM-VIGNETTES.md`).
//
// À lancer sur un Supabase LOCAL du site, migrations du dépôt appliquées ;
// jamais ailleurs : la cible doit être sur 127.0.0.1. Les valeurs viennent de
// `supabase status -o env` :
//
//   API_URL=http://127.0.0.1:54321 ANON_KEY=… SERVICE_ROLE_KEY=… JWT_SECRET=… \
//   DB_CONTAINER=supabase_db_<project_id> node supabase/scripts/check-bucket-vignettes.mjs
//
// Attendu : un admin en double authentification envoie un PNG ; le même sans
// elle, un autre compte et la clé publique sont refusés ; un fichier texte et
// un chemin déjà pris aussi ; l'adresse publique se lit sans session ; seul
// un admin liste le bucket. Les comptes et les fichiers de l'essai sont
// effacés à la fin.
import { createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET, DB_CONTAINER: DB } = process.env;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(API_URL ?? '')) {
  console.error(`Refusé, la cible n'est pas locale : ${API_URL}`);
  process.exit(1);
}
if (!ANON_KEY || !SERVICE_ROLE_KEY || !JWT_SECRET || !/^supabase_db_[\w-]+$/.test(DB ?? '')) {
  console.error('ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET et DB_CONTAINER sont requis.');
  process.exit(1);
}
const psql = (sql) =>
  execFileSync(
    'docker',
    ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql],
    {
      encoding: 'utf8',
    },
  ).trim();

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
};

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function jwt(sub, aal) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({
    sub,
    role: 'authenticated',
    aud: 'authenticated',
    aal,
    iat: now,
    exp: now + 600,
  });
  const sig = createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}

// Un PNG transparent de 1 × 1.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

async function createUser(name) {
  const r = await fetch(`${API_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: `c43-${name}-${randomUUID().slice(0, 6)}@recette.test`,
      email_confirm: true,
    }),
  });
  const j = await r.json();
  if (!j.id) throw new Error(`compte ${name} : ${JSON.stringify(j)}`);
  return j.id;
}

const upload = (token, path, body, type) =>
  fetch(`${API_URL}/storage/v1/object/vignettes/${path}`, {
    method: 'POST',
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': type,
      'x-upsert': 'false',
    },
    body,
  });

const list = async (token) => {
  const r = await fetch(`${API_URL}/storage/v1/object/list/vignettes`, {
    method: 'POST',
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefix: '', limit: 100 }),
  });
  return r.ok ? (await r.json()).map((o) => o.name) : [];
};

const users = [];
const paths = [];
try {
  const adminId = await createUser('admin');
  const otherId = await createUser('autre');
  users.push(adminId, otherId);
  psql(`insert into public.admin_users (user_id, role) values ('${adminId}', 'admin')`);

  const name = `${randomUUID()}.png`;
  let r = await upload(jwt(adminId, 'aal2'), name, PNG, 'image/png');
  check('un admin en double authentification envoie un PNG', r.ok, `${r.status}`);
  if (r.ok) paths.push(name);

  r = await upload(jwt(adminId, 'aal1'), `${randomUUID()}.png`, PNG, 'image/png');
  check('le même admin sans la double authentification est refusé', !r.ok, `${r.status}`);

  r = await upload(jwt(otherId, 'aal2'), `${randomUUID()}.png`, PNG, 'image/png');
  check("un compte qui n'est pas admin est refusé", !r.ok, `${r.status}`);

  r = await upload(ANON_KEY, `${randomUUID()}.png`, PNG, 'image/png');
  check('la clé publique seule est refusée', !r.ok, `${r.status}`);

  r = await upload(
    jwt(adminId, 'aal2'),
    `${randomUUID()}.txt`,
    Buffer.from('bonjour'),
    'text/plain',
  );
  check("un fichier qui n'est pas une image est refusé", !r.ok, `${r.status}`);

  r = await upload(jwt(adminId, 'aal2'), name, PNG, 'image/png');
  check("un chemin déjà pris n'est pas réécrit", !r.ok, `${r.status}`);

  r = await fetch(`${API_URL}/storage/v1/object/public/vignettes/${name}`);
  check(
    "l'adresse publique se lit sans session",
    r.ok && r.headers.get('content-type') === 'image/png',
    `${r.status} ${r.headers.get('content-type')}`,
  );

  check('un admin liste le bucket', (await list(jwt(adminId, 'aal2'))).includes(name));
  check('un autre compte ne liste rien', (await list(jwt(otherId, 'aal2'))).length === 0);
  check('la clé publique ne liste rien', (await list(ANON_KEY)).length === 0);
} catch (error) {
  failures += 1;
  console.log(`  ECHEC interrompu : ${error.message}`);
} finally {
  for (const p of paths) {
    await fetch(`${API_URL}/storage/v1/object/vignettes`, {
      method: 'DELETE',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [p] }),
    });
  }
  for (const id of users) {
    psql(`delete from public.admin_users where user_id = '${id}'`);
    await fetch(`${API_URL}/auth/v1/admin/users/${id}`, {
      method: 'DELETE',
      headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
    });
  }
}
console.log(failures === 0 ? '\nAucun échec.' : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);
