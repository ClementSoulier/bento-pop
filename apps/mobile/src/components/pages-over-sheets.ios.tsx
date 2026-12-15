import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';
import { NativeStackView } from 'expo-router/native-stack';
import { splitAtSheet } from '@/lib/sheet-levels';

type LevelProps = ComponentProps<typeof NativeStackView>;
type Descriptors = LevelProps['descriptors'];

/**
 * Une page ouverte depuis une feuille, sur iPhone : elle occupe l'écran, arrive
 * de la droite et repart au geste de retour, comme ouverte d'ailleurs.
 *
 * Une feuille seule dans sa route est une modale d'iOS (`transparentModal`), et
 * la pile de navigation rangeait tout ce qui s'ouvre au-dessus d'elle en modale
 * aussi. iOS pose alors la page en carte, plus bas que l'écran, et la page
 * ajoutait sa marge du haut sous celle de la carte : 72 points de vide en haut,
 * aucun geste depuis le bord (relevé le 15 décembre 2026, commentaires puis un
 * compte).
 *
 * Ici, chaque feuille porte sa propre pile : elle en est le premier écran, les
 * pages s'y poussent normalement. La feuille reste montée dessous, là où on l'a
 * laissée. Une feuille ouverte depuis une autre, ou depuis une de ces pages, ouvre
 * à son tour son étage. Les routes, elles, ne changent pas : c'est toujours une
 * seule pile pour la navigation.
 *
 * Donné au `layout` du `Stack` de la racine. Les écrans préparés d'avance
 * (`router.prefetch`), dont l'app ne se sert pas, n'y sont pas rendus.
 */
export const pagesOverSheets: ComponentProps<typeof Stack>['layout'] = ({
  state,
  descriptors,
  navigation,
}) => (
  <StackLevel
    state={{ ...state, preloadedRoutes: [] }}
    descriptors={descriptors as Descriptors}
    describe={(route) => descriptors[route.key] as Descriptors[string]}
    navigation={navigation as LevelProps['navigation']}
  />
);

function StackLevel({ state, descriptors, ...rest }: LevelProps) {
  const { level, nested } = splitAtSheet(
    state.routes,
    (route) => descriptors[route.key]?.options.presentation === 'transparentModal',
  );
  const own: Descriptors = { ...descriptors };
  // Premier de sa pile, l'écran n'est la modale de personne : sans cela, la pile
  // reprendrait pour telles les pages poussées au-dessus.
  const root = level[0] && own[level[0].key];
  if (root) {
    own[level[0]!.key] = { ...root, options: { ...root.options, presentation: undefined } };
  }
  const sheet = nested[0] && descriptors[nested[0].key];
  if (sheet) {
    own[nested[0]!.key] = {
      ...sheet,
      render: () => (
        <StackLevel
          {...rest}
          state={{ ...state, routes: nested, index: nested.length - 1 }}
          descriptors={descriptors}
        />
      ),
    };
  }
  return (
    <NativeStackView
      {...rest}
      state={{ ...state, routes: level, index: level.length - 1 }}
      descriptors={own}
    />
  );
}
