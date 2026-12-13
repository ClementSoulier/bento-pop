'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { StampButton, StampLink } from '@/components/StampButton';
import { confirmNewsletter } from '@/lib/newsletter/actions';
import {
  CONFIRM_TOKEN_FIELD,
  NEWSLETTER_ADDRESS,
  type NewsletterConfirmResult,
} from '@/lib/newsletter/form';

const ERRORS: Record<Extract<NewsletterConfirmResult, { status: 'error' }>['reason'], string> = {
  rate_limited: 'Trop de tentatives à la suite. Réessaie dans un quart d’heure.',
  unavailable: 'La confirmation ne répond pas pour le moment. Réessaie un peu plus tard.',
};

/**
 * Le lien est inconnu, expiré ou déjà utilisé : le même message dans les
 * trois cas, sans jamais l'adresse.
 */
export function NewsletterLinkInvalid() {
  return (
    <>
      <p className="font-display-sm text-[22px] leading-tight">Ce lien ne marche plus</p>
      <p className="mt-3">
        Il a peut-être déjà servi, ou il a expiré : un lien de confirmation vaut 7 jours. Si tu as
        déjà confirmé ton inscription, tout est bon, la newsletter arrivera.
      </p>
      <p className="mt-3">
        Sinon, inscris-toi de nouveau : un nouveau lien partira dans ta boîte mail.
      </p>
      <div className="mt-5">
        <StampLink href="/#newsletter" variant="primary">
          M’inscrire à la newsletter
        </StampLink>
      </div>
    </>
  );
}

/**
 * Le bouton qui confirme l'inscription (docs/NEWSLETTER.md, D9). Les
 * antivirus des messageries ouvrent les liens tout seuls : ouvrir la page ne
 * confirme rien, seul ce clic le fait.
 */
export function NewsletterConfirm({ token, email }: { token: string; email: string }) {
  const [result, formAction, pending] = useActionState(confirmNewsletter, null);

  if (result?.status === 'confirmed') {
    return (
      <div role="status">
        <p className="font-display-sm text-[22px] leading-tight">C’est confirmé, bienvenue dans la newsletter.</p>
        <p className="mt-3">
          La prochaine newsletter de Bento Pop arrivera dans ta boîte mail. Chaque numéro porte un
          lien pour te désinscrire en un clic.
        </p>
        <p className="mt-3">
          Pour ne pas la rater, ajoute <strong className="break-words">{NEWSLETTER_ADDRESS}</strong>{' '}
          à tes contacts. Et si un numéro tombe dans tes spams, signale-le comme
          «&nbsp;Non&nbsp;spam&nbsp;».
        </p>
        <div className="mt-5">
          <StampLink href="/" variant="primary">
            Retour à l’accueil
          </StampLink>
        </div>
      </div>
    );
  }

  if (result?.status === 'invalid') {
    return (
      <div role="status">
        <NewsletterLinkInvalid />
      </div>
    );
  }

  return (
    <form action={formAction} aria-busy={pending}>
      <input type="hidden" name={CONFIRM_TOKEN_FIELD} value={token} />
      <p className="font-display-sm text-[22px] leading-tight">Encore un clic</p>
      <p className="mt-3">
        Tu t’inscris à la newsletter de Bento Pop avec l’adresse{' '}
        <strong className="break-all">{email}</strong>.
      </p>
      <div className="mt-5">
        <StampButton type="submit" variant="primary" size="lg" disabled={pending}>
          {pending ? 'Confirmation…' : 'Confirmer mon inscription'}
        </StampButton>
      </div>
      <p role="status" aria-live="polite" className="mt-4 min-h-[1.5em] text-[15px] font-semibold">
        {result?.status === 'error' ? ERRORS[result.reason] : null}
      </p>
      <p className="text-[14px] text-bento-ink/75">
        Ce n’est pas toi ? Ferme simplement cette page : sans confirmation, l’adresse est effacée
        d’ici 7 jours. Voir aussi la{' '}
        <Link href="/confidentialite#newsletter" className="underline underline-offset-[3px]">
          politique de confidentialité
        </Link>
        .
      </p>
    </form>
  );
}
