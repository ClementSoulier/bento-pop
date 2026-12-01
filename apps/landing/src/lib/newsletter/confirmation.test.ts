import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CONFIRM_RESEND_COOLDOWN_MS,
  CONFIRM_VALIDITY_MS,
  confirmLinkCutoff,
  confirmUrl,
  confirmationMail,
  hashConfirmToken,
  isConfirmLinkValid,
  newConfirmToken,
  parseConfirmToken,
  pendingPurgeCutoff,
  planConfirmationMail,
  resendCutoff,
} from './confirmation';
import { NEWSLETTER_MAIL_FROM, newsletterMailerFromEnv } from './resend';

const NOW = Date.parse('2026-12-01T12:00:00.000Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MINUTE = 60_000;

test('le jeton fait 32 octets en base64url, et seul son SHA-256 va en base', () => {
  const bytes = Buffer.alloc(32, 0xab);
  const { token, hash } = newConfirmToken(bytes);
  assert.equal(token, bytes.toString('base64url'));
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hash, hashConfirmToken(token));
  assert.notEqual(hash, token);
});

test('le haché est le SHA-256 hexadécimal du jeton', () => {
  assert.equal(
    hashConfirmToken('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

test('deux jetons tirés au sort ne se ressemblent pas', () => {
  const a = newConfirmToken();
  const b = newConfirmToken();
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.hash, b.hash);
});

test('le jeton du lien est lu tel quel, ou refusé', () => {
  const { token } = newConfirmToken(Buffer.alloc(32, 7));
  assert.equal(parseConfirmToken(token), token);
  assert.equal(parseConfirmToken(` ${token}\n`), token);
  for (const value of [
    undefined,
    null,
    42,
    [token],
    '',
    token.slice(1),
    `${token}A`,
    `${token.slice(1)}=`,
    `${token.slice(1)}+`,
    `${token.slice(1)}/`,
  ]) {
    assert.equal(parseConfirmToken(value), null, String(value));
  }
});

test('un lien vaut 7 jours après son envoi, pas une milliseconde de plus', () => {
  assert.equal(isConfirmLinkValid(ago(0), NOW), true);
  assert.equal(isConfirmLinkValid(ago(CONFIRM_VALIDITY_MS - 1), NOW), true);
  assert.equal(isConfirmLinkValid(ago(CONFIRM_VALIDITY_MS), NOW), false);
  assert.equal(isConfirmLinkValid(ago(CONFIRM_VALIDITY_MS + 1), NOW), false);
  assert.equal(isConfirmLinkValid(null, NOW), false);
  assert.equal(isConfirmLinkValid('pas une date', NOW), false);
});

test('les dates limites des filtres en base', () => {
  assert.equal(CONFIRM_VALIDITY_MS, 7 * 24 * 60 * MINUTE);
  assert.equal(confirmLinkCutoff(NOW), '2026-11-24T12:00:00.000Z');
  assert.equal(pendingPurgeCutoff(NOW), '2026-11-24T12:00:00.000Z');
  assert.equal(resendCutoff(NOW), '2026-12-01T11:00:00.000Z');
});

test('le mail part pour une adresse nouvelle, jamais pour une adresse déjà inscrite', () => {
  assert.equal(planConfirmationMail(null, NOW), 'send');
  assert.equal(
    planConfirmationMail({ confirmed_at: ago(10 * MINUTE), confirm_sent_at: null }, NOW),
    'already_confirmed',
  );
  // Une inscription d'avant la double validation : confirmée, sans envoi.
  assert.equal(
    planConfirmationMail(
      { confirmed_at: ago(CONFIRM_VALIDITY_MS * 4), confirm_sent_at: null },
      NOW,
    ),
    'already_confirmed',
  );
});

test('pas de renvoi à la même adresse moins d’une heure après le précédent', () => {
  assert.equal(CONFIRM_RESEND_COOLDOWN_MS, 60 * MINUTE);
  const pending = (sentAgo: number) => ({ confirmed_at: null, confirm_sent_at: ago(sentAgo) });
  assert.equal(planConfirmationMail(pending(0), NOW), 'recently_sent');
  assert.equal(planConfirmationMail(pending(59 * MINUTE), NOW), 'recently_sent');
  assert.equal(planConfirmationMail(pending(60 * MINUTE), NOW), 'send');
  assert.equal(planConfirmationMail(pending(3 * 24 * 60 * MINUTE), NOW), 'send');
  assert.equal(planConfirmationMail({ confirmed_at: null, confirm_sent_at: null }, NOW), 'send');
});

test('le lien du mail mène à la page de confirmation', () => {
  const { token } = newConfirmToken(Buffer.alloc(32, 1));
  assert.equal(
    confirmUrl('https://bento-pop.com/', token),
    `https://bento-pop.com/newsletter/confirmer?t=${token}`,
  );
  assert.equal(
    confirmUrl('http://127.0.0.1:3221', 'a b'),
    'http://127.0.0.1:3221/newsletter/confirmer?t=a%20b',
  );
});

test('le mail de confirmation échappe ce qu’il cite, en HTML', () => {
  const email = 'lea"<b>&\'@exemple.fr';
  const url = 'https://bento-pop.com/newsletter/confirmer?t=x&y="<z>';
  const mail = confirmationMail({ email, url });

  assert.equal(mail.subject, 'Confirme ton inscription à la newsletter de Bento Pop');
  assert.ok(!mail.html.includes('<b>'));
  assert.ok(!mail.html.includes('"<z>'));
  assert.ok(mail.html.includes('lea&quot;&lt;b&gt;&amp;&#39;@exemple.fr'));
  assert.ok(
    mail.html.includes(
      'href="https://bento-pop.com/newsletter/confirmer?t=x&amp;y=&quot;&lt;z&gt;"',
    ),
  );
  assert.ok(mail.html.includes('Confirmer mon inscription'));
  assert.ok(mail.html.includes('background:#fbbf24'));
  assert.ok(mail.html.includes('background:#fbf3de'));

  // Le texte brut garde l'adresse et le lien tels quels.
  assert.ok(mail.text.includes(email));
  assert.ok(mail.text.split('\n').includes(url));
});

test('le mail est en français, au tutoiement, sans tiret cadratin', () => {
  const mail = confirmationMail({
    email: 'lea@exemple.fr',
    url: 'https://bento-pop.com/newsletter/confirmer?t=x',
  });
  for (const part of [mail.subject, mail.html, mail.text]) {
    assert.ok(!part.includes('\u2014'), 'tiret cadratin');
  }
  assert.ok(mail.text.includes('Tu as demandé'));
  assert.ok(mail.text.includes('7\u00a0jours'));
  assert.ok(mail.text.includes('Ignore simplement ce mail'));
});

test('sans clé, le mail de confirmation ne part pas', () => {
  assert.equal(newsletterMailerFromEnv({}), null);
  assert.equal(newsletterMailerFromEnv({ RESEND_NEWSLETTER_API_KEY: '  ' }), null);
});

test('le mail part par l’API classique de Resend, depuis news.bento-pop.com', async () => {
  let call: { url: string; init: RequestInit | undefined } | null = null;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    call = { url: String(input), init };
    return new Response('{"id":"1"}', { status: 200 });
  }) as typeof fetch;
  const mailer = newsletterMailerFromEnv(
    { RESEND_NEWSLETTER_API_KEY: 'cle', RESEND_API_URL: 'https://r.test/' },
    fetchImpl,
  );
  await mailer!.send('lea@exemple.fr', { subject: 'S', html: '<p>H</p>', text: 'T' });

  assert.ok(call);
  const { url, init } = call as { url: string; init: RequestInit | undefined };
  assert.equal(url, 'https://r.test/emails');
  assert.equal(init?.method, 'POST');
  assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer cle');
  assert.deepEqual(JSON.parse(String(init?.body)), {
    from: 'Bento Pop <newsletter@news.bento-pop.com>',
    to: ['lea@exemple.fr'],
    reply_to: 'contact@bento-pop.com',
    subject: 'S',
    html: '<p>H</p>',
    text: 'T',
  });
  assert.equal(NEWSLETTER_MAIL_FROM, 'Bento Pop <newsletter@news.bento-pop.com>');
});

test('un refus de Resend remonte en erreur, sans l’adresse', async () => {
  const refused = (async () => new Response('{}', { status: 429 })) as typeof fetch;
  const mailer = newsletterMailerFromEnv({ RESEND_NEWSLETTER_API_KEY: 'cle' }, refused);
  await assert.rejects(
    mailer!.send('lea@exemple.fr', { subject: 'S', html: 'H', text: 'T' }),
    (e: Error) => {
      assert.equal(e.message, 'Resend, envoi du mail : 429');
      return true;
    },
  );
});
