import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { printHTML } from '@bento-pop/ui/vignette';
import { popySrc } from '@/components/popy';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { CARDS_NOT_READY, loadPrintDeck, type PrintDeck } from '@/lib/fair-cards';
import { openCardVault } from '@/lib/fair-vault';
import { loadFair } from '@/lib/fairs';
import { createMobileClient } from '@/lib/supabase/mobile';
import { PrintButton } from './PrintButton';
import styles from './page.module.css';

/**
 * Les cartes d'une légendaire au gabarit exact, chantier 46 (§6.1, E1) : une
 * page de 69 × 94 mm par face, recto puis verso, que Chrome enregistre en
 * PDF. Hors du gabarit du back-office, pour ne rien imprimer d'autre.
 *
 * Elle montre des codes en clair : chaque ouverture va au journal.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Cartes à imprimer', robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PageProps = {
  params: Promise<{ serie: string; vignette: string }>;
  searchParams: Promise<{ essai?: string }>;
};

export default async function CardsPrintPage({ params, searchParams }: PageProps) {
  const admin = await requireAdmin();
  const { serie, vignette } = await params;
  if (!UUID.test(serie) || !UUID.test(vignette)) notFound();
  const mobile = createMobileClient();
  const fair = mobile ? await loadFair(mobile, serie) : null;
  const legendary = fair?.legendaries.find((l) => l.id === vignette);
  if (!mobile || !fair?.sheet || !legendary) notFound();

  const vault = openCardVault();
  let deck: PrintDeck;
  try {
    deck = vault
      ? await loadPrintDeck(mobile, vault, legendary, fair.sheet)
      : { ok: false, error: CARDS_NOT_READY };
  } catch (error) {
    deck = {
      ok: false,
      error: error instanceof Error ? error.message : 'Le coffre ne répond pas.',
    };
  }
  if (!deck.ok) {
    return (
      <main className={styles.screen}>
        <h1 className="text-[20px] font-semibold">Les cartes de « {legendary.name} »</h1>
        <p role="alert" className="text-[14px] text-bento-red">
          {deck.error}
        </p>
      </main>
    );
  }

  const trial = (await searchParams).essai !== undefined;
  const cards = trial ? deck.cards.slice(0, 1) : deck.cards;
  await logAdminAction(admin, {
    action: 'collection.cartes_ouvertes',
    target: legendary.name,
    details: { serie, lot: legendary.lotId, cartes: cards.length, essai: trial },
  });

  const face = (v: (typeof cards)[number]['front'], side: 'recto' | 'code') => (
    <div
      className={styles.sheet}
      dangerouslySetInnerHTML={{
        __html: printHTML(v, { side, popySrc, logoSrc: logo.src, guides: true }),
      }}
    />
  );
  return (
    <>
      <header className={styles.screen}>
        <h1 className="text-[20px] font-semibold">
          {cards.length} carte{cards.length > 1 ? 's' : ''} de « {legendary.name} »,{' '}
          {fair.sheet.name}
        </h1>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-[14px]">
          <li>Dans Chrome, ouvre l’impression, puis « Enregistrer au format PDF ».</li>
          <li>
            Le PDF doit faire {cards.length * 2} pages de 69 × 94 mm, recto puis verso, sans marge
            ni en-tête. Les traits rouges et bleus ne s’impriment pas.
          </li>
          <li>
            Avant le tirage, imprime une seule carte à 100 % et vise-la avec un téléphone : la page
            de Bento Pop doit s’ouvrir. Avant son jour, la carte ne donne encore rien.
          </li>
        </ol>
        {deck.left > 0 ? (
          <p className="text-[13px] text-admin-muted">
            {deck.left > 1
              ? `${deck.left} cartes coupées ou déjà utilisées ne sont pas là.`
              : 'Une carte coupée ou déjà utilisée n’est pas là.'}
          </p>
        ) : null}
        <p className="text-[13px] text-admin-muted">
          Ces pages portent les codes en clair : le PDF ne va qu’à l’imprimeur.
        </p>
        <div className="flex flex-wrap gap-2">
          <PrintButton />
          <a href={trial ? '?' : '?essai'} className="admin-btn admin-btn-sm">
            {trial ? `Toutes les cartes (${deck.cards.length})` : 'Une seule, pour un essai'}
          </a>
        </div>
      </header>
      <main className={`mbp-scope ${styles.deck}`}>
        {cards.map((c) => (
          <section key={c.serial} aria-label={`Carte n° ${c.serial}`} className={styles.card}>
            {face(c.front, 'recto')}
            {face(c.back, 'code')}
          </section>
        ))}
      </main>
    </>
  );
}
