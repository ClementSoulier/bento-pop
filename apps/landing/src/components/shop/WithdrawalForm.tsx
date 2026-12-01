'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { submitWithdrawal, type WithdrawalResult } from '@/app/boutique/retractation/actions';
import { StampButton } from '@/components/StampButton';
import { clsx } from '@/lib/clsx';
import {
  declarationLines,
  WITHDRAWAL_MAX,
  type WithdrawalField,
  type WithdrawalPageReceipt,
} from '@/lib/shop/withdrawal';

const ERRORS = {
  rate_limited:
    'Trop d’envois à la suite. Réessaie dans un quart d’heure, ou écris-nous à contact@bento-pop.com.',
  unavailable:
    'L’envoi ne répond pas pour le moment. Écris-nous à contact@bento-pop.com : ta rétractation comptera à la date de ton mail.',
} as const;

const input =
  'h-[50px] w-full rounded-[16px] border-[3px] border-bento-ink bg-white px-4 text-[16px] text-bento-ink placeholder:text-bento-ink/45';

/**
 * La fonctionnalité de rétractation (D21) : on y arrive par « Renoncer au
 * contrat ici », on l'envoie par « Confirmer la rétractation ». La réponse
 * reprend la déclaration, avec sa date et son heure, comme l'accusé.
 */
export function WithdrawalForm() {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<WithdrawalResult | null>(null);
  const [scope, setScope] = useState<'all' | 'partial'>('all');

  if (result?.status === 'done')
    return <WithdrawalDone receipt={result.receipt} ackSent={result.ackSent} />;

  const errors = result?.status === 'invalid' ? result.errors : {};
  const fieldError = (field: WithdrawalField) =>
    errors[field] ? (
      <p id={`${id}-${field}-erreur`} className="mt-1.5 text-[14px] font-semibold text-bento-red">
        {errors[field]}
      </p>
    ) : null;
  const describedBy = (field: WithdrawalField) =>
    errors[field] ? `${id}-${field}-erreur` : undefined;

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await submitWithdrawal(data);
      setResult(next);
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      aria-busy={pending}
      noValidate
      className="space-y-5 rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-6 shadow-stamp"
    >
      <div>
        <label htmlFor={`${id}-name`} className="mb-1.5 block text-[14px] font-semibold">
          Nom et prénom
        </label>
        <input
          id={`${id}-name`}
          name="name"
          required
          maxLength={WITHDRAWAL_MAX.name}
          autoComplete="name"
          readOnly={pending}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('name')}
          className={input}
        />
        {fieldError('name')}
      </div>

      <div>
        <label htmlFor={`${id}-orderNumber`} className="mb-1.5 block text-[14px] font-semibold">
          Numéro de commande
        </label>
        <input
          id={`${id}-orderNumber`}
          name="orderNumber"
          required
          maxLength={WITHDRAWAL_MAX.orderNumber}
          placeholder="BP-0042"
          autoCapitalize="characters"
          spellCheck={false}
          readOnly={pending}
          aria-invalid={errors.orderNumber ? true : undefined}
          aria-describedby={`${id}-orderNumber-aide${errors.orderNumber ? ` ${id}-orderNumber-erreur` : ''}`}
          className={clsx(input, 'font-mono')}
        />
        <p id={`${id}-orderNumber-aide`} className="mt-1.5 text-[13px] text-bento-ink/70">
          Il figure sur le reçu de Stripe et dans nos mails.
        </p>
        {fieldError('orderNumber')}
      </div>

      <div>
        <label htmlFor={`${id}-email`} className="mb-1.5 block text-[14px] font-semibold">
          Adresse email de la commande
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          readOnly={pending}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={`${id}-email-aide${errors.email ? ` ${id}-email-erreur` : ''}`}
          className={input}
        />
        <p id={`${id}-email-aide`} className="mt-1.5 text-[13px] text-bento-ink/70">
          L’accusé de réception y part tout de suite.
        </p>
        {fieldError('email')}
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[14px] font-semibold">Tu renonces à</legend>
        <div className="flex flex-col gap-2 text-[15px]">
          <label className="inline-flex items-center gap-2.5">
            <input
              type="radio"
              name="scope"
              value="all"
              checked={scope === 'all'}
              onChange={() => setScope('all')}
              className="h-5 w-5 accent-bento-red"
            />
            Toute la commande
          </label>
          <label className="inline-flex items-center gap-2.5">
            <input
              type="radio"
              name="scope"
              value="partial"
              checked={scope === 'partial'}
              onChange={() => setScope('partial')}
              className="h-5 w-5 accent-bento-red"
            />
            Une partie seulement
          </label>
        </div>
        {fieldError('scope')}
      </fieldset>

      {scope === 'partial' ? (
        <div>
          <label htmlFor={`${id}-items`} className="mb-1.5 block text-[14px] font-semibold">
            Quels articles ?
          </label>
          <textarea
            id={`${id}-items`}
            name="items"
            rows={3}
            maxLength={WITHDRAWAL_MAX.items}
            placeholder="Le t-shirt Popy en M"
            readOnly={pending}
            aria-invalid={errors.items ? true : undefined}
            aria-describedby={describedBy('items')}
            className={clsx(input, 'h-auto py-3')}
          />
          {fieldError('items')}
        </div>
      ) : null}

      <StampButton
        type="submit"
        variant="primary"
        size="lg"
        className="w-full justify-center"
        disabled={pending}
      >
        {pending ? 'Envoi…' : 'Confirmer la rétractation'}
      </StampButton>

      <p
        role="status"
        aria-live="polite"
        className="min-h-[1.5em] text-[14px] font-semibold text-bento-red"
      >
        {result?.status === 'error' ? ERRORS[result.reason] : null}
      </p>
    </form>
  );
}

/** La déclaration envoyée, telle que l'accusé la reprend. Le titre prend le focus. */
function WithdrawalDone({
  receipt,
  ackSent,
}: {
  receipt: WithdrawalPageReceipt;
  ackSent: boolean;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section
      aria-labelledby={`${id}-ok`}
      className="rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-6 shadow-stamp"
    >
      <h2
        ref={heading}
        id={`${id}-ok`}
        tabIndex={-1}
        className="font-display-sm text-[24px] leading-tight"
      >
        Ta rétractation est envoyée
      </h2>
      <dl className="mt-4 grid gap-x-5 gap-y-1.5 text-[15px] sm:grid-cols-[auto_1fr]">
        {declarationLines(receipt).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[15px] leading-[1.55]">
        {ackSent
          ? `L’accusé de réception part à ${receipt.email}, avec ce contenu.`
          : 'L’accusé de réception n’a pas pu partir par mail : garde cette page (une capture suffit). L’équipe te l’enverra.'}
      </p>
      <p className="mt-3 text-[15px] leading-[1.55]">
        L’équipe rapproche ta déclaration de la commande {receipt.orderNumber} et te répond si
        quelque chose manque. Ta rétractation compte bien à cette date.
      </p>
    </section>
  );
}
