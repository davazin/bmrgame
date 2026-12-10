// [MENU-VR] Menu BMR VR Games dentro do óculos: sala neutra, logo BMR e dois painéis para escolher o jogo com o raio do controle.
// Este arquivo só é usado pelo index.html (botão "Escolher dentro do VR"). Para desfazer o recurso basta apagar este arquivo,
// a pasta lib/ e o bloco [MENU-VR] do index.html; os jogos continuam funcionando sem ele.
import * as THREE from './lib/three.module.min.js';

const TX = {
  sub: ['Treinamentos em realidade virtual da BMR Medical', 'Virtual reality training by BMR Medical', 'Entrenamientos en realidad virtual de BMR Medical'],
  pick: ['APONTE E APERTE O GATILHO PARA ESCOLHER', 'POINT AND PULL THE TRIGGER TO CHOOSE', 'APUNTA Y APRIETA EL GATILLO PARA ELEGIR'],
  play: ['Jogar', 'Play', 'Jugar'], train: ['TREINAMENTO', 'TRAINING', 'ENTRENAMIENTO'],
  load: ['Carregando o jogo…', 'Loading the game…', 'Cargando el juego…'],
  hint: ['Ao abrir, toque em "Entrar em VR" para continuar no óculos', 'When it opens, tap "Enter VR" to continue in the headset', 'Al abrir, toca "Entrar en VR" para seguir en el visor'],
  exit: ['Sair do VR', 'Exit VR', 'Salir de VR'], music: ['♪ Música', '♪ Music', '♪ Música'], of: ['de', 'of', 'de'],
};
const LANGS = ['pt', 'en', 'es'];
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; }
  if (line) g.fillText(line, x, y); return y + lh;
}
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
function svgWhite(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="#ffffff" ')); }

// Painel = plano com textura de canvas (texto nítido: anisotropia máxima + mipmaps)
function panel(renderer, w, h, pxW) {
  const c = document.createElement('canvas'); c.width = pxW; c.height = Math.round(pxW * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.userData.g = c.getContext('2d'); m.userData.tex = tex; m.userData.c = c;
  return m;
}

/**
 * Abre o menu 3D.
 *  opts.games: [{ id, name, href, sub[3], tx[3], chips[[3],[3]], c1, c2 }]
 *  opts.logo:  URL da logo BMR (PNG 1600x341)
 *  opts.lang:  'pt' | 'en' | 'es';  opts.onLang(l)
 *  opts.preview: true = desenha na tela com o mouse (teste sem óculos); senão precisa de uma XRSession já pedida (opts.session)
 */
export async function startMenuVR(opts) {
  let LANG = LANGS.includes(opts.lang) ? opts.lang : 'pt';
  const L = a => a[LANGS.indexOf(LANG)];
  const games = opts.games;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'menuVRCanvas';
  Object.assign(renderer.domElement.style, { position: 'fixed', inset: '0', zIndex: 20 });
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 80);
  camera.position.set(0, 1.6, 0); camera.lookAt(0, 1.45, -2);
  scene.add(camera);

  // --- sala neutra: céu em degradê claro + piso em grade que some na distância (só materiais básicos: leve no Quest)
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#cfe3f1'); gr.addColorStop(0.45, '#f4f9fc'); gr.addColorStop(0.52, '#e6eff5'); gr.addColorStop(1, '#c9dbe8');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false })));
  }
  {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    g.strokeStyle = 'rgba(0,91,154,0.35)'; g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    g.globalCompositeOperation = 'destination-in';
    const rg = g.createRadialGradient(512, 512, 60, 512, 512, 512); rg.addColorStop(0, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
    const t = new THREE.CanvasTexture(c); t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; scene.add(floor);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ color: 0x005b9a, transparent: true, opacity: 0.12 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.004; scene.add(disc);
  }

  const logoImg = opts.logo ? await loadImg(opts.logo) : null;
  const icons = await Promise.all(games.map(g => loadImg(svgWhite(g.svg))));

  // --- cabeçalho: logo BMR + BMR VR GAMES
  const head = panel(renderer, 1.9, 0.62, 2048);
  head.position.set(0, 2.26, -2.3);
  scene.add(head);
  function drawHead() {
    const { g, c } = head.userData, W = c.width;
    g.clearRect(0, 0, W, c.height);
    if (logoImg) { const lh = 250, lw = lh * logoImg.width / logoImg.height; g.drawImage(logoImg, (W - lw) / 2, 10, lw, lh); }
    g.font = `900 150px ${FONT}`; g.textBaseline = 'alphabetic';
    const t1 = 'BMR', t2 = ' VR GAMES'; g.letterSpacing = '18px';
    const w1 = g.measureText(t1).width + 70, w2 = g.measureText(t2).width, x0 = (W - w1 - w2) / 2, yb = 460;
    const pill = g.createLinearGradient(x0, 0, x0 + w1, 0); pill.addColorStop(0, '#0a5fa8'); pill.addColorStop(1, '#13ad94');
    g.fillStyle = pill; rrect(g, x0, yb - 140, w1, 172, 34); g.fill();
    g.fillStyle = '#fff'; g.fillText(t1, x0 + 35, yb); g.fillStyle = '#0b2d4a'; g.fillText(t2, x0 + w1, yb);
    g.letterSpacing = '0px'; g.font = `500 52px ${FONT}`; g.fillStyle = '#4a6175'; g.textAlign = 'center';
    g.fillText(L(TX.sub), W / 2, 560); g.textAlign = 'left';
    head.userData.tex.needsUpdate = true;
  }

  const hint = panel(renderer, 1.6, 0.07, 1600);
  hint.position.set(0, 1.85, -2.0); scene.add(hint);
  function drawHint(text) {
    const { g, c } = hint.userData; g.clearRect(0, 0, c.width, c.height);
    g.font = `800 40px ${FONT}`; g.letterSpacing = '6px'; g.fillStyle = '#4a6175'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2); g.letterSpacing = '0px'; g.textAlign = 'left'; hint.userData.tex.needsUpdate = true;
  }

  // --- cartões dos jogos (com moldura que acende quando o raio passa por cima)
  const hits = [];
  const CW = 0.92, CH = 0.84;
  const cards = games.map((gm, i) => {
    const grp = new THREE.Group();
    const x = (i - (games.length - 1) / 2) * 1.04;
    grp.position.set(x, 1.32, -1.85); grp.rotation.y = -x * 0.32;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(CW + 0.05, CH + 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(gm.c2), transparent: true, opacity: 0 }));
    glow.position.z = -0.004; grp.add(glow);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(CW + 0.03, CH + 0.03), new THREE.MeshBasicMaterial({ color: 0x10304a, transparent: true, opacity: 0.12 }));
    shadow.position.set(0.01, -0.015, -0.008); grp.add(shadow);
    const p = panel(renderer, CW, CH, 1024); grp.add(p);
    scene.add(grp);
    const card = { gm, grp, p, glow, hover: 0, icon: icons[i], kind: 'card' };
    p.userData.hit = card; hits.push(p);
    return card;
  });
  function drawCard(card) {
    const { g, c } = card.p.userData, { gm } = card, W = c.width, H = c.height, R = 44;
    g.clearRect(0, 0, W, H);
    g.save(); rrect(g, 4, 4, W - 8, H - 8, R); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    const hg = g.createLinearGradient(0, 0, W, 300); hg.addColorStop(0, gm.c1); hg.addColorStop(1, gm.c2);
    g.fillStyle = hg; g.fillRect(0, 0, W, 300);
    if (card.icon) g.drawImage(card.icon, 56, 70, 160, 160);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    g.font = `800 104px ${FONT}`; g.fillText(gm.name, 250, 160);
    g.font = `700 34px ${FONT}`; g.letterSpacing = '5px'; g.globalAlpha = 0.92; g.fillText(L(gm.sub).toUpperCase(), 254, 222); g.globalAlpha = 1; g.letterSpacing = '0px';
    g.fillStyle = '#34506a'; g.font = `500 48px ${FONT}`;
    let y = wrap(g, L(gm.tx), 56, 400, W - 112, 62);
    g.font = `700 36px ${FONT}`; let x = 56; y += 22;
    for (const ch of gm.chips) { const t = L(ch), w = g.measureText(t).width + 40; g.fillStyle = gm.chipBg; if (x + w > W - 56) { x = 56; y += 70; } rrect(g, x, y - 42, w, 60, 30); g.fill(); g.fillStyle = gm.chipFg; g.fillText(t, x + 20, y); x += w + 14; }
    g.font = `700 36px ${FONT}`; g.fillStyle = '#4a6175'; if (gm.meta) g.fillText(gm.meta, 56, y + 72);
    const by = H - 160, bg = g.createLinearGradient(0, by, 0, by + 112); bg.addColorStop(0, gm.c2); bg.addColorStop(1, gm.c1);
    g.fillStyle = bg; rrect(g, 56, by, W - 112, 112, 26); g.fill();
    g.fillStyle = '#fff'; g.font = `800 50px ${FONT}`; g.textAlign = 'center'; g.fillText(`${L(TX.play)} ${gm.name} →`, W / 2, by + 74); g.textAlign = 'left';
    g.restore();
    card.p.userData.tex.needsUpdate = true;
  }

  // --- idioma e sair
  const smallBtns = [];
  function smallBtn(label, x, kind, val) {
    const w = kind === 'lang' ? 0.16 : 0.3;   // [MELHORIAS] botões maiores para mirar com o raio
    const p = panel(renderer, w, 0.11, Math.round(w * 1400));
    p.position.set(x, 0.8, -1.7); p.rotation.x = -0.35; scene.add(p);
    const b = { p, kind, val, label, hover: 0 }; p.userData.hit = b; hits.push(p); smallBtns.push(b); return b;
  }
  LANGS.forEach((l, i) => smallBtn(l.toUpperCase(), -0.62 + i * 0.18, 'lang', l));
  if (opts.music) smallBtn('', 0.14, 'music');
  smallBtn('', 0.5, 'exit');
  function drawSmall(b) {
    const { g, c } = b.p.userData, on = (b.kind === 'lang' && b.val === LANG) || (b.kind === 'music' && opts.music.on);
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = on ? '#005b9a' : (b.hover > 0.5 ? '#ffffff' : 'rgba(255,255,255,0.85)');
    rrect(g, 3, 3, c.width - 6, c.height - 6, 24); g.fill();
    g.strokeStyle = b.hover > 0.5 ? '#1478c2' : '#b8cad8'; g.lineWidth = b.hover > 0.5 ? 12 : 5; g.stroke();
    g.fillStyle = on ? '#fff' : '#34506a'; g.font = `800 ${Math.round(c.height * 0.42)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.kind === 'exit' ? L(TX.exit) : b.kind === 'music' ? L(TX.music) : b.label, c.width / 2, c.height / 2 + 2);
    b.p.userData.tex.needsUpdate = true;
  }

  // --- painel de carregamento (aparece no lugar dos cartões depois da escolha)
  const loadP = panel(renderer, 1.5, 0.84, 1600); loadP.position.set(0, 1.4, -1.9); loadP.visible = false; scene.add(loadP);
  const barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.018), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  const barGeo = new THREE.PlaneGeometry(0.7, 0.018); barGeo.translate(0.35, 0, 0);
  const bar = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const pctP = panel(renderer, 0.9, 0.06, 1000); pctP.position.set(0, -0.215, 0.003);
  barBg.position.set(0, -0.12, 0.002); bar.position.set(-0.35, -0.12, 0.003); bar.scale.x = 0.001; loadP.add(barBg, bar, pctP);
  let loadPct = 0, shownPct = -1, loadTxt = '';
  function drawPct() {
    const { g, c } = pctP.userData; g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(loadTxt, c.width / 2, c.height / 2); g.textAlign = 'left';
    pctP.userData.tex.needsUpdate = true;
  }
  function drawLoad(card) {
    const { g, c } = loadP.userData, W = c.width, H = c.height, gm = card.gm;
    g.clearRect(0, 0, W, H); rrect(g, 4, 4, W - 8, H - 8, 60);
    const rg = g.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H / 2, W * 0.6); rg.addColorStop(0, gm.c2); rg.addColorStop(1, gm.c1);
    g.fillStyle = rg; g.fill();
    if (card.icon) g.drawImage(card.icon, W / 2 - 90, 90, 180, 180);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `800 40px ${FONT}`; g.letterSpacing = '10px'; g.globalAlpha = 0.85; g.fillText(L(TX.train), W / 2, 340); g.globalAlpha = 1; g.letterSpacing = '0px';
    g.font = `900 150px ${FONT}`; g.fillText(gm.name, W / 2, 490);
    g.font = `500 44px ${FONT}`; g.fillText(L(TX.load), W / 2, 590);
    g.font = `500 34px ${FONT}`; g.globalAlpha = 0.85; g.fillText(L(TX.hint), W / 2, 830); g.globalAlpha = 1; g.textAlign = 'left';
    loadP.userData.tex.needsUpdate = true;
  }

  function drawAll() { drawHead(); drawHint(L(TX.pick)); cards.forEach(drawCard); smallBtns.forEach(drawSmall); }
  drawAll();

  // --- raios dos controles (ou das mãos) e cursor
  const ray = new THREE.Raycaster();
  const pointers = [];
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const rayMat = new THREE.LineBasicMaterial({ color: 0x005b9a, transparent: true, opacity: 0.8 });
  const dotGeo = new THREE.CircleGeometry(0.012, 24), dotMat = new THREE.MeshBasicMaterial({ color: 0x005b9a, depthTest: false });
  function addPointer(obj) {
    const line = new THREE.Line(rayGeo, rayMat); line.scale.z = 3; obj.add(line);
    const dot = new THREE.Mesh(dotGeo, dotMat); dot.renderOrder = 10; dot.visible = false; scene.add(dot);
    const pt = { obj, line, dot, hit: null, gp: null }; pointers.push(pt); return pt;
  }
  let picked = null, ending = false;
  const tmpM = new THREE.Matrix4();
  function pulse(pt, v, ms) { try { pt.gp?.hapticActuators?.[0]?.pulse(v, ms); } catch (e) {} }
  function select(pt) {
    if (picked || !pt.hit) return;
    opts.sfx?.click();
    const h = pt.hit;
    if (h.kind === 'card') pick(h, pt);
    else if (h.kind === 'lang') { LANG = h.val; opts.onLang?.(LANG); drawAll(); pulse(pt, 0.4, 40); }
    else if (h.kind === 'music') { opts.music.toggle(); smallBtns.forEach(drawSmall); pulse(pt, 0.4, 40); }
    else if (h.kind === 'exit') { pulse(pt, 0.4, 40); quit(); }
  }

  function pick(card, pt) {
    picked = card; pulse(pt, 0.8, 80);
    drawLoad(card); loadP.visible = true; loadP.scale.setScalar(0.85);
    cards.forEach(c => c.grp.visible = false); smallBtns.forEach(b => b.p.visible = false); hint.visible = false;
    opts.music?.stop(1.5); opts.onPick?.(card.gm);
    const fmt = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', LANG === 'en' ? '.' : ',') + ' MB';
    const loading = opts.load ? opts.load(card.gm.href, (p, got, size) => { loadPct = p; loadTxt = size ? `${Math.round(p * 100)}% · ${fmt(got)} ${L(TX.of)} ${fmt(size)}` : ''; }) : new Promise(r => setTimeout(r, 900));
    loading.then(() => new Promise(r => setTimeout(r, 300))).then(() => {
      ending = true;
      const go = () => { location.href = card.gm.href + (card.gm.href.includes('?') ? '&' : '?') + 'vr'; };
      if (session) session.end().catch(() => {}).finally(go); else go();
    });
  }

  let session = opts.session || null;
  function quit() {
    if (session) session.end().catch(() => {}); else cleanup();
  }
  function cleanup() {
    renderer.setAnimationLoop(null); renderer.domElement.remove(); removeEventListener('resize', onResize);
    renderer.dispose(); opts.onExit?.();
  }

  if (session) {
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
    try { renderer.xr.setFoveation(1); } catch (e) {}
    await renderer.xr.setSession(session);
    for (let i = 0; i < 2; i++) {
      const ctl = renderer.xr.getController(i); scene.add(ctl);
      const pt = addPointer(ctl);
      ctl.addEventListener('connected', e => { pt.gp = e.data.gamepad || null; pt.line.visible = e.data.targetRayMode === 'tracked-pointer' || !!e.data.hand; });
      ctl.addEventListener('selectstart', () => select(pt));
    }
    session.addEventListener('end', () => { if (!ending) cleanup(); });
  } else {
    // pré-visualização sem óculos: o mouse faz o papel do raio
    const pt = addPointer(new THREE.Object3D()); pt.line.visible = false; pt.mouse = new THREE.Vector2(-9, -9);
    renderer.domElement.addEventListener('pointermove', e => pt.mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
    renderer.domElement.addEventListener('click', e => { pt.mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); updatePointer(pt); select(pt); });
    addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { removeEventListener('keydown', esc); quit(); } });
  }
  function onResize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
  addEventListener('resize', onResize);

  function updatePointer(pt) {
    if (pt.mouse) ray.setFromCamera(pt.mouse, camera);
    else { tmpM.identity().extractRotation(pt.obj.matrixWorld); ray.ray.origin.setFromMatrixPosition(pt.obj.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(tmpM); }
    const vis = hits.filter(h => h.visible && (!h.parent || h.parent.visible));
    const hit = picked ? null : ray.intersectObjects(vis, false)[0];
    const prev = pt.hit; pt.hit = hit ? hit.object.userData.hit : null;
    if (pt.hit !== prev && pt.hit) { pulse(pt, 0.25, 25); opts.sfx?.hover(); }
    if (hit) {
      pt.dot.visible = true; pt.dot.position.copy(hit.point); pt.dot.quaternion.copy(hit.object.getWorldQuaternion(new THREE.Quaternion()));
      pt.dot.position.add(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).multiplyScalar(0.004));
      pt.line.scale.z = hit.distance;
    } else { pt.dot.visible = false; pt.line.scale.z = 3; }
  }

  const clock = new THREE.Clock(); let t = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05); t += dt;
    scene.updateMatrixWorld();
    pointers.forEach(updatePointer);
    const hovered = new Set(pointers.map(p => p.hit).filter(Boolean));
    for (const c of cards) {
      const target = hovered.has(c) ? 1 : 0; c.hover += (target - c.hover) * Math.min(1, dt * 12);
      c.grp.scale.setScalar(1 + 0.06 * c.hover);
      c.grp.position.z = -1.85 + 0.08 * c.hover;
      c.grp.position.y = 1.32 + 0.008 * Math.sin(t * 1.3 + c.grp.position.x);
      c.glow.material.opacity = 0.9 * c.hover;
    }
    for (const b of smallBtns) { const h = hovered.has(b) ? 1 : 0; if (h !== b.hover) { b.hover = h; drawSmall(b); } b.p.scale.setScalar(1 + 0.08 * h); }
    if (loadP.visible) {
      loadP.scale.setScalar(loadP.scale.x + (1 - loadP.scale.x) * Math.min(1, dt * 8));
      bar.scale.x += (Math.max(loadPct, 0.001) - bar.scale.x) * Math.min(1, dt * 10);
      if (loadTxt && Math.round(loadPct * 100) !== shownPct) { shownPct = Math.round(loadPct * 100); drawPct(); }
    }
    renderer.render(scene, camera);
  });
  return { quit };
}
