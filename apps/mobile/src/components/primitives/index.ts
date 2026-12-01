// La file des toasts vit dans `@/state/toast` depuis le chantier 31, son hôte
// dans `@/components/ToastHost` ; les appels de l'app la prennent toujours ici.
// Les primitives d'avant le design system v2 sont toutes parties avec leur
// dernier écran, la dernière au chantier 34 (D11) : `StampButton`, l'encre et
// l'ombre « stamp ».
export { useToast } from '@/state/toast';
