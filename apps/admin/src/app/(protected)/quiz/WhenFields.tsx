'use client';

import { clsx } from '@/lib/clsx';
import type { ReleaseFields } from '@/lib/quiz-steps';

/** Un choix parmi « Brouillon », « À une date », « Maintenant » ; la date s'ouvre dessous. */
export function WhenFields<T extends string>({
  legend,
  options,
  value,
  onChange,
  fields,
  onFields,
}: {
  legend: string;
  options: readonly { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
  fields: ReleaseFields;
  onFields: (fields: ReleaseFields) => void;
}) {
  return (
    <fieldset>
      <legend className="text-[13px] font-semibold">{legend}</legend>
      <div className="mt-1.5 flex flex-col gap-1">
        {options.map((option) => (
          <div key={option.value}>
            <label className="flex cursor-pointer items-start gap-3 py-1 text-[14px]">
              <input
                type="radio"
                name="sortie"
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                className="mt-[3px] h-4 w-4 shrink-0 accent-admin-ink"
              />
              <span className="min-w-0">
                {option.label}
                {option.hint ? (
                  <span className="block text-[12px] text-admin-muted">{option.hint}</span>
                ) : null}
              </span>
            </label>
            {option.value === 'date' ? (
              <div
                className={clsx(
                  'grid grid-cols-[3fr_2fr] gap-2 pb-1 pl-7',
                  value !== 'date' && 'hidden',
                )}
              >
                <input
                  type="date"
                  aria-label="Jour"
                  className="admin-input min-w-0 px-3 py-2.5"
                  value={fields.day}
                  onChange={(e) => onFields({ ...fields, day: e.target.value })}
                />
                <input
                  type="time"
                  aria-label="Heure, à Paris"
                  className="admin-input min-w-0 px-3 py-2.5"
                  value={fields.time}
                  onChange={(e) => onFields({ ...fields, time: e.target.value })}
                />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </fieldset>
  );
}
