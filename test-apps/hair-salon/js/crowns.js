/* crowns.js -- everything worn across the top of her head. Built from primitives, no assets.
   Every piece has its origin at the head centre, so the app puts it at the head's origin unchanged.
   Two frames: `arch` runs from ear to ear and leans forward (tiaras), `ring` sits on top like a crown. */
export const CROWNS = ['tiara', 'crown', 'ice', 'snow', 'pearl', 'starry', 'hearts', 'wings', 'blossom', 'leaf', 'sea', 'headband'];

export function makeCrown(THREE, name, { mat, bowInto, starShape, heartShape }) {
  const g = new THREE.Group(), V3 = THREE.Vector3, UP = new V3(0, 1, 0);
  const gold = mat(0xffcf4d), silver = mat(0xf3f1fb, { metalness: 0.35, roughness: 0.18 }), rose = mat(0xf6b3a4, { metalness: 0.25, roughness: 0.2 });
  const pearl = mat(0xfff8fc), red = mat(0xff4f7e), pink = mat(0xff5fa8), lavender = mat(0xb59af0), deep = mat(0xdf3f8e);
  const mesh = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const ball = (parent, r, m, x = 0, y = 0, z = 0) => mesh(parent, new THREE.SphereGeometry(r, 18, 12), m, x, y, z);
  const flat = (shape, depth = 0.04) => { const e = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }); e.translate(0, 0, -depth / 2); return e; };
  const shard = (r, h) => { const e = new THREE.CylinderGeometry(r * 0.72, r, h * 0.68, 6), t = new THREE.ConeGeometry(r * 0.72, h * 0.32, 6); e.translate(0, h * 0.34, 0); t.translate(0, h * 0.84, 0); return [e, t]; };
  const snowflake = (parent, r, m) => { for (let i = 0; i < 6; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 3; parent.add(arm); mesh(arm, new THREE.CapsuleGeometry(r * 0.085, r * 0.9, 3, 8), m, 0, r * 0.5, 0); for (const s of [-1, 1]) mesh(arm, new THREE.CapsuleGeometry(r * 0.065, r * 0.26, 3, 8), m, s * r * 0.14, r * 0.72, 0).rotation.z = -s * 0.9; } ball(parent, r * 0.17, m); };
  /* the arch: at(deg) with 90 on top; stand(deg) is a place there with +Y pointing away from her head */
  const RX = 1.0, RY = 1.13, at = (deg, k = 1) => { const a = deg * Math.PI / 180; return new V3(Math.cos(a) * RX * k, Math.sin(a) * RY * k, 0); };
  let arch = null;
  const makeArch = (m, thick = 0.045, from = 18, lean = 0.62) => {
    arch = new THREE.Group(); arch.rotation.x = lean; g.add(arch);
    const pts = []; for (let d = from; d <= 180 - from; d += 4) pts.push(at(d));
    mesh(arch, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, thick, 12), m);
    for (const d of [from, 180 - from]) { const p = at(d); ball(arch, thick * 1.02, m, p.x, p.y, 0); }
  };
  const stand = (deg, out = 0, z = 0) => { const s = new THREE.Group(), p = at(deg), n = p.clone().normalize(); s.position.copy(p).addScaledVector(n, out); s.position.z = z; s.quaternion.setFromUnitVectors(UP, n); arch.add(s); return s; };
  /* the ring: place(deg) stands on it, +Y up and a little outwards, +Z away from her */
  let ring = null, R = 0.74;
  const makeRing = (lean = 0.1, y = 0.98) => { ring = new THREE.Group(); ring.position.set(0, y, 0.02); ring.rotation.x = lean; g.add(ring); };
  const place = (deg, y = 0, r = R, tilt = 0.12) => { const a = deg * Math.PI / 180, s = new THREE.Group(), t = new THREE.Group(); s.position.set(Math.sin(a) * r, y, Math.cos(a) * r); s.rotation.y = a; t.rotation.x = tilt; s.add(t); ring.add(s); return t; };
  const hoop = (m, thick, y = 0, r = R) => { mesh(ring, new THREE.TorusGeometry(r, thick, 12, 72), m, 0, y, 0).rotation.x = Math.PI / 2; };
  const petals = (parent, r, m, mid, n = 6) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, p = ball(parent, r * 0.52, m, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0); p.scale.set(1.12, 0.78, 0.42); p.rotation.z = a; } ball(parent, r * 0.36, mid, 0, 0, r * 0.16).scale.z = 0.6; };
  const leafInto = (parent, h, m) => { const l = ball(parent, h * 0.5, m, 0, h * 0.5, 0); l.scale.set(0.42, 1, 0.16); return l; };

  if (name === 'tiara') {
    makeArch(gold);
    for (const [d, h] of [[48, 0.13], [62, 0.2], [76, 0.26], [90, 0.36], [104, 0.26], [118, 0.2], [132, 0.13]]) { const s = stand(d); mesh(s, new THREE.ConeGeometry(0.062, h, 14), gold, 0, h / 2, 0); ball(s, 0.034, pearl, 0, h + 0.015, 0); }
    ball(stand(90, 0.02), 0.07, red, 0, 0, 0.05); for (const d of [69, 111]) ball(stand(d), 0.046, pink, 0, 0, 0.045); for (const d of [55, 125]) ball(stand(d), 0.036, lavender, 0, 0, 0.045);
  } else if (name === 'headband') {
    makeArch(pink, 0.045, 2, 0.3); const s = stand(58, 0.03, 0.03); s.rotation.z += 0.05; bowInto(s, 1.5, deep, pearl);
  } else if (name === 'crown') {
    makeRing(0.12, 0.86); hoop(gold, 0.05); hoop(gold, 0.034, 0.15, R + 0.012);
    const wall = new THREE.CylinderGeometry(R + 0.012, R, 0.15, 72, 1, true), gem = [red, mat(0x3f9bf0), mat(0x38b47a), lavender];
    const w = mat(0xffcf4d); w.side = THREE.DoubleSide; mesh(ring, wall, w, 0, 0.075, 0);
    for (let i = 0; i < 8; i++) {
      const p = place(i * 45, 0.13, R + 0.012), tri = new THREE.Shape(); tri.moveTo(-0.27, 0); tri.lineTo(0, 0.28); tri.lineTo(0.27, 0); tri.closePath();
      mesh(p, flat(tri, 0.03), gold); ball(p, 0.058, i % 2 ? pearl : red, 0, 0.32, 0);
      const j = ball(place(i * 45, 0.075, R + 0.03, 0), 0.056, gem[i % 4]); j.scale.set(1, 1.2, 0.6); ball(place(i * 45 + 22.5, 0.075, R + 0.03, 0), 0.03, pearl);
    }
  } else if (name === 'ice') {
    const ice = mat(0xbfe9ff, { roughness: 0.05, transparent: true, opacity: 0.86, flatShading: true, emissive: 0x3fa9e6, emissiveIntensity: 0.16 }), clear = mat(0xe9f9ff, { roughness: 0.04, transparent: true, opacity: 0.9, flatShading: true, emissive: 0x8fd6ff, emissiveIntensity: 0.14 });
    makeRing(); hoop(silver, 0.045); const H = [0.56, 0.24, 0.4, 0.22, 0.36, 0.2, 0.32, 0.2, 0.3, 0.2, 0.32, 0.2, 0.36, 0.22, 0.4, 0.24];
    H.forEach((h, i) => { const p = place(i * 22.5, 0, R, 0.14); for (const e of shard(i % 2 ? 0.06 : 0.088, h)) mesh(p, e, i % 2 ? clear : ice); if (!(i % 2)) for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.x = s * 0.07; q.rotation.z = -s * 0.32; p.add(q); for (const e of shard(0.042, h * 0.55)) mesh(q, e, clear); } });
    const j = mesh(place(0, 0.02, R + 0.07, 0), new THREE.OctahedronGeometry(0.085), mat(0x57b7f2, { roughness: 0.05, flatShading: true })); j.scale.set(0.8, 1.2, 0.5);
  } else if (name === 'snow') {
    const fluff = mat(0xffffff, { roughness: 0.95, clearcoat: 0, emissive: 0xdff1ff, emissiveIntensity: 0.12 }), flake = mat(0xa8dcfa, { roughness: 0.12, emissive: 0x58b4ea, emissiveIntensity: 0.12 });
    makeRing(0.1, 0.93); for (let i = 0; i < 26; i++) { const b = ball(ring, 0.088 + 0.014 * (i % 3), fluff, Math.sin(i / 26 * Math.PI * 2) * R, 0.008 * (i % 2), Math.cos(i / 26 * Math.PI * 2) * R); b.scale.y = 0.9; }
    for (let i = 0; i < 8; i++) { const p = place(i * 45, 0.05, R, 0.1), r = i ? (i % 2 ? 0.13 : 0.16) : 0.2, s = new THREE.Group(); s.position.y = r + 0.05; p.add(s); snowflake(s, r, i % 2 ? silver : flake); }
    for (let i = 0; i < 8; i++) ball(place(i * 45 + 22.5, 0.13), 0.036, pearl);
  } else if (name === 'pearl') {
    makeArch(silver, 0.032); for (let d = 24; d <= 156; d += 6) ball(stand(d, 0.035), 0.043, pearl);
    for (const [d, h] of [[54, 0.13], [66, 0.18], [78, 0.24], [90, 0.32], [102, 0.24], [114, 0.18], [126, 0.13]]) { const s = stand(d); mesh(s, new THREE.TorusGeometry(h * 0.36, 0.015, 8, 26), silver, 0, h * 0.62, 0).scale.y = 1.35; const q = ball(s, h * 0.2, d === 90 ? mat(0xffc3dc) : pearl, 0, h * 0.5, 0); q.scale.y = 1.35; ball(s, 0.03, pearl, 0, h * 1.12 + 0.02, 0); }
  } else if (name === 'starry') {
    const pale = mat(0xffe58a), geo = flat(starShape(THREE)); makeArch(silver, 0.038);
    for (const [d, k] of [[46, 0.5], [61, 0.68], [76, 0.86], [90, 1.35], [104, 0.86], [119, 0.68], [134, 0.5]]) { const s = stand(d), o = mesh(s, geo, d % 2 ? pale : gold, 0, 0.17 * k + 0.05, 0); o.scale.setScalar(k); o.rotation.z = Math.PI; }
    for (const d of [53, 68, 83, 97, 112, 127]) ball(stand(d, 0.05), 0.03, lavender);
  } else if (name === 'hearts') {
    const geo = flat(heartShape(THREE)); makeArch(rose, 0.04);
    for (const [d, k, m] of [[48, 0.62, pink], [62, 0.82, red], [76, 1.02, pink], [90, 1.6, red], [104, 1.02, pink], [118, 0.82, red], [132, 0.62, pink]]) { const o = mesh(stand(d), geo, m, 0, 0.12 * k + 0.04, 0); o.scale.setScalar(k); }
    for (const d of [55, 69, 83, 97, 111, 125]) ball(stand(d, 0.045), 0.027, pearl);
  } else if (name === 'wings') {
    makeArch(gold, 0.034); const tints = [mat(0x7cc8ff), mat(0xb59af0), mat(0xff9ccb), mat(0x7edcc0)];
    [[44, 0.6], [59, 0.8], [74, 0.95], [90, 1.4], [106, 0.95], [121, 0.8], [136, 0.6]].forEach(([d, k], i) => { const b = new THREE.Group(), s = stand(d); b.position.set(0, 0.1 * k + 0.05, 0.02); b.scale.setScalar(k); s.add(b); const m = tints[Math.abs(3 - i) % 4];
      for (const sx of [-1, 1]) { const u = ball(b, 0.092, m, sx * 0.09, 0.055, 0); u.scale.set(1.15, 0.95, 0.2); u.rotation.z = sx * 0.4; u.rotation.y = -sx * 0.35; const l = ball(b, 0.066, m, sx * 0.066, -0.05, 0); l.scale.set(1, 0.8, 0.2); l.rotation.z = -sx * 0.4; ball(b, 0.02, pearl, sx * 0.105, 0.07, 0.022); }
      mesh(b, new THREE.CapsuleGeometry(0.02, 0.13, 4, 10), gold, 0, 0, 0.015); });
  } else if (name === 'blossom') {
    const green = mat(0x6cbf6a, { roughness: 0.5 }), kinds = [pink, mat(0xffffff), mat(0xffb35c), lavender, mat(0xff8fa8), mat(0xffe27a)], mid = [gold, gold, mat(0xc9663a), pearl, gold, mat(0xc9843a)];
    makeRing(0.12, 0.94); R = 0.76; hoop(green, 0.036);
    for (let i = 0; i < 15; i++) { const p = place(i * 24, 0.02, R + 0.045, -0.35), k = i * 5 % 6; petals(p, i % 3 ? 0.115 : 0.155, kinds[k], mid[k]); }
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const q = new THREE.Group(); place(i * 24 + 12, 0, R + 0.01, 0).add(q); q.rotation.z = s * (s > 0 ? 0.7 : 2.3); leafInto(q, 0.17, green); }
  } else if (name === 'leaf') {
    const g2 = mat(0xf0b93a, { metalness: 0.2 }); makeArch(gold, 0.026, 12, 0.5);
    for (let d = 16; d <= 164; d += 8) { if (Math.abs(d - 90) < 6) continue; const inw = d < 90 ? 1 : -1; for (const s of [-1, 1]) { const q = new THREE.Group(); stand(d, 0.015).add(q); q.rotation.set(s > 0 ? 0.25 : -0.1, 0, inw * (s > 0 ? 0.55 : 1.15)); leafInto(q, s > 0 ? 0.24 : 0.17, s > 0 ? gold : g2); } }
    const c = stand(90, 0.07, 0.03); const j = mesh(c, new THREE.OctahedronGeometry(0.085), mat(0x38b47a, { flatShading: true })); j.scale.set(0.85, 1.25, 0.6);
  } else if (name === 'sea') {
    const aqua = mat(0x5fd6cf), coral = mat(0xff8f7a), shellPink = mat(0xffc0cf); makeArch(aqua, 0.036);
    const shell = (s, k, m) => { for (let i = -3; i <= 3; i++) { const q = new THREE.Group(); q.rotation.z = -i * 0.27; s.add(q); const r = ball(q, 0.1 * k, m, 0, 0.13 * k, 0); r.scale.set(0.36, 1.25 - Math.abs(i) * 0.07, 0.34); } ball(s, 0.045 * k, pearl, 0, 0.01, 0.035 * k); };
    for (const [d, k, m] of [[90, 1.45, shellPink], [68, 0.95, lavender], [112, 0.95, lavender], [48, 0.75, shellPink], [132, 0.75, shellPink]]) shell(stand(d, 0.03), k, m);
    for (const d of [58, 79, 101, 122]) { const s = stand(d, 0.02); for (const [z, h] of [[0, 0.17], [0.55, 0.11], [-0.55, 0.11]]) { const q = new THREE.Group(); q.rotation.z = z; s.add(q); mesh(q, new THREE.CapsuleGeometry(0.018, h, 3, 8), coral, 0, h / 2, 0); ball(q, 0.025, coral, 0, h, 0); } }
    for (const d of [30, 38, 142, 150]) ball(stand(d, 0.04), 0.036, pearl);
  }
  return g;
}
