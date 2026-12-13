'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { VignetteFrame } from '@/components/vignette/VignetteFrame';
import {
  CODE_WORD_MAX,
  codeWindowText,
  codeWordOf,
  codeWordProblem,
  defaultLastDay,
  endOfParisDay,
  instantOfParisInput,
  type EpisodeSeriesCases,
} from '@/lib/codes';
import { RARITY_LABELS } from '@/lib/collection';
import { checkCodeWordAction } from './actions';

/** Les champs d'un code d'épisode, chantier 45 (§7.2), pour sa création et sa fiche. */

type WordCheck = { word: string; problem: string | null; taken: boolean } | null;

/**
 * Le mot (D1, D6, D10) : tapé, ou pris parmi ceux que le back-office
 * propose ; vérifié à mesure, déjà servi ou pas.
 */
export function WordField({
  value,
  onChange,
  suggestions,
  current,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Les mots libres de la liste, mélangés. */
  suggestions: readonly string[];
  /** Le mot du code qu'on modifie : il n'est pas « déjà servi » pour lui-même. */
  current?: string;
  disabled?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [check, setCheck] = useState<WordCheck>(null);
  const word = codeWordOf(value);
  const problem = value.trim() === '' ? null : codeWordProblem(value);

  useEffect(() => {
    if (problem || word === '' || word === current) {
      setCheck(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await checkCodeWordAction(word);
      if (alive && res.ok) setCheck(res.value);
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [word, problem, current]);

  const shown = suggestions.slice(page * 4, page * 4 + 4);
  const status =
    problem ??
    (check && check.word === word
      ? check.taken
        ? 'Ce mot a déjà servi (ou un mot qui se lit pareil) : un mot ne revient jamais.'
        : 'Libre.'
      : null);
  const bad = !!problem || (check?.word === word && check.taken);

  return (
    <div className="flex flex-col gap-1.5 text-[12px] font-medium">
      <label className="flex flex-col gap-1.5">
        Le mot
        <input
          className="admin-input font-mono text-[15px] uppercase tracking-[0.12em]"
          value={value}
          maxLength={CODE_WORD_MAX + 8}
          disabled={disabled}
          aria-invalid={bad}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {status ? (
        <span
          role={bad ? 'alert' : 'status'}
          className={`font-normal ${bad ? 'text-bento-red' : 'text-admin-green'}`}
        >
          {status}
        </span>
      ) : null}
      <span className="font-normal text-admin-muted">
        De 4 à 12 lettres sans accent ou chiffres, dit à l’antenne. O et 0 se valent, I, L et 1
        aussi : MOCHI et M0CH1 sont le même code.
      </span>
      {!disabled && suggestions.length > 0 ? (
        <span className="flex flex-wrap items-center gap-1.5 font-normal">
          <span className="text-admin-muted">Idées :</span>
          {shown.map((w) => (
            <button
              key={w}
              type="button"
              className="admin-btn admin-btn-sm font-mono tracking-[0.08em]"
              onClick={() => onChange(w)}
            >
              {w}
            </button>
          ))}
          {suggestions.length > 4 ? (
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setPage((p) => ((p + 1) * 4 >= suggestions.length ? 0 : p + 1))}
            >
              D’autres
            </button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

/**
 * La vignette (§7.2) : une case d'une série d'épisode qui n'a pas encore de
 * code vivant (D7), avec son aperçu au cadre.
 */
export function VignettePicker({
  value,
  onChange,
  series,
  current,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  series: readonly EpisodeSeriesCases[];
  /** La vignette du code qu'on modifie : elle reste choisissable. */
  current?: string;
  disabled?: boolean;
}) {
  const all = series.flatMap((s) => s.cases);
  const chosen = all.find((c) => c.vignette.id === value)?.vignette ?? null;

  if (series.length === 0) {
    return (
      <div className="flex flex-col gap-1.5 text-[12px] font-medium">
        La vignette
        <p className="rounded-admin-input border border-admin-border px-3 py-2 font-normal text-admin-muted">
          Aucune série d’épisode pour l’instant. Créez-en une dans l’onglet{' '}
          <Link href="/collection/series/nouvelle" className="underline">
            Séries
          </Link>
          , de type « Épisode » : ses cases restent masquées dans l’app tant que leur code n’est pas
          ouvert.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 text-[12px] font-medium">
      <label className="flex flex-col gap-1.5">
        La vignette
        <select
          className="admin-select"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Choisir une case…</option>
          {series.map((s) => (
            <optgroup
              key={s.seriesId}
              label={`${s.seriesName}${s.released ? '' : ` (${s.statusLabel.toLowerCase()})`}`}
            >
              {s.cases.map(({ vignette: v, liveWord }) => (
                <option key={v.id} value={v.id} disabled={liveWord !== null && v.id !== current}>
                  n° {v.number} · {v.name} ({RARITY_LABELS[v.rarity].toLowerCase()})
                  {liveWord !== null && v.id !== current ? ` · déjà le code ${liveWord}` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {chosen ? (
        <div className="mt-1 flex items-start gap-3 font-normal">
          <VignetteFrame vignette={chosen.core} width={96} size="m" still />
          <div className="flex flex-col gap-1 text-[12px]">
            <span>
              {chosen.seriesName} · n° {chosen.number} sur {chosen.seriesSize}
            </span>
            <span className="text-admin-muted">
              Provenance :{' '}
              {chosen.provenance ?? 'vide, elle se remplira d’elle-même (« Code de l’épisode… »)'}
            </span>
            {!chosen.released ? (
              <span className="text-bento-red">
                Sa série n’est pas sortie ({chosen.statusLabel.toLowerCase()}) : le code ne donnera
                rien tant qu’elle ne l’est pas.
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * La fenêtre (D21) : l'ouverture, à l'heure de Paris, et le dernier jour,
 * jusqu'à 23 h 59. Par défaut, le septième jour, celui de l'ouverture compris.
 */
export function WindowFields({
  opening,
  lastDay,
  onOpening,
  onLastDay,
  openingLocked = false,
  lastDayLocked = false,
}: {
  opening: string;
  lastDay: string;
  onOpening: (value: string) => void;
  onLastDay: (value: string) => void;
  openingLocked?: boolean;
  lastDayLocked?: boolean;
}) {
  const opensAt = instantOfParisInput(opening);
  const endsAt = endOfParisDay(lastDay);
  const fallback = opensAt ? defaultLastDay(opensAt) : null;
  return (
    <div className="flex flex-col gap-2 text-[12px] font-medium">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          L’ouverture (heure de Paris)
          <input
            className="admin-input"
            type="datetime-local"
            value={opening}
            disabled={openingLocked}
            onChange={(e) => onOpening(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          Le dernier jour (jusqu’à 23 h 59)
          <input
            className="admin-input"
            type="date"
            value={lastDay}
            disabled={lastDayLocked}
            onChange={(e) => onLastDay(e.target.value)}
          />
        </label>
      </div>
      {opensAt && endsAt && endsAt > opensAt ? (
        <span className="font-normal">
          Il marche {codeWindowText(opensAt.toISOString(), endsAt.toISOString())}.
        </span>
      ) : null}
      <span className="flex flex-wrap items-center gap-2 font-normal text-admin-muted">
        Par défaut, le septième jour, celui de l’ouverture compris : dit le jeudi, il marche
        jusqu’au mercredi soir.
        {!lastDayLocked && fallback && fallback !== lastDay ? (
          <button
            type="button"
            className="admin-btn admin-btn-sm"
            onClick={() => onLastDay(fallback)}
          >
            Remettre la fin par défaut
          </button>
        ) : null}
      </span>
    </div>
  );
}
