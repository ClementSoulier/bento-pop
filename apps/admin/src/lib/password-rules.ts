/** Les règles du mot de passe d'un compte du back-office, communes au formulaire et au serveur. */
export const PASSWORD_MIN = 12;
/** Au-delà de 72 octets, le serveur d'Auth refuse (limite de bcrypt). */
export const PASSWORD_MAX_BYTES = 72;

/** `null` si le mot de passe convient, sinon ce qui ne va pas. */
export function passwordProblem(password: string): string | null {
  if ([...password].length < PASSWORD_MIN) return `${PASSWORD_MIN} caractères minimum.`;
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return 'Mot de passe trop long : 72 caractères maximum, moins avec des accents.';
  }
  return null;
}
