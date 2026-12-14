import { vignetteAccessibilityLabel } from '@bento-pop/supabase-mobile/bento';
import type { TradeSide, VignetteGridItem } from '@/design';
import type { MyDouble, TradeSpare, TradeVignette } from '@/lib/trades';

/** Une vignette d'échange telle que les composants du design la dessinent. */
export const tradeSide = (v: TradeVignette): TradeSide => ({
  vignette: v.vignette,
  series: { name: v.series.name, size: v.series.size },
});

/** Un de mes doubles dans une grille ; déjà proposé, le lecteur d'écran le dit. */
export function doubleItem(d: MyDouble): VignetteGridItem {
  const said = vignetteAccessibilityLabel(d.vignette, d.series, { copies: d.copies });
  return {
    ...tradeSide(d),
    key: d.vignette.id,
    copies: d.copies,
    accessibilityLabel: d.free > 0 ? said : `${said}, déjà proposée`,
  };
}

/** Un double de l'autre, ou le mien à donner en vrai. */
export function spareItem(s: TradeSpare): VignetteGridItem {
  const said = vignetteAccessibilityLabel(s.vignette, s.series, { copies: s.copies });
  return {
    ...tradeSide(s),
    key: s.vignette.id,
    copies: s.copies,
    accessibilityLabel: said,
  };
}
