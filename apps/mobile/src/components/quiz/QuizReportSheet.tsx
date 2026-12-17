import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { Button, List, RadioRow, Sheet, SheetFooter, TextField, useAnnouncement } from '@/design';
import { FieldError } from '@/design/inputs/TextField';
import { QuizCallError, reportQuiz } from '@/lib/quiz-actions';
import {
  QUIZ_REPORT_NOTE_MAX,
  QUIZ_REPORT_REASONS,
  reportRefusalMessage,
  type QuizReportCode,
} from '@/lib/quiz-game';
import { useQuizReported } from '@/state/quiz-reported';
import { supabase } from '@/supabase/client';
import { SERVER_TROUBLE } from './use-quiz-game';

/** Ce que devient le lien une fois la question signalée. */
export const REPORTED = 'Merci, on regarde';

export type QuizReportTarget = { id: string; prompt: string };

/**
 * « Signaler cette question », chantier 58 (D14) : quatre motifs, un détail
 * facultatif. La partie continue derrière et le score ne bouge pas ; le lien devient
 * un merci. Une seule feuille, pour la partie et pour les réponses.
 */
export function QuizReportSheet({
  question,
  onClose,
}: {
  /** La question à signaler ; nulle, la feuille est fermée. */
  question: QuizReportTarget | null;
  onClose: () => void;
}) {
  // Gardée pendant que la feuille redescend.
  const [shown, setShown] = useState(question);
  if (question && question !== shown) setShown(question);
  const [thanks, setThanks] = useState<string | null>(null);
  useAnnouncement(thanks);
  if (!shown) return null;
  return (
    <ReportForm
      key={shown.id}
      question={shown}
      visible={question !== null}
      onClose={onClose}
      onSent={() => {
        setThanks(REPORTED);
        onClose();
      }}
    />
  );
}

function ReportForm({
  question,
  visible,
  onClose,
  onSent,
}: {
  question: QuizReportTarget;
  visible: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const add = useQuizReported((s) => s.add);
  const [reason, setReason] = useState<QuizReportCode | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Le clavier levé, la feuille raccourcit : elle défile jusqu'au champ.
  const scroll = useRef<ScrollView>(null);
  const writing = useRef(false);
  const showField = () => scroll.current?.scrollToEnd({ animated: true });
  useEffect(() => {
    const raised = Keyboard.addListener('keyboardDidShow', () => {
      if (writing.current) showField();
    });
    return () => raised.remove();
  }, []);

  const send = async () => {
    if (!reason || busy) return;
    setBusy(true);
    setError(null);
    try {
      const refusal = await reportQuiz(supabase, { question: question.id, reason, note });
      if (!refusal) {
        add(question.id);
        onSent();
        return;
      }
      setError(reportRefusalMessage(refusal));
    } catch (e) {
      const reached = e instanceof QuizCallError && e.reached;
      if (reached) console.warn('[quiz] signalement', e);
      setError(reached ? SERVER_TROUBLE : 'Pas de connexion. Réessaie dans un instant.');
    }
    setBusy(false);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Signaler cette question"
      subtitle={`«\u00a0${question.prompt}\u00a0»`}
      footer={
        <SheetFooter flat>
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
      <ScrollView
        ref={scroll}
        style={{ flexShrink: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View accessibilityRole="radiogroup">
          <List>
            {QUIZ_REPORT_REASONS.map((r) => (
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
          label="Un détail (facultatif)"
          placeholder="Ce qui cloche, en quelques mots"
          value={note}
          onChangeText={(value) => setNote(value.slice(0, QUIZ_REPORT_NOTE_MAX))}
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
  );
}
