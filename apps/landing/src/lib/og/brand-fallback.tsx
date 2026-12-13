import { ImageResponse } from 'next/og';
import { logoDataUrl } from '@/app/_og/assets';
import { toJpegResponse } from './encode';

const YELLOW = '#fbbf24';
const RED = '#e63946';

/**
 * Image de marque servie si quoi que ce soit échoue : base injoignable,
 * police illisible, rendu satori en erreur. Sans police embarquée, pour
 * qu'elle ne puisse pas échouer pour la même raison que l'originale.
 */
export function brandFallback(): Promise<Response> {
  return toJpegResponse(
    new ImageResponse(
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: YELLOW,
          gap: 28,
        }}
      >
        <img src={logoDataUrl} alt="" width={520} height={120} />
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color: RED }}>
          Compose ton bento pop culture
        </div>
      </div>,
      { width: 1200, height: 630 },
    ),
  );
}
