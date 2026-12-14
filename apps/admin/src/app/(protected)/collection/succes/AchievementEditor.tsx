'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  ACHIEVEMENT_COUNTER_META,
  ACHIEVEMENT_COUNTERS,
  ACHIEVEMENT_POPYS,
  ACHIEVEMENT_TINT_HEX,
  ACHIEVEMENT_TINTS,
  achievementProgressLabel,
} from '@bento-pop/supabase-mobile/bento';
import type { AchievementPopy, AchievementTint } from '@bento-pop/supabase-mobile/types';
import { Modal } from '@/components/Modal';
import {
  ACHIEVEMENT_TEXT_MAX,
  THRESHOLD_MAX,
  charCount,
  deletionBlocker,
  lockReason,
  type AchievementInput,
  type AchievementRow,
  type AchievementTextField,
} from '@/lib/achievements';
import {
  activateAchievementAction,
  createAchievementAction,
  deactivateAchievementAction,
  deleteAchievementAction,
  updateAchievementAction,
} from './actions';
import { Medal, POPY_LABELS, TINT_LABELS } from './Medal';

type Form = {
  counter: AchievementRow['counter'];
  threshold: string;
  title: string;
  rule: string;
  reward: string;
  tip: string;
  pushTitle: string;
  pushBody: string;
  popy: AchievementPopy;
  tint: AchievementTint;
};

/** Ce que propose une fiche neuve : à remplir, avec une médaille par défaut. */
export const EMPTY_FORM: Form = {
  counter: 'bentos_published',
  threshold: '',
  title: '',
  rule: '',
  reward: '',
  tip: '',
  pushTitle: 'Succès débloqué : ',
  pushBody: '',
  popy: 'content',
  tint: 'yolk',
};

const FIELDS: { field: AchievementTextField; label: string; hint: string; rows?: number }[] = [
  { field: 'title', label: 'Titre', hint: 'Le nom de la médaille, sous sa Popy.' },
  {
    field: 'rule',
    label: 'Règle',
    hint: 'Dans la feuille d’un succès à débloquer : ce qu’il faut faire.',
    rows: 2,
  },
  { field: 'tip', label: 'Conseil', hint: 'Sous la progression, pour s’y mettre.', rows: 2 },
  {
    field: 'reward',
    label: 'Récompense',
    hint: 'Dans la feuille d’un succès obtenu : ce qu’il récompense.',
    rows: 2,
  },
  { field: 'pushTitle', label: 'Titre du push', hint: 'Au déblocage, app fermée.' },
  { field: 'pushBody', label: 'Texte du push', hint: 'Sous le titre du push.', rows: 2 },
];

/** `save` : le retour de l'enregistrement, montré à côté de son bouton, en bas. */
type Notice = { tone: 'ok' | 'error'; text: string; at?: 'save' };

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

function toForm(row: AchievementRow): Form {
  return {
    counter: row.counter,
    threshold: String(row.threshold),
    title: row.title,
    rule: row.rule,
    reward: row.reward,
    tip: row.tip,
    pushTitle: row.pushTitle,
    pushBody: row.pushBody,
    popy: row.popy,
    tint: row.tint,
  };
}

/**
 * La fiche d'un succès, chantier 42 (§7.1) : le compteur et le seuil, les six
 * textes avec leurs limites, la Popy et la teinte, et l'aperçu de ce que
 * l'app en montre. `row` absent : un succès neuf, créé inactif. `created` :
 * on arrive de la création.
 */
export function AchievementEditor({
  row,
  created = false,
}: {
  row?: AchievementRow;
  created?: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(row ? toForm(row) : EMPTY_FORM);
  const [notice, setNotice] = useState<Notice | null>(
    created
      ? { tone: 'ok', text: 'Créé, inactif : relis la fiche, puis active-le quand il est prêt.' }
      : null,
  );
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<'activate' | 'deactivate' | 'delete' | null>(null);

  // La base a changé (enregistrement, activation) : la fiche reprend ce
  // qu'elle contient, textes nettoyés compris, sans perdre le message.
  const saved = row ? JSON.stringify(toForm(row)) : null;
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) {
    setSeen(saved);
    if (row) setForm(toForm(row));
  }

  const locked = row ? lockReason(row.holders) : null;
  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const input: AchievementInput = { ...form };

  const save = () => {
    setNotice(null);
    startTransition(async () => {
      if (!row) {
        const res = await createAchievementAction(input);
        if (!res.ok) return setNotice({ tone: 'error', text: res.error, at: 'save' });
        router.push(`/collection/succes/${res.value}?cree=1`);
        return;
      }
      const res = await updateAchievementAction(row.key, input);
      if (!res.ok) return setNotice({ tone: 'error', text: res.error, at: 'save' });
      setNotice({
        tone: 'ok',
        text: res.value === 0 ? 'Rien n’a changé.' : 'Enregistré.',
        at: 'save',
      });
      router.refresh();
    });
  };

  const run = (what: 'activate' | 'deactivate' | 'delete') => {
    if (!row) return;
    setNotice(null);
    startTransition(async () => {
      if (what === 'delete') {
        const res = await deleteAchievementAction(row.key);
        setConfirm(null);
        if (!res.ok) return setNotice({ tone: 'error', text: res.error });
        router.push('/collection/succes');
        return;
      }
      const res =
        what === 'activate'
          ? await activateAchievementAction(row.key)
          : await deactivateAchievementAction(row.key);
      setConfirm(null);
      if (!res.ok) return setNotice({ tone: 'error', text: res.error });
      setNotice({
        tone: 'ok',
        text:
          what === 'activate'
            ? `Activé : accordé à ${plural(res.value, 'compte', 'comptes')} qui le méritaient déjà.`
            : `Désactivé : ${plural(res.value, 'compte le garde', 'comptes le gardent')}.`,
      });
      router.refresh();
    });
  };

  const dirty = saved !== null ? saved !== JSON.stringify(form) : true;
  const blocker = row ? deletionBlocker(row) : null;
  const threshold = Number(form.threshold);
  const shownThreshold = Number.isInteger(threshold) && threshold >= 1 ? threshold : 5;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-6">
        {notice && notice.at !== 'save' ? (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={`admin-card px-4 py-3 text-[13px] ${
              notice.tone === 'error'
                ? 'border-bento-red bg-bento-red/10 text-bento-red'
                : 'bg-admin-green-soft'
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        {row ? (
          <StateCard
            row={row}
            pending={pending}
            dirty={dirty}
            blocker={blocker}
            onAsk={setConfirm}
          />
        ) : null}

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">Condition</h2>
          {locked ? <p className="text-[12px] text-admin-muted">{locked}</p> : null}
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium">
              Compteur
              <select
                className="admin-select disabled:cursor-not-allowed disabled:bg-admin-surface-2 disabled:text-admin-muted"
                value={form.counter}
                disabled={!!locked}
                onChange={(e) => set('counter', e.target.value as Form['counter'])}
              >
                {ACHIEVEMENT_COUNTERS.map((c) => (
                  <option key={c} value={c}>
                    {ACHIEVEMENT_COUNTER_META[c].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium">
              Seuil
              <input
                className="admin-input disabled:cursor-not-allowed disabled:bg-admin-surface-2 disabled:text-admin-muted"
                inputMode="numeric"
                value={form.threshold}
                disabled={!!locked}
                placeholder="5"
                onChange={(e) => set('threshold', e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </label>
          </div>
          <p className="text-[12px] text-admin-muted">
            Gagné au {form.threshold || 'N'}
            <sup>e</sup>{' '}
            {form.counter === 'account_days' ? 'jour d’ancienneté' : 'évènement du compteur'}, de 1
            à {THRESHOLD_MAX.toLocaleString('fr-FR')}. Le compteur et le seuil se figent dès qu’un
            compte a le succès.
          </p>
        </section>

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">Textes</h2>
          {FIELDS.map(({ field, label, hint, rows }) => (
            <TextField
              key={field}
              label={label}
              hint={hint}
              value={form[field]}
              max={ACHIEVEMENT_TEXT_MAX[field]}
              rows={rows}
              onChange={(v) => set(field, v)}
            />
          ))}
        </section>

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">Médaille</h2>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[12px] font-medium">Popy</legend>
            <div className="flex flex-wrap gap-2">
              {ACHIEVEMENT_POPYS.map((p) => (
                <label
                  key={p}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-admin-input border px-2 py-2 text-[11px] ${
                    form.popy === p
                      ? 'border-bento-ink bg-admin-yellow-soft'
                      : 'border-admin-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="popy"
                    className="sr-only"
                    checked={form.popy === p}
                    onChange={() => set('popy', p)}
                  />
                  <Medal popy={p} tint={form.tint} size={44} />
                  {POPY_LABELS[p]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[12px] font-medium">Teinte</legend>
            <div className="flex flex-wrap gap-2">
              {ACHIEVEMENT_TINTS.map((t) => (
                <label
                  key={t}
                  className={`flex cursor-pointer items-center gap-2 rounded-admin-input border px-2.5 py-1.5 text-[12px] ${
                    form.tint === t
                      ? 'border-bento-ink bg-admin-yellow-soft'
                      : 'border-admin-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="tint"
                    className="sr-only"
                    checked={form.tint === t}
                    onChange={() => set('tint', t)}
                  />
                  <span
                    aria-hidden
                    className="h-4 w-4 rounded-full border-2 border-bento-ink"
                    style={{ backgroundColor: ACHIEVEMENT_TINT_HEX[t] }}
                  />
                  {TINT_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={save}
            disabled={pending || (!!row && !dirty)}
          >
            {row ? 'Enregistrer' : 'Créer, inactif'}
          </button>
          {notice?.at === 'save' && (notice.tone === 'error' || !dirty) ? (
            <span
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className={`text-[12px] font-medium ${
                notice.tone === 'error' ? 'text-bento-red' : 'text-admin-ink'
              }`}
            >
              {notice.text}
            </span>
          ) : !row ? (
            <span className="text-[12px] text-admin-muted">
              La clé se tire du titre et ne change plus. Le succès reste invisible jusqu’à son
              activation.
            </span>
          ) : dirty ? (
            <span className="text-[12px] text-admin-muted">Modifications non enregistrées.</span>
          ) : null}
        </div>
      </div>

      <Preview form={form} threshold={shownThreshold} />

      {row ? (
        <ConfirmModal
          row={row}
          what={confirm}
          pending={pending}
          onCancel={() => setConfirm(null)}
          onConfirm={(what) => run(what)}
        />
      ) : null}
    </div>
  );
}

function TextField({
  label,
  hint,
  value,
  max,
  rows,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  max: number;
  rows?: number;
  onChange: (value: string) => void;
}) {
  const count = charCount(value.replace(/\s+/g, ' ').trim());
  const over = count > max;
  return (
    <label className="flex flex-col gap-1.5 text-[12px] font-medium">
      <span className="flex items-baseline justify-between gap-3">
        {label}
        <span className={`font-mono text-[11px] ${over ? 'text-bento-red' : 'text-admin-muted'}`}>
          {count}/{max}
        </span>
      </span>
      {rows ? (
        <textarea
          className="admin-textarea"
          rows={rows}
          value={value}
          aria-invalid={over}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="admin-input"
          value={value}
          aria-invalid={over}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <span className="font-normal text-admin-muted">{hint}</span>
    </label>
  );
}

function StateCard({
  row,
  pending,
  dirty,
  blocker,
  onAsk,
}: {
  row: AchievementRow;
  pending: boolean;
  dirty: boolean;
  blocker: string | null;
  onAsk: (what: 'activate' | 'deactivate' | 'delete') => void;
}) {
  return (
    <section className="admin-card flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[14px] font-semibold">
          {row.active ? (
            <span className="admin-badge admin-badge-success">actif</span>
          ) : (
            <span className="admin-badge admin-badge-muted">inactif</span>
          )}
          Obtenu par {plural(row.holders, 'compte', 'comptes')}
        </div>
        <p className="mt-1 text-[12px] text-admin-muted">
          {row.active
            ? 'Montré dans l’app et sur le site, il se gagne au geste, avec son push.'
            : 'Invisible pour qui ne l’a pas. L’activer l’accorde tout de suite à ceux qui remplissent déjà la condition, sans push.'}
          {dirty ? ' Enregistre la fiche avant de changer son état.' : ''}
        </p>
      </div>
      <div className="flex gap-2">
        {row.active ? (
          <button
            type="button"
            className="admin-btn admin-btn-sm"
            disabled={pending || dirty}
            onClick={() => onAsk('deactivate')}
          >
            Désactiver
          </button>
        ) : (
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-btn-sm"
            disabled={pending || dirty}
            onClick={() => onAsk('activate')}
          >
            Activer
          </button>
        )}
        <button
          type="button"
          className="admin-btn admin-btn-danger admin-btn-sm"
          disabled={pending || !!blocker}
          title={blocker ?? undefined}
          onClick={() => onAsk('delete')}
        >
          Supprimer
        </button>
      </div>
      {blocker ? <p className="basis-full text-[12px] text-admin-muted">{blocker}</p> : null}
    </section>
  );
}

function ConfirmModal({
  row,
  what,
  pending,
  onCancel,
  onConfirm,
}: {
  row: AchievementRow;
  what: 'activate' | 'deactivate' | 'delete' | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (what: 'activate' | 'deactivate' | 'delete') => void;
}) {
  const text = {
    activate: {
      title: `Activer « ${row.title} » ?`,
      body: 'Il apparaît dans l’app et sur le site. Ceux qui remplissent déjà la condition le reçoivent tout de suite, daté de leurs données, sans push. Ensuite, chacun le gagne à son geste, avec le push.',
      button: 'Activer',
      danger: false,
    },
    deactivate: {
      title: `Désactiver « ${row.title} » ?`,
      body: `Il quitte la liste à débloquer et ne se gagne plus. Les ${plural(row.holders, 'compte qui l’a le garde', 'comptes qui l’ont le gardent')}.`,
      button: 'Désactiver',
      danger: false,
    },
    delete: {
      title: `Supprimer « ${row.title} » ?`,
      body: 'Personne ne l’a : la fiche disparaît, sans retour possible.',
      button: 'Supprimer',
      danger: true,
    },
  } as const;
  const current = what ? text[what] : null;

  return (
    <Modal
      open={what !== null}
      onOpenChange={(open) => (open ? undefined : onCancel())}
      crumbs={`Succès · ${row.key}`}
      title={current?.title ?? ''}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onCancel}>
            Annuler
          </button>
          {what ? (
            <button
              type="button"
              className={`admin-btn admin-btn-sm ${current?.danger ? 'admin-btn-danger' : 'admin-btn-primary'}`}
              disabled={pending}
              onClick={() => onConfirm(what)}
            >
              {current?.button}
            </button>
          ) : null}
        </>
      }
    >
      <p className="text-[14px]">{current?.body}</p>
    </Modal>
  );
}

/**
 * Ce que l'app en montre, simplifié : la médaille, les deux feuilles (b02,
 * b03) et le push. La progression d'exemple est aux trois cinquièmes.
 */
function Preview({ form, threshold }: { form: Form; threshold: number }) {
  const example = Math.floor(threshold * 0.6);
  const action = ACHIEVEMENT_COUNTER_META[form.counter].action;
  const title = form.title.trim() || 'Titre';
  const today = new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-20 xl:self-start">
      <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
        Aperçu, simplifié
      </div>

      <div className="admin-card flex flex-col items-center gap-2 px-4 py-5">
        <Medal popy={form.popy} tint={form.tint} size={88} />
        <div className="text-center text-[13px] font-semibold">{title}</div>
      </div>

      <div className="admin-card flex flex-col items-center gap-2 px-5 py-5 text-center">
        <Medal popy={form.popy} tint={form.tint} size={72} />
        <span className="rounded-full bg-admin-green-soft px-2.5 py-0.5 text-[11px] font-semibold">
          Obtenu le {today}
        </span>
        <div className="text-[16px] font-bold">{title}</div>
        <p className="text-[13px] text-admin-ink-2">{form.reward.trim() || 'La récompense.'}</p>
      </div>

      <div className="admin-card flex flex-col items-center gap-2 px-5 py-5 text-center">
        <Medal popy={form.popy} tint={form.tint} size={72} dimmed />
        <span className="rounded-full bg-admin-yellow-soft px-2.5 py-0.5 text-[11px] font-semibold">
          À débloquer
        </span>
        <div className="text-[16px] font-bold">{title}</div>
        <p className="text-[13px] text-admin-ink-2">{form.rule.trim() || 'La règle.'}</p>
        <div className="flex w-full items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full border border-bento-ink bg-admin-surface">
            <div
              className="h-full bg-bento-yellow"
              style={{ width: `${Math.round((example / threshold) * 100)}%` }}
            />
          </div>
          <span className="whitespace-nowrap text-[11px] font-semibold">
            {achievementProgressLabel(form.counter, example, threshold)}
          </span>
        </div>
        <p className="text-[12px] text-admin-muted">{form.tip.trim() || 'Le conseil.'}</p>
        {action ? (
          <span className="mt-1 w-full rounded-full bg-admin-bg px-4 py-2 text-[13px] font-semibold">
            {action}
          </span>
        ) : null}
      </div>

      <div className="admin-card flex flex-col gap-1 px-4 py-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-admin-muted">
          Mon Bento Pop · maintenant
        </div>
        <div className="text-[13px] font-semibold">{form.pushTitle.trim() || 'Titre du push'}</div>
        <div className="text-[12px] text-admin-ink-2">
          {form.pushBody.trim() || 'Texte du push.'}
        </div>
      </div>
    </aside>
  );
}
