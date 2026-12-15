import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { Button, CodeInput, Screen, Text, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { deliveredReveal } from '@/components/collection/code-claims';
import { CodeReveal } from '@/components/collection/CodeReveal';
import { CardHelpLink, CodeSheet } from '@/components/collection/CodeSheet';
import {
  openCodeVignette,
  useRedeemCode,
  type CodeOutcome,
} from '@/components/collection/use-codes';
import { useCodesOpen, useMyAlbum } from '@/components/collection/use-collection';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import {
  CODE_MAX_LENGTH,
  CODE_NETWORK_ERROR,
  HAVE_A_CODE,
  codeDisplay,
  codeRefusalView,
  codeSpokenValue,
  codeVignetteArt,
  codeWaitingSheet,
  isCodeReady,
  normalizeCodeInput,
  type CodeRefusalView,
} from '@/lib/codes';
import { errorFeedback } from '@/lib/haptics';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useSession } from '@/state/session';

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
 * Un compte pas encore gardé voit son code mis de côté (D3), et la feuille
 * de q04 « Une vignette t'attend » par-dessus le champ (D14) : « Composer mon
 * bento » sans profil, « Garder mon compte » avec, ou « Plus tard ».
 *
 * Ouvert par le toast d'une remise (`remise`, D15), il ne montre que la
 * révélation du code remis.
 *
 * Les codes éteints pendant qu'il est à l'écran, il se referme.
 */
export default function CodeScreen() {
  const { remise } = useLocalSearchParams<{ remise?: string }>();
  const codesOpen = useCodesOpen();
  const focused = useIsFocused();
  const redeem = useRedeemCode();
  const { album } = useMyAlbum();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<CodeRefusalView | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(() =>
    typeof remise === 'string' ? deliveredReveal(remise) : null,
  );
  const [setAside, setSetAside] = useState<SetAside | null>(null);
  const [waitingOpen, setWaitingOpen] = useState(false);
  // « Plus tard » : la feuille descend, puis l'écran se referme.
  const leaveAfterSheet = useRef(false);
  const lostReveal = typeof remise === 'string' && added === null;
  // Le code à l'écran : une réponse arrivée après une retouche ne compte plus.
  const shownCode = useRef(code);
  shownCode.current = code;
  const lockedUntil = refusal?.next === 'locked' ? (refusal.lockedUntil ?? null) : null;

  useEffect(() => {
    // Les codes éteints ferment la saisie ; une remise se révèle quand même (D15).
    if (focused && (lostReveal || (!codesOpen && !added))) close();
  }, [focused, codesOpen, added, lostReveal]);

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
        setRefusal(codeRefusalView(outcome.refusal, useSession.getState().profile !== null));
      } else if (outcome.kind === 'set_aside') {
        setSetAside(outcome);
        setWaitingOpen(true);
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
  if (lostReveal) return null;

  const waiting = setAside ? codeWaitingSheet(setAside.about, setAside.hasProfile) : null;
  return (
    <Screen column="feed">
      <TopBar title={HAVE_A_CODE} onBack={close} />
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
      <RouteTabBar />
      {setAside && waiting ? (
        <CodeSheet
          visible={waitingOpen}
          onClose={() => {
            leaveAfterSheet.current = true;
            setWaitingOpen(false);
          }}
          onHidden={() => {
            if (leaveAfterSheet.current) close();
          }}
          eyebrow={waiting.eyebrow}
          title={waiting.title}
          body={waiting.body}
          back={{
            vignette: codeVignetteArt(setAside.vignette),
            series: { name: setAside.vignette.series_name, size: setAside.vignette.series_size },
          }}
          primary={
            setAside.hasProfile
              ? { label: waiting.primary, onPress: () => router.replace('/account/keep') }
              : {
                  label: waiting.primary,
                  icon: 'squares-four',
                  onPress: () => router.dismissTo(TAB_HREFS.compose),
                }
          }
          secondary={{
            label: waiting.secondary,
            onPress: () => {
              leaveAfterSheet.current = true;
              setWaitingOpen(false);
            },
          }}
        />
      ) : null}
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
  const width = useScreenWidth();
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
            label={refusal?.compose ? 'Composer mon bento' : 'Garder mon compte'}
            icon={refusal?.compose ? 'squares-four' : undefined}
            onPress={() =>
              refusal?.compose ? router.dismissTo(TAB_HREFS.compose) : router.push('/account/keep')
            }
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
