// Copia dos jogos os modelos dos produtos em exposição na sala do menu e gera produtos-modelos.js.
// Os modelos continuam sendo editados só nos jogos. Rodar depois de mudar um deles:  npm run produtos && npm run sala
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = new URL('../../', import.meta.url);

function trechos(arquivo, nomes) {
  const linhas = readFileSync(new URL(arquivo, raiz), 'utf8').split('\n');
  return nomes.map(nome => {
    const ini = linhas.findIndex(l => new RegExp(`^(function|const) ${nome}\\b`).test(l));
    if (ini < 0) throw new Error(`${arquivo}: "${nome}" não encontrado`);
    for (let fim = ini + 1; fim <= linhas.length; fim++) {                           // a declaração termina quando o trecho fica completo
      const t = linhas.slice(ini, fim).join('\n');
      try { new Function(t); return t; } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
    }
    throw new Error(`${arquivo}: fim de "${nome}" não encontrado`);
  }).join('\n');
}

const safe = trechos('oncosafe.html', ['SEAT_Y', 'PM', 'partsBuilder', 'V2p', 'creased', 'buildVial', 'buildAdapter']);
const kit = trechos('oncokit.html', ['mat', 'clear', 'metal', 'M', 'put', 'box', 'rbox', 'cyl', 'lathe', 'tube', 'hiTex', 'tex', 'noise', 'printed', 'FT',
  'tntTex', 'checkTex', 'kitTex', 'foamTex', 'kitM', 'gradTex', 'praxTex', 'clorexTex', 'cavTexLbl', 'pouchTex', 'stripCardTex', 'filmTex', 'ONCO_RING', 'SORO_OP',
  'ellipseShape', 'slab', 'buildGloves', 'buildClorex', 'buildDrapeFolded', 'buildSyringe', 'buildNeedle', 'oncoSafeShape', 'buildOncoSafe', 'buildCavilon', 'buildTiras', 'buildEtiqueta']);

writeFileSync(new URL('produtos-modelos.js', import.meta.url), `// GERADO por tools/menu/extrair-produtos.mjs a partir dos jogos (não editar aqui)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const renderer = { capabilities: { getMaxAnisotropy: () => 16 } };   // o three limita ao máximo da placa

export function modelosOncoSafe(labelVialTexture) {
${safe}
return { SEAT_Y, buildVial, buildAdapter };
}

export function modelosOncoKit() {
${kit}
for (const t of [gradTex, praxTex, clorexTex, cavTexLbl]) { t.center.set(0.5, 0.5); t.rotation = -Math.PI / 2; }
return { mat, put, box, rbox, kitTex, buildGloves, buildClorex, buildDrapeFolded, buildSyringe, buildNeedle, buildOncoSafe, buildCavilon, buildTiras, buildEtiqueta };
}
`);
