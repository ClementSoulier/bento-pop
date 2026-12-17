import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { freshPreview } from '@/lib/mcp/approve';
import { when } from '@/lib/mcp/format';
import { loadRequest, requestState, type RequestState } from '@/lib/mcp/requests';
import type { Preview } from '@/lib/mcp/tool';
import { Answer } from './Answer';

export const metadata: Metadata = { title: 'Demande de Claude' };

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const CLOSED: Record<Exclude<RequestState, 'pending'>, string> = {
  running:
    'Geste commencé, sans réponse pour l’instant. S’il reste ainsi, vérifie avant de le redemander.',
  done: 'C’est fait.',
  refused: 'Demande refusée. Rien n’a été fait.',
  failed: 'Le geste a échoué.',
  expired: 'Cette demande a expiré. Redemande le geste à Claude.',
};

/**
 * Un geste préparé par Claude, que seule la personne qui l'a demandé valide d'un clic
 * (chantier 66, §4). Ce qui s'affiche est relu en base à l'ouverture de la page.
 */
export default async function ClaudeRequestPage({ params }: Props) {
  const session = await requireAdmin();
  const { id } = await params;
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const request = valid ? await loadRequest(id, session.userId) : null;

  if (!request) {
    return (
      <PageShell crumbs="Accès Claude" title="Demande inconnue">
        <div className="admin-card max-w-[560px] p-5 text-[14px]">
          Cette demande n’existe pas, ou elle vient d’un autre compte que le tien.{' '}
          <Link className="underline" href="/acces-claude">
            Voir tes demandes
          </Link>
        </div>
      </PageShell>
    );
  }

  const state = requestState(request);
  const fresh = state === 'pending' ? await freshPreview(request, session) : null;
  // Une demande réglée n'a plus que son titre : ses valeurs sont effacées.
  const {
    title = request.title,
    lines = [],
    warning,
  }: Partial<Preview> = fresh?.ok === true
    ? fresh.preview
    : (request.preview as unknown as Partial<Preview>);

  return (
    <PageShell crumbs={`Accès Claude · ${when(request.created_at)}`} title="Demande de Claude">
      <div className="max-w-[560px] space-y-4">
        {/* Le titre reste dans la page : la barre du haut coupe les plus longs. */}
        <h2 className="break-words text-[20px] font-bold leading-tight">{title}</h2>
        {lines.length > 0 ? (
          <dl className="admin-card grid grid-cols-[minmax(90px,auto)_1fr] gap-x-4 gap-y-2.5 p-5 text-[14px]">
            {lines.map(([label, value], i) => (
              <div key={i} className="contents">
                <dt className="text-admin-muted">{label}</dt>
                <dd className="min-w-0 whitespace-pre-line break-words font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <Answer
          id={request.id}
          action={title}
          warning={warning}
          closed={
            state !== 'pending' ? (
              <div className="admin-card p-5 text-[14px]">
                <p className="font-semibold">{CLOSED[state]}</p>
                {request.result ? (
                  <p className="mt-1 whitespace-pre-line">{request.result}</p>
                ) : null}
              </div>
            ) : fresh && !fresh.ok ? (
              <div
                role="alert"
                className="admin-card border-l-4 border-l-bento-red p-4 text-[14px]"
              >
                Ce geste n’est plus possible : {fresh.error}
              </div>
            ) : null
          }
        />
        <Link href="/acces-claude" className="inline-block text-[13px] text-admin-muted underline">
          Accès Claude
        </Link>
      </div>
    </PageShell>
  );
}
