import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { router } from 'expo-router';
import { Button, CodeField, Popy, Text, TextField } from '@/design';
import {
  AccountPrimary,
  AccountScreen,
  AccountSecondary,
} from '@/components/account/AccountScreen';
import { deliverSetAsideCodes } from '@/components/collection/code-claims';
import { refreshStreak } from '@/components/streak/streak-moments';
import { collectionEnabledNow } from '@/components/collection/use-collection';
import {
  CODE_LENGTH,
  accountError,
  accountErrorMessage,
  isCompleteCode,
  isValidEmail,
  keptEmail,
  maskEmail,
  normalizeEmail,
} from '@/lib/account';
import { confirmKeepCode, sendKeepCode } from '@/lib/account-actions';
import { releaseEditorialOffer } from '@/lib/keep-offer';
import { webOr } from '@/lib/on-web';
import { useFocusSoon, useResendCountdown } from '@/lib/use-resend-countdown';
import { formMemory } from '@/state/form-memory';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/**
 * Garder son compte, chantier 28 (D1, D7) : une adresse, puis le code reçu à
 * cette adresse. Le compte reste anonyme jusqu'au code juste, et son
 * identifiant ne change jamais : pseudo, bentos et propositions restent les
 * siens. Ouvert depuis Réglages, ou depuis la feuille qui suit la première
 * publication (D4).
 *
 * Une adresse déjà gardée par un autre compte est refusée par la base ; la
 * phrase propose alors « J'ai déjà un compte ».
 *
 * Depuis le chantier 34 (`a01` à `a03`, lot 2), au dessin du design : Popy
 * « intello », le champ et son aide, le code en six cases, les tertiaires sous
 * le bouton ; la logique ne bouge pas (D5).
 *
 * Un téléphone peut arriver ici sans compte : le lancement n'a pas pu le
 * créer (captcha, réseau) et aucun pseudo ne l'a encore fait naître. Il naît
 * alors à l'envoi du code, la case du captcha permise, cf. `sendKeepCode`.
 */
export default function KeepAccountScreen() {
  const showToast = useToast((s) => s.show);
  const ensureAccount = useSession((s) => s.ensureAccount);
  // Déjà gardé, par un lien profond : une autre adresse serait un changement
  // d'adresse, hors du chantier (D15 du 28). L'écran le dit, sans rien envoyer.
  const alreadyKept = useSession((s) => keptEmail(s.user));
  const [email, setEmail] = useState('');
  // Sur le web, la page rechargée pendant qu'on lisait son mail attend toujours
  // le code (chantier 51, D3) ; dans l'app, cette mémoire est vide.
  const [waited] = useState(() => (alreadyKept ? null : formMemory.wait('keep')));
  const [sentTo, setSentTo] = useState<string | null>(waited?.email ?? null);
  const [sentAt, setSentAt] = useState<number | null>(waited?.sentAt ?? null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; taken: boolean } | null>(null);
  const wait = useResendCountdown(sentAt);
  const codeInput = useRef<TextInput>(null);
  useFocusSoon(codeInput, sentTo !== null);

  // D11 du 28 : quitter cet écran, gardé ou non, laisse passer l'accord des
  // éditions qui attendait derrière la feuille.
  useEffect(() => releaseEditorialOffer, []);

  const send = async (target: string) => {
    const normalized = normalizeEmail(target);
    if (!isValidEmail(normalized)) {
      setError({ message: accountErrorMessage({ code: 'email_address_invalid' }), taken: false });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const sent = await sendKeepCode(supabase, normalized, ensureAccount);
      // Feuille du captcha fermée, ou « Reconnecte-toi » : rien à dire ici.
      if (sent === null) return;
      const at = Date.now();
      formMemory.saveWait('keep', { email: sent, sentAt: at });
      setSentTo(sent);
      setSentAt(at);
      setCode('');
    } catch (e) {
      console.warn('[compte] garder, envoi du code', e);
      setError({ message: accountErrorMessage(e), taken: accountError(e) === 'email-taken' });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (value: string) => {
    if (!sentTo || !isCompleteCode(value)) return;
    setBusy(true);
    setError(null);
    try {
      await confirmKeepCode(supabase, sentTo, value);
      formMemory.clearWait('keep');
      showToast('Compte gardé', { variant: 'success' });
      // Chantier 59 (D1) : la série qui attendait à trois jours repart.
      refreshStreak();
      // Chantier 45 (D15) : un code mis de côté arrive maintenant, son toast après celui-ci.
      if (collectionEnabledNow()) void deliverSetAsideCodes();
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/profile');
    } catch (e) {
      console.warn('[compte] garder, vérification du code', e);
      setError({ message: accountErrorMessage(e), taken: false });
      setBusy(false);
    }
  };

  // Le code se vérifie de lui-même au sixième chiffre, collé ou rempli par le
  // système compris.
  const onCode = (value: string) => {
    setCode(value);
    setError(null);
    if (isCompleteCode(value)) void confirm(value);
  };

  if (alreadyKept && sentTo === null) {
    return (
      <AccountScreen key="garde">
        <Popy mood="content" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          Compte gardé
        </Text>
        <Text variant="body-l">
          {`Ton compte est déjà gardé avec ${maskEmail(alreadyKept)}. Un code à cette adresse suffit pour le retrouver.`}
        </Text>
      </AccountScreen>
    );
  }

  if (sentTo === null) {
    return (
      <AccountScreen key="adresse">
        <Popy mood="intello" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          Garde ton compte
        </Text>
        <Text variant="body-l">
          {webOr(
            'Ajoute ton adresse email. Si ton navigateur oublie ton compte, ou sur un autre appareil, un code suffira pour retrouver ton pseudo et tes bentos.',
            'Ajoute ton adresse email. Si tu changes de téléphone ou réinstalles l’app, un code suffira pour retrouver ton pseudo et tes bentos.',
          )}
        </Text>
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
          error={error?.message}
          helper="Ton adresse ne sert qu’à garder ton compte, et à te prévenir s’il était supprimé. Elle n’est jamais affichée."
        />
        <AccountPrimary
          label={busy ? 'Envoi…' : 'Recevoir un code'}
          loading={busy}
          disabled={busy || email.trim() === ''}
          onPress={() => void send(email)}
        />
        {/* Une adresse qui garde déjà un compte : le retrouver plutôt (D10). */}
        {error?.taken ? (
          <AccountSecondary>
            <Button
              variant="tertiary"
              size="md"
              label="J’ai déjà un compte"
              onPress={() => router.replace('/account/sign-in')}
            />
          </AccountSecondary>
        ) : null}
      </AccountScreen>
    );
  }

  return (
    <AccountScreen key="code">
      <Text variant="title-1" accessibilityRole="header">
        Ton code
      </Text>
      <Text variant="body-l">
        {`Code envoyé à ${maskEmail(sentTo)}. Il est valable 10 minutes.`}
      </Text>
      <CodeField
        ref={codeInput}
        value={code}
        onChangeText={onCode}
        length={CODE_LENGTH}
        label="Code reçu par mail, 6 chiffres"
        autoFocus
        editable={!busy}
        error={error?.message}
      />
      <AccountPrimary
        label={busy ? 'Vérification…' : 'Garder mon compte'}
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
          onPress={() => void send(sentTo)}
        />
        <Button
          variant="tertiary"
          size="md"
          label="Changer d’adresse"
          disabled={busy}
          onPress={() => {
            formMemory.clearWait('keep');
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
