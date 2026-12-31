/* hair-salon-app/js/scene.js */
/* scene.js -- Worker B: the stage.
   NeutralToneMapping (never ACES), exposure 1.0, pixel ratio capped at 2. A small PMREM
   room: light #d9d2dc walls, one bright window panel on the upper left (where the key
   light is) and a warm floor. White-over-peach hemisphere at 1.0, one key from the front
   upper left at 1.8 carrying one soft shadow (intensity 0.35), plus a small warm fill so
   the vinyl never goes grey. A calm pastel salon (round mirror with bulbs, a shelf) is
   drawn once on a canvas and hung far behind. The camera frames y +1.62 .. -2.6 into the
   free area between the insets, in both orientations. THREE is passed in by the app. */

function backdropGradient(THREE) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ece7f1'); gr.addColorStop(1, '#ddd6e2');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function salonTexture(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
  const rrect = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const wall = g.createLinearGradient(0, 0, 0, 1024);
  wall.addColorStop(0, '#ede6f2'); wall.addColorStop(0.62, '#e3d9e9'); wall.addColorStop(1, '#d8cddf');
  g.fillStyle = wall; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#cec0d8'; g.fillRect(0, 716, 1024, 308);            // wainscot
  g.fillStyle = '#eee4f1'; g.fillRect(0, 716, 1024, 12);
  const cx = 512, cy = 316, R = 225;                                  // the round mirror
  g.save(); g.shadowColor = 'rgba(110,80,125,0.35)'; g.shadowBlur = 42;
  g.fillStyle = '#f7f1f8'; circle(cx, cy, R + 24); g.fill(); g.restore();
  const glass = g.createRadialGradient(cx - 70, cy - 90, 40, cx, cy, R);
  glass.addColorStop(0, '#f6f8fb'); glass.addColorStop(0.55, '#e9ecf3'); glass.addColorStop(1, '#dad4de');
  g.fillStyle = glass; circle(cx, cy, R); g.fill();
  g.globalAlpha = 0.55; g.fillStyle = '#ffffff';                      // a soft sheen
  g.beginPath(); g.moveTo(cx - R + 26, cy + 86); g.lineTo(cx - 46, cy - R + 6);
  g.lineTo(cx + 4, cy - R + 6); g.lineTo(cx - R + 86, cy + 86); g.closePath(); g.fill();
  g.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {                                      // bulbs round the mirror
    const a = (i / 14) * Math.PI * 2 - Math.PI / 2;
    const bx = cx + Math.cos(a) * (R + 16), by = cy + Math.sin(a) * (R + 16);
    const glow = g.createRadialGradient(bx, by, 2, bx, by, 34);
    glow.addColorStop(0, 'rgba(255,246,216,0.95)'); glow.addColorStop(0.45, 'rgba(255,238,198,0.4)');
    glow.addColorStop(1, 'rgba(255,238,198,0)');
    g.fillStyle = glow; circle(bx, by, 34); g.fill();
    g.fillStyle = '#fff8e0'; circle(bx, by, 9); g.fill();
  }
  g.fillStyle = '#f0e7f3'; rrect(176, 642, 672, 22, 11); g.fill();    // the shelf
  g.fillStyle = 'rgba(110,85,125,0.14)'; rrect(196, 666, 632, 10, 5); g.fill();
  const bottle = (x, w, h, col) => {
    g.fillStyle = col; rrect(x, 642 - h, w, h, w / 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    rrect(x + w * 0.18, 642 - h + h * 0.18, w * 0.28, h * 0.34, 6); g.fill();
    g.fillStyle = col; rrect(x + w * 0.3, 642 - h - 26, w * 0.4, 28, 7); g.fill();
  };
  bottle(250, 66, 128, '#e5bbcd'); bottle(356, 52, 96, '#ccd8ef'); bottle(660, 58, 112, '#d9c9ec');
  g.fillStyle = '#e9ddc4'; rrect(470, 586, 84, 56, 16); g.fill();     // a jar and a brush pot
  g.fillStyle = '#f3ecdc'; rrect(486, 570, 10, 22, 4); g.fill();
  g.fillStyle = '#c9b6d8'; rrect(580, 578, 44, 64, 12); g.fill();
  g.fillStyle = '#b79af0'; rrect(590, 556, 8, 26, 4); g.fill();
  g.fillStyle = '#8fd0c0'; rrect(604, 560, 8, 22, 4); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createStage(THREE, canvas) {
  let stageApi = {};
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = backdropGradient(THREE);

  /* ---- a small light environment: soft room, one bright window, a warm floor ---- */
  { const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xd9d2dc, side: THREE.BackSide })));
    const panel = (color, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(new THREE.Color(0xfff3dc).multiplyScalar(5), 6, 5, -6.5, 3.6, 5.5);   // the window
    panel(new THREE.Color(0xffe9f4).multiplyScalar(1.6), 4.5, 3.5, 6.5, 2.6, 4.5);
    panel(new THREE.Color(0xf3e0c8).multiplyScalar(1.1), 26, 26, 0, -8, 0);     // warm floor
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.05).texture;
    pmrem.dispose();
    env.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
  scene.environmentIntensity = 0.9;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xffe0cf, 1.0));   // white over peach
  const key = new THREE.DirectionalLight(0xffffff, 1.8);           // front, upper left
  key.position.set(-2.6, 3.8, 5.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3.2; key.shadow.camera.right = 3.2;
  key.shadow.camera.top = 3.6; key.shadow.camera.bottom = -3.6;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 20;
  key.shadow.radius = 6; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.03;
  key.shadow.intensity = 0.35;                                     // one soft shadow, that is all
  key.target.position.set(0, -0.6, 0);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xfff1e6, 0.45);
  fill.position.set(3.4, 0.8, 4.0); scene.add(fill);

  const spinner = new THREE.Group();        // the doll and her hair go in here and turn
  scene.add(spinner);

  const wallMap = salonTexture(THREE);              // drawn stand-in until the painted wall arrives
  const salon = new THREE.Mesh(new THREE.PlaneGeometry(27, 9), new THREE.MeshBasicMaterial({ map: wallMap, toneMapped: false }));
  const spread = t => { t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = 3; t.offset.x = -1; return t; };  // the wall runs on to both sides
  spread(wallMap);
  new THREE.TextureLoader().load('./assets/salon-wall.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; salon.material.map = spread(t); salon.material.needsUpdate = true; if (stageApi.onWall) stageApi.onWall(); });
  salon.position.set(0, -0.35, -5.2);
  scene.add(salon);
  function setSalon(b) { salon.visible = !!b; }

  /* ---- camera: frame y +1.62 .. -2.6 into the free area between the insets ---- */
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
  const BAND_TOP = 1.62, BAND_BOT = -2.6, BAND_HALF_W = 1.8;
  function resize(w, h, insetTop = 0, insetBottom = 0) {
    if (!(w > 8) || !(h > 8)) return;
    renderer.setSize(w, h, false);
    const iT = Math.max(0, insetTop), iB = Math.max(0, insetBottom);
    const freeH = Math.max(120, h - iT - iB);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    /* The frustum is the whole canvas; the insets only crop it. vis is the half height
       at the doll's distance that makes the band fill the free height (and the width). */
    const vis = Math.max(((BAND_TOP - BAND_BOT) / 2) * (h / freeH), BAND_HALF_W * (h / w));
    const d = vis / tan;
    const cy = (BAND_TOP + BAND_BOT) / 2 - (1 - 2 * (iT + freeH / 2) / h) * vis;
    camera.aspect = w / h;
    camera.position.set(0, cy, d);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
  }
  function render() { renderer.render(scene, camera); }

  stageApi = Object.assign(stageApi, { renderer, scene, camera, spinner, resize, render, setSalon });
  return stageApi;
}
