/**
 * La réserve de questions : reprendre la base d'Anjou Pop Corner, puis sortir,
 * contrôler et ranger un lot vérifié. Chantier 57 ; la marche à suivre est au §6 de
 * `docs/UX-57-RESERVE-DE-QUESTIONS.md`.
 *
 * Le script ne cherche rien et n'écrit aucune question : c'est la personne, ou
 * l'agent, qui fait la passe. Il ne parle qu'à notre base.
 *
 * Usage, depuis la racine du monorepo :
 *   pnpm --filter @bento-pop/admin quiz:questions                                   # où on en est
 *   pnpm --filter @bento-pop/admin quiz:questions -- --reprendre sauvegarde.sql     # contrôle
 *   pnpm --filter @bento-pop/admin quiz:questions -- --sortir 40
 *   pnpm --filter @bento-pop/admin quiz:questions -- --sortir 40 --rayon musique
 *   pnpm --filter @bento-pop/admin quiz:questions -- --ranger lot.json              # contrôle
 *
 * Reprendre et ranger n'écrivent rien sans l'un des deux :
 *   --apply           écrit dans la base de l'environnement ;
 *   --sql sortie.sql  prépare le SQL à coller, quand la clé n'est pas sur la machine.
 *
 * Les fichiers de questions vont dans `.context/`, jamais dans le dépôt : il est
 * public, et les réponses y sont en clair (D18).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { contentOf, payloadOf, quizRefusal, type QuizFiguresJson } from '../src/lib/quiz';
import {
  checkPassRow,
  importSql,
  passSql,
  planImport,
  readApcDump,
  suggestWorks,
  type CatalogWork,
  type PassRow,
  type PassWrite,
} from '../src/lib/quiz-import';
import { createMobileRest, loadAdminEnv } from './lib/catalog.mjs';

loadAdminEnv();
const args = process.argv.slice(2);
const has = (name: string) => args.includes(name);
const value = (name: string) => {
  const found = has(name) ? args[args.indexOf(name) + 1] : undefined;
  return found?.startsWith('--') ? undefined : found;
};
const root = resolve(__dirname, '../../..');
const given = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);

// Le SQL seul n'a besoin d'aucune base.
let client: ReturnType<typeof createMobileRest> | null = null;
function base() {
  if (client) return client;
  client = createMobileRest();
  console.log(`Base : ${new URL(client.base).host}`);
  return client;
}

async function main() {
  if (has('--reprendre')) await importDump(value('--reprendre'));
  else if (has('--sortir')) await list(Number(value('--sortir') ?? 40));
  else if (has('--ranger')) await store(value('--ranger'));
  else await figures();
}

main().catch((error: unknown) => {
  console.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});

/** Écrit un fichier de SQL, sans jamais en remplacer un. */
function writeSql(sql: string) {
  const path = value('--sql');
  if (!path) throw new Error('--sql attend le chemin du fichier à écrire');
  writeFileSync(given(path), sql, { flag: 'wx' });
  console.log(`SQL prêt, à jouer sur la base de l'app : ${given(path)}`);
}

async function figures() {
  const { statuses, to_review, tags }: QuizFiguresJson = await base().rpc('admin_quiz_figures', {});
  console.log(
    `${statuses.ready} prêtes dont ${to_review} à relire, ${statuses.doubt} à trancher, ${statuses.to_check} à vérifier, ${statuses.discarded} écartées.`,
  );
  for (const t of tags) console.log(`  ${t.label} : ${t.ready} prêtes, ${t.waiting} en attente`);
}

async function importDump(path: string | undefined) {
  if (!path) throw new Error('--reprendre attend le chemin de la sauvegarde');
  const plan = planImport(readApcDump(readFileSync(given(path), 'utf8')));
  console.log(`${plan.questions.length} questions de pop culture, sans doublon.`);
  console.log(`${plan.incomplete} sans leurs quatre réponses, à compléter.`);
  console.log(`${plan.twins} doublons retirés, ${plan.outside} questions laissées dehors.`);
  if (plan.questions.length === 0) throw new Error('Rien à reprendre dans ce fichier.');
  if (has('--sql')) return writeSql(importSql(plan.questions));
  if (!has('--apply')) return console.log("Rien n'est écrit. Ajoute --apply, ou --sql.");
  const added = await base().rpc('admin_quiz_import', { p_questions: plan.questions });
  console.log(`${added} questions ajoutées, toutes « à vérifier ».`);
}

type QuestionRow = Record<string, unknown> & {
  id: string;
  revision: number;
  origin_ref: string | null;
  quiz_question_tags: { tag_key: string }[];
  quiz_question_items: { item_id: string }[];
};

/** Un lot à vérifier : les œuvres des bentos d'abord, puis les rayons les moins fournis. */
async function list(size: number) {
  if (!Number.isInteger(size) || size < 1) throw new Error('--sortir attend un nombre');
  const rest = base();
  const [rows, works, { tags }] = await Promise.all([
    rest.selectAll(
      'quiz_questions',
      'select=id,revision,origin_ref,prompt,emojis,good,wrong,note,level,sources,quiz_question_tags(tag_key),quiz_question_items(item_id)&status=eq.to_check&order=id.asc',
    ) as Promise<QuestionRow[]>,
    catalog(),
    rest.rpc('admin_quiz_figures', {}) as Promise<QuizFiguresJson>,
  ]);
  const ready = new Map(tags.filter((t) => t.kind === 'shelf').map((t) => [t.key, t.ready]));
  const shelf = value('--rayon');
  if (shelf && !tags.some((t) => t.key === shelf)) {
    throw new Error(`--rayon attend l'un de : ${tags.map((t) => t.key).join(', ')}`);
  }

  const lot = rows
    .map((row) => {
      const content = contentOf({
        ...row,
        tags: row.quiz_question_tags.map((t) => t.tag_key),
        items: row.quiz_question_items.map((i) => i.item_id),
      });
      const possible = suggestWorks(`${content.prompt} ${content.good}`, works);
      const bentos = possible[0]?.bentos ?? 0;
      const thin = Math.min(...content.tags.map((t) => ready.get(t) ?? Infinity));
      return { row, content, possible, bentos, thin };
    })
    .filter((q) => !shelf || q.content.tags.includes(shelf))
    .sort((a, b) => b.bentos - a.bentos || a.thin - b.thin)
    .slice(0, size);
  console.log(`${rows.length} questions à vérifier, ${lot.length} dans ce lot.`);
  if (lot.length === 0) return;

  const day = new Date().toISOString().slice(0, 10);
  const out = resolve(root, '.context/quiz', `${[day, shelf].filter(Boolean).join('-')}.json`);
  const file = lot.map(({ row, content, possible }) => ({
    id: row.id,
    revision: row.revision,
    ref: row.origin_ref,
    avant: payloadOf(content),
    oeuvresPossibles: possible.slice(0, 5),
    verdict: '',
    question: content.prompt,
    emojis: content.emojis || null,
    bonne: content.good,
    mauvaises: content.wrong.filter(Boolean),
    phrase: null,
    niveau: null,
    etiquettes: content.tags,
    oeuvres: content.items,
    sources: [],
  }));
  mkdirSync(dirname(out), { recursive: true });
  // `wx` : un lot déjà rempli ne s'écrase pas.
  writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`, { flag: 'wx' });
  console.log(`Lot à remplir : ${out}`);
}

/** Les fiches qu'un quiz peut citer, et dans combien de bentos publiés elles sont. */
async function catalog(): Promise<CatalogWork[]> {
  const rest = base();
  const [items, placed] = await Promise.all([
    rest.selectAll(
      'items',
      'select=id,title,item_types!inner(key)&status=eq.validated&item_types.key=not.in.(place,dish,activity)&order=id.asc',
    ) as Promise<{ id: string; title: string; item_types: { key: string } }[]>,
    rest.selectAll(
      'bento_items',
      'select=item_id,bentos!inner(published_at)&bentos.published_at=not.is.null&order=bento_id.asc,category_id.asc',
    ) as Promise<{ item_id: string }[]>,
  ]);
  const bentos = new Map<string, number>();
  for (const { item_id } of placed) bentos.set(item_id, (bentos.get(item_id) ?? 0) + 1);
  return items.map((i) => ({
    id: i.id,
    titre: i.title,
    type: i.item_types.key,
    bentos: bentos.get(i.id) ?? 0,
  }));
}

/** Contrôle un lot rempli, puis le range. Une question qui a bougé entre-temps est laissée. */
async function store(path: string | undefined) {
  if (!path) throw new Error('--ranger attend le chemin du lot');
  const rows: PassRow[] = JSON.parse(readFileSync(given(path), 'utf8'));
  const checks = rows.map(checkPassRow);

  const writes = checks.flatMap((c) => (c.kind === 'write' ? [c.write] : []));
  const refused = checks.flatMap((c) => (c.kind === 'refused' ? [c] : []));
  for (const { label, problems } of refused) console.log(`✖ ${label} : ${problems.join(' ; ')}`);
  const count = (status: PassWrite['status']) => writes.filter((w) => w.status === status).length;
  console.log(
    `${count('ready')} prêtes, ${count('doubt')} à trancher, ${count('discarded')} à écarter.`,
  );
  console.log(
    `${refused.length} refusées, ${rows.length - writes.length - refused.length} laissées vides.`,
  );
  if (has('--sql')) return writeSql(passSql(writes));
  if (!has('--apply')) return console.log("Rien n'est écrit. Ajoute --apply, ou --sql.");

  let written = 0;
  for (const { id, revision, status, content, label } of writes) {
    try {
      await base().rpc('admin_quiz_save', {
        p_id: id,
        p_revision: revision,
        p_status: status,
        p_content: content,
      });
      written += 1;
    } catch (error) {
      console.log(`✖ ${label} : ${quizRefusal(error as Error).error}`);
    }
  }
  console.log(`${written} questions rangées sur ${writes.length}.`);
}
