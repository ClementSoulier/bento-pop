'use client';

import { MAX_VARIANTS } from '@/lib/shop/schemas';
import { clsx } from '@/lib/clsx';

/**
 * Une ligne du tableau. `key` est propre à l'écran ; `expected_stock` garde le
 * stock lu à l'ouverture, que la base compare avant d'écrire (docs/BOUTIQUE.md §4).
 * `stock` reste du texte pendant la saisie, pour qu'un champ vide ne devienne pas 0.
 */
export type VariantRow = {
  key: string;
  id?: string;
  label: string;
  stock: string;
  expected_stock: number | null;
  archived: boolean;
};

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

type Props = {
  value: VariantRow[];
  onChange: (next: VariantRow[]) => void;
  /** Messages par chemin (« variants », « variants.1.label »). */
  errors: Record<string, string>;
};

let counter = 0;
export function newVariantRow(label = ''): VariantRow {
  counter += 1;
  return { key: `nouvelle-${counter}`, label, stock: '0', expected_stock: null, archived: false };
}

export function VariantsField({ value, onChange, errors }: Props) {
  const full = value.length >= MAX_VARIANTS;
  const update = (index: number, patch: Partial<VariantRow>) =>
    onChange(value.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    onChange(next);
  };
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));
  const addSizes = () => {
    const taken = new Set(value.map((v) => v.label.trim().toLowerCase()));
    const added = STANDARD_SIZES.filter((s) => !taken.has(s.toLowerCase())).map((s) => newVariantRow(s));
    onChange([...value, ...added].slice(0, MAX_VARIANTS));
  };

  return (
    <div>
      {value.length === 0 ? (
        <p className="mb-3 text-[12px] text-admin-muted">
          Aucune variante. Un article sans taille en a une seule, « Taille unique ».
        </p>
      ) : (
        <table className="mb-3 w-full text-left">
          <thead>
            <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="pb-2 pr-2">Libellé</th>
              <th className="w-[110px] pb-2 pr-2">Stock</th>
              <th className="w-[70px] pb-2 pr-2 text-center">Visible</th>
              <th className="w-[110px] pb-2"></th>
            </tr>
          </thead>
          <tbody>
            {value.map((v, i) => {
              const labelError = errors[`variants.${i}.label`];
              const stockError = errors[`variants.${i}.stock`];
              const stockNumber = Number(v.stock);
              const changed =
                v.expected_stock !== null && v.stock.trim() !== '' && stockNumber !== v.expected_stock;
              return (
                <tr key={v.key} className={clsx('align-top', v.archived && 'opacity-60')}>
                  <td className="pb-2 pr-2">
                    <input
                      className={clsx('admin-input', labelError && 'border-bento-red')}
                      aria-label={`Libellé de la variante ${i + 1}`}
                      placeholder="M, Taille unique…"
                      maxLength={40}
                      value={v.label}
                      onChange={(e) => update(i, { label: e.target.value })}
                    />
                    {labelError ? <span className="mt-1 block text-[11px] text-bento-red">{labelError}</span> : null}
                  </td>
                  <td className="pb-2 pr-2">
                    <input
                      className={clsx('admin-input font-mono', stockError && 'border-bento-red')}
                      aria-label={`Stock de la variante ${v.label || i + 1}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={v.stock}
                      onChange={(e) => update(i, { stock: e.target.value })}
                    />
                    {stockError ? (
                      <span className="mt-1 block text-[11px] text-bento-red">{stockError}</span>
                    ) : changed ? (
                      <span className="mt-1 block font-mono text-[10px] text-admin-muted">
                        était {v.expected_stock}
                      </span>
                    ) : null}
                  </td>
                  <td className="pb-2 pr-2 text-center">
                    <input
                      type="checkbox"
                      className="mt-3 h-4 w-4 accent-admin-ink"
                      aria-label={`Variante ${v.label || i + 1} visible sur le site`}
                      checked={!v.archived}
                      onChange={(e) => update(i, { archived: !e.target.checked })}
                    />
                  </td>
                  <td className="whitespace-nowrap pb-2 text-right">
                    <button
                      type="button"
                      className="admin-btn admin-btn-sm admin-btn-ghost"
                      aria-label={`Monter la variante ${v.label || i + 1}`}
                      title="Monter"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-sm admin-btn-ghost"
                      aria-label={`Descendre la variante ${v.label || i + 1}`}
                      title="Descendre"
                      disabled={i === value.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-sm admin-btn-ghost hover:text-bento-red"
                      aria-label={`Retirer la variante ${v.label || i + 1}`}
                      title="Retirer (masquée si déjà commandée)"
                      onClick={() => remove(i)}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="admin-btn admin-btn-sm"
          disabled={full}
          onClick={() => onChange([...value, newVariantRow()])}
        >
          + Ajouter une variante
        </button>
        <button type="button" className="admin-btn admin-btn-sm admin-btn-ghost" disabled={full} onClick={addSizes}>
          Tailles S à XXL
        </button>
        {value.length === 0 ? (
          <button
            type="button"
            className="admin-btn admin-btn-sm admin-btn-ghost"
            onClick={() => onChange([newVariantRow('Taille unique')])}
          >
            Taille unique
          </button>
        ) : null}
      </div>
      {errors.variants ? <p className="mt-2 text-[11px] text-bento-red">{errors.variants}</p> : null}
      <p className="mt-2 text-[11px] text-admin-muted">
        Une variante décochée disparaît du site sans être effacée. Une variante retirée alors qu’elle a déjà
        été commandée est masquée plutôt qu’effacée.
      </p>
    </div>
  );
}
