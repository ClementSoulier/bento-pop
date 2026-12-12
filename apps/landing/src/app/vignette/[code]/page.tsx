import type { CSSProperties, ReactNode } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { vignetteHTML } from '@bento-pop/ui/vignette';
import '@bento-pop/ui/vignette.css';
import { BentoPageShell } from '@/components/bento/BentoPageShell';
import { StampLink } from '@/components/StampButton';
import { CopyCodeButton } from '@/components/vignette/CopyCodeButton';
import { fredokaSemiCondensed } from '@/components/vignette/font';
import { popyImage } from '@/lib/bento/popy';
import { APP_STORE_URL, IOS_APP_ID, PLAY_STORE_URL } from '@/lib/bento/stores';
import { pageCode, storeChoice } from '@/lib/vignette/page';
import styles from './page.module.css';

/**
 * La page d'une vignette, `bento-pop.com/vignette/<code>`, chantier 48 (w03,
 * §7 de `docs/UX-48-WEB.md`) : ce que voit qui scanne le QR d'une carte ou
 * suit le lien d'une vidéo sans avoir l'app (2.5). Avec l'app, le lien
 * l'ouvre directement, dès le chantier 49 sur iPhone.
 *
 * Elle ne lit pas la base (D1) : un dos anonyme, « Une vignette t'attend »,
 * les trois étapes et le code en grand. Rendue à chaque visite, pour lire
 * le téléphone dans l'agent du navigateur (le store à proposer) ; sans base,
 * ça ne coûte rien. Jamais indexée.
 */

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  if (!pageCode(code))
    return { title: 'Vignette introuvable', robots: { index: false, follow: false } };
  return {
    // Jamais le code dans le titre ni l'aperçu : un lien partagé ne le
    // montre qu'à qui l'ouvre.
    title: 'Une vignette t’attend',
    description:
      'Une vignette à garder dans l’app Mon Bento Pop : installe l’app, garde ton compte et saisis le code.',
    robots: { index: false, follow: false },
    // La bannière de Safari ouvre l'app sans adresse : la 2.0.0 ne connaît
    // pas encore `/vignette/…` (D11).
    other: { 'apple-itunes-app': `app-id=${IOS_APP_ID}` },
  };
}

/** Le dos d'une vignette anonyme (D1) : ni série ni rareté, le logo. */
function anonymousBackHTML(): string {
  return vignetteHTML(
    {
      kind: 'popy',
      mood: 'content',
      name: 'Une vignette',
      series: 'Mon Bento Pop',
      rarity: 'courante',
      tint: 'yolk',
    },
    {
      side: 'dos',
      width: 150,
      hidden: true,
      static: true,
      popySrc: () => popyImage('content').src,
      logoSrc: logo.src,
    },
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3">
      <span
        aria-hidden
        className="flex h-9 w-9 items-center justify-center rounded-full bg-bento-ink text-[16px] font-extrabold text-bento-yellow"
      >
        {number}
      </span>
      <div className="min-w-0 pt-1">
        <h2 className="text-[19px] font-extrabold leading-[1.2] text-bento-ink">
          <span className="sr-only">{`Étape ${number} : `}</span>
          {title}
        </h2>
        <div className="mt-2 text-[16px] leading-[1.45] text-bento-ink">{children}</div>
      </div>
    </li>
  );
}

export default async function VignettePage({ params }: PageProps) {
  const { code: raw } = await params;
  const code = pageCode(raw);
  if (!code) notFound();
  const stores = storeChoice((await headers()).get('user-agent'));

  return (
    <BentoPageShell>
      <div className="mx-auto w-full max-w-[560px]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <div
            aria-hidden
            className={`${fredokaSemiCondensed.variable} mbp-scope ${styles.back}`}
            dangerouslySetInnerHTML={{ __html: anonymousBackHTML() }}
          />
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
            <div className="flex flex-wrap gap-2.5">
              {stores !== 'android' ? (
                <StampLink
                  href={APP_STORE_URL}
                  variant="primary"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Sur l&apos;App Store
                </StampLink>
              ) : null}
              {stores !== 'ios' ? (
                <StampLink href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
                  Sur Google Play
                </StampLink>
              ) : null}
            </div>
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
