import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar, Button, Checkbox, GuestStamp, Popy, Text, TextField, popyTint } from '@/design';
import {
  AccountPrimary,
  AccountScreen,
  AccountSecondary,
} from '@/components/account/AccountScreen';
import { GUEST_BADGES_KEY } from '@/components/guest/use-guest-badges';
import { accountErrorMessage, keptEmail } from '@/lib/account';
import {
  GUEST_BADGE_LABEL,
  claimGuestProfile,
  claimSummary,
  formatGuestCode,
  guestClaimErrorMessage,
  isCompleteGuestCode,
  previewGuestClaim,
  type GuestPreview,
} from '@/lib/guest-claim';
import { webOr } from '@/lib/on-web';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useDraft } from '@/state/draft';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

const TERMS_URL = 'https://bento-pop.com/mentions-legales';
const PRIVACY_URL = 'https://bento-pop.com/confidentialite';

type Step = 'code' | 'preview' | 'keep' | 'terms';
type Found = Extract<GuestPreview, { ok: true }>;

/**
 * Récupérer un profil avec un code de l'équipe : celui composé pour un invité
 * (chantier 35, §5.2), ou son propre compte, perdu avec son téléphone
 * (chantier 50). Le code, l'aperçu du profil, le compte gardé par une adresse
 * (D3, D11), les CGU sans profil, puis la récupération. Ouvert depuis
 * l'accueil et depuis les réglages (D1, D20). L'app ne sait lequel des deux
 * c'est qu'à l'aperçu.
 *
 * Le code n'est consommé qu'à la réclamation : quitter avant ne perd rien, il
 * se ressaisit depuis les réglages. « Garder mon compte » est l'écran du
 * chantier 28, poussé tel quel (D18) ; au retour, cet écran relit la session
 * et reprend où il en était.
 */
export default function GuestCodeScreen() {
  const showToast = useToast((s) => s.show);
  const queryClient = useQueryClient();
  const kept = useSession((s) => keptEmail(s.user));
  const ensureAccount = useSession((s) => s.ensureAccount);
  const refreshProfile = useSession((s) => s.refreshProfile);
  const deviceTerms = useDraft((s) => s.termsAcceptedAt);
  const draftSlots = useDraft((s) => s.slots);
  const resetDraft = useDraft((s) => s.reset);

  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasDraft = Object.values(draftSlots ?? {}).some(Boolean);
  const device = webOr('d’appareil', 'de téléphone');

  const fail = (e: unknown) => {
    console.warn('[invité] réclamation', e);
    setError(accountErrorMessage(e));
  };

  const verify = async () => {
    if (!isCompleteGuestCode(code)) return;
    setBusy(true);
    setError(null);
    try {
      // Le compte anonyme naît ici s'il n'existe pas, captcha compris.
      const account = await ensureAccount();
      if (account.userId === null) throw account.error;
      const preview = await previewGuestClaim(supabase, code);
      if (!preview.ok) {
        setError(guestClaimErrorMessage(preview.error) ?? accountErrorMessage(null));
        return;
      }
      setFound(preview);
      setStep('preview');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const recovery = found?.recovery ?? false;
  const claim = useCallback(
    async (terms: string | null) => {
      setBusy(true);
      setError(null);
      try {
        const outcome = await claimGuestProfile(supabase, code, terms);
        if (!outcome.ok) {
          setError(guestClaimErrorMessage(outcome.error) ?? accountErrorMessage(null));
          // Un code devenu invalide entre l'aperçu et la réclamation : on le
          // redemande.
          if (outcome.error === 'guest_code_invalid') setStep('code');
          return;
        }
        // Le bento réclamé remplace le brouillon de l'appareil (D19).
        resetDraft();
        await refreshProfile();
        // Un compte retrouvé ramène ses abonnements, ses cœurs et ses succès :
        // tout ce que l'app a lu de ce téléphone est à relire.
        void queryClient.invalidateQueries(recovery ? undefined : { queryKey: GUEST_BADGES_KEY });
        showToast(recovery ? 'Compte retrouvé' : 'Profil récupéré', { variant: 'success' });
        router.replace('/(tabs)/profile');
      } catch (e) {
        fail(e);
      } finally {
        setBusy(false);
      }
    },
    [code, queryClient, recovery, refreshProfile, resetDraft, showToast],
  );

  /** Après l'aperçu, ou au retour de « Garder mon compte » : l'étape suivante. */
  const advance = useCallback(
    (preview: Found) => {
      if (!kept) {
        setStep('keep');
        return;
      }
      // Les CGU sont déjà acceptées par le profil de ce compte.
      if (preview.hasProfile || preview.mergePseudo) {
        void claim(null);
        return;
      }
      if (deviceTerms) {
        void claim(deviceTerms);
        return;
      }
      setStep('terms');
    },
    [claim, deviceTerms, kept],
  );

  // Au retour de « Garder mon compte », gardé : on reprend.
  useFocusEffect(
    useCallback(() => {
      if (step === 'keep' && kept && found) advance(found);
    }, [advance, found, kept, step]),
  );

  if (step === 'code') {
    return (
      <AccountScreen key="code">
        <Popy mood="content" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          Code de récupération
        </Text>
        <Text variant="body-l">
          L’équipe t’a envoyé un code ? Entre-le pour retrouver ton compte perdu, ou le bento de
          l’émission composé pour toi.
        </Text>
        <TextField
          label="Ton code de récupération"
          placeholder="XXXX-XXXX"
          value={code}
          onChangeText={(value) => {
            setCode(formatGuestCode(value));
            setError(null);
          }}
          onSubmitEditing={() => void verify()}
          editable={!busy}
          autoCapitalize="characters"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          maxLength={9}
          returnKeyType="go"
          error={error ?? undefined}
          helper="Il est dans le message de l’équipe."
        />
        <AccountPrimary
          label={busy ? 'Vérification…' : 'Vérifier'}
          loading={busy}
          disabled={busy || !isCompleteGuestCode(code)}
          onPress={() => void verify()}
        />
      </AccountScreen>
    );
  }

  if (!found) return null;
  const mood = popyKeyFor(found.pseudo, found.avatar);

  if (step === 'keep') {
    return (
      <AccountScreen key="garder">
        <Popy mood="intello" size={88} tilt={-4} />
        <Text variant="title-1" accessibilityRole="header">
          Garde ton compte
        </Text>
        <Text variant="body-l">
          {recovery
            ? `Cette fois, garde ton compte avec ton adresse. Tu le retrouveras même en changeant ${device}, sans passer par nous.`
            : `Pour récupérer ce profil, garde ton compte avec ton adresse. Tu le retrouveras même en changeant ${device}.`}
        </Text>
        <AccountPrimary label="Continuer" onPress={() => router.push('/account/keep')} />
      </AccountScreen>
    );
  }

  if (step === 'terms') {
    return (
      <AccountScreen key="cgu">
        <Text variant="title-1" accessibilityRole="header">
          Les règles du jeu
        </Text>
        <Text variant="body-l">
          {recovery
            ? `Avant de retrouver @${found.pseudo}, accepte les règles de la communauté, comme à ta première visite.`
            : `Le profil @${found.pseudo} devient le tien, public comme aujourd’hui. Comme tout le monde, tu suis les règles de la communauté.`}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          <Button
            variant="tertiary"
            size="md"
            label="Conditions d’utilisation"
            onPress={() => void Linking.openURL(TERMS_URL)}
          />
          <Button
            variant="tertiary"
            size="md"
            label="Confidentialité"
            onPress={() => void Linking.openURL(PRIVACY_URL)}
          />
        </View>
        <Checkbox
          checked={accepted}
          onValueChange={setAccepted}
          label="J’ai lu et j’accepte les règles de la communauté, les CGU et la politique de confidentialité."
        />
        {error ? (
          <Text variant="subhead" color="text-danger">
            {error}
          </Text>
        ) : null}
        <AccountPrimary
          label={busy ? 'Récupération…' : 'J’accepte et je récupère'}
          loading={busy}
          disabled={busy || !accepted}
          onPress={() => void claim(new Date().toISOString())}
        />
      </AccountScreen>
    );
  }

  return (
    <AccountScreen key="apercu">
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Avatar mood={mood} color={popyTint(mood)} size="xl" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {/* D23 : le tampon n'est pas un élément à part ; le titre le dit. */}
          <Text
            variant="title-2"
            accessibilityRole="header"
            accessibilityLabel={
              found.guestBadge ? `@${found.pseudo}, ${GUEST_BADGE_LABEL}` : undefined
            }
          >
            {`@${found.pseudo}`}
          </Text>
          {found.guestBadge ? <GuestStamp variant="title-2" /> : null}
        </View>
        {found.displayName ? (
          <Text variant="subhead" color="text-secondary">
            {found.displayName}
          </Text>
        ) : null}
      </View>
      <Text variant="title-1">C’est bien toi ?</Text>
      <Text variant="body-l">{claimSummary(found)}</Text>
      {!found.hasProfile && !found.mergePseudo && hasDraft ? (
        <Text variant="subhead" color="text-secondary">
          Ton brouillon sera remplacé par ce bento.
        </Text>
      ) : null}
      {error ? (
        <Text variant="subhead" color="text-danger">
          {error}
        </Text>
      ) : null}
      <AccountPrimary
        label={busy ? 'Récupération…' : 'Oui, je le récupère'}
        loading={busy}
        disabled={busy}
        onPress={() => advance(found)}
      />
      <AccountSecondary>
        <Button
          variant="tertiary"
          size="md"
          label="Ce n’est pas moi"
          disabled={busy}
          onPress={() => {
            setFound(null);
            setCode('');
            setError(null);
            setStep('code');
          }}
        />
      </AccountSecondary>
    </AccountScreen>
  );
}
