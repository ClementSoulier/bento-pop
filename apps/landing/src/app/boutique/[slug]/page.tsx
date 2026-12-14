import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { JsonLd } from '@/components/JsonLd';
import { BlogContent } from '@/components/blog/BlogContent';
import { Breadcrumbs } from '@/components/blog/BlogChrome';
import { AddToCart } from '@/components/shop/AddToCart';
import { CartButton } from '@/components/shop/CartButton';
import { ProductGallery } from '@/components/shop/ProductGallery';
import { ClosedNotice, DeliveryInfo } from '@/components/shop/ShopChrome';
import { getPickupEvents, getShopProductBySlug, getShopSettings } from '@/content/shop';
import { blogBreadcrumbSchema } from '@/lib/seo/blog-structured-data';
import { SHARE_IMAGE } from '@/lib/seo/share-image';
import { productSchema } from '@/lib/seo/shop-structured-data';
import { descriptionText, truncate } from '@/lib/shop/catalog';
import { formatEuros } from '@/lib/shop/pricing';

// Rendu à chaque requête : le stock affiché doit être juste (docs/BOUTIQUE.md, D19).
export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getShopProductBySlug(slug);
  if (!product) return { title: 'Article introuvable', robots: { index: false } };
  const description =
    product.seoDescription ||
    truncate(descriptionText(product.description), 160) ||
    `${product.name}, sur la boutique Bento Pop.`;
  const cover = product.images[0];
  return {
    title: `${product.name} · Boutique`,
    description,
    alternates: { canonical: `/boutique/${product.slug}` },
    openGraph: {
      title: `${product.name} · Boutique Bento Pop`,
      description,
      url: `/boutique/${product.slug}`,
      images: [
        cover
          ? {
              url: cover.url,
              width: cover.width,
              height: cover.height,
              alt: cover.alt || product.name,
            }
          : SHARE_IMAGE,
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.name} · Boutique Bento Pop`,
      description,
      ...(cover ? { images: [cover.url] } : {}),
    },
  };
}

export default async function ShopProductPage({ params }: PageProps) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getShopProductBySlug(slug), getShopSettings()]);
  if (!product) notFound();
  const pickups = await getPickupEvents(settings.pickupCutoffDays);
  const hasDescription = (product.description.content ?? []).length > 0;

  return (
    <>
      <JsonLd
        data={[
          productSchema(product),
          blogBreadcrumbSchema([
            { name: 'Accueil', path: '/' },
            { name: 'Boutique', path: '/boutique' },
            { name: product.name, path: `/boutique/${product.slug}` },
          ]),
        ]}
      />
      <Nav />
      <main id="main" tabIndex={-1} className="min-h-screen bg-bento-yellow px-5 pt-12 pb-20 md:px-7 md:pt-16">
        <div className="mx-auto max-w-[1180px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <Breadcrumbs items={[{ href: '/', label: 'Accueil' }, { href: '/boutique', label: 'Boutique' }, { label: product.name }]} />
            <CartButton />
          </div>
          {!settings.isOpen ? <ClosedNotice /> : null}
          <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-2">
            <ProductGallery images={product.images} name={product.name} />
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-[clamp(34px,4.5vw,56px)] leading-[1.02] text-bento-ink">{product.name}</h1>
                <p className="mt-3 font-display text-[30px] leading-none text-bento-ink">
                  {formatEuros(product.priceCents)}
                  <span className="ml-2 align-middle font-mono text-[12px] uppercase tracking-[0.12em] text-bento-ink/70">TTC</span>
                </p>
              </div>
              <AddToCart variants={product.variants} productName={product.name} />
              <DeliveryInfo settings={settings} pickups={pickups} />
            </div>
          </div>
          {hasDescription ? (
            <section className="mx-auto mt-14 max-w-[760px]" aria-labelledby="description-titre">
              <h2 id="description-titre" className="font-display text-[clamp(26px,3vw,34px)] text-bento-ink">
                Le détail
              </h2>
              <BlogContent doc={product.description} />
            </section>
          ) : null}
        </div>
      </main>
      <Footer />
    </>
  );
}
