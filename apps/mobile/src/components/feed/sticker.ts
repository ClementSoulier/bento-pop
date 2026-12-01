/**
 * L'étiquette posée au coin d'un post : « Invité », le titre d'une édition ou
 * « Coup de cœur », dans le `Sticker` du design (D21 du chantier 33, rendue par
 * Clément).
 *
 * Sans import de `react-native` : c'est ce qui le rend chargeable sous
 * `node:test`. La règle de priorité ci-dessous est la partie qui se perdra en
 * premier au prochain type de bento, et elle mérite d'être verrouillée.
 */

/** L'étiquette d'un post dans le `Sticker` du design : son texte, et sa teinte. */
export type FeedSticker = { label: string; tone: 'ink' | 'yolk' | 'rice' };

/**
 * Une seule étiquette à la fois, et l'ordre compte.
 *
 * « Invité » d'abord, en encre : un bento invité est presque toujours aussi un
 * coup de cœur, c'est même la raison de le composer. Mais « coup de cœur » est
 * un avis que le lecteur peut deviner, alors que « invité » est la seule
 * information qu'il ne peut déduire de rien d'autre : sans elle, le fil attribue
 * à une personne réelle une composition qu'elle n'a pas faite.
 *
 * L'édition ensuite, en jaune, avant le coup de cœur, et pour la même raison : la
 * boîte d'une édition n'a pas les cases du bento principal, et sans son titre le
 * lecteur ne comprend pas pourquoi. C'est une information sur ce qu'il voit, pas
 * un avis dessus. Elle porte le titre de l'édition et non le mot
 * « hebdomadaire » : « La semaine du film qui pique » dit ce qu'on va y trouver.
 *
 * « Coup de cœur » enfin, en riz, la troisième teinte du `Sticker` : un avis de
 * l'équipe, l'origine du contenu et un rendez-vous de l'équipe sont trois choses
 * différentes, que trois teintes ne laissent pas confondre.
 */
export function stickerFor(
  bento: {
    isGuest: boolean;
    isFeatured: boolean;
    editionTitle?: string | null;
  },
  /**
   * `false` sur la page d'un compte, où le titre de l'édition est déjà dit
   * devant la date, et dans la bande (chantier 21, D2) : l'étiquette ne le
   * redit pas.
   */
  { edition = true }: { edition?: boolean } = {},
): FeedSticker | null {
  if (bento.isGuest) return { label: 'Invité', tone: 'ink' };
  if (edition && bento.editionTitle) return { label: bento.editionTitle, tone: 'yolk' };
  if (bento.isFeatured) return { label: 'Coup de cœur', tone: 'rice' };
  return null;
}
