'use client';

import { useState, useTransition, type ReactNode } from 'react';
import type { Approval } from '@/lib/mcp/approve';
import { answerRequest } from '../../actions';

type Props = {
  id: string;
  action: string;
  warning?: string;
  /** Ce qui remplace les boutons quand la demande ne se valide pas, ou plus. */
  closed: ReactNode;
};

/**
 * Les deux boutons, puis le résultat. Un secret ne s'affiche qu'ici, une seule fois : la
 * page se relit toute seule après l'action, et ce composant doit y survivre. Il reste
 * donc en place quand la demande est réglée, et son résultat passe devant `closed`.
 */
export function Answer({ id, action, warning, closed }: Props) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Approval | null>(null);
  const [copied, setCopied] = useState(false);
  const answer = (approve: boolean) =>
    start(async () => {
      setResult(
        await answerRequest(id, approve).catch(() => ({
          ok: false as const,
          error: 'Le back-office n’a pas répondu. Recharge la page avant de recommencer.',
        })),
      );
    });

  if (result) {
    const secret = result.ok ? result.secret : undefined;
    return (
      <div
        role={result.ok ? 'status' : 'alert'}
        className={`admin-card border-l-4 p-5 text-[14px] ${result.ok ? 'border-l-admin-ink' : 'border-l-bento-red'}`}
      >
        <p className="whitespace-pre-line font-semibold">
          {result.ok ? result.text : result.error}
        </p>
        {secret ? (
          <div className="mt-4">
            <p className="mb-1.5 text-[13px] text-admin-muted">
              {secret.label}. Il ne s’affiche qu’ici, une seule fois.
            </p>
            <div className="flex items-center gap-2.5">
              <code className="min-w-0 flex-1 select-all whitespace-pre-wrap break-words rounded-admin-input border border-admin-border bg-admin-bg px-3 py-2 font-mono text-[13px]">
                {secret.value}
              </code>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                onClick={() =>
                  void navigator.clipboard.writeText(secret.value).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  )
                }
              >
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (closed) return closed;

  return (
    <>
      {warning ? <p className="text-[14px] text-admin-muted">{warning}</p> : null}
      <div className="flex gap-2.5">
        <button
          type="button"
          disabled={pending}
          onClick={() => answer(false)}
          className="admin-btn flex-1 whitespace-normal py-3"
        >
          Refuser
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => answer(true)}
          className="admin-btn admin-btn-accent flex-1 whitespace-normal py-3"
        >
          {pending ? 'En cours…' : action}
        </button>
      </div>
    </>
  );
}
