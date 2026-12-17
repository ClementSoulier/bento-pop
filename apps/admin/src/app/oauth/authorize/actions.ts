'use server';

import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { logAdminAction } from '@/lib/audit';
import { adminUrl, mcpResource } from '@/lib/mcp/config';
import {
  AUTHORIZATION_FIELDS,
  callbackUrl,
  checkAuthorization,
  singleField,
} from '@/lib/mcp/oauth';
import { grantConnection, isMcpEnabled } from '@/lib/mcp/store';

/**
 * La réponse à « Claude demande l'accès ». Les champs du formulaire reviennent du
 * navigateur : ils repassent par toutes les vérifications, rien n'est gardé entre-temps.
 */
export async function answerAuthorization(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (!(await isMcpEnabled())) redirect('/acces-claude');

  const params = Object.fromEntries(
    AUTHORIZATION_FIELDS.map((key) => [key, singleField(form, key)]),
  );
  const check = checkAuthorization(params, { resource: mcpResource(), issuer: adminUrl() });
  if (!check.ok) redirect(check.redirect ?? '/acces-claude');

  const { request } = check;
  if (singleField(form, 'answer') !== 'allow') {
    redirect(
      callbackUrl(request.redirectUri, adminUrl(), {
        error: 'access_denied',
        error_description: 'Accès refusé au back-office.',
        state: request.state,
      }),
    );
  }

  // Seul un « write » explicite ouvre les modifications.
  const canWrite = singleField(form, 'mode') === 'write';
  const code = await grantConnection(request, admin, canWrite);
  await logAdminAction(admin, {
    action: 'claude_acces.branche',
    target: request.client.name,
    details: { modifier: canWrite },
  });
  redirect(callbackUrl(request.redirectUri, adminUrl(), { code, state: request.state }));
}
