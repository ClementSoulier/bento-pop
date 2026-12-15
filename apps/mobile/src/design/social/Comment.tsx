import { useState } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { webOr } from '@/lib/on-web';
import { Button } from '../actions/Button';
import { IconButton } from '../actions/IconButton';
import { Avatar, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { fieldFont } from '../inputs/TextField';
import { Text, useFontScale } from '../Text';
import { GuestStamp, type GuestMark } from '../brand/GuestStamp';
import { STAMP_GAP } from '../brand/guest-stamp-rules';
import { useTheme } from '../theme';
import { resizedTextStyle } from '../type';
import { useWidest, wordsOf } from '../useWidest';
import { BUTTON_MD_FRAME, commentLabel, composerStacks } from './social-rules';

export type CommentProps = {
  handle: string;
  /** Le tampon d'invité, collé au pseudo (chantier 35, D22). */
  guest?: GuestMark | null;
  /** « il y a 2 semaines ». */
  time?: string | null;
  text: string;
  mood: Mood;
  color: PantryColor;
  /** Le menu du commentaire, dont « Signaler » ; sans lui, pas de menu. */
  onMore?: () => void;
  /** « Masqué par l'équipe », sous le texte, pour son auteur ; lu avec lui. */
  notice?: string | null;
  /** L'avatar mène au profil de l'auteur, un lien « Page de @noxito ». */
  onAuthorPress?: () => void;
};

/**
 * Un commentaire (chantier 33, famille sociale), comme `.mbp-comment` : l'avatar
 * de 36, le pseudo en 600 15/20 et la date en 400 13/18 sur la même ligne de
 * base, le texte en 400 16/22, le menu de 44. Il se lit d'une traite ; l'avatar,
 * quand il mène au profil, se lit avant lui.
 */
export function Comment({
  handle,
  guest,
  time,
  text,
  mood,
  color,
  onMore,
  notice,
  onAuthorPress,
}: CommentProps) {
  const avatar = <Avatar mood={mood} color={color} size={36} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 }}>
      {/* L'avatar et le texte commencent aussi haut que le menu, remonté de 10,
          sans bouger à l'écran : iOS range les éléments par position, et le menu
          se lisait avant le commentaire (lot 6 du 33). */}
      {onAuthorPress ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Page de ${handle}`}
          onPress={onAuthorPress}
          hitSlop={4}
          style={{ marginTop: -10, paddingTop: 10 }}
        >
          {avatar}
        </Pressable>
      ) : (
        avatar
      )}
      <View
        accessible
        accessibilityLabel={[commentLabel(handle, time, text, Boolean(guest)), notice]
          .filter(Boolean)
          .join('. ')}
        style={{ flex: 1, minWidth: 0, marginTop: -10, paddingTop: 10 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: STAMP_GAP,
              alignSelf: 'center',
            }}
          >
            <Text variant="subhead-strong">{handle}</Text>
            {guest ? <GuestStamp variant="subhead-strong" onPress={guest.onPress} /> : null}
          </View>
          {time ? (
            <Text variant="footnote" color="text-tertiary">
              {time}
            </Text>
          ) : null}
        </View>
        <Text variant="body" style={{ marginTop: 2 }}>
          {text}
        </Text>
        {notice ? (
          <Text variant="footnote" color="text-secondary" style={{ marginTop: 2 }}>
            {notice}
          </Text>
        ) : null}
      </View>
      {onMore ? (
        <IconButton
          icon="dots-three"
          label={`Options pour le commentaire de ${handle}`}
          color="text-secondary"
          onPress={onMore}
          style={{ marginTop: -10, marginRight: -12 }}
        />
      ) : null}
    </View>
  );
}

export type CommentComposerProps = Pick<
  TextInputProps,
  'value' | 'onChangeText' | 'maxLength' | 'onFocus' | 'onBlur'
> & {
  placeholder?: string;
  onSend: () => void;
  /** Faux tant que le champ est vide, ou que le commentaire ne passe pas. */
  canSend: boolean;
  /** L'envoi en cours : « Envoyer » tourne. */
  sending?: boolean;
};

/**
 * La barre qui écrit un commentaire, au pied de la feuille (chantier 33, famille
 * sociale), comme `.mbp-composer` : le champ en pilule de 46, contour 1,5
 * `border-strong`, le texte en 16, puis « Envoyer ». Le champ grandit sur
 * quatre lignes au plus. Le texte saisi est en `text-primary` (D20).
 */
export function CommentComposer({
  placeholder = 'Ajoute un commentaire…',
  onSend,
  canSend,
  sending,
  onFocus,
  onBlur,
  ...input
}: CommentComposerProps) {
  const { colors, border } = useTheme();
  const fontScale = useFontScale();
  // La police des champs, en 16 comme `.mbp-composer__input`, pas en 17.
  const { font } = fieldFont(fontScale);
  const { fontSize, lineHeight } = resizedTextStyle('body', fontScale, 16, 22);
  const [focused, setFocused] = useState(false);
  const minHeight = Math.max(46, lineHeight + 24);
  // Au-delà de 200 % sur un SE, le champ ne gardait que 120 de large et coupait
  // « commenta / ire… » : « Envoyer » passe dessous dès que le plus long mot de
  // l'exemple n'y tient plus.
  const [width, setWidth] = useState(0);
  const send = useWidest(['Envoyer'], 'label-m');
  const words = useWidest(wordsOf(placeholder), 'body', { fontSize, lineHeight });
  const stacked = composerStacks(width, send.widest + BUTTON_MD_FRAME, words.widest);
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        flexDirection: stacked ? 'column' : 'row',
        alignItems: stacked ? 'stretch' : 'flex-end',
        gap: 8,
      }}
    >
      {send.probe}
      {words.probe}
      <TextInput
        {...input}
        multiline
        // Un navigateur ouvre deux lignes si on ne lui dit rien.
        numberOfLines={webOr(1, undefined)}
        allowFontScaling={false}
        accessibilityLabel="Ton commentaire"
        placeholder={placeholder}
        placeholderTextColor={colors['text-tertiary']}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={{
          flex: stacked ? undefined : 1,
          minWidth: 0,
          minHeight,
          maxHeight: minHeight + 3 * lineHeight,
          paddingHorizontal: 16,
          // Android centre lui-même une ligne seule (`textAlignVertical`).
          paddingTop: Platform.OS === 'android' ? 0 : (minHeight - lineHeight) / 2 - 1,
          paddingBottom: Platform.OS === 'android' ? 0 : (minHeight - lineHeight) / 2 - 1,
          borderRadius: minHeight / 2,
          borderWidth: focused ? border.ink : border.control,
          borderColor: focused ? colors['focus-ring'] : colors['border-strong'],
          backgroundColor: colors['bg-surface'],
          color: colors['text-primary'],
          ...font,
          fontSize,
          lineHeight,
          textAlignVertical: 'center',
        }}
      />
      <Button
        label="Envoyer"
        variant="primary"
        size="md"
        disabled={!canSend}
        loading={sending}
        onPress={onSend}
        style={stacked ? { alignSelf: 'flex-end' } : { marginBottom: (minHeight - 44) / 2 }}
      />
    </View>
  );
}
