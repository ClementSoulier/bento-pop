import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { getAccessState } from '@/lib/auth';
import { signOut } from '@/lib/auth-actions';
import { safeNextPath } from '@/lib/next-path';
import { MfaForm } from './MfaForm';

export const metadata: Metadata = {
  title: 'Double authentification',
};

export const dynamic = 'force-dynamic';

type Props = {
  searchParams: Promise<{ next?: string }>;
};

/**
 * La double authentification, obligatoire pour tout compte d'équipe (cf.
 * `lib/access.ts`) : la première fois, on enregistre une appli
 * d'authentification ; ensuite, on saisit son code à chaque connexion.
 */
export default async function SecurityPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const destination = safeNextPath(next);
  const state = await getAccessState();
  if (state.kind === 'anonymous') redirect('/login');
  if (state.kind === 'denied') redirect('/acces-refuse');
  if (state.kind === 'admin') redirect(destination);

  return (
    <main className="grid min-h-screen place-items-center bg-admin-bg p-10">
      <div className="admin-card w-full max-w-[460px] p-8">
        <Image src={logo} alt="Bento Pop" priority className="mb-6 w-[120px]" />
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-admin-muted">
          Bento Pop · admin
        </p>
        <h1 className="font-display mb-4 text-[32px] leading-none">
          {state.step === 'enroll' ? 'Protège ton compte' : 'Code de vérification'}
        </h1>
        <MfaForm step={state.step} email={state.email} next={destination} />
        <form action={signOut} className="mt-6">
          <button type="submit" className="admin-btn admin-btn-ghost admin-btn-full">
            Se déconnecter
          </button>
        </form>
      </div>
    </main>
  );
}
