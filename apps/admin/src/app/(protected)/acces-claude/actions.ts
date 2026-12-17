'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { logAdminAction } from '@/lib/audit';
import { createAdminClient } from '@/lib/supabase/admin';
import { approveRequest, refuseRequest, type Approval } from '@/lib/mcp/approve';
import { revokeConnection } from '@/lib/mcp/store';
import { registerUpload } from '@/lib/mcp/uploads';

type Result = { ok: true } | { ok: false; error: string };

const uuid = z.string().uuid();

/** Coupe une de ses propres connexions. Celles des autres se coupent avec leur compte. */
export async function cutConnection(id: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!uuid.safeParse(id).success) return { ok: false, error: 'Connexion inconnue.' };
  if (!(await revokeConnection(id, admin.userId))) {
    return { ok: false, error: 'Cette connexion est déjà coupée.' };
  }
  await logAdminAction(admin, { action: 'claude_acces.coupe', target: id });
  revalidatePath('/acces-claude');
  return { ok: true };
}

/** L'interrupteur général : éteint, toutes les connexions s'arrêtent aussitôt. */
export async function setClaudeAccess(enabled: boolean): Promise<Result> {
  const admin = await requireAdmin();
  if (admin.role !== 'admin') {
    return { ok: false, error: 'Réservé aux administrateurs du back-office.' };
  }
  const client = createAdminClient();
  if (!client) return { ok: false, error: 'Clé de service manquante sur le serveur.' };
  const { data, error } = await client
    .from('mcp_settings')
    .update({ enabled: enabled === true, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('id')
    .maybeSingle();
  if (error || !data) return { ok: false, error: error?.message ?? 'Réglage introuvable.' };
  await logAdminAction(admin, {
    action: 'claude_acces.interrupteur',
    details: { allume: enabled === true },
  });
  revalidatePath('/acces-claude');
  return { ok: true };
}

/** Le clic de la personne sur un geste préparé par Claude. */
export async function answerRequest(id: string, approve: boolean): Promise<Approval> {
  const admin = await requireAdmin();
  if (!uuid.safeParse(id).success) return { ok: false, error: 'Demande inconnue.' };
  const result =
    approve === true ? await approveRequest(id, admin) : await refuseRequest(id, admin);
  revalidatePath('/acces-claude');
  return result;
}

/** L'image déposée depuis la page d'un lien de dépôt : Claude la retrouve ensuite. */
export async function keepUploadedImage(token: string, url: string): Promise<Result> {
  await requireAdmin();
  if (!/^[A-Za-z0-9\-_]{43}$/.test(token) || typeof url !== 'string' || url.length > 1000) {
    return { ok: false, error: 'Lien de dépôt illisible.' };
  }
  return (await registerUpload(token, url))
    ? { ok: true }
    : { ok: false, error: 'Ce lien a expiré ou a déjà servi. Demandes-en un autre à Claude.' };
}
