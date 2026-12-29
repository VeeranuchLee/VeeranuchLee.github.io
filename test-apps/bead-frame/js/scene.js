/* scene.js — the three.js wooden frame. Look first (owner rejected the old beads as
 * "not nice"): both colours share ONE glossy candy-lacquer material
 * (MeshPhysicalMaterial, clearcoat 1, roughness .22) so pink and violet shine
 * equally; the bead is a slightly flattened lathe sphere with a rounded hole rim;
 * light comes from a tiny PMREM scene of bright soft boxes, so the reflections are
 * window-shaped; beads cast soft contact shadows on the back board; the frame is
 * honey wood with rounded edges, two side posts the beads never reach, feet, and
 * brass wires. Beads are one InstancedMesh with per-instance colour.
 *
 * Beads never overlap and never touch the posts: bead centres live on ten fixed
 * slots per wire, two packs (left/right) separated by the slide gap, and the drag
 * clamp packs pushed beads against their neighbours exactly as a real wire does.
 *
 * Render only when something changes: no idle loop — a frame is drawn on resize,
 * on any tween/drag step, and while a sparkle runs.
 */

import * as THREE from '../vendor/three.module.min.js?v=1f1726f8f-20261229233751';

export function createScene(canvas, opts = {}) {
  const RM = !!opts.reducedMotion;

  /* --- layout constants (world units; bead radius R = 1.05) -------------------- */
  const WIRES = 10, BEADS = 10;
  const R = 1.05, FLAT = 0.87;          // round, just clear of the next row
  const STEP = 2.18;                    // bead-centre pitch on the wire (gap ~0.08)
  const GAP = 1.8;                      // slide room, in bead pitches
  const PITCH = 2.0;                    // wire row pitch (0.4R clear between rows)
  const T = (BEADS - 1 + GAP) * STEP;   // bead travel span
  const XL = -T / 2, XR = T / 2, MID = (XL + XR) / 2;
  const POST_R = 0.42, POST_X = XR + R + 0.24 + POST_R; // 0.24 wood-to-bead margin
  const IN_W = POST_X + POST_R + 0.16, IN_H = (WIRES / 2) * PITCH + 0.85;
  const BAND = 0.85;
  const wireY = (w) => ((WIRES - 1) / 2 - w) * PITCH;

  /* --- renderer / camera -------------------------------------------------------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    throw new Error('WebGL is not available');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // cap at 2
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  let visW = 1, visH = 1;

  /* --- environment: a tiny scene of bright soft boxes, PMREM'd ------------------ */
  function makeEnvironment() {
    const env = new THREE.Scene();
    env.background = new THREE.Color('#dccadb'); // a bright room, so no side of a bead goes black
    const panel = (w, h, color, k, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.material.color.set(color).multiplyScalar(k); // >1 = HDR-ish soft box
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(8, 6, '#fffaf2', 9, -7, 8, 6);   // big soft window, upper left
    panel(9, 9, '#fdf3ff', 1.6, 2, 11, -1);  // skylight above
    panel(4, 6, '#ffe2c9', 1.5, 9, 3, 5);    // warm bounce, right
    panel(10, 6, '#dfe6f5', 0.55, 0, 2, -10);// cool fill behind
    panel(12, 12, '#e8cfc0', 0.8, 0, -9, 0); // warm table below
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(env, 0.035);
    pm.dispose();
    return rt.texture;
  }
  scene.environment = makeEnvironment();

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8c8c0, 0.95);
  const dir = new THREE.DirectionalLight(0xffffff, 1.9);
  dir.position.set(-5, 9, 17);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  const sc = dir.shadow.camera;
  sc.left = -18; sc.right = 18; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 45;
  dir.shadow.radius = 7;
  dir.shadow.intensity = 0.5; // a soft contact shadow, never a dark wall
  dir.shadow.bias = -0.0004;
  scene.add(hemi, dir);

  /* --- honey wood, grain drawn on a small canvas --------------------------------- */
  function woodTexture() {
    const S = 256;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d');
    g.fillStyle = '#e9bd80';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,224,170' : '96,58,22'},${0.05 + Math.random() * 0.06})`;
      g.fillRect(Math.random() * S, 0, 6 + Math.random() * 26, S);
    }
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(90,54,20,${0.05 + Math.random() * 0.08})`;
      g.lineWidth = 0.6 + Math.random() * 1.1;
      g.beginPath();
      let x = Math.random() * S;
      g.moveTo(x, -10);
      for (let y = 0; y <= S + 10; y += 16) { x += (Math.random() - 0.5) * 7; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(70,42,16,${0.03 + Math.random() * 0.05})`;
      g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: woodTexture(), roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.35,
  });
  const woodDark = new THREE.MeshPhysicalMaterial({
    map: woodMat.map, color: 0xd9aa6c, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4,
  });

  /* --- frame with rounded edges, posts, feet, back board -------------------------- */
  const frame = new THREE.Group();
  function roundedRect(w, h, r) {
    const p = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    p.moveTo(x + r, y);
    p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return p;
  }
  const FRAME_W = (IN_W + BAND) * 2, FRAME_H = (IN_H + BAND) * 2;
  const outer = roundedRect(FRAME_W, FRAME_H, 1.15);
  outer.holes.push(roundedRect(IN_W * 2, IN_H * 2, 0.5));
  const railGeo = new THREE.ExtrudeGeometry(outer, {
    depth: 1.5, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18,
    bevelSegments: 3, curveSegments: 14,
  });
  railGeo.translate(0, 0, -0.75); // beads sit at z = 0 inside the opening
  frame.add(new THREE.Mesh(railGeo, woodMat));

  const postGeo = new THREE.CylinderGeometry(POST_R, POST_R, IN_H * 2, 24);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, woodDark);
    post.position.set(sx * POST_X, 0, 0);
    frame.add(post);
  }
  const footGeo = new THREE.ExtrudeGeometry(roundedRect(1.7, 0.7, 0.3), {
    depth: 1.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 8,
  });
  footGeo.translate(0, 0, -0.55);
  for (const sx of [-1, 1]) {
    const foot = new THREE.Mesh(footGeo, woodDark);
    foot.position.set(sx * (IN_W - 1.4), -(IN_H + BAND) - 0.12, 0);
    frame.add(foot);
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(IN_W * 2, IN_H * 2, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.95 })
  );
  board.position.z = -0.58;
  board.receiveShadow = true; // soft contact shadows of the beads land here
  frame.add(board);
  scene.add(frame);

  /* --- brass wires ------------------------------------------------------------------ */
  const brass = new THREE.MeshStandardMaterial({ color: 0xc59a52, metalness: 1.0, roughness: 0.28, envMapIntensity: 1.3 });
  const wireGeo = new THREE.CylinderGeometry(0.085, 0.085, POST_X * 2 + 0.5, 10);
  wireGeo.rotateZ(Math.PI / 2);
  for (let w = 0; w < WIRES; w++) {
    const wmesh = new THREE.Mesh(wireGeo, brass);
    wmesh.position.set(0, wireY(w), 0);
    frame.add(wmesh);
  }

  /* --- beads: one lathe geometry, one glossy candy-lacquer material ------------------ */
  function beadGeometry() {
    const h = 0.24;                       // bore radius (wire is 0.085)
    const phi = 1.30;                     // ~74.5°: slightly flattened at the poles
    const Rout = Math.cos(phi), Lt = Math.sin(phi);
    const fr = (Rout - h) / 2;            // small rounded hole rim
    const pts = [];
    pts.push(new THREE.Vector2(h, Lt));   // bore wall (visible through the hole)
    pts.push(new THREE.Vector2(h, -Lt));
    for (let a = Math.PI; a >= -0.01; a -= Math.PI / 10) {
      pts.push(new THREE.Vector2(h + fr + Math.cos(a) * fr, -Lt + Math.sin(a) * fr));
    }
    for (let t = -phi; t <= phi + 1e-9; t += phi / 22) {
      pts.push(new THREE.Vector2(Math.cos(t), Math.sin(t)));
    }
    for (let a = 0; a <= Math.PI + 1e-9; a += Math.PI / 10) {
      pts.push(new THREE.Vector2(h + fr + Math.cos(a) * fr, Lt + Math.sin(a) * fr));
    }
    const g = new THREE.LatheGeometry(pts, 48);
    g.rotateZ(-Math.PI / 2);              // bore along the wire (x)
    g.scale(R, R * FLAT, R);              // slightly flattened sphere
    return g;
  }
  /* Same material for BOTH colours — the point of the redo. The violet is set a
   * little lighter than #9a5be8 on purpose: after tone mapping a #9a5be8 violet
   * reads duller than the pink, and the owner's complaint was exactly that. */
  const PINK = new THREE.Color('#ff4d97');
  const VIOLET = new THREE.Color('#8a45f5');
  const beadMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.42, metalness: 0.0,
    clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 0.9,
  });
  const beads = new THREE.InstancedMesh(beadGeometry(), beadMat, WIRES * BEADS);
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beads.castShadow = true;
  const baseCol = [];
  const tmpC = new THREE.Color();
  for (let w = 0; w < WIRES; w++) {
    for (let i = 0; i < BEADS; i++) {
      const id = w * BEADS + i;
      baseCol[id] = i < 5 ? PINK : VIOLET;   // five pink, then five violet
      beads.setColorAt(id, baseCol[id]);
    }
  }
  scene.add(beads);

  /* --- bead positions: fixed slots, two packs, one gap ------------------------------- */
  const bx = new Float64Array(WIRES * BEADS);
  const tw = new Array(WIRES * BEADS).fill(null);
  const curL = new Array(WIRES).fill(0);
  const M = new THREE.Matrix4();
  const leftRest = (i) => XL + i * STEP;
  const rightRest = (i) => XR - (BEADS - 1 - i) * STEP;
  const targetX = (i, L) => (i < L ? leftRest(i) : rightRest(i));

  function writeMatrix(id, w) {
    M.identity();
    M.setPosition(bx[id], wireY(w), 0);
    beads.setMatrixAt(id, M);
  }
  function writeAll() {
    for (let w = 0; w < WIRES; w++) for (let i = 0; i < BEADS; i++) writeMatrix(w * BEADS + i, w);
    beads.instanceMatrix.needsUpdate = true;
  }

  function setTween(id, to, ms, delay) {
    tw[id] = { from: bx[id], to, t0: performance.now(), ms: Math.max(1, ms), delay: delay || 0 };
  }
  /* Her own move always wins over the hint. */
  function stopNudge() {
    for (let f = fx.length - 1; f >= 0; f--) if (fx[f].type === 'nudge') fx.splice(f, 1);
  }
  function setWire(w, L, o) {
    o = o || {};
    if (w === 0) stopNudge();
    curL[w] = Math.max(0, Math.min(BEADS, Math.round(L)));
    const ms = RM ? 1 : (o.ms || 180);
    const delay = o.delay || null;
    drags.delete(w);
    for (let i = 0; i < BEADS; i++) {
      const id = w * BEADS + i;
      const d = delay ? delay(i, w) : 0;
      setTween(id, targetX(i, curL[w]), ms, d);
    }
    requestRender();
  }

  /* --- dragging: real wire physics — push the beads in front of you ------------------ */
  const drags = new Map(); // wire -> { k, L0, px }

  function beginDrag(w, k) {
    if (w === 0) stopNudge();
    drags.set(w, { k, L0: curL[w], px: bx[w * BEADS + k] });
    for (let i = 0; i < BEADS; i++) tw[w * BEADS + i] = null;
    requestRender();
  }
  function dragTo(w, px) {
    const d = drags.get(w);
    if (!d) return;
    const k = d.k;
    const lo = leftRest(k), hi = rightRest(k);
    d.px = Math.max(lo, Math.min(hi, px)); // the grabbed bead can never enter a pack
    for (let i = 0; i < BEADS; i++) {
      const id = w * BEADS + i;
      if (i === k) { bx[id] = d.px; continue; }
      const rest = i < d.L0 ? leftRest(i) : rightRest(i);
      bx[id] = i < k
        ? Math.max(leftRest(i), Math.min(rest, d.px - (k - i) * STEP))  // pushed left
        : Math.min(rightRest(i), Math.max(rest, d.px + (i - k) * STEP)); // pushed right
    }
    requestRender();
  }
  /* Release (or a cancelled pointer): to the NEARER side, carrying its neighbours. */
  function endDrag(w) {
    const d = drags.get(w);
    if (!d) return null;
    drags.delete(w);
    const lo = leftRest(d.k), hi = rightRest(d.k);
    const settleLeft = (d.px - lo) <= (hi - d.px);
    const newLeft = d.k >= d.L0 ? (settleLeft ? d.k + 1 : d.L0) : (settleLeft ? d.L0 : d.k);
    return { wire: w, k: d.k, newLeft };
  }
  const isDragging = (w) => drags.has(w);
  function liveCount(w) {
    let n = 0;
    for (let i = 0; i < BEADS; i++) if (bx[w * BEADS + i] < MID) n++;
    return n;
  }

  /* --- picking: a finger anywhere in a wire's row counts for that wire ---------------- */
  function worldFromClient(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const ppu = r.width / visW;
    return { x: (cx - r.left - r.width / 2) / ppu, y: (r.top + r.height / 2 - cy) / ppu };
  }
  function rowAndBead(cx, cy) {
    const p = worldFromClient(cx, cy);
    const band = PITCH * 0.55;
    let best = -1, bd = 1e9;
    for (let w = 0; w < WIRES; w++) {
      const d = Math.abs(p.y - wireY(w));
      if (d < band && d < bd) { bd = d; best = w; }
    }
    if (best < 0) return null;
    let k = 0, bdx = 1e9;
    for (let i = 0; i < BEADS; i++) {
      const d = Math.abs(p.x - bx[best * BEADS + i]);
      if (d < bdx) { bdx = d; k = i; }
    }
    return { wire: best, bead: k };
  }

  /* --- celebrate: sparkle wave, glow, first-visit nudge -------------------------------- */
  const fx = [];
  let fxDone = null, fxUntil = 0;
  const WARM = new THREE.Color('#fff3d8'), GOLD = new THREE.Color('#ffe3a8');

  function sparkle(done) {
    if (RM) { if (done) done(); return; }
    const t0 = performance.now();
    fx.push({ type: 'sparkle', t0 });
    fxUntil = t0 + WIRES * 130 + 520;
    fxDone = done;
    requestRender();
  }
  function glowWires(list) {
    if (RM) return; // reduced motion: no pulsing; the frame itself is the help
    fx.push({ type: 'glow', t0: performance.now(), wires: list || [] });
    fxUntil = performance.now() + 460;
    requestRender();
  }
  function nudge(done) {
    if (curL[0] !== 0 || drags.has(0)) return;
    const ms = RM ? 120 : 380;
    fx.push({ type: 'nudge', t0: performance.now(), ms });
    fxUntil = performance.now() + ms * 2 + 200;
    fxDone = done;
    requestRender();
  }
  function restoreColors() {
    for (let id = 0; id < WIRES * BEADS; id++) beads.setColorAt(id, baseCol[id]);
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
  }
  function stepFx(now) {
    let alive = false;
    for (let f = fx.length - 1; f >= 0; f--) {
      const e = fx[f];
      if (e.type === 'sparkle') {
        let any = false;
        for (let w = 0; w < WIRES; w++) {
          const u = (now - e.t0) / 1000 - w * 0.13;
          if (u >= 0 && u <= 0.42) {
            any = true;
            const a = Math.sin(Math.PI * (u / 0.42)) * 0.8;
            for (let i = 0; i < BEADS; i++) {
              const id = w * BEADS + i;
              beads.setColorAt(id, tmpC.copy(baseCol[id]).lerp(WARM, a));
            }
          }
        }
        if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
        if (now > e.t0 + WIRES * 130 + 480) { fx.splice(f, 1); restoreColors(); }
        else alive = true;
      } else if (e.type === 'glow') {
        const u = (now - e.t0) / 380;
        if (u >= 1) { fx.splice(f, 1); restoreColors(); }
        else {
          alive = true;
          const a = Math.sin(Math.PI * u) * 0.55;
          for (const w of e.wires) {
            if (w < 0 || w >= WIRES) continue;
            for (let i = 0; i < BEADS; i++) {
              const id = w * BEADS + i;
              beads.setColorAt(id, tmpC.copy(baseCol[id]).lerp(GOLD, a));
            }
          }
          if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
        }
      } else if (e.type === 'nudge') {
        const u = (now - e.t0) / e.ms;          // 0..2: out, hold, back
        const id = 0, from = rightRest(0), to = XL + 2.3;
        if (u >= 2) { fx.splice(f, 1); bx[id] = from; }
        else {
          alive = true;
          let t = u < 1 ? u : 2 - u;
          t = 1 - Math.pow(1 - t, 3);
          bx[id] = from + (to - from) * t;
        }
        writeMatrix(id, 0);
        beads.instanceMatrix.needsUpdate = true;
      }
    }
    return alive;
  }

  /* --- render only when something changes ---------------------------------------------- */
  let raf = 0;
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function stepTweens(now) {
    let alive = false;
    let dirty = false;
    for (let id = 0; id < tw.length; id++) {
      const e = tw[id];
      if (!e) continue;
      const u = (now - e.t0 - e.delay) / e.ms;
      if (u < 0) { alive = true; continue; }
      if (u >= 1) { bx[id] = e.to; tw[id] = null; }
      else { bx[id] = e.from + (e.to - e.from) * easeOutCubic(u); alive = true; }
      writeMatrix(id, Math.floor(id / BEADS));
      dirty = true;
    }
    if (dirty) beads.instanceMatrix.needsUpdate = true;
    return alive;
  }
  function tick() {
    raf = 0;
    const now = performance.now();
    const tweens = stepTweens(now);
    const effects = stepFx(now);
    renderer.render(scene, camera);
    if (tweens || effects || now < fxUntil) raf = requestAnimationFrame(tick);
    else if (fxDone) { const done = fxDone; fxDone = null; done(); }
  }
  function requestRender() { if (!raf) raf = requestAnimationFrame(tick); }

  /* --- camera fit: straight on with a slight tilt; every row stays level ---------------- */
  const bbox = new THREE.Box3().setFromObject(frame);
  function resize(cw, ch, pads) {
    if (!cw || !ch) return;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    const padL = (pads && pads.left) || 0.9;
    const padR = (pads && pads.right) || 0.9;
    const padT = pads && pads.top !== undefined ? pads.top : 2.0;   // room for the number
    const padB = pads && pads.bottom !== undefined ? pads.bottom : 0.7;
    const minX = bbox.min.x - padL, maxX = bbox.max.x + padR;
    const minY = bbox.min.y - padB, maxY = bbox.max.y + padT;
    const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    const halfW = (maxX - minX) / 2, halfH = (maxY - minY) / 2;
    const vfov = (camera.fov * Math.PI) / 180;
    const dist = Math.max(halfH / Math.tan(vfov / 2), halfW / (Math.tan(vfov / 2) * camera.aspect)) * 1.02 + 4;
    const tilt = 0.04; // ~2.3°: reads as a real object, rows level (no roll)
    camera.position.set(midX, midY + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.lookAt(midX, midY, 0);
    camera.updateProjectionMatrix();
    visW = halfW * 2; visH = halfH * 2;
    requestRender();
  }
  function beadCssPx() {
    const r = canvas.getBoundingClientRect();
    return 2 * R * Math.min(r.width / visW, r.height / visH);
  }

  function setHidden(hidden) {
    if (hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else requestRender();
  }

  /* initial layout, instant */
  for (let w = 0; w < WIRES; w++) {
    curL[w] = 0;
    for (let i = 0; i < BEADS; i++) bx[w * BEADS + i] = rightRest(i);
  }
  writeAll();
  if (beads.instanceColor) beads.instanceColor.needsUpdate = true;

  return {
    WIRES, BEADS, STEP, GAP, XL, XR, MID, leftRest, rightRest,
    resize, setWire, beginDrag, dragTo, endDrag, isDragging, liveCount,
    rowAndBead, worldFromClient, sparkle, glowWires, nudge,
    beadCssPx, requestRender, setHidden,
    dispose() { if (raf) cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
