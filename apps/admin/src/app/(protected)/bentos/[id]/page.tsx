import { notFound } from 'next/navigation';
import { AddBentoForm } from './AddBentoForm';
import { loadBentoSheet, type ItemStatus } from '../load';
import { publicBentoPath, publicBentoUrl } from '@/lib/bento-url';
import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

/**
 * Vue admin (lecture seule) du bento d'un utilisateur. Tableau simple,
 * pas le rendu public : on veut juste auditer les 6 cases et l'état de
 * modération de chaque item. Lié depuis la liste /bentos et depuis la
 * fiche catalogue d'un item.
 */
export default async function AdminBentoDetailPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { id } = await params;

  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Bento" title="Bento">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré.
        </div>
      </PageShell>
    );
  }

  const sheet = await loadBentoSheet(mobile, id);
  if (!sheet) notFound();
  const { bento, pseudo, published, rows } = sheet;

  return (
    <PageShell
      // Le slug dans le fil d'Ariane : deux bentos d'un même compte donnaient
      // deux fiches au titre rigoureusement identique. Chantier 16.
      crumbs={`Bentos · ${publicBentoPath(pseudo, bento.slug, bento.is_primary)} · ${rows.length}/6 case${rows.length > 1 ? 's' : ''}`}
      title={bento.is_primary ? `@${pseudo}` : `@${pseudo} · ${bento.slug}`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-admin-muted">
          <span
            className={`rounded-full border-2 border-bento-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
              published ? 'bg-bento-yellow text-bento-ink' : 'bg-admin-bg text-admin-muted'
            }`}
          >
            {published ? 'publié' : 'brouillon'}
          </span>
          {bento.is_featured ? (
            <span className="rounded-full border-2 border-bento-ink bg-bento-red px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-bento-cream">
              ★ featured
            </span>
          ) : null}
          {published ? (
            <a
              href={publicBentoUrl(pseudo, bento.slug, bento.is_primary)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] uppercase tracking-[0.12em] hover:text-admin-ink"
            >
              Voir la page publique →
            </a>
          ) : null}
        </div>

        <section className="admin-card overflow-hidden">
          {rows.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12px] text-admin-muted">
              Ce bento ne contient aucune case.
            </div>
          ) : (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="px-4 py-2 font-medium">Case</th>
                  <th className="px-2 py-2 font-medium">Titre</th>
                  <th className="px-2 py-2 font-medium">Sous-titre</th>
                  <th className="px-2 py-2 font-medium">Date</th>
                  <th className="px-2 py-2 text-center font-medium">Img</th>
                  <th className="px-4 py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border">
                {rows.map((r) => {
                  const meta = STATUS_META[r.status];
                  return (
                    <tr key={r.itemId} className="hover:bg-admin-bg/50">
                      <td className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-admin-muted">
                        {r.categoryLabel}
                      </td>
                      <td className="max-w-[260px] px-2 py-2">
                        <Link
                          href={`/catalogue/${r.itemId}`}
                          className="block truncate font-semibold underline-offset-2 hover:underline"
                          title={r.title}
                        >
                          {r.title}
                        </Link>
                      </td>
                      <td
                        className="max-w-[200px] truncate px-2 py-2 text-admin-muted"
                        title={r.subtitle ?? ''}
                      >
                        {r.subtitle ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 font-mono text-[11px] text-admin-muted">
                        {r.year ?? '—'}
                      </td>
                      <td className="px-2 py-2 text-center font-mono text-[11px]">
                        {r.hasImage ? (
                          <span className="text-bento-ink">●</span>
                        ) : (
                          <span className="text-admin-muted opacity-40">○</span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-block rounded-full border-2 border-bento-ink px-2 py-px font-mono text-[9px] uppercase tracking-[0.12em] ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <AddBentoForm userId={bento.user_id} pseudo={pseudo} />
      </div>
    </PageShell>
  );
}

const STATUS_META: Record<ItemStatus, { label: string; cls: string }> = {
  validated: { label: 'validé', cls: 'bg-bento-yellow text-bento-ink' },
  pending: { label: 'en attente', cls: 'bg-bento-red/15 text-bento-red' },
  draft: { label: 'brouillon', cls: 'bg-admin-bg text-admin-muted' },
  rejected: { label: 'rejeté', cls: 'bg-admin-bg text-admin-muted line-through' },
  merged: { label: 'fusionné', cls: 'bg-admin-bg text-admin-muted' },
};
