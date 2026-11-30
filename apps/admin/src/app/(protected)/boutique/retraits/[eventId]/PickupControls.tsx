'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { markHanded } from '../../commandes/actions';

export function PrintButton() {
  return (
    <button type="button" className="admin-btn admin-btn-primary" onClick={() => window.print()}>
      Imprimer
    </button>
  );
}

/** « Remise » depuis la liste, au stand, sur le téléphone. */
export function HandButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="admin-btn admin-btn-sm mt-1"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await markHanded(id);
            if (!result.ok) setError(result.error);
            else router.refresh();
          })
        }
      >
        {pending ? '…' : 'Remise'}
      </button>
      {error ? <div className="mt-1 text-[11px] text-bento-red">{error}</div> : null}
    </>
  );
}
