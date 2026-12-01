/**
 * Ce que les CGV, la page de rétractation et ses mails disent du vendeur
 * (docs/BOUTIQUE.md, §9). Les mêmes données que la page Mentions légales.
 *
 * `draft` : la page `/cgv` s'annonce « version provisoire » et ne s'indexe pas.
 * Passé à `false` le 01/12/2026 : médiateur signé, article « Textiles »
 * tranché par Refashion (D29).
 */
export const SHOP_LEGAL = {
  draft: false,
  seller: {
    name: 'Liventure SAS',
    brand: 'Bento Pop',
    capital: '4 000 €',
    address: '9 rue des Chênes, 72300 Souvigné-sur-Sarthe',
    siren: '992 458 091',
    /** Mention RCS : ville du greffe et numéro (LCEN, art. 19 ; facture). */
    rcs: 'RCS Le Mans 992 458 091',
    vat: 'FR25992458091',
    email: 'contact@bento-pop.com',
    /** Le numéro du service client, celui déclaré chez Stripe (R111-1). */
    phone: '06 77 11 99 25',
    phoneHref: 'tel:+33677119925',
  },
  /** Où renvoyer un article après une rétractation : le siège (confirmé le 30/11/2026). */
  returnAddress: ['Liventure SAS · Bento Pop', '9 rue des Chênes', '72300 Souvigné-sur-Sarthe'],
  /**
   * Le médiateur de la consommation (§9) : la SMP, convention signée le
   * 01/12/2026 pour 3 ans ; l'adresse est celle de saisine de sa charte.
   */
  mediator: {
    name: 'Société Médiation Professionnelle',
    address: 'Alteritae, 5 rue Salvaing, 12000 Rodez',
    url: 'https://www.mediateur-consommation-smp.fr',
  } as null | { name: string; address: string; url: string },
  /**
   * Les t-shirts (D29) : achetés vierges à un fournisseur français adhérent de
   * Refashion, qui les déclare. « Bento Pop » n'est pas une marque de vêtements
   * déposée : selon Refashion (réponse du 01/12/2026), Liventure n'a alors pas
   * à adhérer ni d'identifiant unique propre.
   */
  textiles: {
    supplier: "Design'Partner SAS",
    supplierBrand: 'La Maison du Tee-shirt',
    supplierIdu: 'FR356161_11LHHS',
  },
} as const;

/** La page de la fonctionnalité de rétractation (D21). */
export const WITHDRAWAL_PATH = '/boutique/retractation';

/** Le libellé imposé par l'article D221-5 du code de la consommation. */
export const WITHDRAWAL_LINK_LABEL = 'Renoncer au contrat ici';
