import popyGene from '@bento-pop/brand/assets/mascot/popy-gene.png';
import { BentoIcon } from '@/components/icons';
import { SectionHead } from '@/components/SectionHead';
import { StampLink } from '@/components/StampButton';
import { appWebUrl } from '@/lib/bento/app-web';
import { FloatingPopy } from '@/sections/Hero/FloatingPopy';
import { formatPublishedDate } from '@/lib/episodes';
import { getGuestShorts, GUEST_SHORTS_PLAYLIST_URL } from '@/lib/shorts/source';
import { InvitesSlider } from './InvitesSlider';

/**
 * Slider des shorts « Mon Bento Pop » : chaque invité compose son bento.
 * Alimenté par la playlist YouTube, sans saisie dans le BO. Si le flux est
 * injoignable et qu'aucune copie n'est en cache, la section disparaît.
 *
 * « Compose le tien » mène à l'app web (chantier 51), quand elle est annoncée.
 */
export async function Invites() {
  const shorts = await getGuestShorts();
  if (shorts.length === 0) return null;
  const appUrl = appWebUrl();

  return (
    <section
      id="invites"
      aria-labelledby="invites-titre"
      className="relative overflow-hidden border-t-[5px] border-bento-ink bg-bento-ink py-[90px]"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(var(--bento-yellow) 1.5px, transparent 1.5px)',
          backgroundSize: '28px 28px',
        }}
      />
      {/* Masqué sur téléphone : il recouvrirait le surtitre. */}
      <div className="hidden md:block">
        <FloatingPopy
          config={{
            id: 'invites',
            mascotPath: popyGene.src,
            size: 84,
            rotation: 10,
            delaySeconds: -1,
            position: { top: '64px', right: '6%' },
          }}
        />
      </div>
      <div className="relative mx-auto max-w-[1320px] px-7">
        <SectionHead
          eyebrow="Shorts · Nos invités"
          tone="dark"
          className="mb-12"
          title={
            <span id="invites-titre">
              Le Bento Pop de nos{' '}
              <span className="inline-block -rotate-2 text-bento-yellow">invités</span>
            </span>
          }
          description="Chaque invité compose son bento pop culture en direct. Lance un short, découvre ce qu'il a mis dans sa boîte."
        />
        {appUrl ? (
          <div className="-mt-6 mb-12 flex flex-col items-center gap-3 text-center">
            <StampLink
              href={`${appUrl}/`}
              variant="primary"
              size="lg"
              iconLeft={<BentoIcon width={18} height={18} />}
            >
              Compose le tien
            </StampLink>
            <p className="text-[15px] leading-[1.5] text-bento-cream/85">
              Dans ton navigateur, sans rien installer.
            </p>
          </div>
        ) : null}
      </div>
      <InvitesSlider
        shorts={shorts.map((s) => ({ ...s, dateLabel: formatPublishedDate(s.publishedAt) }))}
        playlistUrl={GUEST_SHORTS_PLAYLIST_URL}
      />
    </section>
  );
}
