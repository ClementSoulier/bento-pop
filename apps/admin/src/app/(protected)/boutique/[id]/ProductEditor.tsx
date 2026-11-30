'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ShopProductStatus } from '@bento-pop/supabase/types';
import { StatusBadge } from '@/components/StatusBadge';
import { TrashIcon } from '@/components/icons';
import { DescriptionEditor } from '@/components/shop/DescriptionEditor';
import { ImagesField, type ImageItem } from '@/components/shop/ImagesField';
import { VariantsField, newVariantRow, type VariantRow } from '@/components/shop/VariantsField';
import { PRODUCT_STATUS_LABELS } from '@/lib/shop/catalog';
import { EMPTY_PRODUCT_DOC, type ProductDoc } from '@/lib/shop/description';
import { centsToInput, formatEuros, parseEuros } from '@/lib/shop/money';
import { issuesByPath, shopProductSchema, type ShopProductPayload } from '@/lib/shop/schemas';
import { slugify } from '@/lib/slugify';
import { clsx } from '@/lib/clsx';
import { deleteProduct, saveProduct, type SavedVariant } from '../actions';

export type EditableProduct = {
  id: string;
  slug: string;
  name: string;
  description: ProductDoc;
  price_cents: number;
  status: ShopProductStatus;
  seo_description: string;
  images: ImageItem[];
  variants: SavedVariant[];
  /** Déjà commandé : la fiche s'archive, elle ne s'efface plus. */
  ordered: boolean;
};

const toRow = (v: SavedVariant): VariantRow => ({
  key: v.id,
  id: v.id,
  label: v.label,
  stock: String(v.stock),
  expected_stock: v.stock,
  archived: v.archived,
});

const STATUS_BADGE = { published: 'live', draft: 'draft', archived: 'archived' } as const;

export function ProductEditor({ product, landingUrl }: { product: EditableProduct | null; landingUrl: string | null }) {
  const router = useRouter();
  const isNew = !product;
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState(product?.name ?? '');
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [autoSlug, setAutoSlug] = useState(isNew);
  const [price, setPrice] = useState(centsToInput(product?.price_cents));
  const [status, setStatus] = useState<ShopProductStatus>(product?.status ?? 'draft');
  const [seoDescription, setSeoDescription] = useState(product?.seo_description ?? '');
  const descriptionRef = useRef<ProductDoc>(product?.description ?? EMPTY_PRODUCT_DOC);
  const [images, setImages] = useState<ImageItem[]>(product?.images ?? []);
  const [variants, setVariants] = useState<VariantRow[]>(
    product ? product.variants.map(toRow) : [newVariantRow('Taille unique')],
  );

  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<ShopProductStatus>(product?.status ?? 'draft');

  const touch = () => setDirty(true);

  // Garde-fou : quitter la page avec des modifications non enregistrées.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const priceCents = parseEuros(price);

  const onName = (value: string) => {
    setName(value);
    if (autoSlug) setSlug(slugify(value));
    touch();
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    setNotice(null);
    const payload: ShopProductPayload = {
      ...(product ? { id: product.id } : {}),
      slug: slug.trim(),
      name: name.trim(),
      // Vide : 0, pour « Prix requis » plutôt que « Prix invalide ».
      price_cents: price.trim() === '' ? 0 : (priceCents ?? Number.NaN),
      status,
      seo_description: seoDescription.trim(),
      // Le document repasse par JSON : ProseMirror crée des objets sans prototype,
      // que React refuse de transmettre à une action serveur.
      description: JSON.parse(JSON.stringify(descriptionRef.current)) as ProductDoc,
      images,
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        label: v.label.trim(),
        stock: v.stock.trim() === '' ? Number.NaN : Number(v.stock),
        expected_stock: v.expected_stock,
        archived: v.archived,
      })),
    };
    const check = shopProductSchema.safeParse(payload);
    if (!check.success) {
      setErrors(issuesByPath(check.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const result = await saveProduct(payload);
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      setDirty(false);
      setSavedStatus(status);
      if (isNew) {
        router.replace(`/boutique/${result.id}`);
        return;
      }
      setVariants(result.variants.map(toRow));
      setSavedAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
      if (result.archived.length > 0) {
        setNotice(
          `Déjà commandée${result.archived.length > 1 ? 's' : ''}, ${result.archived.map((l) => `« ${l} »`).join(', ')} ${
            result.archived.length > 1 ? 'ont été masquées' : 'a été masquée'
          } plutôt qu’effacée${result.archived.length > 1 ? 's' : ''}.`,
        );
      }
      router.refresh();
    });
  };

  const onDelete = () => {
    if (!product) return;
    if (!confirm(`Supprimer définitivement « ${product.name} » et ses photos ? Cette action est irréversible.`)) return;
    startTransition(async () => {
      const result = await deleteProduct(product.id);
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      setDirty(false);
      router.replace('/boutique');
    });
  };

  const publicUrl = landingUrl && product ? `${landingUrl.replace(/\/$/, '')}/boutique/${product.slug}` : null;
  const firstError = Object.values(errors)[0];

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="min-w-0 space-y-4">
        <div className="admin-card space-y-4 p-5">
          <label className="block">
            <span className="sr-only">Nom de l’article</span>
            <input
              className="w-full border-none bg-transparent text-[28px] font-bold leading-tight outline-none placeholder:text-admin-muted"
              placeholder="Nom de l’article"
              maxLength={120}
              value={name}
              onChange={(e) => onName(e.target.value)}
            />
            {errors.name ? <span className="mt-1 block text-[11px] text-bento-red">{errors.name}</span> : null}
          </label>
          <label className="block">
            <FieldLabel>Slug</FieldLabel>
            <div className="flex gap-2">
              <input
                className={clsx('admin-input font-mono text-[12px]', errors.slug && 'border-bento-red')}
                spellCheck={false}
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setAutoSlug(false);
                  touch();
                }}
              />
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                title="Resynchroniser depuis le nom"
                onClick={() => {
                  setAutoSlug(true);
                  setSlug(slugify(name));
                  touch();
                }}
              >
                ↻ Auto
              </button>
            </div>
            <span className="mt-1.5 block font-mono text-[11px] text-admin-muted">
              bento-pop.com/boutique/{slug || '…'}
            </span>
            {errors.slug ? <span className="mt-1 block text-[11px] text-bento-red">{errors.slug}</span> : null}
          </label>
          <div>
            <FieldLabel>Description</FieldLabel>
            <DescriptionEditor
              initialContent={product?.description ?? EMPTY_PRODUCT_DOC}
              onChange={(doc) => {
                descriptionRef.current = doc;
                touch();
              }}
            />
          </div>
        </div>

        <Panel title="Photos · carrées, 6 au plus">
          <ImagesField
            value={images}
            onChange={(next) => {
              setImages(next);
              touch();
            }}
            errors={errors}
          />
        </Panel>

        <Panel title="Variantes et stock">
          <VariantsField
            value={variants}
            onChange={(next) => {
              setVariants(next);
              touch();
            }}
            errors={errors}
          />
        </Panel>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-[88px]">
        <Panel title="Publication">
          <div className="mb-3 flex items-center gap-2">
            <StatusBadge status={STATUS_BADGE[savedStatus]} label={PRODUCT_STATUS_LABELS[savedStatus]} />
            {dirty ? (
              <span className="text-[11px] text-admin-muted">Modifications non enregistrées</span>
            ) : savedAt ? (
              <span className="text-[11px] text-admin-muted">Enregistré à {savedAt}</span>
            ) : null}
          </div>
          <label className="block">
            <FieldLabel>Statut</FieldLabel>
            <select
              className="admin-select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as ShopProductStatus);
                touch();
              }}
            >
              <option value="draft">Brouillon (invisible sur le site)</option>
              <option value="published">En ligne</option>
              <option value="archived">Archivé (retiré du site, gardé pour les commandes)</option>
            </select>
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              className={clsx('admin-btn admin-btn-primary flex-1', pending && 'opacity-70')}
              disabled={pending}
            >
              {pending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            {product && savedStatus === 'published' && publicUrl ? (
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="admin-btn">
                Voir sur le site
              </a>
            ) : null}
          </div>
          {serverError ? (
            <div className="mt-3 rounded-admin-input border border-admin-border bg-admin-red-soft px-3 py-2 text-[12px] text-bento-red">
              {serverError}
            </div>
          ) : null}
          {firstError && !serverError ? <p className="mt-3 text-[12px] text-bento-red">{firstError}</p> : null}
          {notice ? <p className="mt-3 text-[12px] text-admin-ink-2">{notice}</p> : null}
        </Panel>

        <Panel title="Prix">
          <label className="block">
            <FieldLabel>Prix TTC, en euros</FieldLabel>
            <input
              className={clsx('admin-input font-mono', errors.price_cents && 'border-bento-red')}
              inputMode="decimal"
              placeholder="25,00"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                touch();
              }}
            />
            <span className="mt-1.5 block text-[11px] text-admin-muted">
              {price.trim() === ''
                ? 'Le même prix pour toutes les variantes.'
                : priceCents === null
                  ? 'Montant illisible : 25 ou 25,90.'
                  : `Affiché ${formatEuros(priceCents)}, TVA comprise.`}
            </span>
            {errors.price_cents ? (
              <span className="mt-1 block text-[11px] text-bento-red">{errors.price_cents}</span>
            ) : null}
          </label>
        </Panel>

        <Panel title="Référencement">
          <label className="block">
            <span className="mb-2 flex justify-between text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
              <span>Description SEO</span>
              <span className={clsx('font-mono', seoDescription.length > 160 && 'text-bento-red')}>
                {seoDescription.length}/160
              </span>
            </span>
            <textarea
              className="admin-textarea"
              rows={3}
              maxLength={300}
              placeholder="Vide : le début de la description"
              value={seoDescription}
              onChange={(e) => {
                setSeoDescription(e.target.value);
                touch();
              }}
            />
          </label>
          <div className="mt-3 rounded-admin-input border border-admin-border bg-admin-surface-2 p-3">
            <div className="font-mono text-[10px] text-admin-muted">bento-pop.com › boutique › {slug || '…'}</div>
            <div className="mt-0.5 line-clamp-1 text-[14px] font-medium text-[#1a0dab]">
              {(name || 'Nom de l’article') + ' · Boutique Bento Pop'}
            </div>
            <div className="mt-0.5 line-clamp-2 text-[12px] text-admin-ink-2">
              {seoDescription || 'Le début de la description s’affichera ici.'}
            </div>
          </div>
        </Panel>

        {product ? (
          product.ordered ? (
            <p className="px-1 text-[11px] text-admin-muted">
              Déjà commandé : cet article ne peut plus être supprimé. Passe-le en « Archivé » pour le retirer du site.
            </p>
          ) : (
            <button type="button" className="admin-btn admin-btn-danger w-full" onClick={onDelete} disabled={pending}>
              <TrashIcon />
              Supprimer l’article
            </button>
          )
        ) : null}
      </aside>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="admin-card p-4">
      <h2 className="mb-3 border-b border-admin-border pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
      {children}
    </span>
  );
}
