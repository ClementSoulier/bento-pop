import { Component, type RefObject } from 'react';
import type { FlatList } from 'react-native';

type Props = {
  list: RefObject<Pick<FlatList, 'getScrollableNode'> | null>;
  /** Combien de pages la liste montre : une de plus, et des lignes sont venues au-dessus. */
  pages: number;
};

/**
 * Garde sous les yeux la ligne qu'on lit quand d'autres s'ajoutent au-dessus d'elle,
 * dans un navigateur. iPhone et Android le font d'eux-mêmes, par
 * `maintainVisibleContentPosition`, que la version web des listes ne connaît pas.
 *
 * La distance au bas est relevée juste avant que la page s'affiche, et rendue juste
 * après, avant que le navigateur peigne : rien ne saute. Elle ne vaut que si toutes
 * les lignes sont rendues d'un coup, cf. `initialNumToRender` des commentaires.
 *
 * Ne dessine rien ; posé n'importe où dans l'écran de la liste. Une classe, parce que
 * React n'offre ce relevé (`getSnapshotBeforeUpdate`) à aucun hook.
 */
export class KeepPlace extends Component<Props> {
  private node(): HTMLElement | null {
    return this.props.list.current?.getScrollableNode() ?? null;
  }

  override getSnapshotBeforeUpdate(before: Props): number | null {
    if (before.pages === 0 || before.pages >= this.props.pages) return null;
    const node = this.node();
    return node && node.scrollHeight - node.scrollTop;
  }

  override componentDidUpdate(_props: Props, _state: unknown, fromEnd: number | null) {
    const node = fromEnd === null ? null : this.node();
    if (node && fromEnd !== null) node.scrollTop = node.scrollHeight - fromEnd;
  }

  override render() {
    return null;
  }
}
