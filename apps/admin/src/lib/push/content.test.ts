import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACHIEVEMENT_CAPSULE_BODY,
  PUSH_CHANNEL,
  PUSH_TITLE_MAX,
  SOCIAL_CHANNEL,
  type SocialTextInput,
  achievementText,
  buildMessage,
  buildSocialMessage,
  collectionSeriesText,
  editionReleasedText,
  itemModeratedText,
  shorten,
  socialData,
  socialText,
  streakReminderText,
} from './content';

describe('ce que dit la notification d’un item modéré', () => {
  it('une validation : le verdict en titre, l’item nommé dessous (D24)', () => {
    assert.deepEqual(itemModeratedText({ status: 'validated', title: 'Interstellar' }), {
      title: 'Proposition validée',
      body: '« Interstellar » est au catalogue : ta case est en ligne.',
    });
  });

  it('chaque verdict tient dans la ligne de titre mesurée, 28 caractères', () => {
    // Mesuré le 23 septembre 2026 au simulateur iPhone 17 Pro : au-delà, le
    // titre d'une notification se coupe, et le verdict disparaissait.
    const titres = [
      itemModeratedText({ status: 'validated', title: 'x' }).title,
      itemModeratedText({ status: 'merged', title: 'x', keptTitle: 'y' }).title,
      itemModeratedText({ status: 'rejected', title: 'x', reason: 'z' }).title,
      itemModeratedText({ status: 'validated', title: 'x', published: true }).title,
      editionReleasedText('x').title,
    ];
    for (const titre of titres) assert.ok(Array.from(titre).length <= 28, titre);
  });

  it('une validation qui publie le bento : « Bento publié », l’item nommé dessous (chantier 18, D4)', () => {
    assert.deepEqual(itemModeratedText({ status: 'validated', title: 'Interstellar', published: true }), {
      title: 'Bento publié',
      body: '« Interstellar » est validé : ton bento est en ligne.',
    });
  });

  it('une fusion qui publie le bento nomme l’item conservé', () => {
    const text = itemModeratedText({
      status: 'merged',
      title: 'interstelar',
      keptTitle: 'Interstellar',
      published: true,
    });
    assert.equal(text.title, 'Bento publié');
    assert.equal(text.body, '« Interstellar » est validé : ton bento est en ligne.');
  });

  it('un bento publié sans titre d’item : la phrase seule', () => {
    assert.equal(
      itemModeratedText({ status: 'validated', title: '  ', published: true }).body,
      'Ton bento est en ligne.',
    );
  });

  it('un refus ne dit jamais « publié »', () => {
    assert.equal(
      itemModeratedText({ status: 'rejected', title: 'Film X', published: true }).title,
      'Proposition non retenue',
    );
  });

  it('une fusion nomme l’item conservé, qui remplit la case (D12)', () => {
    const text = itemModeratedText({
      status: 'merged',
      title: 'interstelar',
      keptTitle: 'Interstellar',
    });
    assert.equal(text.title, 'Proposition validée');
    assert.equal(text.body, '« Interstellar » est au catalogue : ta case est en ligne.');
  });

  it('une fusion sans titre conservé retombe sur le titre proposé', () => {
    const text = itemModeratedText({ status: 'merged', title: 'Interstellar', keptTitle: '  ' });
    assert.equal(text.body, '« Interstellar » est au catalogue : ta case est en ligne.');
  });

  it('un refus donne sa raison quand elle existe', () => {
    assert.deepEqual(
      itemModeratedText({ status: 'rejected', title: 'Film X', reason: 'Déjà au catalogue sous un autre titre.' }),
      { title: 'Proposition non retenue', body: '« Film X » : Déjà au catalogue sous un autre titre.' },
    );
  });

  it('un refus sans raison propose d’en choisir un autre', () => {
    for (const reason of [null, undefined, '', '   ']) {
      assert.equal(
        itemModeratedText({ status: 'rejected', title: 'Film X', reason }).body,
        '« Film X » n\'a pas été retenu. Tu peux choisir un autre item pour cette case.',
      );
    }
  });

  it('une raison longue se coupe, espaces resserrés', () => {
    const body = itemModeratedText({
      status: 'rejected',
      title: 'Film X',
      reason: `Trop\n\nlong ${'mot '.repeat(80)}`,
    }).body;
    const raison = body.slice('« Film X » : '.length);
    assert.ok(body.startsWith('« Film X » : Trop long mot'));
    assert.ok(Array.from(raison).length <= 200, `${Array.from(raison).length} caractères`);
    assert.ok(body.endsWith('…'));
  });

  it('un titre vide ne laisse pas de guillemets orphelins', () => {
    assert.equal(itemModeratedText({ status: 'validated', title: '  ' }).body, 'Ta case est en ligne.');
    assert.equal(
      itemModeratedText({ status: 'rejected', title: '' }).body,
      'Tu peux choisir un autre item pour cette case.',
    );
    assert.equal(
      itemModeratedText({ status: 'rejected', title: '', reason: 'Doublon.' }).body,
      'Doublon.',
    );
  });

  it('un titre long se coupe sur un mot, sans virgule pendante', () => {
    // Les 59 premiers caractères s'arrêtent dans « version » : la coupe se
    // fait avant ce mot, et la virgule qui le précédait tombe.
    const title = 'Le Seigneur des anneaux : La Communauté de l’anneau, version longue restaurée';
    const text = itemModeratedText({ status: 'validated', title });
    assert.equal(
      text.body,
      '« Le Seigneur des anneaux : La Communauté de l’anneau… » est au catalogue : ta case est en ligne.',
    );
  });

  it('des guillemets dans le titre restent tels quels', () => {
    assert.equal(
      itemModeratedText({ status: 'validated', title: 'Le « Parrain » "II"' }).body,
      '« Le « Parrain » "II" » est au catalogue : ta case est en ligne.',
    );
  });
});

describe('ce que dit la notification d’une édition', () => {
  it('le verdict en titre, l’édition nommée dessous, et l’invitation à composer', () => {
    assert.deepEqual(editionReleasedText('Les films de l’été'), {
      title: 'Nouvelle édition',
      body: '« Les films de l’été » est sortie. Compose ton bento de la semaine.',
    });
  });

  it('sans titre, l’invitation seule', () => {
    assert.equal(editionReleasedText(' ').body, 'Compose ton bento de la semaine.');
  });
});

describe('ce que dit le push d’un succès (chantier 44, §6.9)', () => {
  const dix = {
    pushTitle: 'Succès débloqué : Dix abonnés',
    pushBody: 'Dix personnes suivent tes bentos. Va voir ta médaille.',
  };

  it('sans capsule, les textes du back-office', () => {
    assert.deepEqual(achievementText(dix), {
      title: 'Succès débloqué : Dix abonnés',
      body: 'Dix personnes suivent tes bentos. Va voir ta médaille.',
    });
  });

  it('avec sa capsule, le texte du design ; le titre nomme le succès', () => {
    assert.deepEqual(achievementText(dix, { capsule: true }), {
      title: 'Succès débloqué : Dix abonnés',
      body: 'Une capsule t’attend dans ta collection.',
    });
    assert.equal(ACHIEVEMENT_CAPSULE_BODY, 'Une capsule t’attend dans ta collection.');
  });

  it('un texte qui parle déjà d’une capsule reste le sien (Collectionneur)', () => {
    const collectionneur = {
      pushTitle: 'Succès débloqué : Collectionneur',
      pushBody: 'Ta première boîte est complète. Une capsule t’attend.',
    };
    assert.equal(achievementText(collectionneur, { capsule: true }).body, collectionneur.pushBody);
  });
});

describe('la coupe d’un texte', () => {
  it('un texte court reste entier', () => {
    assert.equal(shorten('Interstellar', PUSH_TITLE_MAX), 'Interstellar');
  });

  it('un mot sans espace se coupe net', () => {
    const out = shorten('a'.repeat(100), 10);
    assert.equal(out, `${'a'.repeat(9)}…`);
  });

  it('un emoji ne se coupe pas en deux', () => {
    const out = shorten('🍙'.repeat(20), 10);
    assert.equal(Array.from(out).length, 10);
    assert.ok(!out.includes('�'));
    assert.equal(out, `${'🍙'.repeat(9)}…`);
  });

  it('la ponctuation avant la coupe disparaît', () => {
    assert.equal(shorten('Un deux trois, quatre cinq six sept', 17), 'Un deux trois…');
  });
});

describe('le message Expo d’un appareil', () => {
  it('porte le canal Android de son type, et le type dans ses données', () => {
    const message = buildMessage(
      'ExponentPushToken[abc]',
      'item_moderated',
      { title: 'T', body: 'B' },
      { status: 'validated', itemId: 'i-1' },
    );
    assert.deepEqual(message, {
      to: 'ExponentPushToken[abc]',
      title: 'T',
      body: 'B',
      data: { type: 'item_moderated', status: 'validated', itemId: 'i-1' },
      channelId: 'items',
      sound: 'default',
      priority: 'default',
    });
  });

  it('une édition passe par le canal des éditions, avec sa durée de vie', () => {
    const message = buildMessage('t', 'edition_released', { title: 'T', body: 'B' }, { editionId: 3 }, 3600);
    assert.equal(message.channelId, 'editions');
    assert.equal(message.ttl, 3600);
  });

  it('les canaux sont ceux que l’app crée', () => {
    // `apps/mobile/src/lib/push-runtime.ts`, `ensureAndroidChannels`. L'annonce
    // d'une série (chantier 44) prend celui des éditions, qui existe partout.
    assert.deepEqual(PUSH_CHANNEL, {
      item_moderated: 'items',
      edition_released: 'editions',
      collection_series: 'editions',
      streak_reminder: 'streak',
    });
  });
});

describe('ce que dit l’annonce d’une série (chantier 44, §6.9)', () => {
  it('une série des capsules le dit', () => {
    assert.deepEqual(collectionSeriesText('Les mascottes', true), {
      title: 'Nouvelle série',
      body: '« Les mascottes » arrive dans ta collection. Ses vignettes sortent des capsules.',
    });
  });

  it('une autre invite à aller voir', () => {
    assert.deepEqual(collectionSeriesText('Éditions de janvier 2027', false), {
      title: 'Nouvelle série',
      body: '« Éditions de janvier 2027 » arrive dans ta collection. Va voir ses vignettes.',
    });
  });

  it('sans nom lisible, une phrase entière', () => {
    assert.equal(
      collectionSeriesText('   ', false).body,
      'Une série arrive dans ta collection. Va voir ses vignettes.',
    );
  });

  it('elle passe par le canal des éditions, avec sa série', () => {
    const message = buildMessage(
      't',
      'collection_series',
      collectionSeriesText('X', true),
      { seriesId: 's-1' },
      86400,
    );
    assert.equal(message.channelId, 'editions');
    assert.deepEqual(message.data, { type: 'collection_series', seriesId: 's-1' });
    assert.equal(message.ttl, 86400);
  });
});

describe('ce que disent les push sociaux (chantier 40, §5.1)', () => {
  const geste = (over: Partial<SocialTextInput>): SocialTextInput => ({
    kind: 'follow',
    actor_pseudo: 'lea',
    edition_title: null,
    cases: null,
    comment_body: null,
    likes: null,
    trade_give: null,
    trade_get: null,
    ...over,
  });

  it('un abonné, une demande', () => {
    assert.deepEqual(socialText(geste({ kind: 'follow' })), { title: 'Nouvel abonné', body: '@lea te suit.' });
    assert.deepEqual(socialText(geste({ kind: 'follow_request' })), {
      title: "Demande d'abonnement",
      body: '@lea demande à te suivre.',
    });
  });

  it('un j’aime ne nomme personne (D2), même si la base donnait un pseudo', () => {
    assert.deepEqual(socialText(geste({ kind: 'like', likes: 1 })), {
      title: "Un j'aime",
      body: "Quelqu'un a aimé ton bento.",
    });
  });

  it('des j’aime groupés se comptent', () => {
    assert.deepEqual(socialText(geste({ kind: 'like', actor_pseudo: null, likes: 3 })), {
      title: "3 nouveaux j'aime",
      body: '3 personnes ont aimé ton bento.',
    });
    assert.equal(socialText(geste({ kind: 'like', likes: 2 })).title, "2 nouveaux j'aime");
  });

  it('un commentaire : son auteur en titre, son texte coupé à 80 caractères (D20)', () => {
    const long = 'Trop bien, Dune en premier ! '.repeat(5);
    const text = socialText(geste({ kind: 'comment', comment_body: long }));
    assert.equal(text.title, '@lea a commenté ton bento');
    assert.ok(text.body.startsWith('« Trop bien, Dune en premier !'), text.body);
    assert.ok(text.body.endsWith('… »'), text.body);
    // Les guillemets et leurs espaces en plus des 80 caractères.
    assert.ok(Array.from(text.body).length <= 80 + 4, text.body);
    assert.equal(
      socialText(geste({ kind: 'comment', comment_body: 'Trop bien, Dune en premier !' })).body,
      '« Trop bien, Dune en premier ! »',
    );
  });

  it('une réponse (chantier 62) : qui répond, puis son texte, sans nommer le bento', () => {
    const geste62 = { kind: 'comment_reply', comment_body: 'Oui, deux fois !' } as const;
    assert.deepEqual(socialText(geste(geste62)), {
      title: '@lea a répondu à ton commentaire',
      body: '« Oui, deux fois ! »',
    });
    assert.equal(
      socialText(geste({ ...geste62, edition_title: 'Les films de l’été' })).title,
      '@lea a répondu à ton commentaire',
    );
    const long = socialText(geste({ ...geste62, comment_body: 'Trop bien, Dune ! '.repeat(9) }));
    assert.ok(Array.from(long.body).length <= 80 + 4, long.body);
  });

  it('une publication compte ses cases en lettres', () => {
    assert.deepEqual(socialText(geste({ kind: 'followed_bento', cases: 6 })), {
      title: '@lea a publié son bento',
      body: 'Découvre ses six cases.',
    });
    assert.equal(socialText(geste({ kind: 'followed_bento', cases: 3 })).body, 'Découvre ses trois cases.');
    assert.equal(socialText(geste({ kind: 'followed_bento', cases: 1 })).body, 'Découvre sa case.');
    assert.equal(socialText(geste({ kind: 'followed_bento', cases: 14 })).body, 'Découvre ses 14 cases.');
    assert.equal(socialText(geste({ kind: 'followed_bento', cases: null })).body, 'Découvre-le.');
  });

  it('un bento d’édition se nomme par son titre, coupé à 60 caractères', () => {
    const edition = { edition_title: 'Les films de l’été' };
    assert.equal(
      socialText(geste({ kind: 'like', likes: 1, ...edition })).body,
      "Quelqu'un a aimé ton bento « Les films de l’été ».",
    );
    assert.equal(
      socialText(geste({ kind: 'comment', comment_body: 'Oui', ...edition })).title,
      '@lea a commenté ton bento « Les films de l’été »',
    );
    assert.equal(
      socialText(geste({ kind: 'followed_bento', cases: 6, ...edition })).title,
      '@lea a publié son bento « Les films de l’été »',
    );
    const long = socialText(geste({ kind: 'like', likes: 1, edition_title: 'x'.repeat(80) })).body;
    assert.ok(long.includes(`« ${'x'.repeat(PUSH_TITLE_MAX - 1)}… »`), long);
  });

  it('les échanges (chantier 47, x09) : ce que tu donnes contre ce que tu reçois', () => {
    const trade = { trade_give: 'La nuit des nanars', trade_get: 'Yanis Okafor' };
    assert.deepEqual(socialText(geste({ kind: 'trade_offer', ...trade })), {
      title: '@lea te propose un échange',
      body: 'La nuit des nanars contre Yanis Okafor. Tu as 3 jours pour répondre.',
    });
    assert.deepEqual(socialText(geste({ kind: 'trade_accepted', ...trade })), {
      title: 'Échange accepté',
      body: '@lea a accepté : Yanis Okafor est dans ta collection.',
    });
    assert.deepEqual(socialText(geste({ kind: 'trade_refused', ...trade })), {
      title: 'Échange refusé',
      body: '@lea a refusé. Ton double est de nouveau libre.',
    });
    assert.deepEqual(socialText(geste({ kind: 'trade_expired', ...trade })), {
      title: 'Proposition expirée',
      body: "@lea n'a pas répondu. La nuit des nanars est de nouveau libre.",
    });
  });

  it('un échange sans le nom de ses vignettes', () => {
    assert.equal(socialText(geste({ kind: 'trade_offer' })).body, 'Tu as 3 jours pour répondre.');
    assert.equal(socialText(geste({ kind: 'trade_accepted' })).body, '@lea a accepté.');
    assert.equal(
      socialText(geste({ kind: 'trade_expired' })).body,
      "@lea n'a pas répondu. Ton double est de nouveau libre.",
    );
  });

  it('sans pseudo, une phrase qui tient debout', () => {
    const kinds = [
      'follow',
      'follow_request',
      'comment',
      'comment_reply',
      'followed_bento',
      'trade_offer',
      'trade_accepted',
      'trade_refused',
      'trade_expired',
    ] as const;
    for (const kind of kinds) {
      const text = socialText(geste({ kind, actor_pseudo: null, comment_body: 'Oui', cases: 2 }));
      assert.ok(!text.title.includes('@') && !text.body.includes('@'), JSON.stringify(text));
      assert.ok(!text.title.includes('null') && !text.body.includes('null'), JSON.stringify(text));
    }
  });
});

describe('ce que porte un push social pour son tap (D15)', () => {
  const base = {
    recipient_id: 'moi',
    bento_id: 'bento-1',
    bento_slug: 'mon-bento',
    bento_owner_pseudo: 'lea',
    comment_id: 'com-1',
    trade_id: 'trade-1',
  };

  it('abonné et demande : la liste de ses abonnés', () => {
    assert.deepEqual(socialData({ ...base, kind: 'follow' }), { userId: 'moi' });
    assert.deepEqual(socialData({ ...base, kind: 'follow_request' }), { userId: 'moi' });
  });

  it('j’aime et publication : la page du bento', () => {
    const page = { bentoId: 'bento-1', pseudo: 'lea', slug: 'mon-bento' };
    assert.deepEqual(socialData({ ...base, kind: 'like' }), page);
    assert.deepEqual(socialData({ ...base, kind: 'followed_bento' }), page);
  });

  it('commentaire et réponse : les commentaires du bento', () => {
    const comments = { bentoId: 'bento-1', commentId: 'com-1' };
    assert.deepEqual(socialData({ ...base, kind: 'comment' }), comments);
    assert.deepEqual(socialData({ ...base, kind: 'comment_reply' }), comments);
  });

  it('un échange : lui-même, rien d’autre (chantier 47)', () => {
    for (const kind of ['trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired'] as const) {
      assert.deepEqual(socialData({ ...base, kind }), { tradeId: 'trade-1' });
    }
  });

  it('jamais de champ vide', () => {
    assert.deepEqual(socialData({ ...base, kind: 'like', bento_slug: null, bento_owner_pseudo: '' }), {
      bentoId: 'bento-1',
    });
  });

  it('le message : la sorte en type, le canal de son réglage (D6)', () => {
    assert.deepEqual(buildSocialMessage('t', 'comment', { title: 'T', body: 'B' }, { bentoId: 'b' }), {
      to: 't',
      title: 'T',
      body: 'B',
      data: { type: 'comment', bentoId: 'b' },
      channelId: 'comments',
      sound: 'default',
      priority: 'default',
    });
    // Une réponse part sous le type que toutes les versions savent ouvrir (62).
    const reply = buildSocialMessage('t', 'comment_reply', { title: 'T', body: 'B' }, { bentoId: 'b' });
    assert.deepEqual(reply.data, { type: 'comment', bentoId: 'b' });
    assert.equal(reply.channelId, 'comments');
    assert.deepEqual(SOCIAL_CHANNEL, {
      follow: 'followers',
      follow_request: 'followers',
      like: 'likes',
      comment: 'comments',
      comment_reply: 'comments',
      followed_bento: 'following',
      trade_offer: 'trades',
      trade_accepted: 'trades',
      trade_refused: 'trades',
      trade_expired: 'trades',
    });
  });
});

describe('le rappel du soir, chantier 59', () => {
  it('nomme la bouchée qui manque, dans la boîte en cours', () => {
    assert.deepEqual(streakReminderText(4), {
      title: 'Ta boîte attend sa 5e bouchée',
      body: 'Le quiz du jour prend deux minutes.',
    });
    assert.equal(streakReminderText(6).title, 'Ta boîte attend sa 7e bouchée');
    assert.equal(streakReminderText(8).title, 'Ta boîte attend sa 2e bouchée');
  });

  it('la boîte pleine hier : une neuve commence', () => {
    for (const streak of [7, 14, 364]) {
      assert.equal(streakReminderText(streak).title, "Une nouvelle boîte t'attend");
    }
  });

  it('tient sur la ligne du titre, et ne menace jamais', () => {
    for (let streak = 2; streak <= 30; streak += 1) {
      const { title, body } = streakReminderText(streak);
      assert.ok(Array.from(title).length <= 29, title);
      assert.doesNotMatch(`${title} ${body}`, /perd|attention|dernière chance/i);
    }
  });
});
