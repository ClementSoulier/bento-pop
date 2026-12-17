'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { setStreakSwitchAction } from './actions';

/**
 * L'interrupteur de la série de jours, chantier 59 (§6). Elle demande aussi les
 * quiz : allumée sans eux, elle attend. `null` : la base ne l'a pas encore.
 */
export function StreakSwitch({
  enabled,
  quizEnabled,
}: {
  enabled: boolean | null;
  quizEnabled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setStreakSwitchAction(next).catch(() => null);
      if (!res?.ok) setError(res?.error ?? 'Le back-office n’a pas répondu. Rien n’a changé.');
      setConfirming(false);
    });
  };

  return (
    <section className="admin-card flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold">
            La série de jours dans l’app
            {enabled === null ? (
              <span className="admin-badge admin-badge-muted">pas encore en service</span>
            ) : !enabled ? (
              <span className="admin-badge admin-badge-warn">éteinte</span>
            ) : quizEnabled ? (
              <span className="admin-badge admin-badge-success">allumée</span>
            ) : (
              <span className="admin-badge admin-badge-soon">attend les quiz</span>
            )}
          </h2>
          <p className="mt-1 max-w-[75ch] text-[12px] text-admin-muted">
            {enabled === null
              ? 'La base de l’app n’a pas encore la série. L’interrupteur arrive avec sa migration.'
              : 'Un quiz par jour remplit une boîte de sept bouchées. Elle a besoin des quiz : tant qu’ils sont éteints, rien ne se voit. Éteinte, personne ne perd de jour.'}
          </p>
        </div>
        {enabled === null ? null : (
          <>
            <Link href="/quiz/series" className="admin-btn admin-btn-sm">
              Voir les séries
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
        crumbs="Série · interrupteur"
        title={enabled ? 'Éteindre la série ?' : 'Allumer la série ?'}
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
            ? 'La boîte, la pastille de Compose et le rappel du soir disparaissent de l’app. Rien n’est perdu : les jours éteints sont protégés, et rallumée, chacun retrouve sa série.'
            : quizEnabled
              ? 'Chaque membre voit sa boîte dans l’onglet Quiz à sa prochaine ouverture de l’app. Le premier quiz fini aujourd’hui fait le premier jour.'
              : 'Les quiz sont encore éteints : la série s’allumera avec eux.'}
        </p>
      </Modal>
    </section>
  );
}
