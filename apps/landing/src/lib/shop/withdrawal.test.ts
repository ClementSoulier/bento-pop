import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAIL_NOT_CONFIGURED, sendShopMail } from './mail';
import {
  declarationLines,
  formatSubmittedAt,
  parseWithdrawal,
  withdrawalAckMail,
  withdrawalDiscordMessage,
  type WithdrawalReceipt,
} from './withdrawal';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

const valid = {
  name: '  Ada   Lovelace ',
  orderNumber: ' bp-42 ',
  email: ' Ada@Exemple.fr ',
  scope: 'all',
};

test('parseWithdrawal : nettoie une déclaration complète, sans articles pour toute la commande', () => {
  const r = parseWithdrawal(form({ ...valid, items: 'ignoré' }));
  assert.deepEqual(r, {
    ok: true,
    value: {
      name: 'Ada Lovelace',
      orderNumber: 'bp-42',
      email: 'Ada@Exemple.fr',
      scope: 'all',
      items: null,
    },
  });
});

test('parseWithdrawal : une rétractation partielle exige ses articles', () => {
  const missing = parseWithdrawal(form({ ...valid, scope: 'partial', items: '   ' }));
  assert.equal(missing.ok, false);
  assert.ok(!missing.ok && missing.errors.items);
  const ok = parseWithdrawal(form({ ...valid, scope: 'partial', items: ' Le t-shirt M ' }));
  assert.ok(ok.ok && ok.value.items === 'Le t-shirt M');
});

test('parseWithdrawal : signale chaque champ manquant ou invalide', () => {
  const r = parseWithdrawal(
    form({ name: 'A', orderNumber: '', email: 'pas-une-adresse', scope: 'tout' }),
  );
  assert.equal(r.ok, false);
  assert.ok(!r.ok);
  if (r.ok) return;
  assert.deepEqual(Object.keys(r.errors).sort(), ['email', 'name', 'orderNumber', 'scope']);
});

test('parseWithdrawal : refuse un lien dans le nom ou les articles, repris par l’accusé', () => {
  for (const name of ['Ada https://piege.test', 'www.piege.test', 'Ada ftp://x']) {
    const r = parseWithdrawal(form({ ...valid, name }));
    assert.ok(!r.ok && r.errors.name, name);
  }
  const items = parseWithdrawal(
    form({ ...valid, scope: 'partial', items: 'voir http://piege.test' }),
  );
  assert.ok(!items.ok && items.errors.items);
});

test('parseWithdrawal : refuse aussi un domaine nu ou une adresse mail, que les webmails rendent cliquables', () => {
  for (const name of [
    'Service client exemple.fr/connexion',
    'Ada bit.ly/x',
    'Ada ada@piege.test',
  ]) {
    const r = parseWithdrawal(form({ ...valid, name }));
    assert.ok(!r.ok && r.errors.name, name);
  }
  for (const text of [
    'Commande bloquée, règle les frais sur bit.ly/abc',
    'écris à support@piege.test',
  ]) {
    const r = parseWithdrawal(form({ ...valid, scope: 'partial', items: text }));
    assert.ok(!r.ok && r.errors.items, text);
  }
});

test('parseWithdrawal : un nom et des articles ordinaires passent', () => {
  for (const items of [
    'T-shirt Popy (M), poster A3',
    '1 sticker, le t-shirt taille L.',
    'Le tote bag',
  ]) {
    assert.equal(parseWithdrawal(form({ ...valid, scope: 'partial', items })).ok, true, items);
  }
  assert.equal(parseWithdrawal(form({ ...valid, name: 'Jean-Paul de La Tour' })).ok, true);
});

test('parseWithdrawal : bornes de longueur', () => {
  assert.equal(parseWithdrawal(form({ ...valid, name: 'a'.repeat(121) })).ok, false);
  assert.equal(parseWithdrawal(form({ ...valid, orderNumber: 'B'.repeat(41) })).ok, false);
  assert.equal(
    parseWithdrawal(form({ ...valid, scope: 'partial', items: 'x'.repeat(501) })).ok,
    false,
  );
  assert.equal(
    parseWithdrawal(form({ ...valid, scope: 'partial', items: 'x'.repeat(500) })).ok,
    true,
  );
});

test('formatSubmittedAt : date et heure de Paris, à la seconde', () => {
  assert.equal(formatSubmittedAt('2026-11-30T15:42:07.123Z'), '30 novembre 2026 à 16:42:07');
  assert.equal(formatSubmittedAt('2026-07-01T10:00:00Z'), '1 juillet 2026 à 12:00:00');
});

const receipt: WithdrawalReceipt = {
  name: 'Ada Lovelace',
  orderNumber: 'BP-0042',
  email: 'ada@exemple.fr',
  scope: 'partial',
  items: 'Le <t-shirt> M & le tote',
  submittedAt: '2026-11-30T15:42:07Z',
  matched: true,
};

test('declarationLines : le contenu de la déclaration, avec sa date et son heure', () => {
  assert.deepEqual(declarationLines(receipt), [
    ['Nom et prénom', 'Ada Lovelace'],
    ['Commande', 'BP-0042'],
    ['Adresse email', 'ada@exemple.fr'],
    ['Rétractation', 'une partie de la commande : Le <t-shirt> M & le tote'],
    ['Envoyée le', '30 novembre 2026 à 16:42:07 (heure de Paris)'],
  ]);
});

test('withdrawalAckMail : reprend la déclaration, échappée, et la suite', () => {
  const mail = withdrawalAckMail(receipt, 'https://bento-pop.com/');
  assert.equal(mail.subject, 'Ta rétractation est bien reçue (BP-0042)');
  assert.ok(mail.html.includes('Le &lt;t-shirt&gt; M &amp; le tote'), 'le texte saisi est échappé');
  assert.ok(!mail.html.includes('<t-shirt>'));
  assert.ok(mail.html.includes('30 novembre 2026 à 16:42:07 (heure de Paris)'));
  assert.ok(mail.html.includes('Bonjour Ada,'));
  assert.ok(mail.html.includes('https://bento-pop.com/cgv'));
  assert.ok(mail.text.includes('Commande : BP-0042'));
  assert.ok(mail.text.includes('à tes frais'), 'renvoi à la charge de l’acheteur');
  assert.ok(mail.text.includes('9 rue des Chênes'), 'adresse de retour');
  assert.ok(!mail.text.includes('ne retrouvons pas'));
});

test('withdrawalAckMail : commande introuvable, l’équipe vérifie', () => {
  const mail = withdrawalAckMail(
    { ...receipt, matched: false, scope: 'all', items: null },
    'https://bento-pop.com',
  );
  assert.ok(
    mail.text.includes(
      'Nous ne retrouvons pas encore la commande BP-0042 avec l’adresse ada@exemple.fr',
    ),
  );
  assert.ok(mail.text.includes('Rétractation : toute la commande'));
  assert.ok(!mail.text.includes('à tes frais'));
});

test('withdrawalDiscordMessage : jamais de nom ni d’adresse, ni de numéro saisi au hasard', () => {
  assert.equal(
    withdrawalDiscordMessage(receipt),
    '↩️ Rétractation reçue : BP-0042, une partie de la commande. À traiter au BO.',
  );
  const lost = withdrawalDiscordMessage({ ...receipt, orderNumber: '@everyone', matched: false });
  assert.ok(!lost.includes('@everyone') && lost.includes('introuvable'));
  for (const message of [withdrawalDiscordMessage(receipt), lost]) {
    assert.ok(!message.includes('Ada') && !message.includes('exemple.fr'));
  }
});

test('sendShopMail : sans clé, rien ne part', async () => {
  let called = false;
  const r = await sendShopMail(
    'a@b.fr',
    { subject: 's', html: 'h', text: 't' },
    {
      env: {},
      fetchImpl: (async () => {
        called = true;
        return new Response('{}');
      }) as typeof fetch,
    },
  );
  assert.deepEqual(r, { ok: false, error: MAIL_NOT_CONFIGURED });
  assert.equal(called, false);
});

test('sendShopMail : expéditeur de la boutique, réponses vers contact@, clé d’idempotence', async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const r = await sendShopMail(
    'a@b.fr',
    { subject: 's', html: 'h', text: 't' },
    {
      env: { RESEND_BOUTIQUE_API_KEY: ' re_test ', RESEND_API_URL: 'http://127.0.0.1:8798/' },
      idempotencyKey: 'retractation-1',
      fetchImpl: (async (url: string, init: RequestInit) => {
        seen = { url, init };
        return new Response('{"id":"x"}');
      }) as unknown as typeof fetch,
    },
  );
  assert.deepEqual(r, { ok: true });
  assert.ok(seen);
  const { url, init } = seen as { url: string; init: RequestInit };
  assert.equal(url, 'http://127.0.0.1:8798/emails');
  const headers = init.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer re_test');
  assert.equal(headers['Idempotency-Key'], 'retractation-1');
  const body = JSON.parse(String(init.body)) as Record<string, unknown>;
  assert.equal(body.from, 'Bento Pop <boutique@news.bento-pop.com>');
  assert.equal(body.reply_to, 'contact@bento-pop.com');
  assert.deepEqual(body.to, ['a@b.fr']);
});

test('sendShopMail : une erreur de Resend ou du réseau est rendue, jamais levée', async () => {
  const env = { RESEND_BOUTIQUE_API_KEY: 're_test' };
  const refused = await sendShopMail(
    'a@b.fr',
    { subject: 's', html: 'h', text: 't' },
    {
      env,
      fetchImpl: (async () => new Response('quota', { status: 429 })) as typeof fetch,
    },
  );
  assert.deepEqual(refused, { ok: false, error: 'Resend a répondu 429.' });
  const down = await sendShopMail(
    'a@b.fr',
    { subject: 's', html: 'h', text: 't' },
    {
      env,
      fetchImpl: (async () => {
        throw new Error('ECONNREFUSED');
      }) as typeof fetch,
    },
  );
  assert.deepEqual(down, { ok: false, error: 'Resend injoignable : ECONNREFUSED' });
});
