import type { Metadata } from 'next';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { SectionHead } from '@/components/SectionHead';
import { CartButton } from '@/components/shop/CartButton';
import { ProductGrid } from '@/components/shop/ProductCard';
import { ClosedNotice, EmptyShop } from '@/components/shop/ShopChrome';
import { getShopProducts, getShopSettings } from '@/content/shop';
import { SHARE_IMAGE } from '@/lib/seo/share-image';

// Rendu à chaque requête : le stock affiché doit être juste (docs/BOUTIQUE.md, D19).
export const dynamic = 'force-dynamic';

const DESCRIPTION =
  'La boutique officielle Bento Pop : t-shirts, stickers et posters de Popy et de la team. Envoi en France métropolitaine ou retrait sur nos plateaux en convention.';

export const metadata: Metadata = {
  title: 'La boutique',
  description: DESCRIPTION,
  alternates: { canonical: '/boutique' },
  openGraph: {
    title: 'La boutique · Bento Pop',
    description: DESCRIPTION,
    url: '/boutique',
    images: [SHARE_IMAGE],
  },
};

export default async function ShopPage() {
  const [products, settings] = await Promise.all([getShopProducts(), getShopSettings()]);
  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1} className="min-h-screen bg-bento-yellow px-5 pt-12 pb-20 md:px-7 md:pt-16">
        <div className="mx-auto max-w-[1180px]">
          <div className="flex flex-wrap items-start justify-between gap-x-6">
            <SectionHead
              as="h1"
              eyebrow="La boutique"
              title="Le merch Bento Pop"
              description="T-shirts, stickers et posters, préparés par la team. Envoi en France métropolitaine, ou retrait gratuit sur nos plateaux en convention."
              align="left"
            />
            <CartButton className="mb-8" />
          </div>
          {!settings.isOpen && products.length > 0 ? <ClosedNotice /> : null}
          {products.length === 0 ? <EmptyShop /> : <ProductGrid products={products} />}
        </div>
      </main>
      <Footer />
    </>
  );
}
