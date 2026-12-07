// Construit le composant web de la collection : node build-web.mjs <dossier de sortie>
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || 'dist/web';
mkdirSync(out, { recursive: true });
await build({ entryPoints: ['src/web/bento-collection.js'], bundle: true, format: 'esm', target: 'es2018', outfile: `${out}/bento-collection.js`, legalComments: 'none', charset: 'utf8' });
const css = readFileSync('css/43-collection.css', 'utf8');
const keep = css.split('/* ---------- L\'étagère de l\'album')[0]
  // Chantier 46 : le badge d'événement et le verso de la carte à code (gabarit e05), pour le site, l'écran du stand et le PDF.
  + '\n' + css.split('/* ---------- 2.5 · chantier 46')[1].split('/* ---------- 2.5 · chantier 47')[0].replace(/^[^\n]*\n/, '/* ---------- 2.5 · chantier 46 : la vignette d\'événement et le verso d\'une carte à code ---------- */\n');
writeFileSync(`${out}/collection.css`, '/* Mon Bento Pop 2.5 · la vignette, la carte imprimée et la boîte (composant web). À charger après tokens.css. */\n' + keep
  + '\n.mbp-plate { position: relative; background: var(--bg-plate); border: var(--border-ink) solid var(--plate-outline); border-radius: var(--radius-xl); box-shadow: var(--shadow-pop-lg); padding: var(--plate-padding); }\n'
  + '.mbp-plate--mini { padding: 5px; border-radius: 16px; box-shadow: var(--shadow-pop-sm); border-width: 1.5px; }\n');
console.log('ok');
