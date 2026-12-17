import 'server-only';
import {
  ISSUE_COLUMNS,
  ISSUE_SUMMARY_COLUMNS,
  type IssueRow,
  type IssueSummary,
} from '@/lib/newsletter/issues';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/**
 * Les numéros tels que la base les garde, pour les écrans, les actions et les outils de
 * Claude. Les écrans demandent ensuite leur statut à Resend (`refreshIssue`), ce qui écrit.
 */
export async function loadIssues(
  supabase: Client,
): Promise<{ issues: IssueSummary[]; error: string | null }> {
  const { data, error } = await supabase
    .from('newsletter_issues')
    .select(ISSUE_SUMMARY_COLUMNS)
    .order('created_at', { ascending: false });
  return { issues: (data ?? []) as unknown as IssueSummary[], error: error?.message ?? null };
}

export async function loadIssue(supabase: Client, id: string): Promise<IssueRow | null> {
  const { data } = await supabase
    .from('newsletter_issues')
    .select(ISSUE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  return (data as unknown as IssueRow | null) ?? null;
}

/** Les inscrits confirmés seulement : une demande en attente ne reçoit rien (D9 de NEWSLETTER.md). */
export async function countConfirmed(supabase: Client): Promise<number> {
  const { count } = await supabase
    .from('landing_newsletter_subscribers')
    .select('id', { count: 'exact', head: true })
    .not('confirmed_at', 'is', null);
  return count ?? 0;
}
