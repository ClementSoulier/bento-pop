'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { setTradesSwitchAction } from './actions';

/**
 * L'interrupteur des échanges, chantier 47 (T4). Éteint à la naissance, il ne
 * compte que la collection allumée. Les deux sens se confirment.
 */
export function TradesSwitch({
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
      const res = await setTradesSwitchAction(next);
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
            Les échanges dans l’app
            {enabled ? (
              <span className="admin-badge admin-badge-success">ouverts</span>
            ) : (
              <span className="admin-badge admin-badge-warn">éteints</span>
            )}
            {enabled && !collectionOn ? (
              <span className="admin-badge admin-badge-muted">collection éteinte</span>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] text-admin-muted">
            Ils ne comptent que la collection allumée. Éteints, « Échanger tes doubles » quitte
            l’app et personne ne peut plus proposer, accepter ni montrer de code ; les propositions
            en attente gardent leur date de fin.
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
          {enabled ? 'Éteindre' : 'Ouvrir'}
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
        crumbs="Échanges · interrupteur"
        title={enabled ? 'Éteindre les échanges ?' : 'Ouvrir les échanges ?'}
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
              {enabled ? 'Éteindre' : 'Ouvrir'}
            </button>
          </>
        }
      >
        {enabled ? (
          <p className="text-[14px]">
            Plus personne ne peut échanger, et l’app dit que les échanges font une pause. Les
            échanges déjà faits restent, avec leur histoire. Une proposition encore dans ses trois
            jours reprend si tu rouvres avant sa fin.
          </p>
        ) : (
          <p className="text-[14px]">
            {collectionOn
              ? 'Les comptes gardés pourront échanger leurs doubles tout de suite : à distance entre deux comptes qui se suivent, ou en vrai avec un code à l’écran.'
              : 'Ils s’ouvriront dès que la collection s’allumera.'}
          </p>
        )}
      </Modal>
    </section>
  );
}
