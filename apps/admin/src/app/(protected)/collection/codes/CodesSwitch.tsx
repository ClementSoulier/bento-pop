'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { setCodesSwitchAction } from './actions';

/**
 * L'interrupteur des codes, chantier 45 (D17). Allumé par défaut, il ne
 * compte que la collection allumée. Les deux sens se confirment.
 */
export function CodesSwitch({
  enabled,
  collectionOn,
}: {
  enabled: boolean;
  collectionOn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setCodesSwitchAction(next);
      if (!res.ok) setError(res.error);
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <section className="admin-card flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            Les codes dans l’app
            {enabled ? (
              <span className="admin-badge admin-badge-success">allumés</span>
            ) : (
              <span className="admin-badge admin-badge-warn">éteints</span>
            )}
            {enabled && !collectionOn ? (
              <span className="admin-badge admin-badge-muted">collection éteinte</span>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] text-admin-muted">
            Ils ne comptent que la collection allumée : tant qu’elle est éteinte, aucun code ne
            marche, quel que soit cet interrupteur. Éteints, « J’ai un code » quitte l’app et rien
            ne se met plus de côté ; les vignettes déjà mises de côté arrivent quand même.
          </p>
        </div>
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
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}

      <Modal
        open={confirming}
        onOpenChange={setConfirming}
        crumbs="Codes · interrupteur"
        title={enabled ? 'Éteindre les codes ?' : 'Allumer les codes ?'}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setConfirming(false)}
            >
              Annuler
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
            Plus aucun code ne marche, ceux d’épisode comme les cartes, et « J’ai un code » quitte
            l’app. Rien n’est perdu : rallumés, les codes encore dans leur fenêtre remarchent, et
            les vignettes mises de côté arrivent toujours aux comptes gardés.
          </p>
        ) : (
          <p className="text-[14px]">
            {collectionOn
              ? 'Les codes dans leur fenêtre remarchent tout de suite.'
              : 'Ils marcheront dès que la collection s’allumera.'}
          </p>
        )}
      </Modal>
    </section>
  );
}
