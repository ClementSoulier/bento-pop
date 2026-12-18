'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { plural } from '@/lib/collection';
import { setQuizWorksSwitchAction } from './actions';

/**
 * L'interrupteur du quiz d'une œuvre et de celui d'un bento, chantier 60 (D14). Il
 * demande aussi les quiz. `null` : la base ne l'a pas encore.
 */
export function QuizWorksSwitch({
  enabled,
  quizEnabled,
  playable,
}: {
  enabled: boolean | null;
  quizEnabled: boolean;
  /** Les œuvres qui ont au moins une étape. */
  playable: number;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setQuizWorksSwitchAction(next).catch(() => null);
      if (!res?.ok) setError(res?.error ?? 'Le back-office n’a pas répondu. Rien n’a changé.');
      setConfirming(false);
    });
  };

  return (
    <section className="admin-card flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold">
            Les quiz des œuvres
            {enabled === null ? (
              <span className="admin-badge admin-badge-muted">pas encore en service</span>
            ) : !enabled ? (
              <span className="admin-badge admin-badge-warn">éteints</span>
            ) : quizEnabled ? (
              <span className="admin-badge admin-badge-success">allumés</span>
            ) : (
              <span className="admin-badge admin-badge-soon">attendent les quiz</span>
            )}
          </h2>
          <p className="mt-1 max-w-[75ch] text-[12px] text-admin-muted">
            {enabled === null
              ? 'La base de l’app n’a pas encore les œuvres. L’interrupteur arrive avec leur migration.'
              : 'Le quiz Breaking Bad, Harry Potter ou Zelda, et celui de tout un bento. Ils se jouent depuis l’onglet Quiz, une case ou un bento.'}
          </p>
        </div>
        {enabled === null ? null : (
          <>
            <Link href="/quiz/oeuvres" className="admin-btn admin-btn-sm">
              Voir les œuvres
            </Link>
            <button
              type="button"
              className={
                enabled ? 'admin-btn admin-btn-sm' : 'admin-btn admin-btn-primary admin-btn-sm'
              }
              disabled={pending}
              onClick={() => setConfirming(true)}
            >
              {enabled ? 'Éteindre' : 'Allumer'}
            </button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}

      <Modal
        open={confirming}
        onOpenChange={setConfirming}
        crumbs="Quiz · interrupteur"
        title={enabled ? 'Éteindre les œuvres ?' : 'Allumer les œuvres ?'}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setConfirming(false)}
            >
              Revenir
            </button>
            <button
              type="button"
              className={
                enabled
                  ? 'admin-btn admin-btn-danger admin-btn-sm'
                  : 'admin-btn admin-btn-primary admin-btn-sm'
              }
              disabled={pending}
              onClick={() => apply(!enabled)}
            >
              {enabled ? 'Éteindre' : 'Allumer'}
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          {enabled
            ? 'Les quiz des œuvres et ceux des bentos disparaissent de l’app. Rien n’est perdu : rallumés, chacun retrouve ses étapes finies. Le quiz du jour et les thèmes restent.'
            : quizEnabled
              ? `Chaque membre voit ${plural(playable, 'œuvre', 'œuvres')} dans l’onglet Quiz à sa prochaine ouverture de l’app, avec les siennes en premier, et peut jouer le quiz d’un bento.`
              : 'Les quiz sont encore éteints : les œuvres s’allumeront avec eux.'}
        </p>
      </Modal>
    </section>
  );
}
