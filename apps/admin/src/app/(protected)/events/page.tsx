import { PageShell } from '@/components/AppShell/PageShell';
import { EventsClient } from './EventsClient';
import { loadEvents } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { events } = await loadEvents();

  return (
    <PageShell
      crumbs={`Agenda · ${events.length} fiche${events.length > 1 ? 's' : ''}`}
      title="Événements"
    >
      <EventsClient events={events} />
    </PageShell>
  );
}
