import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Les six mets du chemin, à tour de rôle : une étape finie, une bouchée de plus. */
const BITES = ['onigiri', 'saumon', 'edamame', 'maki', 'tamago', 'gyoza'] as const;
type Bite = (typeof BITES)[number];

/** Le mets de l'étape `step`, à partir de 1. */
const biteOf = (step: number): Bite => BITES[(step - 1) % BITES.length] ?? 'onigiri';

const INK = '#0e0e0e';
const LINE = {
  stroke: INK,
  strokeWidth: 2.4,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

/**
 * Le mets d'une étape finie (chantier 58, §4), dessiné dans un carré de 48, cerné
 * d'encre : il se pose sur la couleur du thème, la même en clair et en sombre.
 * Décoratif : « finie, 7 sur 8 » est écrit à côté.
 */
export function QuizBite({ step, size = 36 }: { step: number; size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {DRAWINGS[biteOf(step)]}
    </Svg>
  );
}

const DRAWINGS: Record<Bite, React.ReactNode> = {
  onigiri: (
    <>
      <Path
        {...LINE}
        fill="#fffcf6"
        d="M24 6c3 0 4.6 1.6 6.2 4.2l10.4 18.6c2.8 5.2.4 11.2-6 11.2H13.4c-6.4 0-8.8-6-6-11.2L17.8 10.2C19.4 7.6 21 6 24 6Z"
      />
      <Path {...LINE} fill={INK} d="M17 28h14v12H17z" />
    </>
  ),
  saumon: (
    <>
      <Rect {...LINE} x={7} y={24} width={34} height={14} rx={7} fill="#fffcf6" />
      <Path
        {...LINE}
        fill="#ff8b7b"
        d="M5 25c0-9 8-14 19-14s19 5 19 14c0 3-2 4-4 3-9-3.5-21-3.5-30 0-2 1-4 0-4-3Z"
      />
      <Path
        d="M16 14.5 13 22M25 13l-2.5 8M34 15l-2 7"
        stroke="#fffcf6"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  edamame: (
    <>
      <Path
        {...LINE}
        fill="#93b66a"
        d="M6 33C4 23 12 8 30 7c6-.4 11 2 12 6 1 3-2 4-3 7-3 11-11 20-23 20-5 0-9-2-10-7Z"
      />
      <Circle {...LINE} cx={15.5} cy={30} r={5} fill="#b5d88a" strokeWidth={2} />
      <Circle {...LINE} cx={24.5} cy={22} r={5} fill="#b5d88a" strokeWidth={2} />
      <Circle {...LINE} cx={33} cy={14.5} r={4} fill="#b5d88a" strokeWidth={2} />
    </>
  ),
  maki: (
    <>
      <Circle {...LINE} cx={24} cy={24} r={18} fill="#1a1a1a" />
      <Circle cx={24} cy={24} r={13.5} fill="#fffcf6" />
      <Circle {...LINE} cx={21} cy={22} r={4.5} fill="#ff8b7b" strokeWidth={2} />
      <Circle {...LINE} cx={28.5} cy={26.5} r={3.5} fill="#93b66a" strokeWidth={2} />
    </>
  ),
  tamago: (
    <>
      <Rect {...LINE} x={7} y={25} width={34} height={13} rx={6.5} fill="#fffcf6" />
      <Rect {...LINE} x={5} y={12} width={38} height={15} rx={5} fill="#ffc845" />
      <Path d="M9 17h30" stroke="#f2a82a" strokeWidth={2} strokeLinecap="round" />
      <Path {...LINE} fill="#1a1a1a" d="M19.5 11h9v28h-9z" />
    </>
  ),
  gyoza: (
    <>
      <Path
        {...LINE}
        fill="#ffe9a8"
        d="M4 32C4 18 13 9 24 9s20 9 20 23c0 4-3 6-7 6H11c-4 0-7-2-7-6Z"
      />
      <Path
        d="M10 20c2 2 3 5 3 8M17 14c2 3 3 7 3 11M24 12v13M31 14c-2 3-3 7-3 11M38 20c-2 2-3 5-3 8"
        stroke="#b5751a"
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
};
