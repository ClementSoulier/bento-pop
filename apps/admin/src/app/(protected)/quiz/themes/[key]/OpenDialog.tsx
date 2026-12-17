'use client';

import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import {
  MIN_STEPS,
  fieldsOf,
  instantOf,
  nextRelease,
  onMoment,
  type QuizThemeJson,
} from '@/lib/quiz-steps';
import { NO_ANSWER, type NoticeContent } from '../../Notice';
import { WhenFields } from '../../WhenFields';
import { setThemeOpenAction } from '../actions';

type When = 'now' | 'date' | 'closed';

/** Ouvrir un thème maintenant ou à une date, ou le fermer. Chantier 65, D11. */
export function OpenDialog({
  theme,
  now,
  onClose,
  onDone,
}: {
  theme: QuizThemeJson;
  now: string;
  onClose: () => void;
  onDone: (notice: NoticeContent) => void;
}) {
  const [when, setWhen] = useState<When>(theme.open ? 'closed' : 'date');
  const [fields, setFields] = useState(() =>
    theme.opens_at && !theme.open
      ? fieldsOf(theme.opens_at)
      : nextRelease(
          // Pas avant la troisième étape : sans elle, il ne s'ouvre pas.
          theme.levels
            .flatMap((l) => l.steps.flatMap((s) => s.released_at ?? []))
            .sort()
            .slice(MIN_STEPS - 1, MIN_STEPS),
          new Date(now),
        ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const at = instantOf(fields);
  // Les étapes déjà datées qui seraient sorties à l'ouverture.
  const limit = when === 'date' ? at : now;
  const ready = theme.levels
    .flatMap((l) => l.steps)
    .filter((s) => s.released_at && limit && new Date(s.released_at) <= new Date(limit)).length;
  const short = when !== 'closed' && ready < MIN_STEPS;

  const save = () => {
    if (when === 'date' && !at) return setError('Choisis une date et une heure.');
    setError(null);
    startTransition(async () => {
      const res = await setThemeOpenAction(
        when === 'date' ? { theme: theme.key, when, at: at ?? '' } : { theme: theme.key, when },
      ).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec la page changée.
      startTransition(() => {
        if (!res?.ok) return setError(res?.error ?? NO_ANSWER);
        onDone({
          ok: true,
          text:
            when === 'closed'
              ? `«\u00a0${theme.label}\u00a0» est fermé.`
              : when === 'now'
                ? `«\u00a0${theme.label}\u00a0» est ouvert.`
                : `«\u00a0${theme.label}\u00a0» ouvrira ${at ? onMoment(at) : ''}.`,
        });
      });
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Quiz · thèmes"
      title={
        theme.open ? `Fermer «\u00a0${theme.label}\u00a0» ?` : `Ouvrir «\u00a0${theme.label}\u00a0»`
      }
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Revenir
          </button>
          <button
            type="button"
            className={
              when === 'closed'
                ? 'admin-btn admin-btn-danger admin-btn-sm'
                : 'admin-btn admin-btn-primary admin-btn-sm'
            }
            disabled={pending || short}
            onClick={save}
          >
            {when === 'closed'
              ? 'Fermer le thème'
              : when === 'now'
                ? 'Ouvrir le thème'
                : 'Programmer l’ouverture'}
          </button>
        </>
      }
    >
      {theme.open ? (
        <p className="text-[14px]">
          Il quitte l’onglet Quiz de l’app. L’avancée de chacun est gardée : elle revient si tu le
          rouvres.
        </p>
      ) : (
        <>
          <WhenFields<When>
            legend="Ouverture"
            options={[
              { value: 'date', label: 'À une date', hint: 'L’app l’annonce avec son jour.' },
              { value: 'now', label: 'Maintenant' },
              ...(theme.opens_at ? [{ value: 'closed' as const, label: 'Le laisser fermé' }] : []),
            ]}
            value={when}
            onChange={setWhen}
            fields={fields}
            onFields={setFields}
          />
          {when === 'closed' ? null : (
            <p className={short ? 'mt-3 text-[13px] text-bento-red' : 'mt-3 text-[13px]'}>
              {short
                ? `${ready === 0 ? 'Aucune étape ne serait sortie' : ready === 1 ? 'Une seule étape serait sortie' : 'Deux étapes seulement seraient sorties'} ce jour-là, il en faut ${MIN_STEPS}. Ouvre un brouillon et choisis sa sortie.`
                : `Il ouvrira avec ${ready} étapes.`}
            </p>
          )}
        </>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
