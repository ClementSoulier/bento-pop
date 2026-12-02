import { parseUrl } from './episodes';

/**
 * Le corps d'un article du blog, tel que l'app le dessine (chantier 36, §5.3
 * et §7). Le back-office l'écrit en JSON Tiptap et le valide à l'écriture
 * (`validateBlogDoc`, `apps/admin/src/lib/blog/document.ts`) ; la landing le
 * rend tel que rangé. L'app le revalide à son tour (D5) : une vieille version
 * reçoit des articles plus récents qu'elle, et rien d'imprévu ne doit la faire
 * tomber.
 *
 * Le document devient une liste de blocs typés, que `ArticleContent` n'a plus
 * qu'à dessiner :
 *
 * - ce que le site ne montre pas, l'app ne le montre pas non plus : un
 *   paragraphe vide, une image sans adresse, une vidéo ou un sondage
 *   illisibles ;
 * - ce que le site montre et que l'app ne sait pas dessiner (un nœud ajouté
 *   plus tard au back-office, une image en `http` que l'app ne charge pas)
 *   devient un bloc `elsewhere`, la ligne « Ce passage se lit sur le site »
 *   (D6), et le reste de l'article se lit ; plusieurs à la suite n'en font
 *   qu'une ;
 * - une marque inconnue est oubliée, son texte reste.
 *
 * Pur, sans `URL` (sous Hermes, elle ne tient que par le polyfill du client
 * Supabase), pour être testé dans node.
 */

export type ArticleMarks = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
};

export type ArticleInline =
  | {
      type: 'text';
      text: string;
      marks: ArticleMarks;
      /** Un lien que l'app accepte de suivre (`articleLinkTarget`), ou `null`. */
      href: string | null;
    }
  | { type: 'break' };

export type ArticlePollOption = {
  label: string;
  votes: number;
  /** Entier, au plus fort reste : la somme fait 100. */
  percent: number;
  /** En tête, ex æquo compris, dès qu'il y a un vote. */
  leading: boolean;
};

export type ArticlePoll = {
  question: string;
  weekTag: string | null;
  options: ArticlePollOption[];
  /** Recalculé : la somme des votes. */
  total: number;
  closedAt: string | null;
};

export type ArticleBlock =
  | { type: 'paragraph'; content: ArticleInline[] }
  | {
      type: 'heading';
      level: 2 | 3;
      content: ArticleInline[];
      /** L'ancre que le site lui donne, pour suivre un lien `#…` (`headingAnchor`). */
      anchor: string;
    }
  | { type: 'list'; ordered: boolean; start: number; items: ArticleBlock[][] }
  | { type: 'quote'; content: ArticleBlock[] }
  | { type: 'rule' }
  | {
      type: 'image';
      src: string;
      alt: string;
      /** La légende, `title` dans le document ; vide sans elle. */
      caption: string;
      /** Largeur sur hauteur, ou `null` : l'image tient alors dans un 16:9. */
      ratio: number | null;
    }
  | { type: 'youtube'; videoId: string; thumbnailUrl: string; watchUrl: string }
  | ({ type: 'poll' } & ArticlePoll)
  | { type: 'elsewhere' };

/** Le plafond du back-office : au-delà, le passage se lit sur le site. */
const MAX_DEPTH = 12;

const ELSEWHERE: ArticleBlock = { type: 'elsewhere' };
const BREAK: ArticleInline = { type: 'break' };

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const childrenOf = (node: Raw): unknown[] => (Array.isArray(node.content) ? node.content : []);

/**
 * Un lien que l'app peut suivre : `http(s)`, `mailto:`, un chemin du site ou
 * une ancre, comme `isSafeHref` du back-office ; `null` sinon, et le texte
 * reste, sans lien.
 */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2000) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (value.startsWith('#')) return value.length > 1 ? value : null;
  if (/^mailto:[^\s]+$/i.test(value)) return value;
  return parseUrl(value) ? value : null;
}

function readMarks(raw: unknown): { marks: ArticleMarks; href: string | null } {
  const marks: ArticleMarks = { bold: false, italic: false, underline: false, strike: false };
  let href: string | null = null;
  if (!Array.isArray(raw)) return { marks, href };
  for (const mark of raw) {
    if (!isObject(mark)) continue;
    switch (mark.type) {
      case 'bold':
      case 'italic':
      case 'underline':
      case 'strike':
        marks[mark.type] = true;
        break;
      case 'link':
        href = safeHref(isObject(mark.attrs) ? mark.attrs.href : undefined);
        break;
    }
  }
  return { marks, href };
}

/**
 * Les espaces de la typographie française, posées par l'app (D28) : une espace
 * ordinaire devant « : ; ! ? » et le guillemet fermant, ou après l'ouvrant,
 * devient insécable. La ponctuation ne part plus seule en début de ligne,
 * « : En » sous « Thermomètre » au lot 4. Rien ne change à la lecture, ni pour
 * le lecteur d'écran : seulement l'endroit où la ligne se coupe.
 */
export function frenchSpacing(text: string): string {
  return text.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}

/**
 * Le numéro qui finit une option du sondage, collé au mot qui le précède
 * (D28) : « Forza Horizon 6 », « GTA VI ». À 200 % au Pixel, « 6 » partait
 * seul à la ligne dans sa case (lot 4).
 */
export function glueFinalNumber(label: string): string {
  return label.replace(/ (\d+|[IVX]+)$/, '\u00a0$1');
}

/** Le texte et les retours à la ligne ; `lost` si un nœud inconnu s'y trouvait. */
function parseInline(nodes: unknown[]): { content: ArticleInline[]; lost: boolean } {
  const content: ArticleInline[] = [];
  let lost = false;
  for (const node of nodes) {
    if (isObject(node) && node.type === 'hardBreak') content.push(BREAK);
    else if (isObject(node) && node.type === 'text' && typeof node.text === 'string') {
      if (node.text !== '')
        content.push({ type: 'text', text: frenchSpacing(node.text), ...readMarks(node.marks) });
    } else lost = true;
  }
  return { content, lost };
}

/** Du texte qui se voit : un paragraphe d'espaces ou de retours ne rend rien. */
const hasText = (content: ArticleInline[]) =>
  content.some((inline) => inline.type === 'text' && inline.text.trim() !== '');

/** Le texte d'un nœud et de ses enfants, comme `nodeText` du site. */
function nodeText(node: unknown): string {
  if (!isObject(node)) return '';
  if (node.type === 'text') return typeof node.text === 'string' ? node.text : '';
  return childrenOf(node).map(nodeText).join('');
}

const stripAccents = (text: string) =>
  typeof text.normalize === 'function' ? text.normalize('NFD').replace(/[̀-ͯ]/g, '') : text;

/**
 * L'ancre d'un intertitre, celle que le site lui donne (`headingAnchor` de la
 * landing) : `le-retour-de-zelda`, puis `-2`, `-3` aux suivants du même nom.
 * Le même algorithme, pour qu'un lien `#le-retour-de-zelda` mène au même
 * endroit ici et sur le site.
 */
export function headingAnchor(text: string, used: Set<string>): string {
  const base =
    stripAccents(text)
      .toLowerCase()
      .replace(/['’`]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'section';
  let anchor = base;
  for (let i = 2; used.has(anchor); i++) anchor = `${base}-${i}`;
  used.add(anchor);
  return anchor;
}

const positive = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtube-nocookie.com', 'music.youtube.com']);

function queryParam(query: string, key: string): string | null {
  for (const pair of query.replace(/^\?/, '').split('&')) {
    const [name, value = ''] = pair.split('=');
    if (name !== key) continue;
    try {
      return decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * L'identifiant d'une vidéo YouTube depuis ses formes d'adresse courantes,
 * comme `youtubeIdFromUrl` du site : `watch?v=`, `youtu.be/`, `embed/`,
 * `shorts/`, `live/`, `v/`.
 */
export function youtubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const match = /^https?:\/\/([^/?#\s@]+)(\/[^?#\s]*)?(\?[^#\s]*)?(#\S*)?$/i.exec(raw.trim());
  if (!match) return null;
  const host = match[1]!.toLowerCase().replace(/^www\.|^m\./, '');
  const path = match[2] ?? '/';
  let id: string | null = null;
  if (host === 'youtu.be') id = path.slice(1).split('/')[0] || null;
  else if (YOUTUBE_HOSTS.has(host)) {
    id =
      path === '/watch'
        ? queryParam(match[3] ?? '', 'v')
        : (/^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(path)?.[1] ?? null);
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** Pourcentages entiers qui font 100, au plus fort reste, comme le site et le back-office. */
export function pollPercentages(votes: number[]): number[] {
  const total = votes.reduce((a, b) => a + b, 0);
  if (total <= 0) return votes.map(() => 0);
  const exact = votes.map((v) => (v * 100) / total);
  const floors = exact.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i] = (floors[i] ?? 0) + 1;
    rest -= 1;
  }
  return floors;
}

/**
 * Les résultats figés d'un sondage du Thermomètre (D13), relus comme le fait
 * le site (`readPollAttrs`) : une question, 2 à 8 options aux votes entiers ;
 * `null` sinon, et le bloc ne rend rien, comme sur le site.
 */
export function readPoll(attrs: unknown): ArticlePoll | null {
  if (!isObject(attrs)) return null;
  const { question, weekTag, options, closedAt } = attrs;
  if (typeof question !== 'string' || question.trim() === '') return null;
  if (!Array.isArray(options) || options.length < 2 || options.length > 8) return null;
  const clean: { label: string; votes: number }[] = [];
  for (const option of options) {
    const label = isObject(option) ? option.label : undefined;
    const votes = isObject(option) ? option.votes : undefined;
    if (typeof label !== 'string' || label.trim() === '') return null;
    if (typeof votes !== 'number' || !Number.isInteger(votes) || votes < 0) return null;
    clean.push({ label: glueFinalNumber(frenchSpacing(label.trim())), votes });
  }
  const total = clean.reduce((sum, o) => sum + o.votes, 0);
  const percents = pollPercentages(clean.map((o) => o.votes));
  const best = Math.max(...clean.map((o) => o.votes));
  return {
    question: frenchSpacing(question.trim()),
    weekTag: typeof weekTag === 'string' && weekTag.trim() !== '' ? weekTag.trim() : null,
    options: clean.map((o, i) => ({
      ...o,
      percent: percents[i] ?? 0,
      leading: total > 0 && o.votes === best,
    })),
    total,
    closedAt: typeof closedAt === 'string' && !Number.isNaN(Date.parse(closedAt)) ? closedAt : null,
  };
}

function parseImage(attrs: Raw): ArticleBlock[] {
  const src = typeof attrs.src === 'string' ? attrs.src.trim() : '';
  const url = src ? parseUrl(src) : null;
  // Sans adresse, le site ne montre rien ; en `http`, il la montre, l'app ne
  // la charge pas (D18) : elle renvoie au site.
  if (!url) return [];
  if (url.protocol !== 'https') return [ELSEWHERE];
  const width = positive(attrs.width);
  const height = positive(attrs.height);
  return [
    {
      type: 'image',
      src,
      alt: typeof attrs.alt === 'string' ? attrs.alt.trim() : '',
      caption: typeof attrs.title === 'string' ? attrs.title.trim() : '',
      ratio: width && height ? width / height : null,
    },
  ];
}

function parseBlock(node: unknown, depth: number, anchors: Set<string>): ArticleBlock[] {
  if (depth > MAX_DEPTH || !isObject(node) || typeof node.type !== 'string') return [ELSEWHERE];
  const attrs = isObject(node.attrs) ? node.attrs : {};
  const children = childrenOf(node);

  switch (node.type) {
    case 'paragraph': {
      const { content, lost } = parseInline(children);
      const blocks: ArticleBlock[] = hasText(content) ? [{ type: 'paragraph', content }] : [];
      return lost ? [...blocks, ELSEWHERE] : blocks;
    }
    case 'heading': {
      // L'ancre d'abord, vide ou non : le site en donne une à chaque intertitre.
      const anchor = headingAnchor(nodeText(node), anchors);
      const { content, lost } = parseInline(children);
      const level = attrs.level === 3 ? 3 : 2;
      const blocks: ArticleBlock[] = hasText(content)
        ? [{ type: 'heading', level, content, anchor }]
        : [];
      return lost ? [...blocks, ELSEWHERE] : blocks;
    }
    case 'bulletList':
    case 'orderedList': {
      const items: ArticleBlock[][] = [];
      let lost = false;
      for (const child of children) {
        if (isObject(child) && child.type === 'listItem') {
          const blocks = parseBlocks(childrenOf(child), depth + 2, anchors);
          if (blocks.length > 0) items.push(blocks);
        } else lost = true;
      }
      const start = node.type === 'orderedList' ? Math.floor(positive(attrs.start) ?? 1) : 1;
      const blocks: ArticleBlock[] = items.length
        ? [{ type: 'list', ordered: node.type === 'orderedList', start, items }]
        : [];
      return lost ? [...blocks, ELSEWHERE] : blocks;
    }
    case 'blockquote': {
      const content = parseBlocks(children, depth + 1, anchors);
      return content.length ? [{ type: 'quote', content }] : [];
    }
    case 'horizontalRule':
      return [{ type: 'rule' }];
    case 'image':
      return parseImage(attrs);
    case 'youtube': {
      const videoId = youtubeVideoId(attrs.src);
      return videoId
        ? [
            {
              type: 'youtube',
              videoId,
              thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
            },
          ]
        : [];
    }
    case 'poll': {
      const poll = readPoll(attrs);
      return poll ? [{ type: 'poll', ...poll }] : [];
    }
    default:
      return [ELSEWHERE];
  }
}

function parseBlocks(nodes: unknown[], depth: number, anchors: Set<string>): ArticleBlock[] {
  const out: ArticleBlock[] = [];
  for (const node of nodes) {
    for (const block of parseBlock(node, depth, anchors)) {
      // Plusieurs passages à lire sur le site, à la suite : une seule ligne.
      if (block.type === 'elsewhere' && out[out.length - 1]?.type === 'elsewhere') continue;
      out.push(block);
    }
  }
  return out;
}

/**
 * Le corps d'un article, bloc par bloc. Un document illisible n'est pas
 * vide : il se lit sur le site.
 */
export function parseArticleDoc(raw: unknown): ArticleBlock[] {
  if (!isObject(raw) || raw.type !== 'doc') return [ELSEWHERE];
  return parseBlocks(childrenOf(raw), 1, new Set());
}

/** Le texte d'une suite de fragments, retours à la ligne compris. */
export function inlineText(content: ArticleInline[]): string {
  return content.map((inline) => (inline.type === 'text' ? inline.text : '\n')).join('');
}

/** « 1 234 », les milliers séparés d'une espace fine insécable, sans `Intl`. */
export function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** La lettre d'une option, A à H, comme sur le site. */
export const pollLetter = (index: number) => String.fromCharCode(65 + index);

/** « 41 % », l'espace fine insécable avant le signe. */
export const percentLabel = (percent: number) => `${percent} %`;

/** Une option pour le lecteur d'écran : « A, Le stand de goodies : 41 %, 46 votes, en tête ». */
export function pollOptionAccessibilityLabel(option: ArticlePollOption, index: number): string {
  const votes = `${groupDigits(option.votes)} vote${option.votes > 1 ? 's' : ''}`;
  return `${pollLetter(index)}, ${option.label} : ${percentLabel(option.percent)}, ${votes}${option.leading ? ', en tête' : ''}`;
}

/**
 * « Le Thermomètre · Semaine 48 », le numéro collé à son mot par une
 * insécable : « 19 » partait seul à la ligne au SE à 130 % (lot 4 du 36).
 */
export function pollEyebrow(poll: Pick<ArticlePoll, 'weekTag'>): string {
  const week = poll.weekTag?.replace(/ (\d)/g, '\u00a0$1');
  return `Le Thermomètre${week ? ` · ${week}` : ''}`;
}

/** « 112 votes · résultats arrêtés le 30 nov. 2026 », la date déjà écrite par l'appelant. */
export function pollFooter(poll: Pick<ArticlePoll, 'total'>, closedLabel: string): string {
  const votes = `${groupDigits(poll.total)} vote${poll.total > 1 ? 's' : ''}`;
  return closedLabel ? `${votes} · résultats arrêtés le ${closedLabel}` : votes;
}

/**
 * Le pied lu à la voix : la date en toutes lettres (« 30 novembre 2026 »),
 * une virgule plutôt que le point médian, que le lecteur d'écran prononce.
 */
export function pollFooterAccessibilityLabel(
  poll: Pick<ArticlePoll, 'total'>,
  closedLongLabel: string,
): string {
  const votes = `${groupDigits(poll.total)} vote${poll.total > 1 ? 's' : ''}`;
  return closedLongLabel ? `${votes}, résultats arrêtés le ${closedLongLabel}` : votes;
}
