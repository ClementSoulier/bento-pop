import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { MAIN_CASES } from '@bento-pop/supabase-mobile/bento';
import {
  Bento,
  Button,
  CodeField,
  IconButton,
  Screen,
  Text,
  TextField,
  TopBar,
  useTheme,
} from '@/design';
import { useNavShape } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import {
  CODE_LENGTH,
  RESEND_DELAY_S,
  accountErrorMessage,
  isCompleteCode,
  isMailOut,
  isValidEmail,
  keptEmail,
  maskEmail,
  normalizeEmail,
} from '@/lib/account';
import { confirmKeepCode, sendKeepCode } from '@/lib/account-actions';
import { MAIN_CASE_SET } from '@/lib/case-set';
import { sharedSlots } from '@/lib/compose-slots';
import { publishFirst } from '@/lib/first-publication';
import type { CodeWait } from '@/lib/form-memory';
import { PSEUDO_MAX, generatePseudoSuggestions } from '@/lib/pseudo';
import { pseudoLine } from '@/lib/pseudo-status';
import { useFocusSoon, useResendCountdown } from '@/lib/use-resend-countdown';
import { publicBentoLabel } from '@/lib/share';
import { userErrorMessage } from '@/lib/user-error-message';
import { useDraft } from '@/state/draft';
import { formMemory } from '@/state/form-memory';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';
import { TwoSides } from './TwoSides';
import { usePseudoCheck } from './use-pseudo-check';

/**
 * Publier son premier bento depuis un navigateur, chantier 51 (D3) : le pseudo
 * et l'adresse sur le même écran, le code reçu, puis le bento sort.
 *
 * L'adresse est demandée ici, quand l'app la propose après coup : un
 * navigateur efface ce qu'il garde, Safari après sept jours sans visite, et le
 * compte avec. Deux issues quand même, pour ne retenir personne :
 *
 *   - **le mail ne part pas** (plafond d'envoi, panne) : le bento se publie
 *     sans adresse, et elle sera redemandée à la visite suivante ;
 *   - **un compte déjà gardé** : il ne manque que le pseudo.
 *
 * Aller lire son mail recharge souvent la page : le pseudo, l'adresse et
 * l'attente du code se retrouvent au retour (`state/form-memory.ts`).
 */
export function PseudoScreen() {
  const draftHydrated = useDraft((s) => s.hydrated);
  // L'adresse de l'écran se tape : le brouillon se lit avant de rien décider.
  if (!draftHydrated) return <Screen column="form">{null}</Screen>;
  return <FirstPublication />;
}

function FirstPublication() {
  const showToast = useToast((s) => s.show);
  const ensureAccount = useSession((s) => s.ensureAccount);
  const kept = useSession((s) => keptEmail(s.user));

  // Décidé à l'arrivée seulement : la publication vide le brouillon et pose le
  // profil avant d'ouvrir la page du bento. Sans les règles acceptées, l'accueil
  // d'abord : le composer s'ouvre aussi par son adresse, et le brouillon attend.
  const [nothingToPublish] = useState(() => {
    const { slots, termsAcceptedAt } = useDraft.getState();
    return (
      Boolean(useSession.getState().profile) ||
      !termsAcceptedAt ||
      MAIN_CASE_SET.some((entry) => !slots[entry.key])
    );
  });
  const [form] = useState(() => formMemory.form());
  const [pseudo, setPseudo] = useState(form?.pseudo ?? '');
  const [email, setEmail] = useState(form?.email ?? '');
  const [wait, setWait] = useState<CodeWait | null>(() => formMemory.wait('publish'));
  // Le dernier code parti : revenir à la même adresse le réattend, sans en
  // demander un autre, refusé pendant une minute.
  const lastSent = useRef(wait);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [refusals, setRefusals] = useState(0);
  const check = usePseudoCheck(pseudo, refusals);
  const suggestions = useMemo(() => generatePseudoSuggestions(pseudo), [pseudo]);
  const line = pseudoLine(pseudo, check, suggestions[suggestions.length - 1]);
  const countdown = useResendCountdown(wait?.sentAt ?? null);
  const codeInput = useRef<TextInput>(null);
  const waiting = wait !== null && kept === null;
  useFocusSoon(codeInput, waiting);

  // « Lieu : Japon, Annuler » n'a plus lieu d'être ici, et couvrait le bouton.
  useEffect(() => useToast.getState().hide(), []);

  useEffect(() => {
    if (!nothingToPublish) formMemory.saveForm({ pseudo, email });
  }, [nothingToPublish, pseudo, email]);

  if (nothingToPublish) return <Redirect href="/" />;

  const forgetWait = () => {
    formMemory.clearWait('publish');
    setWait(null);
    setCode('');
    setCodeError(null);
  };

  /** Publie ; un échec se dit, et laisse le pseudo à corriger. */
  const publish = async (addressPending: boolean) => {
    const account = await ensureAccount();
    if (account.userId === null) {
      if (account.error) {
        showToast(userErrorMessage('create-profile', account.error), {
          variant: 'danger',
          durationMs: 5000,
        });
      }
      return;
    }
    try {
      await publishFirst(pseudo, account.userId, { addressPending });
      formMemory.clearAll();
    } catch (e) {
      console.warn('[publication] premier bento', e);
      setRefusals((n) => n + 1);
      showToast(userErrorMessage('create-profile', e), { variant: 'danger', durationMs: 5000 });
    }
  };

  const send = async (target: string) => {
    const normalized = normalizeEmail(target);
    if (!isValidEmail(normalized)) {
      setEmailError(accountErrorMessage({ code: 'email_address_invalid' }));
      return;
    }
    const last = lastSent.current;
    if (
      !waiting &&
      last?.email === normalized &&
      Date.now() - last.sentAt < RESEND_DELAY_S * 1000
    ) {
      formMemory.saveWait('publish', last);
      setWait(last);
      return;
    }
    setBusy(true);
    setEmailError(null);
    setCodeError(null);
    try {
      const sent = await sendKeepCode(supabase, normalized, ensureAccount);
      // Feuille du captcha fermée, ou « Reconnecte-toi » : rien à dire ici.
      if (sent === null) return;
      const next = { email: sent, sentAt: Date.now() };
      formMemory.saveWait('publish', next);
      lastSent.current = next;
      setWait(next);
      setCode('');
    } catch (e) {
      console.warn('[publication] envoi du code', e);
      // Le mail ne peut pas partir, et le compte existe : le bento sort quand même.
      if (isMailOut(e) && useSession.getState().user) {
        await publish(true);
        return;
      }
      const message = accountErrorMessage(e);
      if (waiting) setCodeError(message);
      else setEmailError(message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (value: string) => {
    if (!wait || !isCompleteCode(value)) return;
    setBusy(true);
    setCodeError(null);
    try {
      try {
        await confirmKeepCode(supabase, wait.email, value);
      } catch (e) {
        console.warn('[publication] vérification du code', e);
        setCodeError(accountErrorMessage(e));
        return;
      }
      // Gardé : si la publication échoue, il ne reste que le pseudo à reprendre.
      forgetWait();
      await publish(false);
    } finally {
      setBusy(false);
    }
  };

  const onCode = (value: string) => {
    setCode(value);
    setCodeError(null);
    if (isCompleteCode(value)) void confirm(value);
  };

  if (waiting) {
    return (
      <Step
        key="code"
        pseudo={pseudo}
        onBack={forgetWait}
        footer={
          <>
            <Button
              block
              label={busy ? 'Publication…' : 'Publier mon bento'}
              loading={busy}
              disabled={busy || !isCompleteCode(code)}
              onPress={() => void confirm(code)}
            />
            <Button
              variant="tertiary"
              size="md"
              label={countdown > 0 ? `Renvoyer le code dans ${countdown} s` : 'Renvoyer le code'}
              style={{ alignSelf: 'center' }}
              disabled={busy || countdown > 0}
              onPress={() => void send(wait.email)}
            />
            <Button
              variant="tertiary"
              size="md"
              label="Changer d’adresse"
              style={{ alignSelf: 'center' }}
              disabled={busy}
              onPress={forgetWait}
            />
          </>
        }
      >
        <Text variant="title-1" accessibilityRole="header">
          Ton code
        </Text>
        <Text variant="body-l">
          {`Code envoyé à ${maskEmail(wait.email)}. Il est valable 10 minutes.`}
        </Text>
        <CodeField
          ref={codeInput}
          value={code}
          onChangeText={onCode}
          length={CODE_LENGTH}
          label="Code reçu par mail, 6 chiffres"
          autoFocus
          editable={!busy}
          error={codeError ?? undefined}
        />
        <WaitingNote />
      </Step>
    );
  }

  const ready = check.status === 'available' && (kept !== null || email.trim() !== '');
  const submit = () => {
    if (!ready || busy) return;
    if (kept === null) {
      void send(email);
      return;
    }
    setBusy(true);
    void publish(false).finally(() => setBusy(false));
  };

  return (
    <Step
      key="formulaire"
      pseudo={pseudo}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/compose'))}
      footer={
        <>
          <Button
            block
            label={kept !== null ? 'Publier mon bento' : 'Recevoir mon code'}
            loading={busy}
            disabled={!ready || busy}
            onPress={submit}
          />
          {/* Un compte gardé ailleurs, dans l'app ou un autre navigateur, se
              retrouve ici, avant d'en publier un second. */}
          <Button
            variant="tertiary"
            size="md"
            label="J’ai déjà un compte"
            style={{ alignSelf: 'center' }}
            disabled={busy}
            onPress={() => router.push('/account/sign-in')}
          />
        </>
      }
    >
      <View style={{ gap: 6 }}>
        <Text variant="eyebrow" color="text-secondary">
          Dernière étape
        </Text>
        <Text variant="title-1" accessibilityRole="header">
          Choisis ton pseudo.
        </Text>
      </View>
      <TextField
        label="Pseudo"
        value={pseudo}
        onChangeText={setPseudo}
        onSubmitEditing={submit}
        editable={!busy}
        prefix="@"
        placeholder="ton_pseudo"
        accessibilityHint="3 à 20 caractères, lettres, chiffres, points et underscores"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="username"
        maxLength={PSEUDO_MAX}
        helper={line.kind === 'helper' ? line.text : undefined}
        success={line.kind === 'success' ? line.text : undefined}
        error={line.kind === 'error' ? line.text : undefined}
        helperRight={`${pseudo.length} / ${PSEUDO_MAX}`}
      />
      {kept === null ? (
        <TextField
          label="Adresse email"
          placeholder="ton@adresse.fr"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setEmailError(null);
          }}
          onSubmitEditing={submit}
          editable={!busy}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="email"
          returnKeyType="send"
          error={emailError ?? undefined}
          helper="Pour retrouver ton bento si ton navigateur l’oublie. Elle n’est jamais affichée."
        />
      ) : (
        <Text variant="body" color="text-secondary">
          {`Ton compte est gardé avec ${maskEmail(kept)}.`}
        </Text>
      )}
    </Step>
  );
}

/** Le plateau composé, à côté du formulaire. */
const PLATE = 404;

/**
 * Une étape : la barre, ce qui défile, et les boutons au bas de l'écran. Sur un
 * ordinateur (planche 5), les boutons suivent les champs, et le bento qu'on
 * s'apprête à publier est à leur droite, avec l'adresse qu'il aura.
 */
function Step({
  pseudo,
  onBack,
  footer,
  children,
}: {
  pseudo: string;
  onBack: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const { size } = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useNavShape() === 'names';
  // Le brouillon se vide en publiant : le bento reste là jusqu'à sa page.
  const [slots] = useState(() => useDraft.getState().slots);
  if (wide) {
    return (
      <Screen column="form">
        <TwoSides
          gap={100}
          width={440}
          first={
            <View style={{ gap: 18 }}>
              <View style={{ alignSelf: 'flex-start', marginLeft: -12, marginBottom: -8 }}>
                <IconButton icon="caret-left" label="Retour" onPress={onBack} />
              </View>
              {children}
              <View style={{ gap: 4, marginTop: 4 }}>{footer}</View>
            </View>
          }
          second={
            <View style={{ width: PLATE, gap: 18 }}>
              <Bento
                slots={sharedSlots(MAIN_CASES, slots)}
                density="feed"
                mode="view"
                width={PLATE}
              />
              <Text variant="label-m" color="text-secondary" style={{ textAlign: 'center' }}>
                {publicBentoLabel(pseudo.trim() || 'ton_pseudo')}
              </Text>
            </View>
          }
        />
      </Screen>
    );
  }
  return (
    <Screen column="form">
      <TopBar onBack={onBack} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          gap: 16,
          paddingHorizontal: size['screen-margin'],
          paddingBottom: 24,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View
        style={{
          gap: 2,
          paddingHorizontal: size['screen-margin'],
          paddingBottom: insets.bottom + 12,
        }}
      >
        {footer}
      </View>
    </Screen>
  );
}

/** On peut partir lire son mail : cette page attend. */
function WaitingNote() {
  const { colors, radius } = useTheme();
  return (
    <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: colors['bg-sunken'] }}>
      <Text variant="subhead" color="text-secondary">
        Tu peux quitter cette page pour lire ton mail : on t’attend ici.
      </Text>
    </View>
  );
}
