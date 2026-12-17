import 'server-only';
import * as z from 'zod4';
import type { ShopOrderStatus, ShopProductStatus } from '@bento-pop/supabase/types';
import { loadProduct } from '@/app/(protected)/boutique/[id]/load';
import type { EditableProduct } from '@/app/(protected)/boutique/[id]/ProductEditor';
import {
  deleteProduct,
  reorderProducts,
  saveProduct,
  saveShopSettings,
} from '@/app/(protected)/boutique/actions';
import { loadOrder, type OrderDetail } from '@/app/(protected)/boutique/commandes/[id]/load';
import {
  markHanded,
  markReady,
  resendOrderMail,
  shipOrder,
  undoOrderStep,
  type StepResult,
} from '@/app/(protected)/boutique/commandes/actions';
import { loadOrders, type OrderRow } from '@/app/(protected)/boutique/commandes/load';
import { loadShop } from '@/app/(protected)/boutique/load';
import { loadShopSettings } from '@/app/(protected)/boutique/reglages/load';
import { loadPickups } from '@/app/(protected)/boutique/retraits/[eventId]/load';
import { setWithdrawalHandled } from '@/app/(protected)/boutique/retractations/actions';
import { loadWithdrawals } from '@/app/(protected)/boutique/retractations/load';
import { PRODUCT_STATUS_LABELS } from '@/lib/shop/catalog';
import { EMPTY_PRODUCT_DOC, productDocFromText, productDocToText } from '@/lib/shop/description';
import { invoiceMailState, invoiceUrl, landingUrl } from '@/lib/shop/invoices';
import { MAX_PRICE_CENTS } from '@/lib/shop/money';
import {
  ORDER_STATUS_LABELS,
  ORDER_VIEWS,
  addressLines,
  deliveryLabel,
  formatPickupDate,
  laPosteTrackingUrl,
  normalizeTracking,
  orderSteps,
  orderView,
  stepSendsMail,
  stripePaymentUrl,
} from '@/lib/shop/orders';
import { MAX_IMAGES, MAX_SHIPPING_FEE_CENTS, MAX_STOCK, MAX_VARIANTS } from '@/lib/shop/schemas';
import { ackState, withdrawalScopeLabel, type WithdrawalRow } from '@/lib/shop/withdrawals';
import { slugify } from '@/lib/slugify';
import { createServerClient } from '@/lib/supabase/server';
import { count, day, euros, fields, list, mergeList, patch, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { resolveImage } from '../uploads';
import type { Deletion } from './deletions';
import { id, image, limit, needOne, plain } from './input';
import { changes } from './site-common';

/** La boutique du site : articles, commandes, retraits, rétractations, réglages. */

const STATUS = {
  brouillon: 'draft',
  en_ligne: 'published',
  archive: 'archived',
} as const satisfies Record<string, ShopProductStatus>;
const statut = z.enum(Object.keys(STATUS) as [keyof typeof STATUS, ...(keyof typeof STATUS)[]]);

/** Un montant en euros, en centimes comme dans la base. */
function cents(amount: number, what: string): number {
  const value = Math.round(amount * 100);
  if (Math.abs(amount * 100 - value) > 1e-6)
    throw new ToolError(`${what} : deux décimales au plus.`);
  return value;
}

type Variant = { id?: string; label: string; stock: number; archived: boolean };

const variantLine = (v: Variant) =>
  `${v.label} : ${v.stock} en stock${v.archived ? ' (masquée)' : ''}`;
const itemLine = (i: { product_name: string; variant_label: string; quantity: number }) =>
  `${i.quantity} × ${i.product_name}${i.variant_label === 'Taille unique' ? '' : ` (${i.variant_label})`}`;

async function productOf(productId: string): Promise<EditableProduct> {
  const { product, error } = await loadProduct(await createServerClient(), productId);
  // Une lecture à moitié manquée ferait effacer des photos au prochain enregistrement.
  if (error) throw new ToolError(`L’article n’a pas pu être lu en entier : ${error}`);
  if (!product) throw new ToolError(`Article introuvable : ${productId}`);
  return product;
}

async function settingsNow() {
  const { settings, pickupEvents } = await loadShopSettings(await createServerClient());
  if (!settings) throw new ToolError('Les réglages de la boutique n’ont pas pu être lus.');
  return { settings, pickupEvents };
}

const produits = defineTool({
  name: 'produits',
  title: 'Voir la boutique',
  description:
    'Les articles de la boutique du site dans leur ordre d’affichage, avec prix, stock et statut, et les réglages : ouverte ou fermée, envoi, retrait.',
  level: 'read',
  input: z.strictObject({ statut: statut.optional(), limite: limit(60) }),
  async run({ statut: wanted, limite }) {
    const [{ products, isOpen, toPrepare }, { settings: s, pickupEvents }] = await Promise.all([
      loadShop(await createServerClient()),
      settingsNow(),
    ]);
    const shown = products.filter((p) => !wanted || p.status === STATUS[wanted]);
    return [
      fields([
        [
          'Boutique',
          isOpen ? 'ouverte' : 'fermée : les articles se voient, personne ne peut payer',
        ],
        ['Commandes à préparer', toPrepare],
        ['Envoi', s.shipping_fee_cents === 0 ? 'offert' : euros(s.shipping_fee_cents)],
        ['Envoi offert dès', s.free_shipping_from_cents && euros(s.free_shipping_from_cents)],
        ['Délai affiché', s.shipping_delay_label],
        [
          'Retrait sur place',
          `fermé ${count(s.pickup_cutoff_days, 'jour')} avant, ${count(pickupEvents, 'événement')} à venir`,
        ],
      ]),
      '',
      count(shown.length, 'article'),
      list(
        shown,
        (p) =>
          [
            quoted(p.name),
            euros(p.price_cents),
            PRODUCT_STATUS_LABELS[p.status],
            `${p.stock} en stock, ${count(p.visible_variants, 'variante')}`,
            p.cover_url ? null : 'sans photo',
            p.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { max: limite, empty: 'Aucun article.' },
      ),
    ].join('\n');
  },
});

const produit = defineTool({
  name: 'produit',
  title: 'Voir un article de la boutique',
  description: 'Un article de la boutique : textes, prix, photos, variantes et stock.',
  level: 'read',
  input: z.strictObject({ id: id('de l’article') }),
  async run({ id: productId }) {
    const p = await productOf(productId);
    return [
      fields([
        ['Nom', quoted(p.name)],
        ['Prix TTC', euros(p.price_cents)],
        ['Statut', PRODUCT_STATUS_LABELS[p.status]],
        ['Adresse', `${landingUrl()}/boutique/${p.slug}`],
        [
          'Description pour les moteurs de recherche',
          p.seo_description && quoted(p.seo_description),
        ],
        ['Déjà commandé', p.ordered ? 'oui : il s’archive, il ne se supprime plus' : 'non'],
        ['Identifiant', p.id],
      ]),
      '',
      'Variantes',
      list(p.variants, variantLine),
      '',
      'Photos, la première en couverture',
      list(p.images, (i) => `${i.url} | ${quoted(i.alt)}`, { empty: 'Aucune photo.' }),
      '',
      'Description',
      productDocToText(p.description) || '(vide)',
    ].join('\n');
  },
});

type GivenVariant = { nom: string; stock?: number; masquee?: boolean };

/**
 * Les variantes à enregistrer, et celles en vente que la liste oublie : absentes de
 * l'envoi, la base les efface. Une variante masquée, elle, n'a pas à être redonnée.
 */
function mergeVariants(current: readonly Variant[], given: readonly GivenVariant[]) {
  const visible = current.filter((v) => !v.archived);
  const masked = current.filter((v) => v.archived);
  const names = given.map((v) => v.nom.toLocaleLowerCase('fr'));
  const twice = given.find((_, i) => names.indexOf(names[i]!) !== i);
  if (twice) throw new ToolError(`La variante ${quoted(twice.nom)} est donnée deux fois.`);
  const { next } = mergeList<Variant>(
    [...visible, ...masked],
    given.map((v) => ({ label: v.nom, stock: v.stock, archived: v.masquee })),
    'label',
  );
  const noStock = next.find((v) => v.stock === undefined);
  if (noStock)
    throw new ToolError(`La variante ${quoted(noStock.label)} est nouvelle : donne son stock.`);
  const kept = new Set(next.map((v) => v.id));
  return {
    next: [
      ...next.map((v) => ({ ...v, archived: v.archived ?? false })),
      ...masked.filter((v) => !kept.has(v.id)),
    ],
    removed: visible.filter((v) => !kept.has(v.id)),
  };
}

async function mergePhotos(
  current: EditableProduct['images'],
  given: readonly { image: string; texte?: string }[],
): Promise<{ next: EditableProduct['images']; removed: EditableProduct['images'] }> {
  const photos = [];
  for (const { image: reference, texte } of given) {
    if (current.some((i) => i.url === reference)) {
      photos.push({ url: reference, alt: texte });
      continue;
    }
    const { url, width, height } = await resolveImage(reference, ['photo_produit']);
    // Une photo d'un autre article serait effacée avec lui : chaque article a les siennes.
    if (!width || !height)
      throw new ToolError('Une nouvelle photo se dépose avec deposer_image, usage photo_produit.');
    if (!texte) throw new ToolError('Décris chaque nouvelle photo dans texte.');
    photos.push({ url, alt: texte, width, height });
  }
  return mergeList(current, photos, 'url');
}

const enregistrerProduit = defineTool({
  name: 'enregistrer_produit',
  title: 'Enregistrer un article de la boutique',
  description:
    'Crée un article de la boutique (sans id : nom, prix et variantes obligatoires), en brouillon sauf demande, ou change les champs donnés. En ligne, il se voit aussitôt et demande une photo.',
  level: 'write',
  input: z.strictObject({
    id: id('de l’article à modifier').optional(),
    nom: z.string().trim().min(1).max(120).optional(),
    prix: z
      .number()
      .min(0.01)
      .max(MAX_PRICE_CENTS / 100)
      .optional()
      .describe('En euros TTC, le même pour toutes les variantes'),
    statut: statut.optional().describe('archive : retiré du site, gardé pour ses commandes'),
    description: z
      .string()
      .max(20_000)
      .optional()
      .describe('Paragraphes, listes « - », **gras**, *italique* et [liens](adresse), sans titres'),
    variantes: z
      .array(
        z.strictObject({
          nom: z.string().trim().min(1).max(40).describe('« M », ou « Taille unique »'),
          stock: z.number().int().min(0).max(MAX_STOCK).optional(),
          masquee: z
            .boolean()
            .optional()
            .describe('Retirée de la vente, gardée pour ses commandes'),
        }),
      )
      .min(1)
      .max(MAX_VARIANTS)
      .optional()
      .describe(
        'Toutes les variantes en vente, dans l’ordre. Une variante en place garde le stock non donné',
      ),
    photos: z
      .array(
        z.strictObject({
          image: image.describe(
            'Référence de deposer_image (usage photo_produit), ou adresse d’une photo en place',
          ),
          texte: z
            .string()
            .trim()
            .min(1)
            .max(200)
            .optional()
            .describe('Ce que montre la photo, obligatoire pour une nouvelle'),
        }),
      )
      .max(MAX_IMAGES)
      .optional()
      .describe('Toutes les photos, dans l’ordre, la couverture d’abord'),
    retirer_absents: z
      .boolean()
      .default(false)
      .describe(
        'Accepter que les variantes ou photos oubliées dans la liste disparaissent pour de bon',
      ),
    slug: z
      .string()
      .max(120)
      .optional()
      .describe(
        'Fin de l’adresse de la page, tirée du nom par défaut. La changer casse les liens partagés',
      ),
    description_seo: z
      .string()
      .trim()
      .max(300)
      .optional()
      .describe('Pour les moteurs de recherche, 160 signes ou moins'),
  }),
  covers: ['boutique/actions.ts#saveProduct'],
  async run({
    id: productId,
    nom,
    prix,
    statut: status,
    description,
    variantes,
    photos,
    retirer_absents,
    slug,
    description_seo,
  }) {
    needOne({ nom, prix, status, description, variantes, photos, slug, description_seo });
    if (!productId && (!nom || prix === undefined || !variantes)) {
      throw new ToolError('Un nouvel article demande un nom, un prix et au moins une variante.');
    }
    const before: Omit<EditableProduct, 'id' | 'ordered' | 'variants'> & { variants: Variant[] } =
      productId
        ? await productOf(productId)
        : {
            name: '',
            slug: slugify(nom!),
            price_cents: 0,
            status: 'draft',
            seo_description: '',
            description: EMPTY_PRODUCT_DOC,
            images: [],
            variants: [],
          };
    const variants = variantes && mergeVariants(before.variants, variantes);
    const images = photos && (await mergePhotos(before.images, photos));
    const lost = [
      ...(variants?.removed ?? []).map((v) => `variante ${variantLine(v)}`),
      ...(images?.removed ?? []).map((i) => `photo ${quoted(i.alt)}, fichier compris`),
    ];
    if (lost.length && !retirer_absents) {
      throw new ToolError(
        `Rien n’est enregistré. Absents de la liste donnée, ils disparaîtraient :\n${list(lost, (l) => l)}\nRedonne-les, ou passe retirer_absents: true si la personne veut les retirer.`,
      );
    }
    const next = patch(before, {
      name: nom,
      slug,
      price_cents: prix === undefined ? undefined : cents(prix, 'Prix'),
      status: status && STATUS[status],
      seo_description: description_seo,
      description: description === undefined ? undefined : productDocFromText(description),
      images: images?.next,
      variants: variants?.next,
    });
    const changed = changes(before, next, {
      name: 'nom',
      slug: 'adresse',
      price_cents: ['prix', euros],
      status: ['statut', (s) => PRODUCT_STATUS_LABELS[s]],
      seo_description: 'description pour les moteurs de recherche',
      description: ['description', (d) => quoted(productDocToText(d), 160)],
      images: ['photos', (i) => i.map((p) => quoted(p.alt, 60)).join(', ') || 'aucune'],
      variants: ['variantes', (v) => v.map(variantLine).join(', ') || 'aucune'],
    });
    if (productId && changed.length === 0) {
      return { text: 'Rien n’a changé : l’article avait déjà ces valeurs.', unchanged: true };
    }
    const saved = must(
      await saveProduct({
        ...(productId ? { id: productId } : {}),
        name: next.name,
        slug: next.slug,
        price_cents: next.price_cents,
        status: next.status,
        seo_description: next.seo_description,
        description: next.description,
        images: next.images,
        variants: next.variants.map((v) => ({
          ...v,
          // Le stock lu à l'instant : une commande entre-temps fait tout refuser.
          expected_stock:
            before.variants.find((b) => b.id !== undefined && b.id === v.id)?.stock ?? null,
        })),
      }),
    );
    return {
      text: [
        `Article ${productId ? 'modifié' : 'créé'} : ${quoted(next.name)}, ${PRODUCT_STATUS_LABELS[next.status]}. Identifiant : ${saved.id}`,
        ...(productId
          ? [list(changed, (c) => c)]
          : [`Prix : ${euros(next.price_cents)}`, list(saved.variants, variantLine)]),
        ...(lost.length ? ['Retirés', list(lost, (l) => l)] : []),
        ...(saved.archived.length
          ? [`Déjà commandées, masquées plutôt qu’effacées : ${saved.archived.join(', ')}`]
          : []),
        ...(next.status === 'published'
          ? [`En ligne : ${landingUrl()}/boutique/${next.slug}`]
          : []),
      ].join('\n'),
      target: next.name,
      details: { article: saved.id, cree: !productId, changements: changed },
    };
  },
});

const rangerProduits = defineTool({
  name: 'ranger_produits',
  title: 'Ranger les articles de la boutique',
  description:
    'Place les articles donnés en tête de la boutique, dans cet ordre. Les autres suivent, dans leur ordre actuel.',
  level: 'write',
  input: z.strictObject({
    ids: z.array(z.guid()).min(1).max(200).describe('Identifiants des articles'),
  }),
  covers: ['boutique/actions.ts#reorderProducts'],
  async run({ ids }) {
    const { products } = await loadShop(await createServerClient());
    const unknown = ids.filter((x) => !products.some((p) => p.id === x));
    if (unknown.length)
      throw new ToolError(`Articles introuvables, rien n’est rangé : ${unknown.join(', ')}`);
    const first = [...new Set(ids)].map((x) => products.find((p) => p.id === x)!);
    const next = [...first, ...products.filter((p) => !ids.includes(p.id))];
    const order = list(next, (p) => quoted(p.name));
    if (next.every((p, i) => p.id === products[i]!.id)) {
      return { text: `Rien n’a changé, l’ordre était déjà celui-ci\n${order}`, unchanged: true };
    }
    must(await reorderProducts(next.map((p) => p.id)));
    return {
      text: `Nouvel ordre\n${order}`,
      target: count(first.length, 'article'),
      details: { ordre: next.map((p) => p.name) },
    };
  },
});

const reglerBoutique = defineTool({
  name: 'regler_boutique',
  title: 'Régler l’envoi et le retrait de la boutique',
  description:
    'Change les réglages donnés de la boutique, en vigueur aussitôt. Ouvrir ou fermer la boutique passe par l’outil interrupteur.',
  level: 'write',
  input: z.strictObject({
    forfait_envoi: z
      .number()
      .min(0)
      .max(MAX_SHIPPING_FEE_CENTS / 100)
      .optional()
      .describe('En euros TTC par commande, 0 pour toujours offert'),
    envoi_offert_des: z
      .number()
      .min(0.01)
      .max(MAX_PRICE_CENTS / 10)
      .nullable()
      .optional()
      .describe('En euros, null pour jamais'),
    delai: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional()
      .describe('Affiché tel quel : « Expédié sous 5 jours ouvrés »'),
    jours_avant_retrait: z
      .number()
      .int()
      .min(0)
      .max(30)
      .optional()
      .describe('Combien de jours avant un événement le retrait sur place se ferme'),
  }),
  covers: ['boutique/actions.ts#saveShopSettings'],
  async run({ forfait_envoi, envoi_offert_des, delai, jours_avant_retrait }) {
    needOne({ forfait_envoi, envoi_offert_des, delai, jours_avant_retrait });
    const { settings } = await settingsNow();
    const next = patch(settings, {
      shipping_fee_cents:
        forfait_envoi === undefined ? undefined : cents(forfait_envoi, 'Forfait d’envoi'),
      free_shipping_from_cents:
        envoi_offert_des == null ? envoi_offert_des : cents(envoi_offert_des, 'Envoi offert dès'),
      shipping_delay_label: delai,
      pickup_cutoff_days: jours_avant_retrait,
    });
    const changed = changes(settings, next, {
      shipping_fee_cents: ['forfait d’envoi', euros],
      free_shipping_from_cents: ['envoi offert dès', (c) => (c === null ? 'jamais' : euros(c))],
      shipping_delay_label: 'délai affiché',
      pickup_cutoff_days: ['retrait fermé', (n) => `${count(n, 'jour')} avant`],
    });
    if (changed.length === 0)
      return { text: 'Rien n’a changé : ces réglages étaient déjà en place.', unchanged: true };
    must(await saveShopSettings(next));
    return {
      text: `Boutique réglée\n${list(changed, (c) => c)}`,
      target: 'Réglages',
      details: { changements: changed },
    };
  },
});

const VIEWS = ['a_preparer', 'en_cours', 'remboursees', 'toutes'] as const;
const viewOf = (vue: (typeof VIEWS)[number]) => orderView(vue.replace('_', '-'));

async function ordersOf(vue: (typeof VIEWS)[number]) {
  const orders = await loadOrders(await createServerClient(), viewOf(vue), null);
  if (orders.error) throw new ToolError(`Les commandes n’ont pas pu être lues : ${orders.error}`);
  return orders;
}

const commandes = defineTool({
  name: 'commandes',
  title: 'Voir les commandes de la boutique',
  description:
    'Les commandes payées de la boutique : articles, acheteur, livraison, statut. Avec evenement : les colis à remettre sur place, avec les téléphones.',
  level: 'read',
  input: z.strictObject({
    vue: z.enum(VIEWS).optional().describe('Par défaut a_preparer, ou toutes avec une recherche'),
    recherche: z.string().max(100).optional().describe('Numéro, nom ou adresse mail'),
    evenement: id('de l’événement de retrait').optional(),
    limite: limit(50),
  }),
  async run({ vue, recherche, evenement, limite }) {
    if (evenement) {
      const { event, rows } = await loadPickups(await createServerClient(), evenement);
      if (!event) throw new ToolError(`Événement introuvable : ${evenement}`);
      return [
        `${quoted(event.title)}, ${formatPickupDate(event.date)}, ${[event.place, event.stand].filter(Boolean).join(', ')}`,
        `${count(rows.length, 'colis', 'colis')}, ${rows.filter((r) => r.status === 'handed').length} remis, ${rows.filter((r) => r.status === 'paid').length} encore à préparer`,
        list(
          rows,
          (r) =>
            [
              r.number,
              quoted(r.name),
              r.phone && quoted(r.phone),
              r.shop_order_items.map(itemLine).join(', '),
              euros(r.total_cents),
              ORDER_STATUS_LABELS[r.status],
            ]
              .filter(Boolean)
              .join(' | '),
          { max: limite },
        ),
      ].join('\n');
    }
    const view = vue ?? (recherche ? 'toutes' : 'a_preparer');
    const { rows, statuses, pickups, openWithdrawals, withdrawnOrders } = await ordersOf(view);
    const found = rows.filter(
      (o) =>
        !recherche ||
        plain(`${o.number} ${o.name ?? ''} ${o.email ?? ''}`).includes(plain(recherche)),
    );
    return [
      fields([
        ...ORDER_VIEWS.map(
          (v) =>
            [
              v.label,
              statuses.filter((s) => (v.statuses as readonly string[]).includes(s)).length,
            ] as const,
        ),
        ['Rétractations à traiter', openWithdrawals.length],
        ...[...pickups].map(
          ([eventId, e]) =>
            [
              `Colis pour ${quoted(e.title)}, ${day(e.date)}`,
              `${e.count}, événement ${eventId}`,
            ] as const,
        ),
      ]),
      '',
      `${viewOf(view).label}, ${count(found.length, 'commande')}`,
      list(
        found,
        (o) =>
          [
            o.number,
            `payée le ${when(o.paid_at)}`,
            quoted(o.name),
            o.email,
            deliveryLabel(o.delivery, o.pickup_snapshot),
            o.shop_order_items.map(itemLine).join(', '),
            euros(o.total_cents),
            ORDER_STATUS_LABELS[o.status],
            o.mail_error ? 'mail non parti' : null,
            withdrawnOrders.has(o.id) ? 'rétractation à traiter' : null,
          ]
            .filter(Boolean)
            .join(' | '),
        { max: limite, empty: 'Aucune commande.' },
      ),
    ].join('\n');
  },
});

const orderRef = z.string().min(1).max(40).describe('Numéro de commande (BP-0042) ou identifiant');

/** La commande d'un numéro écrit à peu près : « 42 », « bp 42 », « BP-0042 ». */
function findOrder(rows: readonly OrderRow[], reference: string): OrderRow {
  const digits = /^\s*(?:bp)?[\s-]*(\d+)\s*$/i.exec(reference)?.[1];
  const found = rows.find(
    (o) => o.id === reference || (digits && Number(o.number.replace(/\D/g, '')) === Number(digits)),
  );
  if (!found)
    throw new ToolError(
      `Commande introuvable : ${quoted(reference)}. Les paniers non payés n’y sont pas.`,
    );
  return found;
}

const addressOf = (address: OrderDetail['billing_address']) => {
  const lines = addressLines(address);
  return lines.length ? quoted(lines.join(', ')) : null;
};

const withdrawalLine = (w: WithdrawalRow) =>
  [
    w.handled_at ? `traitée le ${when(w.handled_at)}` : 'à traiter',
    `envoyée le ${when(w.submitted_at)}`,
    quoted(w.name),
    w.email,
    quoted(withdrawalScopeLabel(w), 600),
    ackState(w).text,
    w.id,
  ].join(' | ');

const commande = defineTool({
  name: 'commande',
  title: 'Voir une commande de la boutique',
  description:
    'Une commande en entier : articles, montants, acheteur, adresse, suivi, mails, paiement, facture, rétractations.',
  level: 'read',
  input: z.strictObject({ commande: orderRef }),
  async run({ commande: reference }) {
    const row = findOrder((await ordersOf('toutes')).rows, reference);
    const {
      order: o,
      withdrawals,
      creditNotes,
    } = await loadOrder(await createServerClient(), row.id);
    if (!o) throw new ToolError(`Commande introuvable : ${row.number}`);
    return [
      fields([
        ['Commande', o.number],
        ['Statut', ORDER_STATUS_LABELS[o.status]],
        ['Acheteur', quoted(o.name)],
        ['Mail', o.email],
        ['Téléphone', o.phone && quoted(o.phone)],
        ['Livraison', deliveryLabel(o.delivery, o.pickup_snapshot)],
        ['Adresse de livraison', addressOf(o.shipping_address)],
        ['Adresse de facturation', addressOf(o.billing_address)],
        [
          'Suivi',
          o.tracking_number && `${o.tracking_number}, ${laPosteTrackingUrl(o.tracking_number)}`,
        ],
        ['Payée', o.paid_at && when(o.paid_at)],
        ['Expédiée', o.shipped_at && when(o.shipped_at)],
        ['Prête au retrait', o.ready_at && when(o.ready_at)],
        ['Remise', o.handed_at && when(o.handed_at)],
        [
          'Mail de l’étape',
          o.mail_sent_at
            ? `parti le ${when(o.mail_sent_at)}`
            : o.mail_error && `NON PARTI : ${o.mail_error}`,
        ],
      ]),
      '',
      'Articles',
      list(o.shop_order_items, (i) => `${itemLine(i)}, ${euros(i.unit_price_cents * i.quantity)}`),
      fields([
        ['Envoi', o.shipping_cents === 0 ? 'offert' : euros(o.shipping_cents)],
        ['Total TTC', `${euros(o.total_cents)}, dont ${euros(o.vat_cents)} de TVA`],
        ['Remboursé', o.refunded_cents > 0 ? euros(o.refunded_cents) : null],
        ['Paiement', stripePaymentUrl(o.stripe_payment_intent_id)],
        ['Facture', o.invoice_number && `${o.invoice_number}, ${invoiceMailState(o).text}`],
        ['Lien de la facture', o.invoice_token && invoiceUrl(landingUrl(), o.invoice_token)],
        ['Avoirs', creditNotes.map((n) => `${n.number}, ${euros(n.amount_cents)}`).join(' ; ')],
      ]),
      ...(withdrawals.length ? ['', 'Rétractations', list(withdrawals, withdrawalLine)] : []),
    ].join('\n');
  },
});

const STEPS = {
  expediee: 'ship',
  prete: 'ready',
  remise: 'hand',
  annuler_etape: 'undo',
  renvoyer_mail: null,
} as const;
type Step = keyof typeof STEPS;

const STEP_DONE: Record<Step, string> = {
  expediee: 'expédiée',
  prete: 'prête au retrait',
  remise: 'remise à l’acheteur',
  annuler_etape: 'revenue d’un cran',
  renvoyer_mail: 'mail renvoyé',
};

const canDo = (geste: Step, o: { status: ShopOrderStatus; delivery: OrderRow['delivery'] }) =>
  geste === 'renvoyer_mail'
    ? stepSendsMail(o.status)
    : orderSteps(o.status, o.delivery).some((s) => s.kind === STEPS[geste]);

const mailText = (r: Extract<StepResult, { ok: true }>) =>
  r.mail === 'sent'
    ? 'mail parti à l’acheteur'
    : r.mail === 'failed'
      ? `MAIL NON PARTI (${r.mailError ?? 'raison inconnue'}), à retenter avec renvoyer_mail`
      : 'sans mail';

const avancerCommande = defineTool({
  name: 'avancer_commande',
  title: 'Faire avancer des commandes',
  description:
    'Fait passer des commandes de la boutique à l’étape suivante. expediee (avec le suivi La Poste) et prete (retrait sur place) envoient aussitôt un mail à chaque acheteur ; remise et annuler_etape n’envoient rien.',
  level: 'write',
  input: z.strictObject({
    geste: z
      .enum(Object.keys(STEPS) as [Step, ...Step[]])
      .describe('annuler_etape revient d’un cran, et efface le suivi d’une expédition'),
    commandes: z
      .array(
        z.strictObject({
          numero: orderRef,
          suivi: z.string().max(60).optional().describe('Numéro de suivi La Poste, pour expediee'),
        }),
      )
      .min(1)
      .max(50),
  }),
  covers: [
    'boutique/commandes/actions.ts#shipOrder',
    'boutique/commandes/actions.ts#markReady',
    'boutique/commandes/actions.ts#markHanded',
    'boutique/commandes/actions.ts#undoOrderStep',
    'boutique/commandes/actions.ts#resendOrderMail',
  ],
  async run({ geste, commandes: given }) {
    const { rows, withdrawnOrders } = await ordersOf('toutes');
    const wanted = given.map(({ numero, suivi }) => ({ order: findOrder(rows, numero), suivi }));
    // Tout se vérifie avant le premier mail.
    const blocked = wanted.flatMap(({ order: o, suivi }, i) => {
      if (wanted.findIndex((w) => w.order.id === o.id) !== i)
        return [`${o.number} est donnée deux fois`];
      if (!canDo(geste, o)) {
        return [
          `${o.number} : impossible, elle est au statut « ${ORDER_STATUS_LABELS[o.status]} », livraison ${o.delivery === 'pickup' ? 'en retrait sur place' : 'par envoi'}`,
        ];
      }
      if (geste === 'expediee' && !normalizeTracking(suivi ?? '')) {
        return [
          `${o.number} : numéro de suivi ${suivi ? 'illisible' : 'manquant'}, 8 à 30 lettres et chiffres`,
        ];
      }
      return [];
    });
    if (blocked.length) throw new ToolError(`Rien n’est fait.\n${list(blocked, (b) => b)}`);

    const done: string[] = [];
    const failed: string[] = [];
    for (const { order: o, suivi } of wanted) {
      const result = await {
        expediee: () => shipOrder(o.id, suivi ?? ''),
        prete: () => markReady(o.id),
        remise: () => markHanded(o.id),
        annuler_etape: () => undoOrderStep(o.id, o.status),
        renvoyer_mail: () => resendOrderMail(o.id),
      }[geste]();
      if (!result.ok) {
        failed.push(`${o.number} : ${result.error}`);
        continue;
      }
      const ok = must(result);
      done.push(
        [
          geste === 'renvoyer_mail' ? o.number : `${o.number} ${STEP_DONE[geste]}`,
          mailText(ok),
          ...(withdrawnOrders.has(o.id) ? ['attention, une rétractation est à traiter'] : []),
        ].join(', '),
      );
    }
    if (done.length === 0) throw new ToolError(failed.join('\n'));
    return {
      text: [
        list(done, (d) => d),
        ...(failed.length ? ['En échec', list(failed, (f) => f)] : []),
      ].join('\n'),
      target: wanted.length === 1 ? wanted[0]!.order.number : count(wanted.length, 'commande'),
      details: { geste, commandes: wanted.map((w) => w.order.number) },
    };
  },
});

const retractations = defineTool({
  name: 'retractations',
  title: 'Voir les rétractations de la boutique',
  description:
    'Les acheteurs qui renoncent à leur commande. Rembourser dans Stripe sous 14 jours et corriger le stock se font à la main.',
  level: 'read',
  input: z.strictObject({
    toutes: z.boolean().default(false).describe('Rendre aussi celles déjà traitées'),
    limite: limit(50),
  }),
  async run({ toutes, limite }) {
    const { rows, open } = await loadWithdrawals(
      await createServerClient(),
      toutes ? 'toutes' : 'a-traiter',
    );
    return `${count(open, 'rétractation')} à traiter\n${list(
      rows,
      (w) =>
        `${w.shop_orders ? `${w.shop_orders.number}, ${ORDER_STATUS_LABELS[w.shop_orders.status]}` : `commande introuvable, saisie ${quoted(w.order_number)}`} | ${withdrawalLine(w)}`,
      { max: limite, empty: 'Aucune.' },
    )}`;
  },
});

const traiterRetractation = defineTool({
  name: 'traiter_retractation',
  title: 'Marquer une rétractation traitée',
  description:
    'Note une rétractation comme traitée, une fois l’article revenu et l’acheteur remboursé dans Stripe, ou la rouvre. Ne rembourse rien et ne touche pas au stock.',
  level: 'write',
  input: z.strictObject({
    id: id('de la rétractation'),
    traitee: z.boolean().default(true).describe('false pour la rouvrir'),
  }),
  covers: ['boutique/retractations/actions.ts#setWithdrawalHandled'],
  async run({ id: withdrawalId, traitee }) {
    const { rows } = await loadWithdrawals(await createServerClient(), 'toutes');
    const row = rows.find((w) => w.id === withdrawalId);
    if (!row) throw new ToolError(`Rétractation introuvable : ${withdrawalId}`);
    const name = `Rétractation de la commande ${row.shop_orders?.number ?? quoted(row.order_number)}`;
    if (Boolean(row.handled_at) === traitee) {
      return {
        text: `${name} : déjà ${traitee ? 'traitée' : 'à traiter'}, rien n’a changé.`,
        unchanged: true,
      };
    }
    must(await setWithdrawalHandled(withdrawalId, traitee));
    return {
      text: `${name} : ${traitee ? 'traitée. Le remboursement dans Stripe et le stock se vérifient à la main.' : 'à traiter de nouveau.'}`,
      target: withdrawalId,
      details: { traitee },
    };
  },
});

export const BOUTIQUE_TOOLS: readonly ToolDef[] = [
  produits,
  produit,
  commandes,
  commande,
  retractations,
  enregistrerProduit,
  rangerProduits,
  reglerBoutique,
  avancerCommande,
  traiterRetractation,
];

export const BOUTIQUE_DELETIONS: Record<string, Deletion> = {
  produit: {
    label: 'un article de la boutique jamais commandé',
    covers: ['boutique/actions.ts#deleteProduct'],
    async preview(productId) {
      const p = await productOf(productId);
      if (p.ordered) {
        throw new ToolError(
          `${quoted(p.name)} a déjà été commandé : il ne se supprime plus. Pour le retirer du site : enregistrer_produit, statut archive.`,
        );
      }
      return {
        title: `Supprimer l’article de la boutique ${quoted(p.name)}`,
        lines: [
          ['Statut', PRODUCT_STATUS_LABELS[p.status]],
          ['Prix', euros(p.price_cents)],
          ['Variantes', p.variants.map(variantLine).join(', ')],
          ['Photos effacées', String(p.images.length)],
        ],
        warning: 'L’article et ses photos sont effacés pour de bon.',
      };
    },
    async run(productId) {
      const p = await productOf(productId);
      must(await deleteProduct(productId));
      return {
        text: `Article supprimé : ${quoted(p.name)}.`,
        target: p.name,
        details: { article: productId },
      };
    },
  },
};
