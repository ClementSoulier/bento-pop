const { withMainActivity } = require('expo/config-plugins');

/**
 * La barre du bas d'Android suit le thème de l'app, chantier 55.
 *
 * React Native choisit ses couleurs une seule fois, à l'ouverture
 * (`enableEdgeToEdge`). Sans ceci, un téléphone à trois boutons qui change de
 * thème app ouverte, ou dont le réglage « Apparence » dit autre chose que lui,
 * garde une barre claire sous un écran noir, ou l'inverse.
 *
 * Tout se passe dans l'activité : rien côté JavaScript, donc rien à protéger
 * dans les mises à jour à distance des versions qui n'ont pas ce code.
 */
const MARK = '// Bento Pop : la barre du bas suit le thème (chantier 55).';

const CODE = `
  ${MARK}
  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
      super.onConfigurationChanged(newConfig)
      val dark = when (androidx.appcompat.app.AppCompatDelegate.getDefaultNightMode()) {
          androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES -> true
          androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_NO -> false
          else -> (newConfig.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
              android.content.res.Configuration.UI_MODE_NIGHT_YES
      }
      // Avant Android 10, le voile de la barre ne suit pas ses boutons : mêmes valeurs que React Native.
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
          @Suppress("DEPRECATION")
          window.navigationBarColor = if (dark) 0x801b1b1b.toInt() else 0xe6ffffff.toInt()
      }
      androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
          .isAppearanceLightNavigationBars = !dark
  }
`;

module.exports = function withNavigationBarTheme(config) {
  return withMainActivity(config, (mod) => {
    const { contents, language } = mod.modResults;
    if (contents.includes(MARK)) return mod;
    const end = contents.lastIndexOf('}');
    if (language !== 'kt' || end < 0 || contents.includes('fun onConfigurationChanged')) {
      throw new Error('with-navigation-bar-theme : MainActivity a changé de forme, à relire.');
    }
    mod.modResults.contents = `${contents.slice(0, end)}${CODE}}\n`;
    return mod;
  });
};
