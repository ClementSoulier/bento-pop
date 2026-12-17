import 'server-only';
import * as z from 'zod4';
import { loadJournal } from '@/app/(protected)/journal/load';
import { loadDashboard } from '@/app/(protected)/load';
import { loadMenuCounts } from '@/app/(protected)/menu';
import { formatAgo, recentError, tickState } from '@/lib/push/health';
import { readPushHealth } from '@/lib/push/store';
import { createServerClient } from '@/lib/supabase/server';
import { mcpActor } from '../actor';
import { adminUrl, requestUrl } from '../config';
import { count, day, fields, list, quoted, when } from '../format';
import { IMAGE_USES, IMAGE_USE_IDS, imageUse } from '../image-uses';
import { loadRequests, requestState } from '../requests';
import { ToolError, defineTool, type ToolDef } from '../tool';
import { loadUpload, openUpload } from '../uploads';
import { AGENDA_DELETIONS } from './agenda';
import { BLOG_DELETIONS } from './blog';
import { BOUTIQUE_DELETIONS } from './boutique';
import { COLLECTION_DELETIONS } from './collection';
import type { Deletion } from './deletions';
import { EDITIONS_DELETIONS } from './editions';
import { EPISODES_DELETIONS } from './episodes';
import { EQUIPE_DELETIONS } from './equipe';
import { limit, mobileDb, plain } from './input';
import { NEWSLETTER_DELETIONS } from './newsletter';
import { QUIZ_DELETIONS } from './quiz';
import { SITE_DELETIONS } from './site';
import { SONDAGES_DELETIONS } from './sondages';

/** Ce qui sert à toutes les rubriques. */

const accueil = defineTool({
  name: 'accueil',
  title: 'Voir ce qui attend l’équipe',
  description:
    'Le point du jour du back-office Bento Pop : ce qui attend une décision, les prochains salons, le sondage en cours, l’état des notifications.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const now = new Date();
    const [counts, dash, push] = await Promise.all([
      loadMenuCounts(),
      loadDashboard(),
      readPushHealth(mobileDb(), now),
    ]);
    const waiting = (
      [
        [counts.catalogue, 'fiche du catalogue à valider', 'fiches du catalogue à valider'],
        [counts.reports, 'signalement à traiter', 'signalements à traiter'],
        [
          counts.boutique,
          'commande ou rétractation à traiter',
          'commandes ou rétractations à traiter',
        ],
        [counts.quiz, 'question de quiz à trancher', 'questions de quiz à trancher'],
        [
          counts.claude,
          'demande de Claude à valider d’un clic',
          'demandes de Claude à valider d’un clic',
        ],
        [counts.emissions, 'émission en brouillon', 'émissions en brouillon'],
        [counts.podcasts, 'podcast en brouillon', 'podcasts en brouillon'],
        [counts.blog, 'article en brouillon', 'articles en brouillon'],
      ] as const
    ).filter(([n]) => n > 0);
    const poll = dash.polls.find((p) => p.is_current);
    const failure = recentError(push.lastErrorAt, push.lastError, now);
    return [
      `En attente\n${list(waiting, ([n, one, many]) => count(n, one, many), { empty: 'Rien.' })}`,
      `Prochains salons\n${list(dash.events, (e) => `${day(e.date)} | ${quoted(e.title)}`, { total: dash.upcoming, empty: 'Aucun.' })}`,
      fields([
        ['Sondage en cours', poll ? quoted(poll.question) : 'aucun'],
        ['Inscrits à la newsletter', dash.subscribers],
        [
          'Notifications',
          {
            ok: 'en marche',
            late: 'EN PANNE, le battement ne passe plus',
            never: 'pas encore branchées',
          }[tickState(push.lastTickAt, now)],
        ],
        ['Dernier envoi', push.lastSentAt ? formatAgo(push.lastSentAt, now) : 'jamais'],
        ['Dernière erreur d’envoi', failure && `${when(failure.at)}, ${failure.message}`],
        ['Téléphones joignables', push.activeDevices],
      ]),
    ].join('\n\n');
  },
});

type Row = Record<string, unknown> & { id?: string };
type Source = {
  kind: string;
  base: 'site' | 'app';
  table: string;
  columns: string;
  /** Ce qui se cherche, le nom d'abord. */
  words(row: Row): readonly unknown[];
  /** Ce qui aide à choisir entre deux résultats. */
  note?(row: Row): string | null;
};

const names = (people: unknown) =>
  Array.isArray(people) ? people.map((p) => (p as { name?: string }).name ?? '').join(' ') : '';
const episodeNote = (r: Row) =>
  [
    r.season && `saison ${r.season}`,
    r.episode_number && `épisode ${r.episode_number}`,
    r.status === 'draft' && 'brouillon',
  ]
    .filter(Boolean)
    .join(', ');

const SOURCES: readonly Source[] = [
  {
    kind: 'membre',
    base: 'app',
    table: 'users',
    columns: 'id, pseudo, display_name',
    words: (r) => [r.pseudo, r.display_name],
  },
  {
    kind: 'fiche',
    base: 'app',
    table: 'items',
    columns: 'id, title, subtitle, status',
    words: (r) => [r.title, r.subtitle],
    note: (r) => (r.status === 'validated' ? (r.subtitle as string | null) : String(r.status)),
  },
  {
    kind: 'serie',
    base: 'app',
    table: 'vignette_series',
    columns: 'id, name, status',
    words: (r) => [r.name],
  },
  {
    kind: 'vignette',
    base: 'app',
    table: 'vignettes',
    columns: 'id, name, number',
    words: (r) => [r.name],
    note: (r) => `n° ${r.number}`,
  },
  {
    kind: 'salon',
    base: 'app',
    table: 'vignette_events',
    columns: 'id:series_id, name, place',
    words: (r) => [r.name, r.place],
  },
  {
    kind: 'edition',
    base: 'app',
    table: 'editions',
    columns: 'id, title, slug',
    words: (r) => [r.title, r.slug],
  },
  {
    kind: 'emission',
    base: 'site',
    table: 'landing_show_episodes',
    columns: 'id, title, guests, season, episode_number, status',
    words: (r) => [r.title, names(r.guests)],
    note: episodeNote,
  },
  {
    kind: 'podcast',
    base: 'site',
    table: 'landing_podcast_episodes',
    columns: 'id, title, guests, season, episode_number, status',
    words: (r) => [r.title, names(r.guests)],
    note: episodeNote,
  },
  {
    kind: 'article',
    base: 'site',
    table: 'landing_blog_posts',
    columns: 'id, title, status',
    words: (r) => [r.title],
    note: (r) => (r.status === 'draft' ? 'brouillon' : null),
  },
  {
    kind: 'date d’agenda',
    base: 'site',
    table: 'landing_events',
    columns: 'id, title, place, date',
    words: (r) => [r.title, r.place],
    note: (r) => day(String(r.date)),
  },
  {
    kind: 'sondage',
    base: 'site',
    table: 'landing_vote_weeks',
    columns: 'id, question',
    words: (r) => [r.question],
  },
  {
    kind: 'équipe du site',
    base: 'site',
    table: 'landing_team',
    columns: 'id, name',
    words: (r) => [r.name],
  },
  {
    kind: 'lien',
    base: 'site',
    table: 'landing_links',
    columns: 'id, name, url',
    words: (r) => [r.name, r.url],
  },
  {
    kind: 'newsletter',
    base: 'site',
    table: 'newsletter_issues',
    columns: 'id, subject, status',
    words: (r) => [r.subject],
  },
  {
    kind: 'inscrit',
    base: 'site',
    table: 'landing_newsletter_subscribers',
    columns: 'id, email',
    words: (r) => [r.email],
  },
  {
    kind: 'article de la boutique',
    base: 'site',
    table: 'shop_products',
    columns: 'id, name, status',
    words: (r) => [r.name],
  },
  {
    kind: 'commande',
    base: 'site',
    table: 'shop_orders',
    columns: 'id, number, name, email, status',
    words: (r) => [r.number, r.name, r.email],
  },
];

/** PostgREST rend mille lignes par lecture : assez large pour toutes ces tables aujourd'hui. */
const ROWS_PER_SOURCE = 1000;
const HITS_PER_SOURCE = 8;

const rechercher = defineTool({
  name: 'rechercher_bento_pop',
  title: 'Rechercher dans tout le back-office Bento Pop',
  description:
    'Retrouve un élément de Bento Pop par son nom, dans toutes les rubriques : membre, fiche du catalogue, série, vignette, salon, édition, émission, podcast (titre ou invité), article, sondage, lien, commande, inscrit. Rend son genre et son identifiant.',
  level: 'read',
  input: z.strictObject({ texte: z.string().trim().min(2).max(100) }),
  async run({ texte }) {
    const wanted = plain(texte.replace(/^@/, '')).split(/\s+/);
    const site = await createServerClient();
    const app = mobileDb();
    const found = await Promise.all(
      SOURCES.map(async (source) => {
        const client = (source.base === 'app' ? app : site) as unknown as {
          from(table: string): {
            select(columns: string): {
              limit(
                n: number,
              ): PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
            };
          };
        };
        const { data, error } = await client
          .from(source.table)
          .select(source.columns)
          .limit(ROWS_PER_SOURCE);
        if (error) {
          console.error(`[mcp] recherche dans ${source.table} :`, error.message);
          return { source, hits: [], unread: true };
        }
        const hits = (data ?? []).filter((row) => {
          const text = plain(source.words(row).filter(Boolean).join(' '));
          return wanted.every((word) => text.includes(word));
        });
        return { source, hits, unread: false };
      }),
    );
    const lines = found.flatMap(({ source, hits }) => [
      ...hits.slice(0, HITS_PER_SOURCE).map((row) => {
        const [name, ...rest] = source.words(row);
        const note = source.note ? source.note(row) : rest.filter(Boolean).join(', ');
        return [source.kind, quoted(String(name ?? ''), 120), note, row.id]
          .filter(Boolean)
          .join(' | ');
      }),
      ...(hits.length > HITS_PER_SOURCE
        ? [`${source.kind} : ${hits.length - HITS_PER_SOURCE} de plus, précise la recherche`]
        : []),
    ]);
    const unread = found.filter((f) => f.unread).map((f) => f.source.kind);
    return `${list(lines, (l) => l, { empty: `Rien ne correspond à ${quoted(texte)}.`, max: 200 })}${unread.length ? `\nRubriques illisibles : ${unread.join(', ')}.` : ''}`;
  },
});

const journal = defineTool({
  name: 'journal_bento_pop',
  title: 'Voir le journal du back-office Bento Pop',
  description: 'Qui a fait quoi au back-office, les actions les plus récentes d’abord.',
  level: 'read',
  input: z.strictObject({
    auteur: z.string().trim().max(100).optional().describe('Une partie de son adresse mail'),
    action: z
      .string()
      .trim()
      .max(60)
      .optional()
      .describe('Le début de l’action : boutique, compte.supprime, claude…'),
    par_claude: z.boolean().default(false).describe('Seulement ce qui est passé par Claude'),
    limite: limit(40),
  }),
  async run({ auteur, action, par_claude, limite }) {
    const { rows, emails, error } = await loadJournal({
      limit: limite,
      actor: auteur,
      action,
      claude: par_claude,
    });
    if (error) throw new Error(error.message);
    return list(
      rows,
      (r) => {
        const details =
          r.details && typeof r.details === 'object' && !Array.isArray(r.details)
            ? { ...r.details }
            : {};
        const via = details.via;
        delete details.via;
        return [
          when(r.created_at),
          `${r.actor_email}${via ? `, avec ${String(via)}` : ''}`,
          r.action,
          r.target && quoted(emails.get(r.target) ?? r.target, 120),
          Object.keys(details).length > 0 && quoted(JSON.stringify(details), 300),
        ]
          .filter(Boolean)
          .join(' | ');
      },
      { max: 200, empty: 'Aucune action.' },
    );
  },
});

const STATES = {
  pending: 'attend un clic',
  expired: 'expirée, rien n’est fait',
  running: 'commencée, issue inconnue : vérifie avant de recommencer',
  done: 'validée et faite',
  refused: 'refusée',
  failed: 'validée, mais en échec',
} as const;

const demandes = defineTool({
  name: 'demandes_claude',
  title: 'Voir où en sont les gestes à valider',
  description:
    'Les gestes que la personne connectée doit valider d’un clic au back-office, et ce qu’elle en a fait.',
  level: 'read',
  input: z.strictObject({}),
  async run(_, { admin }) {
    const { pending, settled } = await loadRequests(admin.userId);
    return list(
      [...pending, ...settled.slice(0, 20)],
      (r) => {
        const state = requestState(r);
        return [
          r.title,
          STATES[state],
          when(r.settled_at ?? r.created_at),
          state === 'pending' ? requestUrl(r.id) : r.result && quoted(r.result),
        ]
          .filter(Boolean)
          .join(' | ');
      },
      { empty: 'Aucune demande.' },
    );
  },
});

const deposerImage = defineTool({
  name: 'deposer_image',
  title: 'Faire déposer une image',
  description:
    'Une image ne passe pas par la conversation : cet outil rend un lien où la personne la dépose, et la référence à donner ensuite à l’outil qui la pose. Choisis l’usage exact, il fixe le format.',
  level: 'write',
  input: z.strictObject({
    usage: z
      .enum(IMAGE_USE_IDS)
      .describe(IMAGE_USE_IDS.map((u) => `${u} = ${IMAGE_USES[u].label}`).join(' ; ')),
  }),
  async run({ usage }) {
    const actor = mcpActor();
    if (!actor) throw new Error('Dépôt sans personne connectée.');
    const token = await openUpload(actor.connectionId, usage);
    return {
      text: [
        `Lien à donner à la personne, valable un quart d’heure, pour une seule image (${imageUse(usage)!.label}) :`,
        `${adminUrl()}/acces-claude/depot/${token}`,
        '',
        `Depuis Claude Code, avec le fichier sur la machine : curl -F file=@image.png ${adminUrl()}/mcp/depot/${token}`,
        '',
        `Référence de l’image, une fois déposée : ${token}`,
        'Elle vaut jusqu’à demain. image_deposee dit si l’image est arrivée.',
      ].join('\n'),
      unchanged: true,
    };
  },
});

const imageDeposee = defineTool({
  name: 'image_deposee',
  title: 'Voir si une image est déposée',
  description:
    'Dit si l’image d’une référence est arrivée, avec ses dimensions et son adresse, à mettre par exemple dans le texte d’un article.',
  level: 'read',
  input: z.strictObject({ reference: z.string().max(100) }),
  async run({ reference }) {
    const upload = await loadUpload(reference);
    if (!upload)
      throw new ToolError('Référence inconnue ou expirée. Redemande un lien avec deposer_image.');
    if (!upload.url) return 'Pas encore déposée.';
    return fields([
      ['Déposée', upload.use.label],
      ['Dimensions', upload.width && upload.height ? `${upload.width} × ${upload.height}` : null],
      ['Adresse', upload.url],
    ]);
  },
});

const DELETIONS: Record<string, Deletion> = {
  ...AGENDA_DELETIONS,
  ...BLOG_DELETIONS,
  ...BOUTIQUE_DELETIONS,
  ...COLLECTION_DELETIONS,
  ...EDITIONS_DELETIONS,
  ...EPISODES_DELETIONS,
  ...EQUIPE_DELETIONS,
  ...NEWSLETTER_DELETIONS,
  ...QUIZ_DELETIONS,
  ...SITE_DELETIONS,
  ...SONDAGES_DELETIONS,
};
const KINDS = Object.keys(DELETIONS) as [string, ...string[]];

const supprimer = defineTool({
  name: 'supprimer_bento_pop',
  title: 'Supprimer un contenu',
  description:
    'Supprime un contenu du site ou de l’app, pour de bon. Dépublier suffit souvent : propose-le. Un compte de l’app se supprime avec supprimer_compte, une fiche en double se fusionne avec fusionner_fiches.',
  level: 'yes',
  input: z.strictObject({
    type: z.enum(KINDS).describe(KINDS.map((k) => `${k} = ${DELETIONS[k]!.label}`).join(' ; ')),
    id: z.string().min(1).max(100).describe('Identifiant, rendu par l’outil de lecture'),
  }),
  covers: KINDS.flatMap((k) => DELETIONS[k]!.covers),
  async preview({ type, id }, ctx) {
    return deletionOf(type, ctx.admin.role).preview(id, ctx);
  },
  async run({ type, id }, ctx) {
    return deletionOf(type, ctx.admin.role).run(id, ctx);
  },
});

function deletionOf(type: string, role: string): Deletion {
  const deletion = DELETIONS[type];
  if (!deletion) throw new ToolError(`Type inconnu : ${type}.`);
  if (deletion.adminOnly && role !== 'admin') {
    throw new ToolError('Cette suppression est réservée aux administrateurs, comme son écran.');
  }
  return deletion;
}

export const GENERAL_TOOLS: readonly ToolDef[] = [
  accueil,
  rechercher,
  journal,
  demandes,
  deposerImage,
  imageDeposee,
  supprimer,
];
