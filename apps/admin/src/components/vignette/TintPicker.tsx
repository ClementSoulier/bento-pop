'use client';

import { ACHIEVEMENT_TINT_HEX, ACHIEVEMENT_TINTS } from '@bento-pop/supabase-mobile/bento';
import type { AchievementTint } from '@bento-pop/supabase-mobile/types';
import { TINT_LABELS } from '@/components/popy';

/**
 * Les sept teintes du design, en pastilles : celles des succès, des vignettes
 * et des couvercles de boîte. `disabled` grise le choix sans le cacher.
 */
export function TintPicker({
  name,
  label,
  hint,
  value,
  onChange,
  disabled = false,
}: {
  name: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (tint: AchievementTint) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5 text-[12px] font-medium" disabled={disabled}>
      <legend className="mb-1.5">{label}</legend>
      {hint ? <span className="-mt-1 font-normal text-admin-muted">{hint}</span> : null}
      <div className="flex flex-wrap gap-2">
        {ACHIEVEMENT_TINTS.map((t) => (
          <label
            key={t}
            className={`flex cursor-pointer items-center gap-2 rounded-admin-input border px-2.5 py-1.5 text-[12px] font-normal focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-bento-ink ${
              value === t ? 'border-bento-ink bg-admin-yellow-soft' : 'border-admin-border'
            } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === t}
              onChange={() => onChange(t)}
            />
            <span
              aria-hidden
              className="h-4 w-4 rounded-full border-2 border-bento-ink"
              style={{ backgroundColor: ACHIEVEMENT_TINT_HEX[t] }}
            />
            {TINT_LABELS[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
