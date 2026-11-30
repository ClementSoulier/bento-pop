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
    vat: 'FR25992458091',
    email: 'contact@bento-pop.com',
  },
  /** Où renvoyer un article après une rétractation (à confirmer, §9). */
  returnAddress: ['Liventure SAS · Bento Pop', '9 rue des Chênes', '72300 Souvigné-sur-Sarthe'],
  /** Le médiateur de la consommation, à désigner avant l'ouverture (§9). */
  mediator: null as null | { name: string; address: string; url: string },
  /** L'identifiant unique Refashion, si Liventure doit adhérer (§9). */
  refashionIdu: null as string | null,
} as const;

/** La page de la fonctionnalité de rétractation (D21). */
export const WITHDRAWAL_PATH = '/boutique/retractation';

/** Le libellé imposé par l'article D221-5 du code de la consommation. */
export const WITHDRAWAL_LINK_LABEL = 'Renoncer au contrat ici';
