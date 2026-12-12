import { vignetteAccessibilityLabel } from '@bento-pop/supabase-mobile/bento';
import type { BoxCase, ShelfBox } from '@/design';
import type { Album, AlbumBox } from '@/lib/collection';
import { eventUntilLabel, liveEvent, liveEventsFirst } from '@/lib/events';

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
      serial: c.serial,
      accessibilityLabel:
        isNew === c.isNew
          ? c.accessibilityLabel
          : vignetteAccessibilityLabel(c.vignette, box.series, {
              copies: c.copies,
              isNew,
              serial: c.serial,
            }),
    };
  });
}

/** La série telle que la dessine sa boîte. */
export function boxSeries(box: AlbumBox) {
  const { name, size, tint, coverUrl } = box.series;
  return { name, size, tint, coverUrl };
}

/**
 * Les boîtes de l'étagère, dans l'ordre de l'album. Avec `now`, la boîte d'un
 * salon en cours passe en tête, « 1/4 · jusqu'au 11 juillet » (chantier 46,
 * e01) ; elle reprend sa place ensuite.
 */
export function shelfBoxes(album: Album, now?: number): ShelfBox[] {
  const boxes = now === undefined ? album.boxes : liveEventsFirst(album.boxes, now);
  return boxes.map((box) => {
    const event = now === undefined ? null : liveEvent(box, now);
    const until = event ? eventUntilLabel(event) : null;
    const spoken = box.complete ? `${box.series.name}, boîte complète` : box.accessibilityLabel;
    return {
      key: box.series.id,
      series: boxSeries(box),
      cases: boxCases(box),
      complete: box.complete,
      progressLabel: until ? `${box.progressLabel} · ${until}` : box.progressLabel,
      accessibilityLabel: until ? `${spoken}, ${until}` : spoken,
    };
  });
}

/** Les vignettes « Nouvelle » d'une boîte, gardées à son ouverture. */
export function freshKeys(box: AlbumBox): Set<string> {
  return new Set(box.cases.filter((c) => c.isNew).map((c) => c.vignette.id));
}
