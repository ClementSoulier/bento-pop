'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { ACHIEVEMENT_POPYS, type VignetteImageContent } from '@bento-pop/supabase-mobile/bento';
import type { VignetteContent, VignetteRarity } from '@bento-pop/supabase-mobile/types';
import { Modal } from '@/components/Modal';
import { PhotoUploader } from '@/components/PhotoUploader';
import { POPY_IMAGES, POPY_LABELS } from '@/components/popy';
import { BoxFrame, VignetteFrame } from '@/components/vignette/VignetteFrame';
import { TintPicker } from '@/components/vignette/TintPicker';
import {
  CONTENT_LABELS,
  IMAGE_SPECS,
  NAME_PROBE_WIDTH,
  RARITY_LABELS,
  VIGNETTE_CONTENTS,
  VIGNETTE_RARITIES,
  VIGNETTE_TEXT_MAX,
  frenchList,
  isImageContent,
  previewBoxItems,
  previewVignette,
  provenanceSuggestion,
  rarityLock,
  validateVignetteInput,
  vignetteInputOf,
  vignetteMissing,
  type SeriesRow,
  type VignetteInput,
  type VignetteRow,
} from '@/lib/collection';
import { createVignetteAction, deleteVignetteAction, updateVignetteAction } from '../../../actions';
import { TextField } from '../../../Field';

const RARITY_HINTS: Record<VignetteRarity, string> = {
  common: 'La plupart des cases.',
  rare: 'Plus difficile à trouver.',
  shiny: 'Un reflet passe sur la vignette.',
  legendary: 'Numérotée, au stand d’un événement.',
};

const CONTENT_HINTS: Record<VignetteContent, string> = {
  popy: 'Une des neuf humeurs de la mascotte.',
  cutout: 'Une personne détourée, en PNG transparent.',
  full: 'Une photo qui remplit toute la fenêtre.',
  wide: 'Une image d’épisode, posée comme un écran.',
  quote: 'Une réplique de l’émission, sans image.',
};

type Face = 'recto' | 'verso' | 'small' | 'empty';

const FACES: { id: Face; label: string }[] = [
  { id: 'recto', label: 'Recto' },
  { id: 'verso', label: 'Dos' },
  { id: 'small', label: 'Petite' },
  { id: 'empty', label: 'Pas encore obtenue' },
];

/** Une case S de la boîte du back-office, deux sixièmes de 370 points. */
const SMALL_WIDTH = 113;

/**
 * La fiche d'une vignette (§7.1) : les champs du §6.2, et l'aperçu en direct
 * dans ses quatre états et dans sa boîte. Le nom qui ne tient pas sur deux
 * lignes de l'étiquette est refusé avant l'envoi (D9), mesuré par une
 * vignette cachée à la plus petite largeur de l'app.
 */
export function VignetteEditor({
  series,
  vignettes,
  vignette,
}: {
  series: SeriesRow;
  vignettes: VignetteRow[];
  /** Absente : une case neuve, ajoutée au bout de la boîte. */
  vignette?: VignetteRow;
}) {
  const router = useRouter();
  const initial = useMemo(
    () => vignetteInputOf(vignette ?? null, series.kind),
    [vignette, series.kind],
  );
  const [values, setValues] = useState<VignetteInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [face, setFace] = useState<Face>('recto');
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof VignetteInput>(key: K, value: VignetteInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(false);
  };

  const draft = series.status === 'draft';
  const number = vignette?.number ?? vignettes.length + 1;
  const total = vignettes.length + (vignette ? 0 : 1);
  const preview = previewVignette(values, series, number, total);
  const boxItems = previewBoxItems(series, vignettes, vignette?.id ?? null, preview);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const suggestion = provenanceSuggestion(series.kind);

  const checked = validateVignetteInput(values, series.kind);
  const missing = checked.ok ? vignetteMissing(checked.value) : [];
  const blockedBySeries = !draft && missing.length > 0;

  const fit = useNameFit(preview.name, preview.provenance ?? '', series.name);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    if (fit.name === false) {
      setError('Le nom ne tient pas sur deux lignes dans l’étiquette : raccourcis-le.');
      return;
    }
    startTransition(async () => {
      if (!vignette) {
        const res = await createVignetteAction(series.id, values);
        if (!res.ok) setError(res.error);
        else router.push(`/collection/series/${series.id}/vignettes/${res.value}`);
        return;
      }
      const res = await updateVignetteAction(vignette.id, values);
      if (!res.ok) setError(res.error);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  };

  const remove = () => {
    if (!vignette) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteVignetteAction(vignette.id);
      if (!res.ok) {
        setError(res.error);
        setDeleting(false);
      } else router.push(`/collection/series/${series.id}`);
    });
  };

  const content = values.content as VignetteContent;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <form onSubmit={submit} className="flex min-w-0 flex-col gap-6">
        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">L’étiquette</h2>
          <TextField
            label="Nom"
            hint="En capitales, deux lignes au plus sur le plus petit iPhone. Il sert aussi au lecteur d’écran."
            value={values.name}
            max={VIGNETTE_TEXT_MAX.name}
            required
            error={
              fit.name === false
                ? 'Trop long pour l’étiquette : il passe sur une troisième ligne.'
                : null
            }
            onChange={(v) => set('name', v)}
          />
          <TextField
            label="Provenance (facultative)"
            hint={`Sur la case vide, à la place du nom : où la trouver. Par exemple « ${suggestion.example} ».`}
            value={values.provenance}
            max={VIGNETTE_TEXT_MAX.provenance}
            error={
              fit.provenance === false
                ? 'Sur la case vide, elle passe sur une troisième ligne et sera coupée.'
                : null
            }
            onChange={(v) => set('provenance', v)}
          />
        </section>

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">Le dessin</h2>
          <fieldset className="flex flex-col gap-1.5 text-[12px] font-medium">
            <legend className="mb-1.5">Contenu</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {VIGNETTE_CONTENTS.map((c) => (
                <label
                  key={c}
                  className={`flex cursor-pointer items-start gap-2 rounded-admin-input border px-3 py-2 text-[13px] ${
                    content === c ? 'border-admin-ink bg-admin-bg/60' : 'border-admin-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="content"
                    checked={content === c}
                    onChange={() => set('content', c)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-semibold">{CONTENT_LABELS[c]}</span>
                    <span className="block text-[12px] font-normal text-admin-muted">
                      {CONTENT_HINTS[c]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {content === 'popy' ? (
            <fieldset className="flex flex-col gap-1.5 text-[12px] font-medium">
              <legend className="mb-1.5">Popy</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
                {ACHIEVEMENT_POPYS.map((p) => (
                  <label
                    key={p}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-admin-input border px-1 py-2 text-[11px] font-normal focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-bento-ink ${
                      values.popy === p
                        ? 'border-bento-ink bg-admin-yellow-soft'
                        : 'border-admin-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="popy"
                      className="sr-only"
                      checked={values.popy === p}
                      onChange={() => set('popy', p)}
                    />
                    <Image src={POPY_IMAGES[p]} alt="" width={40} height={40} />
                    {POPY_LABELS[p]}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {isImageContent(content) ? (
            <ImageField
              kind={content}
              url={values.imageUrl}
              onChange={(url) => set('imageUrl', url)}
            />
          ) : null}

          {content === 'quote' ? (
            <div className="flex flex-col gap-4">
              <TextField
                label="Réplique"
                hint="Sans guillemets : le cadre les pose."
                value={values.quoteText}
                max={VIGNETTE_TEXT_MAX.quoteText}
                rows={3}
                onChange={(v) => set('quoteText', v)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Épisode (facultatif)"
                  hint="« Ép. 138 », sous la réplique."
                  value={values.quoteEpisode}
                  max={VIGNETTE_TEXT_MAX.quoteEpisode}
                  onChange={(v) => set('quoteEpisode', v)}
                />
                <label className="flex flex-col gap-1.5 text-[12px] font-medium">
                  Date (facultative)
                  <input
                    type="date"
                    className="admin-input"
                    value={values.quoteDate}
                    onChange={(e) => set('quoteDate', e.target.value)}
                  />
                  <span className="font-normal text-admin-muted">La date de l’épisode.</span>
                </label>
              </div>
            </div>
          ) : null}

          <TintPicker
            name="vignette-tint"
            label="Teinte"
            hint="Le fond de la fenêtre."
            value={values.tint}
            onChange={(t) => set('tint', t)}
          />
        </section>

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">La rareté et le dos</h2>
          <fieldset className="flex flex-col gap-1.5 text-[12px] font-medium">
            <legend className="mb-1.5">Rareté</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {VIGNETTE_RARITIES.map((r) => {
                const lock = rarityLock(r, series.kind, vignette ?? null);
                return (
                  <label
                    key={r}
                    className={`flex items-start gap-2 rounded-admin-input border px-3 py-2 text-[13px] ${
                      values.rarity === r
                        ? 'border-admin-ink bg-admin-bg/60'
                        : 'border-admin-border'
                    } ${lock ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                  >
                    <input
                      type="radio"
                      name="rarity"
                      checked={values.rarity === r}
                      disabled={!!lock}
                      onChange={() => set('rarity', r)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="font-semibold">{RARITY_LABELS[r]}</span>
                      <span className="block text-[12px] font-normal text-admin-muted">
                        {lock ?? RARITY_HINTS[r]}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {vignette?.everCopied ? (
              <span className="font-normal text-admin-muted">
                Figée depuis le premier exemplaire, comme le compteur d’un succès.
              </span>
            ) : null}
          </fieldset>
          <TextField
            label="Texte du dos (facultatif)"
            hint="Au dos de la vignette, sous le nom de la série."
            value={values.backText}
            max={VIGNETTE_TEXT_MAX.backText}
            rows={4}
            onChange={(v) => set('backText', v)}
          />
        </section>

        <section className="admin-card flex flex-col gap-4 p-5">
          <h2 className="text-[14px] font-semibold">Un invité</h2>
          <label className="flex items-start gap-2 text-[13px]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={values.isGuest}
              onChange={(e) => set('isGuest', e.target.checked)}
            />
            <span>
              Un invité de l’émission y figure
              <span className="block text-[12px] text-admin-muted">
                Sa série ne se publie pas sans son accord écrit, daté.
              </span>
            </span>
          </label>
          {values.isGuest ? (
            <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
              <label className="flex flex-col gap-1.5 text-[12px] font-medium">
                Date de l’accord
                <input
                  type="date"
                  className="admin-input"
                  value={values.guestConsentAt}
                  onChange={(e) => set('guestConsentAt', e.target.value)}
                />
              </label>
              <TextField
                label="Trace de l’accord"
                hint="Où le retrouver : un mail, un message, un contrat."
                value={values.guestConsentNote}
                max={VIGNETTE_TEXT_MAX.guestConsentNote}
                onChange={(v) => set('guestConsentNote', v)}
              />
            </div>
          ) : null}
        </section>

        {missing.length > 0 ? (
          <p
            className={`admin-card px-4 py-3 text-[13px] ${blockedBySeries ? 'border-bento-red text-bento-red' : ''}`}
          >
            {blockedBySeries
              ? `Sa série est sortie : la case reste complète. Il manque ${frenchList(missing)}.`
              : `Incomplète : il manque ${frenchList(missing)}. Elle s’enregistre, mais la série ne se publie pas sans.`}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="admin-btn admin-btn-primary admin-btn-sm"
            disabled={pending || blockedBySeries || fit.name === false || (!!vignette && !dirty)}
          >
            {pending ? 'Enregistrement…' : vignette ? 'Enregistrer' : 'Ajouter la vignette'}
          </button>
          {saved && !dirty ? (
            <span role="status" className="text-[12px] text-admin-muted">
              Enregistrée.
            </span>
          ) : null}
          {vignette && draft ? (
            <button
              type="button"
              className="admin-btn admin-btn-ghost admin-btn-sm ml-auto text-bento-red"
              disabled={pending}
              onClick={() => setDeleting(true)}
            >
              Retirer cette case
            </button>
          ) : null}
        </div>
      </form>

      <aside className="admin-card flex flex-col gap-4 p-5 xl:sticky xl:top-20">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[14px] font-semibold">Aperçu</h2>
          <div role="group" aria-label="Face de la vignette" className="ml-auto inline-flex gap-1">
            {FACES.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={face === f.id}
                className={`admin-btn admin-btn-sm ${face === f.id ? 'admin-btn-primary' : 'admin-btn-ghost'}`}
                onClick={() => setFace(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-[300px] items-center justify-center rounded-admin-input bg-bento-yellow px-3 py-6">
          {face === 'small' ? (
            <VignetteFrame vignette={preview} width={SMALL_WIDTH} size="s" />
          ) : (
            <VignetteFrame
              vignette={preview}
              width={189}
              side={face === 'verso' ? 'verso' : 'recto'}
              empty={face === 'empty'}
            />
          )}
        </div>
        <p className="text-[12px] text-admin-muted">
          À la taille M de l’app.{' '}
          {fit.name === null
            ? ''
            : fit.name
              ? 'Le nom tient sur deux lignes, même sur le plus petit iPhone.'
              : 'Le nom passe sur une troisième ligne : il sera refusé.'}
        </p>

        <h3 className="text-[13px] font-semibold">Dans la boîte</h3>
        <div className="flex justify-center rounded-admin-input bg-bento-yellow px-3 py-5">
          <BoxFrame
            title={series.name}
            tint={series.tint}
            items={boxItems}
            illustration={series.coverUrl}
            width={370}
            lid="open"
          />
        </div>
        <p className="text-[12px] text-admin-muted">
          {vignette
            ? `Case ${number} sur ${total}, soulignée.`
            : `La case ${number}, au bout de la boîte.`}
        </p>
      </aside>

      <NameProbe name={preview.name} provenance={preview.provenance ?? ''} series={series.name} />

      <Modal
        open={deleting}
        onOpenChange={setDeleting}
        crumbs={`Collection · ${series.name}`}
        title="Retirer cette case ?"
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setDeleting(false)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={remove}
            >
              Retirer
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          « {vignette?.name} » disparaît de la série, et les cases suivantes se resserrent. La série
          est en brouillon : personne ne l’a encore.
        </p>
      </Modal>
    </div>
  );
}

const IMAGE_FIELDS: Record<VignetteImageContent, { title: string; hint: string }> = {
  cutout: {
    title: 'Photo détourée',
    hint: 'Un PNG transparent, détouré avant l’envoi : un fond plein est refusé. Recadré à la fenêtre de la vignette, le bas du sujet posé sur son bord.',
  },
  full: {
    title: 'Photo pleine',
    hint: 'Recadrée en 5:7, elle remplit la fenêtre : la petite vignette la montre entière, la grande en rogne un peu le haut et le bas. Garde le sujet au milieu.',
  },
  wide: {
    title: 'Image 16:9',
    hint: 'Recadrée en 16:9, posée comme un écran dans la fenêtre.',
  },
};

/** L'envoi de l'image d'une case : détourée en PNG transparent, pleine en 5:7, ou 16:9. */
function ImageField({
  kind,
  url,
  onChange,
}: {
  kind: VignetteImageContent;
  url: string;
  onChange: (url: string) => void;
}) {
  const spec = IMAGE_SPECS[kind];
  return (
    <div className="flex flex-col gap-1.5 text-[12px] font-medium">
      <span>{IMAGE_FIELDS[kind].title}</span>
      <span className="font-normal text-admin-muted">{IMAGE_FIELDS[kind].hint}</span>
      <div className="flex items-center gap-3">
        <PhotoUploader
          currentUrl={url || null}
          bucket="vignettes"
          pathPrefix={spec.prefix}
          outputFormat={spec.format}
          targetSize={spec.targetSize}
          aspect={spec.aspect}
          requireTransparency={spec.transparent}
          modalLabel={spec.label}
          onUploaded={onChange}
        />
        {url ? (
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => onChange('')}
          >
            Retirer
          </button>
        ) : null}
      </div>
    </div>
  );
}

type Fit = { name: boolean | null; provenance: boolean | null };

/**
 * Le nom et la provenance tiennent-ils sur deux lignes à la plus petite
 * largeur M ? `null` tant que les polices ne sont pas chargées.
 */
function useNameFit(name: string, provenance: string, seriesName: string): Fit {
  const [fit, setFit] = useState<Fit>({ name: null, provenance: null });
  useEffect(() => {
    let live = true;
    const measure = () => {
      const probe = document.getElementById(PROBE_ID);
      const nameEl = probe?.querySelector<HTMLElement>('[data-probe="name"] .mbp-vg__name');
      const provEl = probe?.querySelector<HTMLElement>('[data-probe="empty"] .mbp-vg__prov');
      if (!live || !nameEl) return;
      setFit({
        name: nameEl.scrollHeight <= nameEl.clientHeight + 1,
        provenance: provenance && provEl ? provEl.scrollHeight <= provEl.clientHeight + 1 : true,
      });
    };
    void document.fonts.ready.then(() => requestAnimationFrame(measure));
    return () => {
      live = false;
    };
  }, [name, provenance, seriesName]);
  return fit;
}

const PROBE_ID = 'vignette-name-probe';

/** La vignette cachée qui sert de mètre (D9), hors de l'écran et du lecteur. */
function NameProbe({
  name,
  provenance,
  series,
}: {
  name: string;
  provenance: string;
  series: string;
}) {
  const base = { kind: 'popy', name, series, rarity: 'courante', tint: 'yolk' } as const;
  return (
    <div
      id={PROBE_ID}
      aria-hidden
      className="pointer-events-none fixed left-[-10000px] top-0 flex gap-4"
    >
      <span data-probe="name">
        <VignetteFrame vignette={base} width={NAME_PROBE_WIDTH} still label="" />
      </span>
      <span data-probe="empty">
        <VignetteFrame
          vignette={{ ...base, provenance, number: 1, total: 1 }}
          width={NAME_PROBE_WIDTH}
          empty
          still
          label=""
        />
      </span>
    </div>
  );
}
