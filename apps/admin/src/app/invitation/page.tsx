import type { Metadata } from 'next';
import Image from 'next/image';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { getAccessState } from '@/lib/auth';
import { signOut } from '@/lib/auth-actions';
import { InvitationForm } from './InvitationForm';

export const metadata: Metadata = {
  title: 'Choisis ton mot de passe',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * L'arrivée d'un lien d'accès (cf. `lib/invitation.ts`). Publique : la personne
 * n'a pas encore de mot de passe. Le jeton est dans le fragment de l'adresse,
 * que seul le navigateur connaît : le formulaire le lit et l'envoie lui-même.
 */
export default async function InvitationPage() {
  const state = await getAccessState();

  return (
    <main className="grid min-h-screen place-items-center bg-admin-bg p-10">
      <div className="admin-card w-full max-w-[460px] p-8">
        <Image src={logo} alt="Bento Pop" priority className="mb-6 w-[120px]" />
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-admin-muted">
          Bento Pop · admin
        </p>
        <h1 className="font-display mb-4 text-[32px] leading-none">Choisis ton mot de passe</h1>
        {state.kind === 'anonymous' ? (
          <InvitationForm />
        ) : (
          // Utiliser le lien ici remplacerait la session ouverte par celle d'un autre compte.
          <>
            <p className="mb-6 text-[14px] leading-[1.55] text-admin-ink-2">
              Ce navigateur est déjà connecté au back-office. Si ce lien est pour toi,
              déconnecte-toi puis ouvre-le à nouveau ; sinon, transmets-le à la bonne personne.
            </p>
            <form action={signOut}>
              <button type="submit" className="admin-btn admin-btn-primary admin-btn-full">
                Se déconnecter
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
