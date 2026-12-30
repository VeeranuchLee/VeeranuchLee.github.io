/* hair-salon-app/js/clips.js */
/* clips.js -- Worker B: glossy toy hair clips built from primitives, no assets.
   The five ornaments face +Z with +Y up and their origin is at the back, where they
   touch the hair (a small clasp sits just behind z = 0). What she wears across the top of
   her head is in crowns.js. THREE is passed in. */
import { CROWNS, makeCrown } from './crowns.js?v=3c05e7841-20261230221255';
export { CROWNS };
export const CLIPS = ['bow', 'flower', 'star', 'heart', 'butterfly', ...CROWNS];

function starShape(THREE) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.085 : 0.185;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath(); return s;
}
function heartShape(THREE) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.13);
  s.bezierCurveTo(-0.2, -0.02, -0.155, 0.115, -0.062, 0.115);
  s.bezierCurveTo(-0.018, 0.115, 0, 0.085, 0, 0.06);
  s.bezierCurveTo(0, 0.085, 0.018, 0.115, 0.062, 0.115);
  s.bezierCurveTo(0.155, 0.115, 0.2, -0.02, 0, -0.13);
  return s;
}

export function makeClip(THREE, name) {
  const g = new THREE.Group();
  g.name = name; g.userData.clip = name;
  const V3 = THREE.Vector3;
  const mat = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.16, clearcoat: 0.55, clearcoatRoughness: 0.08, envMapIntensity: 1.15, ...extra });
  const pink = mat(0xff5fa8), deep = mat(0xdf3f8e), white = mat(0xfff8fc),
    gold = mat(0xffcf4d), goldDark = mat(0xd9a93e), lavender = mat(0xb59af0),
    red = mat(0xff4f7e), silver = mat(0xf7f1f6, { metalness: 0.3, roughness: 0.2 });
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); return me; };
  const clasp = m => add(new THREE.BoxGeometry(0.15, 0.06, 0.09), m, 0, 0, -0.05);
  const bowInto = (parent, s, loops, knot) => {          // a bow of loops, tails and a knot
    for (const sx of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.095 * s, 20, 14), loops);
      loop.scale.set(1.3, 0.85, 0.35); loop.position.set(sx * 0.095 * s, 0.012 * s, 0.04 * s);
      loop.rotation.z = sx * 0.3; parent.add(loop);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 12, 10), knot);
      tail.scale.set(0.55, 1.5, 0.3); tail.position.set(sx * 0.06 * s, -0.115 * s, 0.015 * s);
      tail.rotation.z = sx * 0.5; parent.add(tail);
    }
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 16, 12), knot);
    k.position.z = 0.055 * s; parent.add(k);
  };

  if (name === 'bow') {
    bowInto(g, 1, pink, deep); clasp(deep);
  } else if (name === 'flower') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = add(new THREE.SphereGeometry(0.082, 20, 14), i % 2 ? pink : white,
        Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.03);
      p.scale.set(0.72, 1.15, 0.32); p.rotation.z = a;
    }
    const c = add(new THREE.SphereGeometry(0.055, 16, 12), gold, 0, 0, 0.05);
    c.scale.set(1, 1, 0.6);
    clasp(deep);
  } else if (name === 'star') {
    add(new THREE.ExtrudeGeometry(starShape(THREE),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), gold, 0, 0, 0.005);
    clasp(goldDark);
  } else if (name === 'heart') {
    add(new THREE.ExtrudeGeometry(heartShape(THREE),
      { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), red, 0, 0, 0.005);
    clasp(deep);
  } else if (name === 'butterfly') {
    add(new THREE.CapsuleGeometry(0.028, 0.13, 4, 10), deep, 0, 0, 0.035);
    for (const sx of [-1, 1]) {
      const up = add(new THREE.SphereGeometry(0.092, 20, 14), lavender, sx * 0.1, 0.05, 0.02);
      up.scale.set(1.25, 0.95, 0.22); up.rotation.z = sx * 0.35;
      const lo = add(new THREE.SphereGeometry(0.07, 16, 12), mat(0xcdb4f5), sx * 0.072, -0.06, 0.015);
      lo.scale.set(1.0, 0.75, 0.2); lo.rotation.z = -sx * 0.4;
      add(new THREE.SphereGeometry(0.018, 8, 6), white, sx * 0.115, 0.075, 0.045);
      const ant = add(new THREE.CapsuleGeometry(0.007, 0.055, 3, 6), deep, sx * 0.024, 0.115, 0.03);
      ant.rotation.z = sx * 0.75;
    }
    clasp(deep);
  } else if (CROWNS.includes(name)) {
    g.add(makeCrown(THREE, name, { mat, bowInto, starShape, heartShape }));
  }
  return g;
}
