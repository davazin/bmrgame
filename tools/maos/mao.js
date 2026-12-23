// Mão enluvada: malha única com um osso por articulação (nomes do WebXR), com o punho maciço na mesma peça.
// Uma malha por lado; a esquerda é o espelho da direita. As geometrias e texturas são compartilhadas por todas as mãos.
const maoLado = [null, null], maoTex = {};
function maoTextura(b64, cor) {
  const t = new THREE.Texture(), img = new Image(); t.flipY = false; t.anisotropy = 4; if (cor) t.colorSpace = THREE.SRGBColorSpace;
  img.onload = () => { t.image = img; t.needsUpdate = true; }; img.src = 'data:image/jpeg;base64,' + b64; return t;
}
function maoDados(esq) {
  if (maoLado[+esq]) return maoLado[+esq];
  const A = MAO_ARQ, s = esq ? -1 : 1, bin = Uint8Array.from(atob(A.malha), c => c.charCodeAt(0)).buffer; let o = 0;
  const ler = (T, n) => { const a = new T(bin, o, n); o += a.byteLength; return a; };
  const p = Float32Array.from(ler(Int16Array, A.nv * 3), v => v / 32767 * 0.2), uv = ler(Uint16Array, A.nv * 2), ix = ler(Uint16Array, A.ni).slice();
  const n = Float32Array.from(ler(Int8Array, A.nv * 3), v => v / 127), si = ler(Uint8Array, A.nv * 4), sw = ler(Uint8Array, A.nv * 4);
  if (esq) { for (let k = 0; k < p.length; k += 3) { p[k] *= -1; n[k] *= -1; } for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } }
  const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(ix, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  const v3 = (r, k) => new THREE.Vector3(r[k], r[k + 1], r[k + 2]), m = new THREE.Matrix4();
  const rep = A.repouso.map(r => { const q = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(v3(r, 3), v3(r, 6), v3(r, 9))); if (esq) q.set(q.x, -q.y, -q.z, q.w); return { p: v3(r, 0).multiply(new THREE.Vector3(s, 1, 1)), q }; });
  const inv = rep.map(r => new THREE.Matrix4().compose(r.p, r.q, new THREE.Vector3(1, 1, 1)).invert());
  const id = {}; A.ossos.forEach((nome, k) => { id[nome] = k; });
  return maoLado[+esq] = { geo, rep, inv, id };
}
const _mA = new THREE.Vector3(), _mB = new THREE.Vector3(), _mC = new THREE.Vector3(), _mM = new THREE.Matrix4(), _mQ = new THREE.Quaternion(), _mR = new THREE.Quaternion();
const MAO_DEDOS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], MAO_SEG = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const MAO_POLEGAR = ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].map(s => 'thumb-' + s);
const MAO_DESVIO = new THREE.Vector3(-0.005, 0.02, -0.015);   // da pose de repouso para o espaço do controle
class MaoLuva {
  constructor(parent, mat) {
    maoTex.relevo ??= maoTextura(MAO_ARQ.relevo); maoTex.sombra ??= maoTextura(MAO_ARQ.sombra, true);
    mat.normalMap = maoTex.relevo; mat.map = maoTex.sombra;
    this.lados = [false, true].map(esq => {
      const d = maoDados(esq), bones = d.rep.map(() => new THREE.Bone()), mesh = new THREE.SkinnedMesh(d.geo, mat);
      bones.forEach((b, k) => { b.position.copy(d.rep[k].p); b.quaternion.copy(d.rep[k].q); mesh.add(b); });
      mesh.bind(new THREE.Skeleton(bones, d.inv), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = !esq; parent.add(mesh);
      return { d, bones, mesh };
    });
  }
  lado(esq) { this.lados[0].mesh.visible = !esq; this.lados[1].mesh.visible = !!esq; return this.lados[+!!esq]; }
  // rastreamento de mãos: cada osso segue a sua articulação real
  rastreada(joints, esq) {
    const { d, bones } = this.lado(esq);
    for (const n in d.id) { const j = joints[n]; if (j) { bones[d.id[n]].position.copy(j.position); bones[d.id[n]].quaternion.copy(j.quaternion); } }
  }
  // controle: dedos = 4 cadeias de 4 pontos (nó do dedo → ponta), polegar = 4 pontos, no espaço do controle
  controle(dedos, polegar, esq) {
    const L = this.lado(esq), { d, bones } = L, sx = esq ? -1 : 1;
    for (const n of ['wrist', ...MAO_DEDOS.map(f => f + '-metacarpal')]) { const k = d.id[n]; bones[k].position.set(MAO_DESVIO.x * sx, MAO_DESVIO.y, MAO_DESVIO.z).add(d.rep[k].p); bones[k].quaternion.copy(d.rep[k].q); }
    MAO_DEDOS.forEach((f, i) => this.cadeia(L, MAO_SEG.map(s => `${f}-${s}`), dedos[i], true));
    this.cadeia(L, MAO_POLEGAR, polegar, false);
  }
  cadeia({ d, bones }, nomes, pts, dobra) {
    const k = nomes.map(n => d.id[n]);
    for (let s = 0; s < 4; s++) {
      const a = Math.min(s, 2), dir = _mB.subVectors(pts[a + 1], pts[a]).normalize(), rep = _mA.subVectors(d.rep[k[a + 1]].p, d.rep[k[a]].p).normalize();
      if (dobra) { this.base(rep, _mQ).invert(); this.base(dir, _mR).multiply(_mQ); } else _mR.setFromUnitVectors(rep, dir);   // dedos dobram sempre em torno do eixo Z do controle
      bones[k[s]].quaternion.copy(_mR).multiply(d.rep[k[s]].q); bones[k[s]].position.copy(pts[s]);
      if (s === 3) bones[k[3]].position.addScaledVector(dir, -0.0045);                                                       // o osso da ponta fica dentro da polpa
    }
  }
  base(dir, q) { const z = new THREE.Vector3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(); return q.setFromRotationMatrix(_mM.makeBasis(_mC.crossVectors(dir, z), dir, z)); }
}
