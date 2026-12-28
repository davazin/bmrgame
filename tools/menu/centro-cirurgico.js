// Ambiente do EZmesh Sling na sala do menu: canto de centro cirúrgico com mesa coberta por campo, foco de teto,
// mesa de instrumentais com as agulhas EZmesh e aparelho de anestesia. Tudo modelado aqui; só as agulhas vêm do jogo (produtos-modelos.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { geoInstrumento } from './produtos-modelos.js';

/** g: grupo da estação, no centro da mesa cirúrgica (pés para -z). Devolve a lâmpada do foco; piso e parede são peças fixas da sala (env). */
export function centroCirurgico({ g, env, ROOM, FT, mat, metal, put, rbox, box, cyl, tube, plane, tex, monTex }) {
  const inox = metal(), escuro = mat(0x23282e, { roughness: 0.6 }), branco = mat(0xf2f5f6, { roughness: 0.35 }), cinza = mat(0x9aa4ad, { roughness: 0.4, metalness: 0.4 });
  const pano = c => mat(c, { roughness: 0.95, side: THREE.DoubleSide }), lathe = (pts, m, x, y, z, p, seg = 40) => put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), m, x, y, z, p);
  const O = g.position;

  // piso vinílico verde-água e revestimento da parede: separam o centro cirúrgico do resto da sala
  const x0 = ROOM.minX, x1 = -1.02, z0 = 0.5, z1 = 3.02;
  const piso = rbox(x1 - x0, 0.004, z1 - z0, 0.0019, mat(0x8fbcbd, { roughness: 0.38 }), (x0 + x1) / 2, 0.0006, (z0 + z1) / 2, env); piso.castShadow = false;
  for (const [w, d, x, z] of [[x1 - x0, 0.03, (x0 + x1) / 2, z0], [x1 - x0, 0.03, (x0 + x1) / 2, z1], [0.03, z1 - z0 + 0.03, x1, (z0 + z1) / 2]]) box(w, 0.0035, d, mat(0xd81b7e, { roughness: 0.5 }), x, 0.0014, z, env).castShadow = false;
  for (let i = 0; i < 3; i++) rbox(0.014, 1.12, 0.83, 0.004, mat(0xa9cfcf, { roughness: 0.4 }), x0 + 0.006, 1.67, 0.94 + i * 0.84, env).castShadow = false;
  const marca = tex(768, 432, (c, w, h) => { const l = c.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#a3155f'); l.addColorStop(1, '#d81b7e'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 100px ${FT}`; c.fillText('EZmesh Sling', w / 2, 225); c.fillRect(w / 2 - 50, 262, 100, 6); c.font = `600 42px ${FT}`; c.fillText('BMR Medical', w / 2, 335); }, null, 2);
  rbox(0.05, 0.5, 0.86, 0.012, mat(0x20262b, { roughness: 0.4 }), x0 + 0.04, 1.75, O.z, env); plane(0.82, 0.461, marca, x0 + 0.0665, 1.75, O.z, Math.PI / 2, {}, env);

  // mesa cirúrgica: base, coluna, colchão, apoios de braço e perneiras
  rbox(0.5, 0.11, 0.95, 0.04, cinza, 0, 0.06, 0.1, g); rbox(0.26, 0.6, 0.34, 0.03, branco, 0, 0.42, 0.15, g); rbox(0.52, 0.035, 1.84, 0.01, inox, 0, 0.77, 0.02, g); rbox(0.54, 0.075, 1.86, 0.03, escuro, 0, 0.825, 0.02, g);
  for (const s of [-1, 1]) {
    box(0.012, 0.03, 1.7, inox, s * 0.275, 0.775, 0.02, g); const b = rbox(0.5, 0.045, 0.14, 0.018, escuro, s * 0.52, 0.835, 0.42, g); b.rotation.y = s * 0.25;
    tube([[s * 0.28, 0.78, -0.72], [s * 0.34, 0.95, -0.8], [s * 0.37, 1.12, -0.88]], 0.012, inox, g);
    const c = put(new THREE.CylinderGeometry(0.085, 0.075, 0.34, 28, 1, true, Math.PI / 2, Math.PI), mat(0x30363c, { roughness: 0.7, side: THREE.DoubleSide }), s * 0.38, 1.13, -1.0, g); c.rotation.set(-1.25, 0, 0);
  }
  // campo cirúrgico azul com caimento e dobras
  const campo = (hw, hd, y, cai, dobras, amp, cor, x, z) => {
    // contorno: retângulo de cantos redondos percorrido com passo igual, com a normal de cada ponto (as dobras saem retas do pano)
    const N = 360, R = 16, pos = [], ix = [], r = 0.07, lx = 2 * (hw - r), lz = 2 * (hd - r), q4 = Math.PI * r / 2, P = 2 * (lx + lz) + 4 * q4, K = Math.max(6, Math.round(P * dobras));
    const borda = u => { let d = (u % 1) * P; for (const [cx, cz, nx, nz, L] of [[1, -1, 1, 0, lz], [1, 1, 0, 1, lx], [-1, 1, -1, 0, lz], [-1, -1, 0, -1, lx]]) {
      if (d < L) return [cx * (hw - r) + nx * r - nz * d, cz * (hd - r) + nz * r + nx * d, nx, nz]; d -= L;
      if (d < q4) { const w = d / r, ux = nx * Math.cos(w) - nz * Math.sin(w), uz = nz * Math.cos(w) + nx * Math.sin(w); return [cx * (hw - r) - nz * L + ux * r, cz * (hd - r) + nx * L + uz * r, ux, uz]; } d -= q4; } return borda(0); };
    for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, [ex, ez, c, s] = borda(i / N), t = j / R, topo = Math.min(1, t / 0.4), q = Math.max(0, (t - 0.4) / 0.6);
      const onda = amp * q * (Math.sin(a * K) + 0.4 * Math.sin(a * Math.round(K * 0.6) + 1.3)), f = amp * 0.9 * q + onda;
      pos.push(x + ex * topo + c * f, y - cai * q * (1 + 0.05 * Math.sin(a * 5 + 1)) - 0.012 * topo ** 8, z + ez * topo + s * f);
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i; ix.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ix); o.computeVertexNormals(); return put(o, pano(cor), 0, 0, 0, g);
  };
  campo(0.3, 0.7, 0.885, 0.42, 8, 0.013, 0x3a78b0, 0, -0.19); campo(0.31, 0.3, 0.892, 0.17, 9, 0.008, 0x6fb0c9, 0, -0.42);
  rbox(0.4, 0.075, 0.26, 0.035, mat(0xf4f7f8, { roughness: 0.9 }), 0, 0.895, 0.76, g);

  // mesa de instrumentais, perto de quem chega: agulhas EZmesh, tela e cuba
  const m = new THREE.Group(); m.position.set(0.83, 0, -0.65); m.rotation.y = 0.55; g.add(m);
  rbox(0.5, 0.03, 0.06, 0.01, inox, 0, 0.05, -0.12, m); rbox(0.06, 0.03, 0.36, 0.01, inox, -0.22, 0.05, 0, m); cyl(0.016, 0.016, 0.8, inox, -0.22, 0.45, -0.12, m); rbox(0.24, 0.02, 0.03, 0.006, inox, -0.11, 0.845, -0.12, m);
  for (const [x, z] of [[0.22, -0.12], [-0.22, -0.13], [-0.22, 0.16]]) cyl(0.022, 0.022, 0.02, escuro, x, 0.022, z, m).rotation.z = Math.PI / 2;
  rbox(0.56, 0.016, 0.4, 0.007, inox, 0, 0.862, 0, m); rbox(0.52, 0.006, 0.36, 0.003, pano(0x2f8f9a), 0, 0.872, 0, m);
  const cabo = mat(0xd81b7e, { roughness: 0.24 }), agulha = (lc, esp, x, z, ry) => { const o = new THREE.Group(); o.position.set(x, 0.89, z); o.rotation.set(-Math.PI / 2, 0, ry, 'YXZ'); o.scale.setScalar(0.001); m.add(o); put(geoInstrumento(lc + '_needle', esp), inox, 0, 0, 0, o); put(mergeGeometries([geoInstrumento(lc + '_handleA', esp), geoInstrumento(lc + '_handleB', esp)]), cabo, 0, 0, 0, o); };
  agulha('heli', true, -0.2, 0.03, 0); agulha('heli', false, -0.11, 0.03, 0); agulha('curva', false, 0.1, 0.03, 0);
  lathe([[0.001, 0.004], [0.03, 0.004], [0.045, 0.03], [0.05, 0.034], [0.046, 0.034], [0.032, 0.007], [0.001, 0.007]], inox, 0.2, 0.874, 0.1, m);
  rbox(0.011, 0.001, 0.26, 0.0004, mat(0xeaf4fa, { roughness: 0.6 }), 0.145, 0.8765, 0.02, m);

  // aparelho de anestesia à cabeceira, com o monitor de sinais vitais
  const a = new THREE.Group(); a.position.set(-0.62, 0, 1.3); a.rotation.y = 2.2; g.add(a);
  rbox(0.62, 0.62, 0.5, 0.025, branco, 0, 0.42, 0, a); for (let i = 0; i < 3; i++) { rbox(0.54, 0.165, 0.015, 0.006, mat(0xdde5e9, { roughness: 0.4 }), 0, 0.23 + i * 0.185, 0.252, a); rbox(0.2, 0.014, 0.02, 0.005, inox, 0, 0.275 + i * 0.185, 0.265, a); }
  rbox(0.68, 0.035, 0.56, 0.014, cinza, 0, 0.755, 0.02, a); rbox(0.62, 0.4, 0.2, 0.02, branco, 0, 0.98, -0.15, a); rbox(0.66, 0.03, 0.26, 0.01, cinza, 0, 1.19, -0.14, a);
  [0x7a3fa0, 0xe0b400].forEach((c, i) => { rbox(0.09, 0.15, 0.09, 0.012, branco, 0.09 + i * 0.12, 0.93, -0.02, a); cyl(0.038, 0.038, 0.035, mat(c), 0.09 + i * 0.12, 1.022, -0.02, a, 28); });
  cyl(0.055, 0.055, 0.17, mat(0xdfeaf0, { roughness: 0.12 }), -0.16, 0.865, 0.06, a, 28); cyl(0.058, 0.058, 0.02, escuro, -0.16, 0.96, 0.06, a, 28);
  for (const x of [-0.26, 0.26]) for (const z of [-0.19, 0.19]) cyl(0.045, 0.045, 0.03, escuro, x, 0.045, z, a).rotation.z = Math.PI / 2;
  cyl(0.016, 0.016, 0.16, cinza, 0, 1.28, -0.14, a); rbox(0.46, 0.32, 0.045, 0.014, mat(0x20262b, { roughness: 0.4 }), 0, 1.5, -0.12, a); plane(0.42, 0.2625, monTex, 0, 1.502, -0.0965, 0, {}, a);
  for (const k of [0, 1]) { const w = new THREE.Vector3(-0.2 + k * 0.05, 0.8, 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.rotation.y).add(a.position); tube([[w.x, w.y, w.z], [w.x + 0.12, 0.7 + k * 0.02, w.z - 0.02], [-0.2 + k * 0.05, 0.86, 1.02], [-0.03 + k * 0.05, 0.95, 0.8]], 0.011, mat(0xb9d3e4, { roughness: 0.45 }), g); }

  // banqueta
  cyl(0.17, 0.17, 0.05, escuro, 0.62, 0.52, 0.62, g, 36); cyl(0.022, 0.022, 0.42, inox, 0.62, 0.29, 0.62, g);
  for (let i = 0; i < 5; i++) { const q = i / 5 * Math.PI * 2, X = 0.62 + Math.cos(q) * 0.22, Z = 0.62 + Math.sin(q) * 0.22; tube([[0.62, 0.1, 0.62], [X, 0.06, Z]], 0.012, inox, g); cyl(0.024, 0.024, 0.02, escuro, X, 0.026, Z, g).rotation.z = Math.PI / 2; }

  // focos de teto: cúpula, braço articulado e lentes; as lentes são a lâmpada que acende
  const lamp = new THREE.MeshBasicMaterial({ color: 0xa9aca6, toneMapped: false }), H = ROOM.H;
  cyl(0.13, 0.15, 0.05, branco, 0, H - 0.03, 0.1, g, 36); cyl(0.03, 0.03, 0.34, branco, 0, H - 0.2, 0.1, g);
  for (const [x, y, z, r] of [[-0.05, 2.12, -0.5, 0.31], [0.42, 2.24, 0.5, 0.22]]) {
    const f = new THREE.Group(); f.position.set(x, y, z); g.add(f); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0.9, -0.2).sub(f.position).normalize());
    lathe([[0.001, 0.1], [r * 0.45, 0.09], [r * 0.75, 0.065], [r * 0.93, 0.036], [r, 0.012], [r * 1.02, 0], [r * 0.985, -0.01], [0.001, -0.006]], branco, 0, 0, 0, f, 48);
    const L = [[0, 0]]; for (let i = 0; i < 6; i++) L.push([Math.cos(i * Math.PI / 3) * r * 0.42, Math.sin(i * Math.PI / 3) * r * 0.42]); for (let i = 0; i < 12; i++) L.push([Math.cos((i + 0.5) * Math.PI / 6) * r * 0.77, Math.sin((i + 0.5) * Math.PI / 6) * r * 0.77]);
    const o = new THREE.Mesh(mergeGeometries(L.slice(1).map(([u, v]) => new THREE.CircleGeometry(r * 0.11, 20).rotateX(Math.PI / 2).translate(u, -0.0115, v))), lamp); f.add(o);
    cyl(0.018, 0.022, 0.09, cinza, 0, -0.05, 0, f); const yb = y < 2.2 ? 2.56 : 2.68, top = new THREE.Vector3(0, 0.09, 0).applyQuaternion(f.quaternion).add(f.position); tube([[0, yb, 0.1], [(x) * 0.6, yb, 0.1 + (z - 0.1) * 0.6], [top.x, yb - 0.03, top.z], [top.x, top.y + 0.12, top.z], [top.x, top.y, top.z]], 0.016, branco, g);
  }
  return lamp;
}
