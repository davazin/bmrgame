# Gera a mão enluvada dos jogos (malha com ossos + relevo) e a embute em oncosafe.html, oncokit.html e na sala do menu.
#
# Malha de partida: "generic-hand" do pacote @webxr-input-profiles/assets (licença MIT, (c) 2019 Amazon), a mão padrão do WebXR,
# com um osso por articulação do rastreamento de mãos. Aqui ela ganha: dedos mais redondos, punho maciço da luva na mesma peça
# e texturas de relevo (dobras dos dedos, linhas da palma, tendões, contorno das unhas, rugas do látex) e de sombra nas dobras.
#
# Uso:  cd tools && npm install && python3 maos/gerar.py && npm run sala && python3 menu/gerar-index.py     (precisa de numpy e pillow)
import base64, io, json, os, re, struct
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
b = open(os.path.join(HERE, '..', 'node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/right.glb'), 'rb').read()
n = struct.unpack('<I', b[12:16])[0]; G = json.loads(b[20:20 + n]); BIN = b[28 + n:]
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]
    t = {5126: '<f4', 5121: 'u1', 5123: '<u2'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC4': 4, 'VEC3': 3, 'MAT4': 16}[a['type']]
    return np.frombuffer(BIN, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).astype(float if t == '<f4' else int)
at = G['meshes'][0]['primitives'][0]['attributes']
P, N, U, J, W = [acc(at[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')]
I = acc(G['meshes'][0]['primitives'][0]['indices']).reshape(-1, 3)
names = [G['nodes'][k]['name'] for k in G['skins'][0]['joints']]; NJ = len(names)
BIND = np.array([np.linalg.inv(m.reshape(4, 4).T) for m in acc(G['skins'][0]['inverseBindMatrices'])])
WM = np.zeros((len(P), NJ)); np.add.at(WM, (np.arange(len(P))[:, None], J), W); WM /= WM.sum(1, keepdims=True)

def weld(p): return np.unique(np.round(p, 6), axis=0, return_inverse=True)[1].ravel()
def smooth(p, f):
    w = weld(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); s = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(s, w[f[:, k]], fn)
    return unit(s)[w]

# 1) tira a tampa do pulso (o punho continua a malha a partir dali)
gn = unit(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])); I = I[~((gn[:, 1] > .8) & (P[I][:, :, 1].min(1) > .065))]
N = smooth(P, I)

# 2) divide só as arestas dos dedos e da borda do pulso, arredondando pela normal (Phong tessellation)
fing = [k for k, s in enumerate(names) if 'phalanx' in s or s.endswith('tip')]
fine = (WM[:, fing].sum(1) > .6) | (P[:, 1] > .066)
mid, add = {}, dict(P=[], N=[], U=[], W=[])
def cut(a, c):
    if not (fine[a] and fine[c]): return None
    k = (min(a, c), max(a, c))
    if k not in mid:
        m = (P[a] + P[c]) / 2; pr = lambda q: m - np.dot(m - P[q], N[q]) * N[q]
        mid[k] = len(P) + len(mid); add['P'].append(m * .25 + .75 * (pr(a) + pr(c)) / 2); add['N'].append(unit(N[a] + N[c]))
        add['U'].append((U[a] + U[c]) / 2); add['W'].append((WM[a] + WM[c]) / 2)
    return mid[k]
F = []
for a, c, d in I:
    x, y, z = cut(a, c), cut(c, d), cut(d, a); s = [q is not None for q in (x, y, z)]
    if sum(s) == 3: F += [(a, x, z), (x, c, y), (z, y, d), (x, y, z)]
    elif sum(s) == 0: F += [(a, c, d)]
    else:
        while not (s[0] and not s[2]): a, c, d, x, y, z = c, d, a, y, z, x; s = s[1:] + s[:1]     # gira até só ab (ou ab e bc) cortadas
        F += [(a, x, d), (x, c, y), (x, y, d)] if s[1] else [(a, x, d), (x, c, d)]
P, U, WM = np.vstack([P, add['P']]), np.vstack([U, add['U']]), np.vstack([WM, add['W']]); F = np.array(F)

# 3) punho maciço na mesma peça: a borda do pulso é puxada em anéis até a ponta, fechada e arredondada
w = weld(P); cnt = {}
for t in F:
    for k in range(3): cnt[(w[t[k]], w[t[(k + 1) % 3]])] = (t[k], t[(k + 1) % 3])
nxt = {k[0]: k[1] for k in cnt if (k[1], k[0]) not in cnt}; rep = {k[0]: cnt[k][0] for k in cnt if (k[1], k[0]) not in cnt}
s0 = min(nxt); loop = [s0]
while nxt[loop[-1]] != s0: loop.append(nxt[loop[-1]])
assert len(loop) == len(nxt); L = P[[rep[k] for k in loop]]; c0 = L.mean(0); FLAT = np.array([.3, .06])   # texel liso reservado no atlas
ang = np.arctan2((L[:, 0] - c0[0]) / .0195, (L[:, 2] - c0[2]) / .0268)
rings = [(.004, 1.012), (.009, .99), (.014, 1.014), (.019, .992), (.025, 1.01), (.035, 1.02), (.045, 1.05), (.07, 1.12), (.092, 1.19), (.098, 1.18), (.1025, 1.09), (.1055, .9), (.107, .54)]
base = len(P); nl = len(L); wr = np.eye(NJ)[names.index('wrist')]; V = [L]
for y, r in rings:
    k = min(1, y / .045); k = k * k * (3 - 2 * k); e = np.c_[np.sin(ang) * .0195, 0 * ang, np.cos(ang) * .0268]; o = L - c0
    ring = ((1 - k) * o * [1, 0, 1] + k * e) * r + c0; ring[:, 1] = (1 - k) * (L[:, 1] + y) + k * (c0[1] + y); V.append(ring)
V.append([[c0[0], c0[1] + .1074, c0[2]]]); V = np.vstack(V)
P = np.vstack([P, V]); U = np.vstack([U, np.tile(FLAT, (len(V), 1))]); WM = np.vstack([WM, np.vstack([WM[[rep[k] for k in loop]], np.tile(wr, (len(V) - nl, 1))])])
C = []; nr = len(rings) + 1
for r in range(nr - 1):
    for k in range(nl):
        a, c = base + r * nl + k, base + r * nl + (k + 1) % nl; C += [(c, a, a + nl), (c, a + nl, c + nl)]
C += [(base + (nr - 1) * nl + (k + 1) % nl, base + (nr - 1) * nl + k, len(P) - 1) for k in range(nl)]
nh = len(F); F = np.vstack([F, C]); N = smooth(P, F)
J4 = np.argsort(-WM, 1)[:, :4]; W4 = np.take_along_axis(WM, J4, 1); W4 /= W4.sum(1, keepdims=True)

# 4) sombra ambiente por vértice (raios na pose de repouso)
rng = np.random.default_rng(7); uq, inv = np.unique(np.round(P, 6), axis=0, return_inverse=True); inv = inv.ravel(); un = np.zeros_like(uq); un[inv] = N
A, E1, E2 = P[F[:, 0]], P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; dirs = unit(rng.normal(size=(40, 3))); ao = np.zeros(len(uq))
for d0 in dirs:
    d = np.where((un @ d0)[:, None] > 0, d0, -d0); o = uq + un * 6e-4
    for sg in (1, -1):
        q = np.flatnonzero(d[:, 0] * d0[0] * sg > 0); dd = d0 * sg; h = np.cross(dd, E2); det = (E1 * h).sum(1); ok = np.abs(det) > 1e-14; iv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        for part in np.array_split(q, 8):
            s = o[part][:, None] - A; u = (s * h).sum(2) * iv; qv = np.cross(s, E1); v = (qv @ dd) * iv; t = (qv * E2).sum(2) * iv
            ao[part] += (ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-5) & (t < .05)).any(1)
ao = (1 - ao / len(dirs))[inv]

# 5) relevo: altura h(p) em metros, na pose de repouso (mão direita: -Y dedos, -Z polegar, -X palma)
jn = lambda f, s: BIND[names.index(f'{f}-{s}')]
g = lambda x, s: np.exp(-(x / s) ** 2); ss = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (c - a), 0, 1))
FN = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']; SZ = [1.25, 1, 1, .95, .82]
def noise(p, f, seed):
    r = np.random.default_rng(seed); v = 0
    for _ in range(7): v = v + np.sin(p @ (unit(r.normal(size=3)) * f * r.uniform(.6, 1.5)) + r.uniform(0, 6.28))
    return v / 7
def spline(pts):
    p = np.array(pts); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for k in range(len(p) - 1):
        a, c, d, e = q[k:k + 4]; t = np.linspace(0, 1, 24)[:, None]; o.append(.5 * (2 * c + (d - a) * t + (2 * a - 5 * c + 4 * d - e) * t ** 2 + (3 * c - a - 3 * d + e) * t ** 3))
    return np.vstack(o)
PALM = [(spline([(.000, .056), (-.012, .042), (-.018, .022), (-.025, .004)]), .0010, .9), (spline([(-.008, -.0133), (-.0035, .0027), (.0027, .0195), (.0161, .039)]), .0010, .8),
        (spline([(-.005, -.014), (.0083, .0027), (.0279, .0083), (.0419, .0074)]), .0011, 1)]      # (y, z): coração, cabeça, vida
def risco(q, sp):                                           # distância à curva e posição ao longo dela (0..1)
    best, along = np.full(len(q), 9.), np.zeros(len(q))
    for k in range(0, len(sp) - 1, 3):
        a, c = sp[k], sp[min(k + 3, len(sp) - 1)]; t = np.clip(((q - a) @ (c - a)) / ((c - a) @ (c - a) + 1e-15), 0, 1); d = np.linalg.norm(q - a - t[:, None] * (c - a), axis=1)
        m = d < best; best[m] = d[m]; along[m] = (k + 3 * t[m]) / (len(sp) - 1)
    return best, along
def height(p, nn, wf):
    h = np.zeros(len(p)); cav = np.zeros(len(p)); yz = p[:, 1:]
    pal = ss(.15, .6, -nn[:, 0]) * (1 - wf.max(1)) ; dor = ss(.1, .6, nn[:, 0])
    for sp, s, k in PALM:
        dist, al = risco(yz, sp); e = g(dist, s) * k * pal * ss(0, .18, al) * ss(1, .7, al); h -= e * 4.6e-4; cav += e * .38; h += g(dist - .003, .002) * pal * 1.2e-4
    for f in range(5):
        m = wf[:, f]; S = SZ[f]; seq = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] if f else ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']
        for k in (1, 2):
            B = jn(FN[f], seq[k]); q = (p - B[:3, 3]) @ B[:3, :3]; up = nn @ B[:3, 1]; under, over = ss(.05, .5, -up) * m, ss(.15, .65, up) * m
            for off, s, a in ([(-.0011, .00055, 1), (.0013, .0005, .75)] if k == 1 else [(0, .00055, 1)]):              # dobras de flexão
                e = g(q[:, 2] - off * S - 12 * q[:, 0] ** 2, s) * under * a; h -= e * 4.2e-4; cav += e * .5
            h += under * g(np.abs(q[:, 2]) - .0065 * S, .003) * 1.8e-4                                                       # polpas entre as dobras
            a = 1 if k == 1 else .6; z = q[:, 2] - .001                                                                      # rugas em cima da articulação
            for o_ in np.array([-.0042, -.0021, 0, .0021, .0042]) * S * (1 if k == 1 else .75):
                bow = 22 * q[:, 0] ** 2 * np.sign(o_); e = g(z - o_ - bow, .00055) * over * a * g(o_, .005 * S) * g(q[:, 0], .0065 * S); h -= e * 3.0e-4; cav += e * .3
        B = jn(FN[f], 'tip'); q = (p - B[:3, 3]) @ B[:3, :3]; up = ss(.1, .5, nn @ B[:3, 1]) * m                             # unha marcada sob o látex
        hw, hl, r = .0052 * S, .0058 * S, .0034 * S; dx, dz = np.abs(q[:, 0]) - hw + r, np.abs(q[:, 2] - .001) - hl + r
        sd = np.hypot(np.maximum(dx, 0), np.maximum(dz, 0)) + np.minimum(np.maximum(dx, dz), 0) - r
        h += ss(.0006, -.0006, sd) * up * 2.8e-4; e = g(sd - .0006, .0006) * up; h -= e * 1.2e-4; cav += e * .28
        if f:                                                                                                               # tendão e base do dedo
            a, c = jn(FN[f], 'phalanx-proximal')[1:3, 3], np.array([.05, .009 + (f - 2.4) * .006]); t = np.clip(((yz - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1)
            dist = np.linalg.norm(yz - (a + t[:, None] * (c - a)), axis=1); h += g(dist, .0024) * dor * ss(0, .12, t) * ss(.95, .5, t) * 5.5e-4
            B = jn(FN[f], 'phalanx-proximal'); q = (p - B[:3, 3]) @ B[:3, :3]; e = g(q[:, 2] + .0205 * S, .0006) * ss(.05, .5, -(nn @ B[:3, 1])) * m; h -= e * 3.6e-4; cav += e * .45
    y = p[:, 1] + .0016 * noise(p, 260, 3)                                                                                  # látex franzido no pulso
    for o_, a in ((.047, .6), (.053, 1), (.0595, .8), (.066, .6)): e = g(y - o_, .0011) * a * np.clip(.55 + 1.3 * noise(p, 110, int(o_ * 1e4)), 0, 1); h -= e * 3.5e-4; cav += e * .22
    th = np.array([0, -.35, .94]); web = g(np.linalg.norm(p - [.018, -.002, -.024], axis=1), .016); h += web * np.sin((p @ th) * 2100 + 2 * noise(p, 300, 5)) * 5e-5   # pregas junto ao polegar
    return h + 3.2e-5 * noise(p * [1, .45, 1], 1500, 1) + 1.1e-5 * noise(p, 4200, 2), np.clip(cav, 0, 1)

S = 1024; PX = np.zeros((S, S, 3)); PX[:] = [0, 0, 1]; CV = np.ones((S, S)); done = np.zeros((S, S), bool)
grp = np.stack([WM[:, [k for k in fing if names[k].startswith(f + '-')]].sum(1) for f in FN], 1)
pts, nor, wfs, aos, frames, where = [], [], [], [], [], []
for t in F[:nh]:
    uv = U[t] * S - .5; lo, hi = np.floor(uv.min(0)).astype(int) - 1, np.ceil(uv.max(0)).astype(int) + 2
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); M = np.linalg.inv(np.c_[uv, np.ones(3)].T); bc = np.stack([X.ravel(), Y.ravel(), np.ones(X.size)], 1) @ M.T
    q = (bc.min(1) > -1e-6) & (X.ravel() >= 0) & (Y.ravel() >= 0) & (X.ravel() < S) & (Y.ravel() < S)
    if not q.any(): continue
    bc = bc[q]; e1, e2 = P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]; d1, d2 = U[t[1]] - U[t[0]], U[t[2]] - U[t[0]]; inv2 = np.linalg.inv(np.array([d1, d2])); Pu, Pv = inv2 @ np.array([e1, e2])
    gr = np.linalg.pinv(np.array([Pu, Pv])); k = 1 / max(np.linalg.norm(Pu), np.linalg.norm(Pv)); mg = max(np.linalg.norm(gr[:, 0]), np.linalg.norm(gr[:, 1]))
    pts.append(bc @ P[t]); nor.append(unit(bc @ N[t])); wfs.append(bc @ grp[t]); aos.append(bc @ ao[t]); frames.append(np.tile(np.r_[Pu, Pv, mg], (len(bc), 1))); where.append(np.c_[Y.ravel()[q], X.ravel()[q]])
pts, nor, wfs, aos, frames, where = map(np.concatenate, (pts, nor, wfs, aos, frames, where)); eps = 6e-5
def H(p): return [np.concatenate(z) for z in zip(*[height(a, c, np.clip(d, 0, 1)) for a, c, d in zip(*[np.array_split(x, 24) for x in (p, nor, wfs)])])]
h0, cav = H(pts); grad = np.zeros_like(pts); t1 = unit(np.cross(nor, [.3, .5, .81])); t2 = np.cross(nor, t1)
for t in (t1, t2): grad += ((H(pts + t * eps)[0] - H(pts - t * eps)[0]) / (2 * eps))[:, None] * t
# mesma base tangente que o Three.js deduz das UVs: n' = n - (dh/du)∇u - (dh/dv)∇v, com ∇u e ∇v na mesma escala
nx, ny = -(grad * frames[:, :3]).sum(1) * frames[:, 6], -(grad * frames[:, 3:6]).sum(1) * frames[:, 6]
r, c = where.T; PX[r, c] = unit(np.stack([nx, ny, np.ones(len(nx))], 1)); liso = .97; k = ss(.045, .064, pts[:, 1])      # perto do punho a sombra converge para o tom do punho
CV[r, c] = np.clip(((1 - k) * (.5 + .5 * np.clip(aos * 1.15, 0, 1)) + k * liso) * (1 - .55 * cav), 0, 1); done[r, c] = True
for _ in range(10):                                         # margem em volta de cada ilha, para o mipmap não puxar o fundo
    for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
        d2 = np.roll(done, sh, ax) & ~done; PX[d2] = np.roll(PX, sh, ax)[d2]; CV[d2] = np.roll(CV, sh, ax)[d2]; done |= d2
fy, fx = (FLAT[::-1] * S).astype(int); CV[fy - 24:fy + 24, fx - 24:fx + 24] = liso
PX[fy - 24:fy + 24, fx - 24:fx + 24] = [0, 0, 1]
def jpg(a, q, **k): f = io.BytesIO(); a.save(f, 'JPEG', quality=q, **k); return base64.b64encode(f.getvalue()).decode()
nm = Image.fromarray(np.round((PX * .5 + .5) * 255).astype('u1')); cv = Image.fromarray(np.round(CV * 255).astype('u1')).resize((512, 512), Image.BOX)

# 6) pacote binário: posição i16 (÷ 32767 × 0,2 m), normal i8, uv u16, ossos u8, pesos u8, índices u16
W8 = np.round(W4 * 255).astype(int); W8[:, 0] += 255 - W8.sum(1)
raw = b''.join(a.tobytes() for a in (np.round(P / .2 * 32767).astype('<i2'), np.round(U * 65535).astype('<u2'), F.astype('<u2'), np.round(N * 127).astype('i1'), J4.astype('u1'), W8.astype('u1')))
rest = [[round(float(x), 5) for x in m[:3, 3]] + [round(float(x), 5) for x in m[:3, :3].T.ravel()] for m in BIND]
dados = ('/*! Malha da mão derivada de generic-hand, @webxr-input-profiles/assets 1.0.20, licença MIT, Copyright (c) 2019 Amazon; texto em tools/maos/LICENCA-generic-hand.md */\n'
         f'const MAO_ARQ = {{ nv: {len(P)}, ni: {F.size}, ossos: {json.dumps(names)},\n  repouso: {json.dumps(rest, separators=(",", ":"))},   // origem + eixos X, Y, Z\n'
         f'  malha: "{base64.b64encode(raw).decode()}",\n  relevo: "{jpg(nm, 86, subsampling=0)}",\n  sombra: "{jpg(cv, 82)}" }};\n')
mao = open(os.path.join(HERE, 'mao.js')).read()
open(os.path.join(HERE, '..', 'menu', 'mao-luva.js'), 'w').write("// GERADO por tools/maos/gerar.py (não editar aqui; o código está em tools/maos/mao.js)\nimport * as THREE from 'three';\n" + dados + mao + 'export { MaoLuva };\n')
INI, FIM = '// [MÃO] >>> gerado por tools/maos/gerar.py (não editar aqui; o código está em tools/maos/mao.js)\n', '// [MÃO] <<<\n'
for f in ('oncosafe.html', 'oncokit.html'):
    p = os.path.join(ROOT, f); t = open(p, newline='').read(); a, z = t.index(INI), t.index(FIM); open(p, 'w', newline='').write(t[:a] + INI + dados + mao + t[z:])
print(len(P), 'vértices,', len(F), 'triângulos;', round(len(dados) / 1024), 'KB')
if os.environ.get('MAO_DEBUG'): nm.save('/tmp/h/nm.png'); cv.save('/tmp/h/cv.png')
