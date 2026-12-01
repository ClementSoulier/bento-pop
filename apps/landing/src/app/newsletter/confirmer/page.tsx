import type { Metadata } from 'next';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { Eyebrow } from '@/components/Eyebrow';
import {
  NewsletterConfirm,
  NewsletterLinkInvalid,
} from '@/components/newsletter/NewsletterConfirm';
import {
  hashConfirmToken,
  isConfirmLinkValid,
  parseConfirmToken,
} from '@/lib/newsletter/confirmation';
import { SUBSCRIBERS_TABLE } from '@/lib/newsletter/team';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * La page du lien de confirmation de la newsletter (docs/NEWSLETTER.md, D9).
 *
 * L'ouvrir ne confirme rien : les antivirus des messageries ouvrent les liens
 * tout seuls. Elle montre l'adresse et un bouton, et seul ce bouton confirme
 * (`confirmNewsletter`). Un lien inconnu, expiré ou déjà utilisé reçoit le
 * même message, sans adresse.
 */
export const metadata: Metadata = {
  title: 'Confirmer ton inscription à la newsletter',
  robots: { index: false, follow: false },
  // Le jeton est dans l'adresse de la page : il ne part nulle part ailleurs.
  referrer: 'no-referrer',
};

export const dynamic = 'force-dynamic';

type State =
  | { kind: 'pending'; token: string; email: string }
  | { kind: 'invalid' }
  | { kind: 'unavailable' };

async function stateOf(value: unknown): Promise<State> {
  const token = parseConfirmToken(value);
  if (!token) return { kind: 'invalid' };
  const supabase = createAdminClient();
  if (!supabase) return { kind: 'unavailable' };
  const { data, error } = await supabase
    .from(SUBSCRIBERS_TABLE)
    .select('email, confirm_sent_at')
    .eq('confirm_token_hash', hashConfirmToken(token))
    .is('confirmed_at', null)
    .maybeSingle();
  if (error) {
    console.error(
      `[newsletter] page de confirmation, lecture refusée par la base : ${error.code} ${error.message}`,
    );
    return { kind: 'unavailable' };
  }
  if (!data || !isConfirmLinkValid(data.confirm_sent_at)) return { kind: 'invalid' };
  return { kind: 'pending', token, email: data.email };
}

export default async function NewsletterConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const state = await stateOf((await searchParams).t);

  return (
    <>
      <Nav />
      <main
        id="main"
        tabIndex={-1}
        className="min-h-[70vh] bg-bento-yellow px-5 pb-20 pt-12 md:px-7 md:pt-16"
      >
        <div className="mx-auto max-w-[640px]">
          <Eyebrow>La newsletter</Eyebrow>
          <h1 className="font-display mt-4 text-[clamp(36px,5vw,56px)] leading-none text-bento-ink">
            Confirmer ton inscription
          </h1>
          <div className="mt-8 rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-6 text-[16px] leading-[1.6] shadow-stamp">
            {state.kind === 'pending' ? (
              <NewsletterConfirm token={state.token} email={state.email} />
            ) : state.kind === 'invalid' ? (
              <NewsletterLinkInvalid />
            ) : (
              <p>
                La confirmation ne répond pas pour le moment. Recharge cette page dans un moment.
              </p>
            )}
          </div>
        </div>
      </main>
      <Footer newsletter={false} />
    </>
  );
}
