import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { StandScreen } from '@/components/stand/StandScreen';
import { readStand } from '@/lib/stand/read';

/**
 * L'écran du stand d'un salon, `bento-pop.com/stand/<clé>`, chantier 46
 * (e04, §5 de `docs/UX-46-EVENEMENTS.md`) : une télé ou une tablette en
 * portrait, en plein écran, qui donne la légendaire du jour par un QR
 * tournant. Le lien est secret et se copie au back-office.
 *
 * Sans menu ni pied de page : personne n'y touche. Jamais indexée.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'L’écran du stand',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#f2a82a' };

export default async function StandPage({ params }: { params: Promise<{ cle: string }> }) {
  const { cle } = await params;
  const read = await readStand(cle);
  if (read.kind === 'unknown') notFound();
  return <StandScreen standKey={cle} initial={read.kind === 'found' ? read.view : null} />;
}
