import { z } from 'zod';
import { SLUG_PATTERN } from '../slugify';
import { MAX_PRICE_CENTS } from './money';

/** Plafonds, les mêmes que ceux de la base (supabase/migrations/…_landing_shop.sql). */
export const MAX_IMAGES = 6;
export const MAX_VARIANTS = 20;
export const MAX_STOCK = 100_000;
export const MAX_SHIPPING_FEE_CENTS = 10_000;

/* Segments déjà pris par les pages de la landing sous /boutique/ (lot 3). */
const RESERVED_PRODUCT_SLUGS = new Set(['panier', 'merci']);

const isHttp = (value: string) => /^https?:\/\//.test(value);

export const shopImageSchema = z.object({
  url: z.string().trim().max(1000).refine(isHttp, 'Adresse de photo invalide.'),
  alt: z
    .string()
    .trim()
    .min(1, 'Décris chaque photo (texte alternatif, lu aux personnes aveugles).')
    .max(200, 'Texte alternatif trop long (200 caractères au plus).'),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const shopVariantSchema = z.object({
  id: z.string().uuid().optional(),
  label: z
    .string()
    .trim()
    .min(1, 'Chaque variante a besoin d’un libellé (« M », « Taille unique »…).')
    .max(40, 'Libellé de variante trop long (40 caractères au plus).'),
  stock: z
    .number({ invalid_type_error: 'Stock invalide : un nombre entier.' })
    .int('Stock invalide : un nombre entier.')
    .min(0, 'Le stock ne descend pas sous zéro.')
    .max(MAX_STOCK, 'Stock trop élevé.'),
  /** Stock lu à l'ouverture du formulaire (cf. `shop_admin_save_product`). */
  expected_stock: z.number().int().nullable().optional(),
  archived: z.boolean(),
});

export const shopProductSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, 'Nom requis.').max(120, 'Nom trop long (120 caractères au plus).'),
    slug: z
      .string()
      .trim()
      .min(1, 'Slug requis.')
      .max(120)
      .regex(SLUG_PATTERN, 'Slug : minuscules, chiffres et tirets uniquement.')
      .refine((v) => !RESERVED_PRODUCT_SLUGS.has(v), 'Ce slug est réservé par le site, choisis-en un autre.'),
    price_cents: z
      .number({ invalid_type_error: 'Prix invalide : 25 ou 25,90.' })
      .int('Prix invalide : 25 ou 25,90.')
      .min(1, 'Prix requis.')
      .max(MAX_PRICE_CENTS, 'Prix trop élevé (1 000 € au plus).'),
    status: z.enum(['draft', 'published', 'archived']),
    seo_description: z.string().trim().max(300, 'Description SEO trop longue.').optional().default(''),
    /* Validé à part par `validateProductDoc`, qui connaît la liste des éléments permis. */
    description: z.unknown(),
    images: z.array(shopImageSchema).max(MAX_IMAGES, `${MAX_IMAGES} photos au plus.`),
    variants: z
      .array(shopVariantSchema)
      .min(1, 'Ajoute au moins une variante (« Taille unique » pour un article sans taille).')
      .max(MAX_VARIANTS, `${MAX_VARIANTS} variantes au plus.`),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.variants.forEach((v, i) => {
      if (v.archived) return;
      const key = v.label.trim().toLocaleLowerCase('fr');
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants', i, 'label'],
          message: `Deux variantes visibles s’appellent « ${v.label.trim()} ».`,
        });
      }
      seen.add(key);
    });
    if (data.status === 'published') {
      if (data.images.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['images'],
          message: 'Un article en ligne a besoin d’au moins une photo.',
        });
      }
      if (!data.variants.some((v) => !v.archived)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants'],
          message: 'Un article en ligne a besoin d’au moins une variante visible.',
        });
      }
    }
  });

export type ShopProductPayload = z.input<typeof shopProductSchema>;
export type ShopProductData = z.output<typeof shopProductSchema>;

export const shopSettingsSchema = z
  .object({
    is_open: z.boolean(),
    shipping_fee_cents: z
      .number({ invalid_type_error: 'Forfait invalide : 5 ou 5,90.' })
      .int()
      .min(0, 'Forfait invalide.')
      .max(MAX_SHIPPING_FEE_CENTS, 'Forfait trop élevé (100 € au plus).'),
    free_shipping_from_cents: z
      .number({ invalid_type_error: 'Seuil invalide : 50 ou 49,90.' })
      .int()
      .min(1, 'Seuil invalide : laisse vide pour ne jamais offrir l’envoi.')
      .max(MAX_PRICE_CENTS * 10, 'Seuil trop élevé.')
      .nullable(),
    shipping_delay_label: z
      .string()
      .trim()
      .min(1, 'Délai d’expédition requis (« Expédié sous 5 jours ouvrés »).')
      .max(80, 'Délai trop long (80 caractères au plus).'),
    pickup_cutoff_days: z
      .number({ invalid_type_error: 'Nombre de jours invalide.' })
      .int('Nombre de jours invalide.')
      .min(0, 'Nombre de jours invalide.')
      .max(30, '30 jours au plus.'),
  })
  .superRefine((data, ctx) => {
    // Un forfait à 0 reste permis (envoi toujours offert) : l'écran le signale.
    if (data.free_shipping_from_cents !== null && data.shipping_fee_cents === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['free_shipping_from_cents'],
        message: 'L’envoi est déjà gratuit (forfait à 0) : vide le seuil, ou fixe un forfait.',
      });
    }
  });

export type ShopSettingsPayload = z.input<typeof shopSettingsSchema>;

/** Les messages d'une validation, par chemin (« variants.1.label »). */
export function issuesByPath(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
