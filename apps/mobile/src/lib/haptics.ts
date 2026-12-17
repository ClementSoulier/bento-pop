import * as Haptics from 'expo-haptics';

/**
 * Retour tactile : les cinq du design system v2 (chantier 30, D11), que les
 * écrans adoptent avec leur chantier, du 31 au 34. Ceux d'avant, l'impact
 * léger d'une tuile et l'erreur d'une écriture, sont partis avec leur dernier
 * emploi au chantier 33.
 *
 * Une façade plutôt que des appels directs à `expo-haptics`, pour trois
 * raisons :
 *
 *   1. **Les erreurs ne doivent jamais remonter.** L'haptique est un
 *      agrément. Sur un appareil sans moteur, sur simulateur, ou si le
 *      module natif manque parce que la build n'a pas été régénérée,
 *      `impactAsync` rejette. Une promesse rejetée non gérée dans un
 *      gestionnaire de tap est un plantage évitable pour un effet
 *      décoratif.
 *   2. **Le vocabulaire reste celui du produit**, pas celui de la
 *      bibliothèque : « une case s'est remplie », pas
 *      « notificationAsync(Success) ». Le jour où l'on change d'intensité,
 *      il y a un seul endroit à toucher.
 *   3. **Chaque retour a son moment, et pas un de plus.** Au sixième
 *      déclenchement d'une composition, un retour tactile trop présent
 *      devient agaçant.
 *
 * `expo-haptics` est un module natif : l'ajouter impose de régénérer la
 * build de développement et une nouvelle build EAS avant la prochaine
 * soumission au store. Le plugin ajoute aussi la permission `VIBRATE` au
 * manifeste Android.
 */

/** Avale tout échec : l'haptique ne doit jamais casser un tap. */
const safely = (run: () => Promise<void>) => {
  void run().catch(() => {});
};

// Les cinq retours du design system v2, d'après le README du dossier de la
// refonte (« Mouvement et retours haptiques »).

/** Un onglet, une puce ou un interrupteur change. Le plus léger. */
export function selectionFeedback() {
  safely(() => Haptics.selectionAsync());
}

/** Une vignette arrive dans sa case (chantier 43, v08). */
export function lightFeedback() {
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Le cœur, à l'appui ; le couvercle d'une boîte complète qui se pose (43). */
export function likeFeedback() {
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** Un tic de l'appui maintenu, une étape de l'onigiri (chantier 44, k04 et k05). */
export function tickFeedback() {
  safely(() => Haptics.selectionAsync());
}

/**
 * Une capsule s'ouvre : le dessus saute, le tissu tombe, le film part (chantier 44, k05).
 * Un quiz se finit (58).
 */
export function openFeedback() {
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** Une réponse ratée au quiz : douce, elle ne punit pas (chantier 58). */
export function softFeedback() {
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
}

/** Un bento publié, un code validé, une bonne réponse au quiz. */
export function successFeedback() {
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Une confirmation destructive s'ouvre. */
export function warningFeedback() {
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

/** Un code faux. */
export function errorFeedback() {
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
