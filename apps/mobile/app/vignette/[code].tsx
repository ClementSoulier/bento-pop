import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTheme } from '@/design';
import { CodeReveal } from '@/components/collection/CodeReveal';
import { CodeSheet } from '@/components/collection/CodeSheet';
import {
  openCodeSeries,
  openCodeVignette,
  useOpenCodeLink,
  useRedeemCode,
  type CodeLinkOutcome,
  type CodeOutcome,
} from '@/components/collection/use-codes';
import {
  collectionNeedsUpdate,
  useCodesOpen,
  useMyAlbum,
} from '@/components/collection/use-collection';
import {
  CODE_LINK_REFUSED_TITLE,
  CODE_NETWORK_ERROR,
  codeBadge,
  codeFromLink,
  codeOfferSheet,
  codeRefusalView,
  codeTooOldSheet,
  codeVignetteArt,
  codeWaitingSheet,
  type CodeOrigin,
  type CodeRefusalView,
} from '@/lib/codes';
import { errorFeedback } from '@/lib/haptics';
import { vignetteLink } from '@/lib/link-sheet';
import { openStore } from '@/lib/open-store';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { useDraft } from '@/state/draft';
import { useSession } from '@/state/session';

type Offer = Extract<CodeLinkOutcome, { kind: 'offer' }>;
type Added = Extract<CodeOutcome, { kind: 'added' }>;
type SetAside = Extract<CodeOutcome, { kind: 'set_aside' }>;

type Refused = {
  kind: 'refused';
  view: CodeRefusalView;
  about: CodeOrigin | null;
};

type Stage =
  | { kind: 'loading' }
  | { kind: 'offer'; offer: Offer; adding: boolean }
  | { kind: 'waiting'; setAside: Pick<SetAside, 'vignette' | 'about' | 'hasProfile'> }
  | Refused
  | { kind: 'failed' }
  /** Une app d'avant la 2.5 : rien n'est lu, le code se redonne (49, D3). */
  | { kind: 'too_old'; code: string }
  | { kind: 'added'; outcome: Added };

const hasProfile = () => useSession.getState().profile !== null;

/** Une seconde au plus pour la sortie de la feuille, comme le signalement. */
const LEAVE_FALLBACK_MS = 1_000;

/**
 * Le lien `bento-pop.com/vignette/<code>`, chantier 45 (q04 ; §8.3 de
 * `docs/UX-45-CODES.md`) : le QR d'une carte lu par l'appareil photo, ou un
 * lien partagé. Une feuille par-dessus l'écran ouvert, dans une route
 * transparente comme le sondage.
 *
 * - Un compte gardé voit ce que donnerait le code, sans rien consommer :
 *   « Une vignette pour toi », le dos de la vignette, « L'ajouter à ma
 *   collection » ; puis la révélation (q02). « Annuler » ne touche à rien
 *   (D13).
 * - Un compte pas encore gardé voit son code mis de côté aussitôt (D3), et
 *   « Une vignette t'attend » (D14) : la feuille n'a rien à demander, la
 *   vignette arrivera quand il gardera son compte.
 * - Une app d'avant la 2.5 invite à mettre à jour et redonne le code, sans le
 *   lire ni le consommer (chantier 49, D3).
 * - Le QR du stand (chantier 46, e03) donne sa vignette d'un coup : il y a la
 *   queue derrière (E8). Ses refus ont chacun leur titre et leur Popy.
 * - Un refus s'écrit avec la phrase de q03, et sa suite. Le même lien
 *   rouvert par un compte pas gardé redit « Une vignette t'attend ».
 *
 * Un second lien ouvert pendant que la feuille est devant (la carte
 * suivante, le QR du stand visé une deuxième fois) la reprend à zéro avec son
 * code, au lieu d'en empiler une autre (46, `lib/link-sheet.ts`).
 *
 * Ouverte à froid par le lien, la route est seule : un fond jaune sous la
 * feuille, et l'entrée de l'app (`/`) à sa fermeture.
 */
export default function VignetteCodeLink() {
  const { code: raw } = useLocalSearchParams<{ code?: string | string[] }>();
  useFocusEffect(
    useCallback(() => {
      vignetteLink.setOnTop(true);
      return () => vignetteLink.setOnTop(false);
    }, []),
  );
  return <LinkSheet key={String(raw)} raw={raw} />;
}

function LinkSheet({ raw }: { raw: string | string[] | undefined }) {
  const code = useMemo(() => codeFromLink(raw), [raw]);
  const codesOpen = useCodesOpen();
  const openLink = useOpenCodeLink();
  const redeem = useRedeemCode();
  const { album } = useMyAlbum();
  const { colors } = useTheme();
  const offlineInset = useOfflineInset();
  const [stage, setStage] = useState<Stage>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // Seule dans la pile : ouverte à froid par le lien. Lu dans la pile, pas par
  // `router.canGoBack()`, qui répond encore pour l'écran d'avant au premier
  // rendu : la feuille se croyait seule sur un onglet (recette du lot 4).
  const navigation = useNavigation();
  const [standalone] = useState(() => (navigation.getState()?.index ?? 0) === 0);

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte.
  const [open, setOpen] = useState(true);
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    // Remis à chaque montage : un rechargement à chaud rejoue l'effet, et la
    // feuille fermée restait dans la pile, invisible (recette du lot 4).
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const leave = () => {
    if (left.current || !alive.current) return;
    left.current = true;
    if (standalone) router.replace('/');
    else router.back();
  };
  useEffect(() => {
    if (open) return;
    const fallback = setTimeout(leave, LEAVE_FALLBACK_MS);
    return () => clearTimeout(fallback);
    // `leave` ne lit que des refs : seule la fermeture compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Lu une fois à l'ouverture (et à « Réessayer ») : les codes éteints
  // ensuite ne défont pas une feuille déjà montrée.
  const codesOpenAtStart = useRef(codesOpen);
  codesOpenAtStart.current = codesOpen;

  useEffect(() => {
    let current = true;
    const refuse = (view: CodeRefusalView, about: Refused['about'] = null) => {
      errorFeedback();
      setStage({ kind: 'refused', view, about });
    };
    if (code === null) {
      refuse(codeRefusalView({ error: 'unknown' }));
      return;
    }
    if (collectionNeedsUpdate()) {
      setStage({ kind: 'too_old', code });
      return;
    }
    if (!codesOpenAtStart.current) {
      refuse(codeRefusalView({ error: 'disabled' }));
      return;
    }
    setStage({ kind: 'loading' });
    void (async () => {
      try {
        const seen = await openLink(code);
        if (!current) return;
        if (seen.kind === 'added') {
          setStage({ kind: 'added', outcome: seen });
          return;
        }
        if (seen.kind === 'refused') {
          const { refusal } = seen;
          // Le même lien rouvert, son code déjà mis de côté : la vignette
          // attend toujours, la feuille le redit plutôt qu'un refus (D14).
          if (refusal.error === 'already_yours' && refusal.waiting) {
            setStage({
              kind: 'waiting',
              setAside: {
                vignette: refusal.vignette,
                about: refusal.code,
                hasProfile: hasProfile(),
              },
            });
            return;
          }
          refuse(codeRefusalView(refusal, hasProfile()), 'code' in refusal ? refusal.code : null);
          return;
        }
        if (seen.kept) {
          setStage({ kind: 'offer', offer: seen, adding: false });
          return;
        }
        // Pas encore gardé : rien à demander, le code se met de côté (D3, D14).
        const used = await redeem(code);
        if (!current) return;
        if (used.kind === 'set_aside') setStage({ kind: 'waiting', setAside: used });
        else if (used.kind === 'added') setStage({ kind: 'added', outcome: used });
        else refuse(codeRefusalView(used.refusal, hasProfile()));
      } catch (error) {
        console.warn('[codes] lien', error);
        if (!current) return;
        errorFeedback();
        setStage({ kind: 'failed' });
      }
    })();
    return () => {
      current = false;
    };
  }, [code, attempt, openLink, redeem]);

  const add = async (offer: Offer) => {
    if (!code) return;
    setStage({ kind: 'offer', offer, adding: true });
    try {
      const used = await redeem(code);
      if (!alive.current) return;
      if (used.kind === 'added') setStage({ kind: 'added', outcome: used });
      else if (used.kind === 'set_aside') setStage({ kind: 'waiting', setAside: used });
      else {
        errorFeedback();
        setStage({
          kind: 'refused',
          view: codeRefusalView(used.refusal, hasProfile()),
          about: 'code' in used.refusal ? used.refusal.code : offer.about,
        });
      }
    } catch (error) {
      console.warn('[codes] lien, ajout', error);
      if (!alive.current) return;
      errorFeedback();
      setStage({ kind: 'failed' });
    }
  };

  /** « Composer mon bento » : le composer, ou l'accueil d'abord si les règles attendent. */
  const compose = () => {
    left.current = true;
    const accepted = Boolean(
      useSession.getState().profile?.terms_accepted_at ?? useDraft.getState().termsAcceptedAt,
    );
    if (!accepted) router.replace('/');
    else if (standalone) router.replace(TAB_HREFS.compose);
    else router.dismissTo(TAB_HREFS.compose);
  };

  const keep = () => {
    left.current = true;
    router.replace('/account/keep');
  };

  if (stage.kind === 'added') {
    return <CodeReveal outcome={stage.outcome} onClose={leave} />;
  }

  const close = () => setOpen(false);
  const sheet = (() => {
    switch (stage.kind) {
      case 'loading':
        return { title: CODE_LINK_REFUSED_TITLE, loading: true, secondary: 'Annuler' } as const;
      case 'offer': {
        const { offer } = stage;
        const view = codeOfferSheet(offer.about, offer.vignette.series_name);
        return {
          ...view,
          back: offer.vignette,
          primary: {
            label: stage.adding ? 'Ajout…' : view.primary,
            loading: stage.adding,
            disabled: stage.adding,
            onPress: () => void add(offer),
          },
        };
      }
      case 'waiting': {
        const { setAside } = stage;
        const view = codeWaitingSheet(setAside.about, setAside.hasProfile);
        return {
          ...view,
          back: setAside.vignette,
          primary: setAside.hasProfile
            ? { label: view.primary, onPress: keep }
            : { label: view.primary, icon: 'squares-four' as const, onPress: compose },
        };
      }
      case 'refused': {
        const { view, about } = stage;
        const vignette = view.vignette;
        const series = view.seriesId;
        return {
          // Un refus du stand a son titre ; l'étiquette y répéterait le salon.
          eyebrow: about && !view.title ? codeBadge(about) : null,
          title: view.title ?? CODE_LINK_REFUSED_TITLE,
          popy: view.popy ?? null,
          body: view.message,
          alert: true,
          link: view.next === 'mail' ? ('card-help' as const) : null,
          secondary: view.next === 'ok' ? null : 'Fermer',
          primary:
            view.next === 'see' && vignette
              ? {
                  label: 'Voir la vignette',
                  onPress: () => {
                    left.current = true;
                    openCodeVignette(album, vignette, { replace: true });
                  },
                }
              : view.next === 'keep'
                ? view.compose
                  ? {
                      label: 'Composer mon bento',
                      icon: 'squares-four' as const,
                      onPress: compose,
                    }
                  : { label: 'Garder mon compte', onPress: keep }
                : view.next === 'series' && series
                  ? {
                      label: 'Voir la série',
                      onPress: () => {
                        left.current = true;
                        openCodeSeries(series);
                      },
                    }
                  : view.next === 'ok'
                    ? { label: 'Compris', onPress: close }
                    : null,
        };
      }
      case 'too_old': {
        const view = codeTooOldSheet(stage.code);
        return { ...view, primary: { label: view.primary, onPress: openStore } };
      }
      case 'failed':
        return {
          title: CODE_LINK_REFUSED_TITLE,
          body: CODE_NETWORK_ERROR,
          alert: true,
          secondary: 'Fermer',
          primary: { label: 'Réessayer', onPress: () => setAttempt((n) => n + 1) },
        };
    }
  })();

  const back = 'back' in sheet && sheet.back ? sheet.back : null;
  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      {standalone ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -offlineInset,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: colors['bg-brand'],
          }}
        />
      ) : null}
      <CodeSheet
        visible={open}
        onClose={close}
        onHidden={leave}
        inScreen
        eyebrow={'eyebrow' in sheet ? sheet.eyebrow : null}
        title={sheet.title}
        body={'body' in sheet ? sheet.body : null}
        back={
          back
            ? {
                vignette: codeVignetteArt(back),
                series: { name: back.series_name, size: back.series_size },
              }
            : null
        }
        popy={'popy' in sheet ? sheet.popy : null}
        alert={'alert' in sheet ? sheet.alert : false}
        loading={'loading' in sheet ? sheet.loading : false}
        link={'link' in sheet ? sheet.link : null}
        primary={'primary' in sheet ? sheet.primary : null}
        secondary={
          sheet.secondary === null
            ? null
            : {
                label: sheet.secondary,
                disabled: stage.kind === 'offer' && stage.adding,
                onPress: close,
              }
        }
      />
    </View>
  );
}
