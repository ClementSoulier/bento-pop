import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, List, RadioRow, Sheet, SheetFooter, TextField } from '@/design';
import { FieldError } from '@/design/inputs/TextField';
import { useToast } from '@/components/primitives';
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  socialErrorKey,
  socialErrorMessage,
} from '@/lib/social';
import { submitReport } from '@/lib/social-actions';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { accountErrorMessage } from '@/lib/account';
import { NoAccountError, needAccount } from '@/state/need-account';
import { supabase } from '@/supabase/client';
import type { ReportReason, ReportTargetKind } from '@/supabase/types';

type Kind = Extract<ReportTargetKind, 'comment' | 'account' | 'bento' | 'why'>;

/** Le titre selon la cible (D12 du 33) : le pseudo dit qui, pour un bento et un compte. */
const TITLES: Record<Kind, (pseudo: string) => string> = {
  bento: (pseudo) => `Signaler le bento de @${pseudo}`,
  account: (pseudo) => `Signaler @${pseudo}`,
  comment: () => 'Signaler ce commentaire',
  why: () => 'Signaler ce pourquoi',
};

const THANKS = "Merci. L'équipe regarde ton signalement sous 24 heures.";

/**
 * « Signaler », chantier 22 (§5.4, D10) : un commentaire, un compte ou un bento,
 * et depuis le chantier 12 un pourquoi (D8), un motif parmi six, un détail
 * facultatif. Ouvert par `router.push('/report', { kind, id, pseudo })` ; la
 * cible se lit en base (`submit_report`), jamais depuis ces paramètres, qui ne
 * servent qu'au titre.
 *
 * Depuis le chantier 33 (`r09`, D12, D13), une feuille du design sur la page,
 * dans une route transparente, comme la recherche d'une case (D9 du 32) : les
 * six motifs en `RadioRow`, le détail en champ multiligne, « Envoyer » actif dès
 * un motif. Une fois envoyée, la feuille redescend et le merci se dit en toast,
 * sur la page qu'on retrouve.
 */
export default function ReportScreen() {
  const params = useLocalSearchParams<{ kind: string; id: string; pseudo?: string }>();
  const kind =
    (['comment', 'account', 'bento', 'why'] as const).find((k) => k === params.kind) ?? 'bento';
  const offlineInset = useOfflineInset();
  const showToast = useToast((s) => s.show);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte.
  const [open, setOpen] = useState(true);
  // La route part une fois, et seulement si elle est encore là : un départ de
  // trop ferait reculer la page dessous. Si la sortie de la feuille n'aboutissait
  // pas, la route transparente resterait posée sur la page et prendrait ses
  // touchers : elle part d'elle-même au bout d'une seconde.
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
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

  // Le clavier levé, la feuille raccourcit au-dessus de lui, et le champ du
  // détail, en bas, passait sous son pied : la feuille défile jusqu'à lui.
  const scrollRef = useRef<ScrollView>(null);
  const writing = useRef(false);
  const showField = () => scrollRef.current?.scrollToEnd({ animated: true });
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      if (writing.current) showField();
    });
    return () => shown.remove();
  }, []);

  const send = async () => {
    if (!reason || busy || !params.id) return;
    setBusy(true);
    setError(null);
    try {
      await needAccount();
      await submitReport(supabase, { kind, targetId: params.id, reason, details });
      // Le toast se pose sur la page qu'on retrouve, et se dit au lecteur d'écran.
      showToast(THANKS, { variant: 'neutral' });
      setOpen(false);
    } catch (e) {
      if (e instanceof NoAccountError) {
        setError(e.reason ? accountErrorMessage(e.reason) : null);
        setBusy(false);
        return;
      }
      // Un refus attendu (filtre, rythme, droits) se dit sous le champ ; seul
      // l'inattendu se journalise.
      if (!socialErrorKey(e)) console.warn('[signalement]', e);
      setError(socialErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        onHidden={leave}
        inScreen
        height="full"
        title={TITLES[kind](params.pseudo ?? '')}
        subtitle="Pourquoi ? L’équipe regarde chaque signalement sous 24 h."
        footer={
          <SheetFooter>
            <Button
              block
              label={busy ? 'Envoi…' : 'Envoyer'}
              loading={busy}
              disabled={!reason}
              onPress={() => void send()}
            />
          </SheetFooter>
        }
      >
        {/* La feuille pose déjà le contenu à 20 de ses bords. */}
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          <View accessibilityRole="radiogroup">
            <List>
              {REPORT_REASONS.map((r) => (
                <RadioRow
                  key={r.code}
                  label={r.label}
                  checked={reason === r.code}
                  onPress={() => {
                    setReason(r.code);
                    setError(null);
                  }}
                />
              ))}
            </List>
          </View>
          <TextField
            label="Un détail, si tu veux"
            placeholder="Ce qui s’est passé"
            multiline
            value={details}
            onChangeText={(value) => setDetails(value.slice(0, REPORT_DETAILS_MAX_LENGTH))}
            onFocus={() => {
              writing.current = true;
              // Le clavier déjà là : rien ne le dira, la feuille défile tout de suite.
              if (Keyboard.isVisible()) showField();
            }}
            onBlur={() => {
              writing.current = false;
            }}
            style={{ marginTop: 16 }}
          />
          {error ? (
            <View style={{ marginTop: 12 }}>
              <FieldError message={error} />
            </View>
          ) : null}
        </ScrollView>
      </Sheet>
    </View>
  );
}
