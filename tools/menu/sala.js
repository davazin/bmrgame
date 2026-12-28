// Sala clínica do menu BMR VR Games: ambiente 3D (fundo do index.html) e menu dentro do VR.
// O index.html carrega o resultado (sala/sala.js) sob demanda; se falhar, o menu 2D continua funcionando sozinho.
// Gerar de novo:  cd tools && npm install && npm run sala
import * as THREE from 'three';
import { MaoLuva } from './mao-luva.js';
import { exposicao } from './produtos.js';
import { janela } from './janela.js';
import { centroCirurgico } from './centro-cirurgico.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const MENU = window.MENU;                                  // textos, sons e carregamento dos jogos (index.html)
const BASE = new URL('.', import.meta.url).href;
const FT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const QUEST = /OculusBrowser|Quest/i.test(navigator.userAgent);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROOM = { minX: -3.3, maxX: 3.3, minZ: -2.1, maxZ: 3.9, H: 2.9 };
const HOME = new THREE.Vector3(0, 0, 0.45);                // onde o jogador começa, de frente para as telas

// ---------- renderer / cena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
const RATIO = QUEST ? 1 : /Mobi|Android/i.test(navigator.userAgent) ? Math.min(devicePixelRatio, 2) : Math.min(Math.max(devicePixelRatio, 1.5), 2);   // no computador desenha com 1,5x ou mais: textos nítidos
renderer.setPixelRatio(RATIO);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                     // nada na sala se move: a sombra é calculada uma vez
// [LUZ] ajustes num lugar só, com os mesmos nomes dos jogos; a sala do menu é mais quente que as deles de propósito.
// Escuro demais: suba "exposicao". Branco estourado: baixe "exposicao" ou "trabalho". Sombra preta: suba "ceu".
const LUZ = {
  exposicao: 1.2,        // brilho geral da imagem
  sol: 2.1,              // sol da manhã pela janela, a única luz com sombra
  ceu: 1.0,              // luz difusa da sala
  trabalho: 0.9,         // luz quente sobre os pedestais
  reflexo: 0.6, reflexoMetal: 1.3,   // reflexo da sala nos plásticos e tecidos · nos metais
};
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LUZ.exposicao;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(/Quest 3/i.test(navigator.userAgent) ? 1.4 : 1.25);   // acima dos jogos: a sala é mais leve e tem mais texto
renderer.xr.setFoveation(0);                               // nítido até as bordas; sobe sozinho se faltar FPS (ver tuneFoveation)
renderer.domElement.id = 'sala';
THREE.Texture.DEFAULT_ANISOTROPY = 16;
// [NITIDEZ] antisserrilhado especular, a mesma conta dos jogos: onde a normal muda rápido na tela a rugosidade sobe, e metais e bordas finas param de "faiscar"
THREE.ShaderLib.physical.fragmentShader = THREE.ShaderLib.physical.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 du = dFdx( normal ), dv = dFdy( normal ); float k2 = min( 0.3 * ( dot( du, du ) + dot( dv, dv ) ), 0.2 );
    float a = roughnessFactor * roughnessFactor; roughnessFactor = sqrt( sqrt( clamp( a * a + k2, 0.0, 1.0 ) ) ); }`);

const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe8ecef);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const rig = new THREE.Group(); scene.add(rig);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 40);
camera.rotation.order = 'YXZ'; rig.add(camera);
const hemi = new THREE.HemisphereLight(0xfff1e2, 0xdcc6b2, LUZ.ceu); scene.add(hemi);
const SUN_IN = new THREE.Vector3(-1.7, -1.6, -0.75).normalize();   // direção em que a luz do sol anda: entra pela janela da direita
const sun = new THREE.DirectionalLight(0xffe0c0, LUZ.sol);
sun.target.position.set(0, 0.6, (ROOM.minZ + ROOM.maxZ) / 2); sun.position.copy(sun.target.position).addScaledVector(SUN_IN, -6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 4, bottom: -4, near: 0.1, far: 12 });
const foco = new THREE.SpotLight(0xffe6c4, LUZ.trabalho, 3.4, 0.62, 0.85, 1);   // destaca os produtos em exposição, sem sombra própria
foco.position.set(0, 2.75, -0.2); foco.target.position.set(0, 0.8, -0.86); scene.add(foco, foco.target);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012; sun.shadow.radius = 4;
scene.add(sun, sun.target);
const env = new THREE.Group(); scene.add(env);

// ---------- utilitários de modelagem (mesmos dos jogos) ----------
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const metal = () => mat(0xd5dadd, { metalness: 1, roughness: 0.22 });
const M = c => typeof c === 'number' ? mat(c) : c;
function put(geo, c, x = 0, y = 0, z = 0, p = env) { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
const box = (w, h, d, c, x, y, z, p) => put(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
const rbox = (w, h, d, r, c, x, y, z, p) => put(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), c, x, y, z, p);
const cyl = (r0, r1, h, c, x, y, z, p, seg = 20) => put(new THREE.CylinderGeometry(r0, r1, h, seg), c, x, y, z, p);
const tube = (pts, r, c, p) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), 32, r, 8, false), c, 0, 0, 0, p);
const plane = (w, h, map, x, y, z, ry = 0, o = {}, p = env) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, ...o })); m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m; };
function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function tex(w, h, draw, rep, ss = 1) {                    // [NITIDEZ] ss = quantas vezes mais pixels, com o mesmo desenho (só nas texturas de texto)
  const c = document.createElement('canvas'); c.width = w * ss; c.height = h * ss; const g = c.getContext('2d'); if (ss !== 1) g.scale(ss, ss); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}

// ---------- sala: piso vinílico, paredes, forro, faixa azul BMR, janela e porta ----------
let vidraca;                                               // janela viva (janela.js)
{
  const { minX, maxX, minZ, maxZ, H } = ROOM, W = maxX - minX, D = maxZ - minZ, cz = (minZ + maxZ) / 2;
  const floorTex = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#ddd5c6'; g.fillRect(0, 0, w, h);
    const r = seeded(7), chips = ['rgba(120,118,104,.26)', 'rgba(160,156,140,.3)', 'rgba(255,255,255,.45)', 'rgba(90,110,104,.2)', 'rgba(186,182,170,.35)'];
    for (let i = 0; i < 6000; i++) { g.fillStyle = chips[Math.floor(r() * 5)]; const s = 1.2 + r() * r() * 4; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(120,124,118,.5)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
  }, [W / 2, D / 2]);
  const fl = put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), mat(0xffffff, { map: floorTex, roughness: 0.42 }), 0, 0, cz); fl.castShadow = false;
  const ceilTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#f3f4f5'; g.fillRect(0, 0, w, h); const r = seeded(3); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 900; i++) g.fillRect(r() * w, r() * h, 1.5, 1.5); g.strokeStyle = '#c9ced3'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, [W / 0.6, D / 0.6]);
  const ce = put(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), mat(0xffffff, { map: ceilTex, roughness: 1, emissive: 0xffffff, emissiveMap: ceilTex, emissiveIntensity: 0.45 }), 0, H, cz); ce.castShadow = false;
  const wallM = mat(0xf7efe2, { roughness: 0.92 });
  const wall = (w, x, z, ry) => { const m = put(new THREE.PlaneGeometry(w, H), wallM, x, H / 2, z); m.rotation.y = ry; m.castShadow = false; };
  wall(W, 0, minZ, 0); wall(W, 0, maxZ, Math.PI); wall(D, minX, cz, Math.PI / 2); wall(D, maxX, cz, -Math.PI / 2);
  const skirt = mat(0x7f8992, { roughness: 0.6 }), band = mat(0x005b9a, { roughness: 0.5 });
  for (const [h, y, m] of [[0.1, 0.05, skirt], [0.08, 1.06, band]]) {
    box(W, h, 0.015, m, 0, y, minZ + 0.0075); box(W, h, 0.015, m, 0, y, maxZ - 0.0075);
    box(0.015, h, D, m, minX + 0.0075, y, cz); box(0.015, h, D, m, maxX - 0.0075, y, cz);
  }
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff6e8, toneMapped: false });
  for (const x of [-2.1, 0, 2.1]) for (const z of [-0.9, 1.0, 3.0]) { rbox(1.22, 0.03, 0.62, 0.01, mat(0xdfe3e6), x, H - 0.015, z).castShadow = false; box(1.16, 0.006, 0.56, lampM, x, H - 0.032, z).castShadow = false; }
  // painel ripado de madeira atrás das telas
  const wood = tex(512, 512, (g, w, h) => { const r = seeded(31); for (let i = 0; i < 8; i++) { const x = i * 64; g.fillStyle = `hsl(${29 + r() * 4},${40 + r() * 8}%,${60 + r() * 7}%)`; g.fillRect(x, 0, 64, h); for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(110,68,30,${0.04 + r() * 0.09})`; g.fillRect(x + r() * 62, 0, 0.6 + r() * 1.6, h); } g.fillStyle = 'rgba(60,34,14,.55)'; g.fillRect(x, 0, 5, h); } }, [6, 1]);
  put(new THREE.PlaneGeometry(3.3, 1.08), mat(0xffffff, { map: wood, roughness: 0.62 }), 0, 1.64, minZ + 0.02).castShadow = false; box(3.34, 0.03, 0.04, mat(0xb98a57), 0, 2.19, minZ + 0.02);
  // janela da direita, com vista da cidade
  const sky = tex(768, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8ec5ea'); s.addColorStop(1, '#eaf5fb'); g.fillStyle = s; g.fillRect(0, 0, w, h); const r = seeded(9);
    g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(r() * w, 50 + r() * 130, 60 + r() * 60, 15, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 16; i++) { const bw = 36 + r() * 46, bh = 90 + r() * 210, x = i * 50 - 14; g.fillStyle = `hsl(203,12%,${64 + r() * 16}%)`; g.fillRect(x, h - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,.4)'; for (let y = h - bh + 10; y < h - 30; y += 16) for (let k = 6; k < bw - 8; k += 12) g.fillRect(x + k, y, 6, 8); }
    g.fillStyle = '#7fae78'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(i * 32, h - 4, 22 + r() * 14, 0, 7); g.fill(); } });
  const wz = -0.35;
  vidraca = janela({ scene, env, parede: maxX, x: maxX - 0.02, y: 1.72, z: wz, w: 1.7, h: 1.05, sol: SUN_IN, CALM, seeded, tex, metal, cyl });
  const fr = mat(0xf8f8f8, { roughness: 0.35 });
  for (const [h, d, y, z] of [[0.06, 1.82, 2.27, 0], [0.06, 1.82, 1.17, 0], [1.1, 0.06, 1.72, -0.88], [1.1, 0.06, 1.72, 0.88], [1.05, 0.035, 1.72, 0]]) rbox(0.06, h, d, 0.01, fr, maxX - 0.04, y, wz + z);
  rbox(0.16, 0.03, 1.9, 0.01, fr, maxX - 0.08, 1.14, wz);
  // porta (atrás do jogador)
  rbox(1.0, 2.12, 0.05, 0.01, mat(0xc9d1d7, { roughness: 0.5 }), 1.7, 1.06, maxZ - 0.03); rbox(1.12, 0.07, 0.07, 0.01, fr, 1.7, 2.15, maxZ - 0.03);
  for (const x of [1.17, 2.23]) rbox(0.07, 2.18, 0.07, 0.01, fr, x, 1.09, maxZ - 0.03);
  plane(0.3, 0.45, tex(8, 64, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#eaf3f7'); s.addColorStop(1, '#b9cbd4'); g.fillStyle = s; g.fillRect(0, 0, w, h); }), 1.7, 1.55, maxZ - 0.056, Math.PI);   // visor jateado rbox(0.13, 0.022, 0.03, 0.008, metal(), 1.32, 1.03, maxZ - 0.085);
}

// ---------- marca BMR ----------
new THREE.TextureLoader().load(MENU.logo, t => {
  t.colorSpace = THREE.SRGBColorSpace; const k = t.image.height / t.image.width;
  plane(1.75, 1.75 * k, t, 0, 2.58, ROOM.minZ + 0.012, 0, { transparent: true });
  const w = tex(800, Math.round(800 * k), (g, W, H) => { g.drawImage(t.image, 0, 0, W, H); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); });
  const e = 0.018, X = ROOM.maxX - e, Z = ROOM.maxZ - e, h = 0.056;
  for (const [x, z, r] of [[-2.6, ROOM.minZ + e, 0], [2.6, ROOM.minZ + e, 0], [-X, -0.3, Math.PI / 2], [-X, 2.1, Math.PI / 2], [X, 1.2, -Math.PI / 2], [-2.4, Z, Math.PI], [0.4, Z, Math.PI]])
    plane(h / k, h, w, x, 1.06, z, r, { transparent: true });
});

// ---------- balcão central, monitor, soro, cortina, quadros e planta ----------
const deskTop = 0.86;
{
  const white = mat(0xf4f7f8, { roughness: 0.4 }), blue = mat(0x005b9a, { roughness: 0.4 }), z = ROOM.minZ + 0.3;
  rbox(2.9, deskTop - 0.13, 0.5, 0.02, white, 0, (deskTop - 0.04 - 0.09) / 2 + 0.09, z); box(2.8, 0.09, 0.42, mat(0x39444d), 0, 0.045, z);
  rbox(3.0, 0.04, 0.58, 0.012, mat(0x2d363d, { roughness: 0.3 }), 0, deskTop - 0.02, z + 0.02);
  for (let i = 0; i < 5; i++) { const x = -1.16 + i * 0.58; rbox(0.555, 0.6, 0.015, 0.006, mat(0xfdf8ef, { roughness: 0.4 }), x, 0.47, z + 0.255); rbox(0.2, 0.014, 0.02, 0.006, metal(), x, 0.7, z + 0.272); }
  // álcool gel, caixa de luvas e prontuário sobre o balcão
  const g = new THREE.Group(); g.position.set(-1.3, deskTop, z + 0.05); env.add(g);
  cyl(0.036, 0.036, 0.15, mat(0xcfe8f2, { roughness: 0.15 }), 0, 0.075, 0, g); cyl(0.014, 0.014, 0.05, blue, 0, 0.17, 0, g); rbox(0.075, 0.014, 0.022, 0.005, blue, 0.02, 0.2, 0, g);
  plane(0.055, 0.06, tex(128, 140, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f6b74'; c.font = `800 34px ${FT}`; c.fillText('Álcool', 10, 54); c.fillText('70%', 10, 100); }, null, 2), 0, 0.08, 0.037, 0, {}, g);
  const lx = tex(256, 128, (c, w, h) => { c.fillStyle = '#e8f1fb'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f6fd0'; c.fillRect(0, 0, w, 34); c.font = `800 38px ${FT}`; c.fillText('LUVAS', 16, 82); c.font = `600 22px ${FT}`; c.fillText('nitrílica · 100 un.', 16, 112); }, null, 3);
  rbox(0.24, 0.12, 0.13, 0.006, mat(0xe8f1fb), 1.28, deskTop + 0.06, z + 0.02); plane(0.235, 0.115, lx, 1.28, deskTop + 0.06, z + 0.0865); rbox(0.09, 0.03, 0.05, 0.014, mat(0x5b8fe3), 1.28, deskTop + 0.13, z + 0.02);
}
// monitor multiparamétrico na parede, à cabeceira do leito
const mon = document.createElement('canvas'); mon.width = 512; mon.height = 320; const mg = mon.getContext('2d');
const monTex = new THREE.CanvasTexture(mon); monTex.colorSpace = THREE.SRGBColorSpace;
{
  rbox(0.62, 0.42, 0.05, 0.02, mat(0x20262b, { roughness: 0.4 }), 2.72, 1.75, ROOM.minZ + 0.13); box(0.08, 0.1, 0.1, metal(), 2.72, 1.75, ROOM.minZ + 0.05);
  plane(0.57, 0.356, monTex, 2.72, 1.755, ROOM.minZ + 0.157);
  // régua de gases
  rbox(1.1, 0.16, 0.05, 0.02, mat(0xe9eef0, { roughness: 0.4 }), 2.6, 1.3, ROOM.minZ + 0.03);
  [0x2e7d32, 0xfafafa, 0xfdd835].forEach((c, i) => { cyl(0.022, 0.022, 0.03, c, 2.34 + i * 0.14, 1.3, ROOM.minZ + 0.065).rotation.x = Math.PI / 2; });
  for (let i = 0; i < 3; i++) rbox(0.07, 0.1, 0.02, 0.008, 0xffffff, 2.78 + i * 0.1, 1.3, ROOM.minZ + 0.06);
  // suporte de soro com bolsa
  const sx = 2.0, sz = -1.5, m = metal(); cyl(0.012, 0.012, 1.95, m, sx, 1.02, sz);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; tube([[sx, 0.09, sz], [sx + Math.cos(a) * 0.15, 0.075, sz + Math.sin(a) * 0.15], [sx + Math.cos(a) * 0.27, 0.06, sz + Math.sin(a) * 0.27]], 0.011, m); cyl(0.025, 0.025, 0.02, 0x37474f, sx + Math.cos(a) * 0.27, 0.027, sz + Math.sin(a) * 0.27).rotation.z = Math.PI / 2; }
  tube([[sx - 0.13, 1.96, sz], [sx - 0.1, 1.93, sz], [sx, 1.99, sz], [sx + 0.1, 1.93, sz], [sx + 0.13, 1.96, sz]], 0.006, m);
  const bag = tex(256, 384, (g, w, h) => { g.fillStyle = 'rgba(226,240,248,1)'; g.fillRect(0, 0, w, h); g.fillStyle = '#08467d'; g.font = `800 40px ${FT}`; g.fillText('SF 0,9%', 40, 110); g.font = `600 28px ${FT}`; g.fillText('500 mL', 40, 156); for (let i = 0; i < 9; i++) g.fillRect(200, 90 + i * 26, i % 2 ? 18 : 32, 3); }, null, 2);
  rbox(0.13, 0.2, 0.035, 0.016, mat(0xe2f0f8, { roughness: 0.15 }), sx + 0.1, 1.8, sz); plane(0.12, 0.18, bag, sx + 0.1, 1.8, sz + 0.0185);
  tube([[sx + 0.1, 1.7, sz], [sx + 0.12, 1.4, sz + 0.02], [sx + 0.2, 1.0, sz + 0.1], [sx + 0.42, 0.88, sz + 0.25]], 0.0035, mat(0xf1f8fc, { roughness: 0.2 }));
  // cortina recolhida
  const cg = new THREE.PlaneGeometry(0.5, 2.35, 48, 1), p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 75) * 0.045); cg.computeVertexNormals();
  put(cg, mat(0x9fd3cf, { side: THREE.DoubleSide, roughness: 0.95 }), 2.0, 1.36, ROOM.minZ + 0.12); box(1.5, 0.03, 0.03, metal(), 2.53, 2.55, ROOM.minZ + 0.12);
}
{ // quadros nas paredes, relógio e planta
  const poster = (title, col, lines) => tex(420, 600, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 110); g.fillStyle = '#fff'; g.font = `800 36px ${FT}`; title.forEach((t, i) => g.fillText(t, 24, 48 + i * 42));
    lines.forEach((t, i) => { const y = 168 + i * 82; g.fillStyle = col; g.beginPath(); g.arc(50, y, 25, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 28px ${FT}`; g.textAlign = 'center'; g.fillText(i + 1, 50, y + 10); g.textAlign = 'left'; g.fillStyle = '#23404f'; g.font = `600 25px ${FT}`; g.fillText(t, 90, y + 9, w - 105); }); }, null, 2);
  const L = ROOM.minX + 0.03, ph = poster(['Higiene das mãos', '5 momentos'], '#0a7f74', ['Antes de tocar o paciente', 'Antes do procedimento', 'Após risco de fluidos', 'Após tocar o paciente', 'Após tocar o ambiente']);
  const fr = mat(0xdfe5e8, { roughness: 0.4 });
  rbox(0.02, 0.76, 0.54, 0.006, fr, -L + 0.012, 1.72, 1.95); plane(0.5, 0.715, ph, -L, 1.72, 1.95, -Math.PI / 2);
  const uv = poster(['Quimioterápicos', 'manipulação segura'], '#0a5fa8', ['Paramentação completa', 'Capela ligada e limpa', 'Sistema fechado', 'Descarte identificado', 'Registro do preparo']);
  rbox(0.54, 0.76, 0.02, 0.006, fr, -0.65, 1.75, ROOM.maxZ - 0.012); plane(0.5, 0.715, uv, -0.65, 1.75, ROOM.maxZ - 0.026, Math.PI);
  // relógio com a hora real
  const face = tex(256, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#0b2d4a'; for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillRect(-1.5, -112, i % 5 ? 2 : 5, i % 5 ? 7 : 18); g.restore(); } }, null, 2);
  const c = new THREE.Group(); c.position.set(L, 2.3, 0.35); c.rotation.y = Math.PI / 2; env.add(c); c.userData.noBatch = true;
  put(new THREE.TorusGeometry(0.155, 0.014, 10, 40), mat(0x005b9a), 0, 0, 0, c); put(new THREE.CircleGeometry(0.152, 40), new THREE.MeshBasicMaterial({ map: face }), 0, 0, 0, c);
  const hand = (w, l, col, z) => { const h = put(new THREE.BoxGeometry(w, l, 0.003).translate(0, l / 2 - 0.012, 0), col, 0, 0, z, c); h.castShadow = false; return h; };
  c.userData.h = hand(0.01, 0.085, 0x0b2d4a, 0.004); c.userData.m = hand(0.007, 0.125, 0x0b2d4a, 0.008); c.userData.s = hand(0.003, 0.13, 0xc62828, 0.012); scene.userData.clock = c.userData;
  const px = 2.95, pz = ROOM.maxZ - 0.35; cyl(0.17, 0.13, 0.36, mat(0xcfc7bd, { roughness: 0.8 }), px, 0.18, pz); cyl(0.155, 0.155, 0.02, 0x4a3828, px, 0.355, pz);
  const r = seeded(21), leaf = mat(0x3f8b4a, { side: THREE.DoubleSide, roughness: 0.7 });
  for (let i = 0; i < 20; i++) { const g = new THREE.PlaneGeometry(0.075, 0.75, 2, 8).translate(0, 0.375, 0), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const u = q.getY(k) / 0.75; q.setX(k, q.getX(k) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1))); q.setZ(k, u * u * 0.3); } g.computeVertexNormals();
    const l = put(g, leaf, px, 0.35, pz); l.rotation.set(0.1 + r() * 0.35, r() * 6.28, 0, 'YXZ'); l.scale.setScalar(0.65 + r() * 0.45); }
}
function drawMonitor(t) {
  mg.fillStyle = '#04090c'; mg.fillRect(0, 0, 512, 320); mg.fillStyle = '#0d2733'; mg.fillRect(0, 0, 512, 30); mg.fillStyle = '#d7ecf3'; mg.font = `700 17px ${FT}`; mg.textAlign = 'left'; mg.fillText('BMR · Treinamento', 10, 21);
  const ecg = s => { const p = ((s % 1) + 1) % 1; return p < 0.08 ? Math.sin(p / 0.08 * Math.PI) * 0.13 : p < 0.12 ? 0 : p < 0.14 ? -0.4 : p < 0.16 ? 1 : p < 0.18 ? -0.3 : p < 0.3 ? 0 : p < 0.42 ? Math.sin((p - 0.3) / 0.12 * Math.PI) * 0.22 : 0; };
  const pl = s => { const p = (((s - 0.2) % 1) + 1) % 1; return Math.exp(-(((p - 0.16) / 0.08) ** 2)) + 0.32 * Math.exp(-(((p - 0.42) / 0.09) ** 2)); }, rs = s => 0.5 + 0.5 * Math.sin(s * 1.46), cur = (t * 70) % 352;
  for (const [y0, a, f, col] of [[116, 52, s => ecg(s / 0.789), '#39ff88'], [196, 34, s => pl(s / 0.789), '#4fd1ff'], [284, 36, rs, '#ffe36e']]) { mg.strokeStyle = col; mg.lineWidth = 2.4; mg.beginPath(); let pen = false;
    for (let x = 0; x < 352; x += 2) { const back = ((cur - x) % 352 + 352) % 352; if (back < 14 || back > 349) { pen = false; if (back < 14) continue; } const y = y0 - f(t - back / 70) * a; pen ? mg.lineTo(6 + x, y) : mg.moveTo(6 + x, y); pen = true; } mg.stroke(); }
  mg.textAlign = 'right'; for (const [v, y, col] of [['76', 100, '#39ff88'], ['98', 184, '#4fd1ff'], ['14', 268, '#ffe36e']]) { mg.fillStyle = col; mg.font = `800 62px ${FT}`; mg.fillText(v, 500, y); }
  monTex.needsUpdate = true;
}

// ---------- estações dos treinamentos: capela (OncoSafe), leito (OncoKit) e centro cirúrgico (EZmesh Sling) ----------
const loader = new GLTFLoader();
const glb = n => loader.loadAsync(BASE + n + '.glb').then(g => { g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; m.envMapIntensity = 0.85; if (m.emissiveMap) { m.emissiveMap = null; m.emissive.setHex(0); } } }); return g.scene; });
function placeProp(m, x, z, h, ry) {
  const b = new THREE.Box3().setFromObject(m), k = h / (b.max.y - b.min.y), o = new THREE.Group(); o.userData.noBatch = true;
  m.scale.multiplyScalar(k); m.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k); o.add(m); o.position.set(x, 0, z); o.rotation.y = ry; env.add(o); return o;
}
const stations = { safe: new THREE.Group(), kit: new THREE.Group(), sling: new THREE.Group() };
stations.safe.position.set(-2.12, 0, -0.74); stations.safe.rotation.y = 0.85; stations.kit.position.set(2.68, 0, -0.62); stations.sling.position.set(-2.25, 0, 1.65);
for (const s of Object.values(stations)) { s.userData.noBatch = true; env.add(s); }
const jobs = [
  glb('capela').then(m => {
    m.traverse(o => { if (!o.isMesh) return; const n = o.material.name, P = { inox: [0.9, 0.25], inox_int: [0.9, 0.25], estrutura: [0.9, 0.3], pintura: [0, 0.55], preto: [0, 0.6], verde: [0, 0.5] }[n]; if (P) [o.material.metalness, o.material.roughness] = P; if (n === 'vidro') { o.material.depthWrite = false; o.renderOrder = 2; o.castShadow = false; } });
    stations.safe.add(m);
    new THREE.TextureLoader().load(MENU.logo, t => { t.colorSpace = THREE.SRGBColorSpace; plane(1.05, 1.05 * t.image.height / t.image.width, t, -0.1, 1.74, -0.004, 0, { transparent: true }, stations.safe); });
  }),
  glb('leito').then(m => { stations.kit.add(m); }),
  glb('armario').then(m => placeProp(m, -2.35, ROOM.maxZ - 0.3, 0.92, Math.PI)),
  glb('poltrona').then(m => { placeProp(m, -1.2, ROOM.maxZ - 0.5, 1.1, Math.PI); const c = m.clone(); c.scale.setScalar(1); c.position.set(0, 0, 0); placeProp(c, -0.1, ROOM.maxZ - 0.5, 1.1, Math.PI); }),
];
{ // frascos, bolsa e bandeja na capela
  const g = new THREE.Group(); g.position.set(0, 0.579, -0.32); stations.safe.add(g); const blue = mat(0x1e6fc0, { roughness: 0.45 });
  rbox(0.34, 0.02, 0.24, 0.006, blue, 0.28, 0.01, 0, g); for (const [w, d, x, z] of [[0.34, 0.01, 0.28, 0.115], [0.34, 0.01, 0.28, -0.115], [0.01, 0.24, 0.115, 0], [0.01, 0.24, 0.445, 0]]) rbox(w, 0.045, d, 0.003, blue, x, 0.0225, z, g);
  for (const [x, z] of [[0.2, 0.03], [0.27, -0.03], [0.35, 0.04]]) { cyl(0.016, 0.016, 0.05, mat(0xa9362b, { roughness: 0.15 }), x, 0.046, z, g); cyl(0.0163, 0.0163, 0.026, mat(0xffffff), x, 0.044, z, g); cyl(0.011, 0.011, 0.014, mat(0xc9cdd2, { metalness: 0.9, roughness: 0.25 }), x, 0.078, z, g); }
  rbox(0.2, 0.03, 0.13, 0.014, mat(0xdcecf5, { roughness: 0.12 }), -0.18, 0.016, 0.02, g); rbox(0.12, 0.002, 0.07, 0.001, mat(0x6a2c91), -0.18, 0.032, 0.02, g);
}
{ // caixa do OncoKit sobre o leito
  const kit = tex(512, 320, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a7f74'; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = `700 30px ${FT}`; g.fillText('KIT ESTÉRIL', 26, 46); g.fillStyle = '#005b9a'; g.font = `800 92px ${FT}`; g.fillText('OncoKit', 26, 182); g.fillStyle = '#4d6a6e'; g.font = `600 27px ${FT}`; g.fillText('BMR Medical', 28, 236); g.fillStyle = '#f57c00'; g.fillRect(28, 262, 200, 12); }, null, 2);
  const b = new THREE.Group(); b.position.set(-0.08, 0.697, 0.1); b.rotation.y = -0.5; stations.kit.add(b); rbox(0.4, 0.09, 0.26, 0.008, mat(0xffffff, { roughness: 0.5 }), 0, 0, 0, b);
  const top = plane(0.39, 0.25, kit, 0, 0.0462, 0, 0, {}, b); top.rotation.x = -Math.PI / 2;
}
// Luz de cada estação: acende ao apontar para o treinamento. Sem luz dinâmica (pesaria em todo pixel no Quest):
// lâmpada visível, facho e poça de luz aditivos, e o próprio móvel clareia (emissivo).
const beamTex = tex(64, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
const poolTex = tex(256, 256, g => { const l = g.createRadialGradient(128, 128, 6, 128, 128, 128); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.45, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); });
const additive = (map, color, o = {}) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });
const lights = {};
function stationLight(id, { lamp, glow, tint, power }) { lights[id] = { k: 0, lamp, glow, tint: new THREE.Color(tint), power, mats: null }; }
{ // capela: tubo fluorescente sob o teto da área de trabalho e luz sobre a bancada
  const g = stations.safe, lamp = new THREE.MeshBasicMaterial({ color: 0x8a949a, toneMapped: false }), tubeL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 12).rotateZ(Math.PI / 2), lamp); tubeL.position.set(0, 1.235, -0.3); g.add(tubeL);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.64), additive(beamTex, 0xcfefff)); beam.position.set(0, 0.91, -0.5); beam.userData.max = 0.5;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.62).rotateX(-Math.PI / 2), additive(poolTex, 0xd8f2ff)); pool.position.set(0, 0.583, -0.32); pool.userData.max = 0.6;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8).rotateX(-Math.PI / 2), additive(poolTex, 0xa8dcff)); floor.position.set(0, 0.008, 0.25); floor.userData.max = 0.32; g.add(beam, pool, floor);
  stationLight('safe', { lamp, glow: [beam, pool, floor], tint: 0xdff4ff, power: 0.2 });
}
{ // leito: foco clínico articulado no teto
  const g = stations.kit, white = mat(0xf4f1ea, { roughness: 0.35 }), lamp = new THREE.MeshBasicMaterial({ color: 0x8f897d, toneMapped: false }), y = 2.12, z = -0.05;
  cyl(0.09, 0.09, 0.04, white, 0, ROOM.H - 0.03, z, g); cyl(0.02, 0.02, 0.62, metal(), 0, ROOM.H - 0.34, z, g); cyl(0.13, 0.27, 0.1, white, 0, y + 0.05, z, g, 36);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.24, 36).rotateX(Math.PI / 2), lamp); disc.position.set(0, y - 0.002, z); g.add(disc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.62, 1.36, 40, 1, true), additive(beamTex, 0xffe0ad)); beam.position.set(0, y - 0.69, z); beam.userData.max = 0.26;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.9).rotateX(-Math.PI / 2), additive(poolTex, 0xffdca6)); pool.position.set(0, 0.79, z); pool.userData.max = 0.34;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3).rotateX(-Math.PI / 2), additive(poolTex, 0xffd291)); floor.position.set(-0.25, 0.008, 0); floor.userData.max = 0.3; g.add(beam, pool, floor);
  stationLight('kit', { lamp, glow: [beam, pool, floor], tint: 0xffe3b8, power: 0.2 });
}
{ // centro cirúrgico: focos de teto sobre a mesa
  const g = stations.sling, lamp = centroCirurgico({ g, env, ROOM, FT, mat, metal, put, rbox, box, cyl, tube, plane, tex, monTex });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.55, 1.2, 40, 1, true), additive(beamTex, 0xfff2dc)); beam.position.set(-0.03, 1.5, -0.38); beam.userData.max = 0.13;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.2).rotateX(-Math.PI / 2), additive(poolTex, 0xfff0d8)); pool.position.set(0, 0.9, -0.35); pool.userData.max = 0.3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3).rotateX(-Math.PI / 2), additive(poolTex, 0xffc4e0)); floor.position.set(0, 0.008, 0); floor.userData.max = 0.3; g.add(beam, pool, floor);
  stationLight('sling', { lamp, glow: [beam, pool, floor], tint: 0xfff1e0, power: 0.07 });
}
for (const l of Object.values(lights)) { l.off = l.lamp.color.clone(); for (const m of l.glow) { m.visible = false; m.renderOrder = 6; } }
function updateLights(dt) {
  let top = 0;
  for (const [id, l] of Object.entries(lights)) {
    const to = cards[id].hover ? 1 : 0; if (l.k !== to) { l.k += (to - l.k) * Math.min(1, dt * (to ? 9 : 5)); if (Math.abs(l.k - to) < 0.004) l.k = to;
      l.mats ||= [...new Set((() => { const a = []; stations[id].traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) a.push(o.material); }); return a; })())];
      for (const m of l.mats) { m.emissive.copy(m.color).multiply(l.tint); m.emissiveIntensity = l.k * l.power; }
      l.lamp.color.copy(l.off).lerp(l.tint, l.k); for (const m of l.glow) { m.visible = l.k > 0; m.material.opacity = m.userData.max * l.k; } }
    top = Math.max(top, l.k);
  }
  hemi.intensity = LUZ.ceu * (1 - 0.2 * top); sun.intensity = LUZ.sol * (1 - 0.18 * top); foco.intensity = LUZ.trabalho * (1 - 0.3 * top);   // o resto da sala baixa um pouco e destaca a estação
}
// sombra de contato e anel de luz no piso de cada estação
const blob = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(20,30,38,.55)'); r.addColorStop(1, 'rgba(20,30,38,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
for (const [x, z, w, d, ry] of [[-2.3, -1.05, 1.9, 1.3, 0.85], [2.68, -0.65, 1.5, 2.6, 0], [0, -1.75, 3.4, 0.95, 0], [-2.35, 3.6, 1.7, 0.9, 0], [-1.2, 3.4, 1.1, 1.1, 0], [-0.1, 3.4, 1.1, 1.1, 0], [2.95, 3.55, 0.6, 0.6, 0], [-0.82, -0.74, 0.75, 0.65, 0.5], [0, -0.9, 0.75, 0.65, 0], [0.82, -0.74, 0.75, 0.65, -0.5],
  [-2.3, 1.65, 1.5, 2.7, 0], [-1.42, 1.0, 0.8, 0.7, 0], [-2.85, 3.0, 0.9, 0.8, 0.5]]) {
  const m = plane(w, d, blob, x, 0.004, z, 0, { transparent: true, depthWrite: false }); m.rotation.set(-Math.PI / 2, 0, ry);
}

// ---------- telas do menu ----------
const COL = { safe: ['#0a5fa8', '#0b86b8', 0x1478c2], kit: ['#0a7f74', '#13ad94', 0x13ad94], sling: ['#a3155f', '#d81b7e', 0xd81b7e] };
const NOME = { safe: 'OncoSafe', kit: 'OncoKit', sling: 'EZmesh Sling' }, CLARO = { safe: '#e0ecf6', kit: '#dbf2ec', sling: '#fbe3ef' };
const targets = [];                                        // tudo que o raio/mouse pode clicar
const SS = 2;                                              // telas desenhadas com o dobro de pixels em cada direção
function canvasPanel(w, h, pw, ph, parent, o = {}) {
  const c = document.createElement('canvas'); c.width = pw * SS; c.height = ph * SS; c.getContext('2d').scale(SS, SS); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, ...o })); parent.add(m); m.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vMapUv, -0.7 );'); };   // mipmap mais nítido para texto
  m.userData.g = c.getContext('2d'); m.userData.t = t; return m;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function wrap(g, text, x, y, w, lh) { let line = ''; for (const word of text.split(' ')) { const n = line ? line + ' ' + word : word; if (g.measureText(n).width > w && line) { g.fillText(line, x, y); y += lh; line = word; } else line = n; } g.fillText(line, x, y); return y; }
const icons = {};
for (const id of ['safe', 'kit', 'sling']) { const s = document.querySelector(`.gcard[data-g="${id}"] .gArt svg`).cloneNode(true); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', 512); s.setAttribute('height', 512); s.setAttribute('color', '#fff');
  const im = new Image(); im.onload = () => { icons[id] = im; if (cards[id]) drawCard(id); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.outerHTML); }

const CW = 1.3, CH = 0.9, cards = {};
const signs = new THREE.Group(); signs.position.set(0, 0, ROOM.minZ + 0.42); scene.add(signs);
function drawCard(id) {
  const { mesh, hover } = cards[id], g = mesh.userData.g, W = 1040, H = 720, [c0, c1] = COL[id], N = NOME[id];
  g.clearRect(0, 0, W, H); g.save(); rr(g, 0, 0, W, H, 34); g.clip(); g.fillStyle = '#fbfdfe'; g.fillRect(0, 0, W, H);
  const lg = g.createLinearGradient(0, 0, W, 90); lg.addColorStop(0, c0); lg.addColorStop(1, c1); g.fillStyle = lg; g.fillRect(0, 0, W, 226);
  if (icons[id]) g.drawImage(icons[id], 44, 33, 160, 160);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 92px ${FT}`; g.fillText(N, 236, 122); g.font = `700 34px ${FT}`; g.fillText(MENU.t(id + 'Sub'), 240, 178);
  g.fillStyle = '#29455e'; g.font = `500 43px ${FT}`; wrap(g, MENU.t(id + 'Tx'), 48, 294, W - 96, 54);
  g.font = `700 34px ${FT}`; let x = 48; for (const k of ['C1', 'C2']) { const t = MENU.t(id + k), w = g.measureText(t).width + 44; g.fillStyle = CLARO[id]; rr(g, x, 390, w, 62, 31); g.fill(); g.fillStyle = c0; g.fillText(t, x + 22, 433); x += w + 16; }
  g.fillStyle = '#3a5166'; g.font = `700 36px ${FT}`; g.fillText(MENU.meta(id), 48, 517);
  const bg = g.createLinearGradient(0, 556, 0, 680); bg.addColorStop(0, hover ? '#ffffff' : c1); bg.addColorStop(1, hover ? '#eaf4fb' : c0); g.fillStyle = bg; rr(g, 40, 556, W - 80, 124, 26); g.fill(); if (hover) { g.strokeStyle = c0; g.lineWidth = 8; g.stroke(); }
  g.fillStyle = hover ? c0 : '#fff'; g.font = `800 52px ${FT}`; g.textAlign = 'center'; g.fillText(MENU.t(id + 'Go'), W / 2, 637);
  g.restore(); mesh.userData.t.needsUpdate = true;
}
const CS = 0.84;
const AREA = {                                             // anel: x, z e raios no piso · caixa e centro: no espaço da estação
  safe: { anel: [-2.22, -0.82, 1.1, 1.1], caixa: [1.6, 2.2, 0.9], centro: [0, 1.1, -0.4] },
  kit: { anel: [2.5, -0.6, 1.1, 1.35], caixa: [1.05, 1.2, 2.2], centro: [0, 0.6, 0] },
  sling: { anel: [-2.2, 1.65, 1.0, 1.3], caixa: [1.0, 1.25, 2.1], centro: [0, 0.63, 0] },
};
for (const [id, x, ry] of [['safe', -1.2, 0.17], ['kit', 0, 0], ['sling', 1.2, -0.17]]) {
  const p = new THREE.Group(); p.position.set(x, 1.64, 0); p.rotation.y = ry; p.scale.setScalar(CS); signs.add(p);
  const frame = new THREE.Mesh(new RoundedBoxGeometry(CW + 0.05, CH + 0.05, 0.035, 3, 0.017), mat(0x20262b, { roughness: 0.35 })); frame.position.z = -0.02; p.add(frame);
  const glow = new THREE.Mesh(new RoundedBoxGeometry(CW + 0.09, CH + 0.09, 0.02, 3, 0.0099), new THREE.MeshBasicMaterial({ color: COL[id][2], toneMapped: false })); glow.position.z = -0.028; glow.visible = false; p.add(glow);
  const mesh = canvasPanel(CW, CH, 1040, 720, p, { transparent: true });
  // anel de luz no piso, em volta da estação correspondente, e a área dela que o raio alcança
  const A = AREA[id], ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL[id][2], transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
  ring.position.set(A.anel[0], 0.007, A.anel[1]); ring.scale.set(A.anel[2], 1, A.anel[3]); scene.add(ring);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(...A.caixa), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(...A.centro); stations[id].add(hit);
  cards[id] = { p, mesh, glow, ring, hover: false, k: 0 };
  const act = { hover: on => { const c = cards[id]; if (c.hover !== on) { c.hover = on; glow.visible = on; drawCard(id); } }, click: () => choose(id) };
  for (const m of [mesh, hit]) { m.userData.act = act; targets.push(m); }
}
for (const x of [-1.2, 0, 1.2]) { box(0.07, 0.07, 0.36, metal(), x, 1.64, ROOM.minZ + 0.18); rbox(0.24, 0.24, 0.025, 0.008, mat(0x20262b), x, 1.64, ROOM.minZ + 0.0125); }   // braços das telas
// cartão "Em breve": acende e avança como os outros, mas não abre nada
const soon = new THREE.Group(); soon.position.set(0, 1.115, 0.02); signs.add(soon);
const soonMesh = canvasPanel(1.02, 0.088, 1020, 88, soon, { transparent: true });
{ const c = cards.soon = { p: soon, base: 1, hover: false, k: 0 };
  soonMesh.userData.act = { hover: on => { if (c.hover !== on) { c.hover = on; drawSoon(); } } }; targets.push(soonMesh); }
function drawSoon() {
  const g = soonMesh.userData.g, W = 1020, H = 88, hover = cards.soon.hover; g.clearRect(0, 0, W, H);
  rr(g, 4, 4, W - 8, H - 8, 40); g.fillStyle = hover ? '#ffffff' : 'rgba(250,246,238,.86)'; g.fill(); g.strokeStyle = hover ? '#7f9bb0' : 'rgba(120,140,155,.45)'; g.lineWidth = hover ? 5 : 2.5; g.stroke();
  g.fillStyle = hover ? '#0b2d4a' : '#4b6072'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 40px ${FT}`; g.fillText(`${MENU.t('soon')}  ·  ${MENU.t('soonT')}`, W / 2, H / 2 + 2, W - 60); soonMesh.userData.t.needsUpdate = true;
}
const title = canvasPanel(1.9, 0.12, 1520, 96, signs, { transparent: true }); title.position.set(0, 2.31, -0.405);
function drawTitle() { const g = title.userData.g; g.clearRect(0, 0, 1520, 96); g.fillStyle = '#0b2d4a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 58px ${FT}`; g.fillText('BMR VR GAMES  ·  ' + MENU.t('pickT'), 760, 50, 1500); title.userData.t.needsUpdate = true; }

// ---------- produtos em exposição ----------
const expo = exposicao({ scene, env, targets, MENU, COL, NOME, FT, CALM, mat, rbox, cyl, canvasPanel, rr, wrap });

// barra sobre o balcão: idioma, música e sair do VR
const bar = new THREE.Group(); bar.position.set(0, deskTop + 0.075, ROOM.minZ + 0.52); bar.rotation.x = -0.42; scene.add(bar);
const barBack = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.17, 0.03, 3, 0.014), mat(0x20262b, { roughness: 0.4 })); barBack.position.z = -0.018; bar.add(barBack);
const btns = [];
function addBtn(x, w, label, on, click, show = () => true) {
  const mesh = canvasPanel(w, 0.12, Math.round(w * 900), 108, bar, { transparent: true }); mesh.position.set(x, 0, 0.001);
  const b = { mesh, label, on, show, hover: false }; btns.push(b); targets.push(mesh);
  mesh.userData.act = { hover: h => { if (b.hover !== h) { b.hover = h; drawBtn(b); } }, click };
}
function drawBtn(b) {
  const g = b.mesh.userData.g, W = g.canvas.width / SS, H = 108, on = b.on(); b.mesh.visible = b.show();
  g.clearRect(0, 0, W, H); rr(g, 5, 5, W - 10, H - 10, 22); g.fillStyle = on ? '#1478c2' : b.hover ? '#4a5a67' : '#33404a'; g.fill(); if (b.hover) { g.strokeStyle = '#8fd0ff'; g.lineWidth = 6; g.stroke(); }
  g.fillStyle = '#fff'; g.font = `800 42px ${FT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.label(), W / 2, H / 2 + 3, W - 28); b.mesh.userData.t.needsUpdate = true;
}
['pt', 'en', 'es'].forEach((l, i) => addBtn(-0.71 + i * 0.185, 0.17, () => l.toUpperCase(), () => MENU.lang === l, () => MENU.setLang(l)));
addBtn(0.05, 0.42, () => '♪ ' + MENU.t('music') + (MENU.music.on ? ' ✓' : ''), () => MENU.music.on, () => { MENU.music.toggle(); btns.forEach(drawBtn); });
addBtn(0.545, 0.5, () => MENU.t('exitVr'), () => false, () => renderer.xr.getSession()?.end(), () => renderer.xr.isPresenting);   // no computador, quem volta é o botão da página
function redraw() { expo.redraw(); drawCard('safe'); drawCard('kit'); drawCard('sling'); drawSoon(); drawTitle(); btns.forEach(drawBtn); const vr = renderer.xr.isPresenting; bar.position.x = vr ? 0 : 0.2675; barBack.scale.x = vr ? 1 : 0.68; barBack.position.x = vr ? 0 : -0.2675; }

// tela de carregamento: aparece no lugar dos cartões depois da escolha
const load = canvasPanel(1.7, 0.95, 1360, 760, signs, { transparent: true }); load.position.set(0, 1.62, 0.12); load.visible = false;
function drawLoad(id, p, txt) {
  const g = load.userData.g, W = 1360, H = 760, lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(0, COL[id][0]); lg.addColorStop(1, COL[id][1]);
  g.clearRect(0, 0, W, H); rr(g, 0, 0, W, H, 40); g.fillStyle = lg; g.fill(); if (icons[id]) g.drawImage(icons[id], W / 2 - 100, 60, 200, 200);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 130px ${FT}`; g.fillText(NOME[id], W / 2, 410); g.font = `600 44px ${FT}`; g.fillText(MENU.t('loadL'), W / 2, 490);
  g.fillStyle = 'rgba(255,255,255,.28)'; rr(g, 230, 550, 900, 28, 14); g.fill(); g.fillStyle = '#fff'; if (p > 0.02) { rr(g, 230, 550, 900 * p, 28, 14); g.fill(); } g.font = `700 40px ${FT}`; g.fillText(txt, W / 2, 650); load.userData.t.needsUpdate = true;
}
let busy = false;
async function choose(id) {
  if (busy) return; busy = true; setHover(null); expo.dropAll();
  const vr = renderer.xr.isPresenting;
  for (const c of Object.values(cards)) c.p.visible = false; bar.visible = false; load.visible = true; drawLoad(id, 0, '');
  MENU.hush(); MENU.music.stop(1.5); let last = -1;
  await MENU.preload(id, (p, txt) => { const k = Math.round(p * 50); if (k !== last) { last = k; drawLoad(id, p, txt); } });
  fade.to = 1; await new Promise(r => setTimeout(r, 450));
  // Dentro do VR a sessão fica aberta de propósito: o navegador do Quest a entrega à página do jogo (evento "sessiongranted").
  // Se ele não entregar, o jogo abre direto no "Toque para entrar em VR".
  MENU.open(id, vr && renderer.xr.isPresenting);
}
function reset() { busy = false; load.visible = false; bar.visible = true; for (const c of Object.values(cards)) c.p.visible = true; fade.to = 0; redraw(); }
const fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0b2d4a, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); fade.renderOrder = 99; fade.frustumCulled = false; fade.to = 0; fade.visible = false; scene.add(fade);

let hovered = null;
function setHover(act, src) {
  if (act === hovered) return;
  hovered?.hover(false); hovered = act; act?.hover(true);
  if (act) { MENU.sfx.hover(); pulse(src, 0.15, 12); }
}
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const ray = new THREE.Raycaster();
function pick() { return busy ? null : ray.intersectObjects(targets.filter(shown), false)[0] || null; }
function pulse(src, k, ms) { try { src?.gamepad?.hapticActuators?.[0]?.pulse(k, ms); } catch (e) {} }

// ---------- luvas (padrão dos jogos: só as luvas, nunca braços) ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Glove {
  constructor(parent) { this.group = new THREE.Group(); this.group.visible = false; parent.add(this.group); this.mao = new MaoLuva(this.group, mat(0x5b8fe3, { roughness: 0.42 })); }
}
const KN = [V(0.028, -0.014, -0.027), V(0.03, -0.018, -0.008), V(0.028, -0.015, 0.011), V(0.024, -0.01, 0.028)], PH = [[0.042, 0.026, 0.02], [0.046, 0.029, 0.021], [0.043, 0.027, 0.02], [0.034, 0.021, 0.018]];
const OPEN = [0.15, 0.2, 0.12], FIST = [0.65, 1.3, 0.95], TO = [V(0.032, 0.05, -0.022), V(0.02, 0.012, -0.045), V(0.006, -0.022, -0.06), V(-0.004, -0.045, -0.066)], TF = [V(0.032, 0.05, -0.022), V(0.02, 0.012, -0.045), V(0, -0.012, -0.048), V(-0.02, -0.026, -0.04)];
// cada botão move só os seus dedos, como nos jogos: grip = 3 dedos, A/X = polegar, gatilho = indicador; A/X + gatilho = pinça
function ctrlGlove(gl, trig, grip, thumb, left) {
  const sx = left ? -1 : 1, mir = v => (v.x *= sx, v), dedos = []; gl.group.visible = true; let tip = null;
  const meet = thumb === 1 && grip < 0.5 ? Math.min(1, Math.max(0, (trig - 0.15) / 0.4)) : 0, ix = 0.12 + 0.85 * trig;
  KN.forEach((k, f) => { const c = f ? 0.2 + 0.8 * grip : ix + (0.55 - ix) * meet; let p = k.clone(), th = 0; const pts = [mir(p.clone())]; for (let s = 0; s < 3; s++) { th += OPEN[s] + (FIST[s] - OPEN[s]) * c; p = p.clone().add(V(-Math.sin(th), -Math.cos(th), 0).multiplyScalar(PH[f][s])); pts.push(mir(p.clone())); } if (!f) tip = pts[3].clone().add(V(0, 0, -0.012)); dedos.push(pts); });
  const th = TO.map((a, k) => mir(a.clone().lerp(TF[k], thumb)));
  if (meet) { th[3].lerp(tip, meet); th[2].lerp(th[1].clone().lerp(tip, 0.6), meet * 0.8); }
  gl.mao.controle(dedos, th, left);
}
function handGlove(gl, joints, left) {
  gl.group.visible = !!joints.wrist?.visible; if (gl.group.visible) gl.mao.rastreada(joints, left);
}

// ---------- controles do VR ----------
const pads = [0, 1].map(i => {
  const ctrl = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i); rig.add(ctrl, grip, hand);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0028, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4fd1ff, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); line.visible = false; line.frustumCulled = false; ctrl.add(line);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false })); dot.renderOrder = 50; dot.visible = false; scene.add(dot);
  const p = { ctrl, line, dot, src: null, act: null, gc: new Glove(grip), gh: new Glove(rig), hand };
  ctrl.addEventListener('connected', e => { p.src = e.data; }); ctrl.addEventListener('disconnected', () => { p.src = null; p.act = null; p.grip = false; if (p.prod) letGo(p); });
  ctrl.addEventListener('squeezestart', () => { p.grip = true; if (p.src?.hand || p.prod) return; updatePads(); if (p.act?.prod) grab(p, 'grip'); });
  ctrl.addEventListener('squeezeend', () => { p.grip = false; if (p.prod?.hold.how === 'grip') letGo(p); });
  ctrl.addEventListener('selectend', () => { if (p.prod?.hold.how !== 'select') return; if (p.grip) p.prod.hold.how = 'grip'; else letGo(p); });   // passou do gatilho para o grip: continua na mão
  ctrl.addEventListener('selectstart', () => { active = p; MENU.music.start(); updatePads(); if (p.act?.prod) grab(p, 'select'); else if (p.act?.click) { MENU.sfx.click(); pulse(p.src, 0.5, 35); p.act.click(); } });
  return p;
});
let active = pads[1];
// ponto de pega: entre as pontas do polegar e do indicador (mão rastreada) ou no meio da luva (controle)
function anchorOf(p) {
  const j = p.hand.joints; if (p.src.hand) return j['thumb-tip'] && j['index-finger-tip'] ? j['thumb-tip'].getWorldPosition(V(0, 0, 0)).lerp(j['index-finger-tip'].getWorldPosition(V(0, 0, 0)), 0.5) : null;
  p.gc.group.updateWorldMatrix(true, false); return p.gc.group.localToWorld(V(0, -0.03, -0.03));
}
function grab(p, how) {
  const left = p.src.handedness === 'left', hand = !!p.src.hand, anchor = anchorOf(p); if (!anchor) return;
  MENU.sfx.click(); pulse(p.src, 0.5, 35); const it = p.act.prod; setHover(null); camera.getWorldPosition(head);
  expo.take(it, p, how, { frame: hand ? p.hand.joints.wrist : p.gc.group, anchor, left, canon: !hand }, head); p.act = null;
}
function letGo(p) { expo.drop(p.prod); pulse(p.src, 0.2, 20); }
function updatePads() {
  for (const p of pads) {
    p.act = null; p.line.visible = p.dot.visible = false; if (!p.src) { p.gc.group.visible = p.gh.group.visible = false; continue; }
    if (p.src.hand) { p.gc.group.visible = false; handGlove(p.gh, p.hand.joints, p.src.handedness === 'left'); } else { p.gh.group.visible = false; const b = p.src.gamepad?.buttons || [], w = p.prod ? 0.72 : 0; ctrlGlove(p.gc, Math.max(w, b[0]?.value || 0), w || b[1]?.value || 0, w ? 0.9 : b[4]?.pressed ? 1 : b[4]?.touched ? 0.5 : 0.2, p.src.handedness === 'left'); }
    if (busy || p.prod || !p.ctrl.visible) continue;
    const a = anchorOf(p), n = a && expo.near(a); if (n) { p.act = n.act; continue; }   // encostou no produto: pega direto, sem o raio
    p.ctrl.updateWorldMatrix(true, false); ray.ray.origin.setFromMatrixPosition(p.ctrl.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(p.ctrl.matrixWorld);
    const h = pick(); p.act = h?.object.userData.act || null; p.line.visible = true; p.line.scale.z = h ? h.distance : 1.2; p.line.material.opacity = h ? 0.8 : 0.3; if (h) { p.dot.position.copy(h.point); p.dot.visible = true; }
  }
  const p = active.act ? active : pads.find(q => q.act); setHover(p?.act || null, p?.src);
}
let recenter = 0, turnLatch = false, clickLatch = false;
const head = V(0, 0, 0), dir = V(0, 0, 0);
// Posição da cabeça no VR: usar "camera". Antes de desenhar o quadro, renderer.xr.getCamera() ainda não soma o deslocamento do rig.
function placePlayer() {                                   // de frente para as telas; sentado, a sala sobe para o olho ficar a 1,35 m
  const cam = camera; rig.updateMatrixWorld(true); cam.getWorldPosition(head); const l = rig.worldToLocal(head.clone()); cam.getWorldDirection(dir);
  rig.rotation.y -= Math.atan2(-dir.x, -dir.z); const o = V(l.x, 0, l.z).applyAxisAngle(UP, rig.rotation.y); rig.position.set(HOME.x - o.x, l.y < 1.35 ? 1.35 - l.y : 0, HOME.z - o.z);
}
function move(dt) {
  if (recenter > 0 && --recenter === 0) placePlayer(); let press = false;
  for (const s of renderer.xr.getSession().inputSources) { const g = s.gamepad; if (!g || s.hand) continue; const x = g.axes[2] || 0, y = g.axes[3] || 0, cam = camera;
    if (s.handedness === 'left') { if (g.buttons[3]?.pressed) press = true;
      if (Math.hypot(x, y) > 0.15) { cam.getWorldDirection(dir); dir.y = 0; dir.normalize(); const dx = (-dir.x * y - dir.z * x) * 1.4 * dt, dz = (-dir.z * y + dir.x * x) * 1.4 * dt; cam.getWorldPosition(head);
        if (expo.blocks(head.x + dx, head.z + dz, head.x, head.z)) continue;
        if (head.x + dx < -1.0 && head.z + dz > 0.35 && !(head.x < -1.0 && head.z > 0.35)) continue;   // mesa de instrumentais e mesa cirúrgica
        if (Math.abs(head.x + dx) < 1.6 || Math.abs(head.x + dx) < Math.abs(head.x)) rig.position.x += dx; if ((head.z + dz > -1.0 && head.z + dz < 2.7) || Math.abs(head.z + dz - 0.85) < Math.abs(head.z - 0.85)) rig.position.z += dz; } }
    else if (Math.abs(x) > 0.7 && !turnLatch) { turnLatch = true; const a = -Math.sign(x) * Math.PI / 6; cam.getWorldPosition(head); head.y = rig.position.y; rig.position.sub(head).applyAxisAngle(UP, a).add(head); rig.rotation.y += a; } else if (Math.abs(x) < 0.3) turnLatch = false; }
  if (press && !clickLatch) placePlayer(); clickLatch = press;
}
async function enterVR() {
  const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking', 'layers'] });
  s.addEventListener('end', () => { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); for (const p of pads) { p.line.visible = p.dot.visible = false; } setHover(null); expo.dropAll(true); MENU.vr(false); if (!busy) reset(); camera.fov = 62; resize(); });
  await renderer.xr.setSession(s); recenter = 3; MENU.vr(true); redraw();
}

// ---------- tela plana: fundo do menu e modo "explorar a sala" ----------
const look = { on: false, yaw: 0, pitch: 0, ty: 0, tp: 0, drag: null };
const el = renderer.domElement, ndc = new THREE.Vector2();
const aim = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); return pick(); };
el.addEventListener('pointerdown', e => { if (!look.on) return; look.drag = { x: e.clientX, y: e.clientY, m: 0 }; el.setPointerCapture(e.pointerId); });
el.addEventListener('pointermove', e => { if (!look.on || renderer.xr.isPresenting) return; const d = look.drag;
  if (d) { const dx = e.clientX - d.x, dy = e.clientY - d.y; d.m += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; if (d.m > 6 && expo.flat) expo.spin(dx, dy); else if (d.m > 6) { look.ty += dx * 0.0032; look.tp = THREE.MathUtils.clamp(look.tp + dy * 0.0032, -0.9, 0.7); } }
  else { const h = aim(e); setHover(h?.object.userData.act || null); el.style.cursor = h?.object.userData.act.click ? 'pointer' : h ? 'default' : 'grab'; } });
el.addEventListener('pointerup', e => { const d = look.drag; look.drag = null; if (!look.on || !d || d.m > 6) return; const act = aim(e)?.object.userData.act, was = expo.flat; if (was) expo.drop(was); if (act?.click && act.prod !== was) { MENU.sfx.click(); act.click(); } });
function explore(on) { look.on = on; look.ty = look.yaw = 0; look.tp = look.pitch = on ? -0.1 : 0; setHover(null); expo.dropAll(!on); if (on) redraw(); }
function resize() { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1.25 ? Math.min(112, 2 * Math.atan(Math.tan(0.7) / camera.aspect) * 180 / Math.PI) : 62; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);
function flatCamera(t, dt) {
  if (look.on) { const k = Math.min(1, dt * 12); look.yaw += (look.ty - look.yaw) * k; look.pitch += (look.tp - look.pitch) * k; camera.position.set(0, 1.6, 0.75); camera.rotation.set(look.pitch, look.yaw, 0); return; }
  const a = CALM ? 0 : Math.sin(t * 0.08) * 0.5; camera.position.set(Math.sin(a) * 1.1, 1.7, 1.75); camera.lookAt(-Math.sin(a) * 0.9, 1.25, -1.2);
}

// ---------- junta as peças fixas de mesma aparência (menos chamadas de desenho no Quest) ----------
function batchStatic(raiz = env) {
  const groups = new Map(), inv = (raiz.updateMatrixWorld(true), raiz.matrixWorld.clone().invert());
  raiz.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.map || o.material.emissiveMap || o.material.transparent) return; for (let p = o; p !== raiz; p = p.parent) if (p.userData.noBatch) return;
    const m = o.material, k = [m.roughness, m.metalness, m.side, o.castShadow, o.receiveShadow].join('|'); (groups.get(k) || groups.set(k, []).get(k)).push(o); });
  for (const list of groups.values()) { if (list.length < 2) continue;
    const geos = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.applyMatrix4(o.matrixWorld).applyMatrix4(inv); });
    const m = list[0].material.clone(); m.color.set(0xffffff); m.vertexColors = true; const b = new THREE.Mesh(mergeGeometries(geos), m); b.castShadow = list[0].castShadow; b.receiveShadow = list[0].receiveShadow; raiz.add(b); for (const o of list) o.removeFromParent(); }
}
function captureEnv() {                                    // reflexos da própria sala no inox e no piso
  vidraca.luz.visible = false;                             // feixe, brilho e poeira ficam fora do reflexo
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 20, rt); cc.position.set(0, 1.4, 0.2); scene.add(cc); cc.update(renderer, scene); cc.removeFromParent();
  scene.environment = pmrem.fromCubemap(rt.texture).texture; rt.dispose(); vidraca.luz.visible = true;
  scene.traverse(o => { const m = o.material; if (m?.isMeshStandardMaterial && !m.userData.env) { m.userData.env = true; m.envMapIntensity *= m.metalness > 0.5 ? LUZ.reflexoMetal : LUZ.reflexo; } });
}
function prewarmShaders() {                                // [FPS] compila na carga o que ainda está escondido (como nos jogos): sem travada ao apontar ou pegar pela primeira vez
  const off = []; scene.traverse(o => { if (!o.visible && !o.isLight) { o.visible = true; off.push(o); } });
  try { renderer.compile(scene, camera); } catch (e) { console.warn('prewarm', e); }
  for (const o of off) o.visible = false;
}

// ---------- laço ----------
let fov = 0, fovN = 0, fovT = 0;
function tuneFoveation(raw) {                              // a cada ~1 s no VR: abaixo de ~68 FPS alivia as bordas; com folga, volta a ficar nítido
  fovT += raw; if (++fovN < 72) return; const ms = fovT / fovN * 1000; fovN = fovT = 0;
  const f = THREE.MathUtils.clamp(fov + (ms > 14.7 ? 0.25 : ms < 14.1 ? -0.05 : 0), 0, 1); if (f !== fov) { fov = f; renderer.xr.setFoveation(f); }
}
const clock = new THREE.Clock(); let monT = 0;
function frame() {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime, vr = renderer.xr.isPresenting;
  if (vr) { move(dt); updatePads(); tuneFoveation(raw); } else flatCamera(t, dt);
  if (t - monT > 0.066) { monT = t; drawMonitor(t); }
  const d = new Date(), c = scene.userData.clock, s = d.getSeconds(), m = d.getMinutes() + s / 60; c.s.rotation.z = -s * Math.PI / 30; c.m.rotation.z = -m * Math.PI / 30; c.h.rotation.z = -(d.getHours() % 12 + m / 60) * Math.PI / 6;
  for (const k of Object.values(cards)) { k.k += ((k.hover ? 1 : 0) - k.k) * Math.min(1, dt * 12); k.p.position.z = k.k * (k.base ? 0.04 : 0.07) + (k.base ? 0.02 : 0); k.p.scale.setScalar((k.base || CS) * (1 + k.k * 0.03)); if (k.ring) k.ring.material.opacity = 0.25 + k.k * 0.65; }
  updateLights(dt); expo.update(t, dt, camera, vr, camera.aspect < 1.25); vidraca.oculos(vr || QUEST); vidraca.update(t, renderer.domElement.height);
  const f = fade.material; f.opacity += Math.sign(fade.to - f.opacity) * Math.min(Math.abs(fade.to - f.opacity), dt * 3); fade.visible = f.opacity > 0.002; if (fade.visible) camera.getWorldPosition(fade.position);
  renderer.render(scene, camera);
}
resize(); redraw();
const models = await Promise.allSettled(jobs);             // um modelo que falhar não impede a sala de abrir
for (const r of models) if (r.status === 'rejected') console.warn('sala: modelo não carregou', r.reason);
batchStatic(); batchStatic(stations.sling); renderer.shadowMap.needsUpdate = true; flatCamera(0, 0); captureEnv(); prewarmShaders(); renderer.shadowMap.needsUpdate = true;
renderer.setAnimationLoop(frame);

const inUse = () => busy || renderer.xr.isPresenting;
export { enterVR, explore, redraw, reset, inUse };
export const canvas = el;
export const debug = { renderer, scene, camera, rig, cards, btns, stations, look, frame, expo, pads };
