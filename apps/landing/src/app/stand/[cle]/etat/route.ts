import { NextResponse } from 'next/server';
import { readStand } from '@/lib/stand/read';

/**
 * L'état de l'écran du stand, redemandé toutes les trois secondes par la
 * page (chantier 46, §5). Jamais en cache : le jeton change toutes les
 * trente secondes. 404 pour une clé inconnue ou révoquée, 503 si la base ne
 * répond pas : la page ne dit pas la même chose.
 */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(_request: Request, { params }: { params: Promise<{ cle: string }> }) {
  const read = await readStand((await params).cle);
  if (read.kind === 'found') return NextResponse.json(read.view, { headers: NO_STORE });
  return NextResponse.json(
    { error: read.kind },
    { status: read.kind === 'unknown' ? 404 : 503, headers: NO_STORE },
  );
}
