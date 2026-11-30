import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, View, type TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, EmptyState, Sheet, SheetFooter, Skeleton, WhyField } from '@/design';
import { caseCategory } from '@/design/bento/categories';
import { publicBentoQueryKey, publicBentoQueryOptions } from '@/lib/public-bento-query';
import { cleanTitle } from '@/lib/text';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { setWhy } from '@/lib/why-actions';
import {
  WHY_WARN_REMAINING,
  canSaveWhy,
  changedWhys,
  whyErrorKey,
  whyErrorMessage,
  whyRemaining,
} from '@/lib/whys';
import { useAppStatus } from '@/state/app-status';
import { useOwnWhys } from '@/state/own-whys';
import { publicSupabase, supabase } from '@/supabase/client';

/**
 * « Tes pourquoi », chantier 12 (§5.2, D2) : une ligne par case remplie de son
 * bento, un champ d'une phrase. Ouvert depuis sa page, par l'invitation ou par
 * « Modifier ».
 *
 * Les cases et leurs items viennent de la page déjà lue, par le même cache ; les
 * pourquoi, de `my_bento_whys`, masqués compris. « Enregistrer » n'envoie que ce
 * qui a changé ; un refus se dit sous son champ, les autres s'enregistrent quand
 * même.
 *
 * Depuis le chantier 33 (`s04`, D13, D14), une feuille pleine du design sur la
 * page, dans une route transparente : un `WhyField` par case remplie, les six,
 * le lieu compris ; le compteur sous les 20 derniers caractères et « Masqué par
 * l'équipe » sous leur champ ; « Enregistrer » au pied, actif dès une
 * modification. Le clavier levé, la feuille raccourcit au-dessus de lui et
 * ramène le champ actif en vue.
 */
export default function WhysScreen() {
  const params = useLocalSearchParams<{ bentoId: string; pseudo: string; slug?: string }>();
  const bentoId = params.bentoId;
  const pseudo = params.pseudo ?? '';
  const slug = params.slug ? params.slug : null;
  const queryClient = useQueryClient();
  const offlineInset = useOfflineInset();
  const enabled = useAppStatus((s) => s.config?.whysEnabled ?? true);

  const page = useQuery(publicBentoQueryOptions(publicSupabase, pseudo, slug));
  const bento = page.data?.bento?.id === bentoId ? page.data.bento : null;
  const own = useOwnWhys((s) => s.byBento[bentoId]);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const inputs = useRef<Record<string, TextInput | null>>({});
  const seeded = useRef(false);

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte.
  const [open, setOpen] = useState(true);
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  // La route part une fois, et seulement si elle est encore là ; si la sortie de
  // la feuille n'aboutissait pas, elle part d'elle-même au bout d'une seconde.
  const leave = () => {
    if (left.current || !alive.current) return;
    left.current = true;
    router.back();
  };
  useEffect(() => {
    if (open) return;
    const fallback = setTimeout(leave, 1000);
    return () => clearTimeout(fallback);
    // `leave` ne lit que des refs : seule la fermeture compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    void useOwnWhys.getState().load(bentoId);
  }, [bentoId]);

  // Les champs partent de ce que la base garde, une fois lu.
  useEffect(() => {
    if (seeded.current || own === undefined) return;
    seeded.current = true;
    setDrafts(Object.fromEntries(Object.entries(own).map(([key, why]) => [key, why?.body ?? ''])));
  }, [own]);

  // Le clavier levé, la feuille raccourcit : le champ actif remonte en haut de
  // ce qui reste visible, sinon il passait sous le pied de la feuille.
  const scrollRef = useRef<ScrollView>(null);
  const fieldY = useRef<Record<string, number>>({});
  const focused = useRef<string | null>(null);
  const reveal = (key: string) => {
    const y = fieldY.current[key];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      if (focused.current) reveal(focused.current);
    });
    return () => shown.remove();
  }, []);

  const filled = bento ? bento.cases.filter((c) => bento.slots[c.key]) : [];
  const before = Object.fromEntries(
    Object.entries(own ?? {}).map(([key, why]) => [key, why?.body ?? '']),
  );
  const changes = changedWhys(before, drafts);
  const invalid = Object.values(drafts).some((draft) => !canSaveWhy(draft));
  const canSave = !busy && seeded.current && changes.length > 0 && !invalid;

  const save = async () => {
    if (!canSave) return;
    Keyboard.dismiss();
    setBusy(true);
    const next: Record<string, string | null> = {};
    for (const { caseKey, body } of changes) {
      try {
        const row = await setWhy(supabase, bentoId, caseKey, body);
        useOwnWhys
          .getState()
          .put(
            bentoId,
            caseKey,
            row
              ? { body: row.body, hidden: row.status === 'hidden', hiddenReason: row.hidden_reason }
              : null,
          );
        next[caseKey] = null;
      } catch (e) {
        // Un refus attendu (filtre, rythme) se dit sous son champ ; seul
        // l'inattendu se journalise.
        if (!whyErrorKey(e)) console.warn('[pourquoi] écriture', e);
        next[caseKey] = whyErrorMessage(e);
      }
    }
    setErrors(next);
    setBusy(false);
    // Les pourquoi visibles de tous se relisent avec la page.
    void queryClient.invalidateQueries({ queryKey: publicBentoQueryKey(pseudo, slug) });
    if (Object.values(next).every((error) => error === null)) {
      AccessibilityInfo.announceForAccessibility('Tes pourquoi sont enregistrés.');
      setOpen(false);
    }
  };

  const ready = enabled && !page.isError && bento !== null && own !== undefined;

  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        onHidden={leave}
        inScreen
        height="full"
        title="Tes pourquoi"
        // Trait d'union insécable : « bento-pop.com » se coupait en fin de ligne.
        subtitle="Une phrase par case, pour dire pourquoi ce choix. Elle se lit sous ta boîte, dans l’app et sur bento‑pop.com."
        footer={
          ready ? (
            <SheetFooter>
              <Button
                block
                label={busy ? 'Enregistrement…' : 'Enregistrer'}
                loading={busy}
                disabled={!canSave}
                onPress={() => void save()}
              />
            </SheetFooter>
          ) : undefined
        }
      >
        {!enabled ? (
          <Centered>
            <EmptyState size={96} message="Les pourquoi sont fermés pour le moment." />
          </Centered>
        ) : page.isError ? (
          <Centered>
            <EmptyState
              size={96}
              mood="gene"
              message="Ton bento n'a pas pu se charger."
              action="Réessayer"
              actionVariant="secondary"
              onAction={() => void page.refetch()}
            />
          </Centered>
        ) : !ready || !bento || !own ? (
          <View accessible accessibilityLabel="Chargement de tes pourquoi">
            <Skeleton kind="list" rows={3} />
          </View>
        ) : (
          // Les 16 entre deux enfants de la feuille (`.mbp-sheet__body`).
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
          >
            {filled.map((c, index) => {
              const draft = drafts[c.key] ?? '';
              const slot = bento.slots[c.key];
              const hidden = own[c.key]?.hidden && draft === (own[c.key]?.body ?? '');
              const last = index === filled.length - 1;
              return (
                <View
                  key={c.key}
                  onLayout={(event) => {
                    fieldY.current[c.key] = event.nativeEvent.layout.y;
                  }}
                >
                  <WhyField
                    ref={(node) => {
                      inputs.current[c.key] = node;
                    }}
                    category={caseCategory(c)}
                    stamp={c.stamp}
                    title={cleanTitle(slot?.title ?? '')}
                    imageUrl={slot?.imageUrl ?? null}
                    value={draft}
                    onChangeText={(value) => {
                      // Une ligne : un saut collé devient un espace, comme en base.
                      setDrafts((d) => ({ ...d, [c.key]: value.replace(/\n/g, ' ') }));
                      setErrors((e) => ({ ...e, [c.key]: null }));
                    }}
                    // Une ligne, comme `s04` : le retour passe au champ suivant.
                    returnKeyType={last ? 'done' : 'next'}
                    onSubmitEditing={() => {
                      const following = filled[index + 1];
                      if (following) inputs.current[following.key]?.focus();
                      else Keyboard.dismiss();
                    }}
                    onFocus={() => {
                      focused.current = c.key;
                      // Le clavier déjà là : rien ne le dira, la feuille défile tout de suite.
                      if (Keyboard.isVisible()) reveal(c.key);
                    }}
                    onBlur={() => {
                      if (focused.current === c.key) focused.current = null;
                    }}
                    editable={!busy}
                    helper={
                      hidden
                        ? `Masqué par l'équipe${
                            own[c.key]?.hiddenReason ? ` · ${own[c.key]?.hiddenReason}` : ''
                          }. Réécris-le pour qu'il revienne.`
                        : undefined
                    }
                    helperRight={remainingLine(draft)}
                    // Au-delà de la limite, en rouge et dit au lecteur d'écran, comme avant.
                    error={errors[c.key] ?? overLine(draft)}
                  />
                </View>
              );
            })}
          </ScrollView>
        )}
      </Sheet>
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 24 }}>{children}</View>;
}

/** Ce qu'il reste à écrire, sous les 20 derniers caractères ; rien avant ni au-delà. */
function remainingLine(text: string): string | undefined {
  const remaining = whyRemaining(text);
  if (remaining > WHY_WARN_REMAINING || remaining < 0) return undefined;
  return `${remaining} caractère${remaining > 1 ? 's' : ''} restant${remaining > 1 ? 's' : ''}`;
}

/** Ce qui dépasse la limite de 120, « 3 de trop ». */
function overLine(text: string): string | undefined {
  const remaining = whyRemaining(text);
  return remaining < 0 ? `${-remaining} de trop` : undefined;
}
