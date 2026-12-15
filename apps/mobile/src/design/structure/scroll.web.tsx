import { forwardRef, type ComponentType, type ReactElement, type Ref } from 'react';
import {
  FlatList as RNFlatList,
  ScrollView as RNScrollView,
  SectionList as RNSectionList,
} from 'react-native';

/**
 * Les mêmes composants, reconnaissables par les marges d'ordinateur
 * (`column.web.ts`), et sans « tirer pour rafraîchir » : le navigateur ne le
 * connaît pas, et `react-native-web` l'habille d'un cadre de plus, qui empêchait
 * la molette de marcher dans les marges.
 */
type Scroller = { horizontal?: boolean | null; refreshControl?: ReactElement };

function inColumn(Base: unknown) {
  const Scroll = Base as ComponentType<Scroller & { ref?: Ref<unknown> }>;
  return forwardRef<unknown, Scroller>(function ColumnScroller(props, ref) {
    const mark = props.horizontal ? null : { dataSet: { scroll: 'true' } };
    return <Scroll {...props} {...mark} refreshControl={undefined} ref={ref} />;
  });
}

export const ScrollView = inColumn(RNScrollView);
export const FlatList = inColumn(RNFlatList);
export const SectionList = inColumn(RNSectionList);
