// Produtos em exposição na sala do menu: OncoSafe e OncoKit em pedestais, para pegar na mão e ouvir para que servem.
// Os modelos vêm dos jogos (produtos-modelos.js, gerado); as falas, de falas-produtos.json (voz: tools/narracao/sala.py).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { modelosOncoSafe, modelosOncoKit } from './produtos-modelos.js';
import FALAS from './falas-produtos.json';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const SAFE_K = 2;                                          // o OncoSafe tem 5 cm: na exposição ele fica com o dobro do tamanho
const TOP = 0.8;                                           // altura do tampo dos pedestais
const CARD_GAP = 0.1;                                      // folga, no ângulo de visão, entre o produto na mão e o cartão de texto (rad)
const FLY = 0.32;                                          // segundos para ir até a mão ou voltar
const ENCAIXE = 0x35e08a, OK_T = 0.38, BRANCO = new THREE.Color(0xffffff), VERDE = new THREE.Color(ENCAIXE);   // verde e duração do sinal de "encaixe certo", iguais aos dos jogos

// junta as peças de um modelo: uma malha por textura e, no resto, uma opaca lisa, uma fosca (tecido, borracha, espuma), uma metálica e uma transparente (cor por vértice)
function compact(src) {
  const groups = new Map(), out = new THREE.Group(); src.updateMatrixWorld(true);
  src.traverse(o => {
    if (!o.isMesh) return; const m = o.material, clear = m.transparent && m.opacity < 1;
    const key = m.map ? m.uuid : clear ? 'clear' : m.metalness > 0.5 ? 'metal' : m.roughness >= 0.7 ? 'fosco' : 'solid';
    if (!groups.has(key)) groups.set(key, { m, key, geos: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count;
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', ...(m.map ? ['uv'] : [])].includes(a)) g.deleteAttribute(a);
    if (!m.map) { const c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c.set([m.color.r, m.color.g, m.color.b, clear ? m.opacity : 1], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); }
    groups.get(key).geos.push(g.applyMatrix4(o.matrixWorld));
  });
  for (const { m, key, geos } of groups.values()) {
    const material = m.map ? m : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: key === 'clear' ? 0.12 : key === 'metal' ? 0.25 : key === 'fosco' ? 0.92 : 0.42, metalness: key === 'metal' ? 1 : 0, transparent: key === 'clear', depthWrite: key !== 'clear', side: key === 'metal' ? THREE.FrontSide : THREE.DoubleSide });
    const mesh = new THREE.Mesh(mergeGeometries(geos), material); mesh.renderOrder = mesh.userData.order = key === 'clear' ? 3 : material.transparent ? 2 : 0; out.add(mesh);
  }
  return out;
}

function buildSafe() {                                     // OncoSafe encaixado no frasco; origem no fundo do frasco
  const label = () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.scale(2, 2);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#0a5fa8'; g.fillRect(0, 0, 1024, 120); g.fillStyle = '#c62828'; g.fillRect(0, 432, 1024, 80); g.textAlign = 'center'; g.font = '800 72px system-ui, sans-serif';
    for (const x of [256, 768]) { g.fillStyle = '#fff'; g.fillText('BMR', x, 86); g.fillStyle = '#12304a'; g.fillText('Frasco', x, 230); g.fillText('10 mL', x, 330); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const S = modelosOncoSafe(label), g = new THREE.Group(), vial = S.buildVial(), ad = S.buildAdapter();
  vial.userData.parts.liquid.scale.y = 0.034; ad.position.y = S.SEAT_Y; g.add(vial, ad);
  g.scale.setScalar(SAFE_K); return { model: g, balloon: ad.userData.parts.balao };
}
function buildKit() {                                      // OncoKit aberto: bandeja com os itens do jogo; origem no centro do fundo
  const K = modelosOncoKit(), g = new THREE.Group(), W = 0.42, D = 0.3, tray = K.mat(0xdfe9ee, { roughness: 0.3 }), t = 0.004;
  K.rbox(W, t, D, 0.0018, tray, 0, t / 2, 0, g); K.box(W - 0.014, 0.0006, D - 0.014, K.mat(0x7dbdb5, { roughness: 0.9 }), 0, t, 0, g);
  for (const s of [-1, 1]) { K.rbox(W, 0.026, 0.006, 0.0025, tray, 0, 0.013, s * (D / 2 - 0.003), g); K.rbox(0.006, 0.026, D, 0.0025, tray, s * (W / 2 - 0.003), 0.013, 0, g); }
  const at = (o, x, z, ry = 0) => { o.position.set(x, t, z); o.rotation.y = ry; g.add(o); };
  at(K.buildGloves(), -0.132, -0.082); at(K.buildDrapeFolded(), 0.008, -0.076); at(K.buildTiras(), 0.142, -0.1);
  at(K.buildSyringe(), -0.105, 0.02); at(K.buildNeedle(), -0.03, 0.062); at(K.buildClorex(), 0.07, 0.022); at(K.buildCavilon(), 0.09, 0.062); at(K.buildEtiqueta(), 0.15, -0.026); at(K.buildOncoSafe(), 0.17, 0.045);
  const lb = K.put(new THREE.PlaneGeometry(0.144, 0.036), K.mat(0xffffff, { map: K.kitTex, roughness: 0.6 }), 0, t + 0.0215, 0.121, g); lb.rotation.x = -Math.PI / 2 + 0.12;
  K.rbox(0.15, 0.02, 0.04, 0.003, K.mat(0xffffff), 0, t + 0.0095, 0.121, g).rotation.x = 0.12;
  return { model: compact(g) };
}

/** Peça de contorno arredondado (superelipse) subindo por um perfil [altura, recuo]; `flutes` abre caneluras verticais. Fechada em cima. */
function loft(w, d, profile, flutes = 0) {
  const N = flutes ? flutes * 8 : 72, E = 2 / 4.5, pos = [], nor = [], uv = [], ix = [];
  // contorno com passo igual ao longo do perímetro e a normal de cada ponto
  const contour = inset => {
    const M = 1440, raw = [], len = [0], P = a => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** E * (w / 2 - inset), Math.sign(s) * Math.abs(s) ** E * (d / 2 - inset)]; };
    for (let i = 0; i <= M; i++) { raw.push(P(i / M * Math.PI * 2)); if (i) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); }
    const at = u => { const L = ((u % 1) + 1) % 1 * len[M]; let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= L) lo = m; else hi = m; } const k = (L - len[lo]) / (len[hi] - len[lo] || 1); return [raw[lo][0] + (raw[hi][0] - raw[lo][0]) * k, raw[lo][1] + (raw[hi][1] - raw[lo][1]) * k]; };
    const dir = (p, q) => { const x = q[1] - p[1], z = p[0] - q[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    const pts = []; for (let i = 0; i < N; i++) { const u = i / N, p = at(u), n = dir(at(u - 0.004), at(u + 0.004)), cut = flutes ? 0.0055 * Math.abs(Math.sin(u * flutes * Math.PI)) ** 0.8 : 0; pts.push([p[0] - n[0] * cut, p[1] - n[1] * cut]); }
    return pts.map((p, i) => [...p, ...dir(pts[(i + N - 1) % N], pts[(i + 1) % N])]);
  };
  const rings = profile.map(([, inset]) => contour(inset)), vert = (p, y, nx, ny, nz) => { pos.push(p[0], y, p[1]); nor.push(nx, ny, nz); uv.push(p[0] / w + 0.5, p[1] / d + 0.5); };
  for (let r = 0; r < profile.length - 1; r++) {           // cada faixa tem as suas normais: quinas vivas entre as faixas
    const [y0, i0] = profile[r], [y1, i1] = profile[r + 1], l = Math.hypot(y1 - y0, i1 - i0) || 1, h = (y1 - y0) / l, v = (i1 - i0) / l, o = pos.length / 3;
    for (let i = 0; i <= N; i++) for (const [ring, y] of [[rings[r], y0], [rings[r + 1], y1]]) { const p = ring[i % N]; vert(p, y, p[2] * h, v, p[3] * h); }
    for (let i = 0; i < N; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const y = profile[profile.length - 1][0], o = pos.length / 3; for (const p of rings[rings.length - 1]) vert(p, y, 0, 1, 0); vert([0, 0], y, 0, 1, 0);
  for (let i = 0; i < N; i++) ix.push(o + N, o + (i + 1) % N, o + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const stoneTex = () => canvasTex(1024, 768, (g, w, h) => {   // pedra clara com veios suaves
  let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; g.fillStyle = '#f6f3ee'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, R = 90 + r() * 200, l = g.createRadialGradient(x, y, 0, x, y, R); l.addColorStop(0, 'rgba(196,190,182,.16)'); l.addColorStop(1, 'rgba(196,190,182,0)'); g.fillStyle = l; g.fillRect(x - R, y - R, R * 2, R * 2); }
  for (let i = 0; i < 9; i++) { let x = r() * w * 1.2 - w * 0.2, y = -20, a = 0.9 + r() * 0.4; const gold = i % 3 === 0; while (y < h + 20) { const nx = x + Math.cos(a) * 26, ny = y + Math.sin(a) * 26; g.strokeStyle = gold ? 'rgba(190,158,108,.42)' : 'rgba(128,132,138,.3)'; g.lineWidth = 0.8 + r() * (gold ? 2 : 3); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a = Math.min(1.45, Math.max(0.45, a + (r() - 0.5) * 0.5)); } }
});

/** Monta os pedestais e devolve o controle da exposição. `ui` traz o que a sala já tem (modelagem, painéis, textos, som). */
export function exposicao({ scene, env, targets, MENU, COL, FT, CALM, mat, rbox, cyl, canvasPanel, rr, wrap }) {
  const prods = {}, stone = mat(0xffffff, { map: stoneTex(), roughness: 0.2 });
  const haloTex = canvasTex(128, 128, g => { const l = g.createRadialGradient(64, 64, 14, 64, 64, 64); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.5, 'rgba(255,255,255,.35)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); });
  const defs = {
    safe: { x: -0.43, z: -0.86, ry: 0.32, build: buildSafe, box: [V(-0.055, 0, -0.055), V(0.115, 0.205, 0.055)], mid: V(0.02, 0.1, 0), dock: 0, flat: 0.5, fx: -0.17 },
    kit: { x: 0.43, z: -0.86, ry: -0.32, build: buildKit, box: [V(-0.21, 0, -0.15), V(0.21, 0.035, 0.15)], mid: V(0, 0.01, 0), dock: 0.42, flat: 0.85, fx: -0.27 },
  };
  for (const [id, d] of Object.entries(defs)) {
    // pedestal
    const stand = new THREE.Group(); stand.position.set(d.x, 0, d.z); stand.rotation.y = d.ry; env.add(stand);
    const navy = mat(0x12304c, { roughness: 0.38 }), gold = mat(0xd9c3a0, { metalness: 1, roughness: 0.24 }), light = new THREE.MeshBasicMaterial({ color: COL[id][2], toneMapped: false });
    const piece = (geo, m, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; stand.add(o); return o; };
    piece(loft(0.37, 0.29, [[0, 0.003], [0.003, 0], [0.019, 0], [0.022, 0.003]]), gold);                                   // base e rodapé de luz
    piece(loft(0.33, 0.25, [[0.032, 0], [0.4, 0.012], [TOP - 0.075, 0.004]], 36), navy);                                   // coluna canelada, de cintura fina
    piece(loft(0.35, 0.27, [[TOP - 0.075, 0.003], [TOP - 0.072, 0], [TOP - 0.063, 0], [TOP - 0.06, 0.003]]), gold);
    const glow = piece(mergeGeometries([loft(0.352, 0.272, [[0.022, 0], [0.027, 0]]), loft(0.42, 0.31, [[TOP - 0.06, 0.03], [TOP - 0.046, 0]])]), light, false);   // linhas de luz no rodapé e sob o tampo
    piece(loft(0.5, 0.385, [[TOP - 0.046, 0.008], [TOP - 0.042, 0.002], [TOP - 0.036, 0.002]]), gold);
    piece(loft(0.5, 0.385, [[TOP - 0.036, 0.004], [TOP - 0.033, 0], [TOP - 0.006, 0], [TOP - 0.0018, 0.0018], [TOP, 0.006]]), stone);   // tampo de pedra clara
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTex, color: COL[id][2], transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })); halo.position.y = 0.007; stand.add(halo);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ENCAIXE, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.position.y = TOP + 0.003; ring.visible = false; ring.renderOrder = 4; stand.add(ring);
    if (d.dock) {                                          // apoio inclinado da bandeja
      const w = rbox(0.34, 0.008, 0.22, 0.0035, gold, 0, TOP + 0.047, -0.02, stand); w.rotation.x = d.dock;
      const f = rbox(0.24, 0.085, 0.012, 0.004, navy, 0, TOP + 0.04, -0.085, stand); f.rotation.x = 0.12; rbox(0.3, 0.012, 0.014, 0.004, navy, 0, TOP + 0.006, 0.07, stand);
    } else { cyl(0.052, 0.056, 0.007, gold, 0, TOP + 0.0035, 0, stand, 48); cyl(0.047, 0.047, 0.005, navy, 0, TOP + 0.0095, 0, stand, 48); }
    const plate = new THREE.Group(); plate.position.set(0, TOP - 0.052, 0.222); plate.rotation.x = -0.5; stand.add(plate);
    rbox(0.352, 0.092, 0.008, 0.0035, gold, 0, 0, -0.0055, plate); rbox(0.14, 0.03, 0.07, 0.004, navy, 0, 0, -0.04, plate);
    const sign = canvasPanel(0.344, 0.084, 860, 210, plate, { transparent: true });
    // produto: a raiz fica na cena, em metros do mundo
    const root = new THREE.Group(), { model, balloon } = d.build(); root.add(model); scene.add(root);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...d.box[1].clone().sub(d.box[0]).addScalar(0.03).toArray()), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(d.box[0]).add(d.box[1]).multiplyScalar(0.5); root.add(hit);
    stand.updateMatrixWorld(true);
    const shine = new Set(); root.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.emissiveMap) shine.add(o.material); });   // o que clareia de leve quando a mão chega perto
    for (const m of shine) m.emissive.setHex(COL[id][2]);
    for (const m of shine) m.emissiveIntensity = 0;
    const p = prods[id] = { id, d, root, balloon, sign, glow, halo, ring, shine, cor: new THREE.Color(COL[id][2]), near: 0, ok: 0, fora: false, hover: false, hold: null, k: 1, from: new THREE.Matrix4(), bounds: new THREE.Box3(...d.box),
      home: new THREE.Matrix4().multiplyMatrices(stand.matrixWorld, new THREE.Matrix4().compose(V(0, TOP + (d.dock ? 0.055 : 0.012), d.dock ? -0.02 : 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(d.dock, 0, 0)), ONE)) };
    p.act = { prod: p, hover: on => { if (p.hover !== on) { p.hover = on; drawSign(p); } }, click: () => takeFlat(p) };
    for (const m of [hit, sign]) { m.userData.act = p.act; targets.push(m); }
    root.applyMatrix4(p.home);
  }
  function drawSign(p) {
    const g = p.sign.userData.g, W = 860, H = 210, on = p.hover || p.hold, l = g.createLinearGradient(0, 0, W, H); g.clearRect(0, 0, W, H); rr(g, 2, 2, W - 4, H - 4, 14);
    l.addColorStop(0, on ? COL[p.id][0] : '#14304a'); l.addColorStop(1, on ? COL[p.id][1] : '#0b1f33'); g.fillStyle = l; g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `800 82px ${FT}`; g.fillText(p.id === 'safe' ? 'OncoSafe' : 'OncoKit', W / 2, 90);
    g.fillStyle = on ? '#ffffff' : '#e4d2b4'; g.fillRect(W / 2 - 34, 114, 68, 4); g.font = `600 42px ${FT}`; g.fillText(MENU.t('takeIt'), W / 2, 172, W - 50); p.sign.userData.t.needsUpdate = true;
  }

  // cartão com o texto da fala, acima do produto que está na mão
  const card = canvasPanel(0.4, 0.27, 800, 540, scene, { transparent: true }); card.visible = false; card.renderOrder = 8;
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x0b2d4a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); dim.renderOrder = 1; dim.visible = false; scene.add(dim);   // na tela plana, escurece a sala atrás do produto
  let shown = null, flat = null;
  function drawCard() {
    if (!shown) return; const id = shown.id, g = card.userData.g, W = 800, H = 540; g.clearRect(0, 0, W, H); g.save(); rr(g, 0, 0, W, H, 34); g.clip(); g.fillStyle = '#fbfdfe'; g.fillRect(0, 0, W, H);
    const l = g.createLinearGradient(0, 0, W, 90); l.addColorStop(0, COL[id][0]); l.addColorStop(1, COL[id][1]); g.fillStyle = l; g.fillRect(0, 0, W, 104);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 60px ${FT}`; g.fillText(id === 'safe' ? 'OncoSafe' : 'OncoKit', 36, 73);
    if (id === 'safe') { g.textAlign = 'right'; g.font = `600 30px ${FT}`; g.fillText(MENU.t('scaled'), W - 36, 68); g.textAlign = 'left'; }
    g.fillStyle = '#29455e'; g.font = `500 34px ${FT}`; wrap(g, FALAS[id][MENU.lang], 36, 156, W - 72, 43);
    g.fillStyle = COL[id][0]; g.font = `700 29px ${FT}`; g.textAlign = 'center'; g.fillText(MENU.t(flat ? 'giveFlat' : 'giveVr'), W / 2, H - 26, W - 60); g.restore(); card.userData.t.needsUpdate = true;
  }

  // ---------- pegar e devolver ----------
  const _p = V(0, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _tp = V(0, 0, 0), _tq = new THREE.Quaternion(), _h = V(0, 0, 0);
  function start(p, hold) {
    p.root.updateMatrix(); p.from.copy(p.root.matrix); p.k = 0; const first = !p.hold; p.hold = hold; drawSign(p);
    if (first) { shown = p; card.visible = true; card.userData.jump = true; drawCard(); MENU.say('produto-' + p.id); }
  }
  /** frame: objeto da mão (controle ou punho); anchor: ponto de pega no mundo; canon: pose fixa para o frasco dentro do punho fechado */
  function take(p, pad, how, { frame, anchor, left, canon }, eye) {
    const rel = new THREE.Matrix4();
    if (canon && p.id === 'safe') {                        // mesmos eixos do jogo: +Y do frasco para o polegar, câmara para os dedos
      const y = V(0, 0, -1), x = V(0, -1, 0); rel.makeBasis(x, y, V(0, 0, 0).crossVectors(x, y)); rel.setPosition(V(0, 0, 0).addScaledVector(y, -0.045).add(V(left ? 0.004 : -0.004, -0.012, 0)));
    } else {                                               // de frente para quem pegou; a partir daí gira junto com a mão
      const yaw = Math.atan2(eye.x - anchor.x, eye.z - anchor.z), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.id === 'kit' ? 0.6 : 0, yaw, 0, 'YXZ'));
      const at = p.id === 'kit' ? V(left ? -0.2 : 0.2, 0.012, 0.07) : V(0, 0.045, 0); frame.updateWorldMatrix(true, false);
      rel.copy(frame.matrixWorld).invert().multiply(_m.compose(anchor.clone().sub(at.applyQuaternion(q)), q, ONE));
    }
    if (pad.prod && pad.prod !== p) drop(pad.prod); if (p.hold?.pad) p.hold.pad.prod = null;
    flat = null; pad.prod = p; start(p, { pad, how, frame, rel });
  }
  function takeFlat(p) { if (flat && flat !== p) drop(flat); flat = p; start(p, { flat: true, yaw: p.id === 'safe' ? -0.35 : 0, pitch: p.id === 'kit' ? 0.85 : 0.12 }); }
  function drop(p, now) {
    if (!p.hold) return; if (p.hold.pad) p.hold.pad.prod = null; if (flat === p) flat = null; p.root.updateMatrix(); p.from.copy(p.root.matrix); p.hold = null; p.k = now ? 1 : 0; drawSign(p);
    if (shown === p) { shown = Object.values(prods).find(q => q.hold) || null; card.visible = !!shown; drawCard(); }
  }
  const dropAll = now => { for (const p of Object.values(prods)) drop(p, now); };
  /** produto encostado na mão (ponto no mundo), ou null */
  function near(point, reach = 0.05) { let best = null, bd = reach; for (const p of Object.values(prods)) { p.root.updateMatrixWorld(true); const d = p.bounds.distanceToPoint(p.root.worldToLocal(_p.copy(point))); if (d < bd) { bd = d; best = p; } } return best; }

  function update(t, dt, camera, vr, tall) {
    camera.getWorldPosition(_h); camera.getWorldQuaternion(_q); const cq = _q.clone();
    for (const p of Object.values(prods)) {
      const h = p.hold; if (h?.pad) { h.frame.updateWorldMatrix(true, false); _m.multiplyMatrices(h.frame.matrixWorld, h.rel); }
      else if (h) { _tq.setFromEuler(_e.set(h.pitch, h.yaw, 0, 'XYZ')); _tp.set(tall ? 0 : p.d.fx, tall ? -0.28 * p.d.flat : 0, -p.d.flat).sub(p.d.mid.clone().applyQuaternion(_tq)).applyQuaternion(cq).add(_h); _m.compose(_tp, _tq.premultiply(cq), ONE); _e.order = 'YXZ'; }
      else _m.copy(p.home);
      _m.decompose(_tp, _tq, _s); p.k = Math.min(1, p.k + dt / FLY);
      if (p.k < 1) { const e = 1 - (1 - p.k) ** 3, q0 = new THREE.Quaternion(), p0 = V(0, 0, 0); p.from.decompose(p0, q0, _s); _tp.lerpVectors(p0, _tp, e); _tq.slerpQuaternions(q0, _tq, e); }
      p.root.position.copy(_tp); p.root.quaternion.copy(_tq); p.root.scale.setScalar(1 + (!h && p.hover ? 0.05 : 0));
      if (h) p.fora = true; else if (p.fora && p.k >= 1) { p.fora = false; p.ok = OK_T; }   // voltou ao pedestal: anel e luzes verdes, como no encaixe dos jogos
      const to = !h && p.hover ? 1 : 0;
      if (p.near !== to || p.ok > 0) {                     // só mexe nos materiais enquanto algo muda
        p.near += (to - p.near) * Math.min(1, dt * 10); if (Math.abs(p.near - to) < 0.01) p.near = to;
        p.ok = Math.max(0, p.ok - dt); const g = Math.sin(Math.PI * p.ok / OK_T);
        for (const m of p.shine) m.emissiveIntensity = 0.16 * p.near;
        p.glow.material.color.copy(p.cor).lerp(BRANCO, 0.45 * p.near).lerp(VERDE, g); p.halo.material.color.copy(p.cor).lerp(VERDE, g); p.halo.material.opacity = 0.4 + 0.3 * Math.max(p.near, g);
        p.ring.visible = p.ok > 0; p.ring.material.opacity = 0.9 * g; p.ring.scale.setScalar((p.d.dock ? 0.24 : 0.1) + 0.09 * (1 - p.ok / OK_T));   // a bandeja é larga: o anel sai por fora dela
      }
      const back = !!flat && p !== flat; if (p.back !== back) { p.back = back; p.root.traverse(o => { o.userData.order ??= o.renderOrder; o.renderOrder = back ? 0 : o.userData.order; }); }   // fica atrás do escurecimento
      if (p.balloon) { const b = CALM ? 0.8 : 0.62 + 0.3 * Math.sin(t * 1.5) * (h ? 1 : 0.25); p.balloon.scale.set(0.22 + 0.9 * b, 0.82 + 0.18 * b, 0.82 + 0.18 * b); }
    }
    const o = dim.material; o.opacity += ((flat ? 0.6 : 0) - o.opacity) * Math.min(1, dt * 9); dim.visible = !vr && o.opacity > 0.01; if (dim.visible) { dim.position.set(0, 0, -1.15).applyQuaternion(cq).add(_h); dim.quaternion.copy(cq); }
    if (!shown) return;
    if (flat) { _tp.set(tall ? 0 : 0.19, tall ? 0.13 : 0, -0.62).applyQuaternion(cq).add(_h); card.position.copy(_tp); card.quaternion.copy(cq); }
    else {                                                 // acima do que o jogador vê do produto e da mão, em qualquer altura e inclinação
      _m.compose(shown.root.position, shown.root.quaternion, ONE); let rise = -9, far = 0;
      const see = up => { const d = Math.max(0.12, Math.hypot(_p.x - _h.x, _p.z - _h.z)); rise = Math.max(rise, (_p.y + up - _h.y) / d); far = Math.max(far, d); };
      shown.hold.frame.getWorldPosition(_p); see(0.07);
      for (let i = 0; i < 8; i++) { _p.set(shown.d.box[i & 1].x, shown.d.box[i >> 1 & 1].y, shown.d.box[i >> 2].z).applyMatrix4(_m); see(0); }
      _tp.copy(shown.d.mid).applyMatrix4(_m); const k = far / Math.max(0.12, Math.hypot(_tp.x - _h.x, _tp.z - _h.z)); _tp.x = _h.x + (_tp.x - _h.x) * k; _tp.z = _h.z + (_tp.z - _h.z) * k;
      _tp.y = _h.y + far * Math.tan(Math.min(0.7, Math.atan(rise) + CARD_GAP + Math.atan(0.135 / (far * Math.hypot(1, rise))))); if (card.userData.jump) card.position.copy(_tp); else card.position.lerp(_tp, Math.min(1, dt * 8)); card.lookAt(_h); }
    card.userData.jump = false;
  }
  return { prods, take, takeFlat, drop, dropAll, near, update, get flat() { return flat; },
    spin(dx, dy) { const h = flat.hold; h.yaw += dx * 0.009; h.pitch = THREE.MathUtils.clamp(h.pitch + dy * 0.009, -1.4, 1.5); },
    redraw() { for (const p of Object.values(prods)) drawSign(p); drawCard(); },
    show(on) { for (const p of Object.values(prods)) p.root.visible = on; },
    blocks: (x, z, fromX, fromZ) => Object.values(defs).some(d => { const a = Math.hypot(x - d.x, z - d.z); return a < 0.36 && a < Math.hypot(fromX - d.x, fromZ - d.z); }) };
}
