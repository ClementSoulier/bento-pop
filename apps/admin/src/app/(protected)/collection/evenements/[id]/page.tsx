import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { loadCodesEnabled } from '@/lib/codes';
import { CollectionNotMigrated, loadCollectionEnabled } from '@/lib/collection';
import {
  FairsNotMigrated,
  agendaChoices,
  fairPhase,
  fairWarnings,
  fairDays,
  loadFair,
  standLink,
  type AgendaRow,
} from '@/lib/fairs';
import { createMobileClient } from '@/lib/supabase/mobile';
import { createServerClient } from '@/lib/supabase/server';
import { loadCards, type FairCard } from '@/lib/fair-cards';
import { CollectionTabs } from '../../CollectionTabs';
import { NotConfigured } from '../../Notices';
import { FairsNotReady } from '../NotReady';
import { CardsCard } from './CardsCard';
import { FairSheet } from './FairSheet';
import { StandCard } from './StandCard';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** L'agenda du site, pour remplir la fiche. Illisible, la fiche se tape à la main. */
async function loadAgenda(): Promise<AgendaRow[]> {
  const site = await createServerClient();
  const { data, error } = await site
    .from('landing_events')
    .select('id, date, title, place, stand')
    .order('date', { ascending: false })
    .limit(200);
  return error ? [] : ((data ?? []) as AgendaRow[]);
}

/** Un salon, chantier 46 (§6) : l'écran du stand, la fiche, les stocks et le suivi. */
export default async function FairPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · événements" title="Salon">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const now = new Date();
  let data;
  try {
    const [fair, collectionOn, codesOn, agenda] = await Promise.all([
      loadFair(mobile, id, now),
      loadCollectionEnabled(mobile),
      loadCodesEnabled(mobile),
      loadAgenda(),
    ]);
    data = { fair, collectionOn, codesOn, agenda };
  } catch (error) {
    if (!(error instanceof FairsNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · événements" title="Salon">
        <CollectionTabs />
        <FairsNotReady />
      </PageShell>
    );
  }
  const { fair, collectionOn, codesOn, agenda } = data;
  if (!fair) notFound();

  const { sheet } = fair;
  const cards: Record<string, FairCard[]> = Object.fromEntries(
    await Promise.all(
      fair.legendaries.flatMap((l) =>
        l.lotId ? [loadCards(mobile, l.lotId).then((list) => [l.id, list] as const)] : [],
      ),
    ),
  );
  const warnings = fairWarnings({
    collectionOn,
    codesOn,
    released: fair.released,
    statusLabel: fair.statusLabel,
    legendaries: fair.legendaries,
    openDays: sheet ? fairDays(sheet.startsOn, sheet.endsOn) : [],
  });
  const site = process.env.LANDING_URL || 'https://bento-pop.com';

  return (
    <PageShell
      crumbs={`Mobile · événements · ${fair.seriesName}`}
      title={sheet?.name ?? fair.seriesName}
      actions={
        <>
          <Link href={`/collection/series/${fair.seriesId}`} className="admin-btn admin-btn-sm">
            La série
          </Link>
          <Link href="/collection/evenements" className="admin-btn admin-btn-sm">
            Tous les événements
          </Link>
        </>
      }
    >
      <CollectionTabs />
      <div className="flex flex-col gap-6">
        {sheet && fairPhase(sheet, now) !== 'after' && warnings.length > 0 ? (
          <div
            role="alert"
            className="admin-card border-bento-orange bg-admin-yellow-soft px-4 py-3 text-[13px]"
          >
            <p className="font-semibold">Avant le salon :</p>
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {sheet ? (
          <StandCard
            seriesId={fair.seriesId}
            name={sheet.name}
            state={sheet.standState}
            link={standLink(site, sheet.standKey)}
            legendaries={fair.legendaries}
            today={now.toISOString()}
            live={fairPhase(sheet, now) === 'during'}
          />
        ) : null}
        <FairSheet fair={fair} agenda={agendaChoices(agenda)} />
        {sheet && fair.legendaries.some((l) => l.cards > 0) ? (
          <CardsCard
            seriesId={fair.seriesId}
            legendaries={fair.legendaries.filter((l) => l.cards > 0)}
            cards={cards}
          />
        ) : null}
      </div>
    </PageShell>
  );
}
