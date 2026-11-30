import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readyMail, shippedMail, type OrderMailData } from './order-mail';

const DATA: OrderMailData = {
  number: 'BP-0042',
  name: 'Ada Lovelace',
  items: [
    { productName: 'T-shirt Popy', variantLabel: 'M', quantity: 2 },
    { productName: 'Stickers', variantLabel: 'Taille unique', quantity: 1 },
  ],
  totalCents: 5500,
  trackingNumber: '6A12345678901',
  pickup: { title: 'Japan Expo', date: '2027-07-03', place: 'Paris Nord Villepinte', stand: 'Stand B-12' },
  shopUrl: 'https://bento-pop.com/boutique',
};

test('mail « expédiée » : objet, numéro de suivi en clair et lien La Poste', () => {
  const mail = shippedMail(DATA);
  assert.equal(mail.subject, 'Ta commande BP-0042 est partie');
  assert.match(mail.text, /^Bonjour Ada,/);
  assert.match(mail.text, /numéro de suivi : 6A12345678901/);
  assert.match(mail.text, /suivre-vos-envois\?code=6A12345678901/);
  assert.match(mail.text, /- 2 × T-shirt Popy \(M\)\n- 1 × Stickers\n/);
  assert.match(mail.text, /Total payé : 55,00/);
  assert.match(mail.html, /<strong>6A12345678901<\/strong>/);
  assert.match(mail.html, /lang="fr"/);
});

test('mail « expédiée » sans numéro de suivi : rien de cassé', () => {
  const mail = shippedMail({ ...DATA, trackingNumber: null });
  assert.doesNotMatch(mail.text, /suivi/);
  assert.match(mail.text, /arrive d’ici quelques jours/);
});

test('mail « prête au retrait » : événement, date, lieu, stand et numéro à donner', () => {
  const mail = readyMail(DATA);
  assert.equal(mail.subject, 'Ta commande BP-0042 t’attend à Japan Expo');
  assert.match(mail.text, /Japan Expo\nsamedi 3 juillet 2027\nParis Nord Villepinte\nStand B-12/);
  assert.match(mail.text, /numéro de commande BP-0042/);
  assert.match(mail.html, /Japan Expo<br>samedi 3 juillet 2027<br>Paris Nord Villepinte<br>Stand B-12/);
});

test('le HTML échappe ce que l’acheteur ou le BO ont saisi', () => {
  const mail = shippedMail({
    ...DATA,
    name: '<script>alert(1)</script> Bob',
    items: [{ productName: 'Tee "<b>gras</b>"', variantLabel: 'M', quantity: 1 }],
  });
  assert.doesNotMatch(mail.html, /<script>|<b>gras/);
  assert.match(mail.html, /Bonjour &lt;script&gt;alert\(1\)&lt;\/script&gt;,/);
  assert.match(mail.html, /Tee &quot;&lt;b&gt;gras&lt;\/b&gt;&quot;/);
});

test('sans nom, « Bonjour, »', () => {
  assert.match(readyMail({ ...DATA, name: null }).text, /^Bonjour,\n/);
  assert.match(readyMail({ ...DATA, name: '   ' }).text, /^Bonjour,\n/);
});

test('les deux mails rappellent « Renoncer au contrat ici » (D21)', () => {
  for (const mail of [shippedMail(DATA), readyMail({ ...DATA, shopUrl: 'https://bento-pop.com/boutique/' })]) {
    assert.match(mail.text, /Renoncer au contrat ici : https:\/\/bento-pop\.com\/boutique\/retractation\n/);
    assert.match(mail.html, /<a href="https:\/\/bento-pop\.com\/boutique\/retractation"[^>]*>Renoncer au contrat ici<\/a>/);
  }
});
