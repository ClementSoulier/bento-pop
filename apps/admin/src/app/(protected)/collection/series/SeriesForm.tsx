'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { PhotoUploader } from '@/components/PhotoUploader';
import { TintPicker } from '@/components/vignette/TintPicker';
import {
  SERIES_KINDS,
  SERIES_KIND_LABELS,
  SERIES_TEXT_MAX,
  validateSeriesInput,
  type SeriesInput,
} from '@/lib/collection';
import { createSeriesAction, updateSeriesAction } from '../actions';
import { TextField } from '../Field';

const KIND_HINTS: Record<string, string> = {
  permanent: 'Toujours au catalogue (Les Popys, l’équipe).',
  edition: 'Une boîte par mois d’éditions.',
  episode: 'Les répliques et les moments des épisodes.',
  event: 'Un salon, un live : la seule à porter des légendaires.',
};

/**
 * La fiche d'une série (§7.1) : nom, présentation, type, teinte et
 * illustration de la boîte complète, posée sur son couvercle (D27 de la
 * roadmap).
 */
export function SeriesForm({
  id,
  initial,
  hasLegendary = false,
}: {
  /** Absent : une série à créer. */
  id?: string;
  initial: SeriesInput;
  hasLegendary?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<SeriesInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof SeriesInput>(key: K, value: SeriesInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(false);
  };

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const checked = validateSeriesInput(values);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    startTransition(async () => {
      if (!id) {
        const res = await createSeriesAction(values);
        if (!res.ok) setError(res.error);
        else router.push(`/collection/series/${res.value}`);
        return;
      }
      const res = await updateSeriesAction(id, values);
      if (!res.ok) setError(res.error);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={submit} className="admin-card flex flex-col gap-4 p-5">
      <TextField
        label="Nom"
        hint="Le titre de la boîte dans l’album, et sur chaque vignette."
        value={values.name}
        max={SERIES_TEXT_MAX.name}
        required
        onChange={(v) => set('name', v)}
      />
      <TextField
        label="Présentation (facultative)"
        hint="Quelques mots sous le titre de la boîte."
        value={values.intro}
        max={SERIES_TEXT_MAX.intro}
        rows={3}
        onChange={(v) => set('intro', v)}
      />

      <fieldset className="flex flex-col gap-1.5 text-[12px] font-medium">
        <legend className="mb-1.5">Type</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {SERIES_KINDS.map((kind) => {
            const locked = hasLegendary && kind !== 'event';
            return (
              <label
                key={kind}
                className={`flex cursor-pointer items-start gap-2 rounded-admin-input border border-admin-border px-3 py-2 text-[13px] ${
                  values.kind === kind ? 'border-admin-ink bg-admin-bg/60' : ''
                } ${locked ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="radio"
                  name="kind"
                  value={kind}
                  checked={values.kind === kind}
                  disabled={locked}
                  onChange={() => set('kind', kind)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-semibold">{SERIES_KIND_LABELS[kind]}</span>
                  <span className="block text-[12px] font-normal text-admin-muted">
                    {KIND_HINTS[kind]}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {hasLegendary ? (
          <span className="font-normal text-admin-muted">
            Elle a une légendaire : elle reste une série d’événement.
          </span>
        ) : null}
      </fieldset>

      <TintPicker
        name="series-tint"
        label="Teinte"
        hint="Le couvercle d’une boîte complète, quand elle n’a pas d’illustration."
        value={values.tint}
        onChange={(t) => set('tint', t)}
      />

      <div className="flex flex-col gap-1.5 text-[12px] font-medium">
        <span>Illustration de la boîte complète (facultative)</span>
        <span className="font-normal text-admin-muted">
          Posée sur le couvercle quand la boîte est complète ; sans elle, le couvercle prend la
          teinte choisie au-dessus.
        </span>
        <div className="flex items-center gap-3">
          <PhotoUploader
            currentUrl={values.coverUrl || null}
            bucket="vignettes"
            pathPrefix="boites/"
            outputFormat="webp"
            targetSize={900}
            aspect={4 / 5}
            modalLabel="Illustration · 4:5"
            onUploaded={(url) => set('coverUrl', url)}
          />
          {values.coverUrl ? (
            <button
              type="button"
              className="admin-btn admin-btn-ghost admin-btn-sm"
              onClick={() => set('coverUrl', '')}
            >
              Retirer
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="admin-btn admin-btn-primary admin-btn-sm"
          disabled={pending || (!!id && !dirty)}
        >
          {pending ? 'Enregistrement…' : id ? 'Enregistrer' : 'Créer la série'}
        </button>
        {saved && !dirty ? (
          <span role="status" className="text-[12px] text-admin-muted">
            Enregistré.
          </span>
        ) : null}
      </div>
    </form>
  );
}
