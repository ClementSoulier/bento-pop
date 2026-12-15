#!/usr/bin/env node
/**
 * La passe des textes : sortir les fiches sans texte, puis ranger ceux qu'on a
 * écrits. Chantier 53 ; la marche à suivre est dans
 * `docs/MON-BENTO-POP-CATALOG.md` §17.
 *
 * Le script ne cherche rien et n'écrit aucun texte lui-même : c'est la personne,
 * ou l'agent, qui fait la passe. Il donne la liste, vérifie les règles, range.
 * Il ne parle qu'à notre base.
 *
 * Usage, depuis la racine du monorepo :
 *   pnpm --filter @bento-pop/admin catalog:about                    # la liste
 *   pnpm --filter @bento-pop/admin catalog:about -- --posees        # celles d'un bento publié
 *   pnpm --filter @bento-pop/admin catalog:about -- --limit 40
 *   pnpm --filter @bento-pop/admin catalog:about -- --revoir        # et celles déjà cherchées
 *   pnpm --filter @bento-pop/admin catalog:about -- --ranger passe.json            # contrôle
 *   pnpm --filter @bento-pop/admin catalog:about -- --ranger passe.json --apply    # écrit
 *
 * Sans `--apply`, rien n'est écrit en base.
 *
 * Dans le fichier, pour chaque fiche :
 *   - `texte` : les deux phrases ; `null` si rien de sûr n'a été trouvé (la fiche
 *     revient à l'équipe) ; laissé vide, la fiche est passée ;
 *   - `sousTitreTrouve` : facultatif, rangé seulement s'il n'y en avait pas ;
 *   - `sources` : deux adresses au moins, gardées dans le fichier.
 *
 * Il ne remplace jamais un texte déjà là, et saute une fiche dont le titre a
 * changé depuis la sortie de la liste.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aboutProblems, canHaveAbout, tidyAbout } from '../src/lib/item-about.ts';
import { createMobileRest, loadAdminEnv } from './lib/catalog.mjs';

loadAdminEnv();
const rest = createMobileRest();
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const value = (name) => (has(name) ? args[args.indexOf(name) + 1] : undefined);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

console.log(`Base : ${new URL(rest.base).host}`);

const types = await rest.selectAll('item_types', 'select=id,key&order=id.asc');
const typeKey = new Map(types.map((type) => [type.id, type.key]));
const COLUMNS =
  'id,title,subtitle,year,type_id,image_url,external_source,external_id,about,about_checked_at';
const items = await rest.selectAll('items', `select=${COLUMNS}&status=eq.validated&order=id.asc`);
const asAbout = (item) => ({
  title: item.title,
  subtitle: item.subtitle,
  typeKey: typeKey.get(item.type_id) ?? '',
});

if (has('--ranger')) await store(value('--ranger'));
else await list();

/** Écrit la liste à remplir, les fiches les plus vues d'abord. */
async function list() {
  const placed = await rest.selectAll(
    'bento_items',
    'select=item_id,bentos!inner(published_at)&bentos.published_at=not.is.null&order=bento_id.asc,category_id.asc',
  );
  const bentos = new Map();
  for (const row of placed) bentos.set(row.item_id, (bentos.get(row.item_id) ?? 0) + 1);

  const empty = items.filter((item) => !item.about);
  const possible = empty.filter((item) => canHaveAbout(asAbout(item)));
  const checked = possible.filter((item) => item.about_checked_at);
  let todo = has('--revoir') ? possible : possible.filter((item) => !item.about_checked_at);
  if (has('--posees')) todo = todo.filter((item) => bentos.has(item.id));
  todo.sort(
    (a, b) =>
      (bentos.get(b.id) ?? 0) - (bentos.get(a.id) ?? 0) || a.title.localeCompare(b.title, 'fr'),
  );
  const total = todo.length;
  const limit = Number(value('--limit') ?? 0);
  if (limit > 0) todo = todo.slice(0, limit);

  console.log(`${items.length} fiches validées, ${items.length - empty.length} avec leur texte.`);
  console.log(`${empty.length - possible.length} dont il n'y a rien à dire (« Chez moi »).`);
  console.log(`${checked.length} déjà cherchées sans rien de sûr : à écrire par l'équipe.`);
  console.log(
    `${total} à écrire${todo.length < total ? `, dont ${todo.length} dans la liste` : ''}.`,
  );
  if (todo.length === 0) return;

  const out = resolve(root, '.context/passes', `${new Date().toISOString().slice(0, 10)}.json`);
  mkdirSync(dirname(out), { recursive: true });
  const rows = todo.map((item) => ({
    id: item.id,
    type: typeKey.get(item.type_id),
    titre: item.title,
    sousTitre: item.subtitle,
    annee: item.year,
    image: Boolean(item.image_url),
    bentos: bentos.get(item.id) ?? 0,
    source: item.external_id ? `${item.external_source}:${item.external_id}` : null,
    texte: '',
    sources: [],
  }));
  // `wx` : une liste déjà remplie ne s'écrase pas.
  try {
    writeFileSync(out, `${JSON.stringify(rows, null, 2)}\n`, {
      flag: has('--refaire') ? 'w' : 'wx',
    });
    console.log(`Liste : ${out}`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log(`Liste déjà sortie aujourd'hui, gardée telle quelle : ${out}`);
    console.log('« --refaire » la remplace, et perd ce qui y est écrit.');
  }
}

/** Contrôle un fichier rempli, puis le range avec `--apply`. */
async function store(path) {
  if (!path || path.startsWith('--')) throw new Error('--ranger attend le chemin du fichier');
  const rows = JSON.parse(
    readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), path), 'utf8'),
  );
  const byId = new Map(items.map((item) => [item.id, item]));
  const ready = [];
  const refused = [];
  let skipped = 0;
  for (const row of rows) {
    if (row.texte === '' || row.texte === undefined) {
      skipped += 1;
      continue;
    }
    const item = byId.get(row.id);
    const found = row.sousTitreTrouve?.trim() || null;
    const problems = [];
    if (!item) problems.push('fiche introuvable, ou plus validée');
    else if (item.title !== row.titre) problems.push(`le titre est devenu « ${item.title} »`);
    else if (item.about) problems.push('a déjà un texte');
    if (item && row.texte !== null) {
      const subtitle = item.subtitle ?? found;
      problems.push(...aboutProblems(row.texte, { ...asAbout(item), subtitle }));
      const links = new Set((row.sources ?? []).filter((link) => /^https?:\/\//.test(link)));
      if (links.size < 2) problems.push(`${links.size} source sur 2`);
    }
    if (problems.length > 0) refused.push({ row, problems });
    else ready.push({ row, item, found: item.subtitle ? null : found });
  }

  for (const { row, problems } of refused) console.log(`✖ ${row.titre} : ${problems.join(' ; ')}`);
  const forTeam = ready.filter(({ row }) => row.texte === null);
  console.log(`${ready.length - forTeam.length} textes prêts, ${forTeam.length} pour l'équipe.`);
  console.log(`${refused.length} refusés, ${skipped} laissés vides.`);
  for (const { row } of forTeam)
    console.log(`  à écrire par l'équipe : ${row.titre} (${row.type})`);
  if (!has('--apply')) {
    console.log("Rien n'est écrit. Ajoute --apply pour ranger.");
    return;
  }

  let written = 0;
  for (const { row, item, found } of ready) {
    const body =
      row.texte === null
        ? { about_checked_at: new Date().toISOString() }
        : { about: tidyAbout(row.texte), about_checked_at: null };
    if (found) body.subtitle = found;
    // Le titre et l'absence de texte sont revérifiés au moment d'écrire.
    const query = new URLSearchParams({
      id: `eq.${row.id}`,
      title: `eq.${item.title}`,
      about: 'is.null',
      select: 'id',
    });
    const response = await fetch(`${rest.base}/rest/v1/items?${query}`, {
      method: 'PATCH',
      headers: { ...rest.headers, prefer: 'return=representation' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${row.titre} → ${response.status} ${await response.text()}`);
    const changed = await response.json();
    if (changed.length === 1) written += 1;
    else console.log(`✖ ${row.titre} : a changé entre-temps, laissé tel quel`);
  }
  console.log(`${written} fiches écrites sur ${ready.length}.`);
}
