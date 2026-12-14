'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { centsToInput, formatEuros, parseEuros } from '@/lib/shop/money';
import { issuesByPath, shopSettingsSchema, type ShopSettingsPayload } from '@/lib/shop/schemas';
import { clsx } from '@/lib/clsx';
import { saveShopSettings } from '../actions';

export type ShopSettingsRow = {
  is_open: boolean;
  shipping_fee_cents: number;
  free_shipping_from_cents: number | null;
  shipping_delay_label: string;
  pickup_cutoff_days: number;
};

export function ShopSettingsClient({
  settings,
  pickupEvents,
}: {
  settings: ShopSettingsRow;
  /** Événements à venir cochés « Retrait boutique ». */
  pickupEvents: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = useState(settings.is_open);
  const [fee, setFee] = useState(centsToInput(settings.shipping_fee_cents));
  const [freeFrom, setFreeFrom] = useState(centsToInput(settings.free_shipping_from_cents));
  const [delay, setDelay] = useState(settings.shipping_delay_label);
  const [cutoff, setCutoff] = useState(String(settings.pickup_cutoff_days));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const feeCents = parseEuros(fee);
  const freeFromCents = freeFrom.trim() === '' ? null : parseEuros(freeFrom);
  const edit =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setDirty(true);
    };

  const onSave = (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    const payload: ShopSettingsPayload = {
      is_open: isOpen,
      shipping_fee_cents: feeCents ?? Number.NaN,
      free_shipping_from_cents: freeFrom.trim() === '' ? null : (freeFromCents ?? Number.NaN),
      shipping_delay_label: delay.trim(),
      pickup_cutoff_days: cutoff.trim() === '' ? Number.NaN : Number(cutoff),
    };
    const check = shopSettingsSchema.safeParse(payload);
    if (!check.success) {
      setErrors(issuesByPath(check.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const result = await saveShopSettings(payload);
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      setDirty(false);
      setSavedAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
      router.refresh();
    });
  };

  return (
    <form onSubmit={onSave} noValidate className="grid max-w-[760px] grid-cols-1 gap-6">
      <section className="admin-card p-5">
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-admin-muted">Ouverture</h2>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-admin-ink"
            aria-label="Boutique ouverte"
            checked={isOpen}
            onChange={(e) => edit(setIsOpen)(e.target.checked)}
          />
          <span>
            <span className="block text-[14px] font-semibold">Boutique ouverte</span>
            <span className="block text-[12px] text-admin-muted">
              Fermée, les articles en ligne restent visibles sur le site, mais le panier affiche « La boutique fait
              une pause » et personne ne peut payer. Pratique pendant les vacances ou un inventaire.
            </span>
          </span>
        </label>
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-admin-muted">
          Envoi en France métropolitaine
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Forfait d’envoi TTC" error={errors.shipping_fee_cents}>
            <input
              className={clsx('admin-input font-mono', errors.shipping_fee_cents && 'border-bento-red')}
              inputMode="decimal"
              placeholder="5,90"
              value={fee}
              onChange={(e) => edit(setFee)(e.target.value)}
            />
            <Hint>
              {feeCents === null
                ? 'Montant illisible : 5 ou 5,90.'
                : feeCents === 0
                  ? 'Envoi toujours offert.'
                  : `${formatEuros(feeCents)} par commande, quel que soit le nombre d’articles.`}
            </Hint>
          </Field>
          <Field label="Envoi offert dès (facultatif)" error={errors.free_shipping_from_cents}>
            <input
              className={clsx('admin-input font-mono', errors.free_shipping_from_cents && 'border-bento-red')}
              inputMode="decimal"
              placeholder="Vide : jamais offert"
              value={freeFrom}
              onChange={(e) => edit(setFreeFrom)(e.target.value)}
            />
            <Hint>
              {freeFrom.trim() === ''
                ? 'Le forfait s’applique à toutes les commandes.'
                : freeFromCents === null
                  ? 'Montant illisible : 50 ou 49,90.'
                  : `Offert à partir de ${formatEuros(freeFromCents)} d’articles.`}
            </Hint>
          </Field>
          <Field full label="Délai affiché" error={errors.shipping_delay_label}>
            <input
              className={clsx('admin-input', errors.shipping_delay_label && 'border-bento-red')}
              maxLength={80}
              value={delay}
              onChange={(e) => edit(setDelay)(e.target.value)}
            />
            <Hint>Montré dans le panier, à côté du forfait.</Hint>
          </Field>
        </div>
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-admin-muted">
          Retrait sur un événement
        </h2>
        <Field label="Retrait proposé jusqu’à" error={errors.pickup_cutoff_days}>
          <div className="flex items-center gap-2">
            <input
              className={clsx('admin-input w-24 font-mono', errors.pickup_cutoff_days && 'border-bento-red')}
              type="number"
              min={0}
              max={30}
              value={cutoff}
              onChange={(e) => edit(setCutoff)(e.target.value)}
            />
            <span className="text-[13px]">jours avant l’événement</span>
          </div>
        </Field>
        <p className="mt-3 text-[12px] text-admin-muted">
          {pickupEvents === 0
            ? 'Aucun événement à venir ne propose le retrait. '
            : `${pickupEvents} événement${pickupEvents > 1 ? 's' : ''} à venir propose${pickupEvents > 1 ? 'nt' : ''} le retrait. `}
          Le retrait se coche sur chaque événement, dans{' '}
          <Link href="/events" className="underline">
            Événements
          </Link>
          .
        </p>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className={clsx('admin-btn admin-btn-primary', pending && 'opacity-70')}
          disabled={pending || !dirty}
        >
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        {dirty ? (
          <span className="text-[12px] text-admin-muted">Modifications non enregistrées</span>
        ) : savedAt ? (
          <span className="text-[12px] text-admin-muted">Enregistré à {savedAt}</span>
        ) : null}
        {serverError ? <span className="text-[12px] text-bento-red">{serverError}</span> : null}
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  full,
  children,
}: {
  label: string;
  error?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={clsx('block', full && 'sm:col-span-2')}>
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
        {label}
      </span>
      {children}
      {error ? <span className="mt-1 block text-[11px] text-bento-red">{error}</span> : null}
    </label>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <span className="mt-1.5 block text-[11px] text-admin-muted">{children}</span>;
}
