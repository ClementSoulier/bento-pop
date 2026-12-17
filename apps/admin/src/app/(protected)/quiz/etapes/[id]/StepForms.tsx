'use client';

import { useEffect, useState, useTransition } from 'react';
import { levelName } from '@/lib/quiz';
import {
  STEP_NAME_MAX,
  STEP_SIZE,
  fieldsOf,
  instantOf,
  nextRelease,
  playersText,
  rankAt,
  releaseChoice,
  releaseDay,
  onMoment,
  type QuizStepJson,
  type ReleaseChoice,
} from '@/lib/quiz-steps';
import { NO_ANSWER, type NoticeContent } from '../../Notice';
import { WhenFields } from '../../WhenFields';
import { nameStepAction, releaseStepAction } from '../actions';

type FormProps = { step: QuizStepJson; onDone: (notice: NoticeContent) => void };

/** Le nom que le joueur lit à la place de « Étape 4 ». Facultatif (D3). */
export function NameForm({ step, onDone }: FormProps) {
  const [name, setName] = useState(step.name ?? '');
  const [pending, startTransition] = useTransition();
  useEffect(() => setName(step.name ?? ''), [step.name]);
  const changed = name.trim() !== (step.name ?? '');

  const save = () =>
    startTransition(async () => {
      const res = await nameStepAction({ id: step.id, revision: step.revision, name }).catch(
        () => null,
      );
      // Après un `await`, il le faut encore : le message paraît avec l'étape changée.
      startTransition(() =>
        onDone(
          res?.ok
            ? {
                ok: true,
                text: name.trim() ? 'Le nom est enregistré.' : 'L’étape n’a plus de nom.',
              }
            : { ok: false, text: res?.error ?? NO_ANSWER },
        ),
      );
    });

  return (
    <form
      className="admin-card p-4 lg:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !pending) save();
      }}
    >
      <label htmlFor="nom" className="text-[13px] font-semibold">
        Nom, facultatif
      </label>
      <input
        id="nom"
        className="admin-input mt-2"
        value={name}
        maxLength={STEP_NAME_MAX}
        placeholder={step.step === null ? 'Sans nom' : `Étape ${step.step}`}
        onChange={(e) => setName(e.target.value)}
      />
      {changed ? (
        <button type="submit" className="admin-btn admin-btn-sm mt-2.5" disabled={pending}>
          Enregistrer le nom
        </button>
      ) : null}
    </form>
  );
}

/** Brouillon, à une date, maintenant ; et la ligne que le joueur verra. */
export function ReleaseForm({
  step,
  ready,
  now,
  onDone,
}: FormProps & { ready: number; now: string }) {
  const current = releaseChoice(step, new Date(now));
  const [when, setWhen] = useState<ReleaseChoice>(current);
  const [fields, setFields] = useState(() =>
    step.released_at && current === 'date'
      ? fieldsOf(step.released_at)
      : nextRelease(
          [...step.others, ...(step.theme.opens_at ? [step.theme.opens_at] : [])],
          new Date(now),
        ),
  );
  const [pending, startTransition] = useTransition();
  // Une question prise par une autre étape a pu lui retirer sa date entre-temps.
  useEffect(() => setWhen(current), [current]);

  const { theme } = step;
  const at = when === 'date' ? instantOf(fields) : when === 'now' ? now : null;
  const missing = STEP_SIZE - ready;
  const same =
    when === current && (when !== 'date' || (at !== null && sameInstant(at, step.released_at)));

  const save = () =>
    startTransition(async () => {
      const base = { id: step.id, revision: step.revision };
      const res = await releaseStepAction(
        when === 'date' ? { ...base, when, at: at ?? '' } : { ...base, when },
      ).catch(() => null);
      startTransition(() =>
        onDone(
          res?.ok ? { ok: true, text: doneText() } : { ok: false, text: res?.error ?? NO_ANSWER },
        ),
      );
    });

  const doneText = () => {
    if (when === 'draft') return 'L’étape est un brouillon\u00a0: l’équipe seule la voit.';
    if (when === 'date') return `L’étape sort ${at ? onMoment(at) : ''}.`;
    return theme.open ? 'L’étape est en ligne.' : 'L’étape sortira à l’ouverture du thème.';
  };

  return (
    <>
      <section className="admin-card p-4 lg:p-5">
        {step.played ? (
          <>
            <h3 className="text-[13px] font-semibold">Sortie</h3>
            <p className="mt-1.5 text-[14px]">
              {step.at
                ? `En ligne depuis le ${releaseDay(step.at).toLowerCase()}.`
                : 'Thème fermé.'}{' '}
              {playersText(step)}.
            </p>
            <p className="mt-1.5 text-[12.5px] text-admin-muted">
              Quelqu’un l’a jouée : elle garde sa place. Son nom et ses questions se changent
              encore.
            </p>
          </>
        ) : (
          <>
            <WhenFields<ReleaseChoice>
              legend="Sortie"
              options={[
                { value: 'draft', label: 'Brouillon', hint: 'L’équipe seule la voit.' },
                { value: 'date', label: 'À une date' },
                theme.open
                  ? { value: 'now', label: current === 'now' ? 'En ligne' : 'Maintenant' }
                  : { value: 'now', label: 'À l’ouverture du thème' },
              ]}
              value={when}
              onChange={setWhen}
              fields={fields}
              onFields={setFields}
            />
            {when !== 'draft' && missing > 0 ? (
              <p className="mt-2 text-[13px] text-[#92580c]">
                {missing > 1 ? `Il manque ${missing} questions` : 'Il manque une question'}. La date
                se pose à huit.
              </p>
            ) : null}
            {/* Déjà un brouillon : rien à enregistrer tant qu'aucune sortie n'est choisie. */}
            {when === 'draft' && same ? null : (
              <button
                type="button"
                className="admin-btn admin-btn-primary mt-3 w-full"
                disabled={pending || same || (when !== 'draft' && (missing > 0 || at === null))}
                onClick={save}
              >
                {when === 'draft'
                  ? 'Repasser en brouillon'
                  : when === 'date'
                    ? current === 'date'
                      ? 'Changer la date'
                      : 'Programmer'
                    : theme.open
                      ? 'Mettre en ligne'
                      : 'Attendre l’ouverture'}
              </button>
            )}
          </>
        )}
      </section>

      <Preview step={step} at={at} online={when === 'now' && theme.open} />
    </>
  );
}

const sameInstant = (a: string, b: string | null) =>
  b !== null && new Date(a).getTime() === new Date(b).getTime();

/** La ligne de l'étape dans l'app, avec ce qui est choisi juste au-dessus. */
function Preview({ step, at, online }: { step: QuizStepJson; at: string | null; online: boolean }) {
  const rank = step.released_at && step.played ? step.step : at ? rankAt(step.others, at) : null;
  const opens = step.theme.opens_at;
  // Une étape sortie d'avance se joue le jour de l'ouverture de son thème.
  const day = at && opens && new Date(opens) > new Date(at) ? opens : at;
  const detail =
    online || step.played
      ? `${STEP_SIZE} questions`
      : !opens
        ? 'à l’ouverture du thème'
        : day
          ? releaseDay(day)
          : '';
  return (
    <section className="admin-card p-4 lg:p-5">
      <h3 className="text-[13px] font-semibold">Dans l’app</h3>
      {rank === null ? (
        <p className="mt-1.5 text-[13px] text-admin-muted">
          Un brouillon ne s’y voit pas. Son numéro vient avec sa date.
        </p>
      ) : (
        <div className="mt-2.5 flex items-center gap-3">
          <span
            aria-hidden
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-admin-bg text-[15px] font-semibold tabular-nums"
          >
            {rank}
          </span>
          <p className="min-w-0 text-[14px]">
            <span className="block break-words font-semibold">{step.name ?? `Étape ${rank}`}</span>
            <span className="block text-[12.5px] text-admin-muted">
              {step.name
                ? `Étape ${rank}, ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`
                : detail.charAt(0).toUpperCase() + detail.slice(1)}
              <span className="sr-only">, {levelName(step.level)}</span>
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
