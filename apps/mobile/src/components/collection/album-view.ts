import { vignetteAccessibilityLabel } from '@bento-pop/supabase-mobile/bento';
import type { BoxCase, ShelfBox } from '@/design';
import type { Album, AlbumBox } from '@/lib/collection';

/**
 * De l'album de la bibliothèque aux composants du design (chantier 43,
 * lot 5) : les cases d'une boîte et les boîtes de l'étagère.
 */

/**
 * Les cases d'une boîte. `fresh` remplace « Nouvelle » quand l'écran a
 * gardé celles de son ouverture : la base les éteint aussitôt (D20).
 */
export function boxCases(box: AlbumBox, fresh?: ReadonlySet<string>): BoxCase[] {
  return box.cases.map((c) => {
    const isNew = fresh ? c.copies > 0 && fresh.has(c.vignette.id) : c.isNew;
    return {
      key: c.vignette.id,
      vignette: c.vignette,
      owned: c.copies > 0,
      copies: c.copies,
      isNew,
      accessibilityLabel:
        isNew === c.isNew
          ? c.accessibilityLabel
          : vignetteAccessibilityLabel(c.vignette, box.series, { copies: c.copies, isNew }),
    };
  });
}

/** La série telle que la dessine sa boîte. */
export function boxSeries(box: AlbumBox) {
  const { name, size, tint, coverUrl } = box.series;
  return { name, size, tint, coverUrl };
}

/** Les boîtes de l'étagère, dans l'ordre de l'album. */
export function shelfBoxes(album: Album): ShelfBox[] {
  return album.boxes.map((box) => ({
    key: box.series.id,
    series: boxSeries(box),
    cases: boxCases(box),
    complete: box.complete,
    progressLabel: box.progressLabel,
    accessibilityLabel: box.complete
      ? `${box.series.name}, boîte complète`
      : box.accessibilityLabel,
  }));
}

/** Les vignettes « Nouvelle » d'une boîte, gardées à son ouverture. */
export function freshKeys(box: AlbumBox): Set<string> {
  return new Set(box.cases.filter((c) => c.isNew).map((c) => c.vignette.id));
}
