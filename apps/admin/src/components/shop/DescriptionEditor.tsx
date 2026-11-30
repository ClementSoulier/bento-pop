'use client';

import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { isSafeHref } from '@/lib/blog/document';
import type { ProductDoc } from '@/lib/shop/description';
import { clsx } from '@/lib/clsx';

type Props = {
  initialContent: ProductDoc;
  onChange: (doc: ProductDoc) => void;
};

/**
 * Éditeur de la description d'une fiche (docs/BOUTIQUE.md, D6) : paragraphes,
 * gras, italique, listes et liens. Ses extensions sont exactement celles que
 * `validateProductDoc` accepte : en ajouter une demande de toucher aux deux, et
 * au rendu de la landing.
 */
export function DescriptionEditor({ initialContent, onChange }: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        horizontalRule: false,
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: false,
          defaultProtocol: 'https',
          isAllowedUri: (url) => isSafeHref(url),
        },
      }),
      Placeholder.configure({
        placeholder: 'Matière, coupe, impression, entretien… Ce qui aide à choisir.',
      }),
    ],
    content: initialContent.content && initialContent.content.length > 0 ? initialContent : '',
    editorProps: {
      attributes: {
        class: 'blog-prose min-h-[180px] px-5 py-4 focus:outline-none',
        'aria-label': 'Description de l’article',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as ProductDoc),
  });

  return (
    <div className="overflow-hidden rounded-admin-input border border-admin-border bg-admin-surface">
      {editor ? <Toolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      link: e.isActive('link'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const onLink = () => {
    const current = (editor.getAttributes('link').href as string | undefined) ?? '';
    const url = window.prompt('Adresse du lien (vide pour retirer le lien)', current || 'https://');
    if (url === null) return;
    const trimmed = url.trim();
    if (trimmed === '' || trimmed === 'https://') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (!isSafeHref(trimmed)) {
      window.alert('Lien refusé : utilise une adresse http(s), mailto: ou un chemin du site (/emissions/…).');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
  };

  return (
    <div
      role="toolbar"
      aria-label="Mise en forme de la description"
      className="flex flex-wrap items-center gap-1 border-b border-admin-border bg-admin-surface-2 px-2 py-1.5"
    >
      <Btn label="Gras (Cmd+B)" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
        <b>B</b>
      </Btn>
      <Btn label="Italique (Cmd+I)" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <i>I</i>
      </Btn>
      <Btn label="Lien" active={state.link} onClick={onLink}>
        Lien
      </Btn>
      <span aria-hidden className="mx-1 h-5 w-px bg-admin-border" />
      <Btn
        label="Liste à puces"
        active={state.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        • Liste
      </Btn>
      <Btn
        label="Liste numérotée"
        active={state.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        1. Liste
      </Btn>
      <div className="flex-1" />
      <Btn label="Annuler (Cmd+Z)" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()}>
        ↶
      </Btn>
      <Btn label="Rétablir (Cmd+Maj+Z)" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()}>
        ↷
      </Btn>
    </div>
  );
}

function Btn({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'min-w-[32px] rounded-md px-2 py-1 text-[12px] font-semibold transition-colors',
        active ? 'bg-admin-ink text-bento-cream' : 'text-admin-ink-2 hover:bg-admin-bg',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      {children}
    </button>
  );
}
