// Copia dos jogos os modelos dos produtos em exposição na sala do menu e gera produtos-modelos.js.
// Os modelos continuam sendo editados só nos jogos. Rodar depois de mudar um deles:  npm run produtos && npm run sala
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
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

// Instrumentos de inserção EZmesh: as malhas do jogo (centésimos de mm), com menos triângulos; o desvio máximo de cada peça está em DESVIO (mm)
const DESVIO = { needle: 0.08, handleA: 0.2, handleB: 0.2 };
async function instrumentos(arquivo) {
  const linha = readFileSync(new URL(arquivo, raiz), 'utf8').split('\n').find(l => l.startsWith('const MODELOS = {"heli_needle"'));
  if (!linha) throw new Error(`${arquivo}: malhas dos instrumentos não encontradas`);
  const M = JSON.parse(linha.slice(linha.indexOf('{'), linha.lastIndexOf('}') + 1)), out = {}; await MeshoptSimplifier.ready;
  for (const [nome, m] of Object.entries(M).filter(([k]) => /^(heli|curva)_/.test(k))) {
    const bytes = b => new Uint8Array(Buffer.from(b, 'base64')).buffer, q = new Int16Array(bytes(m.p));
    const ids = new Map(), pos = [], de = [];                                       // solda os vértices repetidos: sem isso a malha não pode ser simplificada
    for (let i = 0; i < q.length; i += 3) { const k = `${q[i]},${q[i + 1]},${q[i + 2]}`; if (!ids.has(k)) { ids.set(k, ids.size); pos.push(q[i], q[i + 1], q[i + 2]); } de.push(ids.get(k)); }
    const ix = Uint32Array.from(m.nv < 65536 ? new Uint16Array(bytes(m.i)) : new Uint32Array(bytes(m.i)), v => de[v]), p = Float32Array.from(pos);
    const [novo] = MeshoptSimplifier.simplify(ix, p, 3, 0, DESVIO[nome.split('_')[1]] * 100, ['ErrorAbsolute']), [mapa, n] = MeshoptSimplifier.compactMesh(novo), v = new Int16Array(n * 3);
    mapa.forEach((para, i) => { if (para !== 0xffffffff) v.set(pos.slice(i * 3, i * 3 + 3), para * 3); });
    out[nome] = { p: Buffer.from(v.buffer).toString('base64'), i: Buffer.from(Uint16Array.from(novo).buffer).toString('base64') };
    console.log(`${nome}: ${ix.length / 3} -> ${novo.length / 3} triângulos`);
  }
  return out;
}
const sling = await instrumentos('sling.html');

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

// instrumentos de inserção EZmesh: geometria em mm, cabo em y = -135..0 e agulha daí em diante
const EZMESH = ${JSON.stringify(sling)};
export function geoInstrumento(nome, espelho = false) {
  const m = EZMESH[nome], b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const p = Float32Array.from(new Int16Array(b(m.p)), v => v / 100), i = new Uint16Array(b(m.i));
  if (espelho) { for (let k = 0; k < p.length; k += 3) p[k] = -p[k]; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); return toCreasedNormals(g, 0.6);
}
`);
