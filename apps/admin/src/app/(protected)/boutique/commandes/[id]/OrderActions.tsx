'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import { normalizeTracking, orderSteps, stepSendsMail } from '@/lib/shop/orders';
import { clsx } from '@/lib/clsx';
import {
  markHanded,
  markReady,
  resendOrderMail,
  shipOrder,
  undoOrderStep,
  type StepResult,
} from '../actions';

const TIME = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** Les boutons d'étape d'une commande (docs/BOUTIQUE.md, D12 et D13). */
export function OrderActions({
  id,
  status,
  delivery,
  mailSentAt,
  mailError,
  hasEmail,
}: {
  id: string;
  status: ShopOrderStatus;
  delivery: ShopDelivery;
  mailSentAt: string | null;
  mailError: string | null;
  hasEmail: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tracking, setTracking] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const steps = orderSteps(status, delivery);

  const run = (action: () => Promise<StepResult>, done: string) => {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setMessage({ tone: 'error', text: result.error });
        return;
      }
      setMessage(
        result.mail === 'failed'
          ? { tone: 'error', text: `${done} Mais le mail n’est pas parti : ${result.mailError ?? 'erreur inconnue'}` }
          : { tone: 'ok', text: result.mail === 'sent' ? `${done} Le mail est parti.` : done },
      );
      router.refresh();
    });
  };

  const onShip = (event: React.FormEvent) => {
    event.preventDefault();
    if (!normalizeTracking(tracking)) {
      setMessage({ tone: 'error', text: 'Numéro de suivi illisible : les 13 à 15 lettres et chiffres sous le code-barres.' });
      return;
    }
    run(() => shipOrder(id, tracking), 'Commande marquée expédiée.');
  };

  return (
    <div className="space-y-3">
      {steps.map((step) => {
        switch (step.kind) {
          case 'ship':
            return (
              <form key="ship" onSubmit={onShip} className="space-y-2">
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
                    Numéro de suivi La Poste
                  </span>
                  <input
                    className="admin-input font-mono"
                    placeholder="6A12345678901"
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <button type="submit" className={clsx('admin-btn admin-btn-primary w-full', pending && 'opacity-70')} disabled={pending}>
                  Marquer expédiée et prévenir l’acheteur
                </button>
              </form>
            );
          case 'ready':
            return (
              <button
                key="ready"
                type="button"
                className={clsx('admin-btn admin-btn-primary w-full', pending && 'opacity-70')}
                disabled={pending}
                onClick={() => run(() => markReady(id), 'Commande prête au retrait.')}
              >
                Prête au retrait : prévenir l’acheteur
              </button>
            );
          case 'hand':
            return (
              <button
                key="hand"
                type="button"
                className={clsx('admin-btn admin-btn-primary w-full', pending && 'opacity-70')}
                disabled={pending}
                onClick={() => run(() => markHanded(id), 'Commande remise.')}
              >
                Remise à l’acheteur
              </button>
            );
          case 'undo':
            return (
              <button
                key="undo"
                type="button"
                className="admin-btn admin-btn-ghost w-full text-[12px]"
                disabled={pending}
                onClick={() => {
                  if (!confirm(`${step.label} ? Un mail déjà parti ne se rattrape pas.`)) return;
                  run(() => undoOrderStep(id, status), 'Étape annulée.');
                }}
              >
                {step.label}
              </button>
            );
        }
      })}

      {stepSendsMail(status) ? (
        <div className="rounded-admin-input border border-admin-border bg-admin-surface-2 px-3 py-2 text-[12px]">
          {mailSentAt ? (
            <span>Mail parti le {TIME.format(new Date(mailSentAt))}.</span>
          ) : mailError ? (
            <span className="text-bento-red">Mail non parti : {mailError}</span>
          ) : (
            <span className="text-admin-muted">Mail pas encore envoyé.</span>
          )}
          {hasEmail ? (
            <button
              type="button"
              className="mt-1 block font-semibold underline disabled:opacity-50"
              disabled={pending}
              onClick={() => run(() => resendOrderMail(id), 'Mail renvoyé.')}
            >
              {mailSentAt ? 'Renvoyer le mail' : 'Envoyer le mail'}
            </button>
          ) : null}
        </div>
      ) : null}

      {status === 'refunded' ? (
        <p className="text-[12px] text-admin-muted">Remboursée dans Stripe : plus rien à faire ici.</p>
      ) : null}

      <div aria-live="polite">
        {message ? (
          <p className={clsx('text-[12px]', message.tone === 'error' ? 'text-bento-red' : 'text-admin-ink-2')}>{message.text}</p>
        ) : null}
      </div>
    </div>
  );
}
