'use client';

import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { clsx } from '@/lib/clsx';
import { cutConnection, setClaudeAccess } from './actions';

export function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers refusé : l'adresse reste sélectionnable.
    }
  };
  return (
    <div className="flex items-center gap-2.5">
      <code className="min-w-0 flex-1 select-all break-all rounded-admin-input border border-admin-border bg-admin-bg px-3 py-2 font-mono text-[13px]">
        {address}
      </code>
      <button type="button" onClick={() => void copy()} className="admin-btn admin-btn-sm">
        {copied ? 'Copié' : 'Copier'}
      </button>
    </div>
  );
}

export function CutButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const cut = () => {
    if (!window.confirm(`Couper ${name} ? Il ne pourra plus rien lire ni modifier ici.`)) return;
    start(async () => {
      const res = await cutConnection(id);
      setError(res.ok ? null : res.error);
      router.refresh();
    });
  };
  return (
    <div className="text-right">
      <button
        type="button"
        onClick={cut}
        disabled={pending}
        className="admin-btn admin-btn-danger admin-btn-sm"
      >
        Couper
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-[12px] text-bento-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AccessSwitch({ enabled, canChange }: { enabled: boolean; canChange: boolean }) {
  const router = useRouter();
  const titleId = useId();
  const hintId = useId();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = () =>
    start(async () => {
      const res = await setClaudeAccess(!enabled);
      setError(res.ok ? null : res.error);
      router.refresh();
    });
  return (
    <section className="admin-card flex items-center gap-4 p-5">
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="text-[14px] font-semibold">
          Claude peut se brancher au back-office
        </h2>
        <p id={hintId} className="text-[13px] text-admin-muted">
          {enabled
            ? 'Éteint, toutes les connexions de l’équipe s’arrêtent aussitôt.'
            : 'Éteint : personne ne peut se brancher. Rallumé, les connexions déjà faites repartent.'}
          {canChange ? null : ' Seul un administrateur peut le changer.'}
        </p>
        {error ? (
          <p role="alert" className="mt-1 text-[13px] text-bento-red">
            {error}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={titleId}
        aria-describedby={hintId}
        disabled={pending || !canChange}
        onClick={toggle}
        className={clsx(
          'relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors disabled:opacity-50',
          'before:absolute before:-inset-3 before:content-[""]',
          enabled ? 'bg-admin-ink' : 'bg-admin-muted',
        )}
      >
        <span
          aria-hidden
          className={clsx(
            'absolute top-[3px] h-4 w-4 rounded-full transition-[left]',
            enabled ? 'left-[19px] bg-bento-yellow' : 'left-[3px] bg-admin-surface',
          )}
        />
      </button>
    </section>
  );
}
