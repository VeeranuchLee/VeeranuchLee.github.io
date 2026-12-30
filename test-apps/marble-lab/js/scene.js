/* scene.js — the three.js view: table, pieces, posts, rings, marbles, picking, camera. */
import * as THREE from 'three';
import { exitsOf, pieceRange, samplePath, LEVEL_H } from './track.js?v=8d5ee62a1-20261230212355';

const OFF = [-3.5, 0.62, -2.5]; // cell frame -> table centre frame
const COLORS = {
  START: 0xff5a4f, STRAIGHT: 0x1fa8f0, LEFT: 0xff9a1f, RIGHT: 0xff5fa0, SLOPE: 0x3cc24a,
  DROP: 0x3b7bf2, FUNNEL: 0x14c2b8, SPIRAL: 0x9a5cf0, SPLIT: 0xffc414, BASKET: 0xf0473e,
};
const MARBLE_COLORS = [0x2f8dff, 0xff4f86, 0x35c759, 0xff9a1f, 0x8c5cff, 0x12c4b4];
const YAW = { E: 0, S: -Math.PI / 2, W: Math.PI, N: Math.PI / 2 };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function roundedBoxGeo(w, h, d, r) { // w, h and d are the finished outer sizes
  const W = w / 2 - r, H = h / 2 - r, c = Math.min(r, W, H), s = new THREE.Shape();
  s.moveTo(-W + c, -H); s.lineTo(W - c, -H); s.quadraticCurveTo(W, -H, W, -H + c); s.lineTo(W, H - c); s.quadraticCurveTo(W, H, W - c, H);
  s.lineTo(-W + c, H); s.quadraticCurveTo(-W, H, -W, H - c); s.lineTo(-W, -H + c); s.quadraticCurveTo(-W, -H, -W + c, -H);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 8 });
  g.center();
  return g;
}

/* U channel cross-section, open at the top: inner arc, rounded lip, outer arc, rounded lip.
   Point i on the inner side faces point (m - 1 - i) on the outer side, which the end caps use. */
function channelProfile(rb, t) {
  const inner = [], outer = [], K = 18, a0 = 168, a1 = 372, mid = rb + t / 2;
  for (let i = 0; i <= K; i++) {
    const r = (a0 + (a1 - a0) * i / K) * Math.PI / 180;
    inner.push([Math.cos(r) * rb, Math.sin(r) * rb]); outer.unshift([Math.cos(r) * (rb + t), Math.sin(r) * (rb + t)]);
  }
  const lip = (deg, side) => [30, 90, 150].map((d) => { // a small half circle over the wall's top
    const r = deg * Math.PI / 180, a = d * Math.PI / 180;
    return [Math.cos(r) * mid + side * Math.cos(a) * t * -0.5, Math.sin(r) * mid + Math.sin(a) * t * 0.6];
  });
  return [...inner, ...lip(a1, 1), ...outer, ...lip(a0, 1)];
}

function sweepGeometry(pathPts, profile) {
  const n = pathPts.length, m = profile.length;
  const pos = new Float32Array(n * m * 3);
  let up = norm3(sub([0, 1, 0], (() => { const t = norm3(sub(pathPts[1], pathPts[0])); return [t[0] * dot([0, 1, 0], t), t[1] * dot([0, 1, 0], t), t[2] * dot([0, 1, 0], t)]; })()));
  for (let i = 0; i < n; i++) {
    const a = pathPts[Math.max(0, i - 1)], b = pathPts[Math.min(n - 1, i + 1)];
    const t = norm3(sub(b, a));
    up = norm3(sub(up, [t[0] * dot(up, t), t[1] * dot(up, t), t[2] * dot(up, t)]));
    const right = cross(t, up);
    const p = pathPts[i];
    for (let j = 0; j < m; j++) {
      const k = (i * m + j) * 3;
      pos[k] = p[0] + right[0] * profile[j][0] + up[0] * profile[j][1];
      pos[k + 1] = p[1] + right[1] * profile[j][0] + up[1] * profile[j][1];
      pos[k + 2] = p[2] + right[2] * profile[j][0] + up[2] * profile[j][1];
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const j2 = (j + 1) % m, a = i * m + j, b = i * m + j2, c = (i + 1) * m + j2, d2 = (i + 1) * m + j;
    idx.push(a, b, d2, b, c, d2);
  }
  const K = 19, cap = (row, flip) => { // close both ends so the wall reads as solid plastic
    const o = row * m;
    for (let j = 0; j < K - 1; j++) {
      const a = o + j, b = o + j + 1, c = o + (K + 3) + (K - 2 - j), d = c + 1;
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    }
  };
  cap(0, false); cap(n - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function localPath(piece, exitIndex) { // path in the piece's local frame (entry at origin, along +x)
  const f = samplePath(piece, exitIndex);
  return f.points.map((p) => [p[0] - piece.x, p[1] - piece.level * LEVEL_H, p[2] - piece.z]); // cell centre, entry height
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
  const sg = sky.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#cfe9fb'); gr.addColorStop(0.55, '#f1f3f4'); gr.addColorStop(1, '#ffe9d6');
  sg.fillStyle = gr; sg.fillRect(0, 0, 4, 256);
  scene.background = new THREE.CanvasTexture(sky); scene.background.colorSpace = THREE.SRGBColorSpace;

  /* tiny procedural environment -> PMREM */
  const envScene = new THREE.Scene();
  const box = (w, h, d, c, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(x, y, z); envScene.add(m); return m;
  };
  box(14, 8, 0.5, 0xfff2df, 0, 5, -7); box(10, 6, 0.5, 0xe4f0ff, -8, 4, 3); box(10, 6, 0.5, 0xffe4ec, 8, 4, 3);
  box(16, 0.4, 16, 0xc98a4e, 0, -1, 0); box(6, 5, 0.5, 0xd9ecff, 0, 6, 7);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.06).texture;
  envScene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xb08a5e, 0.65));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(5.5, 11, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -9; sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 26;
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
  scene.add(sun);

  /* the peg board: a honey-wood base with a peg in every cell and a groove at the front for lost marbles */
  const grain = document.createElement('canvas'); grain.width = 512; grain.height = 256;
  const gc = grain.getContext('2d'); gc.fillStyle = '#e9b676'; gc.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    const y = (i * 53) % 256; gc.strokeStyle = i % 3 ? 'rgba(170,105,45,.13)' : 'rgba(255,232,190,.2)'; gc.lineWidth = 1 + (i % 4);
    gc.beginPath(); gc.moveTo(0, y); gc.bezierCurveTo(150, y + (i % 7) - 3, 340, y - (i % 9) + 4, 512, y + (i % 5) - 2); gc.stroke();
  }
  const grainTex = new THREE.CanvasTexture(grain); grainTex.colorSpace = THREE.SRGBColorSpace; grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping; grainTex.repeat.set(0.14, 0.14);
  const wood = new THREE.MeshPhysicalMaterial({ map: grainTex, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const table = new THREE.Mesh(roundedBoxGeo(9.0, 0.42, 7.5, 0.16), wood);
  table.position.set(0, -0.21, 0.25); table.receiveShadow = true; table.castShadow = true; scene.add(table);
  const pegs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xf8dcae, roughness: 0.5 }), 48);
  const pm = new THREE.Matrix4();
  for (let i = 0; i < 48; i++) pegs.setMatrixAt(i, pm.makeTranslation(i % 8 - 3.5, 0.03, Math.floor(i / 8) - 2.5));
  pegs.receiveShadow = true; scene.add(pegs);
  const groove = new THREE.Mesh(roundedBoxGeo(8.2, 0.06, 0.55, 0.025), new THREE.MeshStandardMaterial({ color: 0xc98b4a, roughness: 0.6 }));
  groove.position.set(0, 0.0, 3.45); groove.receiveShadow = true; scene.add(groove);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x6b4a2a, opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.43; floor.receiveShadow = true; scene.add(floor);

  /* shared materials + geometry caches */
  const mats = {}, ghostMats = {};
  for (const t of Object.keys(COLORS)) {
    mats[t] = new THREE.MeshPhysicalMaterial({ color: COLORS[t], roughness: 0.24, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide, envMapIntensity: 0.85 });
    ghostMats[t] = mats[t].clone();
    ghostMats[t].transparent = true; ghostMats[t].opacity = 0.55; ghostMats[t].depthWrite = false;
  }
  const postMat = new THREE.MeshPhysicalMaterial({ color: 0xfff1d8, roughness: 0.38, clearcoat: 0.5 });
  const footGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.09, 24);
  const postGeo = new THREE.CylinderGeometry(0.095, 0.095, 1, 20);
  const profile = channelProfile(0.19, 0.055);
  const geoCache = new Map();
  const pieceGeo = (type, i) => {
    const key = type + ':' + i;
    if (!geoCache.has(key)) {
      const stub = { id: 0, type, x: 0, z: 0, level: type === 'DROP' || type === 'SPIRAL' ? 2 : 1, dir: 'E' };
      let path = localPath(stub, i);
      if (type === 'FUNNEL') path = i === 'in' ? [[-0.5, 0, 0], [-0.43, 0, 0], [-0.36, -0.02, 0]] : [[0.06, -LEVEL_H, 0], [0.25, -LEVEL_H, 0], [0.5, -LEVEL_H, 0]];
      if (type === 'BASKET') path = [[-0.5, 0, 0], [-0.42, 0, 0], [-0.32, -0.02, 0]];
      geoCache.set(key, sweepGeometry(path, profile));
    }
    return geoCache.get(key);
  };
  /* funnel: a wide open bowl with a real rim and a spout; basket: a little bucket */
  const lathe = (pts) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), 40);
  const bowlGeo = lathe([[0.1, -0.5], [0.1, -0.4], [0.17, -0.33], [0.33, -0.22], [0.44, -0.08], [0.47, 0.04], [0.5, 0.06], [0.52, 0.03], [0.49, -0.1], [0.37, -0.27], [0.2, -0.38], [0.15, -0.42], [0.15, -0.5]]);
  const basketGeo = lathe([[0.001, -0.56], [0.27, -0.56], [0.36, -0.12], [0.4, -0.1], [0.43, -0.13], [0.33, -0.6], [0.001, -0.6]]);
  const tubeGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.66, 32, 1, true);
  const bandGeo = new THREE.TorusGeometry(0.275, 0.035, 12, 32);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.08, transparent: true, opacity: 0.32, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const rimGeo = new THREE.TorusGeometry(0.365, 0.032, 12, 40);
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1 });
  const hitGeo = new THREE.BoxGeometry(0.96, 1, 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const ringGeo = new THREE.TorusGeometry(0.31, 0.05, 12, 36);
  const discGeo = new THREE.CircleGeometry(0.55, 20);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.7 });
  const ringChosenMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95 });
  const marbleGeo = new THREE.SphereGeometry(0.15, 32, 20);
  const marbleMats = MARBLE_COLORS.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.94, envMapIntensity: 1.4 }));
  /* the arrows she taps or draws through: a white button with a green arrow, never hidden behind the track */
  const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false });
  const padGeo = new THREE.CircleGeometry(0.4, 40).rotateX(-Math.PI / 2), padRimGeo = new THREE.RingGeometry(0.4, 0.47, 40).rotateX(-Math.PI / 2);
  const arrowShape = new THREE.Shape(); // points along +x
  [[0.24, 0], [0.02, 0.2], [0.02, 0.08], [-0.2, 0.08], [-0.2, -0.08], [0.02, -0.08], [0.02, -0.2]].forEach((q, i) => (i ? arrowShape.lineTo(q[0], q[1]) : arrowShape.moveTo(q[0], q[1])));
  const arrowGeo = new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2).scale(1.3, 1, 1.3);
  const padMat = flat(0xffffff, 0.96), padDim = flat(0xffffff, 0.7), padRim = flat(0x2fae6b), arrowMat = flat(0x2fae6b), arrowDim = flat(0x8fcfae);
  const starGeo = new THREE.OctahedronGeometry(0.05);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true });

  const buildGroup = new THREE.Group(); scene.add(buildGroup);
  const ringGroup = new THREE.Group(); scene.add(ringGroup);
  const marbleGroup = new THREE.Group(); scene.add(marbleGroup);
  const fxGroup = new THREE.Group(); scene.add(fxGroup);
  let ghost = null, current = { pieces: [] };

  const camera = new THREE.PerspectiveCamera(21, 1, 1, 200);
  let yaw = 0.3, el = 0.88, yawTo = null, cam = null, goal = null, held = false, margins = { top: 80, bottom: 170, left: 40, right: 120 };
  let needsRender = true;
  const pads = [];
  const wiggles = [], stars = [];
  const clock = { t: 0 };

  function pieceCenter(p) { return [p.x + OFF[0], (pieceRange(p.type, p.level)[1]) * LEVEL_H, p.z + OFF[2]]; }

  function makePieceMesh(p) {
    const g = new THREE.Group();
    const exits = exitsOf(p);
    (p.type === 'FUNNEL' ? ['in', 'out'] : p.type === 'BASKET' ? ['in'] : exits.map((_, i) => i)).forEach((i) => {
      const mesh = new THREE.Mesh(pieceGeo(p.type, i), mats[p.type === 'BASKET' || p.type === 'START' ? p.type : p.type]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    });
    if (p.type === 'FUNNEL') {
      const bowl = new THREE.Mesh(bowlGeo, mats.FUNNEL); bowl.castShadow = true; g.add(bowl);
    }
    if (p.type === 'BASKET') {
      const b = new THREE.Mesh(basketGeo, mats.BASKET); b.castShadow = true; b.receiveShadow = true; b.name = 'bowl'; g.add(b);
      const rim = new THREE.Mesh(rimGeo, whiteMat); rim.rotation.x = Math.PI / 2; rim.position.y = -0.36; rim.scale.setScalar(1.06); g.add(rim);
    }
    if (p.type === 'START') {
      const wall = new THREE.Mesh(roundedBoxGeo(0.14, 0.5, 0.54, 0.06), mats.START);
      wall.position.set(-0.5, 0.02, 0); wall.castShadow = true; g.add(wall);
    }
    if (p.type === 'DROP') {
      const tube = new THREE.Mesh(tubeGeo, glassMat); tube.position.y = -LEVEL_H; g.add(tube);
      for (const y of [-0.22, -0.78]) { const band = new THREE.Mesh(bandGeo, mats.DROP); band.rotation.x = Math.PI / 2; band.position.y = y; g.add(band); }
    }
    g.position.set(p.x + OFF[0], p.level * LEVEL_H + OFF[1], p.z + OFF[2]);
    g.rotation.y = YAW[p.dir];
    const hit = new THREE.Mesh(hitGeo, hitMat);
    const [lo, hi] = pieceRange(p.type, p.level);
    const h = Math.max(0.5, (hi - lo) * LEVEL_H + 0.45);
    hit.scale.y = h; hit.position.y = -((hi - lo) * LEVEL_H) / 2;
    hit.userData.pieceId = p.id;
    g.add(hit);
    return g;
  }

  function makePosts(build) { // one round post under each piece, standing on the board, never through another track
    const post = (x, z, top, base, foot) => {
      if (top - base < 0.05) return;
      const m = new THREE.Mesh(postGeo, postMat); m.scale.y = top - base;
      m.position.set(x + OFF[0], (top + base) / 2 + OFF[1], z + OFF[2]); m.castShadow = true; m.receiveShadow = true; buildGroup.add(m);
      if (foot) { const f = new THREE.Mesh(footGeo, postMat); f.position.set(x + OFF[0], base + OFF[1] + 0.045, z + OFF[2]); f.castShadow = true; buildGroup.add(f); }
    };
    for (const p of build.pieces) {
      const [lo] = pieceRange(p.type, p.level), ground = -OFF[1];
      const f = samplePath(p, 0).points, mid = p.type === 'SPIRAL' || p.type === 'FUNNEL' || p.type === 'BASKET' || p.type === 'SPLIT' || p.type === 'DROP' ? [p.x, lo * LEVEL_H, p.z] : f[Math.floor(f.length / 2)];
      const top = (p.type === 'SPLIT' ? p.level * LEVEL_H - 0.3 : p.type === 'SPIRAL' ? p.level * LEVEL_H - 0.12 : p.type === 'BASKET' ? lo * LEVEL_H - 0.58 : mid[1] - 0.22);
      const under = build.pieces.filter((q) => q !== p && q.x === p.x && q.z === p.z && pieceRange(q.type, q.level)[1] <= lo - 2);
      if (!under.length) { post(mid[0], mid[2], top, ground, true); continue; }
      // a track runs underneath in this cell: two slim corner posts go down past it
      for (const c of [[-0.44, -0.44], [0.44, 0.44]]) post(p.x + c[0], p.z + c[1], top + 0.1, ground, true);
    }
  }

  const ringMeshes = new Map();
  function key(e) { return `${e.x}|${e.z}|${e.level}|${e.dir}`; }

  function aim() { // the camera glides to its place, so a growing track never makes the picture jump
    const d = [Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)], { t, dist } = cam;
    camera.position.set(t[0] + d[0] * dist, t[1] + d[1] * dist, t[2] + d[2] * dist);
    camera.lookAt(t[0], t[1], t[2]);
    camera.updateMatrixWorld();
  }

  const api = {
    renderer,
    setBuild(build, ends = [], chosen = null, arrowsAt = () => []) {
      current = build;
      while (buildGroup.children.length) { const c = buildGroup.children.pop(); buildGroup.remove(c); }
      for (const p of build.pieces) buildGroup.add(makePieceMesh(p));
      makePosts(build);
      ringMeshes.clear();
      while (ringGroup.children.length) ringGroup.remove(ringGroup.children.pop());
      for (const e of ends) {
        const from = build.pieces.find((p) => p.id === e.fromId);
        if (!from) continue;
        const exit = exitsOf(from)[e.exit];
        const v = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[exit.dir];
        const tip = samplePath(from, e.exit).points.at(-1);
        const g = new THREE.Group();
        g.position.set(tip[0] + OFF[0] + v[0] * 0.12, tip[1] + OFF[1], tip[2] + OFF[2] + v[1] * 0.12);
        g.rotation.y = Math.atan2(v[0], v[1]);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        const disc = new THREE.Mesh(discGeo, hitMat);
        disc.userData.endKey = key(e);
        disc.userData.end = e;
        g.add(ring, disc);
        ringGroup.add(g);
        ringMeshes.set(key(e), { group: g, ring, end: e });
      }
      pads.length = 0;
      for (const e of ends) for (const d of arrowsAt(e)) {
        const v = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[d], g = new THREE.Group();
        g.position.set(e.x + v[0] * 0.78 + OFF[0], e.level * LEVEL_H + OFF[1] + 0.12, e.z + v[1] * 0.78 + OFF[2]);
        g.rotation.y = YAW[d];
        const disc = new THREE.Mesh(padGeo, padMat), rim = new THREE.Mesh(padRimGeo, padRim), arrow = new THREE.Mesh(arrowGeo, arrowMat);
        disc.renderOrder = 10; rim.renderOrder = 11; arrow.renderOrder = 12;
        g.add(disc, rim, arrow); ringGroup.add(g);
        pads.push({ g, disc, rim, arrow, key: key(e), end: e, dir: d });
      }
      this.setChosen(chosen && key(chosen) || null);
      if (!held) this.fit();
      needsRender = true;
    },
    setChosen(k) {
      for (const [kk, r] of ringMeshes) r.ring.material = kk === k ? ringChosenMat : ringMat;
      for (const q of pads) { const on = q.key === k; q.disc.material = on ? padMat : padDim; q.rim.visible = on; q.arrow.material = on ? arrowMat : arrowDim; }
      needsRender = true;
    },
    /* The arrow nearest the finger, measured on the screen: 46px round it counts. */
    padAt(px, py, reach = 50) {
      let best = null, bd = reach;
      for (const q of pads) {
        const s = this.project([q.g.position.x - OFF[0], q.g.position.y - OFF[1], q.g.position.z - OFF[2]]), d = Math.hypot(s[0] - px, s[1] - py);
        if (d < bd) { bd = d; best = q; }
      }
      return best && { end: best.end, dir: best.dir, key: best.key };
    },
    padSpots() { return pads.map((q) => ({ key: q.key, dir: q.dir, at: this.project([q.g.position.x - OFF[0], q.g.position.y - OFF[1], q.g.position.z - OFF[2]]) })); },
    ringKeys() { return [...ringMeshes.keys()]; },
    syncMarbles(list) {
      while (marbleGroup.children.length) marbleGroup.remove(marbleGroup.children.pop());
      for (const m of list) {
        const mesh = new THREE.Mesh(marbleGeo, marbleMats[m.color % marbleMats.length]);
        mesh.position.set(m.pos[0] + OFF[0], m.pos[1] + OFF[1], m.pos[2] + OFF[2]);
        if (m.quat) mesh.quaternion.set(m.quat[0], m.quat[1], m.quat[2], m.quat[3]);
        mesh.scale.setScalar(m.scale ?? 1);
        mesh.castShadow = true;
        marbleGroup.add(mesh);
      }
      needsRender = true;
    },
    setGhost(type, cellPos) {
      if (ghost) { scene.remove(ghost); ghost = null; }
      if (!type) { needsRender = true; return; }
      ghost = makePieceMesh({ id: -1, type, x: 0, z: 0, level: 0, dir: 'E' });
      ghost.traverse((o) => { if (o.isMesh && o.material !== hitMat) { o.material = ghostMats[type]; o.castShadow = false; } });
      ghost.position.set(cellPos[0] + OFF[0], cellPos[1] + OFF[1], cellPos[2] + OFF[2]);
      ghost.rotation.y = YAW[cellPos[3]] ?? 0;
      scene.add(ghost);
      needsRender = true;
    },
    pick(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const rings = raycaster.intersectObjects(ringGroup.children, true).filter((h) => h.object.userData.endKey);
      if (rings.length) return { kind: 'ring', key: rings[0].object.userData.endKey, end: rings[0].object.userData.end };
      const hits = raycaster.intersectObjects(buildGroup.children, true);
      for (const h of hits) {
        let o = h.object;
        while (o && o.userData.pieceId === undefined) o = o.parent;
        if (o) return { kind: 'piece', id: o.userData.pieceId };
      }
      return null;
    },
    project(cellPos) {
      const v = new THREE.Vector3(cellPos[0] + OFF[0], cellPos[1] + OFF[1], cellPos[2] + OFF[2]).project(camera);
      const r = canvas.getBoundingClientRect();
      return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top, v.z];
    },
    screenToGround(clientX, clientY, y = 0.5) {
      const r = canvas.getBoundingClientRect();
      pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), hit);
      return hit && raycaster.ray.direction.y < -0.02 ? [hit.x - OFF[0], y, hit.z - OFF[2]] : null;
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      cam = null;
      this.fit();
      needsRender = true;
    },
    setMargins(m) { margins = m; },
    fit() { // frame the board and everything on it inside the free part of the screen
      const pts = [];
      for (const x of [-4.4, 4.4]) for (const z of [-3.4, 3.95]) pts.push([x, 0, z], [x, -0.42, z]);
      for (const p of current.pieces) for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) pts.push([p.x + a + OFF[0], p.level * LEVEL_H + OFF[1] + 0.35, p.z + b + OFF[2]]);
      const dir = [Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)];
      const fwd = [-dir[0], -dir[1], -dir[2]], right = norm3(cross(fwd, [0, 1, 0])), upv = cross(right, fwd);
      const w = canvas.clientWidth || 768, h = canvas.clientHeight || 768;
      const f = (h / 2) / Math.tan((camera.fov * Math.PI) / 360);
      const W = Math.max(80, w - margins.left - margins.right), H = Math.max(80, h - margins.top - margins.bottom);
      let dist = 30, t = [0, 1, 0];
      for (let k = 0; k < 14; k++) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const c of pts) {
          const v = sub(c, t), depth = dist + dot(v, fwd), x = f * dot(v, right) / depth, y = f * dot(v, upv) / depth;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const dx = ((x0 + x1) / 2 - (margins.left - margins.right) / 2) * dist / f, dy = ((y0 + y1) / 2 - (margins.bottom - margins.top) / 2) * dist / f;
        for (let i = 0; i < 3; i++) t[i] += right[i] * dx + upv[i] * dy;
        dist = Math.min(90, Math.max(8, dist * Math.max((x1 - x0) / W, (y1 - y0) / H)));
      }
      goal = { t, dist };
      if (!cam) cam = { t: [...t], dist };
      aim();

      needsRender = true;
    },
    /* While she draws, the picture stands still under her finger. */
    hold(on) { held = on; if (!on) this.fit(); },
    /* Turning the board: a finger on any free place drags it round, the two arrows turn it an eighth. */
    orbit(dx, dy) { yawTo = null; yaw -= dx * 0.0085; el = Math.min(1.3, Math.max(0.3, el + dy * 0.005)); this.fit(); },
    turnBy(a) { yawTo = (yawTo ?? yaw) + a; if (reduced()) { yaw = yawTo; yawTo = null; this.fit(); } needsRender = true; },
    get yaw() { return yaw; },
    basketPop(pieceId) {
      const g = buildGroup.children.find((c) => c.children.some?.((m) => m.userData.pieceId === pieceId));
      if (g) wiggles.push({ g, t: 0 });
      needsRender = true;
    },
    stars(cellPos) {
      for (let i = 0; i < 7; i++) {
        const s = new THREE.Mesh(starGeo, starMat.clone());
        s.position.set(cellPos[0] + OFF[0], cellPos[1] + OFF[1] + 0.1, cellPos[2] + OFF[2]);
        const a = (i / 7) * Math.PI * 2;
        stars.push({ s, vx: Math.cos(a) * 0.5, vy: 1.4 + Math.random() * 0.5, vz: Math.sin(a) * 0.5, t: 0 });
        fxGroup.add(s);
      }
      needsRender = true;
    },
    markDirty() { needsRender = true; },
    update(dt, active) {
      clock.t += dt;
      let animating = false;
      if (goal && !held) {
        const far = Math.abs(goal.dist - cam.dist) + Math.hypot(...sub(goal.t, cam.t));
        if (far > 0.004) {
          const k = reduced() ? 1 : Math.min(1, dt * 7);
          cam.dist += (goal.dist - cam.dist) * k;
          for (let i = 0; i < 3; i++) cam.t[i] += (goal.t[i] - cam.t[i]) * k;
          aim(); animating = true;
        }
      }
      if (yawTo !== null) {
        yaw += (yawTo - yaw) * Math.min(1, dt * 9);
        if (Math.abs(yawTo - yaw) < 0.002) { yaw = yawTo; yawTo = null; }
        this.fit(); animating = true;
      }
      if (!reduced()) {
        for (const [, r] of ringMeshes) {
          const pulse = r.ring.material === ringChosenMat ? 1 + 0.13 * Math.sin(clock.t * 5) : 1 + 0.05 * Math.sin(clock.t * 2.4 + r.group.position.x);
          r.ring.scale.setScalar(pulse);
        }
        for (const q of pads) q.g.scale.setScalar(q.rim.visible ? 1 + 0.07 * Math.sin(clock.t * 4) : 0.86);
        if (ringMeshes.size) animating = true;
      }
      for (let i = wiggles.length - 1; i >= 0; i--) {
        const w = wiggles[i];
        w.t += dt / 0.45;
        w.g.rotation.z = Math.sin(w.t * Math.PI * 4) * 0.06 * (1 - w.t);
        if (w.t >= 1) { w.g.rotation.z = 0; wiggles.splice(i, 1); }
        animating = true;
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.t += dt;
        st.s.position.x += st.vx * dt; st.s.position.y += st.vy * dt; st.s.position.z += st.vz * dt;
        st.vy -= 3 * dt;
        st.s.material.opacity = Math.max(0, 1 - st.t / 0.8);
        st.s.scale.setScalar(1 + st.t * 0.6);
        if (st.t > 0.8) { fxGroup.remove(st.s); st.s.material.dispose(); stars.splice(i, 1); }
        animating = true;
      }
      if (needsRender || animating || active) renderer.render(scene, camera);
      needsRender = false;
    },
    /* A small picture of the whole track, without its arrows and rings, for the shelf. */
    photo(w = 320, h = 240) {
      const old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), seen = [ringGroup.visible, fxGroup.visible];
      const at = current.pieces.flatMap((p) => pieceRange(p.type, p.level).map((l) => new THREE.Vector3(p.x + OFF[0], l * LEVEL_H + OFF[1], p.z + OFF[2])));
      const box = new THREE.Box3().setFromPoints(at).expandByScalar(0.6), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
      const turn = size.x >= size.z ? 0.5 : 1.15, d = Math.max(3.4, size.length() / 2 / Math.sin(Math.PI / 12) * 0.94); // from the long side, so the whole run shows
      const cam2 = new THREE.PerspectiveCamera(30, w / h, 0.1, 60);
      cam2.position.set(c.x + d * Math.sin(turn) * Math.cos(0.5), c.y + d * Math.sin(0.5), c.z + d * Math.cos(turn) * Math.cos(0.5)); cam2.lookAt(c);
      ringGroup.visible = false; fxGroup.visible = false;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, cam2);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(canvas, 0, 0);
      ringGroup.visible = seen[0]; fxGroup.visible = seen[1];
      renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false); needsRender = true;
      return cv.toDataURL('image/jpeg', 0.82);
    },
    snapshot(type) { // drawn on the real canvas and copied in the same tick, so colours match the toy
      const size = 200, old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
      const s2 = new THREE.Scene();
      s2.background = new THREE.Color(0xfffaf0); s2.environment = scene.environment;
      const l = new THREE.DirectionalLight(0xfff1dc, 2.1); l.position.set(2, 5, 4); s2.add(l, new THREE.HemisphereLight(0xfff4e6, 0xb08a5e, 0.65));
      const g = makePieceMesh({ id: -1, type, x: 0, z: 0, level: 2, dir: 'E' });
      g.position.set(0, 0, 0); s2.add(g);
      if (type === 'SPLIT') g.rotation.y = -0.2;
      const [lo, hi] = pieceRange(type, 2), cy = -((hi - lo) * LEVEL_H) / 2 - 0.02;
      const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), d = hi - lo > 1 ? 4.7 : 3.7;
      cam.position.set(d * 0.4, cy + d * 0.55, d * 0.73); cam.lookAt(0, cy, 0);
      renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.render(s2, cam);
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      cv.getContext('2d').drawImage(canvas, 0, 0);
      renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false); needsRender = true;
      return cv.toDataURL('image/png');
    },
    dispose() {
      geoCache.forEach((g) => g.dispose());
      [postGeo, bowlGeo, basketGeo, rimGeo, hitGeo, ringGeo, discGeo, marbleGeo, starGeo].forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(ghostMats).forEach((m) => m.dispose());
      marbleMats.forEach((m) => m.dispose());
      ringMat.dispose(); ringChosenMat.dispose(); hitMat.dispose(); starMat.dispose();
      renderer.dispose();
    },
  };
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  return api;
}
