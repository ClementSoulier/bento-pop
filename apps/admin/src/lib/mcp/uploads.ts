import 'server-only';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { createAdminClient } from '@/lib/supabase/admin';
import { STORAGE_CACHE_CONTROL } from '@/lib/storage';
import { imageUse, type ImageUse, type ImageUseId } from './image-uses';
import { randomToken, sha256 } from './oauth';
import { ToolError } from './tool';

/**
 * Le dépôt d'une image (chantier 66, §6) : un appel d'outil ne porte que du texte. Claude
 * obtient un lien valable un quart d'heure, pour un seul fichier ; l'image déposée est
 * remise au format de son écran, sans ses métadonnées (lieu, appareil).
 */

const LINK_MINUTES = 15;
const KEEP_HOURS = 24;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'heif', 'gif']);

type UploadData = { use: string; url?: string; width?: number; height?: number };
export type Upload = {
  useId: ImageUseId;
  use: ImageUse;
  url: string | null;
  width: number | null;
  height: number | null;
};

function db() {
  const client = createAdminClient();
  if (!client) throw new Error('[mcp] SUPABASE_SERVICE_ROLE_KEY manquante.');
  return client;
}

export async function openUpload(connectionId: string, use: string): Promise<string> {
  const token = randomToken();
  const { error } = await db()
    .from('mcp_tokens')
    .insert({
      hash: sha256(token),
      connection_id: connectionId,
      kind: 'upload',
      data: { use } satisfies UploadData,
      expires_at: new Date(Date.now() + LINK_MINUTES * 60_000).toISOString(),
    });
  if (error) throw new Error(`[mcp] dépôt non ouvert : ${error.message}`);
  return token;
}

/** Le dépôt d'un lien encore valable, ou `null`. */
export async function loadUpload(token: string): Promise<Upload | null> {
  const { data: row, error } = await db()
    .from('mcp_tokens')
    .select('data')
    .eq('hash', sha256(token))
    .eq('kind', 'upload')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`[mcp] dépôt illisible : ${error.message}`);
  if (!row) return null;
  const data = row.data as UploadData;
  const use = imageUse(data.use);
  return (
    use && {
      useId: data.use as ImageUseId,
      use,
      url: data.url ?? null,
      width: data.width ?? null,
      height: data.height ?? null,
    }
  );
}

/** Garde l'adresse de l'image. Faux si le lien a déjà servi. */
async function settleUpload(token: string, use: string, image: Omit<UploadData, 'use'>) {
  const { data, error } = await db()
    .from('mcp_tokens')
    .update({
      data: { use, ...image },
      expires_at: new Date(Date.now() + KEEP_HOURS * 3_600_000).toISOString(),
    })
    .eq('hash', sha256(token))
    .eq('kind', 'upload')
    .gt('expires_at', new Date().toISOString())
    .is('data->>url', null)
    .select('hash')
    .maybeSingle();
  if (error) throw new Error(`[mcp] dépôt non gardé : ${error.message}`);
  return data !== null;
}

/** Remet l'image à son format. Lève une `ToolError` lisible si elle ne convient pas. */
export async function convertImage(
  bytes: Uint8Array,
  use: ImageUse,
): Promise<{ data: Buffer; width: number; height: number }> {
  const source = sharp(bytes, { limitInputPixels: 80_000_000, failOn: 'error' });
  const meta = await source.metadata().catch(() => null);
  if (!meta?.format || !FORMATS.has(meta.format)) {
    throw new ToolError('Ce fichier n’est pas une image lisible (JPEG, PNG, WebP, AVIF ou GIF).');
  }
  if (use.transparent) {
    const opaque = !meta.hasAlpha || (await sharp(bytes).stats()).isOpaque;
    if (opaque)
      throw new ToolError('Cette vignette demande une photo détourée, sur fond transparent.');
  }
  let image = source.rotate();
  image = use.aspect
    ? image.resize({
        width: use.width,
        height: Math.round(use.width / use.aspect),
        fit: use.transparent ? 'contain' : 'cover',
        position: use.transparent ? 'bottom' : 'attention',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
    : image.resize({
        width: use.width,
        height: use.width,
        fit: 'inside',
        withoutEnlargement: true,
      });
  image =
    use.format === 'webp'
      ? image.webp({ quality: 82 })
      : use.format === 'png'
        ? image.png()
        : image.flatten({ background: '#ffffff' }).jpeg({ quality: 90 });
  const { data, info } = await image.toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Range un fichier envoyé par Claude Code, et rend son adresse publique. */
export async function storeUpload(token: string, bytes: Uint8Array): Promise<string> {
  const upload = await loadUpload(token);
  if (!upload) throw new ToolError('Lien de dépôt inconnu ou expiré.');
  if (upload.url) throw new ToolError('Ce lien a déjà servi : demande-en un autre.');
  const { use } = upload;
  const { data, width, height } = await convertImage(bytes, use);
  const path = `${use.prefix}${randomUUID()}.${use.format === 'jpeg' ? 'jpg' : use.format}`;
  const bucket = db().storage.from(use.bucket);
  const { error } = await bucket.upload(path, data, {
    contentType: `image/${use.format}`,
    cacheControl: STORAGE_CACHE_CONTROL,
    upsert: false,
  });
  if (error) throw new Error(`[mcp] image non rangée : ${error.message}`);
  const url = bucket.getPublicUrl(path).data.publicUrl;
  if (!(await settleUpload(token, upload.useId, { url, width, height }))) {
    await bucket.remove([path]);
    throw new ToolError('Ce lien a déjà servi : demande-en un autre.');
  }
  return url;
}

/** Les adresses publiques de nos propres images, celles du site. */
export function isOwnImage(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(base) && url.startsWith(`${base!.replace(/\/+$/, '')}/storage/v1/object/public/`);
}

/** L'image que la personne a recadrée et déposée depuis la page, avec sa session. */
export async function registerUpload(token: string, url: string): Promise<boolean> {
  const upload = await loadUpload(token);
  if (!upload || upload.url) return false;
  const { use } = upload;
  const folder = `/storage/v1/object/public/${use.bucket}/${use.prefix}`;
  if (!isOwnImage(url) || !new URL(url).pathname.startsWith(folder)) return false;
  const size = use.aspect ? { width: use.width, height: Math.round(use.width / use.aspect) } : {};
  return settleUpload(token, upload.useId, { url, ...size });
}

/**
 * L'adresse de l'image derrière la valeur donnée par Claude : la référence d'un dépôt fait
 * pour cet usage, ou l'adresse d'une image déjà chez nous. Toute autre adresse est refusée.
 */
export async function resolveImage(value: string, uses: readonly ImageUseId[]) {
  if (/^https?:/i.test(value)) {
    if (isOwnImage(value)) return { url: value, width: null, height: null };
    throw new ToolError(
      'Seule une image déposée par deposer_image est acceptée, pas une adresse web.',
    );
  }
  const upload = await loadUpload(value);
  if (!upload)
    throw new ToolError(
      'Référence d’image inconnue ou expirée. Redemande un lien avec deposer_image.',
    );
  if (!upload.url) throw new ToolError('Cette image n’est pas encore déposée.');
  if (!uses.includes(upload.useId)) {
    const expected = uses.map((u) => `${u} (${imageUse(u)!.label})`).join(' ou ');
    throw new ToolError(`Cette image a été déposée pour un autre usage. Attendu : ${expected}.`);
  }
  return { url: upload.url, width: upload.width, height: upload.height };
}
