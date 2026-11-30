'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setWithdrawalHandled } from '@/app/(protected)/boutique/retractations/actions';

/** « Marquer traitée » ou « Rouvrir » une rétractation (D21). */
export function WithdrawalHandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        className={handled ? 'admin-btn admin-btn-sm admin-btn-ghost' : 'admin-btn admin-btn-sm admin-btn-primary'}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await setWithdrawalHandled(id, !handled);
            if (!result.ok) setError(result.error);
            else router.refresh();
          })
        }
      >
        {pending ? '…' : handled ? 'Rouvrir' : 'Marquer traitée'}
      </button>
      {error ? <p className="mt-1 text-[11px] text-bento-red">{error}</p> : null}
    </div>
  );
}
