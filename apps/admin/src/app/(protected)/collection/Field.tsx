'use client';

import { charCount } from '@/lib/collection';

/**
 * Un champ de texte de la collection, comme ceux des succès (42) : son
 * libellé, son compte de caractères à la mesure de la base, son aide.
 */
export function TextField({
  label,
  hint,
  value,
  max,
  rows,
  required = false,
  disabled = false,
  error,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  max: number;
  rows?: number;
  required?: boolean;
  disabled?: boolean;
  /** Un refus propre au champ, sous lui. */
  error?: string | null;
  onChange: (value: string) => void;
}) {
  const count = charCount(value.replace(/\s+/g, ' ').trim());
  const over = count > max;
  return (
    <label className="flex flex-col gap-1.5 text-[12px] font-medium">
      <span className="flex items-baseline justify-between gap-3">
        {label}
        <span className={`font-mono text-[11px] ${over ? 'text-bento-red' : 'text-admin-muted'}`}>
          {count}/{max}
        </span>
      </span>
      {rows ? (
        <textarea
          className="admin-textarea"
          rows={rows}
          value={value}
          required={required}
          disabled={disabled}
          aria-invalid={over || !!error}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="admin-input"
          value={value}
          required={required}
          disabled={disabled}
          aria-invalid={over || !!error}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error ? <span className="font-normal text-bento-red">{error}</span> : null}
      {hint ? <span className="font-normal text-admin-muted">{hint}</span> : null}
    </label>
  );
}
