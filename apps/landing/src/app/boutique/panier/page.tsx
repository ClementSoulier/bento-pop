import type { Metadata } from 'next';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { SectionHead } from '@/components/SectionHead';
import { CartView } from '@/components/shop/CartView';

export const metadata: Metadata = {
  title: 'Ton panier',
  robots: { index: false, follow: true },
  alternates: { canonical: '/boutique/panier' },
};

/**
 * Le panier vit dans le navigateur (docs/BOUTIQUE.md, D7) : la page n'est
 * qu'une coque, `CartView` relit les lignes par `/api/boutique/panier`.
 */
export default function CartPage() {
  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1} className="min-h-screen bg-bento-yellow px-5 pt-12 pb-20 md:px-7 md:pt-16">
        <div className="mx-auto max-w-[1180px]">
          <SectionHead as="h1" eyebrow="La boutique" title="Ton panier" align="left" />
          <CartView />
        </div>
      </main>
      <Footer />
    </>
  );
}
