import { Image, View } from 'react-native';
import { ArticleContent } from '@/components/article/ArticleContent';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import { ArticlePost } from '@/components/feed';
import { popyImage } from '@/design';
import { parseArticleDoc } from '@/lib/article-doc';
import type { FeedArticle } from '@/lib/articles';

/** La couverture en Popy le temps du catalogue, comme la vignette d'un épisode. */
const COVER = Image.resolveAssetSource(popyImage('surpris')).uri;

const NOW = Date.parse('2026-12-02T12:00:00Z');

const noop = () => {};

const text = (value: string, ...marks: string[]) => ({
  type: 'text',
  text: value,
  marks: marks.map((type) =>
    type.startsWith('/') ? { type: 'link', attrs: { href: type } } : { type },
  ),
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const item = (...content: unknown[]) => ({ type: 'listItem', content: [paragraph(...content)] });

/** Un corps qui porte chaque nœud et chaque marque du §4.2, et un nœud inconnu. */
const BODY = parseArticleDoc({
  type: 'doc',
  content: [
    paragraph(
      text('Du texte en '),
      text('gras', 'bold'),
      text(', en '),
      text('italique', 'italic'),
      text(', '),
      text('souligné', 'underline'),
      text(', '),
      text('barré', 'strike'),
      text(', et '),
      text('un lien vers un compte', '/u/lea'),
      text('.'),
    ),
    { type: 'heading', attrs: { level: 2 }, content: [text('Un intertitre de niveau 2')] },
    {
      type: 'bulletList',
      content: [
        item(text('Une puce')),
        {
          type: 'listItem',
          content: [
            paragraph(text('Une puce, et dedans')),
            {
              type: 'orderedList',
              attrs: { start: 9 },
              content: [item(text('neuf')), item(text('dix'))],
            },
          ],
        },
      ],
    },
    { type: 'heading', attrs: { level: 3 }, content: [text('Un intertitre de niveau 3')] },
    { type: 'blockquote', content: [paragraph(text('Une citation, en italique.'))] },
    { type: 'horizontalRule' },
    {
      type: 'image',
      // En https : l'app ne charge pas une image d'article en http (Metro sert les siennes ainsi).
      attrs: {
        src: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        alt: 'Une vignette YouTube',
        title: 'Une légende',
        width: 480,
        height: 360,
      },
    },
    { type: 'youtube', attrs: { src: 'https://youtu.be/dQw4w9WgXcQ' } },
    {
      type: 'poll',
      attrs: {
        question: 'En convention, tu fonces d’abord vers… ?',
        weekTag: 'Semaine 48',
        closedAt: '2026-11-30T19:00:00.000Z',
        options: [
          { label: 'Le stand de goodies', votes: 46 },
          { label: 'Les dédicaces', votes: 33 },
          { label: 'Le food court', votes: 33 },
        ],
        total: 112,
      },
    },
    { type: 'carousel' },
  ],
});

/** Un article de l'équipe, avec sa couverture et sa catégorie. */
const ARTICLE: FeedArticle = {
  key: 'article:catalogue',
  kind: 'article',
  id: 'catalogue',
  slug: 'catalogue',
  title: "Control Resonant : l'univers de Control sort de sa boîte",
  excerpt:
    'Remedy dévoile une suite à part, entre série animée et jeu, et le Bureau fédéral du contrôle n’a jamais semblé aussi vaste.',
  coverUrl: COVER,
  coverAlt: 'Popy surpris',
  category: { slug: 'jeux-video', name: 'Jeux vidéo' },
  publishedAt: '2026-11-30T07:00:00.000Z',
  publishedAtMs: Date.parse('2026-11-30T07:00:00.000Z'),
  readingMinutes: 4,
};

/**
 * Le catalogue, page des contenus du site (chantier 36) : la carte d'un
 * article du blog dans La table, avec et sans couverture (D12), sans
 * catégorie, et un titre qui dépasse ses trois lignes ; puis le corps d'un
 * article, chaque nœud et chaque marque (lot 3).
 */
export default function Contenus() {
  return (
    <CataloguePage title="Contenus du site">
      <Specimen name="ArticlePost">
        <View style={{ gap: 22 }}>
          <ArticlePost article={ARTICLE} now={NOW} onPress={noop} />
          <ArticlePost
            article={{
              ...ARTICLE,
              key: 'article:thermometre',
              title: 'Résultats du Thermomètre : En convention, tu fonces d’abord vers… ?',
              excerpt:
                'Vous avez été 112 personnes à répondre. « Le stand de goodies » l’emporte avec 41 % des votes.',
              coverUrl: null,
              category: { slug: 'thermometre', name: 'Le Thermomètre' },
              readingMinutes: 1,
            }}
            now={NOW}
            onPress={noop}
          />
          <ArticlePost
            article={{
              ...ARTICLE,
              key: 'article:long',
              title:
                'Un titre très long, qui raconte tout l’article avant même de l’ouvrir, et qui dépasse largement les trois lignes que la carte lui laisse',
              excerpt: '',
              category: null,
              readingMinutes: 12,
            }}
            now={NOW}
            onPress={noop}
          />
        </View>
      </Specimen>
      <Specimen name="ArticleContent">
        <ArticleContent blocks={BODY} onLink={noop} onElsewhere={noop} />
      </Specimen>
    </CataloguePage>
  );
}
