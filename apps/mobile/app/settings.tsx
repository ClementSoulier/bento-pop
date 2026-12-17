import { useMemo, useRef, useState } from 'react';
import { useGuestClaimsEnabled } from '@/components/guest/use-guest-claims-enabled';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { AccountRow, Dialog, List, ListRow, Screen, popyTint } from '@/design';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { LargeTitlePage } from '@/components/LargeTitlePage';
import { NotificationSettings } from '@/components/NotificationSettings';
import { PrivacySettings } from '@/components/PrivacySettings';
import { QuizSettings } from '@/components/QuizSettings';
import { keptEmail, maskEmail } from '@/lib/account';
import { editableBentoId, unpublishBento } from '@/lib/bento-actions';
import { exportUserData } from '@/lib/data-export';
import { warningFeedback } from '@/lib/haptics';
import { PRIVACY_URL, TERMS_URL } from '@/lib/legal-urls';
import { ON_WEB, webOr } from '@/lib/on-web';
import { openStoreReview } from '@/lib/open-store';
import { bentoName } from '@/lib/own-bento';
import { userErrorMessage } from '@/lib/user-error-message';
import { deleteAccountAndRestart, signOutAccount } from '@/state/account-flow';
import { useBento } from '@/state/bento';
import { useBlocked } from '@/state/blocked';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { usePublicationRecheck } from '@/state/use-publication-recheck';
import { publicSupabase } from '@/supabase/client';

type Confirm = 'unpublish' | 'sign-out' | 'delete';

/**
 * Les réglages du compte, chantier 21 (D3) : ce que l'onglet Profil portait
 * sous l'identité, repris tel quel, depuis que l'onglet est la page du compte.
 * C'est l'écran à part que D9 du chantier 20 attendait. Ouvert par
 * « Réglages », dans la barre du haut de l'onglet.
 *
 * Depuis le chantier 34 (`g01` à `g08`, `a04`, `a11`, lot 3), au dessin du
 * design : le grand titre, qui se replie au défilement (D9) ; des `List` à
 * en-tête, dans l'ordre de la maquette (D15) : À propos, Notifications,
 * Confidentialité, les comptes bloqués (D3), Compte, une liste sans en-tête,
 * « Supprimer mon compte » seul. Les trois confirmations passent de l'alerte du
 * système au `Dialog`, et les quatre erreurs au toast (D2). La logique ne bouge
 * pas (D5).
 */
export default function SettingsScreen() {
  const userId = useSession((s) => s.user?.id);
  const guestMarks = useGuestMarks();
  const guestClaims = useGuestClaimsEnabled();
  // Chantier 28 : l'adresse qui garde le compte, ou `null` pour un anonyme.
  const kept = useSession((s) => keptEmail(s.user));
  const publishedAt = useBento((s) => s.publishedAt);
  // Sorti de lui-même à la validation, il doit pouvoir se retirer d'ici.
  usePublicationRecheck(publishedAt !== null);
  // Chantier 16 : le bento courant et la liste, pour nommer ce sur quoi les
  // actions de cet écran agissent.
  const own = useBento((s) => s.own);
  const current = useBento((s) => s.current);
  const setPublishedAt = useBento((s) => s.setPublishedAt);
  const blockedEntries = useBlocked((s) => s.entries);
  const unblock = useBlocked((s) => s.unblock);
  const showToast = useToast((s) => s.show);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // Ce que lance une confirmation, une fois la boîte sortie (lot 5 du 33).
  const afterDialog = useRef<(() => void) | null>(null);

  // Triés : l'ordre de la liste est celui des blocages, que personne ne connaît.
  const blocked = useMemo(
    () => [...blockedEntries].sort((a, b) => a.pseudo.localeCompare(b.pseudo)),
    [blockedEntries],
  );
  // La Popy de chaque compte bloqué (D3, D18 du 33), lue à part, et seulement
  // s'il y en a : la liste des blocages ne garde que le compte et son pseudo.
  const blockedIds = blocked.flatMap((entry) => (entry.userId ? [entry.userId] : []));
  const avatars = useQuery({
    queryKey: ['blocked-avatars', blockedIds.join(',')],
    enabled: blockedIds.length > 0,
    queryFn: async () => {
      const { data, error } = await publicSupabase
        .from('users')
        .select('id, avatar')
        .in('id', blockedIds);
      if (error) throw error;
      return new Map(data.map((row) => [row.id, row.avatar]));
    },
  });

  const later = (run: () => void) => {
    afterDialog.current = run;
    setConfirm(null);
  };
  const runLater = () => {
    const run = afterDialog.current;
    afterDialog.current = null;
    run?.();
  };
  const close = () => setConfirm(null);

  const onExport = async () => {
    if (!userId) return;
    setExporting(true);
    try {
      await exportUserData(userId);
    } catch (e) {
      console.warn('[réglages] export', e);
      showToast(userErrorMessage('export', e), { variant: 'danger' });
    } finally {
      setExporting(false);
    }
  };

  /**
   * Retrait du fil. Avant ce bouton, la seule façon de ne plus être visible
   * était de supprimer son compte, ce qui est sans commune mesure. Confirmation
   * calme : le geste se rattrape d'un tap, et ne se range pas avec la
   * suppression, qui, elle, ne se rattrape pas.
   */
  const unpublish = async () => {
    if (!userId) return;
    setUnpublishing(true);
    try {
      const bentoId = await editableBentoId(userId);
      // Cet écran n'est atteignable qu'avec un bento en ligne, donc avec un
      // profil : `null` ne peut pas arriver, et s'il arrivait, ne rien faire
      // vaut mieux que lever.
      if (!bentoId) return;
      await unpublishBento(bentoId);
      setPublishedAt(null);
    } catch (e) {
      console.warn('[réglages] retrait du fil', e);
      showToast(userErrorMessage('unpublish', e), { variant: 'danger' });
    } finally {
      setUnpublishing(false);
    }
  };

  // Chantier 28, D10 : un compte gardé se quitte, et se retrouve d'un code.
  const signOut = async () => {
    setSigningOut(true);
    try {
      await signOutAccount();
      router.replace('/');
    } catch (e) {
      console.warn('[réglages] déconnexion', e);
      showToast("La déconnexion n'a pas abouti. Réessaie dans un instant.", { variant: 'danger' });
      setSigningOut(false);
    }
  };

  const remove = async () => {
    if (!userId) return;
    setDeleting(true);
    try {
      // Chantier 28, D8 : profil, compte d'authentification et adresse, en une
      // transaction, puis l'app repart de zéro. Le `Redirect` d'app/index.tsx
      // renverra vers l'accueil.
      await deleteAccountAndRestart();
      router.replace('/');
    } catch (e) {
      console.warn('[réglages] suppression de compte', e);
      showToast(userErrorMessage('delete-account', e), { variant: 'danger' });
      setDeleting(false);
    }
  };

  // Nommer le bento retiré dès qu'un compte en a plusieurs : « mon bento » ne
  // désigne plus rien de précis. Chantier 16.
  const nom = own.length > 1 && current && !current.isPrimary ? ` « ${bentoName(current)} »` : '';

  // Chantiers 35 (D20) et 50 : récupérer un profil, dans les deux états du

  // compte : un membre gardé fusionne aussi.

  const guestRow = guestClaims ? (
    <ListRow
      icon="sparkle"
      title="J’ai un code de récupération"
      onPress={() => router.push('/account/guest-code')}
    />
  ) : null;

  const unpublishRow = publishedAt ? (
    <ListRow
      icon="eye-slash"
      title={unpublishing ? 'Retrait en cours…' : 'Retirer mon bento du fil'}
      trailing={unpublishing ? 'spinner' : 'chevron'}
      onPress={unpublishing ? undefined : () => setConfirm('unpublish')}
    />
  ) : null;

  return (
    <Screen>
      <LargeTitlePage
        title="Réglages"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View style={{ gap: 24, paddingTop: 8, paddingHorizontal: 16 }}>
          {/* Chantier 55 (D4) : clair, sombre, ou comme le téléphone. */}
          <AppearanceSettings />

          <List header="À propos">
            {/* Chantier 64 : la fiche du store ; un navigateur n'a pas d'app à noter. */}
            {ON_WEB ? null : (
              <ListRow icon="star" title="Noter l’app" link onPress={openStoreReview} />
            )}
            <ListRow
              icon="sparkle"
              title="Crédits & attributions"
              onPress={() => router.push('/credits')}
            />
            <ListRow
              icon="shield-check"
              title="Politique de confidentialité"
              link
              onPress={() => void Linking.openURL(PRIVACY_URL)}
            />
            <ListRow
              icon="file-text"
              title="Conditions d’utilisation"
              link
              onPress={() => void Linking.openURL(TERMS_URL)}
            />
            <ListRow
              icon="download-simple"
              title={exporting ? 'Export en cours…' : 'Exporter mes données'}
              trailing={exporting ? 'spinner' : 'chevron'}
              onPress={exporting ? undefined : () => void onExport()}
            />
          </List>

          {/* Chantier 17, lot 4 : les deux types de notification, sur ce téléphone ;
              un navigateur n'en reçoit pas (chantier 51). */}
          {ON_WEB ? null : <NotificationSettings />}

          {/* Chantier 58 (D22) : les sons, quand les quiz sont allumés. */}
          <QuizSettings />

          {/* Chantiers 8, 20, 22, 23 et 25 : les six interrupteurs. */}
          <PrivacySettings />

          {/* Comptes bloqués (D3). Sans cette liste, bloquer était une porte à sens
              unique : le menu qui débloque vit sur la page du compte bloqué, que le
              fil et la recherche ne montrent plus. */}
          {blocked.length > 0 ? (
            <List
              header="Comptes bloqués"
              footer="Leurs bentos ne s’affichent ni dans « La table » ni dans la recherche, et ils ne peuvent plus commenter ni aimer les tiens."
              plain
            >
              {blocked.map((entry) => {
                const popy = popyKeyFor(
                  entry.pseudo,
                  entry.userId ? (avatars.data?.get(entry.userId) ?? null) : null,
                );
                return (
                  <AccountRow
                    key={entry.userId ?? entry.pseudo}
                    guest={guestMarks({ id: entry.userId, pseudo: entry.pseudo })}
                    handle={`@${entry.pseudo}`}
                    mood={popy}
                    color={popyTint(popy)}
                    trailing="none"
                    actions={[
                      {
                        label: 'Débloquer',
                        accessibilityLabel: `Débloquer @${entry.pseudo}`,
                        onPress: () => {
                          void unblock(entry);
                          showToast(`@${entry.pseudo} débloqué`, { variant: 'neutral' });
                        },
                      },
                    ]}
                  />
                );
              })}
            </List>
          ) : null}

          {/* Chantier 28 (D4, D10, D13) : garder son compte, le retrouver, ou le
              quitter une fois gardé ; l'adresse, masquée. */}
          {kept ? (
            <List header="Compte">
              <ListRow
                icon="seal-check"
                title="Compte gardé"
                detail={maskEmail(kept)}
                trailing="none"
              />
              <ListRow
                icon="sign-out"
                title={signingOut ? 'Déconnexion…' : 'Se déconnecter'}
                trailing={signingOut ? 'spinner' : 'chevron'}
                onPress={signingOut ? undefined : () => setConfirm('sign-out')}
              />
              {guestRow}
              {unpublishRow}
            </List>
          ) : (
            <>
              <List
                header="Compte"
                footer={webOr(
                  'Pour le retrouver sur un autre appareil, ou si ton navigateur l’oublie.',
                  'Pour le retrouver sur un autre téléphone, ou après une réinstallation.',
                )}
              >
                <ListRow
                  icon="lock-simple"
                  title="Garder mon compte"
                  onPress={() => router.push('/account/keep')}
                />
              </List>
              <List>
                <ListRow
                  icon="user-circle"
                  title="J’ai déjà un compte"
                  onPress={() => router.push('/account/sign-in')}
                />
                {guestRow}
                {unpublishRow}
              </List>
            </>
          )}

          <List
            footer={
              kept
                ? 'Efface définitivement ton pseudo, tes bentos, tes choix et ton adresse. Cette action est irréversible.'
                : 'Efface définitivement ton pseudo, ton bento et tes choix. Cette action est irréversible.'
            }
          >
            <ListRow
              icon="trash"
              title={deleting ? 'Suppression…' : 'Supprimer mon compte'}
              tone="danger"
              trailing={deleting ? 'spinner' : 'none'}
              onPress={
                deleting
                  ? undefined
                  : () => {
                      setConfirm('delete');
                      // L'ouverture d'une confirmation destructive, le retour du guide.
                      warningFeedback();
                    }
              }
            />
          </List>
        </View>
      </LargeTitlePage>

      <Dialog
        visible={confirm === 'unpublish'}
        mood="gene"
        title={`Retirer mon bento${nom} du fil ?`}
        message="Il disparaît de « La table » et de sa page publique. Tes cases restent en place, tu peux le republier quand tu veux."
        actions={[
          { label: 'Retirer', onPress: () => later(() => void unpublish()) },
          { label: 'Annuler', variant: 'secondary', onPress: close },
        ]}
        onCancel={close}
        onHidden={runLater}
      />
      <Dialog
        visible={confirm === 'sign-out'}
        mood="content"
        title="Se déconnecter ?"
        message={`Ton compte reste gardé : un code à ${kept ? maskEmail(kept) : ''} suffira pour le retrouver.`}
        actions={[
          { label: 'Se déconnecter', onPress: () => later(() => void signOut()) },
          { label: 'Annuler', variant: 'secondary', onPress: close },
        ]}
        onCancel={close}
        onHidden={runLater}
      />
      <Dialog
        visible={confirm === 'delete'}
        mood="gene"
        title="Supprimer mon compte ?"
        message={
          kept
            ? 'Toutes tes données seront effacées définitivement : pseudo, bentos, items sélectionnés et ton adresse email. Cette action est irréversible.'
            : 'Toutes tes données seront effacées définitivement : pseudo, bento, items sélectionnés. Cette action est irréversible.'
        }
        actions={[
          { label: 'Supprimer', variant: 'danger', onPress: () => later(() => void remove()) },
          { label: 'Annuler', variant: 'secondary', onPress: close },
        ]}
        onCancel={close}
        onHidden={runLater}
      />
    </Screen>
  );
}
