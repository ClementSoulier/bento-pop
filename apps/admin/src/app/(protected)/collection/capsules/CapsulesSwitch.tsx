'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { setCapsulesSwitchAction } from '../actions';

/**
 * L'interrupteur des capsules, chantier 44 (D15). Allumé par défaut, il ne
 * compte que la collection allumée. Les deux sens se confirment.
 */
export function CapsulesSwitch({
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
      const res = await setCapsulesSwitchAction(next);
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
            Les capsules dans l’app
            {enabled ? (
              <span className="admin-badge admin-badge-success">allumées</span>
            ) : (
              <span className="admin-badge admin-badge-warn">éteintes</span>
            )}
            {enabled && !collectionOn ? (
              <span className="admin-badge admin-badge-muted">collection éteinte</span>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] text-admin-muted">
            Elles ne comptent que la collection allumée : tant qu’elle est éteinte, aucune capsule
            n’arrive ni ne s’ouvre, quel que soit cet interrupteur. Éteintes, la carte de l’album
            disparaît ; les capsules déjà reçues attendent, rien n’est perdu.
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
        crumbs="Capsules · interrupteur"
        title={enabled ? 'Éteindre les capsules ?' : 'Allumer les capsules ?'}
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
            Plus aucune capsule n’arrive ni ne s’ouvre, et la carte quitte l’album. Celles déjà
            reçues attendent : rallumées, chacun les retrouve. Les semaines passées pendant ce temps
            ne se rattrapent pas.
          </p>
        ) : (
          <p className="text-[14px]">
            {collectionOn
              ? 'Les capsules arrivent de nouveau au geste, et celles qui attendaient s’ouvrent.'
              : 'Elles seront prêtes dès que la collection s’allumera.'}
          </p>
        )}
      </Modal>
    </section>
  );
}
