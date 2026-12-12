import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { popyKeyForPseudo } from '@bento-pop/supabase-mobile/bento';
import { NEWSLETTER_PUBLIC_IMAGES, pngWidth } from '../src/lib/newsletter/public-images';
import {
  BLOG_DOC,
  BOX_BANDE,
  BOX_POPYS,
  BOX_SALON,
  STAND_LIVE,
  STAND_PAUSED,
  bentoId,
  shopVariantId,
  startStub,
  type EpisodeQuery,
  type VisitCall,
} from './stub';

/**
 * Tests d'intégration HTTP de la page bento publique.
 *
 * Le montage exerce la chaîne réelle : vrai client Supabase, vrai serveur
 * Next construit en mode production, vrai rendu, vraie génération d'image.
 * Seul PostgREST est bouchonné, au niveau du protocole (cf. `stub.mjs`).
 *
 * Ports figés : `NEXT_PUBLIC_MOBILE_SUPABASE_URL` est inlinée au build, on
 * ne peut donc pas tirer un port au hasard après coup. Ils se choisissent
 * avant le build, par `E2E_STUB_PORT` et `E2E_APP_PORT`, quand une autre
 * session tient les ports par défaut (chantier 21).
 */

const STUB_PORT = Number(process.env.E2E_STUB_PORT ?? 4599);
const APP_PORT = Number(process.env.E2E_APP_PORT ?? 4598);
const STUB_URL = `http://127.0.0.1:${STUB_PORT}`;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;
const SITE_URL = 'https://bento-pop.test';
/** L'app web, annoncée : le menu, l'accueil et les pages des bentos y mènent. */
const APP_WEB = 'https://app.bento-pop.test';
const DIST_DIR = '.next-e2e';
const ANON_KEY = 'cle-anon-de-test-ne-doit-jamais-fuiter';
const VISIT_SECRET = 'secret-de-visite-ne-doit-jamais-fuiter';
const REVALIDATE_TOKEN = 'jeton-de-purge-de-test';
/** La clé du Supabase de la landing, publique par nature : `NEXT_PUBLIC_`. */
const LANDING_ANON_KEY = 'cle-anon-landing-de-test';

const ENV = {
  ...process.env,
  NEXT_DIST_DIR: DIST_DIR,
  NEXT_PUBLIC_MOBILE_SUPABASE_URL: STUB_URL,
  MOBILE_SUPABASE_ANON_KEY: ANON_KEY,
  // Le Supabase de la landing, sur le même bouchon depuis le chantier 19,
  // pour `/api/episodes`. Il ne sert que la sélection de cette route : le
  // reste de la landing garde son repli, comme sans base.
  NEXT_PUBLIC_SUPABASE_URL: STUB_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: LANDING_ANON_KEY,
  BENTO_VISIT_SECRET: VISIT_SECRET,
  REVALIDATE_TOKEN,
  APPLE_TEAM_ID: 'EQUIPETEST',
  NEXT_PUBLIC_SITE_URL: SITE_URL,
  APP_WEB_URL: APP_WEB,
  NEXT_TELEMETRY_DISABLED: '1',
};

let stub: Awaited<ReturnType<typeof startStub>>;
let app: ChildProcess;

function run(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('node_modules/.bin/next', args, { env: ENV, stdio: 'pipe' });
    let output = '';
    child.stdout?.on('data', (d) => (output += d));
    child.stderr?.on('data', (d) => (output += d));
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`next ${args[0]} a échoué :\n${output}`)),
    );
  });
}

async function waitForApp(): Promise<void> {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${APP_URL}/u/keremasan`);
      if (res.status < 500) return;
    } catch {
      // Le serveur n'écoute pas encore.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("le serveur Next n'a jamais répondu");
}

const stubStats = () =>
  fetch(`${STUB_URL}/__stats`).then(
    (r) => r.json() as Promise<{ requests: number; paths: string[] }>,
  );
const resetStub = () => fetch(`${STUB_URL}/__reset`);
const breakStub = () => fetch(`${STUB_URL}/__fail`);

/** `redirect: 'manual'` : sinon `fetch` suit la 308 et masque le code. */
const get = (path: string) => fetch(`${APP_URL}${path}`, { redirect: 'manual' });

before(
  async () => {
    stub = await startStub(STUB_PORT);
    // Un dossier neuf à chaque lancement : `next build` y laisse les pages que
    // `next start` a rendues à la demande la fois d'avant, et une page restée
    // d'un ancien rendu masquerait une régression. Vu au chantier 20.
    rmSync(DIST_DIR, { recursive: true, force: true });
    await run(['build']);
    app = spawn('node_modules/.bin/next', ['start', '--port', String(APP_PORT)], {
      env: ENV,
      stdio: 'pipe',
    });
    await waitForApp();
  },
  { timeout: 300_000 },
);

after(async () => {
  app?.kill();
  await new Promise<void>((resolve) => stub.close(() => resolve()));
});

describe('codes de statut', () => {
  it('sert un bento publié', async () => {
    const res = await get('/u/keremasan');
    assert.equal(res.status, 200);
  });

  it('renvoie 404 sur un pseudo inconnu', async () => {
    // Et pas 200 avec un message : un 200 se ferait indexer et fausserait
    // toute mesure d'audience.
    assert.equal((await get('/u/inconnu404')).status, 404);
  });

  /**
   * Pseudos réservés à ce test. Sur un système de fichiers insensible à la
   * casse (macOS en développement), le cache ISR ne distingue pas
   * `/u/MaJuScUlE` de `/u/majuscule` : viser ici un pseudo utilisé par un
   * autre test le ferait échouer de façon dépendante de l'ordre. Sous
   * Linux, en CI comme en production, le problème n'existe pas.
   */
  it('redirige en 308 vers l’URL en minuscules', async () => {
    for (const [requested, expected] of [
      ['/u/MaJuScUlE', '/u/majuscule'],
      ['/u/INEXISTANT.CASSE', '/u/inexistant.casse'],
    ]) {
      const res = await get(requested!);
      assert.equal(res.status, 308, `attendu 308 pour ${requested}`);

      // Une seule adresse, dès la première visite : `Headers.get` colle
      // deux `Location` bout à bout, comme Safari, qui ouvrait alors la
      // page 404. Cf. `patches/next@15.5.29.patch`.
      assert.equal(res.headers.get('location'), expected);
    }
  });

  it('sert directement l’URL canonique, sans redirection', async () => {
    const res = await get('/u/keremasan');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('location'), null);
  });

  /**
   * Non-régression de sécurité. `_` est autorisé par la contrainte SQL sur
   * `pseudo` et reste le joker « un caractère » d'ILIKE : `buyt_k` matche
   * `buyt.k` côté base. Sans la vérification d'égalité exacte, cette URL
   * servirait le bento de quelqu'un d'autre.
   */
  it("ne sert pas le bento d'autrui via le joker underscore", async () => {
    const res = await get('/u/buyt_k');
    assert.equal(res.status, 404);
  });

  it('renvoie 200 sur un profil sans bento publié', async () => {
    assert.equal((await get('/u/brouillon')).status, 200);
  });
});

describe('validation avant requête', () => {
  it('rejette les pseudos malformés sans interroger la base', async () => {
    await resetStub();
    const before = (await stubStats()).requests;

    // Les trois derniers tournaient sans fin en redirections, cf. `needsCanonicalRedirect`.
    for (const bad of [
      '%25',
      'ab',
      'a'.repeat(21),
      'kerem-asan',
      'kerem%20asan',
      'Kerem-Asan',
      'Jos%C3%A9',
      '%3Cscript%3E',
    ]) {
      assert.equal((await get(`/u/${bad}`)).status, 404, `attendu 404 pour « ${bad} »`);
    }

    const after = (await stubStats()).requests;
    assert.equal(after, before, `${after - before} requête(s) déclenchée(s) par une URL invalide`);
  });
});

describe('contenu rendu', () => {
  it('affiche les six choix et le pseudo', async () => {
    const html = await (await get('/u/keremasan')).text();
    for (const title of [
      'Interstellar',
      'Severance',
      'Orelsan',
      'La Quete',
      'Squeezie',
      'Japan Expo',
    ]) {
      assert.ok(html.includes(title), `titre absent : ${title}`);
    }
    // La casse choisie par l'utilisateur reste affichée, seule l'URL
    // est normalisée.
    assert.ok(html.includes('@Keremasan'), 'la casse stockée doit rester affichée');
  });

  it('rend une case vide quand la RLS masque l’item, sans « undefined »', async () => {
    const html = await (await get('/u/rejete')).text();
    assert.equal((await get('/u/rejete')).status, 200);
    assert.ok(html.includes('Interstellar'), 'les autres cases doivent rester');
    assert.ok(!/>undefined</.test(html), '« undefined » rendu dans la page');
    assert.ok(!/>null</.test(html), '« null » rendu dans la page');
  });

  it('affiche l’écran « pas encore terminé » sans divulguer de contenu', async () => {
    const html = await (await get('/u/brouillon')).text();
    assert.ok(html.includes('pas encore terminé'), 'message absent');
    assert.ok(!html.includes('Interstellar'), 'un titre a fuité sur un bento non publié');
  });
});

describe('métadonnées', () => {
  const meta = (html: string, key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];

  it('expose des balises de partage complètes et absolues', async () => {
    const html = await (await get('/u/keremasan')).text();

    assert.equal(meta(html, 'og:title'), 'Le bento de @Keremasan');
    assert.ok(meta(html, 'og:description')?.includes('Interstellar'));
    assert.equal(meta(html, 'og:url'), `${SITE_URL}/u/keremasan`);
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image');

    for (const key of ['og:image', 'twitter:image']) {
      const url = meta(html, key);
      assert.ok(url?.startsWith(`${SITE_URL}/`), `${key} n'est pas absolue : ${url}`);
    }
  });

  it('donne une image à partager aux pages qui n’ont pas la leur', async () => {
    for (const page of ['/emissions', '/podcasts', '/blog', '/boutique']) {
      const html = await (await get(page)).text();
      for (const key of ['og:image', 'twitter:image']) {
        assert.equal(meta(html, key), `${SITE_URL}/opengraph-image`, `${key} de ${page}`);
      }
      assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `un seul h1 sur ${page}`);
    }
    const image = await fetch(`${APP_URL}/opengraph-image`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
  });

  it('n’indexe que les bentos mis en avant', async () => {
    const featured = await (await get('/u/keremasan')).text();
    const ordinary = await (await get('/u/buyt.k')).text();
    const draft = await (await get('/u/brouillon')).text();

    assert.equal(meta(featured, 'robots'), 'index, follow');
    assert.equal(meta(ordinary, 'robots'), 'noindex, follow');
    // Une page 200 sans contenu réel serait lue comme un « soft 404 ».
    assert.equal(meta(draft, 'robots'), 'noindex, follow');
  });

  it('n’indexe pas un bento mis en avant dont le compte s’est retiré de la recherche', async () => {
    const res = await get('/u/retire.recherche');
    assert.equal(res.status, 200);
    assert.equal(meta(await res.text(), 'robots'), 'noindex, follow');
  });

  it('sort du sitemap un compte retiré de la recherche, mis en avant ou non', async () => {
    const xml = await (await get('/sitemap.xml')).text();
    // La casse stockée, celle des adresses du sitemap.
    assert.ok(xml.includes(`${SITE_URL}/u/Keremasan`), xml);
    assert.ok(!xml.includes('/u/retire.recherche'), xml);
  });

  it('rend la page quand la base ne connaît pas encore le réglage (avant sa migration)', async () => {
    await fetch(`${STUB_URL}/__avant-20`);
    try {
      const res = await get('/u/avant.vingt');
      assert.equal(res.status, 200);
      assert.ok((await res.text()).includes('Interstellar'));
    } finally {
      await resetStub();
    }
  });

  /**
   * Un bento invité est composé par l'équipe pour un créateur rencontré hors
   * de l'app, et il est presque toujours aussi mis en avant. Les deux
   * pastilles ne peuvent pas coexister sur le même Popy, et c'est « Invité »
   * qui doit gagner : « à la une » est un avis qui se devine, alors que
   * l'origine du contenu ne se déduit de rien. Sans elle, la page attribue à
   * une personne réelle une composition qu'elle n'a pas faite.
   */
  it('affiche « Invité » plutôt que « À la une » sur un bento éditorial', async () => {
    const guest = await (await get('/u/invite')).text();
    assert.ok(guest.includes('Invité'), 'la pastille invité manque');
    assert.ok(!guest.includes('À la une'), 'les deux pastilles s’affichent en même temps');
    assert.ok(guest.includes('Créateur Invité'), 'le nom affiché manque');
  });

  it('garde « À la une » sur un bento de membre mis en avant', async () => {
    const featured = await (await get('/u/keremasan')).text();
    assert.ok(featured.includes('À la une'));
    assert.ok(!featured.includes('>Invité<'), 'un membre ne doit pas être marqué invité');
  });

  /**
   * Chantier 35 : le tampon d'invité, collé au pseudo dans le titre, avec sa
   * bulle. Il dit que le compte est passé dans l'émission, réclamé ou non :
   * la pastille « Invité » s'efface à la réclamation, pas lui.
   */
  it('pose le tampon d’invité dans le titre d’un profil invité, avec sa bulle', async () => {
    const html = await (await get('/u/invite')).text();
    // React sépare « @ » et le pseudo par un commentaire vide : on le retire.
    const h1 = (html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? '').replaceAll('<!-- -->', '');
    assert.match(h1, /@invite/);
    assert.match(h1, /aria-label="Invité de Bento Pop"/, 'le tampon manque dans le titre');
    assert.match(h1, /popovertarget="tampon-invite"/i, 'le tampon n’ouvre pas sa bulle');
    assert.match(html, /<div[^>]*id="tampon-invite"[^>]*popover="auto"/, 'la bulle manque');
    assert.ok(
      html.includes('passé dans l&#x27;émission') || html.includes("passé dans l'émission"),
    );
    assert.ok(
      html.includes('composé par l&#x27;équipe') || html.includes("composé par l'équipe"),
      'un profil pas encore réclamé dit qui a composé son bento',
    );
    assert.ok(html.includes('Invité'), 'la pastille invité reste avant la réclamation');
  });

  it('garde le tampon d’un profil réclamé, sans l’étiquette « Invité »', async () => {
    const html = await (await get('/u/reclame')).text();
    const h1 = html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? '';
    assert.match(h1, /aria-label="Invité de Bento Pop"/, 'le tampon manque');
    assert.ok(!html.includes('>Invité<'), 'la pastille « Invité » doit s’effacer à la réclamation');
    assert.ok(html.includes('À la une'), 'la pastille revient à « À la une » une fois réclamé');
    assert.ok(!html.includes('composé par l'), 'un profil réclamé n’est plus composé par l’équipe');
  });

  it('ne pose aucun tampon sur un membre', async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.ok(!html.includes('Invité de Bento Pop'));
    assert.ok(!html.includes('tampon-invite'));
  });

  it('rend la page sans tampon, avant la migration du chantier 35', async () => {
    await fetch(`${STUB_URL}/__avant-35`);
    try {
      const res = await get('/u/avant.trentecinq');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('@avant.trentecinq'));
      assert.ok(html.includes('Interstellar'), 'le repli doit garder les cases');
      assert.ok(!html.includes('Invité de Bento Pop'), 'pas de tampon sans la colonne');
    } finally {
      await resetStub();
    }
  });

  it('pose le tampon sur l’image de partage d’un profil réclamé, sans retomber sur l’image de marque', async () => {
    const res = await fetch(`${APP_URL}/u/reclame/opengraph-image/bento`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual(jpegSize(bytes), { width: 1200, height: 630 });
    // Un rendu qui échoue retombe sur l'image de marque, valide elle aussi :
    // c'est elle qu'il ne faut pas reconnaître ici.
    const brand = Buffer.from(
      await (await fetch(`${APP_URL}/u/personne.nulle.part/opengraph-image/bento`)).arrayBuffer(),
    );
    assert.ok(!bytes.equals(brand), 'le rendu a échoué et servi l’image de marque');
  });

  it('déclare la bannière Smart App iOS', async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.match(meta(html, 'apple-itunes-app') ?? '', /^app-id=\d+, app-argument=https:\/\//);
  });

  it('déclare une URL canonique', async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.match(html, new RegExp(`<link rel="canonical" href="${SITE_URL}/u/keremasan"`));
  });
});

describe('image Open Graph', () => {
  it('sert un JPEG valide de 1200×630 dans le budget', async () => {
    const res = await fetch(`${APP_URL}/u/keremasan/opengraph-image/bento`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');

    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], 'en-tête JPEG absent');
    assert.ok(bytes.byteLength < 300 * 1024, `${Math.round(bytes.byteLength / 1024)} Ko`);
    assert.deepEqual(jpegSize(bytes), { width: 1200, height: 630 });
  });

  it('rend deux fois le même aperçu, la seconde sans le refabriquer', async () => {
    const read = async () => {
      const start = performance.now();
      const res = await fetch(`${APP_URL}/u/keremasan/opengraph-image/bento`);
      const bytes = Buffer.from(await res.arrayBuffer());
      return { bytes, ms: performance.now() - start };
    };
    const first = await read();
    const second = await read();
    assert.deepEqual(second.bytes, first.bytes);
    assert.ok(second.ms < 150, `${Math.round(second.ms)} ms à la seconde demande`);
  });

  it('sert aussi l’image Twitter', async () => {
    const res = await fetch(`${APP_URL}/u/keremasan/twitter-image/bento`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
  });
});

describe('sécurité et poids', () => {
  it('ne laisse pas fuiter la clé anon ni le secret des visites dans le HTML', async () => {
    for (const route of ['/u/keremasan', '/u/brouillon', '/u/inconnu404']) {
      const html = await (await get(route)).text();
      assert.ok(!html.includes(ANON_KEY), `clé anon présente dans ${route}`);
      assert.ok(!html.includes(VISIT_SECRET), `secret des visites présent dans ${route}`);
    }
  });

  it('tient le budget de poids du HTML', async () => {
    const html = await (await get('/u/keremasan')).text();
    const gzipped = gzipSync(Buffer.from(html)).byteLength;
    assert.ok(gzipped < 60 * 1024, `${Math.round(gzipped / 1024)} Ko compressés`);
  });

  /**
   * Aucun composant client propre au segment : ses fragments JavaScript
   * doivent tous provenir de la mise en page commune, partagée avec les
   * autres pages du site.
   */
  it('n’ajoute aucun fragment JavaScript propre à la page', async () => {
    const manifest = JSON.parse(
      readFileSync(path.join(process.cwd(), DIST_DIR, 'app-build-manifest.json'), 'utf8'),
    ) as { pages: Record<string, string[]> };

    // Chaque route reçoit son propre fichier `page-*.js`, ne serait-ce que
    // pour référencer les composants clients partagés : comparer les noms
    // n'aurait aucun sens. C'est le POIDS qui dit s'il y a du code client
    // en plus, et la référence est une page de contenu comparable.
    const weight = (route: string) =>
      (manifest.pages[route] ?? [])
        .filter((chunk) => chunk.endsWith('.js'))
        .reduce(
          (total, chunk) => total + statSync(path.join(process.cwd(), DIST_DIR, chunk)).size,
          0,
        );

    const own = weight('/u/[pseudo]/page');
    const control = weight('/mentions-legales/page');

    assert.ok(own > 0, 'manifeste illisible');
    assert.ok(
      own <= control,
      `${Math.round(own / 1024)} Ko contre ${Math.round(control / 1024)} Ko pour la page de référence`,
    );
  });
});

describe('structure accessible', () => {
  it('a un seul h1, une langue déclarée, et aucune image sans alt', async () => {
    const html = await (await get('/u/keremasan')).text();

    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'il faut exactement un <h1>');
    assert.ok(html.includes('<html lang="fr"'), 'langue du document absente');

    const withoutAlt = (html.match(/<img\b[^>]*>/g) ?? []).filter((tag) => !tag.includes('alt='));
    assert.deepEqual(withoutAlt, [], 'image sans attribut alt');
  });
});

describe('résilience', () => {
  /**
   * Base injoignable : la page doit répondre 404 proprement, pas une 500
   * avec une trace. Les robots d'aperçu ne réessaient pas sur une 500, et
   * une page d'erreur Next divulguerait la structure interne.
   */
  it('dégrade proprement quand la base est en panne', async () => {
    await breakStub();
    const res = await get('/u/jamais-vu-avant');

    assert.equal(res.status, 404);
    const html = await res.text();
    assert.ok(!html.includes('at async'), 'trace d’exécution divulguée');
    assert.ok(!/Internal Server Error/i.test(html));
    await resetStub();
  });
});

/**
 * Chantier 8. Le bouchon rend 47 visites pour `Keremasan`, zéro pour
 * `buyt.k`, et nul pour `invite`, dont le propriétaire masque ses visites.
 * L'image de comptage se demande ici comme un navigateur derrière le proxy
 * de Coolify : avec un navigateur et un `X-Forwarded-For`.
 */
describe('compteur de visites', () => {
  const BROWSER =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
  const pixel = (query: string, headers: Record<string, string> = {}) =>
    fetch(`${APP_URL}/api/bento-opened${query}`, {
      headers: { 'user-agent': BROWSER, 'x-forwarded-for': '203.0.113.9', ...headers },
    });
  const visitCalls = () =>
    fetch(`${STUB_URL}/__visits`).then((r) => r.json() as Promise<VisitCall[]>);

  it('affiche le compteur à côté de la date, zéro compris', async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.ok(html.includes('>47\u00a0visites<'), 'compteur absent');
    const zero = await (await get('/u/buyt.k')).text();
    assert.ok(zero.includes('>0\u00a0visite<'), '« 0 visite » doit s’afficher');
  });

  it('n’affiche rien quand le propriétaire masque ses visites', async () => {
    const html = await (await get('/u/invite')).text();
    assert.ok(!/\d\u00a0visites?</.test(html), 'un compteur masqué s’affiche');
  });

  it('compte la visite par une image, sans JavaScript', async () => {
    const html = await (await get('/u/keremasan')).text();
    // Le jour dans l'adresse, que React échappe en `&amp;` : sans lui, Safari
    // ressert l'image de la veille sans la redemander.
    assert.match(
      html,
      new RegExp(`src="/api/bento-opened\\?b=${bentoId(1)}&amp;d=\\d{4}-\\d{2}-\\d{2}"`),
      'image de comptage absente, ou sans le jour',
    );

    await resetStub();
    const res = await pixel(`?b=${bentoId(1)}&d=2026-10-23`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/gif');
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(res.headers.get('x-bento-visit'), 'recorded');
    assert.deepEqual(await visitCalls(), [
      { p_bento: bentoId(1), p_fingerprint: `203.0.113.9|${BROWSER}`, p_secret: VISIT_SECRET },
    ]);
  });

  it('n’interroge pas la base pour un robot, un préchargement ou une adresse malformée', async () => {
    await resetStub();
    for (const [query, headers, expected] of [
      [`?b=${bentoId(1)}`, { 'user-agent': 'facebookexternalhit/1.1' }, 'bot'],
      [`?b=${bentoId(1)}`, { 'sec-purpose': 'prefetch;prerender' }, 'prefetch'],
      ['?b=b-1', {}, 'invalid'],
      ['', {}, 'invalid'],
    ] as const) {
      const res = await pixel(query, headers);
      assert.equal(
        res.headers.get('x-bento-visit'),
        expected,
        `${query} ${JSON.stringify(headers)}`,
      );
      // La même image dans tous les cas : jamais d'image cassée chez le visiteur.
      assert.equal(res.headers.get('content-type'), 'image/gif');
    }
    assert.equal((await stubStats()).requests, 0);
  });
});

/** Lit les dimensions dans le marqueur SOF d'un JPEG. */
function jpegSize(buffer: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1]!;
    const length = buffer.readUInt16BE(offset + 2);
    // SOF0 à SOF15, hors marqueurs non liés à la trame.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

/**
 * Chantier 16. Le compte `deuxbentos` du bouchon rend sa relation en
 * TABLEAU, la forme que PostgREST prend une fois `bentos_user_id_key` levée,
 * et porte deux bentos publiés : `mon-bento`, principal, et `hebdo-38`.
 */
describe('plusieurs bentos par compte', () => {
  it('sert toujours le bento principal à l’adresse du compte', async () => {
    const res = await get('/u/deuxbentos');
    assert.equal(res.status, 200);
    const html = await res.text();
    // `hebdo-38` est publié en février, `mon-bento` en décembre : si le choix
    // se faisait sur « le premier venu » ou sur la date, ce test tomberait.
    assert.ok(html.includes('/u/deuxbentos/hebdo-38'), 'le second doit être accessible');
  });

  it('donne au second bento sa propre adresse', async () => {
    const res = await get('/u/deuxbentos/hebdo-38');
    assert.equal(res.status, 200);
    assert.ok((await res.text()).includes('@deuxbentos'));
  });

  it('renvoie 404 sur une adresse de bento qui n’existe pas', async () => {
    // Et surtout pas le bento principal : un lien mort ne doit pas afficher
    // silencieusement autre chose que ce qu'il nomme.
    assert.equal((await get('/u/deuxbentos/jamais-publie')).status, 404);
  });

  it('canonise le second bento sur sa propre adresse', async () => {
    const html = await (await get('/u/deuxbentos/hebdo-38')).text();
    assert.ok(
      html.includes(`${SITE_URL}/u/deuxbentos/hebdo-38`),
      'la canonique doit nommer le bento',
    );
  });

  it('canonise le principal sur l’adresse du compte, même servi sous son slug', async () => {
    const res = await get('/u/deuxbentos/mon-bento');
    assert.equal(res.status, 200);
    const html = await res.text();
    // Deux URL pour un même contenu se départagent par la canonique, et c'est
    // l'adresse du compte qui gagne : c'est elle qui circule déjà.
    assert.ok(html.includes(`${SITE_URL}/u/deuxbentos"`), 'la canonique doit être celle du compte');
    assert.ok(
      !html.includes(`${SITE_URL}/u/deuxbentos/mon-bento"`),
      'et surtout pas celle sous le slug',
    );
  });

  it('ne montre aucune autre adresse à un compte qui n’a qu’un bento', async () => {
    // `/u/<pseudo>/opengraph-image/...` existe de toute façon : c'est la
    // navigation entre bentos qui ne doit pas apparaître.
    const seul = await (await get('/u/keremasan')).text();
    assert.ok(!seul.includes('Les autres bentos de ce compte'), 'rien ne doit changer pour eux');

    const plusieurs = await (await get('/u/deuxbentos')).text();
    assert.ok(plusieurs.includes('Les autres bentos de ce compte'), 'témoin du même test');
  });
});

/**
 * Chantier 21 : la page d'un compte suit l'app. Le Popy choisi, les anciens
 * pseudos redirigés pour toujours, et les autres bentos du compte en entier,
 * dans l'ordre de la liste de l'app.
 */
describe('profil', () => {
  // La même lecture que la section des métadonnées.
  const meta = (html: string, key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];

  it('montre le Popy choisi plutôt que celui du pseudo', async () => {
    // Le témoin : le pseudo seul tirerait un autre Popy.
    assert.notEqual(popyKeyForPseudo('popy.choisi'), 'diable');
    const html = await (await get('/u/popy.choisi')).text();
    assert.ok(html.includes('popy-diable'), 'le Popy choisi');
    assert.ok(!html.includes(`popy-${popyKeyForPseudo('popy.choisi')}`), 'et non celui du pseudo');
  });

  it('redirige un ancien pseudo pour toujours, vers la forme canonique', async () => {
    const res = await get('/u/ancien.nom');
    assert.equal(res.status, 308);
    assert.equal(res.headers.get('location'), '/u/nouveau.nom');
  });

  it('redirige un ancien pseudo, le bento nommé compris', async () => {
    const res = await get('/u/ancien.nom/hebdo-1');
    assert.equal(res.status, 308);
    assert.equal(res.headers.get('location'), '/u/nouveau.nom/hebdo-1');
  });

  it('sert l’aperçu d’un ancien pseudo, celui du compte d’aujourd’hui', async () => {
    const res = await get('/u/ancien.nom/opengraph-image/bento');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
  });

  it('liste les autres bentos en entier, le plus récent d’abord', async () => {
    const html = await (await get('/u/troisbentos')).text();
    const list = html.slice(html.indexOf('Ses autres bentos'));
    assert.ok(list.length < html.length, 'la liste est là');
    const recent = list.indexOf('href="/u/troisbentos/hebdo-recent"');
    const ancien = list.indexOf('href="/u/troisbentos/ancien-hebdo"');
    assert.ok(recent > 0 && ancien > recent, 'le plus récent d’abord');
    // Chacun en entier : sa boîte, nommée par son titre.
    assert.ok(list.includes('aria-label="hebdo-recent, un bento de @troisbentos"'));
    assert.ok(list.includes('aria-label="ancien-hebdo, un bento de @troisbentos"'));
  });

  it('range la bande comme la liste qu’elle résume', async () => {
    const html = await (await get('/u/troisbentos')).text();
    const nav = html.slice(html.indexOf('Les autres bentos de ce compte'), html.indexOf('</nav>'));
    assert.ok(nav.indexOf('hebdo-recent') < nav.indexOf('ancien-hebdo'), nav);
  });

  it('met le principal en tête sous un bento nommé', async () => {
    const html = await (await get('/u/troisbentos/ancien-hebdo')).text();
    const list = html.slice(html.indexOf('Ses autres bentos'));
    const principal = list.indexOf('href="/u/troisbentos"');
    assert.ok(principal > 0 && principal < list.indexOf('href="/u/troisbentos/hebdo-recent"'));
    assert.ok(list.includes('Bento principal'));
  });

  it('ne change rien à un compte qui n’a qu’un bento', async () => {
    assert.ok(!(await (await get('/u/keremasan')).text()).includes('Ses autres bentos'));
  });

  it('rend la page et dit « introuvable » d’un ancien pseudo, avant la migration', async () => {
    await fetch(`${STUB_URL}/__avant-21`);
    try {
      const res = await get('/u/avant.vingtetun');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('Interstellar'));
      // Le repli ne retire que la colonne du 21 : `searchable` reste lu.
      assert.equal(meta(html, 'robots'), 'noindex, follow');
      assert.equal((await get('/u/ancien.avant')).status, 404);
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 12 : le pourquoi des cases, sous la boîte et « Compose le tien »,
 * rendu au serveur. Une page sans pourquoi ne change pas, et une base d'avant
 * la migration rend la page comme avant.
 */
describe('le pourquoi par case', () => {
  it('montre les pourquoi sous la boîte, dans le HTML', async () => {
    const res = await get('/u/avec.pourquoi');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Pourquoi ces choix'), 'section absente');
    assert.ok(html.includes('Le premier film vu au cinéma avec mon père.'));
    assert.ok(html.includes('Le refrain de mes vacances 🎶'));
    // Après l'appel à l'action, comme les crédits.
    assert.ok(html.indexOf('Pourquoi ces choix') > html.indexOf('Compose le tien'));
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'il faut exactement un <h1>');
    assert.ok(gzipSync(Buffer.from(html)).byteLength < 60 * 1024);
  });

  it('ne change rien à un bento sans pourquoi', async () => {
    assert.ok(!(await (await get('/u/keremasan')).text()).includes('Pourquoi ces choix'));
  });

  it('rend la page quand la base ne connaît pas encore les pourquoi (avant sa migration)', async () => {
    await fetch(`${STUB_URL}/__avant-12`);
    try {
      const res = await get('/u/avant.douze');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('Interstellar'));
      assert.ok(!html.includes('Pourquoi ces choix'));
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 23 (D16) : les nombres d'abonnés dans la ligne de date, comme dans
 * l'app, sans demande, ni liste, ni bouton. L'espace insécable avant le mot
 * ne vient que d'eux.
 */
describe('les abonnés', () => {
  it("dit le nombre d'abonnés, et lui seul", async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.ok(html.includes('4 abonnés'), 'nombre absent');
    assert.ok(!html.includes('2 abonnements'), "les abonnements ne viennent qu'à défaut d'abonné");
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'il faut exactement un <h1>');
  });

  it("à défaut d'abonné, celui des abonnements", async () => {
    assert.ok((await (await get('/u/buyt.k')).text()).includes('3 abonnements'));
  });

  it("sans abonné ni abonnement, la ligne d'avant", async () => {
    const html = await (await get('/u/invite')).text();
    assert.ok(!html.includes(' abonné'));
    assert.ok(!html.includes(' abonnement'));
  });

  it('rend la page quand la base ne connaît pas encore la fonction (avant sa migration)', async () => {
    await fetch(`${STUB_URL}/__avant-23`);
    try {
      const res = await get('/u/avant.vingttrois');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('Interstellar'));
      assert.ok(!html.includes(' abonné'));
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 25 : les réseaux sous l'identité (D15), en liens d'utilisateur, et
 * la page d'avant quand la base ne les connaît pas encore.
 */
describe('les réseaux', () => {
  // Le pied de page porte les comptes de Bento Pop : on ne compte donc que
  // les liens d'un utilisateur, les seuls en `ugc`.
  const userLinks = (html: string) =>
    html.match(/<a [^>]*rel="nofollow noopener noreferrer ugc"[^>]*>/g) ?? [];

  it('montre les deux liens, chacun vers son réseau', async () => {
    const links = userLinks(await (await get('/u/keremasan')).text());
    assert.equal(links.length, 2, `${links.length} liens d'utilisateur`);
    assert.ok(
      links[0]?.includes('href="https://www.instagram.com/keremasan_ig/"'),
      `Instagram : ${links[0]}`,
    );
    assert.ok(
      links[1]?.includes('href="https://www.tiktok.com/@keremasan.tt"'),
      `TikTok : ${links[1]}`,
    );
    assert.ok(
      links.every((a) => a.includes('target="_blank"')),
      'un lien de réseau ouvre un nouvel onglet',
    );
  });

  it('un seul réseau, un seul lien', async () => {
    const links = userLinks(await (await get('/u/buyt.k')).text());
    assert.equal(links.length, 1, `${links.length} liens d'utilisateur`);
    assert.ok(links[0]?.includes('tiktok.com/@buytk'), `TikTok : ${links[0]}`);
  });

  it('sans lien, rien', async () => {
    assert.equal(userLinks(await (await get('/u/invite')).text()).length, 0);
  });

  it('rend la page quand la base ne connaît pas encore la fonction (avant sa migration)', async () => {
    await fetch(`${STUB_URL}/__avant-25`);
    try {
      const res = await get('/u/avant.vingtcinq');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('Interstellar'), 'la page doit se rendre');
      assert.equal(userLinks(html).length, 0, 'aucun lien avant la migration');
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 27 : les succès sous la page d'un compte et d'un bento (D13), dans
 * l'ordre du catalogue (D22), lus d'un bloc par le lecteur d'écran (D12), et
 * la page d'avant quand la base ne les connaît pas encore.
 *
 * Chantier 42 (§9) : le catalogue de la base, sa Popy et sa teinte, et « 4
 * sur 11 » à droite de l'intitulé, comme le profil d'un autre dans l'app
 * (b04) ; sans le catalogue, la section du 27.
 */
describe('les succès', () => {
  /** La section des succès, ou `null` quand la page n'en a pas. */
  const section = (html: string) =>
    /<section aria-labelledby="bento-succes"[\s\S]*?<\/section>/.exec(html)?.[0] ?? null;
  /** Ce que le lecteur d'écran lit de chaque médaille. */
  const labels = (html: string) =>
    [
      ...(/<ul[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '').matchAll(
        /<span class="sr-only">([^<]*)<\/span>/g,
      ),
    ].map((m) => (m[1] ?? '').replace(/&#x27;/g, "'"));
  /** « 4 sur 11 », à droite de l'intitulé, ou `null`. */
  const tally = (html: string) =>
    /<p data-tally[^>]*>([^<]*)<span class="sr-only"> obtenus<\/span><\/p>/.exec(html)?.[1] ?? null;
  /** Le fond du rond de chaque médaille. */
  const colors = (html: string) =>
    [...html.matchAll(/style="background-color:(#[0-9a-f]{6})"/g)].map((m) => m[1]);

  it("montre ses obtenus dans l'ordre du catalogue, sur leur teinte, sans la clé inconnue", async () => {
    const html = section(await (await get('/u/keremasan')).text());
    assert.ok(html, 'la section doit être là');
    assert.deepEqual(labels(html), ['Premier bento', 'Défricheur', 'Éclaireur', 'Ancien']);
    assert.equal((html.match(/<li/g) ?? []).length, 4);
    assert.ok(html.includes('>Premier bento</span>'), 'le nom se lit sous le Popy');
    assert.equal(tally(html), '4 sur 11', 'les obtenus sur les onze, la ligne sans titre sautée');
    assert.deepEqual(
      colors(html),
      ['#ffc845', '#7fdaeb', '#b5d88a', '#c3a8ff'],
      'yolk, ramune, wasabi, shiso',
    );
    assert.ok(html.includes('popy-intello-enerve'), 'Ancien a la Popy du catalogue, une des neuf');
  });

  it("sur la page d'un bento aussi (D13)", async () => {
    const html = section(await (await get('/u/troisbentos/hebdo-recent')).text());
    assert.ok(html, 'la section doit être là');
    assert.deepEqual(labels(html), ['Premier bento', 'Trois bentos']);
    assert.equal(tally(html), '2 sur 11');
  });

  it('sans succès, rien', async () => {
    assert.equal(section(await (await get('/u/buyt.k')).text()), null);
  });

  it('rend la page quand la base ne connaît pas encore la fonction (avant sa migration)', async () => {
    await fetch(`${STUB_URL}/__avant-27`);
    try {
      const res = await get('/u/avant.vingtsept');
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('Interstellar'), 'la page doit se rendre');
      assert.equal(section(html), null, 'aucun succès avant la migration');
    } finally {
      await resetStub();
    }
  });

  it('sans le catalogue (avant la migration du 42), la section du 27 (D12)', async () => {
    await fetch(`${STUB_URL}/__avant-42`);
    try {
      const res = await get('/u/avant.quarantedeux');
      assert.equal(res.status, 200);
      const html = section(await res.text());
      assert.ok(html, 'la section doit être là');
      assert.deepEqual(labels(html), [
        'Premier bento : un bento publié',
        "Défricheur : un item validé par l'équipe",
      ]);
      assert.equal(tally(html), null, 'pas de compte sans le catalogue');
      assert.deepEqual(colors(html), ['#fbbf24', '#3b82a8'], "les couleurs d'avant");
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 48 (w01) : « Sa collection » après « Succès », comptée comme
 * l'album de l'app, cachée sans vignette (D3) ; « Compose le tien » gagne sa
 * phrase collection allumée (D4) ; la page d'avant tant que la base n'a pas
 * la migration du 43.
 */
describe('sa collection', () => {
  /** La section, ou `null` quand la page n'en a pas. */
  const section = (html: string) =>
    /<section aria-labelledby="bento-collection"[\s\S]*?<\/section>/.exec(html)?.[0] ?? null;
  /** Ce que le lecteur d'écran lit de chaque boîte. */
  const boxes = (html: string) =>
    [...html.matchAll(/<span class="sr-only">([\s\S]*?)<\/span>/g)].map((m) => text(m[1] ?? ''));
  /** Le texte d'un bout de page, sans balises ni espaces insécables. */
  const text = (html: string) =>
    html
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const blurb = 'tu gagnes aussi des vignettes';

  it('montre le compte, les boîtes complètes et l’étagère, après les succès', async () => {
    const page = await (await get('/u/keremasan')).text();
    const html = section(page);
    assert.ok(html, 'la section doit être là');
    assert.ok(
      page.indexOf('id="bento-succes"') < page.indexOf('id="bento-collection"'),
      'après « Succès »',
    );
    assert.ok(
      text(html).includes('Sa collection 4 vignettes sur 8 4 vignettes sur 8 1 boîte complète'),
    );
    assert.deepEqual(boxes(html), [
      'Les Popys, 3 vignettes sur 3, complète',
      'La bande, 1 vignette sur 2',
      'Les répliques, 0 vignette sur 2',
      'Japan Expo 2027, 0 vignette sur 1',
    ]);
    assert.ok(!html.includes('×2'), 'ni doubles sur l\u2019étagère');
    // Le dessin du design : le couvercle de la boîte complète, les cases des autres.
    assert.equal((html.match(/class="mbp-vgb__lid[" ]/g) ?? []).length, 1);
    assert.ok(html.includes('class="mbp-scope'), 'les jetons du dessin');
    assert.ok(page.includes(blurb), '« Compose le tien » parle des vignettes');
  });

  it('sans vignette : la phrase, pas la section (D3, D4)', async () => {
    const page = await (await get('/u/buyt.k')).text();
    assert.equal(section(page), null);
    assert.ok(page.includes(blurb));
  });

  it('rend la page d’avant quand la base ne connaît pas encore la collection', async () => {
    await fetch(`${STUB_URL}/__avant-43`);
    try {
      const res = await get('/u/avant.quarantehuit');
      assert.equal(res.status, 200);
      const page = await res.text();
      assert.ok(page.includes('Interstellar'), 'la page doit se rendre');
      assert.equal(section(page), null, 'aucune collection avant la migration');
      assert.ok(!page.includes(blurb), 'ni la phrase des vignettes');
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 48 (w03) : la page d'une vignette, `/vignette/<code>`, pour qui
 * n'a pas l'app. Elle ne lit pas la base (D1), ne s'indexe pas, ne met
 * jamais le code dans son titre, et propose le store du téléphone.
 *
 * Avant « la boîte partagée » : la redirection d'un ancien pseudo finit ses
 * lectures après sa réponse, et brouillerait le compte de celles d'ici.
 */
describe('la page d’une vignette', () => {
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  const ANDROID =
    'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
  const page = (path: string, userAgent?: string) =>
    fetch(`${APP_URL}${path}`, {
      redirect: 'manual',
      headers: userAgent ? { 'user-agent': userAgent } : {},
    });
  const stores = (html: string) => ({
    apple: html.includes('apps.apple.com'),
    google: html.includes('play.google.com/store'),
  });

  it('montre le code nettoyé comme l’app, sans lire la base', async () => {
    const before = (await stubStats()).requests;
    const res = await page('/vignette/k7mx-2qpa');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Une vignette t’attend'));
    assert.ok(html.includes('>K7MX-2QPA</span>'), 'le code en grand, coupé comme la carte');
    assert.ok(html.includes('K 7 M X 2 Q P A'), 'lu signe par signe');
    assert.ok(html.includes('Copier le code'));
    assert.ok(
      html.includes('mbp-vg__panel--dos'),
      'le dos d\u2019une vignette, au dessin du design',
    );
    assert.deepEqual((await stubStats()).paths.slice(before), [], 'aucune lecture de la base (D1)');
  });

  it('jamais indexée, jamais le code dans le titre ni l’aperçu', async () => {
    const html = await (await page('/vignette/RAMUNE')).text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    const head = /<head>[\s\S]*?<\/head>/.exec(html)?.[0] ?? '';
    assert.ok(head.includes('<title>Une vignette t’attend · Bento Pop</title>'));
    const banner = /<meta name="apple-itunes-app" content="([^"]*)"\/>/.exec(head);
    assert.equal(
      banner?.[1]?.split(', ')[1],
      `app-argument=${SITE_URL}/vignette/RAMUNE`,
      'la bannière de Safari',
    );
    assert.ok(
      !head.replace(banner![0], '').includes('RAMUNE'),
      'le code n’est que dans la bannière',
    );
  });

  it('« Ouvrir dans l’app » mène à la feuille du code, nettoyé', async () => {
    const html = await (await page('/vignette/k7mx-2qpa')).text();
    assert.ok(html.includes('href="bentopop://vignette/K7MX2QPA"'));
  });

  it('un iPhone avec l’app ouvre ces adresses dans l’app', async () => {
    const aasa = (await (await page('/.well-known/apple-app-site-association')).json()) as {
      applinks: { details: Array<{ appID: string; paths: string[] }> };
    };
    assert.deepEqual(aasa.applinks.details, [
      {
        appID: 'EQUIPETEST.com.bentopop.mobile',
        paths: ['/u/*', '/vignette/*', '/echange/*', '/quiz*'],
      },
    ]);
  });

  it('un lien qui ne peut pas être un code : 404', async () => {
    assert.equal((await page('/vignette/K7M')).status, 404);
    assert.equal((await page('/vignette/ABCDEFGHJKLMN')).status, 404);
  });

  it('le store du téléphone, les deux ailleurs', async () => {
    assert.deepEqual(stores(await (await page('/vignette/RAMUNE', IPHONE)).text()), {
      apple: true,
      google: false,
    });
    assert.deepEqual(stores(await (await page('/vignette/RAMUNE', ANDROID)).text()), {
      apple: false,
      google: true,
    });
    assert.deepEqual(stores(await (await page('/vignette/RAMUNE')).text()), {
      apple: true,
      google: true,
    });
  });
});

/**
 * Chantier 47 (§5) : la page d'un échange en vrai, `/echange/<jeton>`, pour
 * qui lit le QR d'un ami sans l'app. Elle ne lit pas la base et ne dit ni
 * qui, ni quoi.
 */
describe('la page d’un échange', () => {
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  const TOKEN = 'ABCDEFGH2345';
  const page = (path: string, userAgent?: string) =>
    fetch(`${APP_URL}${path}`, {
      redirect: 'manual',
      headers: userAgent ? { 'user-agent': userAgent } : {},
    });

  it('dit quoi faire sans l’app, sans lire la base', async () => {
    const before = (await stubStats()).requests;
    const res = await page(`/echange/${TOKEN}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Un échange t’attend'));
    assert.ok(html.includes('Lis un nouveau code'));
    assert.ok(html.includes('apps.apple.com') && html.includes('play.google.com/store'));
    assert.ok(!html.includes('bentopop://'), 'sur un ordinateur, pas de lien vers l’app');
    assert.deepEqual((await stubStats()).paths.slice(before), [], 'aucune lecture de la base');
  });

  it('sur un téléphone, ouvre l’échange dans l’app déjà là', async () => {
    const html = await (await page(`/echange/${TOKEN.toLowerCase()}`, IPHONE)).text();
    assert.ok(html.includes(`href="bentopop://echange/${TOKEN}"`));
    assert.ok(!html.includes('play.google.com/store'), 'le store du téléphone seulement');
  });

  it('jamais indexée, jamais le jeton dans l’en-tête', async () => {
    const html = await (await page(`/echange/${TOKEN}`)).text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    const head = /<head>[\s\S]*?<\/head>/.exec(html)?.[0] ?? '';
    assert.ok(head.includes('<title>Un échange t’attend · Bento Pop</title>'));
    assert.ok(!head.includes(TOKEN));
  });

  it('un lien qui ne peut pas être un jeton : 404', async () => {
    for (const bad of ['ABCDEFGH234', 'ABCDEFGH2340', 'ABCDEFGH23456', 'K7MX2QPA']) {
      assert.equal((await page(`/echange/${bad}`)).status, 404, bad);
    }
  });
});

/**
 * Les badges officiels des stores (D42 de la roadmap de la collection), aux
 * règles d'Apple et de Google : Apple d'abord, Google à côté, et la mention
 * des marques une seule fois par page.
 */
describe('les badges des stores', () => {
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  const APPLE = 'alt="Télécharger dans l’App Store"';
  const GOOGLE = 'alt="Disponible sur Google Play"';
  const MENTIONS = ['des marques d’Apple Inc.', 'Google Play est une marque de Google LLC.'];
  /** Le contenu de la page, sans les données que Next répète plus bas. */
  const content = async (path: string, userAgent?: string) => {
    const res = await fetch(`${APP_URL}${path}`, {
      headers: userAgent ? { 'user-agent': userAgent } : {},
    });
    return /<main[\s\S]*?<\/main>/.exec(await res.text())?.[0] ?? '';
  };
  const count = (html: string, text: string) => html.split(text).length - 1;

  for (const path of [
    '/u/keremasan',
    '/vignette/RAMUNE',
    '/echange/ABCDEFGH2345',
    `/boite/keremasan/${BOX_POPYS}`,
  ]) {
    it(`Apple d’abord, Google à côté, la mention une fois : ${path}`, async () => {
      const html = await content(path);
      assert.equal(count(html, APPLE), 1);
      assert.equal(count(html, GOOGLE), 1);
      assert.ok(html.indexOf(APPLE) < html.indexOf(GOOGLE), 'Apple d’abord');
      for (const mention of MENTIONS) assert.equal(count(html, mention), 1, mention);
    });
  }

  it('la page introuvable les porte aussi', async () => {
    // Next l'envoie en données, que le navigateur compose : pas de `<main>`
    // dans la réponse, on lit les textes.
    const html = await (await get('/u/inconnu404')).text();
    assert.equal(count(html, 'Télécharger dans l’App Store'), 1);
    assert.equal(count(html, 'Disponible sur Google Play'), 1);
    for (const mention of MENTIONS) assert.equal(count(html, mention), 1, mention);
  });

  it('un seul badge sur un téléphone, avec la mention', async () => {
    const html = await content('/vignette/RAMUNE', IPHONE);
    assert.equal(count(html, APPLE), 1);
    assert.equal(count(html, GOOGLE), 0);
    for (const mention of MENTIONS) assert.equal(count(html, mention), 1, mention);
  });

  it('les deux fichiers sont servis tels quels', async () => {
    const sources = [...(await content('/u/keremasan')).matchAll(/src="([^"]+\.svg)"/g)].map(
      (m) => m[1]!,
    );
    assert.equal(sources.length, 2, sources.join(', '));
    for (const source of sources) {
      const res = await get(source);
      assert.equal(res.status, 200, source);
      assert.match(res.headers.get('content-type') ?? '', /image\/svg\+xml/);
      assert.ok((await res.text()).includes('<svg'));
    }
  });
});

/** Le bouton vers l'app web (chantier 51), dans le menu de toutes les pages. */
describe('le lien vers l’app web', () => {
  for (const path of ['/', '/mentions-legales']) {
    it(`« Mon Bento » dans le menu et dans le panneau du téléphone : ${path}`, async () => {
      const html = await (await get(path)).text();
      const links = [
        ...html.matchAll(/<a [^>]*href="https:\/\/app\.bento-pop\.test\/"[^>]*>([\s\S]*?)<\/a>/g),
      ];
      const labels = links.map((m) => m[1]!.replace(/<[^>]+>/g, '').trim());
      assert.equal(labels.filter((l) => l === 'Mon Bento').length, 2, labels.join(', '));
    });
  }

  it('et sous les badges, sur la page d’un bento', async () => {
    const html = await (await get('/u/keremasan')).text();
    assert.ok(html.includes('Compose dans ton navigateur'));
  });
});

/**
 * Chantier 46 (e04) : l'écran du stand d'un salon, `/stand/<clé>`. L'adresse
 * vaut le QR : jamais en cache, jamais indexée, jamais citée ailleurs.
 */
describe('l’écran du stand', () => {
  it('se rend sans le menu ni le pied de page du site, jamais en cache', async () => {
    const res = await get(`/stand/${STAND_LIVE}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    const html = await res.text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.ok(html.includes('Ouvre l’appareil photo de ton téléphone'));
    assert.ok(html.includes('Japan Expo 2027'));
    assert.ok(!html.includes('<footer'), 'sans pied de page');
    assert.ok(!html.includes(ANON_KEY), 'la clé anonyme reste au serveur');
  });

  it('en pause, le message remplace le code', async () => {
    const html = await (await get(`/stand/${STAND_PAUSED}`)).text();
    assert.ok(html.includes('Une petite pause'));
    assert.ok(!html.includes('Ouvre l’appareil photo'));
  });

  it('donne son état à la page, sans cache', async () => {
    const res = await get(`/stand/${STAND_LIVE}/etat`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await res.json(), {
      state: 'live',
      event: 'Japan Expo 2027',
      logoUrl: null,
      popy: 'content',
      remaining: 113,
      lastDay: false,
      token: 'YDBLKGUVM536',
      secondsLeft: 22.4,
    });
  });

  it('404 pour une clé inconnue ou révoquée, sans lire la base pour une clé mal formée', async () => {
    for (const path of [`/stand/${'c'.repeat(32)}`, '/stand/japan-expo']) {
      assert.equal((await get(path)).status, 404, path);
      assert.equal((await get(`${path}/etat`)).status, 404, `${path}/etat`);
    }
    await resetStub();
    await get('/stand/japan-expo/etat');
    assert.equal((await stubStats()).requests, 0);
  });

  it('503 quand la base ne répond pas : la page reste debout et réessaie', async () => {
    await breakStub();
    try {
      assert.equal((await get(`/stand/${STAND_LIVE}/etat`)).status, 503);
      const res = await get(`/stand/${STAND_LIVE}`);
      assert.equal(res.status, 200);
      assert.ok((await res.text()).includes('Connexion perdue, on réessaie'));
    } finally {
      await resetStub();
    }
  });
});

/**
 * Chantier 48 (w02) : la boîte partagée, `/boite/<pseudo>/<série>`, et son
 * aperçu de lien. Une boîte complète d'un compte gardé, rien d'autre.
 */
describe('la boîte partagée', () => {
  const metaOf = (html: string, key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1] ?? null;
  const words = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '');

  it('montre la boîte complète, à qui elle est, et mène à sa collection', async () => {
    const res = await get(`/boite/keremasan/${BOX_POPYS}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<h1[^>]*>Les Popys<\/h1>/);
    assert.ok(html.includes('Boîte complète'));
    assert.ok(words(html).includes('3 sur 3 dans la collection de @Keremasan'), 'à qui elle est');
    assert.ok(html.includes('href="/u/keremasan#bento-collection"'), '« Voir sa collection »');
    assert.ok(html.includes('Compose le tien'));
    assert.equal((html.match(/class="mbp-vgb__case"/g) ?? []).length, 3, 'ses trois cases');
    assert.ok(!html.includes('class="mbp-vgb__lid'), 'ouverte, sans couvercle');
    assert.ok(!html.includes('mbp-vgb__count'), 'sans les doubles');
    assert.equal(metaOf(html, 'robots'), 'noindex, follow');
    assert.equal(metaOf(html, 'og:title'), 'Les Popys, boîte complète de @Keremasan');
    assert.match(
      metaOf(html, 'og:image') ?? '',
      /\/boite\/keremasan\/[0-9a-f-]+\/opengraph-image\/boite/,
    );
    assert.match(metaOf(html, 'twitter:image') ?? '', /\/twitter-image\/boite/);
  });

  it('se garde en cache : la deuxième visite ne lit plus la base', async () => {
    await resetStub();
    assert.equal((await get(`/boite/keremasan/${BOX_POPYS}`)).status, 200);
    assert.equal((await stubStats()).requests, 0);
  });

  it('son aperçu est un JPEG de 1200 × 630, distinct de l’image de marque', async () => {
    const image = async (path: string) => {
      const res = await fetch(`${APP_URL}${path}`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/jpeg');
      return Buffer.from(await res.arrayBuffer());
    };
    const box = await image(`/boite/keremasan/${BOX_POPYS}/opengraph-image/boite`);
    const brand = await image(`/boite/keremasan/${BOX_BANDE}/opengraph-image/boite`);
    assert.deepEqual(jpegSize(box), { width: 1200, height: 630 });
    assert.ok(!box.equals(brand), 'la boîte est dessinée, pas le repli de marque');
  });

  it('une légendaire de salon porte son numéro et l’étiquette du salon (46)', async () => {
    const res = await get(`/boite/brouillon/${BOX_SALON}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('<span class="mbp-vg__stamp"><b>37</b><i>/200</i></span>'));
    assert.ok(html.includes('<span class="mbp-vg__event">Japan Expo 2027</span>'));
    assert.ok(html.includes('exemplaire 37 sur 200'), 'lu par le lecteur d’écran');
    const preview = await fetch(`${APP_URL}/boite/brouillon/${BOX_SALON}/opengraph-image/boite`);
    assert.equal(preview.headers.get('content-type'), 'image/jpeg');
  });

  it('un compte sans bento publié a sa boîte, sans « Voir sa collection »', async () => {
    const res = await get(`/boite/brouillon/${BOX_POPYS}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(words(html).includes('3 sur 3 dans la collection de @brouillon'));
    assert.ok(!html.includes('Voir sa collection'));
  });

  it('404 pour tout le reste : pas complète, pas gardé, inconnue, mal formée', async () => {
    for (const path of [
      `/boite/keremasan/${BOX_BANDE}`,
      `/boite/buyt.k/${BOX_POPYS}`,
      `/boite/personne.nulle.part/${BOX_POPYS}`,
      '/boite/keremasan/48000000-0000-4000-8000-0000000000ff',
      '/boite/keremasan/les-popys',
    ]) {
      assert.equal((await get(path)).status, 404, path);
    }
  });

  it('redirige la casse et l’ancien pseudo vers la même boîte', async () => {
    // Un pseudo à part : le disque d'un Mac ignore la casse, et rendrait la
    // page déjà gardée de `keremasan`, comme pour `/u/` plus haut.
    const upper = await get(`/boite/MaJuScUlE/${BOX_POPYS}`);
    assert.equal(upper.status, 308);
    assert.equal(upper.headers.get('location'), `/boite/majuscule/${BOX_POPYS}`);
    const moved = await get(`/boite/ancien.nom/${BOX_POPYS}`);
    assert.equal(moved.status, 308);
    assert.equal(moved.headers.get('location'), `/boite/nouveau.nom/${BOX_POPYS}`);
  });
});

/**
 * Chantier 49 : la base prévient le site par la page du compte, et lui seul
 * sait que la boîte partagée en dépend. Sans la purge, la boîte d'un compte
 * supprimé resterait servie depuis le cache.
 */
describe('un compte supprimé', () => {
  const purge = (paths: string[], token = REVALIDATE_TOKEN) =>
    fetch(`${APP_URL}/api/revalidate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ paths }),
    });
  const page = '/u/keremasan';
  const box = `/boite/keremasan/${BOX_POPYS}`;
  const boxImage = `${box}/opengraph-image/boite`;
  const bytes = async (path: string) => Buffer.from(await (await get(path)).arrayBuffer());

  after(async () => {
    // Le compte revient pour la suite, et ses pages aussi.
    await resetStub();
    await purge([page]);
  });

  it('refuse une purge sans le bon jeton', async () => {
    assert.equal((await purge([page], 'mauvais-jeton')).status, 401);
  });

  it('sa page et sa boîte partent dès que la base prévient le site', async () => {
    await resetStub();
    assert.equal((await purge([page])).status, 200);
    assert.equal((await get(page)).status, 200);
    assert.equal((await get(box)).status, 200);
    const boxBefore = await bytes(boxImage);

    await fetch(`${STUB_URL}/__supprime?pseudo=keremasan`);
    assert.equal((await get(box)).status, 200, 'encore en cache : la purge a bien un effet');

    const res = await purge([page, '/sitemap.xml']);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { revalidated: [page, '/sitemap.xml'] });
    assert.equal((await get(page)).status, 404);
    assert.equal((await get(box)).status, 404);
    assert.ok(!(await bytes(boxImage)).equals(boxBefore), 'l’aperçu de sa boîte');
  });
});

/**
 * Chantier 49 : ce que les pages légales disent de la collection. Une phrase
 * retirée par mégarde laisserait un traitement sans annonce.
 */
describe('la collection dans les pages légales', () => {
  const words = async (path: string) =>
    (await (await get(path)).text())
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, ' ');

  it('la confidentialité dit ce qui est gardé, pourquoi et jusqu’à quand', async () => {
    const text = await words('/confidentialite');
    assert.equal(text.match(/Collection de vignettes/g)?.length, 2, 'données et bases légales');
    assert.ok(text.includes('Vignettes, capsules, codes utilisés et échanges'), 'la durée');
    assert.ok(text.includes('les capsules et les codes, jamais'), 'ce qui n’est pas public');
    // Chantier 47 : l'histoire d'une vignette montre des pseudos.
    assert.ok(text.includes('Échanges de vignettes'), 'les échanges');
    assert.ok(
      text.includes('de ne pas apparaître dans la recherche'),
      'et comment n’y être pas nommé',
    );
  });

  it('la confidentialité dit qui voit un j’aime, les anciens compris (chantier 54)', async () => {
    const text = await words('/confidentialite');
    assert.ok(text.includes('qui a aimé ce bento'), 'la liste du propriétaire');
    assert.ok(text.includes("y compris pour les j'aime donnés avant cette version"), 'les anciens');
    assert.equal(text.includes('la liste des personnes non'), false, 'plus la promesse d’avant');
  });

  it('la confidentialité dit les jours de visite, et comment s’y opposer (chantier 56)', async () => {
    const text = await words('/confidentialite');
    assert.equal(text.match(/Jours de visite de l'app/g)?.length, 2, 'données et bases légales');
    assert.ok(text.includes('depuis le 11 mai 2026'), 'le passé est repris');
    assert.ok(text.includes("les jours de visite d'un compte sont effacés"), 'et s’efface');
    assert.ok(
      (await words('/suppression-compte')).includes('les jours où tu as ouvert'),
      'la suppression les emporte',
    );
  });

  it('la confidentialité dit les quiz joués, qui les voit, et qu’ils partent (chantier 58)', async () => {
    const text = await words('/confidentialite');
    assert.ok(text.includes('sa première réponse à chaque question'), 'ce qui est gardé');
    assert.ok(text.includes("Personne d'autre ne les voit"), 'qui les voit');
    assert.ok(text.includes('corriger les questions et leur niveau'), 'la finalité');
    assert.ok(text.includes('Quiz joués, réponses et questions signalées'), 'la durée');
    const deletion = await words('/suppression-compte');
    assert.ok(deletion.includes('tes quiz, tes réponses'), 'la suppression les emporte');
    assert.ok(deletion.includes('dans les totaux de chaque question'), 'et dit ce qui reste');
  });

  it('les mentions disent que rien ne s’achète, la suppression que tout part', async () => {
    assert.ok((await words('/mentions-legales')).includes("Rien ne s'achète"));
    const deletion = await words('/suppression-compte');
    assert.ok(deletion.includes('ta collection de vignettes'));
    assert.ok(deletion.includes('ton pseudo quitte son histoire'), 'chantier 47');
  });
});

/**
 * Chantier 19 : les épisodes que l'app range dans « La table ». Le bouchon
 * rend aussi un épisode programmé et un épisode sans date, sans filtrer :
 * c'est à la route de les écarter, et elle doit aussi demander à la base le
 * filtre du catalogue.
 */
describe('épisodes pour l’app', () => {
  type Episode = Record<string, unknown> & { id: string };
  const episodes = async () =>
    ((await (await get('/api/episodes')).json()) as { episodes: Episode[] }).episodes;
  const episodeQueries = () =>
    fetch(`${STUB_URL}/__episodes`).then((r) => r.json() as Promise<EpisodeQuery[]>);

  it('rend les épisodes publiés du plus récent au plus ancien, sans programmé ni épisode sans date', async () => {
    await resetStub();
    const res = await get('/api/episodes');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
    assert.equal(
      res.headers.get('cache-control'),
      'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
    );
    const { episodes: list } = (await res.json()) as { episodes: Episode[] };
    assert.deepEqual(
      list.map((e) => e.id),
      ['show-1', 'podcast-1', 'show-2', 'podcast-a-remplacer', 'podcast-2', 'podcast-3'],
    );
  });

  it('ouvre sur le site un podcast que sa plateforme n’a pas encore repris', async () => {
    const byId = Object.fromEntries((await episodes()).map((e) => [e.id, e]));
    assert.equal(byId['podcast-a-remplacer']?.platform, 'site');
    assert.equal(
      byId['podcast-a-remplacer']?.openUrl,
      `${SITE_URL}/podcasts/ambiance-tokyo-a-la-maison`,
    );
  });

  it('ouvre YouTube pour une émission, la plateforme du podcast pour un podcast', async () => {
    const byId = Object.fromEntries((await episodes()).map((e) => [e.id, e]));
    assert.equal(byId['show-1']?.openUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(byId['show-1']?.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    assert.equal(byId['show-2']?.thumbnailUrl, 'https://cdn.bento-pop.test/miniature.jpg');
    assert.equal(
      byId['podcast-1']?.openUrl,
      'https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk',
    );
    assert.equal(
      byId['podcast-2']?.openUrl,
      'https://podcasts.apple.com/fr/podcast/id1234567890?i=1000650000001',
    );
    assert.equal(byId['podcast-3']?.openUrl, 'https://www.deezer.com/episode/700000001');
  });

  it('donne à un podcast de quoi être écouté dans l’app, et rien de tel à une émission (chantier 37)', async () => {
    const byId = Object.fromEntries((await episodes()).map((e) => [e.id, e]));
    const podcast = byId['podcast-1'];
    assert.equal(podcast?.audioUrl, 'https://cdn.bento-pop.test/fuji.mp3');
    assert.equal(podcast?.description, 'Le manga face aux catastrophes.');
    assert.deepEqual(podcast?.chapters, [
      { label: 'Le mont Fuji', startSeconds: 0 },
      { label: 'Fukushima', startSeconds: 900 },
    ]);
    // La pochette, par l'optimiseur du site.
    assert.equal(
      podcast?.coverUrl,
      `${SITE_URL}/_next/image?url=${encodeURIComponent('https://i.ytimg.com/vi/fuji/hq.jpg')}&w=1080&q=75`,
    );
    // Sans la sienne, celle de l'émission.
    assert.equal(byId['podcast-2']?.coverUrl, 'https://cdn.bento-pop.test/emission.png');
    assert.equal(byId['podcast-2']?.audioUrl, null);
    for (const field of ['audioUrl', 'coverUrl', 'description', 'chapters']) {
      assert.ok(!(field in (byId['show-1'] ?? {})), field);
    }
  });

  it('demande à la base les seuls épisodes publiés, sans date ou à date passée', async () => {
    await resetStub();
    const before = Date.now();
    await get('/api/episodes');
    const after = Date.now();
    const queries = await episodeQueries();
    assert.deepEqual(queries.map((q) => q.table).sort(), [
      'landing_podcast_episodes',
      'landing_show_episodes',
    ]);
    for (const q of queries) {
      assert.deepEqual(q.params.status, ['eq.published'], q.table);
      const or = q.params.or?.[0] ?? '';
      const at = or.match(/^\(published_at\.is\.null,published_at\.lte\.(.+)\)$/)?.[1];
      assert.ok(at, `${q.table} : filtre de visibilité absent, « ${or} »`);
      // L'heure de la requête, et non une heure figée au démarrage du serveur.
      const time = Date.parse(at);
      assert.ok(time >= before - 1000 && time <= after + 1000, `${q.table} : filtre daté du ${at}`);
    }
  });

  it('répond 503 sans cache quand la base ne répond pas', async () => {
    await breakStub();
    const res = await get('/api/episodes');
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    await resetStub();
  });
});

/**
 * Chantier 36 : les articles du blog que l'app range dans « La table » et
 * dessine elle-même. Le bouchon rend aussi un article programmé et un article
 * sans date, sans filtrer : c'est aux routes de les écarter, et elles doivent
 * aussi demander à la base le filtre du blog.
 */
describe('articles pour l’app', () => {
  type Article = Record<string, unknown> & { id: string };
  const blogQueries = () =>
    fetch(`${STUB_URL}/__blog`).then((r) => r.json() as Promise<EpisodeQuery[]>);
  const CACHE = 'public, max-age=60, s-maxage=60, stale-while-revalidate=300';

  const assertVisibility = (q: EpisodeQuery, before: number, after: number) => {
    assert.deepEqual(q.params.status, ['eq.published']);
    const at = (q.params.or?.[0] ?? '').match(
      /^\(published_at\.is\.null,published_at\.lte\.(.+)\)$/,
    )?.[1];
    assert.ok(at, `filtre de visibilité absent, « ${q.params.or?.[0]} »`);
    // L'heure de la requête, et non une heure figée au démarrage du serveur.
    const time = Date.parse(at);
    assert.ok(time >= before - 1000 && time <= after + 1000, `filtre daté du ${at}`);
  };

  it('rend les articles visibles du plus récent au plus ancien, sans programmé ni article sans date', async () => {
    await resetStub();
    const res = await get('/api/blog');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
    assert.equal(res.headers.get('cache-control'), CACHE);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    const { articles } = (await res.json()) as { articles: Article[] };
    assert.deepEqual(
      articles.map((a) => a.id),
      ['blog-2', 'blog-1'],
    );
    assert.deepEqual(articles[1], {
      id: 'blog-1',
      slug: 'control-resonant-univers-lore',
      title: "Control Resonant : l'univers de Control sort de sa boîte",
      excerpt: 'Le chapô.',
      coverUrl: 'https://cdn.bento-pop.test/blog-media/covers/a.webp',
      coverAlt: 'Jesse Faden face au Bureau',
      category: { slug: 'jeux-video', name: 'Jeux vidéo' },
      publishedAt: '2026-11-27T07:00:00.000Z',
      readingMinutes: 4,
    });
    // Une couverture en http n'est pas rendue ; les microsecondes de la base
    // sont ramenées à la milliseconde.
    assert.equal(articles[0]?.coverUrl, null);
    assert.equal(articles[0]?.publishedAt, '2026-11-30T13:27:16.123Z');
  });

  it('demande à la base les 30 derniers articles publiés, sans date ou à date passée', async () => {
    await resetStub();
    const before = Date.now();
    await get('/api/blog');
    const after = Date.now();
    const queries = await blogQueries();
    assert.equal(queries.length, 1);
    const q = queries[0]!;
    assertVisibility(q, before, after);
    assert.deepEqual(q.params.order, ['published_at.desc.nullslast,created_at.desc']);
    assert.deepEqual(q.params.limit, ['30']);
  });

  it('rend un article entier : auteurs, document tel que rangé, épisodes liés visibles', async () => {
    await resetStub();
    const before = Date.now();
    const res = await get('/api/blog/control-resonant-univers-lore');
    const after = Date.now();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), CACHE);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    const { article } = (await res.json()) as {
      article: Article & {
        authors: unknown;
        content: unknown;
        episodes: Array<Record<string, unknown>>;
      };
    };
    assert.equal(article.id, 'blog-1');
    assert.equal(article.readingMinutes, 4);
    assert.deepEqual(article.authors, [
      { name: 'Dark Hifus', nick: 'Le Captain' },
      { name: 'Keremasan', nick: 'Le Monteur' },
    ]);
    assert.deepEqual(article.content, BLOG_DOC);
    assert.deepEqual(
      article.episodes.map((e) => [e.id, e.platform, e.openUrl]),
      [
        ['show-lie', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
        ['podcast-lie', 'site', `${SITE_URL}/podcasts/ambiance-tokyo-a-la-maison`],
      ],
    );
    const queries = await blogQueries();
    assert.equal(queries.length, 1);
    assertVisibility(queries[0]!, before, after);
    assert.deepEqual(queries[0]!.params.slug, ['eq.control-resonant-univers-lore']);
    assert.deepEqual(queries[0]!.params.limit, ['1']);
  });

  it('répond 404 sans cache pour un article programmé, sans date ou inconnu', async () => {
    await resetStub();
    for (const slug of ['article-programme', 'article-sans-date', 'article-inconnu']) {
      const res = await get(`/api/blog/${slug}`);
      assert.equal(res.status, 404, slug);
      assert.equal(res.headers.get('cache-control'), 'no-store', slug);
    }
  });

  it('répond 404 à une adresse qui ne peut pas être celle d’un article, sans interroger la base', async () => {
    await resetStub();
    for (const slug of ['Control-Resonant', 'a_b', '-a', '%C3%A9t%C3%A9', 'a'.repeat(201)]) {
      const res = await get(`/api/blog/${slug}`);
      assert.equal(res.status, 404, slug);
    }
    assert.deepEqual(await blogQueries(), []);
  });

  it('répond 503 sans cache quand la base ne répond pas', async () => {
    await breakStub();
    for (const path of ['/api/blog', '/api/blog/control-resonant-univers-lore']) {
      const res = await get(path);
      assert.equal(res.status, 503, path);
      assert.equal(res.headers.get('cache-control'), 'no-store', path);
    }
    await resetStub();
  });
});

describe('/api/thermometre/app (chantier 38)', () => {
  const URL_ = `${APP_URL}/api/thermometre/app`;
  const vote = JSON.stringify({
    weekId: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
    optionId: 'a',
  });

  it('refuse un vote sans jeton ou à jeton illisible, sans cache ni indexation', async () => {
    const variants: Record<string, string>[] = [{}, { authorization: 'Basic x' }];
    for (const headers of variants) {
      const res = await fetch(URL_, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: vote,
      });
      assert.equal(res.status, 401);
      assert.deepEqual(await res.json(), { error: 'unauthorized' });
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    }
  });

  it('refuse une lecture à jeton illisible', async () => {
    const res = await fetch(URL_, { headers: { authorization: 'Basic x' } });
    assert.equal(res.status, 401);
  });

  it('répond 503 sans cache quand la clé de service manque', async () => {
    const res = await get('/api/thermometre/app');
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'unavailable' });
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });
});

describe('images fixes de la newsletter', () => {
  it('sert chaque image sous /newsletter/, en PNG, à sa taille', async () => {
    for (const image of NEWSLETTER_PUBLIC_IMAGES) {
      const res = await get(image.path);
      assert.equal(res.status, 200, image.path);
      assert.equal(res.headers.get('content-type'), 'image/png', image.path);
      assert.equal(pngWidth(new Uint8Array(await res.arrayBuffer())), image.width, image.path);
    }
  });
});

describe('la boutique', () => {
  const post = (body: string) =>
    fetch(`${APP_URL}/api/boutique/panier`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

  it('liste les articles publiés, pas les brouillons, et la nav mène à la boutique', async () => {
    const res = await get('/boutique');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(
      html.includes('T-shirt e2e') && html.includes('Stickers e2e'),
      'les deux fiches publiées',
    );
    assert.ok(!html.includes('Brouillon e2e'), 'le brouillon reste caché');
    assert.ok(html.includes('href="/boutique/tshirt-e2e"'));
    assert.ok(html.includes('href="/boutique"'), 'lien « Boutique » de la nav');
    assert.ok(html.includes('25,00'), 'prix en euros');
  });

  it('sert une fiche avec son offre en JSON-LD et ses tailles, épuisée comprise', async () => {
    const res = await get('/boutique/tshirt-e2e');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('"@type":"Product"'), 'Product en JSON-LD');
    assert.ok(html.includes('"price":"25.00"') && html.includes('"priceCurrency":"EUR"'));
    assert.ok(html.includes('https://schema.org/InStock'));
    assert.ok(html.includes('aria-label="S, plus que 2"'), 'stock bas affiché');
    assert.ok(html.includes('aria-label="M, épuisé"'), 'taille épuisée');
    assert.ok(html.includes('Coton bio, imprimé Popy.'), 'description rendue');
    assert.ok(html.includes('Convention e2e'), 'retrait sur un événement');
    assert.ok(
      html.includes('<link rel="canonical" href="https://bento-pop.test/boutique/tshirt-e2e"/>'),
    );
  });

  it('renvoie 404 pour une fiche inconnue ou en brouillon', async () => {
    assert.equal((await get('/boutique/inconnu-e2e')).status, 404);
    assert.equal((await get('/boutique/brouillon-e2e')).status, 404);
  });

  it('sert le panier hors de l’index des moteurs', async () => {
    const res = await get('/boutique/panier');
    assert.equal(res.status, 200);
    assert.ok((await res.text()).includes('<meta name="robots" content="noindex, follow"/>'));
  });

  it('relit le panier en base : prix et stock de la base, variante inconnue signalée', async () => {
    const unknown = '00000000-0000-4000-b000-000000000099';
    const res = await post(
      JSON.stringify({
        lines: [
          { variantId: shopVariantId(1), quantity: 3, unitPriceCents: 1 },
          { variantId: unknown, quantity: 1 },
          { variantId: 'pas-un-uuid', quantity: 1 },
          { variantId: shopVariantId(4), quantity: 1 },
        ],
      }),
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = (await res.json()) as {
      open: boolean;
      paymentReady: boolean;
      shipping: { feeCents: number; freeFromCents: number | null };
      pickups: { title: string }[];
      lines: {
        variantId: string;
        available: boolean;
        unitPriceCents?: number;
        stock?: number;
        quantity: number;
      }[];
    };
    assert.equal(body.open, true);
    assert.equal(body.paymentReady, false, 'pas de clé Stripe : paiement inactif');
    assert.deepEqual(body.shipping, {
      feeCents: 590,
      freeFromCents: 5000,
      delayLabel: 'Expédié sous 5 jours ouvrés',
    });
    assert.deepEqual(
      body.pickups.map((p) => p.title),
      ['Convention e2e'],
    );
    assert.equal(body.lines.length, 3, 'l’identifiant illisible est écarté');
    const [tshirt, missing, draft] = body.lines;
    assert.equal(tshirt?.available, true);
    assert.equal(tshirt?.unitPriceCents, 2500, 'le prix vient de la base, pas du navigateur');
    assert.equal(tshirt?.stock, 2);
    assert.equal(
      tshirt?.quantity,
      3,
      'la quantité demandée est rendue telle quelle, le panier l’ajuste',
    );
    assert.deepEqual(missing, { available: false, variantId: unknown, quantity: 1 });
    assert.equal(draft?.available, false, 'une variante d’un brouillon n’est pas en vente');
  });

  it('refuse un panier illisible, et répond 503 quand la base ne répond pas', async () => {
    assert.equal((await post('pas du json')).status, 400);
    await breakStub();
    const res = await post(
      JSON.stringify({ lines: [{ variantId: shopVariantId(1), quantity: 1 }] }),
    );
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    await resetStub();
  });

  it('reste debout quand la base ne répond pas : boutique vide, pas d’erreur', async () => {
    await breakStub();
    const res = await get('/boutique');
    assert.equal(res.status, 200);
    assert.ok((await res.text()).includes('Le merch arrive'));
    await resetStub();
  });

  it('met la boutique et ses fiches au sitemap', async () => {
    const xml = await (await get('/sitemap.xml')).text();
    assert.ok(xml.includes('<loc>https://bento-pop.test/boutique</loc>'));
    assert.ok(xml.includes('<loc>https://bento-pop.test/boutique/tshirt-e2e</loc>'));
    assert.ok(!xml.includes('brouillon-e2e'));
    assert.ok(
      xml.includes('<loc>https://bento-pop.test/cgv</loc>'),
      'les CGV définitives au sitemap',
    );
  });

  it('sert les CGV définitives, indexées, avec l’encadré des garanties et le formulaire type', async () => {
    const res = await get('/cgv');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('<meta name="robots" content="index, follow"/>'), 'CGV indexées');
    assert.ok(!html.includes('Version provisoire'), 'plus de bandeau de brouillon');
    assert.ok(
      html.includes('L. 217-1 à L. 217-32 du code de la consommation'),
      'encadré des garanties',
    );
    assert.ok(html.includes('pendant une durée de deux ans à compter de la découverte du défaut'));
    assert.ok(html.includes('Rayez la mention inutile'), 'formulaire type');
    assert.ok(html.includes('href="/boutique/retractation"'), 'lien vers la rétractation en ligne');
    assert.ok(
      html.includes('Société Médiation Professionnelle'),
      'le médiateur de la consommation',
    );
    assert.ok(
      html.includes('RCS Le Mans 992 458 091') && html.includes('tel:+33677119925'),
      'RCS et téléphone',
    );
    assert.ok(!html.includes('[À compléter : '), 'plus rien à compléter');
    assert.ok(
      html
        .replaceAll('<!-- -->', '')
        .includes('SAS (La Maison du Tee-shirt), puis imprimés aux visuels de Bento Pop') &&
        html.includes('FR356161_11LHHS'),
      'les t-shirts déclarés par le fournisseur (D29)',
    );
  });

  it('sans clé Stripe : paiement et webhook répondent 503, le panier reste servi', async () => {
    const checkout = await fetch(`${APP_URL}/api/boutique/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lines: [{ variantId: shopVariantId(1), quantity: 1 }],
        delivery: { kind: 'shipping' },
      }),
    });
    assert.equal(checkout.status, 503);
    assert.equal(checkout.headers.get('cache-control'), 'no-store');
    assert.equal(((await checkout.json()) as { error: string }).error, 'unavailable');
    const webhook = await fetch(`${APP_URL}/api/boutique/stripe`, {
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=faux' },
      body: '{}',
    });
    assert.equal(webhook.status, 503);
  });

  it('page de remerciement sans paiement : « non abouti », hors index', async () => {
    const res = await get('/boutique/merci?session_id=cs_test_inconnu1234567');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Paiement non abouti'));
    assert.ok(html.includes('<meta name="robots" content="noindex, nofollow"/>'));
  });

  it('la page d’une facture n’est jamais mise en cache ni indexée', async () => {
    const res = await get('/boutique/facture/00000000-0000-4000-8000-000000000001');
    assert.ok([404, 503].includes(res.status), String(res.status));
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  });

  it('montre « Renoncer au contrat ici » et les CGV en pied de page, et sert le formulaire', async () => {
    for (const path of ['/', '/boutique', '/mentions-legales']) {
      const html = await (await get(path)).text();
      assert.ok(
        html.includes('>Renoncer au contrat ici</a>'),
        `rétractation en pied de page de ${path}`,
      );
      assert.ok(html.includes('href="/cgv"'), `CGV en pied de page de ${path}`);
    }
    const res = await get('/boutique/retractation');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Confirmer la rétractation'));
    assert.ok(html.includes('9 rue des Chênes'), 'adresse de retour');
    assert.ok(html.includes('<meta name="robots" content="noindex, follow"/>'));
  });
});
