// Construit le paquet 2.5 et l'ajoute au paquet de la refonte : node build.mjs <paquet de la refonte> <sortie>
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const [baseFile, outFile] = process.argv.slice(2);
const res = await build({
  entryPoints: ['src/index.jsx'], bundle: true, format: 'iife', globalName: '__MonBentoPop25',
  jsxFactory: 'h', jsxFragment: 'Fragment', target: 'es2018', write: false, legalComments: 'none', charset: 'utf8',
});
const ext = res.outputFiles[0].text;
const head = '\n/* ---------- Mon Bento Pop 2.5 : composants ajoutés ou remplacés (code-source/2-5) ---------- */\n'
  + 'window.__MonBentoPopBase = window.MonBentoPop;\n';
const foot = '(function () { var b = window.__MonBentoPopBase, e = __MonBentoPop25, o = {}, k;\n'
  + '  for (k in b) o[k] = b[k];\n  for (k in e) if (k !== "default" && k !== "__esModule") o[k] = e[k];\n'
  + '  window.MonBentoPop = o; })();\n';
writeFileSync(outFile, readFileSync(baseFile, 'utf8') + head + ext + foot);
console.log('ok', (ext.length / 1024).toFixed(1) + ' Ko ajoutés');
