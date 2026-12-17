import type { Json } from '@bento-pop/supabase/types';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { loadJournal } from './load';

export const dynamic = 'force-dynamic';

const LIMIT = 200;

const PARIS_DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Europe/Paris',
});

/** Les détails en JSON sur une ligne, sans la marque de Claude ; rien quand il n'y en a pas. */
function compactDetails(details: Json): string {
  if (details === null) return '';
  if (typeof details !== 'object' || Array.isArray(details)) return JSON.stringify(details);
  const { via: _via, ...rest } = details;
  return Object.keys(rest).length === 0 ? '' : JSON.stringify(rest);
}

const byClaude = (details: Json) =>
  details !== null && typeof details === 'object' && !Array.isArray(details) && 'via' in details;

/**
 * Le journal des actions sensibles du back-office (`admin_audit_log`, écrit par
 * `logAdminAction` une fois l'action réussie), les plus récentes d'abord. La RLS
 * le laisse lire aux admins ; personne ne le modifie ni ne l'efface.
 */
export default async function JournalPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { rows, emails, error } = await loadJournal({ limit: LIMIT });

  return (
    <PageShell
      crumbs={`Système · ${rows.length} action${rows.length > 1 ? 's' : ''} affichée${rows.length > 1 ? 's' : ''}`}
      title="Journal"
    >
      <p className="mb-4 max-w-[80ch] text-[12px] text-admin-muted">
        Les actions sensibles du back-office, les {LIMIT} plus récentes d’abord : comptes admin
        créés ou révoqués, comptes de l’app supprimés ou modérés, commandes et rétractations, envois
        de la newsletter, réglages, suppressions de contenus, et tout ce que Claude a changé pour
        quelqu’un. Une action n’y entre qu’une fois réussie, et le journal ne se modifie pas.
      </p>

      {error ? (
        <div role="alert" className="admin-card mb-5 border-l-4 border-l-bento-red p-4 text-[13px]">
          Le journal n’a pas pu être lu : {error.message}
        </div>
      ) : (
        <div className="admin-card overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-admin-border bg-admin-surface-2">
              <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Auteur</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Cible</th>
                <th className="px-4 py-2.5">Détails</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-admin-muted">
                    Aucune action journalisée pour l’instant.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-admin-border align-top last:border-b-0"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px]">
                      <time dateTime={row.created_at}>
                        {PARIS_DATE_TIME.format(new Date(row.created_at))}
                      </time>
                    </td>
                    <td className="px-4 py-3 break-all">
                      {row.actor_email}
                      {byClaude(row.details) ? (
                        <span className="block text-[11px] text-admin-muted">avec Claude</span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] font-semibold">
                      {row.action}
                    </td>
                    <td className="max-w-[220px] px-4 py-3 break-words">
                      {row.target ? (emails.get(row.target) ?? row.target) : ''}
                    </td>
                    <td className="max-w-[360px] px-4 py-3 font-mono text-[11px] break-all text-admin-muted">
                      {compactDetails(row.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}
