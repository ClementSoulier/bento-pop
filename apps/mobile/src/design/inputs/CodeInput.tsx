import { useState, type Ref } from 'react';
import { Platform, TextInput, View, useWindowDimensions } from 'react-native';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { textStyle } from '../type';
import { Caret, INVISIBLE } from './CodeField';
import { FieldError, FocusHalo } from './TextField';

export type CodeInputProps = {
  /** Le code tel qu'il s'envoie, capitales sans tiret. */
  value: string;
  /** Ce que le champ montre : « K7MX-2QPA » pour une carte, le mot tel quel sinon. */
  display: string;
  /** Reçoit la saisie brute : à normaliser par l'écran. */
  onChangeText: (raw: string) => void;
  /** Le libellé au-dessus, « Ton code ». */
  label?: string;
  /** Ce que lit le lecteur d'écran de la valeur : signe par signe. */
  spokenValue?: string;
  placeholder?: string;
  /** L'aide sous le champ, quand rien ne va mal. */
  helper?: string;
  /** Un refus : dit sous le champ à la place de l'aide, contour rouge, annoncé. */
  error?: string;
  /** Faux : le champ s'éteint, à 55 %, comme le bouton (« Trop d'essais »). */
  editable?: boolean;
  /** Le plus de signes qu'on peut taper. */
  maxLength?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  /** L'apparence du champ actif : pour le catalogue. */
  focused?: boolean;
  ref?: Ref<TextInput>;
};

/**
 * Le champ d'un code de vignette (chantier 45, `CodeInput` du design, q01) :
 * le cadre d'un champ, ses signes en capitales espacées en Fredoka, le
 * curseur qui clignote après le dernier.
 *
 * Comme `CodeField`, un seul champ, invisible, couvre le cadre : il reçoit le
 * clavier et le collage, le texte espacé ne fait que le montrer. Un champ
 * natif ne porte pas d'espacement, que le recyclage de Fabric garderait
 * (`accessibilite.test.ts`). Le lecteur d'écran ne lit que lui : « Ton
 * code », la valeur signe par signe, l'aide ou le refus.
 */
export function CodeInput({
  value,
  display,
  onChangeText,
  label = 'Ton code',
  spokenValue,
  placeholder,
  helper,
  error,
  editable = true,
  maxLength,
  autoFocus,
  onSubmitEditing,
  focused,
  ref,
}: CodeInputProps) {
  const theme = useTheme();
  const { colors, radius, size, border } = theme;
  const { fontScale } = useWindowDimensions();
  const [hasFocus, setHasFocus] = useState(false);
  const active = editable && (focused ?? hasFocus);
  const signs = textStyle('title-2', fontScale);
  const ring = error
    ? colors['text-danger']
    : active
      ? colors['focus-ring']
      : colors['border-strong'];
  const shown = display || placeholder || '';
  return (
    <View style={{ gap: 8, opacity: editable ? 1 : 0.55 }}>
      <Text variant="label-m" accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </Text>
      <View>
        {active ? <FocusHalo radius={radius.md} theme={theme} /> : null}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: size.field + 4,
            paddingVertical: 12,
            paddingLeft: active || error ? 19 : 20,
            paddingRight: 16,
            borderRadius: radius.md,
            borderWidth: active || error ? 2 : border.control,
            borderColor: ring,
            backgroundColor: colors['bg-surface'],
          }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {shown ? (
            <Text
              variant="title-2"
              color={display ? 'text-primary' : 'text-tertiary'}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={{ flexShrink: 1, letterSpacing: 0.14 * signs.fontSize }}
            >
              {shown}
            </Text>
          ) : null}
          {active ? (
            // Champ vide : juste devant le premier signe de l'exemple, sans le toucher.
            <View style={display ? null : { position: 'absolute', left: 16 }}>
              <Caret height={signs.fontSize} />
            </View>
          ) : null}
        </View>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          editable={editable}
          autoFocus={autoFocus}
          autoCapitalize="characters"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          keyboardType={Platform.OS === 'ios' ? 'ascii-capable' : 'visible-password'}
          returnKeyType="go"
          // Valider au clavier garde le clavier, comme le bouton : un refus se corrige sur place.
          submitBehavior="submit"
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={label}
          accessibilityValue={spokenValue ? { text: spokenValue } : undefined}
          accessibilityHint={error ?? helper}
          accessibilityState={{ disabled: !editable }}
          allowFontScaling={false}
          caretHidden
          selectionColor={INVISIBLE}
          onFocus={() => setHasFocus(true)}
          onBlur={() => setHasFocus(false)}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            color: INVISIBLE,
            fontSize: 17,
          }}
        />
      </View>
      {error ? (
        <FieldError message={error} />
      ) : helper ? (
        <Text
          variant="footnote"
          color="text-secondary"
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
