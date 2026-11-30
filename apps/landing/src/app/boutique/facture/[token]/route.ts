import { invoicePageHtml } from '@/lib/shop/invoice';
import { loadInvoice, siteUrl } from '@/lib/shop/invoice-delivery';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * La page imprimable d'une facture et de ses avoirs (docs/BOUTIQUE.md, D25),
 * ouverte par le jeton du mail : un document HTML autonome, hors index, jamais
 * mis en cache, sans référent vers les liens qu'il contient.
 */
export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
};

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = createAdminClient();
  if (!supabase) return new Response('Facture indisponible pour le moment.', { status: 503, headers: HEADERS });
  try {
    const invoice = await loadInvoice(supabase, { token });
    if (!invoice) return new Response('Facture introuvable.', { status: 404, headers: HEADERS });
    return new Response(invoicePageHtml(invoice.order, siteUrl()), {
      headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch (e) {
    console.error('[boutique] facture non servie :', e instanceof Error ? e.message : e);
    return new Response('Facture indisponible pour le moment.', { status: 503, headers: HEADERS });
  }
}
