import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BROADCAST_NAME_MAX,
  IMAGES_ADVISED_MAX,
  LINKS_ADVISED_MAX,
  broadcastName,
  byteLength,
  checkIssue,
  checkSchedule,
  fillUnsubscribe,
  formatParisDate,
  hasBlockingError,
  injectPreheader,
  measureLoad,
  renderIssue,
  type IssueContent,
} from './issue';

const HTML =
  '<!DOCTYPE html><html><head><title>N°01</title></head><body style="margin:0"><p>Salut</p>' +
  '<a href="{{desinscription}}">Se désinscrire</a></body></html>';

const ok: IssueContent = {
  subject: 'Le bento de la semaine',
  preheader: 'Openings, manga et Toulouse',
  html: HTML,
  text: 'Salut\n\nSe désinscrire : {{desinscription}}',
};

describe('rendu d’un numéro', () => {
  it('remplace chaque repère, espaces tolérés, et rien d’autre', () => {
    const html = '<a href="{{desinscription}}">a</a><a href="{{ desinscription }}">b</a>{{autre}}';
    assert.equal(
      fillUnsubscribe(html, 'https://x.test/u'),
      '<a href="https://x.test/u">a</a><a href="https://x.test/u">b</a>{{autre}}',
    );
  });

  it('ne lit pas le lien comme un motif de remplacement', () => {
    assert.equal(fillUnsubscribe('{{desinscription}}', '$&$1'), '$&$1');
  });

  it('glisse le texte d’aperçu juste après <body>, échappé', () => {
    const out = injectPreheader(HTML, 'Tom & Jerry <3');
    const at = out.indexOf('<body style="margin:0">') + '<body style="margin:0">'.length;
    assert.ok(out.slice(at).startsWith('<div style="display:none;'));
    assert.ok(out.includes('Tom &amp; Jerry &lt;3'));
    assert.ok(out.endsWith('<p>Salut</p><a href="{{desinscription}}">Se désinscrire</a></body></html>'));
  });

  it('laisse le HTML intact sans texte d’aperçu', () => {
    assert.equal(injectPreheader(HTML, '   '), HTML);
  });

  it('met l’aperçu en tête d’un HTML sans <body>', () => {
    assert.ok(injectPreheader('<table></table>', 'Hop').startsWith('<div style="display:none;'));
  });

  it('rend le HTML et le texte avec le lien donné', () => {
    const { html, text } = renderIssue(ok, '{{{RESEND_UNSUBSCRIBE_URL}}}');
    assert.ok(html.includes('href="{{{RESEND_UNSUBSCRIBE_URL}}}"'));
    assert.ok(text.endsWith('Se désinscrire : {{{RESEND_UNSUBSCRIBE_URL}}}'));
    assert.ok(!html.includes('{{desinscription}}'));
  });
});

describe('contrôles d’avant envoi', () => {
  it('ne signale rien sur un numéro complet', () => {
    assert.deepEqual(checkIssue(ok), []);
  });

  it('bloque sans objet, sans HTML ou sans lien de désinscription', () => {
    assert.ok(hasBlockingError(checkIssue({ ...ok, subject: ' ' })));
    assert.ok(hasBlockingError(checkIssue({ ...ok, html: '' })));
    const noLink = checkIssue({ ...ok, html: '<body>Salut</body>' });
    assert.ok(hasBlockingError(noLink));
    assert.match(noLink[0]?.message ?? '', /\{\{desinscription\}\}/);
  });

  it('avertit des images de /_next/, sans bloquer', () => {
    const html = HTML.replace(
      '<p>Salut</p>',
      '<img src="https://bento-pop.com/_next/static/media/popy.png"><img src="https://bento-pop.com/_next/image?url=x">',
    );
    const checks = checkIssue({ ...ok, html });
    assert.equal(hasBlockingError(checks), false);
    assert.match(checks[0]?.message ?? '', /^2 images chargées depuis \/_next\//);
  });

  it('avertit au-delà de 100 Ko, le poids de Gmail', () => {
    const big = HTML.replace('<p>Salut</p>', `<p>${'é'.repeat(50_100)}</p>`);
    assert.ok(checkIssue({ ...ok, html: big }).some((c) => /Gmail le coupe/.test(c.message)));
    const small = HTML.replace('<p>Salut</p>', `<p>${'e'.repeat(90_000)}</p>`);
    assert.ok(!checkIssue({ ...ok, html: small }).some((c) => /Gmail/.test(c.message)));
  });

  it('compte les liens web et les images, sans le repère, les mailto ni les commentaires', () => {
    const html =
      '<link href="https://fonts.test/a.css">' +
      '<!--[if mso]><a href="https://x.test/mso">Outlook</a><img src="mso.png"><![endif]-->' +
      '<!--[if !mso]><!--><a class="b" href="https://bento-pop.com/blog">Blog</a><!--<![endif]-->' +
      "<a href='https://www.bento-pop.com'>Site</a>" +
      '<A HREF="https://www.youtube.com/watch?v=1"><IMG src="https://i.ytimg.com/1.jpg"></A>' +
      '<a href="https://bento-pop.com.pirate.test">Faux</a><a href="https://">Cassé</a>' +
      '<a data-href="https://x.test">Rien</a><abbr title="a">a</abbr>' +
      '<a href="mailto:contact@bento-pop.com">Écrire</a><a href="{{desinscription}}">Stop</a>';
    assert.deepEqual(measureLoad(html), { links: 5, externalLinks: 3, images: 1 });
  });

  it('avertit d’un numéro trop chargé en liens, sans bloquer', () => {
    const page = (ours: number, theirs: number) =>
      HTML.replace(
        '<p>Salut</p>',
        '<a href="https://bento-pop.com/blog">a</a>'.repeat(ours) +
          '<a href="https://www.youtube.com/@BentoPop.Officiel">b</a>'.repeat(theirs),
      );
    assert.deepEqual(checkIssue({ ...ok, html: page(5, LINKS_ADVISED_MAX - 5) }), []);

    const checks = checkIssue({ ...ok, html: page(7, 42) });
    assert.equal(checks.length, 1);
    assert.equal(hasBlockingError(checks), false);
    assert.match(checks[0]?.message ?? '', /^49 liens, dont 42 hors de bento-pop\.com : /);

    const ours = checkIssue({ ...ok, html: page(LINKS_ADVISED_MAX + 1, 0) });
    assert.match(ours[0]?.message ?? '', /^16 liens : /);
  });

  it('avertit d’un numéro trop chargé en images, sans bloquer', () => {
    const page = (n: number) =>
      HTML.replace('<p>Salut</p>', '<img src="https://bento-pop.com/newsletter/popy-nani.png">'.repeat(n));
    assert.deepEqual(checkIssue({ ...ok, html: page(IMAGES_ADVISED_MAX) }), []);
    const checks = checkIssue({ ...ok, html: page(25) });
    assert.equal(hasBlockingError(checks), false);
    assert.match(checks[0]?.message ?? '', /^25 images : /);
  });

  it('avertit d’une version texte vide ou sans lien', () => {
    assert.match(checkIssue({ ...ok, text: '' })[0]?.message ?? '', /version texte est vide/);
    assert.match(checkIssue({ ...ok, text: 'Salut' })[0]?.message ?? '', /version texte ne contient pas/);
  });

  it('repère un fichier mal encodé', () => {
    const checks = checkIssue({ ...ok, html: HTML.replace('Salut', 'L�a Yuna') });
    assert.ok(checks.some((c) => /UTF-8/.test(c.message)));
  });

  it('repère un bloc d’aperçu déjà présent quand le champ est rempli', () => {
    const html = HTML.replace('<p>Salut</p>', '<div style="display:none;max-height:0">Déjà là</div><p>Salut</p>');
    assert.ok(checkIssue({ ...ok, html }).some((c) => /bloc d’aperçu/.test(c.message)));
    assert.ok(!checkIssue({ ...ok, html, preheader: '' }).some((c) => /bloc d’aperçu/.test(c.message)));
  });
});

describe('nom du Broadcast', () => {
  const at = '2026-12-11T19:00:00Z';
  const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

  it('garde un objet court en entier, après le jour de l’envoi', () => {
    assert.equal(
      broadcastName('Ton Bento n°01 est servi : à table !', at),
      'Newsletter du 11/12/2026 · Ton Bento n°01 est servi : à table !',
    );
  });

  it('date à l’heure de Paris', () => {
    assert.match(broadcastName('Objet', '2026-12-11T23:30:00Z'), /^Newsletter du 12\/12\/2026 · /);
  });

  it('tient dans la limite de Resend, quel que soit l’objet', () => {
    const subjects = [
      'x'.repeat(59),
      'x'.repeat(81),
      'x'.repeat(150),
      'é'.repeat(150),
      '🍙'.repeat(150),
      'Des openings en japonais, 1000 ans de manga et Toulouse ce week-end : à table ! 🍙🍙🍙',
    ];
    for (const subject of subjects) {
      const name = broadcastName(subject, at);
      assert.ok(byteLength(name) <= BROADCAST_NAME_MAX, `${byteLength(name)} octets : ${name}`);
      assert.ok(name.length <= BROADCAST_NAME_MAX);
      assert.match(name, /^Newsletter du 11\/12\/2026 · .+…$/);
      assert.doesNotMatch(name, LONE_SURROGATE);
    }
  });

  it('remplit la place disponible avant de couper', () => {
    const name = broadcastName('x'.repeat(150), at);
    assert.equal(byteLength(name), BROADCAST_NAME_MAX);
  });

  it('aplatit les espaces et les retours à la ligne', () => {
    assert.equal(broadcastName('  Deux\u00a0mots\n ici ', at), 'Newsletter du 11/12/2026 · Deux mots ici');
  });

  it('se passe d’objet et de date lisible', () => {
    assert.equal(broadcastName('   ', at), 'Newsletter du 11/12/2026');
    assert.equal(broadcastName('Objet', 'demain'), 'Newsletter · Objet');
  });
});

describe('programmation', () => {
  const now = Date.parse('2026-12-05T08:00:00Z');

  it('accepte entre 10 minutes et 30 jours', () => {
    assert.equal(checkSchedule('2026-12-05T08:10:00Z', now), null);
    assert.equal(checkSchedule('2027-01-04T08:00:00Z', now), null);
  });

  it('refuse trop tôt, trop tard ou illisible', () => {
    assert.match(checkSchedule('2026-12-05T08:09:00Z', now) ?? '', /10 minutes/);
    assert.match(checkSchedule('2027-01-04T08:01:00Z', now) ?? '', /30 jours/);
    assert.match(checkSchedule('demain', now) ?? '', /invalide/);
  });

  it('dit la date à l’heure de Paris', () => {
    assert.equal(formatParisDate('2026-12-05T08:00:00Z'), 'samedi 5 décembre 2026 à 09:00');
    assert.equal(formatParisDate(null), '');
  });
});
