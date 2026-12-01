import { useEffect, useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  Button,
  Dialog,
  FieldError,
  PopyPicks,
  Screen,
  Text,
  TextField,
  type PopyPicksOption,
} from '@/design';
import { LargeTitlePage } from '@/components/LargeTitlePage';
import { useToast } from '@/components/primitives';
import { POPY_CHOICES, type Popy } from '@/lib/popy-avatar';
import { PSEUDO_MAX, checkPseudoAvailability, type PseudoCheck } from '@/lib/pseudo';
import {
  DISPLAY_NAME_MAX,
  ProfileWriteFailure,
  changePseudo,
  displayNameLength,
  formatChangeDate,
  nameAction,
  nextPseudoChangeAt,
  profileWriteMessage,
  pseudoFieldMessage,
  writeAvatar,
  writeDisplayName,
  type FieldMessage,
  type ProfileWriteError,
} from '@/lib/profile-edit';
import { refreshPublicViews } from '@/lib/public-bento-query';
import { useSocialLinksEnabled } from '@/components/social-links/use-social-links';
import {
  SOCIAL_LINKS_ROOT,
  fetchSocialLinks,
  setSocialLinks,
  socialLinksKey,
} from '@/lib/social-link-actions';
import {
  SOCIAL_LABELS,
  SOCIAL_NETWORKS,
  readHandleInput,
  socialErrorFor,
  type SocialNetworkName,
} from '@/lib/social-links';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

const TITLE = 'Modifier le profil';

/** Les six Popy de `g09`, sous leurs noms : les clés sont des humeurs du design. */
const POPY_OPTIONS: readonly PopyPicksOption[] = POPY_CHOICES.map((popy) => ({
  key: popy.key,
  mood: popy.key,
  label: popy.name,
}));

function failureReason(e: unknown): ProfileWriteError {
  return e instanceof ProfileWriteFailure ? e.reason : { kind: 'unknown' };
}

const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'));

/** Un pseudo qui attend sa confirmation, et le changement suivant s'il part. */
type PseudoAsk = { next: string; after: Date | null };

/**
 * Modifier son profil, chantier 21 (D4, D5, D7) : le Popy, le nom affiché et
 * le pseudo, chacun enregistré à part par sa fonction de la base, qui en tient
 * les règles. Ouvert par le crayon de l'onglet Profil. Le chantier 25 y ajoute
 * ses réseaux, sous le nom (D10).
 *
 * Le Popy s'enregistre au tap, comme un interrupteur des réglages : un autre
 * tap le défait. Le nom et le pseudo ont leur bouton, et le pseudo se
 * confirme : ses anciens liens mèneront au nouveau, et le suivant attendra
 * 30 jours.
 *
 * Refait au design au chantier 34 (`g09`), sa logique intacte (D5) : le grand
 * titre qui se replie (D9), les six `PopyPick` en groupe de boutons radio (D20),
 * les `TextField` du design, leur aide, leur compteur et leur erreur, les
 * boutons secondaires. Sous le pli (D7), l'enregistrement des réseaux et le
 * pseudo, au dessin de ce que la maquette montre ; bloqué, le pseudo en lecture.
 * « Passer à @… ? » passe en `Dialog` (D2, D18).
 */
export default function EditProfileScreen() {
  const profile = useSession((s) => s.profile);
  const setProfile = useSession((s) => s.setProfile);
  const refreshProfile = useSession((s) => s.refreshProfile);
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);

  const socialOn = useSocialLinksEnabled();
  const pseudo = profile?.pseudo ?? '';
  const [name, setName] = useState(profile?.display_name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [savingPopy, setSavingPopy] = useState(false);
  const [pseudoInput, setPseudoInput] = useState(pseudo);
  const [check, setCheck] = useState<PseudoCheck>({ status: 'idle' });
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [savingPseudo, setSavingPseudo] = useState(false);
  // La confirmation du pseudo : gardée pendant que la boîte sort, son titre ne
  // change pas sous les yeux ; ce qu'elle lance attend qu'elle soit sortie.
  const [pseudoAsk, setPseudoAsk] = useState<PseudoAsk | null>(null);
  const [asking, setAsking] = useState(false);
  const afterDialog = useRef<(() => void) | null>(null);

  // Comme à la publication : la base répond 350 ms après la dernière touche.
  // Son pseudo actuel ne se vérifie pas, il n'y a rien à changer.
  useEffect(() => {
    setPseudoError(null);
    if (pseudoInput.trim() === pseudo) {
      setCheck({ status: 'idle' });
      return;
    }
    setCheck({ status: 'checking' });
    let cancelled = false;
    const t = setTimeout(async () => {
      const result = await checkPseudoAvailability(pseudoInput);
      if (!cancelled) setCheck(result);
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [pseudoInput, pseudo]);

  if (!profile) {
    return (
      <Screen>
        <LargeTitlePage title={TITLE} onBack={back}>
          <View style={{ paddingHorizontal: 16 }}>
            <Text variant="body" color="text-secondary">
              {profileWriteMessage({ kind: 'auth' }, 'name')}
            </Text>
          </View>
        </LargeTitlePage>
      </Screen>
    );
  }

  const shownPopy = popyKeyFor(pseudo, profile.avatar);
  const nextChange = nextPseudoChangeAt(profile.pseudo_changed_at);
  const action = nameAction(name, profile.display_name);
  const nameMessage = nameError ?? (action.kind === 'invalid' ? action.message : null);
  const pseudoMessage: FieldMessage | null = pseudoError
    ? { text: pseudoError, tone: 'error' }
    : pseudoFieldMessage(check);

  const choosePopy = async (popy: Popy) => {
    if (savingPopy || popy.key === shownPopy) return;
    const before = profile.avatar;
    setSavingPopy(true);
    // Tout de suite à l'écran, rendu si l'écriture échoue.
    setProfile({ ...profile, avatar: popy.key });
    try {
      const stored = await writeAvatar(supabase, popy.key);
      const latest = useSession.getState().profile;
      if (latest) setProfile({ ...latest, avatar: stored });
      refreshPublicViews(queryClient);
      showToast(`${popy.name} enregistré`, { variant: 'success' });
    } catch (e) {
      console.warn('[profil] Popy', e);
      const latest = useSession.getState().profile;
      if (latest) setProfile({ ...latest, avatar: before });
      showToast(profileWriteMessage(failureReason(e), 'avatar'), { variant: 'danger' });
    } finally {
      setSavingPopy(false);
    }
  };

  const saveName = async () => {
    if (savingName || action.kind === 'none' || action.kind === 'invalid') return;
    Keyboard.dismiss();
    setSavingName(true);
    setNameError(null);
    try {
      const stored = await writeDisplayName(supabase, name);
      const latest = useSession.getState().profile;
      if (latest) setProfile({ ...latest, display_name: stored });
      setName(stored ?? '');
      refreshPublicViews(queryClient);
      showToast(stored ? 'Nom enregistré' : 'Nom retiré', { variant: 'success' });
    } catch (e) {
      console.warn('[profil] nom', e);
      setNameError(profileWriteMessage(failureReason(e), 'name'));
    } finally {
      setSavingName(false);
    }
  };

  const savePseudo = async (next: string) => {
    setSavingPseudo(true);
    setPseudoError(null);
    try {
      // Le Popy affiché, que la base fige s'il n'a jamais été choisi :
      // changer de pseudo ne change pas de visage (D7).
      const stored = await changePseudo(supabase, next, shownPopy);
      const latest = useSession.getState().profile;
      if (latest) {
        setProfile({
          ...latest,
          pseudo: stored,
          avatar: latest.avatar ?? shownPopy,
          pseudo_changed_at: new Date().toISOString(),
        });
      }
      // La ligne de la base fait foi, dates comprises.
      void refreshProfile();
      refreshPublicViews(queryClient);
      showToast(`Tu es maintenant @${stored}`, { variant: 'success' });
    } catch (e) {
      console.warn('[profil] pseudo', e);
      const reason = failureReason(e);
      setPseudoError(profileWriteMessage(reason, 'pseudo'));
      // Changé depuis un autre téléphone : la ligne relue donne la date, et
      // l'écran passe de lui-même à « Prochain changement possible le… ».
      if (reason.kind === 'too-soon') void refreshProfile();
    } finally {
      setSavingPseudo(false);
    }
  };

  const confirmPseudo = () => {
    const next = pseudoInput.trim();
    if (savingPseudo || check.status !== 'available') return;
    Keyboard.dismiss();
    // Le changement suivant, si celui-ci part maintenant.
    setPseudoAsk({ next, after: nextPseudoChangeAt(new Date().toISOString()) });
    setAsking(true);
  };

  return (
    <Screen>
      <LargeTitlePage
        title={TITLE}
        onBack={back}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={{ gap: 22, paddingHorizontal: 16 }}>
          {/* Le Popy, enregistré au tap. */}
          <View style={{ gap: 12 }}>
            <Text variant="eyebrow" color="text-secondary" accessibilityRole="header">
              Ton Popy
            </Text>
            <PopyPicks
              label="Ton Popy"
              options={POPY_OPTIONS}
              selected={shownPopy}
              disabled={savingPopy}
              onSelect={(key) => {
                const popy = POPY_CHOICES.find((choice) => choice.key === key);
                if (popy) void choosePopy(popy);
              }}
            />
          </View>

          {/* Le nom, facultatif (D4). */}
          <View style={{ gap: 10 }}>
            <TextField
              label="Ton nom"
              placeholder="Facultatif"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setNameError(null);
              }}
              counter={`${displayNameLength(name)} / ${DISPLAY_NAME_MAX}`}
              helper="Il s’affiche à côté de la date de ton bento, sur ta page et dans « La table »."
              error={nameMessage ?? undefined}
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void saveName()}
            />
            <View style={{ flexDirection: 'row' }}>
              <Button
                variant="secondary"
                size="md"
                label={
                  savingName
                    ? 'Enregistrement…'
                    : action.kind === 'remove'
                      ? 'Retirer le nom'
                      : 'Enregistrer le nom'
                }
                loading={savingName}
                disabled={action.kind === 'none' || action.kind === 'invalid'}
                onPress={() => void saveName()}
              />
            </View>
          </View>

          {socialOn ? <SocialSection userId={profile.id} /> : null}

          {/* Le pseudo, une fois tous les 30 jours au plus (D5). */}
          {nextChange ? (
            <TextField
              label="Ton pseudo"
              prefix="@"
              value={pseudo}
              readOnly
              helper={`Prochain changement possible le ${formatChangeDate(nextChange)}.`}
            />
          ) : (
            <View style={{ gap: 10 }}>
              <View style={{ gap: 8 }}>
                <TextField
                  label="Ton pseudo"
                  prefix="@"
                  value={pseudoInput}
                  onChangeText={setPseudoInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  maxLength={PSEUDO_MAX}
                  accessibilityHint="3 à 20 caractères : lettres, chiffres, points et underscores"
                  returnKeyType="done"
                  // L'adresse tant qu'il n'y a rien d'autre à dire, la vérification
                  // à sa place, le compteur à droite, comme à la publication.
                  helper={
                    pseudoMessage === null
                      ? `bento-pop.com/u/${pseudoInput.trim() || pseudo}`
                      : pseudoMessage.tone === 'neutral'
                        ? pseudoMessage.text
                        : undefined
                  }
                  success={pseudoMessage?.tone === 'ok' ? pseudoMessage.text : undefined}
                  error={pseudoMessage?.tone === 'error' ? pseudoMessage.text : undefined}
                  helperRight={`${pseudoInput.trim().length} / ${PSEUDO_MAX}`}
                />
                <Text variant="footnote" color="text-secondary">
                  Les liens déjà partagés mèneront à ton nouveau pseudo. Ensuite, plus de changement
                  pendant 30 jours.
                </Text>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <Button
                  variant="secondary"
                  size="md"
                  label={savingPseudo ? 'Changement…' : 'Changer de pseudo'}
                  loading={savingPseudo}
                  disabled={check.status !== 'available'}
                  onPress={confirmPseudo}
                />
              </View>
            </View>
          )}
        </View>
      </LargeTitlePage>

      <Dialog
        visible={asking}
        mood="content"
        title={`Passer à @${pseudoAsk?.next ?? ''} ?`}
        message={
          `Les liens déjà partagés mèneront à @${pseudoAsk?.next ?? ''}, et personne d’autre ne pourra prendre @${pseudo}.` +
          (pseudoAsk?.after
            ? ` Prochain changement possible le ${formatChangeDate(pseudoAsk.after)}.`
            : '')
        }
        actions={[
          {
            label: 'Changer',
            onPress: () => {
              const next = pseudoAsk?.next;
              if (next) afterDialog.current = () => void savePseudo(next);
              setAsking(false);
            },
          },
          { label: 'Annuler', variant: 'secondary', onPress: () => setAsking(false) },
        ]}
        onCancel={() => setAsking(false)}
        onHidden={() => {
          const run = afterDialog.current;
          afterDialog.current = null;
          run?.();
        }}
      />
    </Screen>
  );
}

/** Sous les champs des réseaux, l'aide et l'erreur à 8, comme l'aide d'un champ. */
const UNDER_FIELD = { marginTop: -4 } as const;

/**
 * Ses réseaux, chantier 25 (D4, D6, D10) : un champ par réseau, son pseudo
 * ou l'adresse de son profil, un seul bouton pour les deux. Un champ vide
 * délie ; un refus, de l'écran ou de la base, se lit sous son champ.
 */
function SocialSection({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);
  const stored = useQuery({
    queryKey: socialLinksKey(userId, userId),
    queryFn: () => fetchSocialLinks(supabase, userId),
  });
  // `null` tant que la base n'a pas répondu : les champs attendent ses
  // valeurs pour ne pas effacer un lien qu'ils n'auraient pas encore lu.
  const [inputs, setInputs] = useState<Record<SocialNetworkName, string> | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SocialNetworkName, string>>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (inputs === null && stored.isFetched) {
      setInputs({ instagram: stored.data?.instagram ?? '', tiktok: stored.data?.tiktok ?? '' });
    }
  }, [inputs, stored.isFetched, stored.data]);

  const values = inputs ?? { instagram: '', tiktok: '' };
  const parsed = {
    instagram: readHandleInput('instagram', values.instagram),
    tiktok: readHandleInput('tiktok', values.tiktok),
  };
  const current = { instagram: stored.data?.instagram ?? null, tiktok: stored.data?.tiktok ?? null };
  const invalid = SOCIAL_NETWORKS.some((n) => !parsed[n].ok);
  const changed = SOCIAL_NETWORKS.some((n) => {
    const field = parsed[n];
    return field.ok && field.handle !== current[n];
  });

  const save = async () => {
    if (saving || inputs === null || invalid || !changed) return;
    const instagram = parsed.instagram.ok ? parsed.instagram.handle : null;
    const tiktok = parsed.tiktok.ok ? parsed.tiktok.handle : null;
    Keyboard.dismiss();
    setSaving(true);
    setErrors({});
    setGeneral(null);
    try {
      const kept = await setSocialLinks(supabase, instagram, tiktok);
      setInputs({ instagram: kept.instagram ?? '', tiktok: kept.tiktok ?? '' });
      await queryClient.invalidateQueries({ queryKey: [SOCIAL_LINKS_ROOT] });
      refreshPublicViews(queryClient);
      showToast(kept.instagram || kept.tiktok ? 'Réseaux enregistrés' : 'Réseaux retirés', { variant: 'success' });
    } catch (e) {
      console.warn('[profil] réseaux', e);
      const { network, message } = socialErrorFor(e);
      if (network) setErrors({ [network]: message });
      else setGeneral(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Text variant="eyebrow" color="text-secondary" accessibilityRole="header">
        Tes réseaux
      </Text>
      {SOCIAL_NETWORKS.map((network) => {
        const field = parsed[network];
        return (
          <TextField
            key={network}
            label={SOCIAL_LABELS[network]}
            prefix="@"
            placeholder="ton_pseudo"
            value={values[network]}
            editable={inputs !== null && !saving}
            onChangeText={(value) => {
              setInputs({ ...values, [network]: value });
              setErrors({});
              setGeneral(null);
            }}
            error={errors[network] ?? (field.ok ? undefined : field.message)}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            keyboardType="url"
            accessibilityHint="Ton pseudo, ou l’adresse de ton profil. Vide, le lien est retiré."
            returnKeyType="done"
            onSubmitEditing={() => void save()}
          />
        );
      })}
      {general ? (
        <View style={UNDER_FIELD}>
          <FieldError message={general} />
        </View>
      ) : null}
      <Text variant="footnote" color="text-secondary" style={UNDER_FIELD}>
        Ils s’affichent sur ta page et sur bento-pop.com. Personne ne vérifie qu’ils sont à toi :
        ne mets que les tiens.
      </Text>
      <View style={{ flexDirection: 'row', marginTop: -2 }}>
        <Button
          variant="secondary"
          size="md"
          label={saving ? 'Enregistrement…' : 'Enregistrer tes réseaux'}
          loading={saving}
          disabled={inputs === null || invalid || !changed}
          onPress={() => void save()}
        />
      </View>
    </View>
  );
}
