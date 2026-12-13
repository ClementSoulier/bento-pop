'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import {
  defaultLastDay,
  episodeLabel,
  instantOfParisInput,
  parisInputOf,
  proposedOpening,
  validateEpisodeCode,
  type EpisodeSeriesCases,
} from '@/lib/codes';
import { createEpisodeCodeAction } from '../actions';
import type { SiteEpisodeOption } from '../episodes';
import { VignettePicker, WindowFields, WordField } from '../fields';

const PUBLISHED = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});

/**
 * « Nouveau code d'épisode », chantier 45 (§7.2) : l'épisode du site, le mot,
 * la vignette, la fenêtre. La base revérifie tout à l'enregistrement.
 */
export function NewEpisodeCodeForm({
  episodes,
  liveByEpisode,
  series,
  words,
  initial,
  collectionOn,
  codesOn,
}: {
  episodes: readonly SiteEpisodeOption[] | null;
  /** Le mot du code vivant de chaque épisode qui en a un (D7). */
  liveByEpisode: Readonly<Record<string, string>>;
  series: readonly EpisodeSeriesCases[];
  words: readonly string[];
  initial: { episodeId: string; opening: string; lastDay: string };
  collectionOn: boolean;
  codesOn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [episodeId, setEpisodeId] = useState(initial.episodeId);
  const [word, setWord] = useState('');
  const [vignetteId, setVignetteId] = useState('');
  const [opening, setOpening] = useState(initial.opening);
  const [lastDay, setLastDay] = useState(initial.lastDay);
  const [windowTouched, setWindowTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Un refus ne vaut que pour ce qui était envoyé : il part dès qu'on change un champ.
  useEffect(() => setError(null), [episodeId, word, vignetteId, opening, lastDay]);

  const chooseEpisode = (id: string) => {
    setEpisodeId(id);
    if (windowTouched) return;
    const episode = episodes?.find((e) => e.id === id);
    const opensAt = proposedOpening(episode?.publishedAt ?? null, new Date());
    setOpening(parisInputOf(opensAt));
    setLastDay(defaultLastDay(opensAt));
  };

  const changeOpening = (value: string) => {
    setWindowTouched(true);
    // Le dernier jour suit l'ouverture tant qu'il était celui par défaut.
    const before = instantOfParisInput(opening);
    const after = instantOfParisInput(value);
    if (before && after && lastDay === defaultLastDay(before)) setLastDay(defaultLastDay(after));
    setOpening(value);
  };

  const submit = () => {
    setError(null);
    const form = { episodeId, word, vignetteId, opening, lastDay };
    const checked = validateEpisodeCode(form, new Date());
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    startTransition(async () => {
      const res = await createEpisodeCodeAction(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/collection/codes/${res.value}`);
      router.refresh();
    });
  };

  return (
    <form
      className="admin-card flex flex-col gap-5 px-5 py-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!collectionOn || !codesOn ? (
        <p className="rounded-admin-input bg-admin-yellow-soft px-3 py-2 text-[13px]">
          {!collectionOn
            ? 'La collection est éteinte : le code se prépare, mais ne marchera qu’une fois la collection allumée.'
            : 'Les codes sont éteints : le code se prépare, mais ne marchera qu’une fois les codes rallumés.'}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5 text-[12px] font-medium">
        L’épisode
        {episodes === null ? (
          <span className="font-normal text-bento-red">
            Le site ne répond pas : les épisodes ne se lisent pas. Réessayez dans un instant.
          </span>
        ) : (
          <select
            className="admin-select"
            value={episodeId}
            onChange={(e) => chooseEpisode(e.target.value)}
          >
            <option value="">Choisir un épisode…</option>
            {episodes.map((e) => {
              const live = liveByEpisode[e.id];
              return (
                <option key={e.id} value={e.id} disabled={live !== undefined}>
                  {episodeLabel(e.season, e.number, e.title)}
                  {e.publishedAt ? ` · ${PUBLISHED.format(new Date(e.publishedAt))}` : ''}
                  {e.published ? '' : ' · brouillon'}
                  {live !== undefined ? ` · déjà le code ${live}` : ''}
                </option>
              );
            })}
          </select>
        )}
        <span className="font-normal text-admin-muted">
          Ceux de la rubrique{' '}
          <Link href="/emissions" className="underline">
            Émissions
          </Link>
          . La saison, le numéro et le titre sont recopiés dans le code ; l’app dit « Code de
          l’épisode 11, saison 2 ».
        </span>
      </label>

      <WordField value={word} onChange={setWord} suggestions={words} />

      <VignettePicker value={vignetteId} onChange={setVignetteId} series={series} />

      <WindowFields
        opening={opening}
        lastDay={lastDay}
        onOpening={changeOpening}
        onLastDay={(v) => {
          setWindowTouched(true);
          setLastDay(v);
        }}
      />

      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Link href="/collection/codes" className="admin-btn admin-btn-sm">
          Annuler
        </Link>
        <button
          type="submit"
          className="admin-btn admin-btn-primary admin-btn-sm"
          disabled={pending}
        >
          Créer le code
        </button>
      </div>
    </form>
  );
}
