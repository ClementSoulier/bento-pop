/**
 * Ce que les CGV, la page de rétractation et ses mails disent du vendeur
 * (docs/BOUTIQUE.md, §9). Les mêmes données que la page Mentions légales.
 *
 * `draft` : tant que les CGV ne sont pas relues et que le médiateur n'est pas
 * désigné, la page `/cgv` l'annonce en tête et ne s'indexe pas. À passer à
 * `false` avec la relecture, avant l'ouverture des paiements.
 */
export const SHOP_LEGAL = {
  draft: true,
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
   * Le médiateur de la consommation (§9) : la SMP, choisie le 30/11/2026
   * (25 € HT pour 3 ans), adresse de correspondance tirée de ses mentions
   * légales. Effectif une fois la convention signée.
   */
  mediator: {
    name: 'Société Médiation Professionnelle',
    address: 'Alteritae, 5 rue Salvaing, 12000 Rodez',
    url: 'https://www.mediateur-consommation-smp.fr',
  } as null | { name: string; address: string; url: string },
  /** L'identifiant unique Refashion des t-shirts (§9), reçu à l'inscription. */
  refashionIdu: null as string | null,
} as const;

/** La page de la fonctionnalité de rétractation (D21). */
export const WITHDRAWAL_PATH = '/boutique/retractation';

/** Le libellé imposé par l'article D221-5 du code de la consommation. */
export const WITHDRAWAL_LINK_LABEL = 'Renoncer au contrat ici';
