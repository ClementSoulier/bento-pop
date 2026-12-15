/**
 * Ce qui défile dans un écran. Dans l'app, les composants de React Native, les
 * mêmes ; dans un navigateur, `scroll.web.tsx` les range dans leur colonne
 * (chantier 51, D12). Un écran les prend ici, pas dans `react-native`.
 *
 * En `.tsx` sans JSX, comme sa version du web : Metro essaie une extension à la
 * fois, et un `scroll.ts` passerait devant `scroll.web.tsx`.
 */
export { FlatList, ScrollView, SectionList } from 'react-native';
