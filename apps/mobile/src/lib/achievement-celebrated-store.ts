import AsyncStorage from '@react-native-async-storage/async-storage';
import { celebratedStorageKey, parseCelebrated } from './achievement-celebration';

/**
 * Les succès que ce téléphone a fêtés, par compte (chantier 42, b05) : rangés
 * dans le stockage de l'app, et gardés en mémoire une fois lus. Le toast d'un
 * succès comme le push du même succès reçu app ouverte les notent, pour ne
 * jamais le montrer deux fois. Ne lève jamais : sans stockage, la fête se
 * fait, au pire deux fois.
 */
const cache = new Map<string, Set<string>>();

export async function loadCelebrated(userId: string): Promise<Set<string>> {
  const known = cache.get(userId);
  if (known) return known;
  const stored = await AsyncStorage.getItem(celebratedStorageKey(userId)).catch(() => null);
  const keys = cache.get(userId) ?? parseCelebrated(stored);
  cache.set(userId, keys);
  return keys;
}

export async function markCelebrated(userId: string, keys: readonly string[]): Promise<void> {
  const known = await loadCelebrated(userId);
  const before = known.size;
  for (const key of keys) known.add(key);
  if (known.size === before) return;
  await AsyncStorage.setItem(celebratedStorageKey(userId), JSON.stringify([...known])).catch(
    () => {},
  );
}

export async function wasCelebrated(userId: string, key: string): Promise<boolean> {
  return (await loadCelebrated(userId)).has(key);
}
