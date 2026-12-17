import { PageShell } from '@/components/AppShell/PageShell';
import { NewsletterTabs } from '@/components/newsletter/NewsletterTabs';
import { createServerClient } from '@/lib/supabase/server';
import { NewsletterClient } from './NewsletterClient';
import { loadNewsletter } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function NewsletterPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { rows, error, pending, lastMonth } = await loadNewsletter(await createServerClient());
  return (
    <PageShell
      crumbs={`Landing · ${rows.length} inscrit${rows.length > 1 ? 's' : ''}`}
      title="Newsletter"
    >
      <NewsletterTabs active="inscrits" />
      {error ? (
        <div className="admin-card mb-5 border-l-4 border-l-bento-red p-4 text-[13px]">
          La liste n’a pas pu être lue en entier : {error}
        </div>
      ) : null}
      <NewsletterClient rows={rows} lastMonth={lastMonth} pending={pending} />
    </PageShell>
  );
}
