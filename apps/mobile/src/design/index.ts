/**
 * Le design system v2 de l'app (chantier 30, `docs/UX-30-SOCLE-DESIGN-SYSTEM.md`),
 * tiré du dossier de la refonte, `docs/design-v2/`. Les écrans y passent du
 * chantier 31 au 34 (D5 du 30), la barre d'onglets la première.
 *
 * Les fondations à la racine ; les composants rangés par famille, comme les
 * pages du catalogue : `structure/`, `actions/`, `brand/`, `inputs/` pour
 * les listes et la saisie, `overlays/` pour les calques et les retours, et
 * `bento/` pour le plateau, vide au 31, complété au 32 en `compose` et `share`,
 * `feed` et `mini` venant au 33 ; `collection/` pour la vignette et sa
 * rareté (chantier 43, lot 4).
 */
export { Button, type ButtonProps, type ButtonVariant } from './actions/Button';
export { Bento, BentoSkeleton, type BentoProps, type BentoSlot } from './bento/Bento';
export {
  composePlateScale,
  illustrationScale,
  plateMinHeight,
  plateRows,
} from './bento/bento-rules';
export { BentoTile, type BentoTileItem, type BentoTileProps } from './bento/BentoTile';
export { CATEGORY_STYLES, caseCategory } from './bento/categories';
export {
  ItemCard,
  ItemGrid,
  ItemGridSkeleton,
  type ItemCardItem,
  type ItemCardProps,
  type ItemGridEntry,
  type ItemGridProps,
} from './bento/ItemCard';
export { Progress, type ProgressProps } from './bento/Progress';
export { ProposeRow, type ProposeRowProps } from './bento/ProposeRow';
export { ShareCard, type ShareCardProps } from './bento/ShareCard';
export { ItemHero, type ItemHeroProps } from './bento/ItemHero';
export { Tag, type TagProps } from './bento/Tag';
export { Chip, type ChipProps } from './actions/Chip';
export { IconButton, type IconButtonProps } from './actions/IconButton';
export { AppIcon, type AppIconProps } from './brand/AppIcon';
export {
  Avatar,
  pantryTone,
  type AvatarProps,
  type AvatarSize,
  type PantryColor,
} from './brand/Avatar';
export { Display, type DisplayProps } from './brand/Display';
export { Logo, type LogoProps } from './brand/Logo';
export { Popy, type PopyProps } from './brand/Popy';
export { popyImage, type Mood } from './brand/popy-images';
export { POPY_TINTS, popyTint } from './brand/popy-tint';
export { Sticker, type StickerProps } from './brand/Sticker';
export { GuestStamp, type GuestMark, type GuestStampProps } from './brand/GuestStamp';
export { Icon, type IconProps, type IconWeight } from './Icon';
export type { IconName } from './icons';
export { Checkbox, type CheckboxProps } from './inputs/Checkbox';
export { RarityPill, type RarityPillProps } from './collection/RarityPill';
export {
  RarityPicto,
  Vignette,
  vignetteImageSource,
  type VignetteArt,
  type VignetteProps,
} from './collection/Vignette';
export {
  VignetteBox,
  type BoxCase,
  type BoxMotion,
  type VignetteBoxProps,
} from './collection/VignetteBox';
export { BoxShelf, type BoxShelfProps, type ShelfBox } from './collection/BoxShelf';
export {
  ShareCollectionCard,
  type ShareCollectionCardProps,
} from './collection/ShareCollectionCard';
export {
  CollectionSummary,
  completeBoxesLabel,
  type CollectionSummaryProps,
} from './collection/CollectionSummary';
export {
  CollectionCard,
  collectionCardMeta,
  type CollectionCardItem,
  type CollectionCardProps,
} from './collection/CollectionCard';
export {
  CapsuleCard,
  CapsuleRow,
  CapsuleStage,
  TextLink,
  type CapsuleCardProps,
  type CapsuleRowProps,
} from './collection/CapsuleCard';
export { CapsuleOdds, type CapsuleOddsProps } from './collection/CapsuleOdds';
export {
  AnimatedCapsuleWrap,
  CapsuleWrap,
  type AnimatedCapsuleWrapProps,
  type CapsuleWrapProps,
  type WrapMotion,
} from './collection/CapsuleWrap';
export {
  OPENING_MS,
  OPENING_STEPS,
  holdTicksFrom,
  riseDuration,
  type OpeningStep,
} from './collection/capsule-motion';
export {
  TradeSummary,
  TradeSwap,
  tradeCardWidth,
  type TradeSide,
  type TradeSummaryProps,
} from './collection/TradeSummary';
export { TradeRow, type TradeRowProps } from './collection/TradeRow';
export { QrTile, type QrTileProps } from './collection/QrTile';
export {
  VignetteGrid,
  type VignetteGridItem,
  type VignetteGridProps,
} from './collection/VignetteGrid';
export { SHELF, boxLayout, shelfCellWidth } from './collection/box-geometry';
export {
  VIGNETTE_HEIGHT_U,
  VIGNETTE_WIDTH_U,
  vignetteHeight,
  type VignetteSide,
  type VignetteSize,
} from './collection/vignette-geometry';
export { CodeField, type CodeFieldProps } from './inputs/CodeField';
export { CodeInput, type CodeInputProps } from './inputs/CodeInput';
export { List, type ListProps } from './inputs/List';
export { ListRow, type ListRowProps, type ListRowTrailing } from './inputs/ListRow';
export { RadioRow, type RadioRowProps } from './inputs/RadioRow';
export { Rule, type RuleProps } from './inputs/Rule';
export { SearchField, type SearchFieldProps } from './inputs/SearchField';
export { Switch, type SwitchProps } from './inputs/Switch';
export { FieldError, TextField, type TextFieldProps } from './inputs/TextField';
export {
  CURVE,
  DURATION,
  motionFor,
  type Curve,
  type Duration,
  type Motion,
  type Timing,
  type Transition,
} from './motion';
export { ActionSheet, type ActionSheetAction, type ActionSheetProps } from './overlays/ActionSheet';
export { AskSheet, type AskSheetProps } from './overlays/AskSheet';
export { Badge, type BadgeProps } from './overlays/Badge';
export { Banner, type BannerProps } from './overlays/Banner';
export { Coachmark, type CoachmarkProps } from './overlays/Coachmark';
export { Confetti, type ConfettiProps } from './overlays/Confetti';
export { Dialog, type DialogAction, type DialogProps } from './overlays/Dialog';
export { EmptyState, type EmptyStateProps } from './overlays/EmptyState';
export { InAppNotice, NOTICE_DURATION, type InAppNoticeProps } from './overlays/InAppNotice';
export { coveringLayers, type SheetHeight } from './overlays/Layer';
export { PromptCard, type PromptCardProps } from './overlays/PromptCard';
export { Sheet, SheetFooter, type SheetFooterProps, type SheetProps } from './overlays/Sheet';
export { Skeleton, type SkeletonProps } from './overlays/Skeleton';
export { Spinner, type SpinnerProps } from './overlays/Spinner';
export { Toast, TOAST_DURATION, type ToastProps } from './overlays/Toast';
export { PopShadow, type PopShadowProps, type ShadowLevel } from './PopShadow';
export { StatusPill, type StatusPillProps } from './social/StatusPill';
export { AccountRow, type AccountRowAction, type AccountRowProps } from './social/AccountRow';
export {
  Achievement,
  Achievements,
  MedalDisc,
  type AchievementProps,
  type AchievementsProps,
  type MedalDiscProps,
} from './social/Achievements';
export { ActionBar, type ActionBarProps } from './social/ActionBar';
export {
  Comment,
  CommentComposer,
  GoneComment,
  ReplyBanner,
  type CommentComposerProps,
  type CommentProps,
} from './social/Comment';
export { Medallion, type MedallionProps } from './social/Medallion';
export { NotificationRow, type NotificationRowProps } from './social/NotificationRow';
export {
  PopyPick,
  PopyPicks,
  type PopyPickProps,
  type PopyPicksOption,
  type PopyPicksProps,
} from './social/PopyPick';
export {
  Post,
  PostHeader,
  PostPlate,
  STICKER_RISE,
  type PostAuthor,
  type PostProps,
} from './social/Post';
export {
  ProfileHeader,
  type ProfileHeaderProps,
  type ProfileHeaderStat,
  type ProfileSocial,
} from './social/ProfileHeader';
export {
  accountRowLabel,
  actionTexts,
  commentLabel,
  metaLine,
  notificationRowLabel,
  profileStat,
  statLabel,
  whyLabel,
  type MedallionKind,
  type NotificationRowPart,
  type ProfileStat,
  type StatKind,
} from './social/social-rules';
export { WhyEntry, WhyField, type WhyEntryProps, type WhyFieldProps } from './social/Why';
export { Piments } from './quiz/Piments';
export { QuizAnswerRow, type QuizAnswerRowProps } from './quiz/QuizAnswerRow';
export { QuizBannerBar, QuizBannerTitle } from './quiz/QuizBanner';
export { QuizBento, type QuizBentoProps } from './quiz/QuizBento';
export { QuizBite } from './quiz/QuizBite';
export { QuizDayCard, type QuizDayCardProps } from './quiz/QuizDayCard';
export { QuizScene, QuizScore, QuizTile, type QuizSceneProps } from './quiz/QuizEnd';
export { QuizGameBar, type QuizGameBarProps } from './quiz/QuizGameBar';
export { QuizHeatPicker, type QuizHeatOption } from './quiz/QuizHeatPicker';
export { QuizPanel, type QuizPanelProps } from './quiz/QuizPanel';
export { QuizPath } from './quiz/QuizPath';
export { QuizNextTheme, QuizThemeGrid, type QuizThemeCardItem } from './quiz/QuizThemeCard';
export {
  QuizInvite,
  QuizMixCard,
  QuizWorkCard,
  QuizWorkGrid,
  QuizWorkHero,
  WORK_HERO_AIR,
  WORK_CARD,
  type QuizInviteProps,
  type QuizWorkCardItem,
} from './quiz/QuizWork';
export { StreakBox, type StreakBoxProps } from './streak/StreakBox';
export { StreakCalendar } from './streak/StreakCalendar';
export {
  Jokers,
  StreakCard,
  StreakInvite,
  StreakPill,
  StreakRow,
  type StreakCardProps,
} from './streak/StreakCard';
export { StreakGains, StreakGiftIcon, StreakNextList } from './streak/StreakGifts';
export { StreakNumber, StreakScene } from './streak/StreakScene';
export { Thumb, type ThumbProps } from './bento/Thumb';
export { BrandGround, type BrandGroundProps } from './structure/BrandGround';
export { Screen, type ScreenProps, type ScreenTone } from './structure/Screen';
export { SectionHeader, type SectionHeaderProps } from './structure/SectionHeader';
export { Steps, type StepsProps } from './structure/Steps';
export { TabBar, type TabBarProps, type TabKey } from './structure/TabBar';
export { TABS, tabAccessibilityLabel, tabBarHeight, visibleTabs } from './structure/tab-items';
export { Tabs, type TabsItem, type TabsProps } from './structure/Tabs';
export { TopBar, type TopBarAction, type TopBarProps } from './structure/TopBar';
export { FixedFontScale, Text, useFontScale, type TextProps } from './Text';
export { readFrom } from './read-from';
export { useWordFit } from './useWidest';
export { onSheet, ThemeProvider, THEMES, useTheme, type Scheme, type Theme } from './theme';
export type { ColorToken, PaletteToken } from './tokens';
export {
  CATEGORY_MAX_FONT_MULTIPLIER,
  WRAP_FONT_SCALE,
  categoryOf,
  reachesWrapScale,
  resizedTextStyle,
  textStyle,
  type TextCategory,
  type TextVariant,
  type TextWeight,
} from './type';
export { useAnnouncement } from './useAnnouncement';
export { timingConfig, useMotion } from './useMotion';
