import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { Button, CodeInput, Popy, Screen, Text, TopBar, useTheme } from '@/design';
import { CodeReveal } from '@/components/collection/CodeReveal';
import {
  openCodeVignette,
  useRedeemCode,
  type CodeOutcome,
} from '@/components/collection/use-codes';
import { useCodesOpen, useMyAlbum } from '@/components/collection/use-collection';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import {
  CARD_HELP_LABEL,
  CARD_HELP_MAIL,
  CODE_MAX_LENGTH,
  CODE_NETWORK_ERROR,
  HAVE_A_CODE,
  codeDisplay,
  codeRefusalView,
  codeSpokenValue,
  isCodeReady,
  normalizeCodeInput,
  type CodeRefusalView,
} from '@/lib/codes';
import { errorFeedback } from '@/lib/haptics';
import { TAB_HREFS } from '@/lib/tab-routes';

type Added = Extract<CodeOutcome, { kind: 'added' }>;
type SetAside = Extract<CodeOutcome, { kind: 'set_aside' }>;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace(TAB_HREFS.collection);
}

/**
 * « J'ai un code », chantier 45 (q01, q03 ; §8.2 de `docs/UX-45-CODES.md`) :
 * le code dit dans l'émission ou celui d'une carte, tapé, s'utilise d'un
 * coup (D13). Accepté, la révélation (q02) prend l'écran. Refusé, la phrase
 * vient sous le champ, annoncée, avec sa suite : « Valider » de nouveau,
 * « Voir la vignette », « Écris-nous », ou tout bloqué jusqu'à l'heure dite.
 *
 * Un compte pas encore gardé voit son code mis de côté (D3, D14) : au lot 3,
 * l'écran le dit et mène à « Garder mon compte » ou « Composer mon bento » ;
 * la feuille de q04 le remplace au lot 4.
 *
 * Les codes éteints pendant qu'il est à l'écran, il se referme.
 */
export default function CodeScreen() {
  const codesOpen = useCodesOpen();
  const focused = useIsFocused();
  const redeem = useRedeemCode();
  const { album } = useMyAlbum();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<CodeRefusalView | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const [setAside, setSetAside] = useState<SetAside | null>(null);
  // Le code à l'écran : une réponse arrivée après une retouche ne compte plus.
  const shownCode = useRef(code);
  shownCode.current = code;
  const lockedUntil = refusal?.next === 'locked' ? (refusal.lockedUntil ?? null) : null;

  useEffect(() => {
    if (focused && !codesOpen && !added) close();
  }, [focused, codesOpen, added]);

  // « Trop d'essais » : champ et bouton reviennent à l'heure dite.
  useEffect(() => {
    if (lockedUntil === null) return;
    const timer = setTimeout(() => setRefusal(null), Math.max(0, lockedUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [lockedUntil]);

  const locked = lockedUntil !== null;

  const submit = async () => {
    if (!isCodeReady(code) || busy || locked) return;
    const sent = code;
    setBusy(true);
    setRefusal(null);
    setFailure(null);
    try {
      const outcome = await redeem(sent);
      if (outcome.kind === 'refused') {
        if (shownCode.current !== sent) return;
        errorFeedback();
        setRefusal(codeRefusalView(outcome.refusal));
      } else if (outcome.kind === 'set_aside') {
        setSetAside(outcome);
      } else {
        setAdded(outcome);
      }
    } catch (error) {
      console.warn('[codes] usage', error);
      if (shownCode.current !== sent) return;
      errorFeedback();
      setFailure(CODE_NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  if (added) return <CodeReveal outcome={added} onClose={close} />;

  return (
    <Screen>
      <TopBar title={HAVE_A_CODE} onBack={close} />
      {setAside ? (
        <SetAsideNotice hasProfile={setAside.hasProfile} />
      ) : (
        <CodeForm
          code={code}
          onChange={(raw) => {
            const next = normalizeCodeInput(raw);
            if (next === code) return;
            setCode(next);
            setRefusal(null);
            setFailure(null);
          }}
          busy={busy}
          locked={locked}
          error={refusal?.message ?? failure ?? undefined}
          refusal={refusal}
          onSubmit={() => void submit()}
          onSee={(vignette) => openCodeVignette(album, vignette)}
        />
      )}
      <RouteTabBar />
    </Screen>
  );
}

function CodeForm({
  code,
  onChange,
  busy,
  locked,
  error,
  refusal,
  onSubmit,
  onSee,
}: {
  code: string;
  onChange: (raw: string) => void;
  busy: boolean;
  locked: boolean;
  error: string | undefined;
  refusal: CodeRefusalView | null;
  onSubmit: () => void;
  onSee: (vignette: { id: string; seriesId: string }) => void;
}) {
  const { colors, size } = useTheme();
  const { width } = useWindowDimensions();
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const next = refusal?.next ?? 'retry';
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 32, paddingHorizontal: side, gap: 20 }}
    >
      <View style={{ gap: 8 }}>
        <Text variant="title-1" accessibilityRole="header">
          Un code, une vignette
        </Text>
        <Text variant="body-l">
          Le code dit dans l’émission, ou celui d’une carte reçue sur un salon.
        </Text>
      </View>
      <View style={{ gap: 16 }}>
        <CodeInput
          value={code}
          display={codeDisplay(code)}
          spokenValue={code ? codeSpokenValue(code) : undefined}
          onChangeText={onChange}
          placeholder="RAMUNE"
          helper="Lettres et chiffres. O et 0, I et 1 : c’est pareil."
          error={error}
          // Ouvert pendant la vérification : le clavier reste, comme après un refus.
          editable={!locked}
          maxLength={CODE_MAX_LENGTH + 4}
          autoFocus
          onSubmitEditing={onSubmit}
        />
        {next === 'see' && refusal?.vignette ? (
          <Button
            variant="secondary"
            block
            label="Voir la vignette"
            onPress={() => refusal.vignette && onSee(refusal.vignette)}
          />
        ) : next === 'mail' ? (
          <CardHelpLink />
        ) : next === 'keep' ? (
          <Button
            variant="primary"
            block
            label="Garder mon compte"
            onPress={() => router.push('/account/keep')}
          />
        ) : (
          <Button
            variant="primary"
            block
            label={busy ? 'Vérification…' : 'Valider'}
            loading={busy}
            disabled={busy || locked || !isCodeReady(code)}
            onPress={onSubmit}
          />
        )}
      </View>
      <View
        style={{ gap: 12, padding: 16, borderRadius: 20, backgroundColor: colors['bg-sunken'] }}
      >
        <Text variant="body">
          Un code d’épisode marche une fois par compte, pendant 7 jours après la diffusion. Une
          carte de salon ne marche qu’une fois.
        </Text>
        <Text variant="body" color="text-secondary">
          La carte a un QR ? Lis-le avec l’appareil photo du téléphone : il ouvre l’app sur ta
          vignette.
        </Text>
      </View>
    </ScrollView>
  );
}

/**
 * Le code d'un compte pas encore gardé, mis de côté (D3). Provisoire, lot 3 :
 * la feuille « Une vignette t'attend » de q04 le remplace au lot 4 (D14).
 */
/**
 * « Un souci avec ta carte ? Écris-nous » (q03, refus n°4) : le lien d'un
 * bouton tertiaire, sur une ligne comme au dessin. Le bouton passe à la ligne
 * au-delà de 34 signes, et celui-ci en a 35 ; ici il ne se coupe que s'il ne
 * tient pas, au plus grand texte.
 */
function CardHelpLink() {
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

function SetAsideNotice({ hasProfile }: { hasProfile: boolean }) {
  const { size } = useTheme();
  const { width } = useWindowDimensions();
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 32, paddingHorizontal: side, gap: 16 }}
    >
      <Popy mood="content" size={88} tilt={-4} />
      <Text variant="title-1" accessibilityRole="header">
        Une vignette t’attend
      </Text>
      <Text variant="body-l">
        {hasProfile
          ? 'Garde ton compte : elle arrivera dans ta collection, même demain.'
          : 'Compose ton bento, puis garde ton compte : elle arrivera dans ta collection.'}
      </Text>
      {hasProfile ? (
        <Button
          variant="primary"
          block
          label="Garder mon compte"
          onPress={() => router.replace('/account/keep')}
        />
      ) : (
        <Button
          variant="primary"
          block
          label="Composer mon bento"
          onPress={() => router.navigate(TAB_HREFS.compose)}
        />
      )}
      <Button variant="tertiary" block label="Plus tard" onPress={close} />
    </ScrollView>
  );
}
