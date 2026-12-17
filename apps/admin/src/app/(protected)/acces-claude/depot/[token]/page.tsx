import type { Metadata } from 'next';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { loadUpload } from '@/lib/mcp/uploads';
import { UploadForm } from './UploadForm';

export const metadata: Metadata = { title: 'Déposer une image' };

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

/** La page d'un lien de dépôt : choisir la photo, la recadrer, revenir dans Claude. */
export default async function UploadPage({ params }: Props) {
  await requireAdmin();
  const { token } = await params;
  const upload = await loadUpload(token);
  return (
    <PageShell crumbs="Demandé par Claude" title="Déposer une image">
      <div className="admin-card max-w-[560px] p-5 text-[14px]">
        {!upload ? (
          'Ce lien a expiré. Demandes-en un autre à Claude.'
        ) : (
          <UploadForm token={token} use={upload.use} initialUrl={upload.url} />
        )}
      </div>
    </PageShell>
  );
}
