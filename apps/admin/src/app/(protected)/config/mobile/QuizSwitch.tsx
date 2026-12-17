'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { plural } from '@/lib/collection';
import { setQuizSwitchAction } from './actions';

/**
 * L'interrupteur des quiz, chantier 58 (D19). Éteint à la naissance ; les deux
 * sens se confirment. `null` : la base ne l'a pas encore.
 */
export function QuizSwitch({
  enabled,
  openThemes,
}: {
  enabled: boolean | null;
  /** Les thèmes que l'app montrera. */
  openThemes: number;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setQuizSwitchAction(next).catch(() => null);
      if (!res?.ok) setError(res?.error ?? 'Le back-office n’a pas répondu. Rien n’a changé.');
      setConfirming(false);
    });
  };

  return (
    <section className="admin-card flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold">
            Les quiz dans l’app
            {enabled === null ? (
              <span className="admin-badge admin-badge-muted">pas encore en service</span>
            ) : enabled ? (
              <span className="admin-badge admin-badge-success">allumés</span>
            ) : (
              <span className="admin-badge admin-badge-warn">éteints</span>
            )}
          </h2>
          <p className="mt-1 max-w-[75ch] text-[12px] text-admin-muted">
            {enabled === null
              ? 'La base de l’app n’a pas encore les quiz. L’interrupteur arrive avec leur migration.'
              : 'Éteints, la barre du bas et La table restent comme avant, et personne ne peut jouer. Allumés, l’onglet Quiz prend la place de Trouver, qui passe en loupe dans La table.'}
          </p>
        </div>
        {enabled === null ? null : (
          <>
            <Link href="/quiz/jour" className="admin-btn admin-btn-sm">
              Voir les quiz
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
        title={enabled ? 'Éteindre les quiz ?' : 'Allumer les quiz ?'}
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
        {enabled ? (
          <p className="text-[14px]">
            L’onglet Quiz disparaît de tous les téléphones et Trouver reprend sa place. Rien n’est
            perdu : rallumés, chacun retrouve ses parties et son avancée.
          </p>
        ) : (
          <p className="text-[14px]">
            Tous les membres voient l’onglet Quiz à leur prochaine ouverture de l’app, avec le quiz
            du jour et {plural(openThemes, 'thème ouvert', 'thèmes ouverts')}.
          </p>
        )}
      </Modal>
    </section>
  );
}
