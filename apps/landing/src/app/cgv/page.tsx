import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LegalPage } from '@/components/LegalPage';
import { SHOP_LEGAL, WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from '@/content/shop-legal';

export const metadata: Metadata = {
  title: 'Conditions générales de vente',
  description: 'Conditions générales de vente de la boutique Bento Pop sur bento-pop.com : prix, livraison, rétractation, garanties.',
  alternates: { canonical: '/cgv' },
  robots: { index: !SHOP_LEGAL.draft, follow: true },
};

const SITE = 'https://bento-pop.com';
const { seller, textiles } = SHOP_LEGAL;

/** Ce qui reste à fournir avant l'ouverture (docs/BOUTIQUE.md, §9), bien visible. */
function ToComplete({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-bento-red/15 px-1 font-semibold text-bento-ink">[À compléter : {children}]</mark>;
}

const box = 'my-5 rounded-[18px] border-[3px] border-bento-ink bg-bento-cream px-5 py-4 text-[15px]';

/**
 * Les CGV de la boutique (docs/BOUTIQUE.md, lot 6, complétées le 30/11 et le
 * 01/12/2026). L'encadré des garanties légales (annexe de
 * l'article D211-2) et le formulaire type de rétractation (annexe de l'article
 * R221-1) reprennent les textes officiels mot pour mot.
 */
export default function CgvPage() {
  return (
    <LegalPage eyebrow="La boutique" title="Conditions générales de vente" updatedAt="01/12/2026">
      {SHOP_LEGAL.draft ? (
        <p className={box}>
          <strong>Version provisoire, en cours de relecture.</strong> Ces conditions s’appliqueront à l’ouverture des
          paiements de la boutique.
        </p>
      ) : null}

      <section>
        <h2>1. Le vendeur</h2>
        <p>
          La boutique de <strong>bento-pop.com</strong> vend les articles de {seller.brand}. Le vendeur est&nbsp;:
        </p>
        <ul>
          <li>
            <strong>{seller.name}</strong>, au capital de {seller.capital}
          </li>
          <li>Siège social : {seller.address}</li>
          <li>{seller.rcs}</li>
          <li>N° TVA intracommunautaire : {seller.vat}</li>
          <li>
            Service client :{' '}
            <a href={`mailto:${seller.email}`}>{seller.email}</a>, <a href={seller.phoneHref}>{seller.phone}</a>
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Champ d’application</h2>
        <p>
          Ces conditions régissent les ventes de la boutique à des consommateurs, pour une livraison en France
          métropolitaine (Corse comprise) ou un retrait sur un événement. Elles sont acceptées en cochant la case prévue à
          cet effet avant le paiement. Les conditions applicables sont celles en vigueur le jour de la commande.
        </p>
        <p>
          Pour commander, vous devez être majeur, ou avoir l’accord de la personne qui exerce l’autorité parentale.
        </p>
      </section>

      <section>
        <h2>3. Les articles</h2>
        <p>
          Chaque fiche de la boutique décrit l’article, ses tailles ou variantes et sa disponibilité. Les photos le montrent
          aussi fidèlement que possible, mais les couleurs peuvent varier légèrement d’un écran à l’autre. Les articles
          sont vendus dans la limite des stocks affichés.
        </p>
        <p>
          Si, par exception, un article se révèle indisponible après votre paiement, nous vous prévenons par mail et vous
          remboursons l’article manquant, ou toute la commande si vous le préférez, sans délai et au plus tard 14 jours
          après le paiement.
        </p>
      </section>

      <section>
        <h2>4. Les prix</h2>
        <p>
          Les prix sont indiqués en euros, toutes taxes comprises (TVA française à 20 %). Les frais d’envoi sont affichés
          sur chaque fiche et dans le panier avant le paiement : un forfait, offert au-delà d’un montant d’achats quand la
          boutique le propose. Le retrait sur un événement est gratuit. Le prix facturé est celui affiché au moment de la
          commande.
        </p>
      </section>

      <section>
        <h2>5. La commande</h2>
        <ol>
          <li>Vous choisissez vos articles et les ajoutez au panier.</li>
          <li>Dans le panier, vous choisissez l’envoi ou le retrait sur un événement, puis «&nbsp;Payer&nbsp;».</li>
          <li>
            Les articles sont alors réservés pendant 30 minutes, et vous passez sur la page de paiement sécurisée de
            notre prestataire Stripe. Vous y donnez votre adresse email, votre nom et, pour un envoi, votre adresse de
            livraison, et vous acceptez les présentes conditions.
          </li>
          <li>
            La vente est conclue dès la confirmation du paiement. Une page de confirmation s’affiche avec le numéro de
            commande (par exemple BP-0042), et votre facture vous est envoyée par mail. Stripe vous envoie aussi un reçu
            de paiement.
          </li>
        </ol>
        <p>
          {seller.name} conserve la trace de chaque commande et vous la communique sur simple demande à{' '}
          <a href={`mailto:${seller.email}`}>{seller.email}</a>. Pour une commande de 120&nbsp;€ ou plus, le contrat est
          conservé 10 ans et vous pouvez y accéder à tout moment (articles L213-1 et D213-1 du code de la consommation).
        </p>
      </section>

      <section>
        <h2>6. Le paiement</h2>
        <p>
          Le paiement se fait en ligne, au moment de la commande, par carte bancaire, Apple Pay ou Google Pay, sur la
          page de notre prestataire Stripe. Le montant est débité à la confirmation de la commande. {seller.name}{' '}
          n’a jamais accès à vos données de carte.
        </p>
      </section>

      <section>
        <h2>7. La livraison</h2>
        <p>
          Les colis sont envoyés par La Poste, avec un numéro de suivi, en France métropolitaine (Corse comprise). Le
          délai d’expédition est indiqué sur les fiches et dans le panier ; s’y ajoute le délai d’acheminement de La
          Poste. Sauf délai différent annoncé avant la commande, l’article est livré au plus tard 30 jours après la
          commande. Un mail vous prévient de l’envoi, avec le numéro de suivi.
        </p>
        <p>
          Si la livraison n’a pas lieu dans ce délai, vous pouvez nous demander de livrer dans un délai supplémentaire
          raisonnable puis, à défaut, mettre fin à la commande et être remboursé, comme le prévoient les articles L216-6
          et suivants du code de la consommation.
        </p>
        <p>
          Les risques de perte ou d’endommagement vous sont transférés quand vous, ou la personne que vous désignez, prenez
          physiquement possession de l’article. Jusque-là, ils restent à notre charge&nbsp;:
        </p>
        <ul>
          <li>
            <strong>Colis perdu</strong> : si le suivi ne bouge plus ou si le colis n’arrive pas, écrivez-nous. Nous
            ouvrons la réclamation auprès de La Poste et, sans attendre son issue, nous vous renvoyons la commande ou vous
            la remboursons, à votre choix.
          </li>
          <li>
            <strong>Colis abîmé ou incomplet</strong> : écrivez-nous avec une photo. Nous vous renvoyons les articles
            concernés ou vous les remboursons, à votre choix.
          </li>
          <li>
            <strong>Colis revenu chez nous</strong> (non réclamé au bureau de poste, ou adresse incomplète ou erronée) :
            nous vous écrivons, et vous choisissez entre un nouvel envoi, contre le forfait d’envoi de la boutique, et le
            remboursement de la commande, frais d’envoi compris.
          </li>
        </ul>
      </section>

      <section>
        <h2>8. Le retrait sur un événement</h2>
        <p>
          Le panier propose les événements de l’agenda Bento Pop où un retrait est possible, jusqu’à quelques jours avant
          leur date. Un mail vous prévient quand votre commande est prête, avec le lieu, la date et le stand. Présentez
          votre numéro de commande et votre nom ; une personne de votre choix peut retirer la commande avec ces mêmes
          informations.
        </p>
        <p>
          Si la commande n’est pas retirée pendant l’événement, nous vous écrivons : vous choisissez entre un envoi par
          La Poste, au forfait d’envoi de la boutique (offert si la commande atteint le montant de l’envoi offert), et le
          remboursement de la commande. Sans réponse de votre part dans les 30 jours, la commande est annulée et
          remboursée. Si l’événement est annulé, nous vous proposons de la même façon l’envoi, sans frais de port, ou le
          remboursement.
        </p>
      </section>

      <section id="retractation">
        <h2>9. Le droit de rétractation</h2>
        <p>
          Vous disposez d’un délai de 14 jours pour vous rétracter, sans avoir à donner de motif. Il court à partir du
          jour où vous, ou la personne que vous désignez, prenez physiquement possession de l’article (à la livraison ou
          au retrait). Si une commande arrive en plusieurs colis, il court à partir de la réception du dernier.
        </p>
        <p>
          <strong>Pour vous rétracter</strong>, informez-nous de votre décision avant la fin du délai&nbsp;:
        </p>
        <ul>
          <li>
            en ligne, par le lien «&nbsp;<Link href={WITHDRAWAL_PATH}>{WITHDRAWAL_LINK_LABEL}</Link>&nbsp;» présent en bas de
            chaque page ;
          </li>
          <li>
            ou par une déclaration dénuée d’ambiguïté, par mail à{' '}
            <a href={`mailto:${seller.email}`}>{seller.email}</a> ou par courrier à {seller.name}, {seller.address}.
            Vous pouvez utiliser le <a href="#formulaire">modèle de formulaire</a> ci-dessous, sans obligation.
          </li>
        </ul>
        <p>
          Vous pouvez également exercer votre droit de rétractation en ligne sur{' '}
          <Link href={WITHDRAWAL_PATH}>{`${SITE}${WITHDRAWAL_PATH}`}</Link>. Si vous utilisez cette fonctionnalité en ligne, nous vous enverrons, dans les meilleurs
          délais, un accusé de réception de la rétractation sur un support durable (par exemple, par courriel), y compris
          son contenu ainsi que la date et l’heure de sa soumission.
        </p>
        <p>
          <strong>Le renvoi des articles.</strong> Si la commande n’est pas encore partie, nous l’arrêtons et vous
          n’avez rien à renvoyer. Sinon, renvoyez les articles sans retard excessif et au plus tard 14 jours après nous
          avoir informés de votre décision, à l’adresse suivante, avec votre numéro de commande&nbsp;:{' '}
          {SHOP_LEGAL.returnAddress.join(', ')}. <strong>Les frais directs de renvoi sont à votre charge.</strong>
        </p>
        <p>
          <strong>Le remboursement.</strong> Nous vous remboursons tous les paiements reçus, y compris les frais
          d’envoi payés à la commande, sans retard excessif et au plus tard 14 jours à compter du jour où nous
          sommes informés de votre décision. Le remboursement se fait avec le moyen de paiement utilisé pour la commande,
          sans frais pour vous. Nous pouvons différer le remboursement jusqu’à ce que nous ayons reçu les articles ou
          jusqu’à ce que vous ayez fourni une preuve de leur expédition, la date retenue étant celle du premier de ces
          faits.
        </p>
        <p>
          Votre responsabilité n’est engagée qu’à l’égard de la dépréciation des articles résultant de manipulations
          autres que celles nécessaires pour établir leur nature, leurs caractéristiques et leur bon fonctionnement (par
          exemple, un vêtement porté ou lavé).
        </p>
        <p>
          <strong>Pas d’échange.</strong> Pour une autre taille, rétractez-vous puis passez une nouvelle commande.
        </p>
      </section>

      <section id="garanties">
        <h2>10. Les garanties légales</h2>
        <p>
          Pour faire jouer une garantie, écrivez à <a href={`mailto:${seller.email}`}>{seller.email}</a> avec votre
          numéro de commande et, si possible, une photo du défaut. Les frais de renvoi d’un article non conforme sont à
          notre charge.
        </p>
        <div className={box}>
          <p>
            Le consommateur dispose d’un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en
            œuvre de la garantie légale de conformité en cas d’apparition d’un défaut de conformité. Durant ce délai, le
            consommateur n’est tenu d’établir que l’existence du défaut de conformité et non la date d’apparition de
            celui-ci.
          </p>
          <p>
            Lorsque le contrat de vente du bien prévoit la fourniture d’un contenu numérique ou d’un service numérique de
            manière continue pendant une durée supérieure à deux ans, la garantie légale est applicable à ce contenu
            numérique ou ce service numérique tout au long de la période de fourniture prévue. Durant ce délai, le
            consommateur n’est tenu d’établir que l’existence du défaut de conformité affectant le contenu numérique ou
            le service numérique et non la date d’apparition de celui-ci.
          </p>
          <p>
            La garantie légale de conformité emporte obligation pour le professionnel, le cas échéant, de fournir toutes
            les mises à jour nécessaires au maintien de la conformité du bien.
          </p>
          <p>
            La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans
            un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui.
          </p>
          <p>
            Si le bien est réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d’une
            extension de six mois de la garantie initiale.
          </p>
          <p>
            Si le consommateur demande la réparation du bien, mais que le vendeur impose le remplacement, la garantie
            légale de conformité est renouvelée pour une période de deux ans à compter de la date de remplacement du
            bien.
          </p>
          <p>
            Le consommateur peut obtenir une réduction du prix d’achat en conservant le bien ou mettre fin au contrat en
            se faisant rembourser intégralement contre restitution du bien, si :
          </p>
          <p>
            1° Le professionnel refuse de réparer ou de remplacer le bien ;
            <br />
            2° La réparation ou le remplacement du bien intervient après un délai de trente jours ;
            <br />
            3° La réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur,
            notamment lorsque le consommateur supporte définitivement les frais de reprise ou d’enlèvement du bien non
            conforme, ou s’il supporte les frais d’installation du bien réparé ou de remplacement ;
            <br />
            4° La non-conformité du bien persiste en dépit de la tentative de mise en conformité du vendeur restée
            infructueuse.
          </p>
          <p>
            Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le
            défaut de conformité est si grave qu’il justifie que la réduction du prix ou la résolution du contrat soit
            immédiate. Le consommateur n’est alors pas tenu de demander la réparation ou le remplacement du bien au
            préalable.
          </p>
          <p>Le consommateur n’a pas droit à la résolution de la vente si le défaut de conformité est mineur.</p>
          <p>
            Toute période d’immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie qui
            restait à courir jusqu’à la délivrance du bien remis en état.
          </p>
          <p>
            Les droits mentionnés ci-dessus résultent de l’application des articles L. 217-1 à L. 217-32 du code de la
            consommation.
          </p>
          <p>
            Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt
            une amende civile d’un montant maximal de 300 000 euros, qui peut être porté jusqu’à 10 % du chiffre
            d’affaires moyen annuel (article L. 241-5 du code de la consommation).
          </p>
          <p className="!mb-0">
            Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641 à
            1649 du code civil, pendant une durée de deux ans à compter de la découverte du défaut. Cette garantie donne
            droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre restitution du
            bien.
          </p>
        </div>
      </section>

      <section>
        <h2>11. Force majeure</h2>
        <p>
          {seller.name} n’est pas responsable d’un retard ou d’une inexécution dus à un cas de force majeure, au sens de
          l’article 1218 du code civil. Nous vous en prévenons dès que possible, et vous pouvez alors mettre fin à la
          commande et être remboursé.
        </p>
      </section>

      <section>
        <h2>12. Propriété intellectuelle</h2>
        <p>
          Les dessins, les visuels, les personnages (dont les Popy) et le logo {seller.brand} sont protégés par le droit
          d’auteur et le droit des marques. L’achat d’un article ne donne aucun droit de les reproduire ni de les
          exploiter.
        </p>
      </section>

      <section>
        <h2>13. Données personnelles</h2>
        <p>
          Les données de votre commande servent à la traiter, à vous livrer et à tenir notre comptabilité. Le détail
          (données, durées, destinataires, droits) figure dans la <Link href="/confidentialite">politique de
          confidentialité</Link>.
        </p>
      </section>

      <section>
        <h2>14. Réclamations, médiation et droit applicable</h2>
        <p>
          Pour toute réclamation, écrivez d’abord à <a href={`mailto:${seller.email}`}>{seller.email}</a> ou appelez le{' '}
          <a href={seller.phoneHref}>{seller.phone}</a> : nous vous répondons au plus vite.
        </p>
        <p>
          Si le désaccord persiste, vous pouvez recourir gratuitement au médiateur de la consommation dont nous relevons
          {SHOP_LEGAL.mediator ? (
            <>
              {' '}
              : {SHOP_LEGAL.mediator.name}, {SHOP_LEGAL.mediator.address},{' '}
              <a href={SHOP_LEGAL.mediator.url} target="_blank" rel="noopener noreferrer">
                {SHOP_LEGAL.mediator.url.replace(/^https?:\/\//, '')}
              </a>
            </>
          ) : (
            <>
              {' '}
              : <ToComplete>nom, adresse et site du médiateur</ToComplete>
            </>
          )}
          , dans un délai d’un an à compter de votre réclamation écrite.
        </p>
        <p>
          Ces conditions sont rédigées en français et soumises au droit français. À défaut d’accord amiable, vous pouvez
          saisir le tribunal compétent selon les règles de droit commun, ou celui du lieu où vous demeuriez au moment de
          la commande ou du fait dommageable (article R631-3 du code de la consommation).
        </p>
      </section>

      <section>
        <h2>15. Textiles</h2>
        <p>
          Les t-shirts de la boutique sont des t-shirts vierges achetés à{' '}
          {`${textiles.supplier} (${textiles.supplierBrand})`}, puis imprimés aux visuels de {seller.brand}. Ce
          fournisseur établi en France, adhérent de Refashion,
          l’éco-organisme de la filière des textiles (identifiant unique {textiles.supplierIdu}), les déclare et en verse
          l’éco-contribution.
        </p>
        <p>
          Un vêtement usé ne se jette pas avec les ordures ménagères : il se dépose propre et sec dans un point de
          collecte des textiles, même abîmé, pour être réemployé ou recyclé.
        </p>
      </section>

      <section id="formulaire">
        <h2>Annexe</h2>
        <div className={box}>
          <p className="font-bold uppercase">Modèle de formulaire de rétractation</p>
          <p>
            (Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du
            contrat.)
          </p>
          <p>
            A l’attention de {seller.name}, {seller.address}, {seller.email} :
          </p>
          <p>
            Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la
            vente du bien (*)/pour la prestation de services (*) ci-dessous :
          </p>
          <p>
            Commandé le (*)/reçu le (*) :
            <br />
            Nom du (des) consommateur(s) :
            <br />
            Adresse du (des) consommateur(s) :
            <br />
            Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) :
            <br />
            Date :
          </p>
          <p className="!mb-0">(*) Rayez la mention inutile.</p>
        </div>
      </section>
    </LegalPage>
  );
}
