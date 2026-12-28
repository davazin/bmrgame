// GERADO por tools/menu/extrair-produtos.mjs a partir dos jogos (não editar aqui)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const renderer = { capabilities: { getMaxAnisotropy: () => 16 } };   // o three limita ao máximo da placa

export function modelosOncoSafe(labelVialTexture) {
const SEAT_Y = 0.0545;          // topo do frasco (onde o adaptador assenta)
const PM = () => {
  const S = o => new THREE.MeshStandardMaterial(o);
  return {
    // [LUZ] cada material com o seu brilho: vidro frio e bem reflexivo · plástico leitoso com brilho aberto · borracha fosca e escura
    vidro: S({ color: 0xdcebf0, roughness: 0.04, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.8 }),
    liquido: S({ color: 0xe8435a, roughness: 0.12, transparent: true, opacity: 0.74, depthWrite: false }),   // corante vermelho: nível fácil de ler na seringa e no frasco
    amarelo: S({ color: 0xf2cc00, roughness: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    aluminio: S({ color: 0xb9bdc2, metalness: 0.9, roughness: 0.3 }),
    borracha: S({ color: 0x3a3e42, roughness: 0.95, envMapIntensity: 0.6 }),
    preto: S({ color: 0x17181a, roughness: 0.9, envMapIntensity: 0.6 }),   // borracha do êmbolo
    branco: S({ color: 0xf4f4f1, roughness: 0.55, metalness: 0 }),        // [POLIMENTO] plástico ABS fosco
    claro: S({ color: 0xf3f7f9, roughness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),   // plástico transparente
    flange: S({ color: 0xf3ecec, roughness: 0.4 }),
    balao: S({ color: 0xf1efee, roughness: 0.55, transparent: true, opacity: 0.92 }),
  };
};
function partsBuilder() {
  const parts = new Map();
  const add = (geo, mat) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo); };
  const finish = (g, transparentMats = []) => {
    for (const [mat, geos] of parts) {
      const geo = creased(mergeGeometries(geos));   // [POLIMENTO] suave nas curvas, quina viva acima de 40° (antes: facetado)
      const m = new THREE.Mesh(geo, mat); if (transparentMats.includes(mat)) m.renderOrder = 2; g.add(m);
    }
  };
  const cyl = (r, y0, y1, mat, seg = 32, x = 0, z = 0, rTop = r) => add(new THREE.CylinderGeometry(rTop, r, y1 - y0, seg).translate(x, (y0 + y1) / 2, z), mat);
  const box = (x0, y0, z0, x1, y1, z1, mat) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat);
  const lathe = (pts, mat, seg = 32) => add(new THREE.LatheGeometry(pts, seg), mat);
  return { add, finish, cyl, box, lathe };
}
const V2p = (r, y) => new THREE.Vector2(r, y);
function creased(geo, deg = 40) {
  geo.scale(1000, 1000, 1000);
  const out = toCreasedNormals(geo, THREE.MathUtils.degToRad(deg));
  out.scale(0.001, 0.001, 0.001);
  return out;
}
function buildVial() {
  const M = PM(), g = new THREE.Group(), b = partsBuilder();
  b.lathe([V2p(0, 0), V2p(0.009, 0), V2p(0.01, 0.0015), V2p(0.01, 0.044), V2p(0.0085, 0.0475),
           V2p(0.0066, 0.049), V2p(0.0066, SEAT_Y - 0.006), V2p(0, SEAT_Y - 0.006)], M.vidro);
  b.cyl(0.0077, SEAT_Y - 0.006, SEAT_Y, M.aluminio);                  // lacre
  b.cyl(0.0060, SEAT_Y, SEAT_Y + 0.0008, M.borracha);                 // septo de borracha
  b.finish(g, [M.vidro]);
  // líquido (altura proporcional ao volume): base em y=0.0012, cheio até 0.035
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 1, 24).translate(0, 0.5, 0), M.liquido);
  liq.position.y = 0.0012; liq.renderOrder = 1; g.add(liq);
  const len = 5.3, lab = new THREE.Mesh(new THREE.CylinderGeometry(0.0102, 0.0102, 0.028, 40, 1, true, 1.5 * Math.PI - len / 2, len),
    new THREE.MeshStandardMaterial({ map: labelVialTexture(), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.14 }));
  lab.material.emissiveMap = lab.material.map;                       // [POLIMENTO] rótulo legível mesmo de longe
  lab.position.y = 0.023; g.add(lab);
  g.userData.parts = { liquid: liq };
  return g;
}
function buildAdapter() {
  const M = PM(), g = new THREE.Group(), b = partsBuilder(), o = -SEAT_Y;  // coordenadas do desenho anterior (frasco) → adaptador
  b.lathe([V2p(0.0094, 0.0484 + o), V2p(0.0145, 0.049 + o), V2p(0.0145, 0.0505 + o), V2p(0.0104, 0.0535 + o), V2p(0.0094, 0.0535 + o), V2p(0.0094, 0.0484 + o)], M.amarelo);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    b.add(new THREE.BoxGeometry(0.0035, 0.0068, 0.0012).rotateY(-a).translate(Math.cos(a) * 0.0099, 0.0568 + o, Math.sin(a) * 0.0099), M.amarelo);
  }
  b.cyl(0.0106, 0.0600 + o, 0.0652 + o, M.amarelo);
  b.box(-0.0075, 0.0650 + o, -0.006, 0.0075, 0.0668 + o, 0.006, M.amarelo);
  b.add(new THREE.CylinderGeometry(0.006, 0.006, 0.015, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.0668 + o, 0), M.amarelo);
  for (let k = 0; k < 7; k++) for (const z of [-0.0062, 0.0062])
    b.box(-0.0055, 0.0656 + k * 0.0011 + o, z - 0.0004, 0.0055, 0.0661 + k * 0.0011 + o, z + 0.0004, M.amarelo);
  b.add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.008, 20).rotateZ(Math.PI / 2).translate(0.009, 0.0705 + o, 0), M.amarelo);
  // spike (perfura o septo)
  b.cyl(0.0019, -0.011, 0.006, M.claro, 12, 0, 0, 0.0019);
  b.add(new THREE.ConeGeometry(0.0019, 0.004, 12).rotateX(Math.PI).translate(0, -0.013, 0), M.claro);
  // conector luer
  b.cyl(0.0036, 0.0742 + o, 0.078 + o, M.claro, 20, 0, 0, 0.0045);
  b.cyl(0.0053, 0.078 + o, 0.088 + o, M.branco, 12);
  b.cyl(0.0036, 0.088 + o, 0.096 + o, M.branco, 20);
  b.cyl(0.0041, 0.096 + o, 0.0995 + o, M.branco, 20);
  b.add(new THREE.TorusGeometry(0.0041, 0.0007, 6, 20).rotateX(Math.PI / 2).translate(0, 0.0975 + o, 0), M.branco);
  // câmara: rosca, copo, aro Ø 5 cm
  const ch = (pts, mat) => b.add(new THREE.LatheGeometry(pts, 40).rotateZ(-Math.PI / 2).translate(0.011, 0.072 + o, 0), mat);
  ch([V2p(0.0135, 0), V2p(0.0135, 0.010)], M.claro);
  for (const u of [0.002, 0.005, 0.008]) ch([V2p(0.0135, u), V2p(0.0143, u + 0.0006), V2p(0.0135, u + 0.0012)], M.claro);
  ch([V2p(0.0135, 0.010), V2p(0.017, 0.011), V2p(0.0212, 0.021)], M.claro);
  ch([V2p(0, 0.0005), V2p(0.0135, 0.0005)], M.claro);
  ch([V2p(0.0205, 0.021), V2p(0.025, 0.021), V2p(0.025, 0.024), V2p(0.0205, 0.024), V2p(0.0205, 0.021)], M.flange);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    b.add(new THREE.BoxGeometry(0.004, 0.0012, 0.0012).translate(0.028, 0.072 + o + Math.cos(a) * 0.0185, Math.sin(a) * 0.0185), M.claro);
  }
  b.finish(g, [M.claro]);
  // balão: peça separada, que enche/murcha (escala no eixo da câmara a partir do aro)
  const dome = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI / 2; dome.push(V2p(0.0205 * Math.cos(a), 0.016 * Math.sin(a))); }
  const balao = new THREE.Mesh(new THREE.LatheGeometry(dome, 40).rotateZ(-Math.PI / 2), M.balao);
  balao.position.set(0.011 + 0.024, 0.072 + o, 0); g.add(balao);
  const luerMat = M.branco;
  g.userData.parts = { balao, luerMat };
  return g;
}
return { SEAT_Y, buildVial, buildAdapter };
}

export function modelosOncoKit() {
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const clear = (c = 0xffffff, op = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, metalness: 0, transparent: true, opacity: op, depthWrite: false });
const metal = () => mat(0xd5dadd, { metalness: 1, roughness: 0.22 });
const M = c => typeof c === 'number' ? mat(c) : c;
function put(geo, c, x = 0, y = 0, z = 0, p) { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); (p || environment).add(m); return m; }
const box = (w, h, d, c, x, y, z, p) => put(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
const rbox = (w, h, d, r, c, x, y, z, p) => put(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), c, x, y, z, p);
function cyl(r, h, c, x = 0, y = 0, z = 0, p, rz = 0, rx = 0, seg = 20) { const m = put(new THREE.CylinderGeometry(r, r, h, seg), c, x, y, z, p); m.rotation.set(rx, 0, rz); return m; }
const lathe = (pts, c, x, y, z, p, seg = 24) => put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), c, x, y, z, p);
const tube = (pts, r, c, p, seg = 40) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), seg, r, 8, false), c, 0, 0, 0, p);
function hiTex(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}
function tex(w, h, draw, rep, ss = 1) { const cv = document.createElement('canvas'); cv.width = w * ss; cv.height = h * ss; const g = cv.getContext('2d'); if (ss !== 1) g.scale(ss, ss); draw(g, w, h); const t = hiTex(cv); if (ss === 1) t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
function noise(g, w, h, n, a, c) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${c},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
function printed(w, h, bg, lines) { return tex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (const [t, x, y, s, c, wt] of lines) { g.fillStyle = c || '#123'; g.font = `${wt || 700} ${s}px ${FT}`; g.fillText(t, x, y); } }, null, 3); }
const FT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const tntTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#2b7fd0'; g.fillRect(0, 0, w, h); noise(g, w, h, 7000, 0.25, '255,255,255'); noise(g, w, h, 4000, 0.2, '0,20,60'); }, [2, 2]);
const checkTex = tex(256, 170, (g, w, h) => { g.fillStyle = '#ffd54f'; g.fillRect(0, 0, w, h); g.fillStyle = '#4e3b00'; g.font = `800 24px ${FT}`; g.fillText('Checklist OncoKit', 12, 30); g.font = `600 16px ${FT}`; ['Higiene', 'Antissepsia', 'Punção', 'Flush', 'Curativo'].forEach((t, i) => { g.strokeStyle = '#4e3b00'; g.lineWidth = 2; g.strokeRect(14, 44 + i * 24, 14, 14); g.fillText(t, 36, 57 + i * 24); }); }, null, 4);
const kitTex = tex(512, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#005b9a'; g.font = `800 64px ${FT}`; g.fillText('OncoKit', 20, 82); g.fillStyle = '#4d6a6e'; g.font = `600 22px ${FT}`; g.fillText('kit para acesso ao cateter implantado', 20, 116); g.fillStyle = '#f57c00'; g.fillRect(330, 30, 160, 10); });
const foamTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,130,100,${Math.random() * 0.22})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.6, 0, 7); g.fill(); } }, [2, 2]);
const kitM = {
  pp: () => mat(0xf4f6f7, { roughness: 0.32 }),                                 // polipropileno branco
  // [LUZ] iguais aos do OncoSafe: plástico leitoso com brilho aberto (sem a camada extra de verniz, que pesava) · borracha fosca e escura
  ppClear: (op = 0.42) => new THREE.MeshStandardMaterial({ color: 0xf3f7f9, roughness: 0.2, transparent: true, opacity: op, depthWrite: false }),
  rubber: () => mat(0x17181a, { roughness: 0.9, envMapIntensity: 0.6 }),
  foam: () => mat(0xfbf7ee, { map: foamTex, roughness: 1 }),
};
const gradTex = tex(512, 110, (g, w, h) => {                                    // escala impressa do corpo da seringa (fundo transparente)
  g.fillStyle = '#1b2733'; g.font = `800 28px ${FT}`; g.textAlign = 'center';   // [NITIDEZ] números de ~3 mm e traços mais grossos: legíveis a 60 cm. As marcas continuam nos mesmos pontos
  for (let i = 0; i <= 50; i++) { const x = 20 + i * 9.4, big = i % 5 === 0, L = big ? 26 : 14, W = big ? 3 : 2; g.fillRect(x - (W - 1.6) / 2, 4, W, L); if (i % 10 === 0) g.fillText(String(i / 5), x, 58); }
}, null, 3);
const praxTex = tex(512, 320, (g, w, h) => {                                    // rótulo Praxiject
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0b4ea2'; g.fillRect(0, 0, w, 64); g.fillStyle = '#29a3dd'; g.fillRect(0, 64, w, 10);
  g.fillStyle = '#fff'; g.font = `800 46px ${FT}`; g.fillText('Praxiject®', 18, 48);
  g.fillStyle = '#0d2a4a'; g.font = `800 86px ${FT}`; g.fillText('NaCl 0,9%', 16, 164);
  g.font = `600 30px ${FT}`; g.fillStyle = '#34506b'; g.fillText('Seringa pré-enchida · 10 mL', 18, 214); g.fillText('Estéril · uso único', 18, 252); g.fillText('Lote 26K118 · Val 11/2028', 18, 290);
}, null, 2);
const clorexTex = tex(512, 480, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e65100'; g.fillRect(0, 0, w, 56);
  g.fillStyle = '#fff'; g.font = `800 30px ${FT}`; g.fillText('CLOREXIDINA', 10, 30); g.font = `800 22px ${FT}`; g.fillText('alcoólica 2%', 10, 52);
  g.fillStyle = '#5d2c00'; g.font = `700 22px ${FT}`; g.fillText('Aplicador estéril', 10, 96); g.font = `600 20px ${FT}`; g.fillText('3 mL · uso externo', 10, 128); g.fillText('Não usar em mucosas', 10, 160);
  g.fillStyle = '#e65100'; g.fillRect(10, 186, w - 20, 4); g.fillStyle = '#5d2c00'; g.font = `600 18px ${FT}`; g.fillText('Inflamável · espere secar', 10, 220);
});
const cavTexLbl = tex(512, 332, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b2a86'; g.fillRect(0, 0, w, 48);
  g.fillStyle = '#fff'; g.font = `800 34px ${FT}`; g.fillText('3M', 12, 37); g.font = `800 30px ${FT}`; g.fillText('Cavilon™', 80, 36);
  g.fillStyle = '#444'; g.font = `600 22px ${FT}`; g.fillText('Película protetora', 12, 90); g.fillText('sem ardência · 1 mL', 12, 122); g.fillStyle = '#5b2a86'; g.fillRect(12, 140, w - 24, 4);
});
const pouchTex = tex(512, 400, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2;                                   // envelope de papel grau cirúrgico das luvas
  g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, 0.06, '120,110,90');
  g.fillStyle = '#0f6b74'; g.fillRect(0, 0, w, 30); g.fillStyle = '#fff'; g.font = `800 18px ${FT}`; g.fillText('LUVAS CIRÚRGICAS', 12, 21);
  g.fillStyle = '#0f6b74'; g.font = `800 34px ${FT}`; g.fillText('7,5', 14, 82); g.fillStyle = '#345'; g.font = `600 15px ${FT}`; g.fillText('Látex · sem pó · estéreis', 14, 110); g.fillText('Esterilizado por óxido de etileno', 14, 132); g.fillStyle = '#005b9a'; g.font = `700 13px ${FT}`; g.fillText('OncoKit · BMR', 14, 172);
  g.strokeStyle = '#e65100'; g.lineWidth = 3; g.beginPath(); g.arc(w - 40, h - 40, 18, 0, 7); g.stroke(); g.fillStyle = '#e65100'; g.font = `800 12px ${FT}`; g.textAlign = 'center'; g.fillText('STERILE', w - 40, h - 36);
}, null, 2);
const stripCardTex = tex(512, 384, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2;                               // cartela das tiras adesivas
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0f6b74'; g.fillRect(0, 0, w, 28);
  g.fillStyle = '#fff'; g.font = `800 16px ${FT}`; g.fillText('TIRAS ADESIVAS ESTÉREIS', 10, 19);
  g.fillStyle = '#c9d4d8'; for (let i = 0; i < 4; i++) g.fillRect(14 + i * 60, 40, 46, 140);
  g.strokeStyle = '#9aa'; g.setLineDash([4, 4]); for (let i = 0; i < 4; i++) { g.strokeRect(14 + i * 60, 40, 46, 140); } g.setLineDash([]);
}, null, 2);
const filmTex = tex(256, 256, (g, w, h) => {                                    // curativo transparente com moldura de papel
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22); g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
  g.fillStyle = '#0f6b74'; g.font = `700 13px ${FT}`; g.fillText('curativo transparente IV · 7 × 8,5 cm', 22, 15);
  g.strokeStyle = 'rgba(15,107,116,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 - 30, h - 22); g.quadraticCurveTo(w / 2, h - 80, w / 2 + 30, h - 22); g.stroke();
}, null, 3);
const ONCO_RING = tex(512, 32, (g, w, h) => { g.fillStyle = '#1565c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `800 22px ${FT}`; g.textBaseline = 'middle'; for (let i = 0; i < 3; i++) g.fillText('OncoSafe', 14 + i * 170, h / 2 + 1); });
const SORO_OP = 0.6;                                          // [LUZ] soro levemente azulado: dá para ler o volume contra a bandeja branca
function ellipseShape(rx, ry, n = 32) { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; }
function slab(shape, depth, c, x, y, z, p, bevel = 0.0008) {                    // forma 2D extrudada e deitada (espessura em y)
  const m = put(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }), c, x, y, z, p);
  m.rotation.x = -Math.PI / 2; return m;
}
function buildGloves() {                           // envelope de luvas estéreis com abas de abertura
  const g = new THREE.Group();
  rbox(0.13, 0.011, 0.1, 0.0045, mat(0xffffff, { map: pouchTex, roughness: 0.92 }), 0, 0.0055, 0, g);
  const flap = new THREE.Shape(); flap.moveTo(-0.02, 0); flap.lineTo(0.02, 0); flap.lineTo(0, 0.018); flap.lineTo(-0.02, 0);
  for (const s of [-1, 1]) { const f = slab(flap, 0.0008, mat(0xe9e6dc, { roughness: 0.9 }), s * 0.012, 0.0112, 0.05, g, 0); f.rotation.z = 0; f.scale.set(0.5, 1, 1); }
  return g;
}
function buildClorex() {                           // aplicador de clorexidina 2% alcoólica: cabo com ampola, aletas e esponja angulada (+x)
  const g = new THREE.Group(), a = new THREE.Group(); a.position.set(0, 0.0128, 0); g.add(a);
  const body = lathe([[0, -0.06], [0.0105, -0.06], [0.0125, -0.055], [0.0125, 0.02], [0.011, 0.03], [0.0075, 0.04], [0.0065, 0.05], [0, 0.05]], kitM.ppClear(0.55), 0, 0, 0, a, 32); body.rotation.z = -Math.PI / 2;
  const amp = lathe([[0, -0.052], [0.0085, -0.05], [0.0092, -0.04], [0.0092, 0.016], [0.006, 0.024], [0, 0.026]], mat(0xff8a1f, { transparent: true, opacity: 0.8, roughness: 0.1 }), 0, 0, 0, a, 24); amp.rotation.z = -Math.PI / 2;
  const lb = put(new THREE.CylinderGeometry(0.0127, 0.0127, 0.045, 32, 1, true, Math.PI * 0.15, Math.PI * 1.2), mat(0xffffff, { map: clorexTex, side: THREE.DoubleSide, roughness: 0.4 }), -0.025, 0, 0, a); lb.rotation.set(Math.PI * 1.1, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const r = put(new THREE.TorusGeometry(0.0124, 0.0006, 6, 28), kitM.ppClear(0.7), -0.054 + i * 0.0035, 0, 0, a); r.rotation.y = Math.PI / 2; }
  const lev = rbox(0.04, 0.003, 0.012, 0.0014, kitM.pp(), -0.012, 0.0138, 0, a); lev.rotation.z = 0.05;   // alavanca que rompe a ampola
  rbox(0.006, 0.004, 0.008, 0.0014, kitM.pp(), 0.006, 0.0122, 0, a);
  const head = new THREE.Group(); head.position.set(0.054, 0, 0); head.rotation.z = -0.42; a.add(head);
  rbox(0.008, 0.024, 0.03, 0.002, kitM.pp(), 0, 0, 0, head);
  rbox(0.014, 0.026, 0.032, 0.005, kitM.foam(), 0.01, 0, 0, head);
  return g;
}
function buildDrapeFolded() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) rbox(0.13 - i * 0.003, 0.005, 0.12 - (i % 2) * 0.003, 0.0025, mat(0xffffff, { map: tntTex, roughness: 1 }), (i % 2) * 0.002, 0.0025 + i * 0.005, 0, g);
  rbox(0.045, 0.0015, 0.026, 0.0007, mat(0xffffff, { map: printed(128, 72, '#ffffff', [['CAMPO', 8, 26, 22, '#0f6b74', 800], ['fenestrado', 8, 48, 17, '#345', 600], ['OncoKit · BMR', 8, 66, 13, '#005b9a', 700]]), roughness: 0.8 }), 0.035, 0.0208, 0.035, g);
  return g;
}
function buildSyringe() {                          // Praxiject SF 0,9% 10 mL: corpo ao longo de x, bico luer lock em +x
  const g = new THREE.Group(), s = new THREE.Group(); s.position.y = 0.0092; g.add(s);
  const brl = lathe([[0.0082, -0.045], [0.0088, -0.045], [0.0088, 0.043], [0.0072, 0.047], [0.0025, 0.049], [0.0018, 0.049]], kitM.ppClear(0.32), 0, 0, 0, s, 32); brl.rotation.z = -Math.PI / 2;
  const liq = cyl(0.0079, 0.08, new THREE.MeshStandardMaterial({ color: 0x7cc4f5, transparent: true, opacity: SORO_OP, roughness: 0.12, depthWrite: false }), 0.004, 0, 0, s, Math.PI / 2, 0, 28); liq.userData.role = 'liq';   // [VISUAL5] soro com volume
  const gr = put(new THREE.CylinderGeometry(0.00895, 0.00895, 0.08, 40, 1, true, -Math.PI * 0.3, Math.PI * 0.6), mat(0xffffff, { map: gradTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 }), 0.002, 0, 0, s); gr.rotation.set(0, 0, Math.PI / 2);
  const lb = put(new THREE.CylinderGeometry(0.0091, 0.0091, 0.06, 40, 1, true, Math.PI * 0.35, Math.PI * 1.3), mat(0xffffff, { map: praxTex, transparent: true, opacity: 0.97, side: THREE.DoubleSide, roughness: 0.45 }), 0.004, 0, 0, s); lb.rotation.set(Math.PI * 0.85, 0, Math.PI / 2);
  const fl = slab(ellipseShape(0.0085, 0.019), 0.0022, kitM.ppClear(0.6), -0.0462, 0, 0, s, 0.0006); fl.rotation.set(0, Math.PI / 2, 0);   // aba de apoio dos dedos
  const rod = new THREE.Group(); rod.userData.role = 'rod'; s.add(rod);
  const st = lathe([[0, 0], [0.0078, 0], [0.0081, 0.0015], [0.0074, 0.003], [0.0081, 0.0045], [0.0074, 0.006], [0.0081, 0.0075], [0.0068, 0.0095], [0, 0.0105]], kitM.rubber(), -0.041, 0, 0, rod, 28); st.rotation.z = -Math.PI / 2;
  box(0.052, 0.0118, 0.0016, kitM.pp(), -0.066, 0, 0, rod); box(0.052, 0.0016, 0.0118, kitM.pp(), -0.066, 0, 0, rod);
  cyl(0.0062, 0.0016, kitM.pp(), -0.042, 0, 0, rod, Math.PI / 2); cyl(0.0062, 0.0016, kitM.pp(), -0.06, 0, 0, rod, Math.PI / 2);
  const th = lathe([[0, 0], [0.0108, 0], [0.0112, 0.001], [0.0108, 0.0028], [0.009, 0.003], [0, 0.0024]], kitM.pp(), -0.0935, 0, 0, rod, 32); th.rotation.z = -Math.PI / 2;   // apoio do polegar
  const lk = lathe([[0.0035, 0], [0.0052, 0], [0.0054, 0.0015], [0.0054, 0.0105], [0.005, 0.012], [0.0038, 0.012]], clear(0xffffff, 0.55), 0.0475, 0, 0, s, 24); lk.rotation.z = -Math.PI / 2;   // colar luer lock
  for (let i = 0; i < 3; i++) { const r = put(new THREE.TorusGeometry(0.0049, 0.0004, 4, 20), clear(0xffffff, 0.5), 0.051 + i * 0.003, 0, 0, s); r.rotation.y = Math.PI / 2; }
  const tip = lathe([[0, 0], [0.002, 0], [0.0017, 0.02], [0, 0.02]], clear(0xffffff, 0.6), 0.048, 0, 0, s, 16); tip.rotation.z = -Math.PI / 2;
  return g;
}
function buildNeedle() {                           // agulha MiniLoc (Huber com trava de segurança): base oval transparente, corpo de perfil baixo, extensão com clamp, Y e luer em -x
  const g = new THREE.Group();
  const base = slab(ellipseShape(0.019, 0.016), 0.0022, kitM.ppClear(0.5), 0, 0.022, 0, g, 0.0008); base.rotation.x = -Math.PI / 2; base.position.y = 0.0222;
  const pad = slab(ellipseShape(0.017, 0.014), 0.0012, mat(0xffffff, { roughness: 0.9, transparent: true, opacity: 0.55 }), 0, 0.0218, 0, g, 0); pad.rotation.x = -Math.PI / 2;  // espuma de conforto
  const dome = put(new THREE.SphereGeometry(0.0115, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf6f8f9, { roughness: 0.28 }), 0, 0.0245, 0, g); dome.scale.set(1.15, 0.75, 1);
  const fin = new THREE.Shape(); fin.moveTo(-0.009, 0); fin.lineTo(0.009, 0); fin.quadraticCurveTo(0.009, 0.013, 0, 0.016); fin.quadraticCurveTo(-0.009, 0.013, -0.009, 0);   // aleta de pega
  const fm = put(new THREE.ExtrudeGeometry(fin, { depth: 0.0036, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2 }), mat(0xf2f4f5, { roughness: 0.3 }), 0, 0.026, -0.0018, g);
  for (let i = 0; i < 3; i++) rbox(0.011 - i * 0.002, 0.0008, 0.0056, 0.0003, mat(0xdde2e5, { roughness: 0.5 }), 0, 0.0345 + i * 0.003, 0, g);   // estrias de pega
  cyl(0.0042, 0.0048, mat(0xffd21f, { roughness: 0.4 }), 0, 0.0305, 0, g, 0, Math.PI / 2, 20).scale.set(1, 1, 1);   // código de cor 20G (amarelo)
  const sh = rbox(0.016, 0.0028, 0.009, 0.0012, mat(0xff7a1a, { roughness: 0.45 }), 0.0095, 0.0275, 0, g); sh.rotation.z = -0.35;   // escudo laranja da trava (aberto)
  cyl(0.0006, 0.022, metal(), 0, 0.011, 0, g, 0, 0, 10);
  const bevel = cyl(0.0006, 0.002, metal(), 0.0005, 0.0006, 0, g, 0.6, 0, 8);                                        // ponta Huber defletida
  const tm = mat(0xf5f5f5, { transparent: true, opacity: 0.75, roughness: 0.1 });
  const t = tube([[-0.006, 0.0245, 0], [-0.03, 0.021, 0.002], [-0.07, 0.019, 0.016], [-0.11, 0.016, 0.012], [-0.14, 0.0145, 0]], 0.0018, tm, g);
  t.userData.role = 'tube';
  { const fl = box(0.026, 0.0006, 0.014, mat(0xffffff, { roughness: 0.6, map: tex(256, 136, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = '#005b9a'; q.fillRect(0, 0, w, 34);   // [VISUAL3] etiqueta MiniLoc
      q.fillStyle = '#fff'; q.font = `800 26px ${FT}`; q.fillText('MiniLoc®', 10, 26); q.fillStyle = '#0d2a4a'; q.font = `800 30px ${FT}`; q.fillText('20G × 19 mm', 10, 74); q.font = `600 20px ${FT}`; q.fillStyle = '#345'; q.fillText('Agulha de segurança', 10, 104); q.fillText('para port · BMR', 10, 128); }, null, 2) }), -0.045, 0.0215, -0.009, g);
    fl.rotation.y = 0.06; }
  const cl = new THREE.Group(); cl.position.set(-0.068, 0.0195, 0.0155); cl.rotation.y = -0.32; g.add(cl);                 // clamp deslizante
  rbox(0.016, 0.006, 0.011, 0.0018, mat(0xffffff, { roughness: 0.35 }), 0, 0, 0, cl); rbox(0.009, 0.0062, 0.003, 0.001, mat(0xc9d3d9, { roughness: 0.5 }), 0.002, 0, 0, cl);
  const y0 = new THREE.Vector3(-0.1, 0.0165, 0.0135);                                                                    // sítio Y sem agulha
  rbox(0.012, 0.0055, 0.0055, 0.002, kitM.ppClear(0.7), y0.x, y0.y, y0.z, g);
  const yb = cyl(0.002, 0.012, kitM.ppClear(0.7), y0.x + 0.002, y0.y + 0.004, y0.z + 0.004, g, 0.6, -0.5); 
  cyl(0.0035, 0.005, mat(0xffffff, { roughness: 0.7 }), y0.x + 0.0055, y0.y + 0.008, y0.z + 0.008, g, 0.6, -0.5);
  const lu = lathe([[0, 0], [0.0042, 0], [0.0042, 0.004], [0.0052, 0.0045], [0.0052, 0.0075], [0.0042, 0.008], [0.0045, 0.014], [0.0036, 0.016], [0, 0.016]], kitM.ppClear(0.75), -0.148, 0.014, 0, g, 20); lu.rotation.z = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const r = put(new THREE.BoxGeometry(0.008, 0.0012, 0.0015), kitM.ppClear(0.8), -0.157, 0.014, 0, g); r.rotation.x = i * Math.PI / 3; }   // aletas do luer fêmea
  return g;
}
function oncoSafeShape(o) {
  lathe([[0.0022, -0.015], [0.0036, -0.015], [0.0036, -0.006], [0.0075, -0.005], [0.0076, 0.006], [0.0066, 0.009], [0.0062, 0.022], [0.0056, 0.027], [0.0042, 0.0285], [0, 0.0285]], kitM.ppClear(0.5), 0, 0, 0, o, 32);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const r = rbox(0.0016, 0.009, 0.0016, 0.0006, kitM.ppClear(0.7), Math.cos(a) * 0.0074, 0.0005, Math.sin(a) * 0.0074, o); }   // estrias de pega
  cyl(0.0069, 0.004, mat(0x1565c0, { roughness: 0.35 }), 0, -0.0035, 0, o, 0, 0, 28);
  put(new THREE.CylinderGeometry(0.00695, 0.00695, 0.0036, 28, 1, true), mat(0xffffff, { roughness: 0.35, map: ONCO_RING }), 0, -0.0035, 0, o);   // [VISUAL3] nome no anel
  const top = put(new THREE.SphereGeometry(0.0046, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf4f1ea, { roughness: 0.65 }), 0, 0.0272, 0, o); top.scale.y = 0.35;   // septo de silicone
  cyl(0.0018, 0.012, kitM.ppClear(0.7), 0, -0.02, 0, o, 0, 0, 14);
  for (let i = 0; i < 2; i++) put(new THREE.TorusGeometry(0.0058, 0.0004, 4, 20), kitM.ppClear(0.6), 0, 0.012 + i * 0.004, 0, o).rotation.x = Math.PI / 2;
}
function buildOncoSafe() {                         // conector OncoSafe (válvula sem agulha tipo SmartSite), deitado
  const g = new THREE.Group(), o = new THREE.Group(); o.position.set(0, 0.0075, 0); o.rotation.z = Math.PI / 2; g.add(o);
  oncoSafeShape(o); return g;
}
function buildCavilon() {                          // aplicador 3M Cavilon 1 mL: haste com ampola e esponja oval em +x
  const g = new THREE.Group(), a = new THREE.Group(); a.position.set(0, 0.009, 0); a.rotation.z = -0.06; g.add(a);
  const h = lathe([[0, -0.07], [0.0055, -0.07], [0.0062, -0.066], [0.0062, 0.0], [0.0045, 0.008], [0.003, 0.02], [0.0035, 0.024], [0, 0.025]], kitM.ppClear(0.6), 0, 0, 0, a, 24); h.rotation.z = -Math.PI / 2;
  const amp = cyl(0.0045, 0.058, mat(0xf2ecff, { transparent: true, opacity: 0.6, roughness: 0.1 }), -0.036, 0, 0, a, Math.PI / 2); 
  const lb = put(new THREE.CylinderGeometry(0.0064, 0.0064, 0.04, 28, 1, true, Math.PI * 0.2, Math.PI * 1.3), mat(0xffffff, { map: cavTexLbl, side: THREE.DoubleSide, roughness: 0.4 }), -0.04, 0, 0, a); lb.rotation.set(Math.PI, 0, Math.PI / 2);
  cyl(0.0064, 0.006, mat(0x5b2a86, { roughness: 0.4 }), -0.068, 0, 0, a, Math.PI / 2);
  const sp = put(new THREE.SphereGeometry(0.008, 24, 16), kitM.foam(), 0.033, 0, 0, a); sp.scale.set(1.45, 0.7, 1);   // esponja oval
  return g;
}
function buildTiras() {                            // cartela de tiras adesivas + curativo transparente
  const g = new THREE.Group();
  box(0.11, 0.0012, 0.072, mat(0xffffff, { map: stripCardTex, roughness: 0.85 }), -0.002, 0.0006, 0, g);
  for (let i = 0; i < 3; i++) { rbox(0.016, 0.0012, 0.058, 0.0005, mat(0xf6f1e6, { roughness: 0.7 }), -0.044 + i * 0.026, 0.0018, 0.006, g); }
  const f = box(0.075, 0.0015, 0.064, mat(0xffffff, { map: filmTex, transparent: true, roughness: 0.15 }), 0.03, 0.0032, -0.004, g); f.rotation.y = 0.12;
  box(0.071, 0.0012, 0.06, clear(0xe8f4ff, 0.35), 0.03, 0.0026, -0.004, g).rotation.y = 0.12;
  return g;
}
function buildEtiqueta() {
  const g = new THREE.Group();
  box(0.094, 0.0008, 0.064, mat(0xf2efe6, { roughness: 0.9 }), 0.001, 0.0004, 0.001, g);                       // papel siliconado de fundo
  box(0.09, 0.0012, 0.06, mat(0xffffff, { map: checkTex, roughness: 0.55 }), 0, 0.0014, 0, g);
  const c = box(0.012, 0.0012, 0.012, mat(0xffd54f, { roughness: 0.55 }), 0.04, 0.0026, 0.026, g); c.rotation.z = 0.25;   // canto descolando
  return g;
}
for (const t of [gradTex, praxTex, clorexTex, cavTexLbl]) { t.center.set(0.5, 0.5); t.rotation = -Math.PI / 2; }
return { mat, put, box, rbox, kitTex, buildGloves, buildClorex, buildDrapeFolded, buildSyringe, buildNeedle, buildOncoSafe, buildCavilon, buildTiras, buildEtiqueta };
}
