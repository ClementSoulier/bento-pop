import { Image, View } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import { ArticlePost } from '@/components/feed';
import { popyImage } from '@/design';
import type { FeedArticle } from '@/lib/articles';

/** La couverture en Popy le temps du catalogue, comme la vignette d'un épisode. */
const COVER = Image.resolveAssetSource(popyImage('surpris')).uri;

const NOW = Date.parse('2026-12-02T12:00:00Z');

const noop = () => {};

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
 * catégorie, et un titre qui dépasse ses trois lignes.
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
    </CataloguePage>
  );
}
