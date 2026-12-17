import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { List, ListRow } from '@/design';
import { useFollowsEnabled, useFollowsRefresh } from '@/components/follows/use-follows';
import { useLikersEnabled } from '@/components/social/use-bento-actions';
import { useSocialLinksEnabled } from '@/components/social-links/use-social-links';
import { useStreakEnabled } from '@/components/streak/use-streak';
import { writeFollowApproval } from '@/lib/follow-actions';
import { BENTO_MATCHES_QUERY_ROOT } from '@/lib/matches';
import { writeSearchable } from '@/lib/search';
import { writeSocialSetting } from '@/lib/social-actions';
import { SOCIAL_LINKS_ROOT, writeSocialVisible } from '@/lib/social-link-actions';
import { STREAK_QUERY_ROOT, writeStreakVisible } from '@/lib/streak-actions';
import { writeShowVisits } from '@/lib/visits';
import { useSession } from '@/state/session';
import { useSocial } from '@/state/social';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

type Setting =
  | 'show_visits'
  | 'searchable'
  | 'accept_comments'
  | 'accept_likes'
  | 'follow_approval'
  | 'social_visible'
  | 'streak_visible';

/**
 * La section Confidentialité du profil : « Afficher mes visites » (chantier 8,
 * D9) et « Apparaître dans la recherche » (chantier 20, D5). C'est la règle du
 * 15 septembre, chaque réglage de confidentialité part avec sa fonctionnalité,
 * et ils se retrouvent tous ici (chantier 20, D9) : un écran à part viendra
 * quand les chantiers 22, 23 et 25 ajouteront les leurs. Le 22 y ajoute
 * « Accepter les commentaires » et « Afficher les j'aime » (D14), le 23
 * « Valider mes abonnés » (D3), le 25 « Afficher mes réseaux » (D3), le 59
 * « Afficher ma série » (R11).
 *
 * Rien sans profil : sans pseudo, aucun bento n'est en ligne, et il n'y a
 * rien à masquer ni à retirer de la recherche.
 *
 * Depuis le chantier 34 (`g01` à `g05`, lot 3), une `List` du design : chaque
 * interrupteur en `ListRow`, son icône, sa description, et sa note quand elle
 * s'applique (D8), « Valider mes abonnés » allumé compris (`g05`).
 */
export function PrivacySettings() {
  const profile = useSession((s) => s.profile);
  const setProfile = useSession((s) => s.setProfile);
  const [busy, setBusy] = useState(false);
  const showToast = useToast((s) => s.show);
  const queryClient = useQueryClient();
  const followsOn = useFollowsEnabled();
  const refreshFollows = useFollowsRefresh();
  const socialOn = useSocialLinksEnabled();
  const likersOn = useLikersEnabled();
  const streakOn = useStreakEnabled();

  if (!profile) return null;

  const toggle = async (setting: Setting, on: boolean) => {
    if (busy) return;
    const avant = profile;
    // Tout de suite à l'écran, rendu si l'écriture échoue.
    setProfile({ ...profile, [setting]: on });
    setBusy(true);
    try {
      if (setting === 'show_visits') {
        await writeShowVisits(supabase, profile.id, on);
      } else if (setting === 'accept_comments' || setting === 'accept_likes') {
        await writeSocialSetting(supabase, profile.id, setting, on);
        // Les nombres lus montrent encore l'ancien réglage : relus tout de
        // suite, les barres gardant leur place.
        void useSocial.getState().refreshAll();
      } else if (setting === 'follow_approval') {
        await writeFollowApproval(supabase, profile.id, on);
        // Éteint, la base vient d'accepter les demandes : ses nombres et ses
        // listes changent.
        refreshFollows();
      } else if (setting === 'social_visible') {
        await writeSocialVisible(supabase, profile.id, on);
        void queryClient.invalidateQueries({ queryKey: [SOCIAL_LINKS_ROOT] });
      } else if (setting === 'streak_visible') {
        await writeStreakVisible(supabase, profile.id, on);
        void queryClient.invalidateQueries({ queryKey: [STREAK_QUERY_ROOT] });
      } else {
        await writeSearchable(supabase, profile.id, on);
        // Les matchs en cache, valables 5 minutes, le montreraient encore sur
        // cet appareil : ils se redemandent à la prochaine page ouverte.
        void queryClient.invalidateQueries({ queryKey: [BENTO_MATCHES_QUERY_ROOT] });
      }
    } catch (e) {
      console.warn(`[profil] ${setting}`, e);
      setProfile(avant);
      showToast("Le réglage n'a pas été enregistré. Réessaie.", { variant: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <List header="Confidentialité">
      <ListRow
        icon="eye"
        title="Afficher mes visites"
        subtitle="Les autres voient combien de fois ton bento a été ouvert."
        note={profile.show_visits ? undefined : 'Masquées : toi seul les vois.'}
        trailing="switch"
        checked={profile.show_visits}
        onValueChange={(on) => void toggle('show_visits', on)}
        disabled={busy}
      />
      <ListRow
        icon="magnifying-glass"
        title="Apparaître dans la recherche"
        subtitle="On te trouve dans « Trouver » et parmi ceux qui ont les mêmes goûts."
        note={
          profile.searchable
            ? undefined
            : 'Retiré de la recherche : ta page reste ouverte à qui a le lien.'
        }
        trailing="switch"
        checked={profile.searchable}
        onValueChange={(on) => void toggle('searchable', on)}
        disabled={busy}
      />
      <ListRow
        icon="chat-circle"
        title="Accepter les commentaires"
        subtitle="Sur tous tes bentos."
        note={
          profile.accept_comments
            ? undefined
            : 'Fermés : ceux déjà écrits sont masqués, et reviennent si tu les rouvres.'
        }
        trailing="switch"
        checked={profile.accept_comments}
        onValueChange={(on) => void toggle('accept_comments', on)}
        disabled={busy}
      />
      <ListRow
        icon="heart"
        title="Afficher les j’aime"
        subtitle="Le cœur et son nombre sur tes bentos."
        note={
          profile.accept_likes
            ? undefined
            : likersOn
              ? 'Masqués : personne ne peut aimer tes bentos, et tu ne vois pas qui l’a fait.'
              : 'Masqués : personne ne peut aimer tes bentos.'
        }
        trailing="switch"
        checked={profile.accept_likes}
        onValueChange={(on) => void toggle('accept_likes', on)}
        disabled={busy}
      />
      {followsOn ? (
        <ListRow
          icon="user-check"
          title="Valider mes abonnés"
          subtitle="Chaque nouvel abonné attend ton accord."
          note={
            profile.follow_approval
              ? 'Les demandes t’attendent en tête de tes abonnés. L’éteindre les accepte toutes.'
              : undefined
          }
          trailing="switch"
          checked={profile.follow_approval}
          onValueChange={(on) => void toggle('follow_approval', on)}
          disabled={busy}
        />
      ) : null}
      {socialOn ? (
        <ListRow
          icon="instagram-logo"
          title="Afficher mes réseaux"
          subtitle="Ton Instagram et ton TikTok, sur ta page et sur bento-pop.com."
          note={
            profile.social_visible
              ? undefined
              : 'Masqués : ils restent enregistrés, et toi seul les vois.'
          }
          trailing="switch"
          checked={profile.social_visible}
          onValueChange={(on) => void toggle('social_visible', on)}
          disabled={busy}
        />
      ) : null}
      {streakOn ? (
        <ListRow
          icon="bowl-steam"
          title="Afficher ma série"
          subtitle="Tes jours de série et ton record, sur ton profil."
          note={profile.streak_visible === false ? 'Masquée : toi seul la vois.' : undefined}
          trailing="switch"
          checked={profile.streak_visible !== false}
          onValueChange={(on) => void toggle('streak_visible', on)}
          disabled={busy}
        />
      ) : null}
    </List>
  );
}
