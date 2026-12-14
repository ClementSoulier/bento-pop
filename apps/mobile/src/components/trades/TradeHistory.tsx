import { View } from 'react-native';
import { Icon, Text, useTheme } from '@/design';
import { useVignetteHistory } from '@/components/collection/use-trades';
import { historySteps, type HistoryStep } from '@/lib/trades';

const DISC = 36;

/**
 * « Son histoire », chantier 47 (x07) : d'où vient mon exemplaire, et de qui à
 * qui il est passé. Sur la fiche de la vignette, dès son premier échange ;
 * avant, « Obtenue » dit déjà tout.
 */
export function TradeHistory({ vignetteId }: { vignetteId: string }) {
  const { data } = useVignetteHistory(vignetteId, true);
  if (!data || data.moves.length === 0) return null;
  const steps = historySteps(data);
  return (
    <View style={{ gap: 14, marginTop: 12 }}>
      <Text variant="title-3" accessibilityRole="header">
        Son histoire
      </Text>
      <View>
        {steps.map((step, i) => (
          <StepRow key={i} step={step} last={i === steps.length - 1} />
        ))}
      </View>
    </View>
  );
}

function StepRow({ step, last }: { step: HistoryStep; last: boolean }) {
  const { colors, palette } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${step.title}. ${step.body}`}
      style={{ flexDirection: 'row', gap: 14 }}
    >
      <View style={{ alignItems: 'center', width: DISC }}>
        <View
          style={{
            width: DISC,
            height: DISC,
            borderRadius: DISC / 2,
            borderWidth: 1.5,
            borderColor: palette['nori-900'],
            backgroundColor: palette['yolk-300'],
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon
            name={step.icon}
            weight={step.icon === 'star' ? 'fill' : 'bold'}
            size={18}
            tint={palette['nori-900']}
          />
        </View>
        {last ? null : (
          <View
            style={{
              flex: 1,
              width: 2,
              marginVertical: 4,
              backgroundColor: colors['border-default'],
            }}
          />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2, paddingTop: 6, paddingBottom: last ? 0 : 22 }}>
        <Text variant="label-l">{step.title}</Text>
        <Text variant="body" color="text-secondary">
          {step.body}
        </Text>
      </View>
    </View>
  );
}
