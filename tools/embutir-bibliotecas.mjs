// Embute Three.js e cannon-es dentro do oncosafe.html (importmap com URLs data:),
// para o jogo rodar sem internet no Meta Quest.
//
// Uso:  cd tools && npm install && npm run embutir          (oncosafe.html)
//       cd tools && npm install && npm run embutir:oncokit  (oncokit.html)
//
// Para trocar de versão, mude "three"/"cannon-es" no package.json e rode de novo.
// Para usar um addon novo do Three.js, acrescente-o em ADDONS abaixo.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NM = path.join(path.dirname(fileURLToPath(import.meta.url)), 'node_modules');
const html = process.argv[2] || '../oncosafe.html';

const ADDONS = [
  'controls/OrbitControls.js',
  'loaders/GLTFLoader.js',
  'environments/RoomEnvironment.js',
  'utils/BufferGeometryUtils.js',
  'geometries/RoundedBoxGeometry.js',
  'webxr/VRButton.js',
];

const threeDir = path.join(NM, 'three');
const cannonDir = path.join(NM, 'cannon-es');
const version = (dir) => JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')).version;

async function bundle(entry, external = []) {
  const r = await build({
    entryPoints: [entry], bundle: true, format: 'esm', minify: true,
    target: 'chrome100', external, write: false, legalComments: 'inline',
  });
  return r.outputFiles[0].text;
}
const dataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');

const imports = {};
imports['three'] = dataUrl(await bundle(path.join(threeDir, 'build/three.module.js')));
imports['cannon-es'] = dataUrl(await bundle(path.join(cannonDir, 'dist/cannon-es.js')));
for (const a of ADDONS) {
  imports['three/addons/' + a] = dataUrl(await bundle(path.join(threeDir, 'examples/jsm', a), ['three']));
}

const NOTA = '<!-- Bibliotecas embutidas para uso offline';
const nota = `${NOTA}: three@${version(threeDir)}, cannon-es@${version(cannonDir)} (gerado por tools/embutir-bibliotecas.mjs) -->\n`;
const map = '<script type="importmap">\n' + JSON.stringify({ imports }, null, 1) + '\n</script>';

let src = readFileSync(html, 'utf8');
src = src.replace(new RegExp(NOTA + '[^\\n]*\\n', 'g'), ''); // tira a nota de uma execução anterior
const re = /<script type="importmap">[\s\S]*?<\/script>/;
if (!re.test(src)) throw new Error('importmap não encontrado em ' + html);
const out = src.replace(re, () => nota + map);
writeFileSync(html, out);
console.log('OK:', html, Object.keys(imports).length, 'módulos embutidos,', (out.length / 1e6).toFixed(2), 'MB');
