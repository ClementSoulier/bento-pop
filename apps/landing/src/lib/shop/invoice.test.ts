import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addressLines, htCents, invoiceBodyHtml, invoiceLines, invoiceMail, invoicePageHtml, type InvoiceOrder } from './invoice';

const ORDER: InvoiceOrder = {
  number: 'BP-0042',
  invoice_number: 'F-BENTO-2026-0007',
  invoiced_at: '2026-11-30T17:05:00Z',
  paid_at: '2026-11-30T17:05:00Z',
  delivery: 'shipping',
  name: 'Ada <Lovelace>',
  email: 'ada@exemple.fr',
  shipping_address: { name: 'Ada Lovelace', line1: '1 rue du Test', postal_code: '75011', city: 'Paris', country: 'FR' },
  pickup_snapshot: null,
  shipping_cents: 590,
  total_cents: 5590,
  vat_cents: 932,
  items: [{ product_name: 'T-shirt Popy', variant_label: 'M', unit_price_cents: 2500, quantity: 2 }],
  credit_notes: [],
};

test('htCents : hors taxe à 20 %, arrondi au centime', () => {
  assert.equal(htCents(2500), 2083);
  assert.equal(htCents(590), 492);
  assert.equal(htCents(0), 0);
});

test('invoiceLines : les articles puis le port pour un envoi, rien de plus pour un retrait', () => {
  assert.deepEqual(invoiceLines(ORDER), [
    { label: 'T-shirt Popy (M)', quantity: 2, unitTtc: 2500 },
    { label: 'Envoi en France métropolitaine (La Poste)', quantity: 1, unitTtc: 590 },
  ]);
  assert.equal(invoiceLines({ ...ORDER, delivery: 'pickup', shipping_cents: 0 }).length, 1);
  assert.equal(invoiceLines({ ...ORDER, shipping_cents: 0 })[1]?.label, 'Envoi en France métropolitaine (offert)');
});

test('addressLines : adresse lisible, « France » pour FR', () => {
  assert.deepEqual(addressLines(ORDER.shipping_address), ['1 rue du Test', '75011 Paris', 'France']);
  assert.deepEqual(addressLines(null), []);
});

test('invoiceBodyHtml : mentions obligatoires, totaux de la commande, saisie échappée', () => {
  const html = invoiceBodyHtml(ORDER, 'https://bento-pop.com/');
  for (const needle of [
    'Facture F-BENTO-2026-0007',
    'Du 30 novembre 2026',
    'commande BP-0042',
    'Liventure SAS (Bento Pop)',
    'SAS au capital de 4 000 €',
    'RCS Le Mans 992 458 091',
    'TVA intracommunautaire FR25992458091',
    '9 rue des Chênes',
    'Ada &lt;Lovelace&gt;',
    '1 rue du Test',
    'Prix unit. HT',
    'https://bento-pop.com/cgv',
    'https://bento-pop.com/boutique/retractation',
  ]) {
    assert.ok(html.includes(needle), needle);
  }
  assert.ok(!html.includes('<Lovelace>'));
  const amounts = html.replace(/\u202f|\u00a0/g, ' ');
  assert.ok(amounts.includes('20,83 €'), 'prix unitaire HT');
  assert.ok(amounts.includes('46,58 €'), 'total HT = TTC − TVA de la commande');
  assert.ok(amounts.includes('9,32 €'), 'TVA de la commande');
  assert.ok(amounts.includes('55,90 €'), 'total TTC');
});

test('invoiceBodyHtml : un retrait affiche l’événement, et chaque avoir sa ligne', () => {
  const html = invoiceBodyHtml(
    {
      ...ORDER,
      delivery: 'pickup',
      shipping_cents: 0,
      shipping_address: null,
      pickup_snapshot: { title: 'Japan Expo', date: '2027-07-03', place: 'Villepinte', stand: 'B-12' },
      credit_notes: [{ number: 'A-BENTO-2026-0001', amount_cents: 1000, vat_cents: 167, created_at: '2026-12-02T10:00:00Z' }],
    },
    'https://bento-pop.com',
  ).replace(/\u202f|\u00a0/g, ' ');
  assert.ok(html.includes('Retrait sur un événement'));
  assert.ok(html.includes('Japan Expo'));
  assert.ok(html.includes('Avoir A-BENTO-2026-0001'));
  assert.ok(html.includes('Du 2 décembre 2026, sur la facture F-BENTO-2026-0007'));
  assert.ok(html.includes('HT 8,33 €') && html.includes('TVA 20 % 1,67 €') && html.includes('TTC 10,00 €'));
});

test('invoicePageHtml : document autonome, hors index, prêt à imprimer', () => {
  const page = invoicePageHtml(ORDER, 'https://bento-pop.com');
  assert.match(page, /^<!doctype html>/);
  assert.ok(page.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(page.includes('@media print'));
  assert.ok(page.includes('<title>Facture F-BENTO-2026-0007 · Bento Pop</title>'));
});

test('invoiceMail : objet, facture complète, lien imprimable, texte brut', () => {
  const mail = invoiceMail(ORDER, { siteUrl: 'https://bento-pop.com', invoiceUrl: 'https://bento-pop.com/boutique/facture/abc' });
  assert.equal(mail.subject, 'Merci pour ta commande BP-0042 · facture F-BENTO-2026-0007');
  assert.ok(mail.html.includes('Facture F-BENTO-2026-0007'));
  assert.ok(mail.html.includes('href="https://bento-pop.com/boutique/facture/abc"'));
  assert.ok(mail.html.includes('Bonjour Ada'));
  assert.ok(mail.text.includes('FACTURE F-BENTO-2026-0007'));
  assert.ok(mail.text.includes('numéro de suivi La Poste'));
  assert.ok(mail.text.replace(/\u202f|\u00a0/g, ' ').includes('Total TTC : 55,90 € (payé)'));
  const pickup = invoiceMail({ ...ORDER, delivery: 'pickup', pickup_snapshot: null }, {
    siteUrl: 'https://bento-pop.com',
    invoiceUrl: 'https://bento-pop.com/boutique/facture/abc',
  });
  assert.ok(pickup.text.includes('prête à retirer'));
});
