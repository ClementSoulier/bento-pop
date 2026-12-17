import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { PostEditor } from './PostEditor';
import { loadPost } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = Promise<{ id: string }>;

export default async function BlogPostPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { id } = await params;
  const isNew = id === 'nouveau';
  if (!isNew && !UUID.test(id)) notFound();

  const { post, team, categories, episodes, polls } = await loadPost(isNew ? null : id);
  if (!isNew && !post) notFound();

  return (
    <PageShell
      crumbs={isNew ? 'Blog · nouvel article' : `Blog · ${post?.slug ?? ''}`}
      title={isNew ? 'Nouvel article' : (post?.title ?? 'Article')}
    >
      <PostEditor
        key={post?.id ?? 'nouveau'}
        post={post}
        team={team}
        categories={categories}
        episodes={episodes}
        polls={polls}
        landingUrl={process.env.LANDING_URL ?? null}
      />
    </PageShell>
  );
}
