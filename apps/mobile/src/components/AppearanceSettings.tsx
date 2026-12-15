import { List, RadioRow } from '@/design';
import { APPEARANCE_CHOICES, type AppearanceChoice } from '@/lib/appearance';
import { webOr } from '@/lib/on-web';
import { DARK_AVAILABLE, useAppearance } from '@/state/appearance';

const LABELS: Record<AppearanceChoice, string> = {
  system: webOr('Comme l’appareil', 'Comme le téléphone'),
  light: 'Clair',
  dark: 'Sombre',
};

/**
 * « Apparence », chantier 55 (D4) : trois lignes, le choix appliqué au toucher.
 * Rien sur une app d'avant la 2.5, qui ne sait pas suivre le téléphone (D1).
 */
export function AppearanceSettings() {
  const choice = useAppearance((s) => s.choice);
  const choose = useAppearance((s) => s.choose);
  if (!DARK_AVAILABLE) return null;
  return (
    <List header="Apparence">
      {APPEARANCE_CHOICES.map((option) => (
        <RadioRow
          key={option}
          label={LABELS[option]}
          checked={choice === option}
          onPress={() => choose(option)}
        />
      ))}
    </List>
  );
}
