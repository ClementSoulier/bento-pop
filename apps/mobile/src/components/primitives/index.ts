export { SettingSwitch } from './SettingSwitch';
export { StampButton } from './StampButton';
export { YellowBg } from './YellowBg';
export { SectionTitle } from './SectionTitle';
export { TopChip } from './TopChip';
// La file des toasts vit dans `@/state/toast` depuis le chantier 31, son hôte
// dans `@/components/ToastHost` ; les appels de l'app la prennent toujours ici.
export { useToast } from '@/state/toast';
export { SHADOWS, stampShadow } from './shadow';
export { INK_MUTED, INK_PLACEHOLDER } from './ink';
