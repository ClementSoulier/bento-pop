import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchMyAlbumRaw, type CollectionClient } from './collection-actions';
import {
  albumCacheKey,
  albumFromRaw,
  parseAlbumCache,
  serializeAlbumCache,
  type AlbumRaw,
  type MyAlbumData,
} from './collection';

/**
 * L'album gardé sur le téléphone, par compte (chantier 43, D21) : le dernier
 * lu se montre hors connexion (v12). Ne lève jamais de lui-même : sans
 * stockage, l'album se lit en ligne seulement.
 */

export async function loadAlbumCache(userId: string): Promise<MyAlbumData | null> {
  const stored = await AsyncStorage.getItem(albumCacheKey(userId)).catch(() => null);
  return parseAlbumCache(stored);
}

export async function saveAlbumCache(
  userId: string,
  raw: AlbumRaw,
  savedAt: string,
): Promise<void> {
  await AsyncStorage.setItem(albumCacheKey(userId), serializeAlbumCache(raw, savedAt)).catch(
    () => {},
  );
}

/**
 * Son album : de la base, gardé à chaque lecture ; sans réponse de la base,
 * la copie gardée, marquée hors connexion. Sans copie, l'erreur remonte.
 */
export async function fetchMyAlbum(client: CollectionClient, userId: string): Promise<MyAlbumData> {
  let raw: AlbumRaw;
  try {
    raw = await fetchMyAlbumRaw(client);
  } catch (error) {
    const cached = await loadAlbumCache(userId);
    if (cached) return cached;
    throw error;
  }
  const savedAt = new Date().toISOString();
  void saveAlbumCache(userId, raw, savedAt);
  return albumFromRaw(raw, savedAt, false);
}
