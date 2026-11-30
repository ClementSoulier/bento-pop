import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { CaseMeta } from '@bento-pop/supabase-mobile/bento';
import { ActionSheet, Button, Popy, SectionHeader, Text, WhyEntry, useTheme } from '@/design';
import { caseCategory } from '@/design/bento/categories';
import { cleanTitle } from '@/lib/text';
import { whyLines, type BentoWhys, type WhyLine } from '@/lib/whys';
import { useAppStatus } from '@/state/app-status';
import { useOwnWhys } from '@/state/own-whys';

/** L'écart entre deux sections de la page d'un compte, comme `r02`. */
export const PROFILE_SECTION_GAP = 24;

/**
 * « Pourquoi ces choix », sous la boîte de la page d'un compte, chantier 12 (§5.1,
 * D1), au dessin du design (chantier 33, `r02`, `r05`) : le titre de section, puis
 * un `WhyEntry` par case expliquée, la vignette, la puce, le titre et la phrase.
 * Rien tant qu'aucune case ne l'est : la page ne change pas d'un point.
 *
 * Pour son propre bento, la section lit ses pourquoi par la session, masqués
 * compris avec leur motif (D8 du 12), porte « Modifier », et devient la carte de
 * `r02`, Popy intello et « Écrire mes pourquoi », tant qu'il n'y en a aucun (D2
 * du 12). Pour les autres, chaque pourquoi a son menu, l'`ActionSheet` du design,
 * qui mène à la feuille « Signaler » (D12, lot 5).
 */
export function WhySection({
  bentoId,
  pseudo,
  slug,
  cases,
  slots,
  whys,
  isOwn,
}: {
  bentoId: string;
  pseudo: string;
  /** Celui de la page ouverte : l'écran « Tes pourquoi » relit le même cache. */
  slug: string | null;
  cases: readonly (CaseMeta & { readonly typeKey?: string | null })[];
  slots: Readonly<Partial<Record<string, { title: string; imageUrl?: string | null }>>>;
  whys: BentoWhys;
  isOwn: boolean;
}) {
  const { colors, radius, border } = useTheme();
  const enabled = useAppStatus((s) => s.config?.whysEnabled ?? true);
  const own = useOwnWhys((s) => s.byBento[bentoId]);
  const [menuFor, setMenuFor] = useState<WhyLine | null>(null);
  // Le pourquoi à signaler, une fois le menu sorti.
  const reportWhy = useRef<string | null>(null);

  useEffect(() => {
    if (isOwn) void useOwnWhys.getState().load(bentoId);
  }, [isOwn, bentoId]);

  if (!enabled) return null;
  // Les siens dès qu'ils sont lus ; d'ici là, ce que la page a lu pour tous.
  const lines = whyLines(cases, slots, whys, isOwn && own ? own : null);
  if (lines.length === 0 && !isOwn) return null;

  const openEditor = () =>
    router.push({ pathname: '/whys/[bentoId]', params: { bentoId, pseudo, slug: slug ?? '' } });
  const metaOf = (key: string) => cases.find((c) => c.key === key);

  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: lines.length === 0 ? 12 : 4 }}>
      <SectionHeader
        title="Pourquoi ces choix"
        action={isOwn && lines.length > 0 ? 'Modifier' : undefined}
        onAction={openEditor}
      />
      {lines.length === 0 ? (
        // La carte de `r02` : `.mbp-card`, Popy intello, la phrase en 16/22, le bouton.
        <View
          style={{
            gap: 14,
            padding: 16,
            borderRadius: radius.lg,
            borderWidth: border.hairline,
            borderColor: colors['border-subtle'],
            backgroundColor: colors['bg-surface'],
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Popy mood="intello" size={56} />
            <Text variant="body" style={{ flex: 1 }}>
              Dis pourquoi ces choix, une ligne par case. C’est ce qu’on lira sous ta boîte.
            </Text>
          </View>
          <Button
            variant="primary"
            size="md"
            block
            icon="note-pencil"
            label="Écrire mes pourquoi"
            onPress={openEditor}
          />
        </View>
      ) : (
        <View>
          {lines.map((line) => {
            const meta = metaOf(line.caseKey);
            return (
              <WhyEntry
                key={line.caseKey}
                category={meta ? caseCategory(meta) : null}
                stamp={meta?.stamp}
                title={cleanTitle(line.title)}
                imageUrl={slots[line.caseKey]?.imageUrl ?? null}
                quote={line.body}
                notice={
                  line.hidden
                    ? `Masqué par l'équipe${line.hiddenReason ? ` · ${line.hiddenReason}` : ''}`
                    : null
                }
                onMore={!isOwn && line.whyId ? () => setMenuFor(line) : undefined}
              />
            );
          })}
        </View>
      )}

      {/* La feuille « Signaler » s'ouvre une fois le menu sorti : iOS refuse une
          fenêtre présentée pendant qu'une autre se ferme. */}
      <ActionSheet
        visible={menuFor !== null}
        title={menuFor ? `Pourquoi de @${pseudo}, ${menuFor.prompt}` : undefined}
        actions={
          menuFor?.whyId
            ? [
                {
                  label: 'Signaler ce pourquoi',
                  icon: 'flag',
                  onPress: () => {
                    reportWhy.current = menuFor.whyId;
                  },
                },
              ]
            : []
        }
        onClose={() => setMenuFor(null)}
        onHidden={() => {
          const whyId = reportWhy.current;
          reportWhy.current = null;
          if (whyId) {
            router.push({ pathname: '/report', params: { kind: 'why', id: whyId, pseudo } });
          }
        }}
      />
    </View>
  );
}
