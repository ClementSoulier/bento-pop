import { useEffect, type ComponentProps } from 'react';
import type { Stack } from 'expo-router';
import { NativeStackView } from 'expo-router/native-stack';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ToastHost } from '@/components/ToastHost';
import { pageLevel, splitAtSheet } from '@/lib/sheet-levels';
import { usePageLevel } from '@/state/page-level';

type LevelProps = ComponentProps<typeof NativeStackView>;
type Descriptors = LevelProps['descriptors'];

const sheetsOf = (descriptors: Descriptors) => (route: { key: string }) =>
  descriptors[route.key]?.options.presentation === 'transparentModal';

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
 * Chaque étage a aussi son hôte de toasts et son bandeau « Pas de connexion »,
 * au-dessus de ses pages : ceux de la racine sont derrière la feuille.
 * `usePageLevel` leur dit lesquels se voient.
 *
 * Donné au `layout` du `Stack` de la racine. Les écrans préparés d'avance
 * (`router.prefetch`), dont l'app ne se sert pas, n'y sont pas rendus.
 */
export const pagesOverSheets: ComponentProps<typeof Stack>['layout'] = ({
  state,
  descriptors,
  navigation,
}) => (
  <RootLevel
    state={{ ...state, preloadedRoutes: [] }}
    descriptors={descriptors as Descriptors}
    describe={(route) => descriptors[route.key] as Descriptors[string]}
    navigation={navigation as LevelProps['navigation']}
  />
);

function RootLevel(props: LevelProps) {
  const level = pageLevel(props.state.routes, sheetsOf(props.descriptors));
  useEffect(() => {
    usePageLevel.setState({ level });
  }, [level]);
  return <StackLevel {...props} depth={0} />;
}

function StackLevel({ state, descriptors, depth, ...rest }: LevelProps & { depth: number }) {
  const { level, nested } = splitAtSheet(state.routes, sheetsOf(descriptors));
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
        <>
          <StackLevel
            {...rest}
            state={{ ...state, routes: nested, index: nested.length - 1 }}
            descriptors={descriptors}
            depth={depth + 1}
          />
          <ToastHost level={depth + 1} />
          <OfflineBanner level={depth + 1} />
        </>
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
