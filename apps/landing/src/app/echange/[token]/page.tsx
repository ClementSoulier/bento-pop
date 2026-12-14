import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { tradeTokenFromLink } from '@bento-pop/supabase-mobile/bento';
import { BentoPageShell } from '@/components/bento/BentoPageShell';
import { StampLink } from '@/components/StampButton';
import { StoreBadges } from '@/components/StoreBadges';
import { AnonymousBack, Step } from '@/components/vignette/AppInvite';
import { IOS_APP_ID, tradeDeepLink } from '@/lib/bento/stores';
import { storeChoice } from '@/lib/vignette/page';

/**
 * La page d'un échange en vrai, `bento-pop.com/echange/<jeton>`, chantier 47
 * (§5 de `docs/UX-47-ECHANGE.md`) : ce que voit qui lit le QR d'un ami sans
 * avoir l'app. Avec l'app, le lien l'ouvre directement.
 *
 * Elle ne lit pas la base, comme la page d'une vignette : elle ne dit ni qui
 * propose, ni quoi. Le code ne vaut que deux minutes, moins que le temps
 * d'installer l'app : elle fait demander un nouveau code plutôt que garder
 * celui-ci. Jamais indexée.
 */

type PageProps = { params: Promise<{ token: string }> };

const TITLE = 'Un échange t’attend';

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const robots = { index: false, follow: false };
  if (!tradeTokenFromLink(token)) return { title: 'Échange introuvable', robots };
  return {
    title: TITLE,
    description:
      'Un double contre un double, face à face, dans l’app Mon Bento Pop : installe l’app et garde ton compte.',
    robots,
    // Sans adresse, comme la page d'une vignette : « Ouvrir » mène à l'app,
    // et le QR se relit d'elle.
    other: { 'apple-itunes-app': `app-id=${IOS_APP_ID}` },
  };
}

export default async function TradePage({ params }: PageProps) {
  const token = tradeTokenFromLink((await params).token);
  if (!token) notFound();
  const stores = storeChoice((await headers()).get('user-agent'));

  return (
    <BentoPageShell>
      <div className="mx-auto w-full max-w-[560px]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <AnonymousBack />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(26px,8vw,44px)] text-bento-ink">{TITLE}</h1>
            <p className="mt-3 text-[16px] leading-[1.45] text-bento-ink">
              Un double contre un double, face à face, dans l’app Mon Bento Pop.
            </p>
          </div>
        </div>

        {/* Un navigateur intégré n'honore pas toujours le lien : qui a déjà
            l'app peut arriver ici, les deux minutes déjà entamées. */}
        {stores !== 'both' ? (
          <div className="mt-6">
            <StampLink href={tradeDeepLink(token)} variant="primary" size="lg">
              {'J’ai l’app\u00a0: ouvrir'}
            </StampLink>
          </div>
        ) : null}

        <p className="mt-6 rounded-[20px] border-[3px] border-bento-ink bg-bento-cream px-5 py-4 text-[15px] font-semibold leading-[1.45] text-bento-ink">
          {
            'Ce code ne marche que deux minutes. Pas encore l’app\u00a0? Suis ces étapes, puis demande qu’on te montre un nouveau code.'
          }
        </p>

        <ol className="mt-8 flex flex-col gap-7">
          <Step number={1} title="Installe Mon Bento Pop">
            <StoreBadges stores={stores} />
          </Step>
          <Step number={2} title="Garde ton compte">
            <p>Un pseudo et une adresse : ta collection te suit, même sur un autre téléphone.</p>
          </Step>
          <Step number={3} title="Lis un nouveau code">
            <p>
              {
                'Dès que tu as une vignette en double, lis le code avec ton appareil photo\u00a0: l’app s’ouvre sur l’échange.'
              }
            </p>
          </Step>
        </ol>
      </div>
    </BentoPageShell>
  );
}
