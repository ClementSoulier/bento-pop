import 'server-only';
import type { Json } from '@bento-pop/supabase/types';
import { createAdminClient } from '@/lib/supabase/admin';
import { createServerClient } from '@/lib/supabase/server';

export type AuditRow = {
  id: number;
  created_at: string;
  actor_email: string;
  action: string;
  target: string | null;
  details: Json;
};

type Filters = {
  limit: number;
  /** Une partie de l'adresse de l'auteur. */
  actor?: string;
  /** Le début de l'action : « boutique », « compte.supprime ». */
  action?: string;
  /** Seulement ce que Claude a fait, pour quelqu'un. */
  claude?: boolean;
};

const literal = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/** Le journal, les actions les plus récentes d'abord, pour l'écran et pour l'outil de Claude. */
export async function loadJournal({ limit, actor, action, claude }: Filters) {
  const supabase = await createServerClient();
  let query = supabase
    .from('admin_audit_log')
    .select('id, created_at, actor_email, action, target, details')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);
  if (actor) query = query.ilike('actor_email', `%${literal(actor)}%`);
  if (action) query = query.like('action', `${literal(action)}%`);
  if (claude) query = query.not('details->>via', 'is', null);
  const { data, error } = await query;
  const rows = (error ? [] : (data ?? [])) as unknown as AuditRow[];
  return { rows, emails: await accountEmails(rows), error };
}

/**
 * L'adresse des comptes du back-office visés par une ligne « acces.* ». Le
 * journal ne garde que leur identifiant (aucune adresse n'y entre comme cible) :
 * elle se relit ici, et disparaît avec le compte.
 */
async function accountEmails(rows: AuditRow[]): Promise<Map<string, string>> {
  const client = createAdminClient();
  const ids = new Set(
    rows.flatMap((row) => (row.action.startsWith('acces.') && row.target ? [row.target] : [])),
  );
  if (!client || ids.size === 0) return new Map();
  const found = await Promise.all(
    [...ids].map(async (id) => {
      const { data } = await client.auth.admin.getUserById(id);
      return [id, data.user?.email ?? ''] as const;
    }),
  );
  return new Map(found.filter(([, email]) => email !== ''));
}
