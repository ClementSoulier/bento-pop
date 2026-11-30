import { memo } from 'react';
import { router } from 'expo-router';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useBentoActions } from '@/components/social/use-bento-actions';
import { Post, popyTint } from '@/design';
import { bentoRoute } from '@/lib/bento-address';
import { sharedSlots } from '@/lib/compose-slots';
import {
  accountBentoTitle,
  feedAccessibilityLabel,
  type FeedBento,
  type FeedLabelFor,
} from '@/lib/feed';
import { relativeDate } from '@/lib/relative-date';
import { stickerFor } from './sticker';

type TablePostProps = {
  bento: FeedBento;
  /** La largeur du plateau, cf. `tablePlateWidth`. */
  width: number;
  /**
   * L'auteur, dans La table ; le bento, dans « Ses autres bentos » d'un profil,
   * dont le pseudo est déjà en tête de page (chantier 21, D2).
   */
  labelFor?: FeedLabelFor;
  /** Horloge injectable, pour des captures et des tests reproductibles. */
  now?: number;
};

/**
 * Un bento au dessin du design (chantier 33) : le `Post`, son auteur et son Popy
 * (D18), le plateau en `feed`, la barre d'actions, et l'étiquette d'aujourd'hui
 * dans le `Sticker` du design (D21). La logique est celle du post d'avant (D5) : le
 * même libellé lu, la même page ouverte, le même cœur et la même bulle
 * (`useBentoActions`). Dans la liste d'un compte, l'en-tête dit le bento (son
 * édition, ou « Bento principal ») et l'étiquette tait l'édition, déjà dite.
 */
export const TablePost = memo(function TablePost({
  bento,
  width,
  labelFor = 'author',
  now,
}: TablePostProps) {
  const { heart, bubble, onLike, onComment } = useBentoActions(bento.bentoId, bento.userId);
  const popy = popyKeyFor(bento.pseudo, bento.avatar);
  const ofAccount = labelFor === 'bento';
  return (
    <Post
      handle={ofAccount ? accountBentoTitle(bento) : `@${bento.pseudo}`}
      name={ofAccount ? null : bento.displayName}
      time={relativeDate(bento.publishedAt, now)}
      mood={popy}
      color={popyTint(popy)}
      slots={sharedSlots(bento.cases, bento.slots)}
      width={width}
      sticker={stickerFor(bento, { edition: !ofAccount })}
      accessibilityLabel={feedAccessibilityLabel(bento, now, labelFor)}
      onPress={() => router.push(bentoRoute(bento.pseudo, bento.slug, bento.isPrimary))}
      heart={heart}
      bubble={bubble}
      onLike={onLike}
      onComment={onComment}
    />
  );
});
