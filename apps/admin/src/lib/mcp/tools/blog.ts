import 'server-only';
import * as z from 'zod4';
import { deletePost, getPreviewLink, savePost } from '@/app/(protected)/blog/actions';
import { loadPost } from '@/app/(protected)/blog/[id]/load';
import type { EditablePost } from '@/app/(protected)/blog/[id]/PostEditor';
import { deleteCategory, saveCategory } from '@/app/(protected)/blog/categories/actions';
import { loadCategories } from '@/app/(protected)/blog/categories/load';
import { loadPosts } from '@/app/(protected)/blog/load';
import {
  EMPTY_DOC,
  countWords,
  docPlainText,
  youtubeIdFromUrl,
  type BlogDoc,
  type BlogNode,
} from '@/lib/blog/document';
import { MarkdownError, docToMarkdown, markdownToDoc } from '@/lib/blog/markdown';
import { pollNodeAttrs, type PollSnapshot } from '@/lib/blog/poll';
import { POST_STATE_LABELS, postState, type PostState } from '@/lib/blog/status';
import { SLUG_PATTERN, slugify } from '@/lib/slugify';
import { count, fields, list, patch, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { resolveImage } from '../uploads';
import type { Deletion } from './deletions';
import { id, image, limit, needOne, parisTime, plain } from './input';
import { changes, imageUrl, loaded, moment, sitePage, teamIds, teamNames } from './site-common';

/** Le blog de bento-pop.com. Un article s'écrit et se relit en Markdown (lib/blog/markdown.ts). */

const STATUSES = { brouillon: 'draft', publie: 'published' } as const;
const STATES = {
  publie: 'published',
  programme: 'scheduled',
  brouillon: 'draft',
} as const satisfies Record<string, PostState>;

const words = (doc: BlogDoc) => count(countWords(docPlainText(doc)), 'mot');

async function postOf(postId: string) {
  const { post, ...choices } = loaded(await loadPost(postId));
  if (!post) throw new ToolError(`Article introuvable : ${postId}`);
  return { post, ...choices };
}

const articles = defineTool({
  name: 'articles',
  title: 'Voir les articles du blog',
  description:
    'Les articles de bento-pop.com, brouillons d’abord puis du plus récent au plus ancien, et les catégories du blog.',
  level: 'read',
  input: z.strictObject({
    recherche: z.string().trim().max(120).optional().describe('Dans le titre'),
    statut: z
      .enum(Object.keys(STATES) as [keyof typeof STATES, ...(keyof typeof STATES)[]])
      .optional(),
    limite: limit(30),
  }),
  async run({ recherche, statut, limite }) {
    const [{ posts }, { categories }] = await Promise.all([
      loadPosts().then(loaded),
      loadCategories().then(loaded),
    ]);
    const found = posts.filter(
      (p) =>
        (!statut || postState(p.status, p.published_at) === STATES[statut]) &&
        plain(p.title).includes(plain(recherche ?? '')),
    );
    return [
      `${count(found.length, 'article')}\n${list(
        found,
        (p) =>
          [
            quoted(p.title),
            POST_STATE_LABELS[postState(p.status, p.published_at)],
            p.published_at ? when(p.published_at) : 'sans date',
            p.category ?? 'sans catégorie',
            p.authors.join(', ') || 'Bento Pop',
            p.id,
          ].join(' | '),
        { max: limite },
      )}`,
      `Catégories\n${list(categories, (c) =>
        [
          c.name,
          `/${c.slug}`,
          count(c.post_count, 'article'),
          `ordre ${c.display_order}`,
          c.description && quoted(c.description),
          c.id,
        ]
          .filter(Boolean)
          .join(' | '),
      )}`,
    ].join('\n\n');
  },
});

const article = defineTool({
  name: 'article',
  title: 'Lire un article du blog',
  description: 'Un article de bento-pop.com en entier, en Markdown, avec ses réglages.',
  level: 'read',
  input: z.strictObject({ id: id('de l’article') }),
  async run({ id: postId }) {
    const { post, team, categories, episodes } = await postOf(postId);
    return [
      fields([
        ['Titre', post.title],
        ['État', POST_STATE_LABELS[postState(post.status, post.published_at)]],
        ['Date de publication', post.published_at ? when(post.published_at) : 'sans date'],
        ['Page', sitePage(`/blog/${post.slug}`)],
        ['Chapô', post.excerpt],
        ['Catégorie', categories.find((c) => c.id === post.category_id)?.name ?? 'aucune'],
        [
          'Auteurs',
          post.author_ids.length ? teamNames(team, post.author_ids) : 'aucun, signé Bento Pop',
        ],
        ['Couverture', post.cover_url || 'aucune'],
        ['Texte alternatif de la couverture', post.cover_alt],
        ['Épisodes liés', post.related.map((r) => episodeName(episodes, r.id)).join(', ')],
        ['Titre pour Google', post.seo_title],
        ['Description pour Google', post.seo_description],
        ['Longueur', words(post.content)],
        ['Identifiant', post.id],
      ]),
      `Contenu\n\n${docToMarkdown(post.content) || '(vide)'}`,
    ].join('\n\n');
  },
});

type EpisodeOption = Awaited<ReturnType<typeof loadPost>>['episodes'][number];
const episodeName = (episodes: readonly EpisodeOption[], episodeId: string) => {
  const e = episodes.find((o) => o.id === episodeId);
  return e ? `${quoted(e.title)} (${e.label}, ${e.id})` : episodeId;
};

/**
 * Le document d'un texte Markdown. Les images, vidéos et sondages déjà dans l'article y
 * gardent leurs attributs : dimensions, et chiffres figés le jour où ils ont été posés.
 */
async function bodyOf(
  markdown: string,
  current: BlogDoc,
  polls: readonly PollSnapshot[],
): Promise<BlogDoc> {
  // Le même texte garde le document en place, au caractère près.
  if (markdown.trim() === docToMarkdown(current)) return current;
  let doc: BlogDoc;
  try {
    doc = markdownToDoc(markdown);
  } catch (error) {
    if (error instanceof MarkdownError) throw new ToolError(error.message);
    throw error;
  }
  const inPlace = (type: string, same: (attrs: Record<string, unknown>) => boolean) =>
    current.content?.find((n) => n.type === type && same(n.attrs ?? {}))?.attrs;

  const complete = async (node: BlogNode): Promise<BlogNode> => {
    const attrs = node.attrs ?? {};
    if (node.type === 'image') {
      const kept = inPlace('image', (a) => a.src === attrs.src);
      if (kept) return { ...node, attrs: { ...kept, ...attrs } };
      const { url, width, height } = await resolveImage(String(attrs.src), ['image_article']);
      return { ...node, attrs: { ...attrs, src: url, width, height } };
    }
    if (node.type === 'youtube') {
      const video = youtubeIdFromUrl(attrs.src);
      return {
        ...node,
        attrs: inPlace('youtube', (a) => youtubeIdFromUrl(a.src) === video) ?? attrs,
      };
    }
    if (node.type === 'poll') {
      const kept = inPlace('poll', (a) => (a.weekId ?? null) === attrs.weekId);
      if (kept) return { ...node, attrs: kept };
      const poll = polls.find((p) => p.weekId === attrs.weekId);
      if (!poll)
        throw new ToolError(
          `Sondage introuvable : ${String(attrs.weekId)}. L’outil sondages_site donne les identifiants.`,
        );
      return { ...node, attrs: pollNodeAttrs(poll) };
    }
    return node;
  };
  return { ...doc, content: await Promise.all((doc.content ?? []).map(complete)) };
}

function categoryId(categories: readonly { id: string; name: string }[], wanted: string): string {
  if (!wanted) return '';
  const found = categories.find((c) => c.id === wanted || plain(c.name) === plain(wanted));
  if (!found) {
    throw new ToolError(
      `Catégorie inconnue : ${quoted(wanted)}. Existantes : ${categories.map((c) => c.name).join(', ') || 'aucune'}.`,
    );
  }
  return found.id;
}

const formOf = (post: EditablePost) => ({
  ...post,
  cover_url: post.cover_url ?? '',
  category_id: post.category_id ?? '',
  published_at: post.published_at ?? '',
  seo_title: post.seo_title ?? '',
  seo_description: post.seo_description ?? '',
});
type Form = Omit<ReturnType<typeof formOf>, 'id'> & { id?: string };

const BLANK: Omit<Form, 'title' | 'slug'> = {
  excerpt: '',
  content: EMPTY_DOC,
  cover_url: '',
  cover_alt: '',
  category_id: '',
  status: 'draft',
  published_at: '',
  seo_title: '',
  seo_description: '',
  author_ids: [],
  related: [],
};

const enregistrerArticle = defineTool({
  name: 'enregistrer_article',
  title: 'Écrire ou modifier un article du blog',
  description:
    'Crée un article de bento-pop.com, en brouillon, ou change les champs donnés si id est fourni. Pour retoucher un texte, lis-le avec article et rends-le en entier.',
  level: 'write',
  input: z.strictObject({
    id: id('de l’article à modifier').optional(),
    titre: z.string().trim().min(1).max(200).optional(),
    contenu: z
      .string()
      .max(200_000)
      .optional()
      .describe(
        'Tout le texte, en Markdown : intertitres ## et ###, **gras**, *italique*, ~~barré~~, <u>souligné</u>, [lien](adresse), listes, > citation, ---. Seuls sur leur ligne : ![texte alternatif](référence de deposer_image, usage image_article "légende"), une adresse YouTube pour la vidéo, [[sondage identifiant]] pour figer les résultats du moment. Ni titre #, ni tableau, ni code',
      ),
    chapo: z
      .string()
      .trim()
      .max(400)
      .optional()
      .describe('Les deux phrases montrées dans les listes et sous le titre'),
    slug: z
      .string()
      .trim()
      .max(120)
      .regex(SLUG_PATTERN, 'Minuscules, chiffres et tirets uniquement')
      .optional()
      .describe(
        'Fin de l’adresse, tirée du titre par défaut. La changer casse les liens déjà partagés',
      ),
    couverture: image.optional(),
    texte_alternatif: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe('Ce que montre la couverture, obligatoire avec elle'),
    categorie: z.string().trim().max(60).optional().describe('Son nom, vide pour aucune'),
    auteurs: z
      .array(z.string().trim().min(1).max(80))
      .max(6)
      .optional()
      .describe('Pseudos de l’équipe du site. Sans auteur, l’article est signé Bento Pop'),
    episodes_lies: z
      .array(z.guid())
      .max(12)
      .optional()
      .describe('Identifiants d’émissions ou de podcasts, la liste complète'),
    statut: z
      .enum(['brouillon', 'publie'])
      .optional()
      .describe('publie le met en ligne, aussitôt ou à date_publication si elle est à venir'),
    date_publication: parisTime('Date de publication').optional(),
    titre_seo: z.string().trim().max(70).optional(),
    description_seo: z.string().trim().max(200).optional(),
  }),
  covers: ['blog/actions.ts#savePost'],
  async run({ id: postId, ...args }) {
    if (postId) needOne(args);
    const { post, team, categories, episodes, polls } = postId
      ? await postOf(postId)
      : loaded(await loadPost(null));
    const before = post && formOf(post);

    const cover = await imageUrl(args.couverture, 'couverture_article', [before?.cover_url]);
    if (cover && cover !== before?.cover_url && !args.texte_alternatif) {
      throw new ToolError('Décris la nouvelle couverture : texte_alternatif.');
    }
    const given = {
      title: args.titre,
      slug: args.slug,
      excerpt: args.chapo,
      content:
        args.contenu === undefined
          ? undefined
          : await bodyOf(args.contenu, before?.content ?? EMPTY_DOC, polls),
      cover_url: cover,
      cover_alt: cover === '' ? '' : args.texte_alternatif,
      category_id:
        args.categorie === undefined ? undefined : categoryId(categories, args.categorie),
      author_ids: args.auteurs && teamIds(team, args.auteurs),
      related: args.episodes_lies?.map((episodeId) => {
        const episode = episodes.find((e) => e.id === episodeId);
        if (!episode) throw new ToolError(`Épisode introuvable : ${episodeId}`);
        return { kind: episode.kind, id: episode.id };
      }),
      status: args.statut && STATUSES[args.statut],
      published_at: moment(args.date_publication, before?.published_at),
      seo_title: args.titre_seo,
      seo_description: args.description_seo,
    };
    const { title } = given;
    if (!before && !title) throw new ToolError('Un nouvel article demande au moins titre.');
    const next = patch<Form>(before ?? { ...BLANK, title: title!, slug: slugify(title!) }, given);
    // La règle de l'action : publié sans date, l'article paraît maintenant.
    if (next.status === 'published' && !next.published_at)
      next.published_at = new Date().toISOString();
    const done =
      before &&
      changes(before, next, {
        title: 'titre',
        slug: 'adresse',
        excerpt: 'chapô',
        content: ['contenu réécrit', words],
        cover_url: 'couverture',
        cover_alt: 'texte alternatif',
        category_id: ['catégorie', (c) => categories.find((o) => o.id === c)?.name ?? 'aucune'],
        author_ids: ['auteurs', (ids) => teamNames(team, ids)],
        related: [
          'épisodes liés',
          (all) => all.map((r) => episodeName(episodes, r.id)).join(', ') || 'aucun',
        ],
        status: ['statut', (s) => (s === 'published' ? 'publié' : 'brouillon')],
        published_at: ['publication', (at) => (at ? when(at) : 'sans date')],
        seo_title: 'titre pour Google',
        seo_description: 'description pour Google',
      });
    if (done?.length === 0)
      return { text: 'Rien n’a changé : l’article avait déjà ces valeurs.', unchanged: true };
    const res = must(await savePost(next));
    const state = postState(next.status, next.published_at || null);
    return {
      text: [
        `Article ${done ? 'modifié' : 'créé'} : ${quoted(next.title)}, ${POST_STATE_LABELS[state].toLowerCase()}${state === 'scheduled' ? ` pour ${when(next.published_at)}` : ''}, ${words(next.content)}.`,
        ...(done ? [list(done, (c) => c)] : [`Identifiant : ${res.id}`]),
        state === 'published'
          ? `Page : ${sitePage(`/blog/${next.slug}`)}`
          : 'Pour le faire relire avant sa sortie : apercu_article.',
      ].join('\n'),
      target: next.title,
      details: { article: res.id, ...(done ? { changements: done } : { cree: true }) },
    };
  },
});

const apercuArticle = defineTool({
  name: 'apercu_article',
  title: 'Donner un lien d’aperçu d’un article',
  description:
    'Un lien pour lire un article tel qu’il sera sur le site, brouillon compris. Toute personne qui a le lien peut le lire, pendant 24 heures.',
  level: 'write',
  input: z.strictObject({ id: id('de l’article') }),
  covers: ['blog/actions.ts#getPreviewLink'],
  async run({ id: postId }) {
    const { post } = await postOf(postId);
    const { url } = must(await getPreviewLink(postId));
    return {
      text: `Aperçu de ${quoted(post.title)}, valable 24 heures : ${url}`,
      target: post.title,
      details: { article: postId },
    };
  },
});

async function categoryOf(wanted: string) {
  const category = loaded(await loadCategories()).categories.find((c) => c.id === wanted);
  if (!category) throw new ToolError(`Catégorie introuvable : ${wanted}`);
  return category;
}

const enregistrerCategorie = defineTool({
  name: 'enregistrer_categorie',
  title: 'Créer ou modifier une catégorie du blog',
  description:
    'Crée une catégorie d’articles sur bento-pop.com, ou change les champs donnés si id est fourni.',
  level: 'write',
  input: z.strictObject({
    id: id('de la catégorie à modifier').optional(),
    nom: z.string().trim().min(1).max(60).optional(),
    slug: z
      .string()
      .trim()
      .max(120)
      .regex(SLUG_PATTERN, 'Minuscules, chiffres et tirets uniquement')
      .optional()
      .describe('Fin de l’adresse, tirée du nom par défaut'),
    description: z.string().trim().max(300).optional(),
    ordre: z.number().int().min(0).max(999).optional(),
  }),
  covers: ['blog/categories/actions.ts#saveCategory'],
  async run({ id: wanted, nom, slug, description, ordre }) {
    const given = { name: nom, slug, description, display_order: ordre };
    if (!wanted) {
      if (!nom) throw new ToolError('Une nouvelle catégorie demande au moins nom.');
      const res = must(await saveCategory({ ...given, name: nom, slug: slug ?? slugify(nom) }));
      return {
        text: `Catégorie créée : ${nom}. Identifiant : ${res.id}`,
        target: nom,
        details: { categorie: res.id, cree: true },
      };
    }
    needOne(given);
    const before = await categoryOf(wanted);
    const next = patch(before, given);
    const done = changes(before, next, {
      name: 'nom',
      slug: 'adresse',
      description: 'description',
      display_order: 'ordre',
    });
    if (done.length === 0)
      return { text: 'Rien n’a changé : la catégorie avait déjà ces valeurs.', unchanged: true };
    must(await saveCategory(next));
    return {
      text: `Catégorie ${next.name}\n${list(done, (c) => c)}`,
      target: next.name,
      details: { categorie: wanted, changements: done },
    };
  },
});

export const BLOG_TOOLS: readonly ToolDef[] = [
  articles,
  article,
  enregistrerArticle,
  apercuArticle,
  enregistrerCategorie,
];

export const BLOG_DELETIONS: Record<string, Deletion> = {
  article: {
    label: 'un article du blog',
    covers: ['blog/actions.ts#deletePost'],
    async preview(postId) {
      const { post } = await postOf(postId);
      return {
        title: `Supprimer l’article ${quoted(post.title)}`,
        lines: [
          ['État', POST_STATE_LABELS[postState(post.status, post.published_at)]],
          ['Page', sitePage(`/blog/${post.slug}`)],
          ['Longueur', words(post.content)],
        ],
        warning:
          'Le texte est perdu et les liens déjà partagés ne marcheront plus. Repasser l’article en brouillon le retire du site sans le perdre.',
      };
    },
    async run(postId) {
      const { post } = await postOf(postId);
      must(await deletePost(postId));
      return { text: `Article supprimé : ${quoted(post.title)}.`, target: post.title };
    },
  },
  categorie_blog: {
    label: 'une catégorie du blog',
    covers: ['blog/categories/actions.ts#deleteCategory'],
    async preview(wanted) {
      const category = await categoryOf(wanted);
      return {
        title: `Supprimer la catégorie ${quoted(category.name)}`,
        lines: [['Articles gardés, sans catégorie', String(category.post_count)]],
      };
    },
    async run(wanted) {
      const category = await categoryOf(wanted);
      must(await deleteCategory(wanted));
      return { text: `Catégorie supprimée : ${quoted(category.name)}.`, target: category.name };
    },
  },
};
