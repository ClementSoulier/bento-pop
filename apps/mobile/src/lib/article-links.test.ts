import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { articleLinkTarget, type ArticleLinkContext } from './article-links';

const LANDING = 'https://bento-pop.com';
const SHOW = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const context: ArticleLinkContext = {
  landingUrl: LANDING,
  showUrl: (slug) => (slug === 's2-e4' ? SHOW : null),
};
const target = (href: string, ctx: ArticleLinkContext = context) => articleLinkTarget(href, ctx);

describe('articleLinkTarget, une ligne du §5.4 par cas', () => {
  it('/u/<pseudo> ouvre la page du compte, /u/<pseudo>/<bento> le bento nommé', () => {
    assert.deepEqual(target('/u/Lea.cine'), { kind: 'account', pseudo: 'Lea.cine', slug: null });
    assert.deepEqual(target('/u/lea/top-2026/'), {
      kind: 'account',
      pseudo: 'lea',
      slug: 'top-2026',
    });
    assert.deepEqual(target('https://www.bento-pop.com/u/lea?ref=blog'), {
      kind: 'account',
      pseudo: 'lea',
      slug: null,
    });
  });

  it('un pseudo ou un bento impossibles restent au site', () => {
    assert.deepEqual(target('/u/a'), { kind: 'open', url: `${LANDING}/u/a` });
    assert.deepEqual(target('/u/lea/Pas_Un_Slug'), {
      kind: 'open',
      url: `${LANDING}/u/lea/Pas_Un_Slug`,
    });
  });

  it('/blog/<slug> ouvre l’article dans l’app, une adresse absolue du site comprise', () => {
    assert.deepEqual(target('/blog/control-resonant'), {
      kind: 'article',
      slug: 'control-resonant',
    });
    assert.deepEqual(target('https://bento-pop.com/blog/control-resonant#fin'), {
      kind: 'article',
      slug: 'control-resonant',
    });
  });

  it('/blog, /blog/categorie/… et une adresse qui n’est pas un article restent au site', () => {
    for (const path of [
      '/blog',
      '/blog/categorie/jeux-video',
      '/blog/categorie',
      '/blog/feed.xml',
      '/blog/a/b',
    ]) {
      assert.deepEqual(target(path), { kind: 'open', url: `${LANDING}${path}` }, path);
    }
  });

  it('/emissions/<slug> ouvre la vidéo YouTube connue, sinon la page du site', () => {
    assert.deepEqual(target('/emissions/s2-e4'), { kind: 'open', url: SHOW });
    assert.deepEqual(target('/emissions/s1-e1'), {
      kind: 'open',
      url: `${LANDING}/emissions/s1-e1`,
    });
    assert.deepEqual(target('/emissions/s2-e4', { landingUrl: LANDING }), {
      kind: 'open',
      url: `${LANDING}/emissions/s2-e4`,
    });
  });

  it('/podcasts/<slug> ouvre l’écran du podcast quand l’app sait le lire (chantier 37)', () => {
    const inApp = { landingUrl: LANDING, podcastsInApp: true };
    assert.deepEqual(target('/podcasts/ep-12', inApp), { kind: 'podcast', slug: 'ep-12' });
    assert.deepEqual(target('https://bento-pop.com/podcasts/ep-12?t=3#x', inApp), {
      kind: 'podcast',
      slug: 'ep-12',
    });
    // Sans le module audio (D32), la liste des podcasts, ou un chemin plus long : le site.
    assert.deepEqual(target('/podcasts/ep-12'), { kind: 'open', url: `${LANDING}/podcasts/ep-12` });
    assert.deepEqual(target('/podcasts', inApp), { kind: 'open', url: `${LANDING}/podcasts` });
    assert.deepEqual(target('/podcasts/ep-12/x', inApp), {
      kind: 'open',
      url: `${LANDING}/podcasts/ep-12/x`,
    });
    assert.deepEqual(target('/podcasts/Ep 12', inApp), {
      kind: 'open',
      url: `${LANDING}/podcasts/Ep 12`,
    });
  });

  it('/#thermometre ouvre la feuille du sondage de la semaine (chantier 38)', () => {
    assert.deepEqual(target('/#thermometre'), { kind: 'poll' });
    assert.deepEqual(target('https://bento-pop.com/#thermometre'), { kind: 'poll' });
    assert.deepEqual(target('https://www.bento-pop.com/?utm=x#thermometre'), { kind: 'poll' });
    // Une autre ancre de l'accueil, ou le Thermomètre sous un autre chemin : le site.
    assert.deepEqual(target('/#episodes'), { kind: 'open', url: `${LANDING}/#episodes` });
    assert.deepEqual(target('/blog#thermometre'), {
      kind: 'open',
      url: `${LANDING}/blog#thermometre`,
    });
  });

  it('les pages du site s’ouvrent sur la landing de la build, celle du banc en recette', () => {
    assert.deepEqual(
      target('https://bento-pop.com/boutique', { landingUrl: 'http://127.0.0.1:3236' }),
      {
        kind: 'open',
        url: 'http://127.0.0.1:3236/boutique',
      },
    );
  });

  it('http(s) et mailto: s’ouvrent tels quels', () => {
    for (const href of [
      'https://www.youtube.com/watch?v=x',
      'http://exemple.test/a',
      'mailto:hello@bento-pop.com',
    ]) {
      assert.deepEqual(target(href), { kind: 'open', url: href }, href);
    }
  });

  it('une ancre mène à l’intertitre', () => {
    assert.deepEqual(target('#le-retour-de-zelda'), {
      kind: 'anchor',
      anchor: 'le-retour-de-zelda',
    });
    assert.deepEqual(target('#%C3%A9t%C3%A9'), { kind: 'anchor', anchor: 'été' });
  });

  it('refuse ce que l’app ne suit pas', () => {
    for (const href of [
      '#',
      '#%E0%A4%A',
      'javascript:alert(1)',
      '//evil.test/u/lea',
      'pas une adresse',
    ]) {
      assert.equal(target(href), null, href);
    }
  });
});
