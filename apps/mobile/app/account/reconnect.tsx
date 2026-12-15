import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { router } from 'expo-router';
import { Button, CodeField, Dialog, FieldError, Popy, Screen, Text } from '@/design';
import {
  AccountPrimary,
  AccountScreen,
  AccountSecondary,
} from '@/components/account/AccountScreen';
import { CODE_LENGTH, accountErrorMessage, isCompleteCode, maskEmail } from '@/lib/account';
import { captchaCancelled } from '@/lib/captcha';
import { webOr } from '@/lib/on-web';
import { useFocusSoon, useResendCountdown } from '@/lib/use-resend-countdown';
import { sendSignInCode, signInWithCode } from '@/state/account-flow';
import { formMemory } from '@/state/form-memory';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';

/**
 * « Reconnecte-toi », chantier 28 (D6) : la session d'un compte gardé a été
 * refusée pour de bon, et l'app ne crée pas de compte neuf à la place.
 * L'adresse est connue, rangée sur l'appareil : un code suffit.
 *
 * « Continuer sans compte » ouvre l'app sur un compte anonyme neuf. Le compte
 * gardé n'est pas perdu : « J'ai déjà un compte » le retrouvera.
 *
 * Depuis le chantier 34 (`a09`, `a10`, lot 2), au dessin du design, sans retour
 * (D16) ; « Continuer sans compte ? » passe de l'alerte du système au `Dialog`,
 * Popy « content » (D2, D18). La logique ne bouge pas (D5).
 */
export default function ReconnectScreen() {
  const showToast = useToast((s) => s.show);
  const lost = useSession((s) => s.lostAccount);
  const continueWithoutAccount = useSession((s) => s.continueWithoutAccount);
  const email = lost?.email ?? null;

  // Sur le web, la page rechargée pendant qu'on lisait son mail attend toujours
  // le code (chantier 51, D3) ; dans l'app, cette mémoire est vide.
  const [sentAt, setSentAt] = useState<number | null>(() => {
    const waited = formMemory.wait('reconnect');
    return waited && waited.email === email ? waited.sentAt : null;
  });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const leaving = useRef(false);
  const wait = useResendCountdown(sentAt);
  const codeInput = useRef<TextInput>(null);
  useFocusSoon(codeInput, sentAt !== null);

  // Plus rien à retrouver : la session est revenue, ou on a continué sans.
  useEffect(() => {
    if (!email && !busy) router.replace('/');
  }, [email, busy]);

  if (!email) return <Screen column="form">{null}</Screen>;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendSignInCode(email);
      const at = Date.now();
      formMemory.saveWait('reconnect', { email, sentAt: at });
      setSentAt(at);
      setCode('');
    } catch (e) {
      console.warn('[compte] reconnecte-toi, envoi du code', e);
      // La feuille du captcha fermée : rien à dire, on peut renvoyer.
      if (!captchaCancelled(e)) setError(accountErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (value: string) => {
    if (!isCompleteCode(value)) return;
    setBusy(true);
    setError(null);
    try {
      await signInWithCode(email, value, { dropCurrent: false });
      showToast('Compte retrouvé', { variant: 'success' });
      router.replace('/');
    } catch (e) {
      console.warn('[compte] reconnecte-toi, vérification du code', e);
      setError(accountErrorMessage(e));
      setBusy(false);
    }
  };

  const onCode = (value: string) => {
    setCode(value);
    setError(null);
    if (isCompleteCode(value)) void confirm(value);
  };

  const withoutAccount = (
    <Button
      variant="tertiary"
      size="md"
      label="Continuer sans compte"
      disabled={busy}
      onPress={() => setConfirming(true)}
    />
  );

  // Le départ attend que la boîte soit sortie (lot 5 du 33).
  const dialog = (
    <Dialog
      visible={confirming}
      mood="content"
      title="Continuer sans compte ?"
      message={`Ton compte reste gardé. Pour le retrouver plus tard : Réglages, puis « J’ai déjà un compte », avec ${maskEmail(email)}.`}
      actions={[
        {
          label: 'Continuer',
          onPress: () => {
            leaving.current = true;
            setConfirming(false);
          },
        },
        { label: 'Annuler', variant: 'secondary', onPress: () => setConfirming(false) },
      ]}
      onCancel={() => setConfirming(false)}
      onHidden={() => {
        if (!leaving.current) return;
        leaving.current = false;
        void continueWithoutAccount().then(() => router.replace('/'));
      }}
    />
  );

  if (sentAt === null) {
    return (
      <AccountScreen key="envoi" back={false}>
        <Popy mood="gene" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          Reconnecte-toi
        </Text>
        <Text variant="body-l">
          {`Ta session a expiré ${webOr('dans ce navigateur', 'sur ce téléphone')}. Reçois un code à ${maskEmail(email)} pour retrouver ton compte.`}
        </Text>
        <AccountPrimary
          label={busy ? 'Envoi…' : 'Recevoir un code'}
          loading={busy}
          disabled={busy}
          onPress={() => void send()}
          // Un envoi refusé se dit sous le bouton, et se relit avec lui.
          accessibilityHint={error ?? undefined}
        />
        {error ? <FieldError message={error} /> : null}
        <AccountSecondary>{withoutAccount}</AccountSecondary>
        {dialog}
      </AccountScreen>
    );
  }

  return (
    <AccountScreen key="code" back={false}>
      <Text variant="title-1" accessibilityRole="header">
        Reconnecte-toi
      </Text>
      <Text variant="body-l">
        {`Code envoyé à ${maskEmail(email)}. Il est valable 10 minutes.`}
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
          disabled={busy || wait > 0}
          onPress={() => void send()}
        />
        {withoutAccount}
      </AccountSecondary>
      {dialog}
    </AccountScreen>
  );
}
