import { useEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, View, useWindowDimensions } from 'react-native';
import { Stack, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  AccountRow,
  Button,
  EmptyState,
  Screen,
  SearchField,
  Skeleton,
  Steps,
  Text,
  TopBar,
  TradeSummary,
  VignetteGrid,
  popyTint,
  useAnnouncement,
} from '@/design';
import {
  useMyDoubles,
  useTradeGestures,
  useTradeOffers,
  useTradePartners,
} from '@/components/collection/use-trades';
import { TradeFooter, useTradeSide } from '@/components/trades/TradeFooter';
import { useTradeRefusal } from '@/components/trades/TradeRefusalSheet';
import { doubleItem, spareItem, tradeSide } from '@/components/trades/trade-items';
import { leaveTrades, useTradesGuard } from '@/components/trades/trade-nav';
import { selectionFeedback, successFeedback } from '@/lib/haptics';
import { TAB_HREFS } from '@/lib/tab-routes';
import {
  filterPartners,
  partnerLine,
  tradeSummaryLabel,
  type MyDouble,
  type Trade,
  type TradePartner,
  type TradeSpare,
} from '@/lib/trades';
import { useToast } from '@/state/toast';

/** Les quatre étapes : mon double, avec qui, sa vignette, le récapitulatif. */
type Step = 0 | 1 | 2 | 3;
const TITLES = [
  'Quel double proposes-tu ?',
  'Avec qui ?',
  'Que veux-tu en retour ?',
  'Le récapitulatif',
] as const;

/**
 * « Proposer un échange », chantier 47 (x02) : quatre étapes dans un seul
 * écran, un double contre un double, avec un abonné mutuel.
 *
 * Ouvert depuis la fiche d'une vignette (`vignette`), la première est déjà
 * faite. Le retour revient d'une étape, celui du système aussi ; à la
 * première, il quitte. Toucher un abonné mène à sa vignette : sa ligne a un
 * chevron, « Continuer » n'y ajouterait rien.
 */
export default function ProposeTradeScreen() {
  const open = useTradesGuard();
  const params = useLocalSearchParams<{ vignette?: string }>();
  const { width } = useWindowDimensions();
  const side = useTradeSide(width);
  const focused = useIsFocused();
  const { doubles, trades, isLoading, isError, refetch } = useMyDoubles();
  const [step, setStep] = useState<Step>(params.vignette ? 1 : 0);
  const [giveId, setGiveId] = useState<string | null>(params.vignette ?? null);
  const [partner, setPartner] = useState<TradePartner | null>(null);
  const [getId, setGetId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const { propose } = useTradeGestures();

  const give = doubles?.find((d) => d.vignette.id === giveId) ?? null;
  const partners = useTradePartners(giveId, step === 1);
  const offers = useTradeOffers(partner?.id ?? null);
  const offered = useMemo(
    () => (offers.data?.kind === 'offers' ? notAskedYet(offers.data.offers, partner, trades) : []),
    [offers.data, partner, trades],
  );
  const get = offered.find((o) => o.vignette.id === getId) ?? null;
  const refusal = useTradeRefusal({ onReload: () => void refetch() });

  const back = () => {
    if (step === 0 || (step === 1 && params.vignette)) leaveTrades();
    else setStep((step - 1) as Step);
  };
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });
  useAnnouncement(step > 0 ? `Étape ${step + 1} sur 4. ${TITLES[step]}` : null);

  const { show } = refusal;
  // Un double qui n'en est plus un, ou déjà proposé, depuis sa fiche : on le dit, et on en choisit un autre.
  const heldBy = give?.free === 0 ? give.heldBy : null;
  useEffect(() => {
    if (!doubles || !giveId) return;
    if (!give) {
      setGiveId(null);
      setStep(0);
    } else if (heldBy && step > 0) {
      setStep(0);
      setGiveId(null);
      show(inPlay(heldBy));
    }
  }, [doubles, give, giveId, heldBy, step, show]);

  const offerRefusal = offers.data?.kind === 'refused' ? offers.data.refusal : null;
  useEffect(() => {
    if (!offerRefusal) return;
    setStep(1);
    setPartner(null);
    show(offerRefusal);
  }, [offerRefusal, show]);

  if (!open) return null;

  const chooseGive = (id: string) => {
    const double = doubles?.find((d) => d.vignette.id === id);
    if (!double) return;
    if (double.free === 0) {
      if (double.heldBy) show(inPlay(double.heldBy));
      return;
    }
    selectionFeedback();
    setGiveId(id);
  };

  const send = async () => {
    if (!give || !partner || !get || busy) return;
    setBusy(true);
    const outcome = await propose({
      to: partner.id,
      give: give.vignette.id,
      get: get.vignette.id,
    });
    setBusy(false);
    if (!outcome) return;
    if (outcome.kind === 'ok') {
      successFeedback();
      useToast.getState().show(`Proposition envoyée à @${partner.pseudo}`, { variant: 'success' });
      router.replace('/trades/list');
      return;
    }
    if (outcome.refusal.error === 'gone') {
      setGetId(null);
      setStep(2);
    }
    show(outcome.refusal);
  };

  return (
    <Screen>
      <Stack.Screen options={{ gestureEnabled: step === 0 || (step === 1 && !!params.vignette) }} />
      <TopBar title="Proposer un échange" onBack={back} />
      <View style={{ paddingTop: 4, paddingHorizontal: side }}>
        <Steps count={4} index={step} />
      </View>
      <ScrollView
        key={step}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingTop: 20,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 12,
        }}
      >
        <Text variant="title-2" accessibilityRole="header">
          {TITLES[step]}
        </Text>
        {step === 0 ? (
          <GiveStep
            doubles={doubles}
            isLoading={isLoading}
            isError={isError}
            refetch={() => void refetch()}
            width={width - 2 * side}
            selected={giveId}
            onSelect={chooseGive}
          />
        ) : step === 1 ? (
          <PartnerStep
            partners={partners.data}
            isError={partners.isError}
            refetch={() => void partners.refetch()}
            search={search}
            onSearch={setSearch}
            giveName={give?.vignette.name ?? null}
            onSelect={(p) => {
              if (p.id !== partner?.id) setGetId(null);
              setPartner(p);
              setStep(2);
            }}
          />
        ) : step === 2 ? (
          <GetStep
            partner={partner}
            offers={offers.data?.kind === 'offers' ? offered : null}
            isError={offers.isError}
            refetch={() => void offers.refetch()}
            width={width - 2 * side}
            selected={getId}
            onSelect={(id) => {
              selectionFeedback();
              setGetId(id);
            }}
            onOther={() => setStep(1)}
          />
        ) : give && partner && get ? (
          <View style={{ paddingTop: 8, gap: 24 }}>
            <TradeSummary
              give={tradeSide(give)}
              get={tradeSide(get)}
              room={width - 2 * side}
              giveTag={`ton double ×${give.copies}`}
              getTag={`de @${partner.pseudo}`}
              accessibilityLabel={tradeSummaryLabel({ give, get, other: partner })}
            />
            <Text variant="body" color="text-secondary">
              {`@${partner.pseudo} a 3 jours pour répondre. D’ici là, ton double reste à toi, mais tu ne peux pas le proposer ailleurs.`}
            </Text>
            {partner.hasGive ? (
              <Text variant="body" color="text-secondary">
                {`@${partner.pseudo} a déjà ${give.vignette.name} : ce serait un double de plus.`}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {step === 0 && doubles && doubles.length > 0 ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label="Continuer"
            disabled={!give}
            onPress={() => setStep(1)}
          />
        </TradeFooter>
      ) : step === 2 && offered.length > 0 ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label="Continuer"
            disabled={!get}
            onPress={() => setStep(3)}
          />
        </TradeFooter>
      ) : step === 3 ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label={busy ? 'Envoi…' : 'Proposer l’échange'}
            loading={busy}
            disabled={busy}
            onPress={() => void send()}
          />
          <Button variant="tertiary" label="Annuler" disabled={busy} onPress={leaveTrades} />
        </TradeFooter>
      ) : null}
      {refusal.sheet}
    </Screen>
  );
}

/** Le refus « déjà en jeu », que la base dirait, avec l'échange qui tient ce double. */
const inPlay = (held: Trade) => ({
  error: 'in_play' as const,
  tradeId: held.id,
  pseudo: held.other?.pseudo ?? null,
  trade: held,
});

/** Ses doubles, sans ceux que je lui ai déjà demandés : la base refuserait la même demande. */
function notAskedYet(
  offers: readonly TradeSpare[],
  partner: TradePartner | null,
  trades: readonly Trade[],
): TradeSpare[] {
  const asked = new Set(
    trades
      .filter((t) => t.status === 'open' && t.mine && t.other?.id === partner?.id)
      .map((t) => t.get?.vignette.id),
  );
  return offers.filter((o) => !asked.has(o.vignette.id));
}

function GiveStep({
  doubles,
  isLoading,
  isError,
  refetch,
  width,
  selected,
  onSelect,
}: {
  doubles: MyDouble[] | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  width: number;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  if (!doubles) {
    return isError ? (
      <LoadError what="tes doubles" onRetry={refetch} />
    ) : isLoading ? (
      <Wait />
    ) : null;
  }
  if (doubles.length === 0) {
    return (
      <View style={{ paddingTop: 48 }}>
        <EmptyState
          mood="content"
          title="Pas encore de double"
          message="Un double, c’est un deuxième exemplaire de la même vignette. Les capsules en donnent souvent."
        />
      </View>
    );
  }
  return (
    <>
      <Text variant="body-l" color="text-secondary">
        Seulement tes doubles : tu gardes toujours un exemplaire.
      </Text>
      <View style={{ paddingTop: 12 }}>
        <VignetteGrid
          items={doubles.map(doubleItem)}
          width={width}
          selected={selected}
          onPress={onSelect}
        />
      </View>
    </>
  );
}

function PartnerStep({
  partners,
  isError,
  refetch,
  search,
  onSearch,
  giveName,
  onSelect,
}: {
  partners: TradePartner[] | undefined;
  isError: boolean;
  refetch: () => void;
  search: string;
  onSearch: (text: string) => void;
  giveName: string | null;
  onSelect: (partner: TradePartner) => void;
}) {
  if (!partners) {
    return isError ? <LoadError what="tes abonnés" onRetry={refetch} /> : <Wait />;
  }
  if (partners.length === 0) {
    return (
      <View style={{ paddingTop: 48 }}>
        <EmptyState
          mood="content"
          title="Pas encore d’abonné mutuel"
          message="À distance, on échange entre gens qui se suivent l’un l’autre, avec un compte gardé."
          action="Trouver des gens"
          actionVariant="secondary"
          onAction={() => router.dismissTo(TAB_HREFS.trouver)}
        />
      </View>
    );
  }
  const shown = filterPartners(partners, search);
  return (
    <>
      <SearchField
        value={search}
        onChangeText={onSearch}
        placeholder="pseudo"
        accessibilityLabel="Chercher un abonné"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View>
        {shown.map((p) => {
          const mood = popyKeyFor(p.pseudo, p.avatar);
          const line = partnerLine(p);
          return (
            <AccountRow
              key={p.id}
              handle={`@${p.pseudo}`}
              name={p.displayName}
              detail={p.hasGive && giveName ? `${line}\nA déjà ${giveName}` : line}
              mood={mood}
              color={popyTint(mood)}
              trailing={p.offers > 0 ? 'chevron' : 'none'}
              onPress={p.offers > 0 ? () => onSelect(p) : undefined}
              accessibilityHint="Montre ses doubles"
            />
          );
        })}
        {shown.length === 0 ? (
          <Text variant="body" color="text-secondary" style={{ paddingVertical: 16 }}>
            Aucun abonné mutuel à ce nom.
          </Text>
        ) : null}
      </View>
      <Text variant="body" color="text-secondary">
        Seulement tes abonnés mutuels : tu les suis, ils te suivent. En vrai, face à face, tout le
        monde peut échanger.
      </Text>
    </>
  );
}

function GetStep({
  partner,
  offers,
  isError,
  refetch,
  width,
  selected,
  onSelect,
  onOther,
}: {
  partner: TradePartner | null;
  offers: TradeSpare[] | null;
  isError: boolean;
  refetch: () => void;
  width: number;
  selected: string | null;
  onSelect: (id: string) => void;
  onOther: () => void;
}) {
  if (!offers) {
    return isError ? <LoadError what="ses doubles" onRetry={refetch} /> : <Wait />;
  }
  const who = partner ? `@${partner.pseudo}` : 'ce compte';
  if (offers.length === 0) {
    return (
      <View style={{ paddingTop: 48 }}>
        <EmptyState
          mood="content"
          message={`${who} n’a pas d’autre double pour toi en ce moment.`}
          action="Choisir quelqu’un d’autre"
          actionVariant="secondary"
          onAction={onOther}
        />
      </View>
    );
  }
  return (
    <>
      <Text variant="body-l" color="text-secondary">
        {`Les doubles de ${who} que tu n’as pas encore.`}
      </Text>
      <View style={{ paddingTop: 12 }}>
        <VignetteGrid
          items={offers.map(spareItem)}
          width={width}
          selected={selected}
          onPress={onSelect}
        />
      </View>
    </>
  );
}

const Wait = () => (
  <View style={{ paddingTop: 12 }}>
    <Skeleton kind="list" rows={4} />
  </View>
);

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View style={{ paddingTop: 48 }}>
      <EmptyState
        mood="gene"
        message={`On n’arrive pas à charger ${what}. Vérifie ta connexion et réessaie.`}
        action="Réessayer"
        actionVariant="secondary"
        onAction={onRetry}
      />
    </View>
  );
}
