'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { clsx } from '@/lib/clsx';
import { setMemberCountedAction } from './actions';

/**
 * « Compter dans la fréquentation », chantier 56 (D10). Éteindre efface les
 * jours de visite du membre, sans retour : c'est le seul sens qui demande une
 * confirmation. Rallumé, il repart du jour même.
 */
export function MemberCounted({ userId, counted }: { userId: string; counted: boolean }) {
  const router = useRouter();
  const titleId = useId();
  const hintId = useId();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setMemberCountedAction(userId, next);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <section className="admin-card flex items-center gap-3.5 px-5 py-3.5">
      <button
        type="button"
        role="switch"
        aria-checked={counted}
        aria-labelledby={titleId}
        aria-describedby={hintId}
        disabled={pending}
        onClick={() => (counted ? setConfirming(true) : apply(true))}
        className={clsx(
          'relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors disabled:opacity-50',
          // La zone à toucher déborde du dessin, trop petit pour un doigt.
          'before:absolute before:-inset-3 before:content-[""]',
          counted ? 'bg-admin-ink' : 'bg-admin-muted',
        )}
      >
        <span
          aria-hidden
          className={clsx(
            'absolute top-[3px] h-4 w-4 rounded-full transition-[left]',
            counted ? 'left-[19px] bg-bento-yellow' : 'left-[3px] bg-admin-surface',
          )}
        />
      </button>
      <div className="min-w-0 text-[13px]">
        <h2 id={titleId} className="text-[14px] font-semibold">
          Compter dans la fréquentation
        </h2>
        <p id={hintId} className="text-admin-muted">
          {counted
            ? 'À éteindre pour l’équipe, un compte d’essai, ou un membre qui le demande : ses jours de visite s’effacent et ne sont plus gardés.'
            : 'Ses visites ne sont pas gardées, et il n’entre dans aucun total. Rallumé, il repart de ce jour-là : le passé ne revient pas.'}
        </p>
        {error && !confirming ? (
          <p role="alert" className="mt-1 text-bento-red">
            {error}
          </p>
        ) : null}
      </div>

      <Modal
        open={confirming}
        onOpenChange={(open) => (open || pending ? null : setConfirming(false))}
        crumbs="Fréquentation · compte"
        title="Ne plus le compter ?"
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              Revenir
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={() => apply(false)}
            >
              {pending ? 'Effacement…' : 'Effacer et ne plus compter'}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-[14px]">
          <p>
            Ses jours de visite s’effacent tout de suite, et cela ne se rattrape pas. Les totaux
            passés baissent d’autant.
          </p>
          <p>Le membre n’en voit rien : son compte et son app ne changent pas.</p>
          {error ? (
            <p role="alert" className="text-[13px] text-bento-red">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </section>
  );
}
