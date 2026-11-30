import { CATEGORY_META } from '@bento-pop/supabase-mobile/bento';
import { View } from 'react-native';
import type { CategoryKey } from '@/supabase/types';
import { IconButton } from '../actions/IconButton';
import { Tag } from '../bento/Tag';
import { Thumb } from '../bento/Thumb';
import { TextField, type TextFieldProps } from '../inputs/TextField';
import { Text, useFontScale } from '../Text';
import { resizedTextStyle } from '../type';
import { whyLabel } from './social-rules';

type WhyItem = {
  /** La catégorie de la case, sa couleur et sa puce ; `null` : un type sans couleur. */
  category: CategoryKey | null;
  /** Le tampon de la case, « FILM » ; à défaut, celui de sa catégorie. */
  stamp?: string;
  /** L'item de la case, « Inception ». */
  title: string;
  imageUrl?: string | null;
};

function caseName(category: CategoryKey | null, stamp?: string): string {
  if (category) return CATEGORY_META[category].label;
  return stamp ? stamp.charAt(0) + stamp.slice(1).toLocaleLowerCase('fr') : 'Case';
}

export type WhyEntryProps = WhyItem & {
  /** La phrase de la personne, sans ses guillemets. */
  quote?: string | null;
  /** « Masqué par l'équipe », sous la phrase, sur son propre profil. */
  notice?: string | null;
  /** Le menu, pour signaler ; absent sur son propre profil. */
  onMore?: () => void;
};

/**
 * Un pourquoi publié (chantier 33, famille sociale), comme `.mbp-why` : la
 * vignette de 44, la puce de la case, le titre en 600 16/22, « la phrase » en
 * 400 16/22, le menu de 44. Le pourquoi se lit d'une traite, le menu à part.
 */
export function WhyEntry({
  category,
  stamp,
  title,
  imageUrl,
  quote,
  notice,
  onMore,
}: WhyEntryProps) {
  const said = quote?.trim();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12 }}>
      <Thumb title={title} imageUrl={imageUrl} category={category} size={44} />
      {/* Aussi haut que le menu, remonté de 8, sans bouger à l'écran : iOS range
          les éléments par position, et le menu se lisait avant le pourquoi. */}
      <View
        accessible
        accessibilityLabel={[whyLabel(caseName(category, stamp), title, said), notice]
          .filter(Boolean)
          .join('. ')}
        style={{ flex: 1, minWidth: 0, gap: 2, marginTop: -8, paddingTop: 8 }}
      >
        <Tag category={category} variant="plain" label={stamp} />
        <Text variant="body-strong">{title}</Text>
        {said ? (
          <Text variant="body" style={{ marginTop: 2 }}>
            {`« ${said} »`}
          </Text>
        ) : null}
        {notice ? (
          <Text variant="footnote" color="text-secondary" style={{ marginTop: 2 }}>
            {notice}
          </Text>
        ) : null}
      </View>
      {onMore ? (
        <IconButton
          icon="dots-three"
          label={`Options pour le pourquoi de ${title}`}
          color="text-secondary"
          onPress={onMore}
          style={{ marginTop: -8, marginRight: -10 }}
        />
      ) : null}
    </View>
  );
}

export type WhyFieldProps = WhyItem &
  Pick<
    TextFieldProps,
    | 'value'
    | 'onChangeText'
    | 'maxLength'
    | 'counter'
    | 'error'
    | 'placeholder'
    | 'onBlur'
    // « Tes pourquoi » enchaîne ses champs au clavier, dit sous un champ ce qui
    // reste à écrire et un pourquoi masqué, et ramène le champ actif à l'écran.
    | 'onFocus'
    | 'helper'
    | 'helperRight'
    | 'multiline'
    | 'editable'
    | 'returnKeyType'
    | 'submitBehavior'
    | 'onSubmitEditing'
    | 'ref'
  >;

/**
 * Le champ qui écrit le pourquoi d'une case (chantier 33, famille sociale), comme
 * `.mbp-whyfield` : la vignette de 40, la puce, le titre en 600 16/20, puis le
 * champ sans libellé visible, « Pourquoi ce choix ? ». Le lecteur d'écran le dit
 * par sa case : « Pourquoi Film, Ponyo ».
 */
export function WhyField({
  category,
  stamp,
  title,
  imageUrl,
  placeholder = 'Pourquoi ce choix ?',
  ...field
}: WhyFieldProps) {
  const fontScale = useFontScale();
  return (
    <View style={{ gap: 8 }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Thumb title={title} imageUrl={imageUrl} category={category} size={40} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Tag category={category} variant="plain" label={stamp} />
          <Text variant="body-strong" style={resizedTextStyle('body-strong', fontScale, 16, 20)}>
            {title}
          </Text>
        </View>
      </View>
      <TextField
        {...field}
        placeholder={placeholder}
        accessibilityLabel={`Pourquoi ${caseName(category, stamp)}, ${title}`}
      />
    </View>
  );
}
