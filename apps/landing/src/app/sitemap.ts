import type { MetadataRoute } from 'next';
import { getPodcastEpisodes, getShowEpisodes } from '@/content/episodes';
import { getBlogCategoriesInUse, getBlogPosts } from '@/content/blog';
import { getShopProducts } from '@/content/shop';
import { bentoPath } from '@/lib/bento/metadata';
import { listFeaturedPseudos } from '@/lib/bento/queries';
import { SHOP_LEGAL } from '@/content/shop-legal';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com';
  const now = new Date();

  const [shows, podcasts, featuredBentos, posts, categories, products] = await Promise.all([
    getShowEpisodes(),
    getPodcastEpisodes(),
    listFeaturedPseudos(),
    getBlogPosts(),
    getBlogCategoriesInUse(),
    getShopProducts(),
  ]);

  /**
   * Seuls les bentos mis en avant par l'équipe entrent au sitemap.
   *
   * Les autres sont servis en `noindex` (cf. spec §8) : les lister ici
   * enverrait un signal contradictoire aux moteurs, qui les exploreraient
   * pour découvrir qu'ils ne doivent pas les indexer. Priorité modérée :
   * ce sont des pages de partage, pas le cœur éditorial du site.
   *
   * Une entrée par **bento** depuis le chantier 16, et non par personne : le
   * principal sort à `/u/<pseudo>`, les autres à `/u/<pseudo>/<slug>`.
   * `listFeaturedPseudos` dédoublonne déjà par adresse, faute de quoi deux
   * bentos mis en avant d'un même compte produisaient deux fois la même URL.
   */
  const bentoUrls: MetadataRoute.Sitemap = featuredBentos.map((bento) => ({
    url: `${base}${bentoPath(bento.pseudo, bento.isPrimary ? null : bento.slug)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.5,
  }));

  const showUrls: MetadataRoute.Sitemap = shows.map((e) => ({
    url: `${base}/emissions/${e.slug}`,
    lastModified: e.publishedAt ? new Date(e.publishedAt) : now,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  const podcastUrls: MetadataRoute.Sitemap = podcasts.map((e) => ({
    url: `${base}/podcasts/${e.slug}`,
    lastModified: e.publishedAt ? new Date(e.publishedAt) : now,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  /* Blog (docs/BLOG.md D11) : chaque article, et les catégories qui en ont au moins un. */
  const postUrls: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${base}/blog/${p.slug}`,
    lastModified: new Date(p.updatedAt),
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  const categoryUrls: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${base}/blog/categorie/${c.slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.5,
  }));

  /* Boutique (docs/BOUTIQUE.md, D19) : la page et chaque article en ligne, seulement s'il y en a. */
  const shopUrls: MetadataRoute.Sitemap =
    products.length === 0
      ? []
      : [
          { url: `${base}/boutique`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
          ...products.map((p) => ({
            url: `${base}/boutique/${p.slug}`,
            lastModified: now,
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          })),
        ];

  return [
    {
      url: `${base}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${base}/emissions`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${base}/podcasts`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${base}/blog`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...showUrls,
    ...podcastUrls,
    ...postUrls,
    ...categoryUrls,
    ...shopUrls,
    ...bentoUrls,
    {
      url: `${base}/mentions-legales`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${base}/confidentialite`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    // Les CGV en brouillon ne s'indexent pas (docs/BOUTIQUE.md, lot 6).
    ...(SHOP_LEGAL.draft
      ? []
      : [{ url: `${base}/cgv`, lastModified: now, changeFrequency: 'yearly' as const, priority: 0.3 }]),
  ];
}
