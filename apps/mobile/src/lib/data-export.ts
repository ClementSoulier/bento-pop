import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { supabase } from '@/supabase/client';
import { keptEmail } from './account';
import { loadExportPayload } from './data-export-payload';

/**
 * Export RGPD : dump l'intégralité des données de l'utilisateur en JSON
 * et le propose au partage natif (Files, Drive, AirDrop, etc.).
 *
 * Article 20 RGPD : droit à la portabilité — l'utilisateur peut récupérer
 * ses données dans un format structuré, couramment utilisé et lisible.
 *
 * Une lecture ratée lève, et rien n'est partagé, cf. `data-export-payload.ts`.
 *
 * Sur web : `navigator.share` si dispo, sinon download direct via blob URL.
 */
export async function exportUserData(userId: string): Promise<void> {
  // L'adresse qui garde le compte, chantier 28 (D14), lue dans la session :
  // elle vit dans `auth.users`, que le client ne lit pas autrement.
  const { data: auth } = await supabase.auth.getSession();
  const payload = await loadExportPayload(supabase, userId, {
    email: keptEmail(auth.session?.user),
  });

  const fileName = `bento-pop-export-${(payload.profile?.pseudo ?? 'user').toLowerCase()}-${
    new Date().toISOString().slice(0, 10)
  }.json`;
  const json = JSON.stringify(payload, null, 2);

  if (Platform.OS === 'web') {
    // Web : download via blob URL
    const w = typeof window !== 'undefined' ? window : null;
    if (!w) throw new Error('Window non disponible');
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = w.document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  // Native : écrit en cache puis Sharing.shareAsync.
  //
  // Expo SDK 54+ : `FileSystem.cacheDirectory` + `writeAsStringAsync` ont
  // disparu de l'API principale au profit de l'API objet `File` / `Paths`
  // (l'ancienne survit sous `expo-file-system/legacy`, mais elle est en
  // sursis, autant écrire la nouvelle tout de suite). `write` est
  // synchrone dans cette API.
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(json);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Partage non disponible sur ce device');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Exporter mes données Bento Pop',
  });
}
