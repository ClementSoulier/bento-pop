/**
 * La reprise de la base de quiz d'Anjou Pop Corner, et les fichiers de la passe de
 * vérification. Chantier 57, §6 de `docs/UX-57-RESERVE-DE-QUESTIONS.md`.
 *
 * Pur : lit des textes, rend des textes. `scripts/quiz-questions.ts` ouvre les
 * fichiers et parle à la base. Aucune question n'est écrite ici (D18).
 */
import {
  contentOf,
  payloadOf,
  problemsSentence,
  quizNorm,
  quizProblems,
  tidy,
  withProposal,
  DOUBT_LABELS,
  type QuizContent,
  type QuizContentJson,
  type QuizDoubtReason,
} from './quiz';

// ─── Lire la sauvegarde ──────────────────────────────────────────────────

/**
 * Les seules tables ouvertes. La sauvegarde contient aussi des comptes de
 * personnes : leurs lignes ne sont jamais lues.
 */
const TABLES = ['question', 'answer', 'category', 'question_categories_category'] as const;
type Table = (typeof TABLES)[number];
type Cell = string | number | null;
type Row = Record<string, Cell>;

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', '0': '\0' };

/** Les lignes d'un `VALUES (…), (…);`, à partir de `at`. */
function readRows(sql: string, at: number, columns: readonly string[]): Row[] {
  const rows: Row[] = [];
  let i = at;
  const skip = (pattern: RegExp) => {
    while (i < sql.length && pattern.test(sql[i] ?? '')) i += 1;
  };
  for (;;) {
    skip(/[\s,]/);
    if (sql[i] !== '(') return rows;
    i += 1;
    const cells: Cell[] = [];
    while (sql[i] !== ')') {
      skip(/[\s,]/);
      if (i >= sql.length) throw new Error('Sauvegarde coupée au milieu d’une ligne');
      if (sql[i] === "'") {
        let value = '';
        i += 1;
        for (;;) {
          const c = sql[i];
          if (c === undefined) throw new Error('Sauvegarde coupée au milieu d’un texte');
          if (c === '\\') {
            const next = sql[i + 1] ?? '';
            value += ESCAPES[next] ?? next;
            i += 2;
          } else if (c === "'" && sql[i + 1] === "'") {
            value += "'";
            i += 2;
          } else if (c === "'") {
            i += 1;
            break;
          } else {
            value += c;
            i += 1;
          }
        }
        cells.push(value);
      } else {
        const start = i;
        skip(/[^,)]/);
        const raw = sql.slice(start, i).trim();
        cells.push(raw === 'NULL' ? null : Number(raw));
      }
      skip(/\s/);
    }
    i += 1;
    rows.push(Object.fromEntries(columns.map((name, n) => [name, cells[n] ?? null])));
  }
}

export type ApcTables = Record<Table, Row[]>;

/** Les quatre tables de questions d'une sauvegarde MySQL. */
export function readApcDump(sql: string): ApcTables {
  const tables: ApcTables = {
    question: [],
    answer: [],
    category: [],
    question_categories_category: [],
  };
  for (const found of sql.matchAll(/^INSERT INTO `(\w+)` \(([^)]*)\) VALUES/gm)) {
    const table = TABLES.find((name) => name === found[1]);
    if (!table) continue;
    const columns = [...(found[2] ?? '').matchAll(/`(\w+)`/g)].map((m) => m[1] ?? '');
    tables[table].push(...readRows(sql, found.index + found[0].length, columns));
  }
  return tables;
}

// ─── Proposer un rangement ───────────────────────────────────────────────

/** Le quiz écrit : les autres sortes de questions sont des sons, des images, des vidéos. */
const WRITTEN = 2;

/**
 * Ce que vaut chaque catégorie d'origine. Une question dont une catégorie n'est pas
 * ici reste dehors : culture générale, expressions, alcool, sujets locaux (D17).
 * Les catégories vides ne rangent rien, mais n'excluent pas.
 */
const CATEGORY_TAGS: Readonly<Record<string, readonly string[]>> = {
  'Jeux-Vidéo': ['jeux_video'],
  Nintendo: ['jeux_video'],
  Mario: ['jeux_video'],
  Pokémon: ['jeux_video'],
  RPG: ['jeux_video'],
  'J-RPG': ['jeux_video'],
  'Rétro-Gaming': ['jeux_video'],
  'Jeux indépendants': ['jeux_video'],
  'Console de jeux-vidéo': ['jeux_video'],
  Valorant: ['jeux_video'],
  Film: ['cinema'],
  Cinéma: ['cinema'],
  'Films cultes / célèbres': ['cinema'],
  'Star Wars': ['cinema'],
  'Harry Potter': ['cinema'],
  Disney: ['cinema'],
  marvel: ['cinema'],
  Séries: ['series_tele'],
  'Séries Françaises': ['series_tele'],
  Friends: ['series_tele'],
  Emissions: ['series_tele'],
  'Dessins Animés': ['series_tele'],
  Manga: ['manga_anime'],
  Animé: ['manga_anime'],
  'Fullmetal Alchemist': ['manga_anime'],
  'Soul Eater': ['manga_anime'],
  Musique: ['musique'],
  'Arts et littérature': ['livres_bd'],
  Littérature: ['livres_bd'],
  'Littérature du Moyen Âge': ['livres_bd'],
  'Littérature du XVIe siècle': ['livres_bd'],
  'Bande dessiné': ['livres_bd'],
  'Streameurs & Streameuses': ['internet'],
  Emojis: ['emojis'],
  'Résumé pas ouf !': ['resume'],
  'Qui a dit': ['qui_a_dit'],
  Doublage: ['voix_francaises'],
  Horreur: ['frissons'],
  cosplay: ['cosplay', 'manga_anime'],
  'Année 80': ['annees_80_90'],
  'Année 90': ['annees_80_90'],
  Histoire: [],
  Cuisine: [],
  Jouets: [],
};

/** Les rayons posés par la migration : ranger un lot ne demande ainsi aucune base. */
export const SHELVES: ReadonlySet<string> = new Set([
  'jeux_video',
  'cinema',
  'series_tele',
  'manga_anime',
  'musique',
  'livres_bd',
  'internet',
]);

/** Sans rayon, ces angles-là parlent presque toujours de films. */
const CINEMA_ANGLES = ['emojis', 'resume', 'qui_a_dit', 'voix_francaises', 'frissons'];

/** Les étiquettes proposées, ou `null` si la question n'est pas pour nous. */
export function tagsFromCategories(categories: readonly string[]): string[] | null {
  const known = categories.map((label) => CATEGORY_TAGS[label.trim()]);
  if (known.some((tags) => tags === undefined)) return null;
  const tags = new Set(known.flatMap((t) => t ?? []));
  if (tags.size === 0) return null;
  if (![...tags].some((t) => SHELVES.has(t)) && CINEMA_ANGLES.some((a) => tags.has(a))) {
    tags.add('cinema');
  }
  return [...tags];
}

// ─── La reprise ──────────────────────────────────────────────────────────

export const EMOJIS_PROMPT = tidy('Quel film se cache derrière ces emojis ?');

export type ImportedQuestion = {
  origin_ref: string;
  prompt: string;
  emojis: string | null;
  good: string | null;
  wrong: string[];
  tags: string[];
};

export type ImportPlan = {
  questions: ImportedQuestion[];
  /** Pour le compte rendu : ce qui est resté dehors, et pourquoi. */
  outside: number;
  twins: number;
  incomplete: number;
};

/** Un texte sans deux lettres qui se suivent n'est fait que d'emojis. */
const isOnlyEmojis = (text: string) => !/\p{L}{2}/u.test(text);

/** Les questions de pop culture de la sauvegarde, sans doublon, prêtes pour `admin_quiz_import`. */
export function planImport(tables: ApcTables): ImportPlan {
  const labels = new Map(tables.category.map((c) => [c.id, String(c.label ?? '')]));
  const group = (rows: readonly Row[], key: string) => {
    const map = new Map<Cell, Row[]>();
    for (const row of rows) {
      const id = row[key] ?? null;
      map.set(id, [...(map.get(id) ?? []), row]);
    }
    return map;
  };
  const answers = group(tables.answer, 'question_id');
  const links = group(tables.question_categories_category, 'question_id');

  const plan: ImportPlan = { questions: [], outside: 0, twins: 0, incomplete: 0 };
  const seen = new Set<string>();
  for (const row of tables.question) {
    if (row.type_id !== WRITTEN) continue;
    const id = row.id ?? null;
    const categories = (links.get(id) ?? []).map((l) => labels.get(l.category_id ?? null) ?? '');
    const tags = tagsFromCategories(categories);
    if (!tags) {
      plan.outside += 1;
      continue;
    }
    const raw = tidy(String(row.label ?? ''));
    const emojis = isOnlyEmojis(raw) ? raw : null;
    const mine = (answers.get(id) ?? []).map((a) => ({
      text: tidy(String(a.label ?? '')),
      isGood: a.is_good === 1,
    }));
    const good = mine.filter((a) => a.isGood && a.text);
    const question: ImportedQuestion = {
      origin_ref: String(id),
      prompt: emojis ? EMOJIS_PROMPT : raw,
      emojis,
      // Deux bonnes réponses : aucune n'est reprise, la passe choisira.
      good: good.length === 1 ? (good[0]?.text ?? null) : null,
      wrong: mine
        .filter((a) => !a.isGood && a.text)
        .map((a) => a.text)
        .slice(0, 3),
      tags,
    };
    // La même clé que l'index unique de la base.
    const key = [question.prompt, emojis ?? '', question.good ?? ''].map(quizNorm).join('|');
    if (seen.has(key)) {
      plan.twins += 1;
      continue;
    }
    seen.add(key);
    if (!question.good || question.wrong.length < 3) plan.incomplete += 1;
    plan.questions.push(question);
  }
  return plan;
}

// ─── Le fichier d'une passe ──────────────────────────────────────────────

/**
 * Une question dans le fichier qu'on remplit. `avant` ne se touche pas : c'est ce
 * qu'on avait lu. Tout le reste est à écrire.
 */
export type PassRow = {
  /** Absents pour une question neuve. */
  id?: string;
  revision?: number;
  /** Son numéro chez Anjou Pop Corner, le seul qui soit le même d'une base à l'autre. */
  ref?: string | null;
  avant?: Partial<QuizContentJson>;
  /** Vide : la question est laissée pour plus tard. */
  verdict: '' | 'prete' | 'a_trancher' | 'ecartee';
  /** Pour une question à trancher : ce qui cloche, et le mot qui l'explique. */
  raison?: QuizDoubtReason;
  mot?: string;
  question?: string;
  emojis?: string | null;
  bonne?: string | null;
  mauvaises?: string[];
  phrase?: string | null;
  niveau?: number | null;
  etiquettes?: string[];
  oeuvres?: string[];
  sources?: string[];
};

/** Ce qui part à `admin_quiz_save`. */
export type PassWrite = {
  id: string | null;
  revision: number | null;
  ref: string | null;
  status: 'ready' | 'doubt' | 'discarded';
  content: Record<string, unknown>;
  label: string;
};

export type PassCheck =
  | { kind: 'skip' }
  | { kind: 'refused'; label: string; problems: string[] }
  | { kind: 'write'; write: PassWrite };

const filled = (row: PassRow): Record<string, unknown> => {
  const fields: Record<string, unknown> = {
    prompt: row.question,
    emojis: row.emojis,
    good: row.bonne,
    wrong: row.mauvaises,
    note: row.phrase,
    level: row.niveau,
    tags: row.etiquettes,
    items: row.oeuvres,
    sources: row.sources,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
};

const COUNTS = /\b(combien|quand|quelle annee|premiere?s?|derniere?s?|record|l[ea]s? plus)\b/;

/** Une date, un nombre, un record ou un « premier » demandent deux sources (D13). */
export function needsTwoSources(content: Pick<QuizContent, 'prompt' | 'good'>): boolean {
  return /\d/.test(content.good) || COUNTS.test(quizNorm(content.prompt));
}

/** Contrôle une ligne remplie, et prépare ce qui partira. */
export function checkPassRow(row: PassRow): PassCheck {
  if (!row.verdict) return { kind: 'skip' };
  const before = contentOf(row.avant ?? {});
  const content = withProposal(before, filled(row));
  const label = tidy(content.prompt) || '(sans question)';
  const problems: string[] = [];
  const isNew = !row.id;
  if (!isNew && row.revision === undefined) problems.push('il manque sa révision');

  const base = {
    id: row.id ?? null,
    revision: row.revision ?? null,
    ref: row.ref ?? null,
    label,
  };
  const doubt = row.raison
    ? { doubt_reason: row.raison, doubt_note: tidy(row.mot ?? '') || null }
    : {};
  if (row.verdict !== 'prete') {
    if (row.raison && !(row.raison in DOUBT_LABELS)) {
      problems.push(`raison inconnue : ${row.raison}`);
    }
    if (!row.mot) problems.push('il manque le mot qui l’explique');
  }

  if (row.verdict === 'ecartee') {
    if (isNew) problems.push('une question neuve ne s’écarte pas');
    if (problems.length > 0) return { kind: 'refused', label, problems };
    // Sa version d'origine reste, avec la raison.
    return {
      kind: 'write',
      write: { ...base, status: 'discarded', content: { ...payloadOf(before), ...doubt } },
    };
  }

  const wrong = problemsSentence(quizProblems(content, true, SHELVES));
  if (row.verdict === 'prete') {
    if (wrong) problems.push(wrong);
    if (needsTwoSources(content) && new Set(content.sources).size < 2) {
      problems.push('une date, un nombre ou un « premier » : il faut deux sources');
    }
    if (problems.length > 0) return { kind: 'refused', label, problems };
    const origin = isNew ? { origin: 'pass' } : {};
    return {
      kind: 'write',
      write: { ...base, status: 'ready', content: { ...payloadOf(content), ...origin } },
    };
  }

  // À trancher : la question d'origine reste, la version proposée est à côté.
  const proposed = payloadOf(content);
  const kept = isNew ? proposed : payloadOf(before);
  const changes = Object.fromEntries(
    Object.entries(proposed).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(kept[key as keyof QuizContentJson]),
    ),
  );
  // Rien à proposer : Claude conseille de l'écarter.
  const hopeless = row.question === undefined && row.bonne === undefined && !row.mauvaises;
  if (!row.raison) problems.push('il manque la raison du doute');
  if (!hopeless && wrong) problems.push(wrong);
  if (problems.length > 0) return { kind: 'refused', label, problems };
  return {
    kind: 'write',
    write: {
      ...base,
      status: 'doubt',
      content: {
        ...kept,
        ...doubt,
        ...(isNew ? { origin: 'pass' } : {}),
        proposal: hopeless ? null : changes,
      },
    },
  };
}

// ─── Proposer des œuvres ─────────────────────────────────────────────────

export type CatalogWork = { id: string; titre: string; type: string; bentos: number };

/** Le titre court d'une œuvre : sans son sous-titre ni le numéro de l'épisode. */
const shortTitle = (title: string) => quizNorm(title.split(/\s*[:,(]/)[0] ?? '');

/**
 * Les fiches du catalogue dont le titre est écrit dans la question ou dans sa bonne
 * réponse, les plus mises dans les bentos d'abord. Une proposition, à confirmer :
 * « Sora » est aussi un prénom.
 */
export function suggestWorks(text: string, works: readonly CatalogWork[]): CatalogWork[] {
  const padded = ` ${quizNorm(text).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return works
    .filter((work) => {
      const title = shortTitle(work.titre)
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
      return title.length >= 4 && padded.includes(` ${title} `);
    })
    .sort((a, b) => b.bentos - a.bentos || a.titre.localeCompare(b.titre, 'fr'));
}

// ─── Du SQL, quand la clé d'écriture n'est pas sur la machine ─────────────

/** Un texte entre dollars, que rien dans les questions ne peut refermer. */
export function dollarQuote(text: string): string {
  let mark = 'quiz';
  while (text.includes(`$${mark}$`)) mark += 'z';
  return `$${mark}$${text}$${mark}$`;
}

/** La reprise, à coller telle quelle dans l'éditeur SQL. La rejouer n'ajoute rien. */
export function importSql(questions: readonly ImportedQuestion[]): string {
  return `select public.admin_quiz_import(${dollarQuote(JSON.stringify(questions))}::jsonb) as ajoutees;\n`;
}

/**
 * Une passe, d'un bloc : tout ou rien. Les numéros de question changent d'une base à
 * l'autre : on les retrouve par leur numéro d'origine, et seulement si personne n'y
 * a touché depuis la reprise.
 */
export function passSql(writes: readonly PassWrite[]): string {
  const lines = writes.map(({ ref, status, content }) => {
    const payload = `${dollarQuote(JSON.stringify(content))}::jsonb`;
    return ref
      ? `select public.admin_quiz_save(q.id, q.revision, '${status}', ${payload})\n` +
          `  from public.quiz_questions q\n` +
          `  where q.origin = 'apc' and q.origin_ref = ${dollarQuote(ref)} and q.status = 'to_check';`
      : `select public.admin_quiz_save(null, null, '${status}', ${payload});`;
  });
  return ['begin;', ...lines, 'commit;', ''].join('\n');
}
