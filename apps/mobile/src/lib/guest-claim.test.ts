import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NO_GUEST_BADGES,
  claimSummary,
  formatGuestCode,
  guestClaimErrorMessage,
  guestSheetLine,
  hasGuestBadge,
  isCompleteGuestCode,
  normalizeGuestCode,
  toGuestBadges,
} from './guest-claim';

describe('le code, tel qu’on le tape', () => {
  it('se lit comme la base le lit : capitales, sans tiret ni espace', () => {
    assert.equal(normalizeGuestCode(' 7kq2-m9xd '), '7KQ2M9XD');
  });

  it('lit O pour 0, I et L pour 1, comme le veut Crockford', () => {
    assert.equal(normalizeGuestCode('O1IL-0000'), '01110000');
  });

  it('ne garde que huit caractères', () => {
    assert.equal(normalizeGuestCode('ABCD-EFGH-JKMN'), 'ABCDEFGH');
  });

  it('pose le tiret dès le cinquième caractère', () => {
    assert.equal(formatGuestCode('7kq'), '7KQ');
    assert.equal(formatGuestCode('7kq2'), '7KQ2');
    assert.equal(formatGuestCode('7kq2m'), '7KQ2-M');
    assert.equal(formatGuestCode('7KQ2-M9XD'), '7KQ2-M9XD');
  });

  it('est complet à huit caractères de l’alphabet, U refusé', () => {
    assert.equal(isCompleteGuestCode('7KQ2-M9XD'), true);
    assert.equal(isCompleteGuestCode('7KQ2-M9X'), false);
    assert.equal(isCompleteGuestCode('7KQ2-M9XU'), false);
  });
});

describe('les refus (§5.2)', () => {
  it('traduit chaque refus attendu', () => {
    assert.match(guestClaimErrorMessage('guest_code_invalid') ?? '', /ne marche pas/);
    assert.match(guestClaimErrorMessage('guest_claim_rate_limited') ?? '', /une heure/);
    assert.match(guestClaimErrorMessage('guest_claim_edition_conflict') ?? '', /Écris-nous/);
    assert.match(guestClaimErrorMessage('guest_claims_disabled') ?? '', /en pause/);
    assert.match(guestClaimErrorMessage('guest_claim_needs_kept_account') ?? '', /adresse/);
    assert.match(guestClaimErrorMessage('guest_claim_needs_terms') ?? '', /conditions/);
    assert.match(guestClaimErrorMessage('guest_claim_own_profile') ?? '', /tu y es déjà/);
  });

  it('laisse un refus inconnu au message commun', () => {
    assert.equal(guestClaimErrorMessage('boom'), null);
  });
});

describe('ce que la récupération va faire (chantier 50)', () => {
  const base = { pseudo: 'ancien', hasProfile: false, recovery: false, mergePseudo: null };

  it('un invité rejoint le profil déjà là', () => {
    assert.match(claimSummary({ ...base, hasProfile: true }), /Ses bentos rejoignent ton profil\. @ancien mènera vers toi/);
    assert.match(claimSummary(base), /deviennent les tiens/);
  });

  it('un compte perdu revient tel quel', () => {
    assert.match(claimSummary({ ...base, recovery: true }), /^Tu retrouves ton compte comme tu l’as laissé[^@]*$/);
  });

  it('et le profil refait mène à lui, pas l’inverse', () => {
    assert.match(
      claimSummary({ ...base, recovery: true, mergePseudo: 'refait' }),
      /Ton profil actuel, @refait, le rejoint.*@refait mènera vers @ancien\./,
    );
  });
});

describe('les comptes à tampon (D17)', () => {
  const badges = toGuestBadges([{ id: 'u1', pseudo: 'Joueur_Du_Grenier' }]);

  it('reconnaît un compte par son identifiant', () => {
    assert.equal(hasGuestBadge(badges, { id: 'u1' }), true);
    assert.equal(hasGuestBadge(badges, { id: 'u2' }), false);
  });

  it('à défaut, par son pseudo, sans la casse ni l’arobase', () => {
    assert.equal(hasGuestBadge(badges, { pseudo: 'joueur_du_grenier' }), true);
    assert.equal(hasGuestBadge(badges, { pseudo: '@JOUEUR_DU_GRENIER' }), true);
    assert.equal(hasGuestBadge(badges, { pseudo: 'autre' }), false);
  });

  it('ne reconnaît personne sans liste', () => {
    assert.equal(hasGuestBadge(NO_GUEST_BADGES, { id: 'u1', pseudo: 'Joueur_Du_Grenier' }), false);
  });
});

describe('la phrase de la feuille (§5.6)', () => {
  it('nomme le compte, dont l’accord tient pour une invitée', () => {
    assert.equal(guestSheetLine('elda', false), 'Le compte @elda est passé dans l’émission.');
  });

  it('dit qui a composé le bento tant qu’il n’est pas réclamé', () => {
    assert.match(guestSheetLine('elda', true), /Son bento a été composé par l’équipe\.$/);
  });
});
