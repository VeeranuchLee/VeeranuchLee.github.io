/* hair-salon-app/js/doll.js */
/* doll.js -- Worker B: the doll herself.
   The head is the sculpt from shape.js (headRadius), so skin, paint and hair all agree.
   The painted face decals (assets/face-blue|brown|green.webp) use the pilot's exact
   projection; a built shape-face shows until a decal loads, or if it never does.
   Below the head: one smooth swept body (neck flowing into shoulders and bust, no cylinder
   on a cone) following bodyRadius, a pink satin top with a sweetheart neckline, straps and
   a ruffle, the bead necklace, small ears with pearl drops, and a glossy white-and-pink
   stand. Skin is light warm vinyl with a small sheen and no self-shadowing, so it never
   goes grey; the even warm light lives in scene.js. THREE is passed in by the app. */
import { headRadius, bodyRadius } from './shape.js?v=a063c83cd-20261230135218';

const FACE_W = 1.09, FACE_Y = -0.115;        // decal projection, unchanged from the pilot
const EYE_TINT = { blue: 0x3f86d8, brown: 0x6f4a2e, green: 0x3f9d6b };
const AROUND = 64, TOP_Y = -0.78, BOT_Y = -2.42, ROWS = 40;

export function createDoll(THREE, opts = {}) {
  const V3 = THREE.Vector3, loadTexture = opts.loadTexture;
  const object = new THREE.Group(); object.name = 'doll';

  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xffd9c4, roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.5,
    sheen: 0.35, sheenColor: new THREE.Color(0xffe6da), sheenRoughness: 0.6, envMapIntensity: 0.7 });
  const gloss = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.25, clearcoat: 0.55, clearcoatRoughness: 0.12, ...extra });

  /* ---- head: the shared sculpt ---- */
  const headGeo = new THREE.SphereGeometry(1, 144, 100);
  { const P = headGeo.attributes.position, v = new V3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize();
      const r = headRadius({ x: v.x, y: v.y, z: v.z });
      P.setXYZ(i, v.x * r, v.y * r, v.z * r);
    }
    headGeo.computeVertexNormals();
  }
  const head = new THREE.Mesh(headGeo, skin);   // casts and receives no shadow: even vinyl
  object.add(head);

  /* ---- the built face, shown until the painted decal arrives ---- */
  const feat = new THREE.Group(); object.add(feat);
  const onFace = (x, y, lift = 0) => {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const d = new V3(x, y, z).normalize();
    return { pos: d.clone().multiplyScalar(headRadius({ x: d.x, y: d.y, z: d.z }) + lift), n: d };
  };
  const stick = (mesh, x, y, lift = 0) => {
    const { pos, n } = onFace(x, y, lift);
    mesh.position.copy(pos); mesh.lookAt(pos.clone().add(n)); feat.add(mesh); return mesh;
  };
  const white = gloss(0xffffff), irisMat = gloss(EYE_TINT.blue), pupilM = gloss(0x141024),
    lipHi = gloss(0xf26d90), lipLo = gloss(0xe9567f),
    lashM = new THREE.MeshStandardMaterial({ color: 0x1d1420, roughness: 0.5 }),
    shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const EYE_X = 0.37, EYE_Y = -0.07;
  for (const sx of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.195, 32, 20), white);
    sclera.scale.set(1.22, 1, 0.28); stick(sclera, sx * EYE_X, EYE_Y);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.145, 28, 18), irisMat);
    iris.scale.set(1, 1, 0.3); stick(iris, sx * EYE_X, EYE_Y - 0.01, 0.03);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 18, 12), pupilM);
    pupil.scale.set(1, 1, 0.3); stick(pupil, sx * EYE_X, EYE_Y - 0.01, 0.045);
    stick(new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), shine), sx * EYE_X - 0.055, EYE_Y + 0.06, 0.065);
    stick(new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shine), sx * EYE_X + 0.05, EYE_Y - 0.05, 0.065);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.032, 8, 28, Math.PI * 0.92), lashM);
    lid.scale.set(1.08, 0.8, 1); lid.rotation.z = Math.PI * 0.04; stick(lid, sx * EYE_X, EYE_Y - 0.02, 0.03);
    for (let k = 0; k < 3; k++) {
      const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.075, 3, 6), lashM);
      const lp = onFace(sx * (EYE_X + 0.17 + k * 0.05), EYE_Y + 0.12 - k * 0.035, 0.04);
      lash.position.copy(lp.pos); lash.lookAt(lp.pos.clone().add(lp.n));
      lash.rotateZ(sx * (0.5 + k * 0.35)); feat.add(lash);
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xd8b4ef, transparent: true, opacity: 0.34, depthWrite: false }));
    shadow.scale.set(1.3, 0.55, 1); stick(shadow, sx * EYE_X, EYE_Y + 0.19, 0.008);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 6, 24, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x5a3526, roughness: 0.6 }));
    brow.scale.set(1.15, 0.5, 1); brow.rotation.z = Math.PI * 0.15; stick(brow, sx * (EYE_X + 0.02), EYE_Y + 0.28, 0.01);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24),
      new THREE.MeshBasicMaterial({ color: 0xff95ad, transparent: true, opacity: 0.3, depthWrite: false }));
    blush.scale.set(1, 0.7, 1); stick(blush, sx * 0.55, -0.3, 0.01);
  }
  { const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), gloss(0xf6c3ad, { roughness: 0.4 }));
    nose.scale.set(0.7, 1.1, 0.8); stick(nose, 0, -0.27);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 14), lipHi);
    upper.scale.set(1.75, 0.34, 0.36); stick(upper, 0, -0.44);
    const lower = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 14), lipLo);
    lower.scale.set(1.5, 0.44, 0.4); stick(lower, 0, -0.495);
  }

  /* ---- ears with pearl drops ---- */
  const pearl = gloss(0xfdf8ff, { roughness: 0.1, clearcoatRoughness: 0.05, iridescence: 0.4, iridescenceIOR: 1.6 });
  for (const sx of [-1, 1]) {
    const d = new V3(sx, -0.1, 0.1).normalize();
    const base = d.clone().multiplyScalar(headRadius({ x: d.x, y: d.y, z: d.z }));
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), skin);
    ear.scale.set(0.42, 1, 0.58); ear.position.copy(base).addScaledVector(d, 0.012);
    ear.rotation.y = sx * 0.3; ear.rotation.z = -sx * 0.1; object.add(ear);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), pearl);
    drop.position.copy(base).addScaledVector(d, 0.05); drop.position.y -= 0.175; object.add(drop);
  }

  /* ---- one smooth body: neck -> shoulders -> bust, from shape.js ---- */
  const ringAt = y => {
    const b = bodyRadius(Math.max(-3, Math.min(-0.8, y)));
    return { rx: Math.max(0.17, b.x), rz: Math.max(0.17, b.z) };
  };
  /* Rings of an elliptical sweep; theta = 0 is the front (+Z). Triangles wind so the
     outside faces front; the optional bottom cap faces down. */
  function ringsGeometry(rows, pointAt, capBottomY) {
    const pos = [], idx = [];
    for (let k = 0; k <= rows; k++) for (let j = 0; j < AROUND; j++) {
      const p = pointAt(k, j, (j / AROUND) * Math.PI * 2); pos.push(p[0], p[1], p[2]);
    }
    for (let k = 0; k < rows; k++) for (let j = 0; j < AROUND; j++) {
      const j2 = (j + 1) % AROUND, a = k * AROUND + j, b = k * AROUND + j2;
      idx.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
    if (capBottomY !== undefined) {
      const c = pos.length / 3; pos.push(0, capBottomY, 0);
      const r0 = rows * AROUND;
      for (let j = 0; j < AROUND; j++) idx.push(c, r0 + (j + 1) % AROUND, r0 + j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const body = new THREE.Mesh(ringsGeometry(ROWS, (k, j, t) => {
    const y = TOP_Y + (BOT_Y - TOP_Y) * (k / ROWS), r = ringAt(y);
    return [Math.sin(t) * r.rx, y, Math.cos(t) * r.rz];
  }, BOT_Y), skin);
  object.add(body);

  /* ---- the satin top: a sweetheart neckline, straps and a ruffle ---- */
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0xf58cc0, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.5,
    sheen: 0.9, sheenColor: new THREE.Color(0xffb0d8), sheenRoughness: 0.35,
    side: THREE.DoubleSide, envMapIntensity: 0.9 });
  const sweetheartY = a => {            // a: |angle| from centre front; a cleft, two bumps
    const y = -1.64 - 0.11 * Math.exp(-((a / 0.42) ** 2)) + 0.13 * Math.exp(-(((a - 0.78) / 0.5) ** 2));
    const back = THREE.MathUtils.smoothstep(a, 1.35, 2.2);
    return y * (1 - back) + (-1.47) * back;
  };
  const wrapA = t => Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
  const M = 14;
  const top = new THREE.Mesh(ringsGeometry(M, (m, j, t) => {
    const yT = sweetheartY(wrapA(t));
    const y = yT + (BOT_Y - 0.03 - yT) * (m / M);
    const r = ringAt(y), off = 0.016 + 0.026 * (m / M);
    return [Math.sin(t) * (r.rx + off), y, Math.cos(t) * (r.rz + off * 1.2)];
  }), satin);
  top.castShadow = true;
  object.add(top);
  const edgeTube = (off, dy, tubeR, material) => {   // the ruffle follows the neckline
    const pts = [];
    for (let j = 0; j < 48; j++) {
      const t = (j / 48) * Math.PI * 2, y = sweetheartY(wrapA(t)) + dy, r = ringAt(y);
      pts.push(new V3(Math.sin(t) * (r.rx + off), y, Math.cos(t) * (r.rz + off * 1.2)));
    }
    object.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 140, tubeR, 10, true), material));
  };
  edgeTube(0.075, 0.012, 0.055, gloss(0xfff3fa, { roughness: 0.5, clearcoat: 0.1 }));
  edgeTube(0.135, -0.02, 0.036, gloss(0xffd3ea, { roughness: 0.5, clearcoat: 0.1 }));
  for (const sx of [-1, 1]) {                        // straps over the shoulders
    const pts = [[0.78, -1.51], [Math.PI / 2, -1.4], [2.35, -1.53]].map(([th, y]) => {
      const r = ringAt(y);
      return new V3(sx * Math.sin(th) * (r.rx + 0.03), y + 0.04, Math.cos(th) * (r.rz + 0.04));
    });
    object.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.034, 8), satin));
  }

  /* ---- the bead necklace (kept from the pilot) ---- */
  { const BEADS = [0xff5fa2, 0xffd34d, 0x6ad37a, 0xa77bf0, 0xff6b5a, 0x56b4f5];
    const beadGeo = new THREE.SphereGeometry(0.052, 14, 10);
    const mats = BEADS.map(c => gloss(c, { roughness: 0.15 }));
    for (let k = 0; k < 30; k++) {
      const t = (k / 30) * Math.PI * 2, front = Math.max(0, Math.cos(t));
      const y = -1.31 - 0.15 * front * front, r = ringAt(y);
      const bead = new THREE.Mesh(beadGeo, mats[k % mats.length]);
      bead.position.set(Math.sin(t) * (r.rx + 0.045), y, Math.cos(t) * (r.rz + 0.055));
      object.add(bead);
    }
  }

  /* ---- the stand: round, glossy, white and pink ---- */
  { const bot = ringAt(BOT_Y), plateR = Math.max(bot.rx, 0.95) + 0.12;
    const whitePlastic = gloss(0xf8f3f8, { roughness: 0.18 });
    const pinkPlastic = gloss(0xffa9cf, { roughness: 0.2 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(plateR, plateR + 0.1, 0.16, 56), whitePlastic);
    plate.position.y = BOT_Y - 0.1; plate.receiveShadow = true; object.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(plateR + 0.02, 0.05, 12, 56), pinkPlastic);
    rim.rotation.x = Math.PI / 2; rim.position.y = BOT_Y - 0.01; rim.receiveShadow = true; object.add(rim);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(plateR + 0.14, plateR + 0.22, 0.18, 56), pinkPlastic);
    base.position.y = BOT_Y - 0.3; object.add(base);
  }

  /* ---- the painted face ---- */
  let faceMesh = null;
  const prepTexture = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  function buildFaceMesh(tex) {
    const g = headGeo.clone(), P = g.attributes.position, uv = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (z < 0.05) { uv[2 * i] = -1; uv[2 * i + 1] = -1; continue; }   // the back shows nothing
      uv[2 * i] = 0.5 + x / (2 * FACE_W * 0.9);
      uv[2 * i + 1] = 0.5 + (y - FACE_Y) / (2 * FACE_W);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    faceMesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({
      map: tex, transparent: true, roughness: 0.6, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, clearcoat: 0.12, clearcoatRoughness: 0.4,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 0.6 }));
    faceMesh.scale.setScalar(1.003);
    object.add(faceMesh);
  }
  function applyFace(name) {
    if (!EYE_TINT[name]) return Promise.resolve(false);
    irisMat.color.setHex(EYE_TINT[name]);
    if (typeof loadTexture !== 'function') return Promise.resolve(false);
    let p; try { p = loadTexture('./assets/face-' + name + '.webp'); }
    catch (e) { return Promise.resolve(false); }
    return Promise.resolve(p).then(t => {
      if (!t) return;
      prepTexture(t);
      if (!faceMesh) buildFaceMesh(t);
      else { faceMesh.material.map = t; faceMesh.material.needsUpdate = true; }
      feat.visible = false;
    }).catch(() => {});
  }
  let readyCalled = false;
  const ready = () => { if (!readyCalled) { readyCalled = true; if (typeof opts.onReady === 'function') opts.onReady(); } };
  applyFace('blue').then(ready, ready);

  return { object, setEyes: n => { applyFace(n); } };
}
