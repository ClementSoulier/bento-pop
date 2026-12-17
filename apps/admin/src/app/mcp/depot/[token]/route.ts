import { isMcpEnabled } from '@/lib/mcp/store';
import { ToolError } from '@/lib/mcp/tool';
import { MAX_UPLOAD_BYTES, loadUpload, storeUpload } from '@/lib/mcp/uploads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const refuse = (message: string, status = 400) => Response.json({ error: message }, { status });

/**
 * Le fichier d'un lien de dépôt, envoyé par Claude Code. Le lien est le seul droit : il
 * vaut un quart d'heure et sert une fois. Il se vérifie avant de lire le fichier.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!(await isMcpEnabled())) return new Response(null, { status: 404 });
  const { token } = await params;
  const upload = await loadUpload(token);
  if (!upload) return refuse('Lien de dépôt inconnu ou expiré.', 404);
  if (upload.url) return refuse('Ce lien a déjà servi : demande-en un autre.', 409);
  // Le formulaire entoure le fichier de quelques octets.
  if (Number(request.headers.get('content-length') ?? 0) > MAX_UPLOAD_BYTES + 4096) {
    return refuse('Image trop lourde : 15 Mo au plus.', 413);
  }
  let bytes: Uint8Array;
  if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) return refuse('Champ « file » attendu.');
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    bytes = new Uint8Array(await request.arrayBuffer());
  }
  if (bytes.length === 0) return refuse('Fichier vide.');
  if (bytes.length > MAX_UPLOAD_BYTES) return refuse('Image trop lourde : 15 Mo au plus.', 413);
  try {
    return Response.json({ image_url: await storeUpload(token, bytes) });
  } catch (error) {
    if (error instanceof ToolError) return refuse(error.message);
    throw error;
  }
}
