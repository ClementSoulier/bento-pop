import assert from 'node:assert/strict';
import { test } from 'node:test';

import { invoiceMailState, invoiceMailto, invoiceUrl, landingUrl } from './invoices';

test('invoiceUrl : la page publique de la facture sur la landing', () => {
  assert.equal(landingUrl({}), 'https://bento-pop.com');
  assert.equal(landingUrl({ LANDING_URL: 'http://127.0.0.1:3221/' }), 'http://127.0.0.1:3221');
  assert.equal(invoiceUrl('https://bento-pop.com/', 'abc'), 'https://bento-pop.com/boutique/facture/abc');
});

test('invoiceMailState : partie, en échec, ou pas notée', () => {
  assert.deepEqual(invoiceMailState({ invoice_mail_sent_at: '2026-11-30T17:05:00Z', invoice_mail_error: null }), {
    tone: 'ok',
    text: 'Facture envoyée le 30 nov., 18:05',
  });
  assert.deepEqual(invoiceMailState({ invoice_mail_sent_at: null, invoice_mail_error: 'Resend a répondu 500.' }), {
    tone: 'error',
    text: 'Facture non partie : Resend a répondu 500.',
  });
  assert.equal(invoiceMailState({ invoice_mail_sent_at: null, invoice_mail_error: null }).tone, 'muted');
});

test('invoiceMailto : lien de la facture dans un mail prêt à envoyer', () => {
  const href = invoiceMailto({
    email: 'ada+bp@exemple.fr',
    name: 'Ada Lovelace',
    number: 'BP-0042',
    invoice_number: 'F-BENTO-2026-0001',
    url: 'https://bento-pop.com/boutique/facture/abc',
  });
  assert.ok(href.startsWith('mailto:ada%2Bbp%40exemple.fr?subject='));
  const body = decodeURIComponent(href.split('&body=')[1] ?? '');
  assert.match(body, /^Bonjour Ada,/);
  assert.match(body, /F-BENTO-2026-0001 pour la commande BP-0042 : https:\/\/bento-pop\.com\/boutique\/facture\/abc/);
});
