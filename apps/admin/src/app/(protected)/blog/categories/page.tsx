import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { CategoriesClient } from './CategoriesClient';
import { loadCategories } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function BlogCategoriesPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { categories } = await loadCategories();

  return (
    <PageShell
      crumbs={`Blog · ${categories.length} catégorie${categories.length > 1 ? 's' : ''}`}
      title="Catégories du blog"
      actions={
        <Link href="/blog" className="admin-btn">
          ← Articles
        </Link>
      }
    >
      <CategoriesClient categories={categories} />
    </PageShell>
  );
}
