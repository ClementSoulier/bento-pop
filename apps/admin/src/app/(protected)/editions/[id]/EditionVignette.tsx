'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import type { EditionVignetteState } from '@/lib/capsules';
import { SERIES_STATUS_LABELS, effectiveStatus, plural } from '@/lib/collection';
import { createEditionVignetteAction, setEditionVignetteAction } from '../actions';

/**
 * La vignette d'une édition, chantier 44 (§7.3). Ceux qui publient le bento
 * de l'édition avant la suivante reçoivent sa capsule, qui donne cette
 * vignette, dès que sa boîte est sortie. On en choisit une déjà créée, ou on
 * la crée dans la boîte du mois.
 */
export function EditionVignette({ state }: { state: EditionVignetteState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [choice, setChoice] = useState('');
  const [removing, setRemoving] = useState(false);
  const { current, edition } = state;

  const granted = (n: number) =>
    n > 0
      ? ` ${plural(n, 'capsule donnée', 'capsules données')} à ceux qui avaient déjà publié.`
      : '';

  const pick = () => {
    if (!choice) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await setEditionVignetteAction(edition.id, choice);
      if (!res.ok) setError(res.error);
      else setNotice(`Vignette choisie.${granted(res.value)}`);
      setChoice('');
      router.refresh();
    });
  };

  const create = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await createEditionVignetteAction(edition.id);
      if (!res.ok) setError(res.error);
      else
        router.push(`/collection/series/${res.value.seriesId}/vignettes/${res.value.vignetteId}`);
      router.refresh();
    });
  };

  const remove = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await setEditionVignetteAction(edition.id, null);
      if (!res.ok) setError(res.error);
      else setNotice('Vignette retirée de l’édition.');
      setRemoving(false);
      router.refresh();
    });
  };

  const boxOut = current ? effectiveStatus(current.box) === 'published' : false;

  return (
    <section className="admin-card flex flex-col gap-3 p-5">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="text-[14px] font-semibold">La vignette de l’édition</h2>
        {current ? (
          <span className="admin-badge admin-badge-success">choisie</span>
        ) : (
          <span className="admin-badge admin-badge-muted">aucune</span>
        )}
      </header>
      <p className="text-[12px] text-admin-muted">
        Ceux qui publient le bento de cette édition avant la suivante reçoivent sa capsule, qui
        donne cette vignette à coup sûr. Elle vit dans la boîte d’éditions de son mois
        {state.boxName ? ` (« ${state.boxName} »)` : ''}, et la capsule n’arrive qu’une fois la
        boîte sortie.
      </p>

      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-[13px]">
          {notice}
        </p>
      ) : null}

      {current ? (
        <div className="flex flex-col gap-2 rounded-admin-input border border-admin-border bg-admin-surface-2 px-3 py-2.5 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/collection/series/${current.box.id}/vignettes/${current.id}`}
              className="font-semibold hover:underline"
            >
              {current.number}. {current.name}
            </Link>
            <span className="text-admin-muted">dans</span>
            <Link href={`/collection/series/${current.box.id}`} className="hover:underline">
              {current.box.name}
            </Link>
            <span className="admin-badge admin-badge-muted">
              {SERIES_STATUS_LABELS[effectiveStatus(current.box)].toLowerCase()}
            </span>
          </div>
          <p className="text-[12px] text-admin-muted">
            {plural(state.publishers, 'compte a publié', 'comptes ont publié')} ce bento ;{' '}
            {plural(state.capsules, 'capsule donnée', 'capsules données')} ;{' '}
            {plural(current.copies, 'exemplaire', 'exemplaires')} de la vignette.
            {boxOut
              ? ' Chaque compte qui l’a publié à temps reçoit sa capsule au plus tard à sa prochaine ouverture de l’app.'
              : ''}
          </p>
          {!boxOut ? (
            <p
              role="note"
              className="rounded-admin-input border border-bento-orange bg-admin-yellow-soft px-3 py-2 text-[12px] font-semibold"
            >
              La boîte n’est pas sortie : aucune capsule de l’édition n’arrive tant qu’elle n’est
              pas publiée.{' '}
              <Link href={`/collection/series/${current.box.id}`} className="underline">
                Publie-la depuis sa fiche
              </Link>{' '}
              une fois ses cases prêtes.
            </p>
          ) : null}
          {current.copies === 0 ? (
            <div>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                disabled={pending}
                onClick={() => setRemoving(true)}
              >
                Retirer de l’édition
              </button>
            </div>
          ) : (
            <p className="text-[12px] text-admin-muted">
              Elle a des exemplaires : elle ne change plus d’édition.
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {state.choices.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="admin-input max-w-[420px]"
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
                aria-label="Une vignette d’édition déjà créée"
              >
                <option value="">Choisir une vignette déjà créée…</option>
                {state.choices.map((c) => (
                  <optgroup key={c.box.id} label={c.box.name}>
                    {c.vignettes.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.number}. {v.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                disabled={pending || !choice}
                onClick={pick}
              >
                Choisir
              </button>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-btn-sm"
              disabled={pending || !edition.releasedAt}
              onClick={create}
            >
              Créer sa vignette
            </button>
            <span className="text-[12px] text-admin-muted">
              {edition.releasedAt
                ? state.box
                  ? `Une case de plus dans « ${state.box.name} », à compléter dans sa fiche.`
                  : `La boîte « ${state.boxName} » naît en brouillon avec cette première case.`
                : 'Date d’abord la sortie de l’édition : sa vignette va dans la boîte de son mois.'}
            </span>
          </div>
        </div>
      )}

      <Modal
        open={removing}
        onOpenChange={setRemoving}
        crumbs={`Édition · ${edition.title}`}
        title="Retirer la vignette de l’édition ?"
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setRemoving(false)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={remove}
            >
              Retirer
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          La vignette reste dans sa boîte, sans édition. Les capsules de l’édition déjà reçues et
          pas encore ouvertes attendront qu’une vignette soit de nouveau choisie.
        </p>
      </Modal>
    </section>
  );
}
