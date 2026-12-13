import { Linking, Pressable, ScrollView, View } from 'react-native';
import {
  Button,
  Sheet,
  SheetFooter,
  Spinner,
  Text,
  Vignette,
  useAnnouncement,
  type IconName,
  type VignetteArt,
} from '@/design';
import { PopyImage } from '@/design/brand/PopyImage';
import type { AchievementPopy } from '@bento-pop/supabase-mobile/types';
import { CARD_HELP_LABEL, CARD_HELP_MAIL } from '@/lib/codes';

/** Le dos de la vignette dans la feuille : 120 de large, comme au dessin. */
const BACK_WIDTH = 120;
/** La Popy d'un refus du stand (e03). */
const POPY_SIZE = 110;

type SheetAction = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
};

/**
 * Les feuilles d'un code, chantier 45 (q04) : « Une vignette pour toi »
 * qu'ouvre un lien, « Une vignette t'attend » d'un compte pas encore gardé
 * (D14), et le refus d'un lien, avec la phrase de q03. Le sur-titre dit
 * d'où vient le code ; le dos de la vignette (série et rareté), la phrase
 * dessous ; l'action qui engage d'abord, puis la tertiaire.
 *
 * La croix n'y est pas, comme au dessin : « Annuler » ou « Plus tard » la
 * remplace, et le voile, la poignée et le retour d'Android ferment aussi.
 */
export function CodeSheet({
  visible,
  onClose,
  onHidden,
  inScreen,
  eyebrow,
  title,
  body,
  back,
  popy,
  alert = false,
  loading = false,
  link,
  primary,
  secondary,
}: {
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
  /** Seule dans sa route, en `transparentModal` : la feuille du lien. */
  inScreen?: boolean;
  eyebrow?: string | null;
  title: string;
  body?: string | null;
  /** Le dos de la vignette, au-dessus de la phrase. */
  back?: { vignette: VignetteArt; series: { name: string; size: number } } | null;
  /** Chantier 46 (e03) : la Popy d'un refus du stand, au-dessus de la phrase centrée. */
  popy?: AchievementPopy | null;
  /** Un refus : la phrase est annoncée dès qu'elle paraît. */
  alert?: boolean;
  /** L'aperçu se lit : la roue à la place de la phrase. */
  loading?: boolean;
  /** « Un souci avec ta carte ? Écris-nous », sous la phrase. */
  link?: 'card-help' | null;
  primary?: SheetAction | null;
  secondary?: SheetAction | null;
}) {
  useAnnouncement(alert && visible ? (popy ? `${title}. ${body ?? ''}` : body) : null);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      inScreen={inScreen}
      close="none"
      eyebrow={eyebrow ?? undefined}
      // Sous sa Popy, centré, un refus du stand porte son titre (e03).
      title={popy ? undefined : title}
      footer={
        primary || secondary ? (
          <SheetFooter>
            <View style={{ gap: 8 }}>
              {primary ? (
                <Button
                  block
                  variant="primary"
                  label={primary.label}
                  icon={primary.icon}
                  loading={primary.loading}
                  disabled={primary.disabled}
                  onPress={primary.onPress}
                />
              ) : null}
              {secondary ? (
                <Button
                  block
                  variant="tertiary"
                  label={secondary.label}
                  disabled={secondary.disabled}
                  onPress={secondary.onPress}
                />
              ) : null}
            </View>
          </SheetFooter>
        ) : undefined
      }
    >
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 16, paddingBottom: 4 }}>
        {loading ? (
          <View style={{ paddingVertical: 32, alignItems: 'center' }}>
            <Spinner />
          </View>
        ) : (
          <>
            {back ? (
              <View style={{ alignItems: 'center' }}>
                <Vignette
                  vignette={back.vignette}
                  series={back.series}
                  width={BACK_WIDTH}
                  side="dos"
                />
              </View>
            ) : null}
            {popy ? (
              <View style={{ alignItems: 'center', gap: 12 }}>
                <PopyImage mood={popy} size={POPY_SIZE} />
                <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
                  {title}
                </Text>
              </View>
            ) : null}
            {body ? (
              <Text
                variant="body-l"
                color={popy ? 'text-secondary' : alert ? 'text-danger' : 'text-primary'}
                accessibilityLiveRegion={alert ? 'polite' : undefined}
                style={{ textAlign: back || popy ? 'center' : 'left' }}
              >
                {body}
              </Text>
            ) : null}
            {link === 'card-help' ? <CardHelpLink /> : null}
          </>
        )}
      </ScrollView>
    </Sheet>
  );
}

/**
 * « Un souci avec ta carte ? Écris-nous » (q03, refus n°4) : le lien d'un
 * bouton tertiaire, sur une ligne comme au dessin. Le bouton passe à la ligne
 * au-delà de 34 signes, et celui-ci en a 35 ; ici il ne se coupe que s'il ne
 * tient pas, au plus grand texte.
 */
export function CardHelpLink() {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={CARD_HELP_LABEL}
      accessibilityHint="Ouvre un e-mail à l’équipe."
      onPress={() => void Linking.openURL(CARD_HELP_MAIL)}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
    >
      <Text variant="label-l" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>
        {CARD_HELP_LABEL}
      </Text>
    </Pressable>
  );
}
