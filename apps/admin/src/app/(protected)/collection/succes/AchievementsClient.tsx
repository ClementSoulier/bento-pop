'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ACHIEVEMENT_COUNTER_META, achievementCount } from '@bento-pop/supabase-mobile/bento';
import { Modal } from '@/components/Modal';
import type { AchievementRow } from '@/lib/achievements';
import { moveAchievementAction, setAchievementsSwitchAction } from './actions';
import { Medal } from './Medal';

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

export function AchievementsClient({
  rows,
  enabled,
}: {
  rows: AchievementRow[];
  enabled: boolean;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <SwitchCard enabled={enabled} setError={setError} />

      {error ? (
        <div
          role="alert"
          className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red"
        >
          {error}
        </div>
      ) : null}

      <section className="admin-card overflow-hidden">
        <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
          Dans l’ordre de l’app et du site
        </header>
        <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
          Un succès créé reste inactif tant qu’on ne l’active pas. L’activer l’accorde tout de suite
          à ceux qui remplissent déjà la condition, sans push ; ensuite, il se gagne au geste, avec
          son push. Désactivé, il quitte la liste à débloquer, et ceux qui l’ont le gardent.
        </p>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-admin-muted">Aucun succès pour l’instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="px-4 py-2 font-medium">Médaille</th>
                  <th className="px-2 py-2 font-medium">Titre</th>
                  <th className="px-2 py-2 font-medium">Condition</th>
                  <th className="px-2 py-2 text-right font-medium">Obtenu par</th>
                  <th className="px-2 py-2 text-center font-medium">État</th>
                  <th className="px-4 py-2 text-right font-medium">Ordre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border">
                {rows.map((row, index) => (
                  <Row
                    key={row.key}
                    row={row}
                    first={index === 0}
                    last={index === rows.length - 1}
                    setError={setError}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Row({
  row,
  first,
  last,
  setError,
}: {
  row: AchievementRow;
  first: boolean;
  last: boolean;
  setError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const move = (direction: 'up' | 'down') => {
    setError(null);
    startTransition(async () => {
      const res = await moveAchievementAction(row.key, direction);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  return (
    <tr className={row.active ? '' : 'bg-admin-surface-2'}>
      <td className="px-4 py-2.5">
        <Medal popy={row.popy} tint={row.tint} size={40} dimmed={!row.active} />
      </td>
      <td className="px-2 py-2.5">
        <Link
          href={`/collection/succes/${row.key}`}
          className="text-[13px] font-semibold text-admin-ink hover:underline"
        >
          {row.title}
        </Link>
        <div className="font-mono text-[10px] text-admin-muted">{row.key}</div>
      </td>
      <td className="px-2 py-2.5 text-admin-ink-2">
        <div>{ACHIEVEMENT_COUNTER_META[row.counter].label}</div>
        <div className="text-admin-muted">{achievementCount(row.counter, row.threshold)}</div>
      </td>
      <td className="px-2 py-2.5 text-right tabular-nums">
        {plural(row.holders, 'compte', 'comptes')}
      </td>
      <td className="px-2 py-2.5 text-center">
        {row.active ? (
          <span className="admin-badge admin-badge-success">actif</span>
        ) : (
          <span className="admin-badge admin-badge-muted">inactif</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right">
        <div className="inline-flex gap-1">
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => move('up')}
            disabled={pending || first}
            aria-label={`Monter « ${row.title} »`}
          >
            ↑
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => move('down')}
            disabled={pending || last}
            aria-label={`Descendre « ${row.title} »`}
          >
            ↓
          </button>
        </div>
      </td>
    </tr>
  );
}

/**
 * L'interrupteur des succès (D10). L'éteindre se confirme : tout disparaît
 * de l'app et du site d'un coup.
 */
function SwitchCard({
  enabled,
  setError,
}: {
  enabled: boolean;
  setError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const apply = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setAchievementsSwitchAction(next);
      if (!res.ok) setError(res.error);
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <section className="admin-card flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[14px] font-semibold">
          Les succès dans l’app et sur le site
          {enabled ? (
            <span className="admin-badge admin-badge-success">allumés</span>
          ) : (
            <span className="admin-badge admin-badge-warn">éteints</span>
          )}
        </div>
        <p className="mt-1 text-[12px] text-admin-muted">
          Éteints, l’app et le site n’en montrent plus aucun et aucun push de succès ne part. Ils
          continuent de se gagner en silence : rallumés, chacun retrouve les siens.
        </p>
      </div>
      <button
        type="button"
        className={enabled ? 'admin-btn admin-btn-sm' : 'admin-btn admin-btn-primary admin-btn-sm'}
        disabled={pending}
        onClick={() => (enabled ? setConfirming(true) : apply(true))}
      >
        {enabled ? 'Éteindre' : 'Rallumer'}
      </button>

      <Modal
        open={confirming}
        onOpenChange={setConfirming}
        crumbs="Succès · interrupteur"
        title="Éteindre les succès ?"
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
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={() => apply(false)}
            >
              Éteindre
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          Les médailles disparaissent des profils dans l’app et sur le site, et plus aucun push de
          succès ne part. Rien n’est perdu : rallumés, les succès reviennent tels quels.
        </p>
      </Modal>
    </section>
  );
}
