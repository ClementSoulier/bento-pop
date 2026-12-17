import { notFound } from 'next/navigation';
import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { STATUS_LABELS } from '@/lib/catalogue-types';
import { createMobileClient } from '@/lib/supabase/mobile';
import { ItemEditClient } from './ItemEditClient';
import { loadItemSheet, type BentoUsage } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

export default async function ItemDetailPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { id } = await params;

  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Catalogue · fiche" title="Item">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré.
        </div>
      </PageShell>
    );
  }

  const sheet = await loadItemSheet(mobile, id);
  if (!sheet) notFound();
  const { detail, types, usage, placements, lookalikes } = sheet;

  return (
    <PageShell
      crumbs={`Catalogue · ${detail.typeLabel} · ${STATUS_LABELS[detail.status]}`}
      title={detail.title}
    >
      <ItemEditClient item={detail} types={types} placements={placements} lookalikes={lookalikes} />
      <BentoUsageCard usage={usage} />
    </PageShell>
  );
}

/** Liste des bentos où l'item apparaît, avec lien vers la vue admin du bento. */
function BentoUsageCard({ usage }: { usage: BentoUsage[] }) {
  return (
    <section className="admin-card mt-6 overflow-hidden">
      <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
        Présent dans {usage.length} bento{usage.length > 1 ? 's' : ''}
      </header>
      {usage.length === 0 ? (
        <div className="px-4 py-6 text-center text-[12px] text-admin-muted">
          Cet item n&apos;est encore dans aucun bento.
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-admin-border">
          {usage.map((u) => (
            <li key={u.bentoId} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
              <Link
                href={`/bentos/${u.bentoId}`}
                className="font-semibold underline-offset-2 hover:underline"
              >
                @{u.pseudo}
              </Link>
              <span
                className={`rounded-full border-2 border-bento-ink px-2 py-px font-mono text-[9px] uppercase tracking-[0.12em] ${
                  u.published ? 'bg-bento-yellow text-bento-ink' : 'bg-admin-bg text-admin-muted'
                }`}
              >
                {u.published ? 'publié' : 'brouillon'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
