/* hair-salon-app/js/doll.js */
/* doll.js -- Worker B: the doll herself.
   The head is the sculpt from shape.js (headRadius), so skin, paint and hair all agree.
   The painted head (assets/head-blue|brown|green.webp) is one painting; the head has the
   painting's own outline (shape.js), so the paint fits it.
   Below the head: one smooth swept body (neck flowing into shoulders and bust, no cylinder
   on a cone) following bodyRadius, a pink satin top with a sweetheart neckline, straps and
   a ruffle, the bead necklace, small ears with pearl drops, and a glossy white-and-pink
   stand. Skin is light warm vinyl with a small sheen and no self-shadowing, so it never
   goes grey; the even warm light lives in scene.js. THREE is passed in by the app. */
import { headRadius, bodyRadius } from './shape.js?v=8d5ee62a1-20261230212355';

const EYES = ['blue', 'brown', 'green'];
const AROUND = 64, TOP_Y = -0.78, BOT_Y = -2.42, ROWS = 40;

export function createDoll(THREE, opts = {}) {
  const V3 = THREE.Vector3, loadTexture = opts.loadTexture;
  const object = new THREE.Group(); object.name = 'doll';

  /* The paint carries its own soft shading, so the light only rounds it off. Neck, ears and head share it. */
  const SKIN = 0xfac4a7;
  const vinyl = () => new THREE.MeshPhysicalMaterial({ color: SKIN, emissive: SKIN, emissiveIntensity: 0.42, roughness: 0.72, clearcoat: 0.06, clearcoatRoughness: 0.6, envMapIntensity: 0.35 });
  const skin = vinyl(), headMat = vinyl(), hollow = vinyl();
  hollow.color.setHex(0xf0a58c); hollow.emissive.setHex(0xf0a58c);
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
  const head = new THREE.Mesh(headGeo, headMat);   // casts and receives no shadow: even vinyl
  object.add(head);

  /* ---- ears with pearl drops ---- */
  const pearl = gloss(0xfdf8ff, { roughness: 0.1, clearcoatRoughness: 0.05, iridescence: 0.4, iridescenceIOR: 1.6 });
  for (const sx of [-1, 1]) {
    const d = new V3(sx, -0.36, -0.02).normalize();
    const base = d.clone().multiplyScalar(headRadius({ x: d.x, y: d.y, z: d.z }));
    /* a small shell: a soft rim, a rosy hollow, a lobe */
    const ear = new THREE.Group(), part = (geo, mat, x, y, z, sx1, sy1, sz1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx1, sy1, sz1); ear.add(m); return m; };
    part(new THREE.SphereGeometry(0.16, 28, 20), skin, 0, 0, 0, 0.42, 1.15, 0.78);
    part(new THREE.TorusGeometry(0.115, 0.03, 12, 36), skin, sx * 0.055, 0.02, 0, 0.95, 1.22, 1).rotation.y = Math.PI / 2;
    part(new THREE.SphereGeometry(0.09, 20, 14), hollow, sx * 0.045, 0.015, 0.012, 0.36, 1.2, 0.86);
    part(new THREE.SphereGeometry(0.052, 16, 12), skin, sx * 0.045, -0.15, 0.02, 0.8, 1, 1);
    ear.position.copy(base).addScaledVector(d, 0.02);
    ear.rotation.y = -sx * 0.42; ear.rotation.z = -sx * 0.1; object.add(ear);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), pearl);
    drop.position.copy(base).addScaledVector(d, 0.05); drop.position.y -= 0.2; object.add(drop);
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

  /* ---- the painted head: one painting, laid on from the front ---- */
  const FLAT = 1.08;                       // the painting covers -1.08..1.08 of the head both ways
  { const P = headGeo.attributes.position, uv = headGeo.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const back = P.getZ(i) < 0;          // behind, only the plain skin at the picture's edge
      uv.setXY(i, back ? (P.getX(i) < 0 ? 0.005 : 0.995) : 0.5 + P.getX(i) / (2 * FLAT), 0.5 + P.getY(i) / (2 * FLAT));
    }
  }
  function applyFace(name) {
    if (!EYES.includes(name) || typeof loadTexture !== 'function') return Promise.resolve(false);
    let p; try { p = loadTexture('./assets/head-' + name + '.webp'); }
    catch (e) { return Promise.resolve(false); }
    return Promise.resolve(p).then(t => {
      if (!t) return;
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      headMat.map = headMat.emissiveMap = t; headMat.color.setHex(0xffffff); headMat.emissive.setHex(0xffffff);
      headMat.needsUpdate = true;
    }).catch(() => {});
  }
  let readyCalled = false;
  const ready = () => { if (!readyCalled) { readyCalled = true; if (typeof opts.onReady === 'function') opts.onReady(); } };
  applyFace('blue').then(ready, ready);

  return { object, setEyes: n => { applyFace(n); } };
}
