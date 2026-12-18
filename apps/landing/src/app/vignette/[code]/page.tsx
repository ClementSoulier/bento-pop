import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { BentoPageShell } from '@/components/bento/BentoPageShell';
import { StoreBadges } from '@/components/StoreBadges';
import { AnonymousBack, Step } from '@/components/vignette/AppInvite';
import { CopyCodeButton } from '@/components/vignette/CopyCodeButton';
import { appVignetteLink, smartAppBanner } from '@/lib/bento/stores';
import { pageCode, storeChoice } from '@/lib/vignette/page';
import styles from './page.module.css';

/**
 * La page d'une vignette, `bento-pop.com/vignette/<code>`, chantier 48 (w03,
 * §7 de `docs/UX-48-WEB.md`) : ce que voit qui scanne le QR d'une carte ou
 * suit le lien d'une vidéo sans avoir l'app (2.5). Avec l'app, le lien
 * l'ouvre directement ; « Ouvrir dans l'app » et la bannière de Safari
 * rattrapent les navigateurs intégrés, qui gardent les liens (chantier 49).
 *
 * Elle ne lit pas la base (D1) : un dos anonyme, « Une vignette t'attend »,
 * les trois étapes et le code en grand. Rendue à chaque visite, pour lire
 * le téléphone dans l'agent du navigateur (le store à proposer) ; sans base,
 * ça ne coûte rien. Jamais indexée.
 */

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com';

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code: raw } = await params;
  const code = pageCode(raw);
  if (!code) return { title: 'Vignette introuvable', robots: { index: false, follow: false } };
  return {
    // Jamais le code dans le titre ni l'aperçu : un lien partagé ne le
    // montre qu'à qui l'ouvre.
    title: 'Une vignette t’attend',
    description:
      'Une vignette à garder dans l’app Mon Bento Pop : installe l’app, garde ton compte et saisis le code.',
    robots: { index: false, follow: false },
    // La bannière de Safari ouvre l'app sur ce code.
    other: { 'apple-itunes-app': smartAppBanner(`${SITE_URL}/vignette/${code.code}`) },
  };
}

export default async function VignettePage({ params }: PageProps) {
  const { code: raw } = await params;
  const code = pageCode(raw);
  if (!code) notFound();
  const stores = storeChoice((await headers()).get('user-agent'));

  return (
    <BentoPageShell appLink={appVignetteLink(code.code)}>
      <div className="mx-auto w-full max-w-[560px]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <AnonymousBack />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(26px,8vw,44px)] text-bento-ink">
              Une vignette t’attend
            </h1>
            <p className="mt-3 text-[16px] leading-[1.45] text-bento-ink">
              Une vignette à garder dans l’app Mon Bento Pop.
            </p>
          </div>
        </div>

        <p className="mt-6 rounded-[20px] border-[3px] border-bento-ink bg-bento-cream px-5 py-4 text-[15px] font-semibold leading-[1.45] text-bento-ink">
          Garde ce code : le lien ne survit pas à l’installation de l’app. Il marche une seule fois.
        </p>

        <ol className="mt-8 flex flex-col gap-7">
          <Step number={1} title="Installe Mon Bento Pop">
            <StoreBadges stores={stores} />
          </Step>
          <Step number={2} title="Garde ton compte">
            <p>Un pseudo et une adresse : ta collection te suit, même sur un autre téléphone.</p>
          </Step>
          <Step number={3} title="Saisis ce code">
            <p>{'Dans l’app\u00a0: Collection, puis «\u00a0J’ai un code\u00a0».'}</p>
            <div className="mt-4 rounded-[24px] border-[4px] border-bento-ink bg-bento-cream p-5 shadow-stamp">
              <p className="font-display-sm text-[12px] tracking-[0.14em] text-bento-ink/70">
                Ton code
              </p>
              <p
                data-code
                className={`mt-2 font-body font-bold leading-none tracking-[0.12em] text-bento-ink ${styles.code}`}
                style={{ '--signes': code.display.length } as CSSProperties}
              >
                <span aria-hidden>{code.display}</span>
                <span className="sr-only">{code.spoken}</span>
              </p>
              <CopyCodeButton code={code.code} />
            </div>
          </Step>
        </ol>
      </div>
    </BentoPageShell>
  );
}
