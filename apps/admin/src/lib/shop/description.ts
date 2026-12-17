/**
 * Description d'une fiche de la boutique : un document Tiptap, comme un article
 * du blog, mais réduit (docs/BOUTIQUE.md, D6) aux paragraphes, au gras, à
 * l'italique, aux listes et aux liens. La landing la rend avec le moteur du blog.
 *
 * L'éditeur du BO ne charge que ces extensions (`components/shop/DescriptionEditor`),
 * et le serveur refuse tout document qui sort de la liste.
 */
import { isSafeHref, type BlogDoc, type BlogMark, type BlogNode } from '../blog/document';

export type ProductDoc = BlogDoc;

export const EMPTY_PRODUCT_DOC: ProductDoc = { type: 'doc', content: [] };

const CHILDREN: Record<string, readonly string[]> = {
  doc: ['paragraph', 'bulletList', 'orderedList'],
  paragraph: ['text', 'hardBreak'],
  bulletList: ['listItem'],
  orderedList: ['listItem'],
  listItem: ['paragraph', 'bulletList', 'orderedList'],
};

export const PRODUCT_MARKS = ['bold', 'italic', 'link'] as const;

/** Une description de 1 500 mots tient largement dessous. */
const MAX_JSON_BYTES = 50_000;
const MAX_DEPTH = 8;

export type ProductDocValidation = { ok: true; doc: ProductDoc } | { ok: false; error: string };

export function validateProductDoc(input: unknown): ProductDocValidation {
  if (!input || typeof input !== 'object' || (input as { type?: unknown }).type !== 'doc') {
    return { ok: false, error: 'Description illisible : document attendu.' };
  }
  let size: number;
  try {
    size = JSON.stringify(input).length;
  } catch {
    return { ok: false, error: 'Description illisible.' };
  }
  if (size > MAX_JSON_BYTES) {
    return { ok: false, error: 'Description trop longue : garde l’essentiel (matière, coupe, entretien).' };
  }
  const error = checkNode(input as BlogNode, null, 0);
  return error ? { ok: false, error } : { ok: true, doc: input as ProductDoc };
}

function checkNode(node: BlogNode, parent: string | null, depth: number): string | null {
  if (depth > MAX_DEPTH) return 'Description trop imbriquée.';
  if (!node || typeof node !== 'object' || typeof node.type !== 'string') {
    return 'Bloc illisible dans la description.';
  }
  const allowedHere = parent === null ? ['doc'] : (CHILDREN[parent] ?? []);
  if (!allowedHere.includes(node.type)) {
    return `Élément non pris en charge dans une description : « ${node.type} ».`;
  }

  if (node.type === 'text') {
    if (typeof node.text !== 'string') return 'Texte illisible dans la description.';
    for (const mark of node.marks ?? []) {
      if (!(PRODUCT_MARKS as readonly string[]).includes(mark?.type)) {
        return `Mise en forme non prise en charge dans une description : « ${String(mark?.type)} ».`;
      }
      if (mark.type === 'link' && !isSafeHref(mark.attrs?.href)) {
        return `Lien refusé : « ${String(mark.attrs?.href ?? '')} ». Utilise une adresse http(s), mailto ou un chemin du site.`;
      }
    }
    return null;
  }
  if (node.type === 'hardBreak') return null;

  if (node.marks && node.marks.length > 0) return 'Mise en forme inattendue sur un bloc.';
  for (const child of node.content ?? []) {
    const error = checkNode(child, node.type, depth + 1);
    if (error) return error;
  }
  return null;
}

/**
 * La description écrite par Claude (chantier 66) : paragraphes séparés par une ligne
 * vide, listes « - » ou « 1. », **gras**, *italique*, [lien](adresse).
 */
export function productDocFromText(text: string): ProductDoc {
  const content: BlogNode[] = [];
  let open = null as BlogNode | null;
  for (const line of text.split(/\r?\n/)) {
    const item = /^\s*(?:([-*•])|\d+[.)])\s+(.+)$/.exec(line);
    if (item) {
      const type = item[1] ? 'bulletList' : 'orderedList';
      if (open?.type !== type) content.push((open = { type, content: [] }));
      open.content!.push({ type: 'listItem', content: [{ type: 'paragraph', content: inline(item[2]!.trim()) }] });
    } else if (!line.trim()) {
      open = null;
    } else if (open?.type === 'paragraph') {
      open.content!.push({ type: 'hardBreak' }, ...inline(line.trim()));
    } else {
      content.push((open = { type: 'paragraph', content: inline(line.trim()) }));
    }
  }
  return { type: 'doc', content };
}

const INLINE = /\*\*(\S(?:.*?\S)?)\*\*(?!\*)|\*(\S(?:.*?\S)?)\*|\[([^\]]+)\]\(([^)\s]+)\)/;

function inline(text: string, marks: BlogMark[] = []): BlogNode[] {
  const found = INLINE.exec(text);
  if (!found) return text ? [{ type: 'text', text, ...(marks.length ? { marks } : {}) }] : [];
  const [whole, bold, italic, label, href] = found;
  const mark: BlogMark = bold ? { type: 'bold' } : italic ? { type: 'italic' } : { type: 'link', attrs: { href } };
  return [
    ...inline(text.slice(0, found.index), marks),
    ...inline((bold ?? italic ?? label)!, [...marks, mark]),
    ...inline(text.slice(found.index + whole.length), marks),
  ];
}

/** L'inverse, pour relire une description avant de la retoucher. */
export function productDocToText(doc: ProductDoc): string {
  return (doc.content ?? []).map((node) => blockText(node)).join('\n\n');
}

function blockText(node: BlogNode, indent = ''): string {
  if (node.type === 'paragraph') {
    return (node.content ?? []).map(inlineText).join('').replace(/\n/g, `\n${indent}`);
  }
  return (node.content ?? [])
    .map((item, i) => {
      const bullet = node.type === 'orderedList' ? `${i + 1}. ` : '- ';
      const blocks = (item.content ?? []).map((child) => blockText(child, `${indent}  `));
      return `${indent}${bullet}${blocks.join('\n')}`;
    })
    .join('\n');
}

function inlineText(node: BlogNode): string {
  if (node.type === 'hardBreak') return '\n';
  return (node.marks ?? []).reduceRight(
    (text, mark) =>
      mark.type === 'bold' ? `**${text}**` : mark.type === 'italic' ? `*${text}*` : `[${text}](${String(mark.attrs?.href)})`,
    node.text ?? '',
  );
}
