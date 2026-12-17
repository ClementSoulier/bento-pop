import { cookies } from 'next/headers';
import { createServerClient as createSupabaseServerClient, type CookieOptions } from '@supabase/ssr';
import { mcpActor } from '@/lib/mcp/actor';
import { createAdminClient } from './admin';
import { SESSION_COOKIE_OPTIONS } from './cookie-options';
import type { Database } from '@bento-pop/supabase/types';

/**
 * Client Supabase SSR pour les Server Components / Server Actions du BO.
 * Lit la session depuis les cookies (utilisateur connecté), respecte RLS.
 *
 * Appelé par Claude (chantier 66), il n'y a pas de cookies : sans cette branche, le
 * client lirait en anonyme, et une suppression toucherait zéro ligne en disant « ok ».
 * On rend la clé de service, car la route a déjà vérifié la personne et son rôle.
 */
export async function createServerClient() {
  const actor = mcpActor();
  if (actor && !actor.human) {
    const admin = createAdminClient();
    if (!admin) throw new Error('[admin] SUPABASE_SERVICE_ROLE_KEY requise.');
    return admin as unknown as ReturnType<typeof createSupabaseServerClient<Database>>;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('[admin] NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY requises.');
  }

  const cookieStore = await cookies();
  return createSupabaseServerClient<Database>(url, anonKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => cookieStore.getAll().map(({ name, value }) => ({ name, value })),
      setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component lecture seule — le middleware s'occupe d'écrire les cookies.
        }
      },
    },
  });
}
