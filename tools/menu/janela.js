// Janela da sala do menu com a mesma dinâmica da janela do quarto do OncoKit ([VISUAL3] e [VISUAL5] em oncokit.html):
// vista com profundidade (árvores perto, prédios longe, nuvens que andam), feixe de sol com poeira e cortinas que balançam.
// Mexeu na janela de um, confira o outro: os shaders são os mesmos. Lá a janela olha para -z; aqui, para +x (ver "giro").
import * as THREE from 'three';

const VISTA_VERT = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VISTA_FRAG = `uniform float uT; uniform float uZ; varying vec3 vW;
  vec3 giro(vec3 v) { return vec3(v.z, v.y, -v.x); }       // da parede da direita (+x) para o sistema da janela do OncoKit (-z)
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  vec3 layer(vec3 ro, vec3 rd, float D) { float t = (uZ - D - ro.z) / rd.z; return ro + rd * t; }
  void main() {
    vec3 ro = giro(cameraPosition), rd = normalize(giro(vW) - ro);
    vec3 hor = vec3(0.80, 0.85, 0.88), zen = vec3(0.42, 0.62, 0.82);
    vec3 sky = mix(hor, zen, smoothstep(-0.02, 0.45, rd.y));
    vec2 cu = vec2(rd.x / -rd.z, rd.y / -rd.z) * vec2(2.2, 4.0) + vec2(uT * 0.006, 0.0);
    float cl = vn(cu * 2.0) * 0.6 + vn(cu * 5.0) * 0.3 + vn(cu * 11.0) * 0.1;
    cl = smoothstep(0.52, 0.8, cl) * smoothstep(0.0, 0.12, rd.y + 0.04);
    vec3 col = mix(sky, vec3(0.92, 0.93, 0.94), cl * 0.85);
    // prédios a 90 m
    vec3 pb = layer(ro, rd, 90.0); float bi = floor(pb.x / 13.0); float bh = mix(-2.0, 9.0 + h1(bi + 11.0) * 9.0, step(0.25, h1(bi + 5.0))) * step(0.08, fract(pb.x / 13.0));
    if (pb.y < bh) { float sh = 0.55 + 0.25 * h1(bi + 7.0); vec3 bc = mix(vec3(0.62, 0.66, 0.70), vec3(0.78, 0.76, 0.72), h1(bi + 3.0)) * sh;
      vec2 wg = fract(vec2(pb.x / 2.2, pb.y / 3.0)); bc *= 1.0 - 0.1 * step(0.45, wg.x) * step(0.55, wg.y);
      col = mix(bc, hor, 0.5); }
    // árvores a 22 m (copas com ruído)
    vec3 pt = layer(ro, rd, 22.0); float ct = -2.2 + 2.6 * vn(vec2(pt.x * 0.35, 1.0)) + 1.2 * vn(vec2(pt.x * 1.1, 4.0));
    if (pt.y < ct) { float sh = vn(pt.xy * 1.8) * 0.6 + vn(pt.xy * 5.0) * 0.4; col = mix(vec3(0.16, 0.30, 0.14), vec3(0.42, 0.56, 0.26), sh) * (0.75 + 0.25 * smoothstep(ct - 3.0, ct, pt.y)); col = mix(col, hor, 0.12); }
    gl_FragColor = vec4(min(col, vec3(0.9)), 1.0);
  }`;

/** x: plano da vidraça; z, y, w, h: centro e tamanho; sol: direção em que a luz anda. Devolve o laço e o liga/desliga do óculos. */
export function janela({ scene, env, parede, x, y, z, w, h, sol, CALM, seeded, tex, metal, cyl }) {
  const uT = { value: 0 }, luz = new THREE.Group(); scene.add(luz);   // "luz": efeitos que não entram no reflexo da sala
  const vista = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { uT, uZ: { value: -parede } }, vertexShader: VISTA_VERT, fragmentShader: VISTA_FRAG }));
  vista.position.set(x, y, z); vista.rotation.y = -Math.PI / 2; env.add(vista);

  // --- feixe de sol (falso, aditivo) ---
  const z0 = z - w / 2 + 0.01, z1 = z + w / 2 - 0.01, y0 = y - h / 2 + 0.02, y1 = y + h / 2 - 0.02, P = (a, b) => new THREE.Vector3(x - 0.02, b, a);
  const pos = [], uv = [], nrm = [], L = 2.3;
  const quad = (a, b) => {                                 // faixa de luz: borda a→b na janela, estendida ao longo do feixe
    const a2 = a.clone().addScaledVector(sol, L), b2 = b.clone().addScaledVector(sol, L), n = b.clone().sub(a).cross(sol).normalize();
    for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [b2, 1, 1], [a, 0, 0], [b2, 1, 1], [a2, 0, 1]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); nrm.push(n.x, n.y, n.z); }
  };
  for (let i = 0; i <= 4; i++) { const a = z0 + (z1 - z0) * (0.1 + 0.8 * i / 4); quad(P(a, y0), P(a, y1)); }
  for (let i = 0; i <= 3; i++) { const b = y0 + (y1 - y0) * (0.1 + 0.8 * i / 3); quad(P(z0, b), P(z1, b)); }
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('normal', F(nrm, 3));
  const feixe = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(1.0, 0.86, 0.64) }, uInt: { value: 0.07 } },
    vertexShader: `varying vec2 vUv; varying float vFace; void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal); vFace = abs(dot(n, normalize(cameraPosition - wp.xyz)));
      gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uInt; varying vec2 vUv; varying float vFace;
      void main() { float a = sin(3.14159 * vUv.x); a *= a * pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.06, vUv.y) * smoothstep(0.05, 0.45, vFace);
        gl_FragColor = vec4(uCol * a * uInt, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  feixe.renderOrder = 5; feixe.frustumCulled = false; luz.add(feixe);
  // brilho em volta da janela (o céu "estoura" um pouco, como numa foto)
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, h * 1.7), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    map: tex(128, 128, (c, W, H) => { const r = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2); r.addColorStop(0, 'rgba(255,236,205,0.07)'); r.addColorStop(0.55, 'rgba(255,226,190,0.025)'); r.addColorStop(1, 'rgba(255,220,180,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H); }) }));
  brilho.position.set(parede - 0.11, y, z); brilho.rotation.y = -Math.PI / 2; luz.add(brilho);

  // --- poeira no feixe: 160 partículas animadas só na GPU ---
  const N = 160, dp = new Float32Array(N * 3), seed = new Float32Array(N), r = seeded(41), uH = { value: 500 };
  for (let i = 0; i < N; i++) { const p = P(z0 + (z1 - z0) * r(), y0 + (y1 - y0) * r()).addScaledVector(sol, 0.15 + r() * 1.7); dp.set([p.x, p.y, p.z], i * 3); seed[i] = r(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const poeira = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uT, uH },
    vertexShader: `attribute float aSeed; uniform float uT; uniform float uH; varying float vA;
      void main() { vec3 p = position + vec3(sin(uT * 0.13 + aSeed * 40.0) * 0.06, sin(uT * 0.09 + aSeed * 23.0) * 0.05 - mod(uT * 0.004 + aSeed, 1.0) * 0.05, cos(uT * 0.11 + aSeed * 31.0) * 0.06);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (0.45 + 0.55 * sin(uT * (0.8 + aSeed) + aSeed * 50.0)) * smoothstep(0.25, 0.9, -mv.z);
        gl_PointSize = (0.0035 + aSeed * 0.003) * projectionMatrix[1][1] * uH / max(0.1, -mv.z); }`,
    fragmentShader: `varying float vA; void main() { float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, r) * vA * 0.55; gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  poeira.frustumCulled = false; luz.add(poeira);

  // --- cortinas claras que balançam devagar, com varão ---
  const cm = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.92, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  cm.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    `#include <begin_vertex>\n transformed.z += sin(uT * 0.7 + position.x * 7.0 + position.y * 1.7) * 0.0120 * clamp((0.6 - position.y) / 1.2, 0.0, 1.0);`); };
  cm.customProgramCacheKey = () => 'cortina';
  const topo = y + h / 2 + 0.115;
  for (const [cz, cw] of [[z - w / 2 - 0.17, 0.36], [z + w / 2 + 0.17, 0.36]]) {
    const c = new THREE.PlaneGeometry(cw, 1.2, 28, 8), p = c.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setZ(i, Math.sin(u * 46) * 0.02 * (0.7 + 0.3 * (0.6 - v) / 1.2)); }
    c.computeVertexNormals(); const m = new THREE.Mesh(c, cm); m.position.set(parede - 0.125, topo - 0.61, cz); m.rotation.y = -Math.PI / 2; m.receiveShadow = true; env.add(m);
  }
  const varao = cyl(0.009, 0.009, w + 0.8, metal(), parede - 0.125, topo, z, env, 12); varao.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), metal()); b.position.set(parede - 0.125, topo, z + s * (w / 2 + 0.4)); env.add(b); }

  return { luz,
    update(t, altura) { if (!CALM) uT.value = t; uH.value = altura / 2; },
    oculos(on) { feixe.visible = poeira.visible = !on; } };          // no óculos, como no OncoKit: sem feixe nem poeira (transparência sobreposta pesa)
}
