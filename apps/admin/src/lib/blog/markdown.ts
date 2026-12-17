/**
 * Le Markdown d'un article, pour les outils de Claude (chantier 66) : le document Tiptap
 * s'écrit et se relit sans perdre ce que l'éditeur sait faire.
 *
 *   ## et ###                                 intertitres
 *   **gras** *italique* ~~barré~~ <u>souligné</u> [lien](adresse)
 *   - ou 1.                                   listes, imbriquées par décalage
 *   > et ---                                  citation, séparateur
 *   ![texte alternatif](adresse "légende")    image, seule sur sa ligne
 *   https://youtu.be/…                        vidéo, seule sur sa ligne
 *   [[sondage <identifiant>]]                 résultats figés d'un sondage
 *
 * Une image, une vidéo et un sondage ne portent ici que ce que le Markdown sait dire :
 * l'appelant leur rend leurs autres attributs (dimensions, votes).
 *
 * Import relatif : le lanceur de tests (tsx) ne résout pas l'alias `@/`.
 */
import { youtubeIdFromUrl, type BlogDoc, type BlogMark, type BlogNode } from './document';

/** Un Markdown que l'article ne sait pas rendre : le message se montre tel quel. */
export class MarkdownError extends Error {}

// ------------------------------------------------------------------ vers le Markdown

const WRAP = ['link', 'underline', 'strike', 'bold', 'italic'] as const;
const FENCE = {
  underline: ['<u>', '</u>'],
  strike: ['~~', '~~'],
  bold: ['**', '**'],
  italic: ['*', '*'],
} as const;

function escapeText(text: string, inLink: boolean): string {
  return text
    .replace(/\s*\n\s*/g, ' ')
    .replace(/[\\*`~]/g, '\\$&')
    .replace(inLink ? /[[\]]/g : /\](?=\(|$)/g, '\\$&')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/<(?=[a-z/!])/gi, '\\<');
}

const target = (url: string) =>
  /[\s()<>]/.test(url) ? `<${url.replace(/[<>\s]/g, encodeURIComponent)}>` : url;

const markOf = (node: BlogNode, type: string) => node.marks?.find((m) => m.type === type);
const sameMark = (a: BlogMark | undefined, b: BlogMark | undefined) =>
  a?.type === b?.type && a?.attrs?.href === b?.attrs?.href;

/** Deux suites d'étoiles qui se touchent se liraient comme une seule : un commentaire les sépare. */
const glue = (left: string, right: string) =>
  left.endsWith('*') && right.startsWith('*') ? `${left}<!---->${right}` : left + right;

function inlineToMarkdown(nodes: readonly BlogNode[], lineBreak: string, level = 0): string {
  const type = WRAP[level];
  if (!type) {
    return nodes
      .map((n) =>
        n.type === 'hardBreak' ? lineBreak : escapeText(n.text ?? '', Boolean(markOf(n, 'link'))),
      )
      .join('');
  }
  let out = '';
  for (let i = 0; i < nodes.length; ) {
    const mark = markOf(nodes[i]!, type);
    let end = i + 1;
    while (end < nodes.length && sameMark(markOf(nodes[end]!, type), mark)) end++;
    const inner = inlineToMarkdown(nodes.slice(i, end), lineBreak, level + 1);
    i = end;
    // Un espace au bord sort de la mise en forme : « **gras **» ne se relirait pas.
    const [, before = '', core = '', after = ''] =
      /^((?:\s|\\\n)*)([\s\S]*?)((?:\s|\\\n)*)$/.exec(inner) ?? [];
    if (!mark || !core) {
      out = glue(out, inner);
    } else if (type === 'link') {
      // « Bravo ! » collé à un lien se lirait comme une image.
      if (!before) out = out.replace(/!$/, '\\!');
      out += `${before}[${core}](${target(String(mark.attrs?.href ?? ''))})${after}`;
    } else {
      const [open, close] = FENCE[type];
      const whole = /^\*[^*]+\*$/.test(core) ? open + core + close : glue(glue(open, core), close);
      out = glue(out + before, whole) + after;
    }
  }
  return out;
}

/** Ce qui, en début de ligne, passerait pour un bloc. */
const escapeStart = (line: string) =>
  line
    .replace(/^[ \t]+/, '')
    .replace(/^(?:[#>+|-]|\[\[)/, '\\$&')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2');

const isList = (node: BlogNode) => node.type.endsWith('List');

function itemToMarkdown(item: BlogNode, marker: string): string {
  const body = blocksToMarkdown(item.content ?? [], true);
  return (marker + body.replace(/\n(?!\n|$)/g, `\n${' '.repeat(marker.length)}`)).trimEnd();
}

function blockToMarkdown(node: BlogNode): string {
  const children = node.content ?? [];
  switch (node.type) {
    case 'paragraph': {
      const text = inlineToMarkdown(children, '\\\n')
        .split('\n')
        .map(escapeStart)
        .join('\n')
        .trimEnd();
      return youtubeIdFromUrl(text) ? text.replace(':', '\\:') : text;
    }
    case 'heading':
      return `${'#'.repeat(Number(node.attrs?.level) || 2)} ${inlineToMarkdown(children, '<br>')
        .trim()
        .replace(/(\s)(#+)$/, '$1\\$2')}`;
    case 'bulletList':
      return children.map((item) => itemToMarkdown(item, '- ')).join('\n');
    case 'orderedList': {
      const start = Number(node.attrs?.start) || 1;
      return children.map((item, i) => itemToMarkdown(item, `${start + i}. `)).join('\n');
    }
    case 'blockquote':
      return blocksToMarkdown(children)
        .split('\n')
        .map((l) => `> ${l}`.trimEnd())
        .join('\n');
    case 'horizontalRule':
      return '---';
    case 'image': {
      const { src, alt, title } = node.attrs ?? {};
      const caption = title ? ` "${String(title).replace(/["\\]/g, '\\$&')}"` : '';
      return `![${String(alt ?? '').replace(/[[\]\\]/g, '\\$&')}](${target(String(src ?? ''))}${caption})`;
    }
    case 'youtube':
      return String(node.attrs?.src ?? '');
    case 'poll':
      return `[[sondage ${String(node.attrs?.weekId ?? '')}]]`;
    default:
      return '';
  }
}

function blocksToMarkdown(nodes: readonly BlogNode[], inItem = false): string {
  let out = '';
  let last = '';
  for (const node of nodes) {
    const text = blockToMarkdown(node);
    if (!text) continue;
    const gap = inItem && isList(node) ? '\n' : '\n\n';
    // Deux listes du même genre qui se suivent n'en feraient qu'une : un commentaire les sépare.
    out += (last && gap) + (isList(node) && last === node.type ? `<!---->${gap}` : '') + text;
    last = node.type;
  }
  return out;
}

export const docToMarkdown = (doc: BlogDoc) => blocksToMarkdown(doc.content ?? []);

// ------------------------------------------------------------------ depuis le Markdown

type Piece = { text: string; marks: BlogMark[]; lineBreak?: true };
/** Une suite de `*`, `_` ou `~` : elle ouvre, ferme, ou reste du texte. */
type Delimiter = {
  at: number;
  char: string;
  count: number;
  size: number;
  opens: boolean;
  closes: boolean;
};

const IMAGE =
  /!\[((?:\\.|[^[\]\\])*)\]\(\s*(?:<([^<>]*)>|([^\s()]+))(?:\s+"((?:\\.|[^"\\])*)")?\s*\)/y;
const DESTINATION =
  /\(\s*(?:<([^<>\n]*)>|((?:[^\s()]|\([^\s()]*\))*))(?:\s+"(?:\\.|[^"\\])*")?\s*\)/y;
const unescape = (text: string) => text.replace(/\\([!-/:-@[-`{-~])/g, '$1');
const isWord = (c: string | undefined) => Boolean(c && /[\p{L}\p{N}]/u.test(c));
const isSolid = (c: string | undefined) => Boolean(c && !/\s/.test(c));

function at(re: RegExp, text: string, index: number): RegExpExecArray | null {
  re.lastIndex = index;
  return re.exec(text);
}

/** Le crochet qui ferme chaque crochet ouvert. */
function closingBrackets(src: string): Map<number, number> {
  const closing = new Map<number, number>();
  const open: number[] = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '[') open.push(i);
    else if (src[i] === ']' && open.length) closing.set(open.pop()!, i);
  }
  return closing;
}

function inlinePieces(src: string): Piece[] {
  const pieces: Piece[] = [];
  const delimiters: Delimiter[] = [];
  const closing = closingBrackets(src);
  let text = '';
  const push = (...added: Piece[]) => {
    if (text) pieces.push({ text, marks: [] });
    text = '';
    pieces.push(...added);
  };
  const wrapped = (inner: string, mark: BlogMark) =>
    push(...inlinePieces(inner).map((p) => ({ ...p, marks: [...p.marks, mark] })));

  for (let i = 0; i < src.length; ) {
    const c = src[i]!;
    let m: RegExpExecArray | null;
    if (c === '\\' && src[i + 1] === '\n') {
      push({ text: '', marks: [], lineBreak: true });
      i += 2;
    } else if (c === '\\' && /[!-/:-@[-`{-~]/.test(src[i + 1] ?? '')) {
      text += src[i + 1];
      i += 2;
    } else if (c === '`') {
      throw new MarkdownError('Le blog n’affiche pas de code : retire les accents graves.');
    } else if ((m = at(/<!--[\s\S]*?-->/y, src, i))) {
      i += m[0].length;
    } else if ((m = at(/<br\s*\/?>/iy, src, i))) {
      push({ text: '', marks: [], lineBreak: true });
      i += m[0].length;
    } else if ((m = at(/<u>([\s\S]*?)<\/u>/iy, src, i))) {
      wrapped(m[1]!, { type: 'underline' });
      i += m[0].length;
    } else if ((m = at(/<(https?:\/\/[^\s<>]+)>/iy, src, i))) {
      push({ text: m[1]!, marks: [{ type: 'link', attrs: { href: m[1]! } }] });
      i += m[0].length;
    } else if ((m = at(/<\/?[a-z][^>]*>/iy, src, i))) {
      throw new MarkdownError(`Balise HTML non prise en charge : ${m[0].slice(0, 60)}`);
    } else if (at(IMAGE, src, i)) {
      throw new MarkdownError('Une image se met seule sur sa ligne, entre deux lignes vides.');
    } else if (c === '[') {
      const end = closing.get(i);
      m = end === undefined ? null : at(DESTINATION, src, end + 1);
      if (m && end !== undefined) {
        wrapped(src.slice(i + 1, end), {
          type: 'link',
          attrs: { href: unescape(m[1] ?? m[2] ?? '') },
        });
        i = end + 1 + m[0].length;
      } else {
        text += c;
        i++;
      }
    } else if ((m = at(/\*+|_+|~{2,}/y, src, i))) {
      const size = m[0].length;
      const [before, after] = [src[i - 1], src[i + size]];
      push({ text: m[0], marks: [] });
      delimiters.push({
        at: pieces.length - 1,
        char: c,
        count: size,
        size,
        opens: isSolid(after) && !(c === '_' && isWord(before)),
        closes: isSolid(before) && !(c === '_' && isWord(after)),
      });
      i += size;
    } else {
      text += c;
      i++;
    }
  }
  push();
  matchDelimiters(pieces, delimiters);
  return pieces.filter((p) => p.text || p.lineBreak);
}

/** L'algorithme de CommonMark : chaque fermeture cherche l'ouverture la plus proche. */
function matchDelimiters(pieces: Piece[], delimiters: Delimiter[]): void {
  const openers: Delimiter[] = [];
  for (const closer of delimiters) {
    for (let o = openers.length - 1; closer.closes && o >= 0 && closer.count > 0; o--) {
      const opener = openers[o]!;
      if (opener.char !== closer.char) continue;
      const both = opener.closes || closer.opens;
      if (both && (opener.size + closer.size) % 3 === 0 && opener.size % 3 !== 0) continue;
      const strong = opener.count >= 2 && closer.count >= 2;
      if (closer.char === '~' && !strong) continue;
      const type = closer.char === '~' ? 'strike' : strong ? 'bold' : 'italic';
      for (let p = opener.at + 1; p < closer.at; p++) {
        const { marks } = pieces[p]!;
        if (!marks.some((k) => k.type === type)) marks.push({ type });
      }
      for (const d of [opener, closer]) {
        d.count -= strong ? 2 : 1;
        pieces[d.at]!.text = d.char.repeat(d.count);
      }
      // Ce qui restait ouvert entre les deux ne se fermera plus ; l'ouverture sert tant qu'il lui reste des signes.
      openers.length = opener.count > 0 ? ++o : o;
    }
    if (closer.opens && closer.count > 0) openers.push(closer);
  }
}

const rank = (mark: BlogMark) => (WRAP as readonly string[]).indexOf(mark.type);

function inlineNodes(src: string): BlogNode[] {
  const nodes: BlogNode[] = [];
  for (const { text, marks, lineBreak } of inlinePieces(src)) {
    marks.sort((a, b) => rank(a) - rank(b));
    const last = nodes.at(-1);
    if (lineBreak) nodes.push({ type: 'hardBreak' });
    else if (last?.type === 'text' && JSON.stringify(last.marks ?? []) === JSON.stringify(marks))
      last.text += text;
    else nodes.push({ type: 'text', text, ...(marks.length ? { marks } : {}) });
  }
  return nodes;
}

const withText = (type: string, src: string, attrs?: BlogNode['attrs']): BlogNode => {
  const content = inlineNodes(src);
  return { type, ...(attrs ? { attrs } : {}), ...(content.length ? { content } : {}) };
};

const LIST = /^( *)([-*+]|\d{1,9}[.)])(?:( +)(.*))?$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
const POLL = /^ {0,3}\[\[sondage ?([\w-]*)\]\][ \t]*$/;
const COMMENT = /^ {0,3}<!--.*-->[ \t]*$/;
const isBlank = (line: string | undefined) => line === undefined || /^[ \t]*$/.test(line);
const indentOf = (line: string) => /^ */.exec(line)![0].length;
const kindOf = (marker: string) => (/\d/.test(marker) ? 'orderedList' : 'bulletList');

/** Le bloc d'une seule ligne : image, vidéo, sondage, séparateur, intertitre. */
function lineBlock(line: string): BlogNode | null {
  const bare = line.trim();
  const image = at(IMAGE, bare, 0);
  if (image && image[0].length === bare.length) {
    const [, alt = '', quoted, plain, title] = image;
    return {
      type: 'image',
      attrs: {
        src: quoted ?? plain ?? '',
        alt: unescape(alt).trim(),
        title: title ? unescape(title) : null,
      },
    };
  }
  if (youtubeIdFromUrl(bare)) return { type: 'youtube', attrs: { src: bare } };
  const poll = POLL.exec(line);
  if (poll) return { type: 'poll', attrs: { weekId: poll[1] || null } };
  if (RULE.test(line)) return { type: 'horizontalRule' };
  const heading = HEADING.exec(line);
  if (heading) {
    return withText('heading', (heading[2] ?? '').replace(/(^|[ \t])#+[ \t]*$/, '').trim(), {
      level: heading[1]!.length,
    });
  }
  return null;
}

const startsBlock = (line: string) =>
  /^ {0,3}>/.test(line) || COMMENT.test(line) || LIST.test(line) || lineBlock(line) !== null;

function listBlock(lines: string[], from: number): { node: BlogNode; next: number } {
  const first = LIST.exec(lines[from]!)!;
  const base = first[1]!.length;
  const type = kindOf(first[2]!);
  const items: BlogNode[] = [];
  let i = from;
  while (i < lines.length) {
    const m = LIST.exec(lines[i]!);
    // Deux espaces de plus suffisent à imbriquer, même sous « 1. ».
    if (!m || kindOf(m[2]!) !== type || m[1]!.length >= base + 2) break;
    const inside = m[1]!.length + m[2]!.length + (m[3] && m[3].length <= 4 ? m[3].length : 1);
    const own = [m[4] ?? ''];
    for (i++; i < lines.length; i++) {
      const line = lines[i]!;
      if (isBlank(line)) {
        let next = i;
        while (next < lines.length && isBlank(lines[next])) next++;
        if (next === lines.length || indentOf(lines[next]!) < base + 2) break;
        own.push('');
        i = next - 1;
      } else if (indentOf(line) >= base + 2) own.push(line.slice(Math.min(indentOf(line), inside)));
      else if (startsBlock(line)) break;
      else own.push(line);
    }
    const content = blocks(own);
    items.push({
      type: 'listItem',
      content: content[0]?.type === 'paragraph' ? content : [{ type: 'paragraph' }, ...content],
    });
    let after = i;
    while (after < lines.length && isBlank(lines[after])) after++;
    if (after < lines.length && LIST.test(lines[after]!)) i = after;
  }
  const start = Number.parseInt(first[2]!, 10);
  return { node: { type, ...(start > 1 ? { attrs: { start } } : {}), content: items }, next: i };
}

function blocks(lines: string[]): BlogNode[] {
  const out: BlogNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    const single = isBlank(line) ? null : lineBlock(line);
    if (isBlank(line) || COMMENT.test(line)) {
      i++;
    } else if (single) {
      out.push(single);
      i++;
    } else if (/^ {0,3}>/.test(line)) {
      const quote: string[] = [];
      for (; i < lines.length && /^ {0,3}>/.test(lines[i]!); i++)
        quote.push(lines[i]!.replace(/^ {0,3}> ?/, ''));
      out.push({ type: 'blockquote', content: blocks(quote) });
    } else if (LIST.test(line)) {
      const { node, next } = listBlock(lines, i);
      out.push(node);
      i = next;
    } else if (/^\s*(?:```|~~~)/.test(line)) {
      throw new MarkdownError('Le blog n’affiche pas de bloc de code.');
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      throw new MarkdownError('Le blog n’affiche pas de tableau : écris une liste.');
    } else {
      let text = '';
      for (
        let first = true;
        i < lines.length && !isBlank(lines[i]) && (first || !startsBlock(lines[i]!));
        i++, first = false
      ) {
        text += lines[i]!.replace(/^[ \t]+/, '').replace(/ {2,}$/, '\\');
        // Une barre oblique en fin de ligne, si elle n'est pas elle-même échappée, va à la ligne.
        text += /(?:^|[^\\])(?:\\\\)*\\$/.test(text) ? '\n' : ' ';
      }
      out.push(withText('paragraph', text.replace(/\\?\s+$/, '')));
    }
  }
  return out;
}

export function markdownToDoc(markdown: string): BlogDoc {
  return {
    type: 'doc',
    content: blocks(markdown.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')),
  };
}
