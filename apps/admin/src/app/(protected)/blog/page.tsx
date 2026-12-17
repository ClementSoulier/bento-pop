import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { PlusIcon } from '@/components/icons';
import { BlogListClient } from './BlogListClient';
import { loadPosts } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { posts } = await loadPosts();

  return (
    <PageShell
      crumbs={`Blog · ${posts.length} article${posts.length > 1 ? 's' : ''}`}
      title="Blog"
      actions={
        <>
          <Link href="/blog/categories" className="admin-btn">
            Catégories
          </Link>
          <Link href="/blog/nouveau" className="admin-btn admin-btn-primary">
            <PlusIcon />
            Nouvel article
          </Link>
        </>
      }
    >
      <BlogListClient posts={posts} landingUrl={process.env.LANDING_URL ?? null} />
    </PageShell>
  );
}
