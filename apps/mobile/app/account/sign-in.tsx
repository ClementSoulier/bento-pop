import { useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  CodeField,
  Dialog,
  Popy,
  Text,
  TextField,
  resizedTextStyle,
  useFontScale,
} from '@/design';
import {
  AccountPrimary,
  AccountScreen,
  AccountSecondary,
} from '@/components/account/AccountScreen';
import {
  CODE_LENGTH,
  accountErrorMessage,
  isCompleteCode,
  isValidEmail,
  keptEmail,
  maskEmail,
  normalizeEmail,
} from '@/lib/account';
import { captchaCancelled } from '@/lib/captcha';
import { warningFeedback } from '@/lib/haptics';
import { webOr } from '@/lib/on-web';
import { useFocusSoon, useResendCountdown } from '@/lib/use-resend-countdown';
import { sendSignInCode, signInWithCode } from '@/state/account-flow';
import { useDraft } from '@/state/draft';
import { formMemory } from '@/state/form-memory';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';

type Step = 'warning' | 'email' | 'code';

/**
 * « J'ai déjà un compte », chantier 28 (D2, D9) : retrouver un compte gardé
 * depuis un autre téléphone, ou après une réinstallation. Ouvert depuis
 * l'accueil, l'écran du pseudo et Réglages.
 *
 * Ce téléphone a déjà un compte, créé à son lancement. Vide, il est effacé
 * à la bascule (D2), et seul le brouillon est à perdre, ce que l'écran dit.
 * S'il a déjà publié, il ne s'abandonne pas en silence (D9) : on le garde
 * d'abord avec une autre adresse, ou on le supprime en connaissance de cause.
 * Rien ne s'efface avant que le code soit juste.
 *
 * Depuis le chantier 34 (`a05` à `a08`, lot 2), au dessin du design ; la
 * confirmation de suppression passe de l'alerte du système au `Dialog`, Popy
 * « gêné » (D2, D18). La logique ne bouge pas (D5).
 */
export default function SignInScreen() {
  const showToast = useToast((s) => s.show);
  const profile = useSession((s) => s.profile);
  const user = useSession((s) => s.user);
  const hasDraft = useDraft((s) => Object.values(s.slots).some(Boolean));
  const fontScale = useFontScale();

  // Un compte gardé ne se perd pas en en retrouvant un autre : il se
  // retrouvera de son code. L'avertissement de D9 ne vaut que pour un anonyme.
  const warn = Boolean(profile) && keptEmail(user) === null;
  // Sur le web, la page rechargée pendant qu'on lisait son mail attend toujours
  // le code (chantier 51, D3) ; dans l'app, cette mémoire est vide.
  const [waited] = useState(() => (warn ? null : formMemory.wait('sign-in')));
  const [step, setStep] = useState<Step>(warn ? 'warning' : waited ? 'code' : 'email');
  // L'adresse déjà tapée sur l'écran d'à côté, « Choisis ton pseudo » du web.
  const [email, setEmail] = useState(() => formMemory.form()?.email ?? '');
  const [sentTo, setSentTo] = useState<string | null>(waited?.email ?? null);
  const [sentAt, setSentAt] = useState<number | null>(waited?.sentAt ?? null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const afterDialog = useRef<(() => void) | null>(null);
  const wait = useResendCountdown(sentAt);
  const codeInput = useRef<TextInput>(null);
  useFocusSoon(codeInput, step === 'code');

  const send = async (target: string) => {
    const normalized = normalizeEmail(target);
    if (!isValidEmail(normalized)) {
      setError(accountErrorMessage({ code: 'email_address_invalid' }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendSignInCode(normalized);
      const at = Date.now();
      formMemory.saveWait('sign-in', { email: normalized, sentAt: at });
      setSentTo(normalized);
      setSentAt(at);
      setCode('');
      setStep('code');
    } catch (e) {
      console.warn('[compte] reconnexion, envoi du code', e);
      // La feuille du captcha fermée : rien à dire, on peut renvoyer.
      if (!captchaCancelled(e)) setError(accountErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (value: string) => {
    if (!sentTo || !isCompleteCode(value)) return;
    setBusy(true);
    setError(null);
    try {
      // Un compte gardé ne s'efface jamais par ici : seul celui de ce
      // téléphone, anonyme, vide ou supprimé en connaissance de cause.
      await signInWithCode(sentTo, value, { dropCurrent: keptEmail(user) === null });
      showToast('Compte retrouvé', { variant: 'success' });
      router.replace('/');
    } catch (e) {
      console.warn('[compte] reconnexion, vérification du code', e);
      setError(accountErrorMessage(e));
      setBusy(false);
    }
  };

  const onCode = (value: string) => {
    setCode(value);
    setError(null);
    if (isCompleteCode(value)) void confirm(value);
  };

  if (step === 'warning') {
    return (
      <AccountScreen key="avertissement" fallback="/">
        <Popy mood="gene" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          J’ai déjà un compte
        </Text>
        <Text variant="body-l">
          {webOr('Le compte de ce navigateur,', 'Le compte de ce téléphone,')}{' '}
          <Text variant="body-l" weight={600}>
            {`@${profile?.pseudo ?? ''}`}
          </Text>
          , a déjà publié. Si tu retrouves ton autre compte, celui-ci sera perdu.
        </Text>
        {/* La précision en 15/21, que le guide ne nomme pas. */}
        <Text
          variant="subhead"
          color="text-secondary"
          style={resizedTextStyle('subhead', fontScale, 15, 21)}
        >
          Garde-le d’abord avec une autre adresse : tu pourras passer de l’un à l’autre.
        </Text>
        <AccountPrimary label="Le garder d’abord" onPress={() => router.replace('/account/keep')} />
        <AccountSecondary>
          <Button
            variant="tertiary-danger"
            size="md"
            label="Le supprimer et continuer"
            onPress={() => {
              setConfirming(true);
              // L'ouverture d'une confirmation destructive, le retour du guide.
              warningFeedback();
            }}
          />
        </AccountSecondary>
        <Dialog
          visible={confirming}
          mood="gene"
          title={`Supprimer @${profile?.pseudo ?? ''} ?`}
          message="Son pseudo, ses bentos et ses propositions seront effacés au moment où tu retrouveras ton autre compte. Cette action est irréversible."
          actions={[
            {
              label: 'Supprimer et continuer',
              variant: 'danger',
              onPress: () => {
                // L'adresse une fois la boîte sortie, qui ne disparaît pas avec l'étape.
                afterDialog.current = () => setStep('email');
                setConfirming(false);
              },
            },
            { label: 'Annuler', variant: 'secondary', onPress: () => setConfirming(false) },
          ]}
          onCancel={() => setConfirming(false)}
          onHidden={() => {
            const run = afterDialog.current;
            afterDialog.current = null;
            run?.();
          }}
        />
      </AccountScreen>
    );
  }

  if (step === 'email') {
    return (
      <AccountScreen key="adresse" fallback="/">
        <Text variant="title-1" accessibilityRole="header">
          J’ai déjà un compte
        </Text>
        <Text variant="body-l">Saisis l’adresse qui garde ton compte. On t’y envoie un code.</Text>
        <TextField
          label="Adresse email"
          placeholder="ton@adresse.fr"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setError(null);
          }}
          onSubmitEditing={() => void send(email)}
          editable={!busy}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          error={error ?? undefined}
          helper={
            hasDraft && !profile && keptEmail(user) === null
              ? webOr(
                  'Le brouillon de ce navigateur sera remplacé par ton compte.',
                  'Le brouillon de ce téléphone sera remplacé par ton compte.',
                )
              : undefined
          }
        />
        <AccountPrimary
          label={busy ? 'Envoi…' : 'Recevoir un code'}
          loading={busy}
          disabled={busy || email.trim() === ''}
          onPress={() => void send(email)}
        />
      </AccountScreen>
    );
  }

  return (
    <AccountScreen key="code" fallback="/">
      <Text variant="title-1" accessibilityRole="header">
        Ton code
      </Text>
      <Text variant="body-l">
        {`Code envoyé à ${sentTo ? maskEmail(sentTo) : ''}. Il est valable 10 minutes.`}
      </Text>
      <CodeField
        ref={codeInput}
        value={code}
        onChangeText={onCode}
        length={CODE_LENGTH}
        label="Code reçu par mail, 6 chiffres"
        autoFocus
        editable={!busy}
        error={error ?? undefined}
      />
      <AccountPrimary
        label={busy ? 'Connexion…' : 'Retrouver mon compte'}
        loading={busy}
        disabled={busy || !isCompleteCode(code)}
        onPress={() => void confirm(code)}
      />
      <AccountSecondary>
        <Button
          variant="tertiary"
          size="md"
          label={wait > 0 ? `Renvoyer le code dans ${wait} s` : 'Renvoyer le code'}
          disabled={busy || wait > 0 || !sentTo}
          onPress={() => sentTo && void send(sentTo)}
        />
        <Button
          variant="tertiary"
          size="md"
          label="Changer d’adresse"
          disabled={busy}
          onPress={() => {
            formMemory.clearWait('sign-in');
            setStep('email');
            setSentTo(null);
            setSentAt(null);
            setCode('');
            setError(null);
          }}
        />
      </AccountSecondary>
    </AccountScreen>
  );
}
