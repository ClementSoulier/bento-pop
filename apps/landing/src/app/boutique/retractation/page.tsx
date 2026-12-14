import type { Metadata } from 'next';
import Link from 'next/link';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { SectionHead } from '@/components/SectionHead';
import { WithdrawalForm } from '@/components/shop/WithdrawalForm';
import { SHOP_LEGAL, WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from '@/content/shop-legal';

export const metadata: Metadata = {
  title: WITHDRAWAL_LINK_LABEL,
  description: 'Se rétracter d’une commande de la boutique Bento Pop, en ligne, dans les 14 jours.',
  alternates: { canonical: WITHDRAWAL_PATH },
  robots: { index: false, follow: true },
};

/**
 * La fonctionnalité de rétractation en ligne (docs/BOUTIQUE.md, D21 ; code de
 * la consommation, L221-21 et D221-5), toujours accessible par le lien
 * « Renoncer au contrat ici » du pied de page.
 */
export default function WithdrawalPage() {
  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1} className="min-h-screen bg-bento-yellow px-5 pt-12 pb-20 md:px-7 md:pt-16">
        <div className="mx-auto grid max-w-[1080px] gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <SectionHead as="h1" eyebrow="Droit de rétractation" title="Renoncer à une commande" align="left" />
            <p className="mb-6 max-w-[60ch] text-[16px] leading-[1.6]">
              Tu as changé d’avis ? Tu as 14 jours après avoir reçu ta commande, ou après l’avoir retirée sur un
              événement, pour y renoncer, sans avoir à te justifier. Remplis ce formulaire : la date et l’heure de ton
              envoi font foi, et un accusé de réception part aussitôt par mail.
            </p>
            <WithdrawalForm />
          </div>
          <aside className="space-y-4 text-[15px] leading-[1.6] lg:pt-[120px]">
            <h2 className="font-display-sm text-[22px] leading-tight">Et ensuite ?</h2>
            <p>
              <strong>Pas encore partie ?</strong> Nous arrêtons la commande : rien à renvoyer.
            </p>
            <p>
              <strong>Déjà reçue ?</strong> Renvoie le ou les articles dans les 14 jours, à tes frais, avec ton numéro de
              commande, à :
            </p>
            <address className="not-italic rounded-[18px] border-[3px] border-bento-ink bg-bento-cream px-4 py-3">
              {SHOP_LEGAL.returnAddress.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
            <p>
              <strong>Le remboursement</strong> arrive dans les 14 jours, sur le moyen de paiement utilisé : les articles,
              et le port payé à la commande. Il peut attendre que l’article nous revienne, ou la preuve de son envoi.
            </p>
            <p className="text-[14px] text-bento-ink/75">
              Tu peux aussi nous écrire à{' '}
              <a href={`mailto:${SHOP_LEGAL.seller.email}`} className="underline">
                {SHOP_LEGAL.seller.email}
              </a>{' '}
              ou nous envoyer le formulaire type des{' '}
              <Link href="/cgv#retractation" className="underline">
                conditions générales de vente
              </Link>
              .
            </p>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
