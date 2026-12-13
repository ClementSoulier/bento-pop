'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { PhotoUploader } from '@/components/PhotoUploader';
import { VignetteFrame } from '@/components/vignette/VignetteFrame';
import {
  FAIR_NAME_MAX,
  FAIR_PLACE_MAX,
  dayLabel,
  fairDatesLabel,
  fairDays,
  fairFormOf,
  fillDays,
  shiftFair,
  stockSplit,
  validateFair,
  type AgendaChoice,
  type Fair,
  type FairDayForm,
  type FairForm,
} from '@/lib/fairs';
import { TextField } from '../../Field';
import { saveFairAction } from '../actions';

/**
 * La fiche d'un salon et ses stocks (§6), enregistrés d'un seul geste. Dès
 * qu'un numéro est parti ou imprimé, la ligne de sa légendaire est figée
 * (E6) ; le reste change encore.
 */
export function FairSheet({ fair, agenda }: { fair: Fair; agenda: readonly AgendaChoice[] }) {
  const router = useRouter();
  const [form, setForm] = useState<FairForm>(() => fairFormOf(fair));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (next: FairForm) => {
    setForm(next);
    setError(null);
    setSaved(false);
  };
  const set = <K extends keyof FairForm>(key: K, value: FairForm[K]) =>
    change({ ...form, [key]: value });
  const setDay = (vignetteId: string, patch: Partial<FairDayForm>) =>
    set(
      'days',
      form.days.map((d) => (d.vignetteId === vignetteId ? { ...d, ...patch } : d)),
    );

  const frozen = fair.legendaries.some((l) => l.frozen);
  const open = fairDays(form.startsOn, form.endsOn);
  const dirty = JSON.stringify(form) !== JSON.stringify(fairFormOf(fair));

  const pick = (id: string) => {
    const choice = agenda.find((a) => a.id === id);
    if (!choice) {
      set('agendaId', '');
      return;
    }
    change({
      ...form,
      agendaId: choice.id,
      name: [...choice.title].length <= FAIR_NAME_MAX ? choice.title : form.name,
      place: choice.place,
      stand: choice.stand || form.stand,
      ...(frozen
        ? {}
        : {
            startsOn: choice.startsOn,
            endsOn: choice.endsOn,
            days: fillDays(
              form.days.map((d) => ({ ...d, day: '' })),
              choice.startsOn,
              choice.endsOn,
            ),
          }),
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const checked = validateFair(form, new Map(fair.legendaries.map((l) => [l.id, l.name])));
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    startTransition(async () => {
      const res = await saveFairAction(fair.seriesId, form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="admin-card flex flex-col gap-5 p-5">
      <h2 className="text-[14px] font-semibold">La fiche du salon</h2>

      {agenda.length > 0 ? (
        <label className="flex flex-col gap-1.5 text-[12px] font-medium">
          Partir d’un événement de l’agenda (facultatif)
          <select
            className="admin-input"
            value={agenda.some((a) => a.id === form.agendaId) ? form.agendaId : ''}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Aucun : tout remplir à la main</option>
            {agenda.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}, {fairDatesLabel(a.startsOn, a.endsOn)}
              </option>
            ))}
          </select>
          <span className="font-normal text-admin-muted">
            Il remplit le nom, le lieu, le stand et les jours ; tout se retouche ensuite, sans rien
            changer à l’agenda du site.
          </span>
        </label>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Nom"
          hint="Sur la vignette et au dos des cartes."
          value={form.name}
          max={FAIR_NAME_MAX}
          required
          onChange={(v) => set('name', v)}
        />
        <TextField
          label="Lieu"
          hint="Par exemple : Paris Nord Villepinte."
          value={form.place}
          max={FAIR_PLACE_MAX}
          required
          onChange={(v) => set('place', v)}
        />
        <TextField
          label="Stand (facultatif)"
          hint="Par exemple : Stand K120."
          value={form.stand}
          max={FAIR_PLACE_MAX}
          onChange={(v) => set('stand', v)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-[12px] font-medium">
          Premier jour
          <input
            type="date"
            className="admin-input"
            value={form.startsOn}
            required
            onChange={(e) =>
              change(
                frozen ? { ...form, startsOn: e.target.value } : shiftFair(form, e.target.value),
              )
            }
          />
          <span className="font-normal text-admin-muted">
            {frozen ? 'Des numéros sont partis : les jours restent.' : 'Le reste du salon suit.'}
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-[12px] font-medium">
          Dernier jour
          <input
            type="date"
            className="admin-input"
            value={form.endsOn}
            min={form.startsOn || undefined}
            required
            onChange={(e) => {
              // Les légendaires sans jour prennent ceux qui s'ajoutent, dans l'ordre.
              const endsOn = e.target.value;
              change({ ...form, endsOn, days: fillDays(form.days, form.startsOn, endsOn) });
            }}
          />
        </label>
      </div>

      <div className="flex flex-col gap-1.5 text-[12px] font-medium">
        <span>Logo (facultatif)</span>
        <div className="flex items-center gap-3">
          <PhotoUploader
            currentUrl={form.logoUrl || null}
            bucket="vignettes"
            pathPrefix="salons/"
            outputFormat="png"
            targetSize={600}
            aspect={3}
            modalLabel="Logo du salon · 3:1, fond transparent"
            onUploaded={(url) => set('logoUrl', url)}
          />
          {form.logoUrl ? (
            <button
              type="button"
              className="admin-btn admin-btn-ghost admin-btn-sm"
              onClick={() => set('logoUrl', '')}
            >
              Retirer
            </button>
          ) : null}
        </div>
        <span className="font-normal text-admin-muted">
          Sans lui, la vignette porte le nom écrit. À mettre seulement avec l’accord du salon.
        </span>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 flex w-full flex-wrap items-center justify-between gap-2 text-[14px] font-semibold">
          Les stocks, une légendaire par jour
        </legend>
        {fair.legendaries.length === 0 ? (
          <p className="text-[13px] text-admin-muted">
            La série n’a pas encore de légendaire : ajoute-les dans « La série », une par jour de
            salon.
          </p>
        ) : (
          fair.legendaries.map((l) => {
            const row = form.days.find((d) => d.vignetteId === l.id) ?? {
              vignetteId: l.id,
              day: '',
              total: '',
              cards: '',
            };
            const split = stockSplit(Number(row.total), Number(row.cards || '0'));
            return (
              <div
                key={l.id}
                className="flex flex-wrap items-center gap-4 rounded-admin-input border border-admin-border px-4 py-3"
              >
                <VignetteFrame vignette={l.core} width={56} size="s" still />
                <div className="min-w-[140px] flex-1 text-[13px]">
                  <div className="font-semibold">{l.name}</div>
                  <div className="text-[12px] text-admin-muted">
                    {!row.day ? 'Sans jour, personne ne peut l’obtenir.' : split}
                  </div>
                  {l.frozen ? (
                    <div className="text-[12px] text-admin-ink-2">
                      Figée : {l.lotId ? 'ses cartes sont tirées' : 'des exemplaires sont partis'}.
                    </div>
                  ) : null}
                </div>
                <label className="flex flex-col gap-1 text-[12px] font-medium">
                  Jour
                  <select
                    className="admin-input"
                    value={open.includes(row.day) ? row.day : ''}
                    disabled={l.frozen}
                    onChange={(e) =>
                      setDay(l.id, {
                        day: e.target.value,
                        total: row.total || '200',
                        cards: row.cards || '50',
                      })
                    }
                  >
                    <option value="">aucun</option>
                    {open.map((d) => (
                      <option key={d} value={d}>
                        {dayLabel(d)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex w-24 flex-col gap-1 text-[12px] font-medium">
                  Exemplaires
                  <input
                    className="admin-input tabular-nums"
                    inputMode="numeric"
                    value={row.total}
                    disabled={l.frozen || !row.day}
                    onChange={(e) => setDay(l.id, { total: e.target.value })}
                  />
                </label>
                <label className="flex w-24 flex-col gap-1 text-[12px] font-medium">
                  dont cartes
                  <input
                    className="admin-input tabular-nums"
                    inputMode="numeric"
                    value={row.cards}
                    disabled={l.frozen || !row.day}
                    onChange={(e) => setDay(l.id, { cards: e.target.value })}
                  />
                </label>
              </div>
            );
          })
        )}
        <p className="text-[12px] text-admin-muted">
          Le tirage se fige au premier exemplaire donné, ou dès que les cartes sont tirées : les
          numéros sont alors annoncés ou imprimés.
        </p>
      </fieldset>

      {error ? (
        <p role="alert" className="text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="admin-btn admin-btn-primary admin-btn-sm"
          disabled={pending || !dirty}
        >
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        {saved && !dirty ? (
          <span role="status" className="text-[12px] text-admin-muted">
            Enregistré.
          </span>
        ) : null}
      </div>
    </form>
  );
}
