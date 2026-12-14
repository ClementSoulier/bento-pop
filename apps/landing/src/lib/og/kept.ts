import { createHash } from 'node:crypto';

/**
 * Les aperçus déjà fabriqués, gardés en mémoire.
 *
 * Chaque aperçu coûtait 1,6 à 2,1 s à chaque demande (recette du 14 décembre
 * 2026), quand un robot de messagerie n'attend que quelques secondes. La clé
 * est l'empreinte de tout ce que l'image montre : un bento modifié a donc
 * aussitôt la sienne, et rien n'est à purger.
 */
export class KeptImages {
  readonly #images = new Map<string, Uint8Array>();

  constructor(private readonly max: number) {}

  get(key: string): Uint8Array | null {
    const image = this.#images.get(key);
    if (!image) return null;
    // Reposée en fin de table : la moins demandée sort la première.
    this.#images.delete(key);
    this.#images.set(key, image);
    return image;
  }

  set(key: string, image: Uint8Array): void {
    this.#images.delete(key);
    this.#images.set(key, image);
    for (const oldest of this.#images.keys()) {
      if (this.#images.size <= this.max) return;
      this.#images.delete(oldest);
    }
  }
}

export function imageKey(shown: unknown): string {
  return createHash('sha256').update(JSON.stringify(shown)).digest('hex');
}
