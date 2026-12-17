import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { BentoPageShell } from '@/components/bento/BentoPageShell';
import { StoreBadges } from '@/components/StoreBadges';
import { StampLink } from '@/components/StampButton';
import { appWebUrl } from '@/lib/bento/app-web';
import { popyImage } from '@/lib/bento/popy';
import { storeChoice } from '@/lib/vignette/page';

/**
 * L'adresse du score partagé, `bento-pop.com/quiz`, chantier 58 (D11 de
 * `docs/UX-58-LES-QUIZ.md`) : qui la reçoit joue le même quiz, dans l'app ou dans
 * son navigateur.
 *
 * Elle ne lit pas la base, et ne montre aucun score : le message les dit déjà.
 * Rendue à chaque visite, pour proposer le bon store. Hors des moteurs de recherche
 * et des liens que l'app ouvre tant que les quiz ne sont pas allumés (§11).
 */

export const metadata: Metadata = {
  title: 'Le quiz du jour',
  description:
    'Huit questions de pop culture chaque jour, les mêmes pour tout le monde. Deux minutes, dans l’app Mon Bento Pop ou dans ton navigateur.',
  robots: { index: false, follow: false },
};

export default async function QuizPage() {
  const stores = storeChoice((await headers()).get('user-agent'));
  const appUrl = appWebUrl();
  const popy = popyImage('content');

  return (
    <BentoPageShell>
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center pt-4 text-center">
        <Image src={popy} alt="" priority className="h-auto w-[132px] -rotate-3" />
        <h1 className="mt-6 font-display text-[clamp(30px,9vw,52px)] text-bento-ink">
          Le quiz du jour
        </h1>
        <p className="mt-4 max-w-[420px] text-balance text-[17px] leading-[1.5] text-bento-ink">
          Huit questions de pop culture, les mêmes pour tout le monde. Deux minutes, et tu sais qui
          de vous deux s’y connaît le mieux.
        </p>
        {appUrl ? (
          <div className="mt-8 flex flex-col items-center gap-3">
            <StampLink href={`${appUrl}/quiz`} variant="primary" size="lg">
              Jouer maintenant
            </StampLink>
            <p className="text-[15px] leading-[1.5] text-bento-ink/80">
              Dans ton navigateur, sans rien installer.
            </p>
          </div>
        ) : null}
        <section
          aria-labelledby="dans-l-app"
          className="mt-10 w-full rounded-[24px] border-[4px] border-bento-ink bg-bento-cream px-5 py-6 shadow-stamp"
        >
          <h2 id="dans-l-app" className="text-[18px] font-bold leading-[1.35] text-bento-ink">
            Ou dans l’app Mon Bento Pop
          </h2>
          <p className="mx-auto mb-4 mt-2 max-w-[400px] text-[15px] leading-[1.5] text-bento-ink">
            Un quiz chaque jour, des thèmes à ton niveau, et ton bento pop culture à composer.
          </p>
          <div className="flex justify-center">
            <StoreBadges stores={stores} />
          </div>
        </section>
      </div>
    </BentoPageShell>
  );
}
