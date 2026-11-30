import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { radioA11y } from '@/lib/a11y-states';
import type { Mood } from '../brand/popy-images';
import { PopyImage } from '../brand/PopyImage';
import { Icon } from '../Icon';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { resizedTextStyle } from '../type';
import { useWidest, wordsOf } from '../useWidest';
import { POPY_PICK_DISC, popyPickColumns } from './social-rules';

/** La coche de la Popy choisie. */
const CHECK = 26;

/** L'anneau jaune de la Popy choisie, autour du disque. */
const HALO = 4;

export type PopyPickProps = {
  mood: Mood;
  /** « Popy gêné ». */
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
};

/**
 * Une Popy à choisir pour son avatar (chantier 34, famille sociale), comme
 * `.mbp-pick` : un disque de 84 sur `bg-surface`, cerclé de `border-default` ;
 * choisie, cerclé d'encre de 3 dans un anneau jaune de 4, sa coche de 26 en bas à
 * droite, que le disque coupe. Le nom dessous, en Fredoka 500 14/18, 600 une fois
 * choisie. Un bouton radio pour le lecteur d'écran (D20 du 34) ; sur iOS, où React
 * Native le dirait en anglais, un bouton « sélectionné », comme `RadioRow` (D18 du 30).
 */
export function PopyPick({ mood, label, selected = false, onPress, disabled }: PopyPickProps) {
  const { colors, palette } = useTheme();
  const fontScale = useFontScale();
  const disc = POPY_PICK_DISC;
  const a11y = radioA11y(selected, Platform.OS);
  return (
    <Pressable
      accessibilityRole={a11y.role}
      accessibilityLabel={label}
      accessibilityState={{ ...a11y.state, disabled: Boolean(disabled) }}
      onPress={onPress}
      disabled={disabled}
      style={{ alignItems: 'center', gap: 8 }}
    >
      <View style={{ width: disc, height: disc }}>
        {selected ? (
          <View
            style={{
              position: 'absolute',
              top: -HALO,
              left: -HALO,
              width: disc + 2 * HALO,
              height: disc + 2 * HALO,
              borderRadius: disc / 2 + HALO,
              backgroundColor: colors.accent,
            }}
          />
        ) : null}
        <View
          style={{
            width: disc,
            height: disc,
            borderRadius: disc / 2,
            backgroundColor: colors['bg-surface'],
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Le contour sous la Popy, comme l'ombre intérieure du dessin. */}
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              borderRadius: disc / 2,
              borderWidth: selected ? 3 : 1.5,
              borderColor: selected ? colors.ink : colors['border-default'],
            }}
          />
          {mood === 'diable' ? (
            <PopyImage mood={mood} size={disc} />
          ) : (
            <PopyImage mood={mood} size={disc * 0.82} style={{ marginTop: disc * 0.06 }} />
          )}
          {selected ? (
            <View
              style={{
                position: 'absolute',
                right: 0,
                bottom: 2,
                width: CHECK,
                height: CHECK,
                borderRadius: CHECK / 2,
                borderWidth: 2,
                borderColor: colors.ink,
                backgroundColor: colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="check" size={14} tint={palette['nori-900']} />
            </View>
          ) : null}
        </View>
      </View>
      <Text
        variant="label-m"
        weight={selected ? 600 : 500}
        style={[resizedTextStyle('label-m', fontScale, 14, 18), { textAlign: 'center' }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export type PopyPicksOption = { key: string; mood: Mood; label: string };

export type PopyPicksProps = {
  /** Ce que lit le lecteur d'écran du groupe : « Ton Popy ». */
  label: string;
  options: readonly PopyPicksOption[];
  /** La clé de la Popy choisie. */
  selected: string | null;
  onSelect: (key: string) => void;
  disabled?: boolean;
};

/**
 * Le choix de Popy (chantier 34), comme `.mbp-picker` : trois colonnes, 16 entre
 * deux lignes, 8 entre deux colonnes, un groupe de boutons radio. Aux grandes
 * tailles, moins de colonnes plutôt qu'un nom coupé au milieu d'un mot, comme les
 * succès.
 */
export function PopyPicks({ label, options, selected, onSelect, disabled }: PopyPicksProps) {
  const [width, setWidth] = useState(0);
  const fontScale = useFontScale();
  // Mesuré en 600, la graisse du nom choisi, la plus large.
  const words = useWidest(
    wordsOf(...options.map((option) => option.label)),
    'label-m',
    resizedTextStyle('label-m', fontScale, 14, 18),
  );
  const columns = popyPickColumns(width, words.widest);
  const rows: PopyPicksOption[][] = [];
  options.forEach((option, index) => {
    if (index % columns === 0) rows.push([]);
    rows[rows.length - 1]?.push(option);
  });
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ gap: 16 }}
    >
      {words.probe}
      {rows.map((row, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: columns }, (_, column) => {
            const option = row[column];
            return (
              <View key={option?.key ?? `vide-${column}`} style={{ flex: 1, minWidth: 0 }}>
                {option ? (
                  <PopyPick
                    mood={option.mood}
                    label={option.label}
                    selected={option.key === selected}
                    disabled={disabled}
                    onPress={() => onSelect(option.key)}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
