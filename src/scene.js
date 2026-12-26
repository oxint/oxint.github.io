// Laboratuvarın 3D sahnesi: Kali → pfSense (engelleme) → Syslog → Wazuh (alarm).
// main.js bu modülü yalnızca WebGL varsa yükler.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Mesh, MeshStandardMaterial,
  MeshBasicMaterial, PlaneGeometry, CylinderGeometry, TorusGeometry, RingGeometry, CircleGeometry,
  SphereGeometry, BoxGeometry, ShaderMaterial, EdgesGeometry, LineSegments, LineBasicMaterial,
  LineDashedMaterial, Line, BufferGeometry, BufferAttribute, QuadraticBezierCurve3, Vector3,
  TubeGeometry, AdditiveBlending, NormalBlending, Sprite, SpriteMaterial, CanvasTexture,
  AmbientLight, DirectionalLight, PointLight, DoubleSide, Points, PointsMaterial,
  RepeatWrapping, SRGBColorSpace, NoToneMapping,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const PALETTES = {
  dark: {
    bg: '#070d18', gridMinor: '#122039', gridMajor: '#1e3a64', pool: '#16345c',
    body: '#0f1d33', edge: '#5ab0ff', threat: '#ff5a5f', alert: '#ffb23e', log: '#7cc4ff',
    zoneAlpha: 0.045, edgeBoost: 1.7, ambient: 0.9, key: 1.5, rim: 1.4,
    bloom: 0.95, bloomRadius: 0.6, bloomThreshold: 0.2, additive: true,
  },
  light: {
    bg: '#eef3f8', gridMinor: '#dce5f0', gridMajor: '#b8c8dc', pool: '#e2ebf6',
    body: '#ffffff', edge: '#1f63d1', threat: '#cf343b', alert: '#b86e00', log: '#1f63d1',
    zoneAlpha: 0.06, edgeBoost: 1.0, ambient: 1.6, key: 1.6, rim: 0.5,
    bloom: 0, bloomRadius: 0, bloomThreshold: 1, additive: false,
  },
};

const NODE_POS = {
  kali: new Vector3(-5.6, 0, 1.5),
  pfsense: new Vector3(0, 0, 0),
  target: new Vector3(5, 0, -2),
  wazuh: new Vector3(5, 0, 2.6),
};

// Kamera durakları. off: sahneyi sağa (+) ya da sola (-) kaydırır, metne yer açar.
const VIEWS = {
  hero: { pos: [3.5, 16, 30], target: [1, -1.4, 0.6], off: 0.25, mobOy: -0.3, mobDist: 1.25,
    focus: { kali: 1, pfsense: 1, target: 1, wazuh: 1 } },
  s1: { pos: [-10.5, 4.4, 8.6], target: [-3.4, 0.7, 0.8], off: -0.22, mobTarget: [-5.2, 0.7, 1.3],
    focus: { kali: 1, pfsense: 0.55, target: 0.2, wazuh: 0.2 } },
  s2: { pos: [-6.8, 3.6, 7.2], target: [-0.7, 1, 0.3], off: 0.2, mobTarget: [-1.3, 0.9, 0.5],
    focus: { kali: 0.55, pfsense: 1, target: 0.2, wazuh: 0.25 } },
  s3: { pos: [-2.5, 8.5, 16], target: [1.8, 0.2, 1.2], off: -0.22, mobTarget: [2.6, 0.4, 1.5],
    focus: { kali: 0.2, pfsense: 1, target: 0.25, wazuh: 1 } },
  s4: { pos: [10.5, 3.6, 11.5], target: [4.6, 1.5, 2.2], off: 0.22, mobTarget: [5, 1.2, 2.6],
    focus: { kali: 0.2, pfsense: 0.4, target: 0.3, wazuh: 1 } },
};

const SHIELD_R = 2.05;

/* ---------- küçük yardımcılar ---------- */
const col = (hex, k = 1) => new Color(hex).multiplyScalar(k);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function codeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#05080f';
  g.fillRect(0, 0, 256, 256);
  for (let y = 12; y < 256; y += 13) {
    let x = 14 + (Math.random() < 0.3 ? 16 : 0);
    const n = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n && x < 232; i++) {
      const w = 10 + Math.random() * 56;
      g.globalAlpha = 0.35 + Math.random() * 0.65;
      g.fillStyle = Math.random() < 0.18 ? '#ffffff' : (Math.random() < 0.5 ? '#ff6b70' : '#ff9a9d');
      g.fillRect(x, y, Math.min(w, 240 - x), 5);
      x += w + 7;
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------- shader'lar ---------- */
const gridMaterial = () => new ShaderMaterial({
  uniforms: {
    uMinor: { value: new Color() }, uMajor: { value: new Color() },
    uBg: { value: new Color() }, uPool: { value: new Color() },
  },
  vertexShader: `
    varying vec3 vW;
    void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform vec3 uMinor; uniform vec3 uMajor; uniform vec3 uBg; uniform vec3 uPool;
    varying vec3 vW;
    float grid(vec2 p, float s, float w){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(g.x, g.y) / w, 1.0); }
    void main(){
      float d = length(vW.xz);
      float fade = 1.0 - smoothstep(9.0, 30.0, d);
      vec3 c = mix(uBg, uPool, (1.0 - smoothstep(0.0, 13.0, d)) * 0.9);
      c = mix(c, uMinor, grid(vW.xz, 1.0, 1.0) * fade);
      c = mix(c, uMajor, grid(vW.xz, 5.0, 1.3) * fade);
      gl_FragColor = vec4(c, 1.0);
    }`,
});

const linkMaterial = () => new ShaderMaterial({
  uniforms: {
    uColor: { value: new Color() }, uTime: { value: 0 }, uAlpha: { value: 1 },
    uDraw: { value: 1 }, uSpeed: { value: 0.6 },
  },
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uTime; uniform float uAlpha; uniform float uDraw; uniform float uSpeed;
    varying vec2 vUv;
    void main(){
      if (vUv.x > uDraw) discard;
      float dash = smoothstep(0.35, 0.5, fract(vUv.x * 16.0 - uTime * uSpeed));
      float a = (0.28 + 0.72 * dash) * uAlpha;
      gl_FragColor = vec4(uColor * (0.55 + 0.75 * dash), a);
    }`,
});

const shieldMaterial = () => new ShaderMaterial({
  uniforms: { uColor: { value: new Color() }, uHit: { value: 0 }, uTime: { value: 0 }, uBase: { value: 0.16 }, uAlpha: { value: 1 } },
  transparent: true, depthWrite: false, side: DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uHit; uniform float uTime; uniform float uBase; uniform float uAlpha;
    varying vec2 vUv;
    float hexDist(vec2 p){ p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.732))), p.x); }
    void main(){
      vec2 uv = vUv * vec2(9.0, 5.2);
      vec2 r = vec2(1.0, 1.732); vec2 h = r * 0.5;
      vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h;
      vec2 gv = dot(a, a) < dot(b, b) ? a : b;
      float edgeD = 0.5 - hexDist(gv);
      float line = 1.0 - smoothstep(0.0, 0.06, edgeD);
      float mask = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
      float dist = distance(vUv * vec2(1.6, 1.0), vec2(0.8, 0.42));
      float wave = uHit * (1.0 - smoothstep(0.0, 0.12, abs(dist - (1.0 - uHit) * 0.75)));
      float scan = 0.5 + 0.5 * sin(vUv.y * 40.0 - uTime * 2.0);
      float alpha = (line * (uBase + uHit * 0.85) * (0.75 + 0.25 * scan) + wave * 0.7 + 0.05 + uHit * 0.1) * mask * uAlpha;
      gl_FragColor = vec4(uColor * (1.0 + uHit * 1.6), alpha);
    }`,
});

/* ---------- sahne ---------- */
export function createScene(canvas, labelHost, opts = {}) {
  const motion = opts.motion !== false;
  const onEvent = opts.onEvent || (() => {});
  let pal = PALETTES[opts.theme] || PALETTES.dark;

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 200);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(undefined, 1, 0.5, 0.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const labelRenderer = new CSS2DRenderer({ element: labelHost });

  /* ışıklar */
  const ambient = new AmbientLight(0xffffff, 1);
  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(6, 12, 9);
  const rim = new DirectionalLight(0xffffff, 1);
  rim.position.set(-8, 6, -12);
  const alertLight = new PointLight(0xffb23e, 0, 9, 1.6);
  alertLight.position.copy(NODE_POS.wazuh).add(new Vector3(0, 2.4, 0.6));
  scene.add(ambient, key, rim, alertLight);

  /* zemin */
  const grid = new Mesh(new PlaneGeometry(90, 90), gridMaterial());
  grid.rotation.x = -Math.PI / 2;
  scene.add(grid);

  /* boyanacak malzemelerin kaydı */
  const reg = { bodies: [], edges: [], threats: [], alerts: [], logs: [] };
  const bodyMat = () => { const m = new MeshStandardMaterial({ metalness: 0.25, roughness: 0.55 }); reg.bodies.push(m); return m; };
  const toneMat = (tone, Mat = MeshBasicMaterial, extra = {}, soft = false) => {
    const m = new Mat({ transparent: true, ...extra });
    m.userData.tone = tone;
    m.userData.soft = soft;
    (tone === 'threat' ? reg.threats : tone === 'alert' ? reg.alerts : tone === 'log' ? reg.logs : reg.edges).push(m);
    return m;
  };

  /* bölgeler (OPT1, LAN) */
  const zoneLabels = [];
  function zone(id, x0, z0, x1, z1, tone) {
    const w = x1 - x0, d = z1 - z0;
    const fill = new Mesh(new PlaneGeometry(w, d), toneMat(tone, MeshBasicMaterial, { depthWrite: false }, true));
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x0 + w / 2, 0.005, z0 + d / 2);
    fill.userData.zoneFill = true;
    const pts = [x0, 0.01, z0, x1, 0.01, z0, x1, 0.01, z1, x0, 0.01, z1, x0, 0.01, z0];
    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    const border = new Line(lg, toneMat(tone, LineDashedMaterial, { dashSize: 0.28, gapSize: 0.18, opacity: 0.6 }));
    border.computeLineDistances();
    scene.add(fill, border);
    const el = document.createElement('div');
    el.className = 'z-label';
    el.textContent = id;
    const lab = new CSS2DObject(el);
    lab.position.set(x0 + 0.55, 0.02, z0 + 0.35);
    lab.center.set(0, 0);
    scene.add(lab);
    zoneLabels.push(el);
  }
  zone('OPT1', -8.4, -1.4, -2.9, 4.4, 'threat');
  zone('LAN', 2.7, -4.6, 7.6, 5.2, 'edge');

  /* cihazlar */
  const nodes = {};
  function edgesFor(geo, tone) {
    const l = new LineSegments(new EdgesGeometry(geo, 30), toneMat(tone, LineBasicMaterial));
    return l;
  }
  function pedestal(tone) {
    const g = new Group();
    const ring = new Mesh(new RingGeometry(1.32, 1.38, 72), toneMat(tone, MeshBasicMaterial, { opacity: 0.55, side: DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    const disc = new Mesh(new CircleGeometry(1.32, 72), toneMat(tone, MeshBasicMaterial, { opacity: 0.05, depthWrite: false }, true));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.008;
    disc.userData.soft = true;
    g.add(ring, disc);
    return g;
  }
  function makeNode(keyName, tone, build) {
    const g = new Group();
    g.position.copy(NODE_POS[keyName]);
    const body = new Group();
    build(body);
    g.add(pedestal(tone), body);
    scene.add(g);
    const el = document.createElement('div');
    el.className = `n-label n-label--${keyName}`;
    el.innerHTML = '<b></b><span></span>';
    const lab = new CSS2DObject(el);
    lab.position.set(0, body.userData.top || 2, 0);
    lab.center.set(0.5, 1);
    g.add(lab);
    nodes[keyName] = { group: g, body, el, focus: 1, focusTarget: 1, mats: [] };
    g.traverse((o) => { if (o.material) nodes[keyName].mats.push(o.material); });
    return nodes[keyName];
  }

  // Kali: dizüstü bilgisayar
  const screenTex = codeTexture();
  makeNode('kali', 'threat', (b) => {
    const baseGeo = new RoundedBoxGeometry(1.8, 0.09, 1.2, 3, 0.03);
    const base = new Mesh(baseGeo, bodyMat());
    base.position.y = 0.3;
    const stand = new Mesh(new RoundedBoxGeometry(1.95, 0.25, 1.35, 3, 0.05), bodyMat());
    stand.position.y = 0.125;
    const hinge = new Group();
    hinge.position.set(0, 0.35, -0.58);
    hinge.rotation.x = -0.24;
    const scrGeo = new RoundedBoxGeometry(1.8, 1.12, 0.07, 3, 0.03);
    const scr = new Mesh(scrGeo, bodyMat());
    scr.position.y = 0.56;
    const face = new Mesh(new PlaneGeometry(1.64, 0.96), new MeshBasicMaterial({ map: screenTex, transparent: true }));
    face.position.set(0, 0.56, 0.037);
    face.userData.screen = true;
    hinge.add(scr, face, (() => { const e = edgesFor(new BoxGeometry(1.8, 1.12, 0.07), 'threat'); e.position.y = 0.56; return e; })());
    const be = edgesFor(new BoxGeometry(1.95, 0.25, 1.35), 'threat');
    be.position.y = 0.125;
    b.add(stand, base, hinge, be);
    b.userData.top = 1.75;
  });

  // pfSense: iki katlı cihaz + kalkan
  let shield;
  const leds = [];
  makeNode('pfsense', 'edge', (b) => {
    for (let i = 0; i < 2; i++) {
      const y = 0.22 + i * 0.5;
      const u = new Mesh(new RoundedBoxGeometry(2.3, 0.4, 1.4, 3, 0.05), bodyMat());
      u.position.y = y;
      const e = edgesFor(new BoxGeometry(2.3, 0.4, 1.4), 'edge');
      e.position.y = y;
      const stripe = new Mesh(new PlaneGeometry(1.5, 0.035), toneMat('edge'));
      stripe.position.set(-0.25, y + 0.07, 0.705);
      b.add(u, e, stripe);
      for (let j = 0; j < 5; j++) {
        const led = new Mesh(new BoxGeometry(0.07, 0.05, 0.02), toneMat(j === 4 && i === 1 ? 'threat' : 'edge'));
        led.position.set(0.65 + j * 0.11, y - 0.06, 0.71);
        led.userData.phase = Math.random() * 6;
        leds.push(led);
        b.add(led);
      }
    }
    const dir = Math.atan2(NODE_POS.kali.x - NODE_POS.pfsense.x, NODE_POS.kali.z - NODE_POS.pfsense.z);
    const arc = 1.25;
    shield = new Mesh(new CylinderGeometry(SHIELD_R, SHIELD_R, 2.3, 48, 1, true, dir - arc / 2, arc), shieldMaterial());
    shield.position.y = 1.05;
    b.add(shield);
    b.userData.top = 2.0;
  });

  // Hedef sunucu (LAN)
  function tower(b, h, tone) {
    const t = new Mesh(new RoundedBoxGeometry(1.05, h, 1.3, 3, 0.05), bodyMat());
    t.position.y = h / 2;
    const e = edgesFor(new BoxGeometry(1.05, h, 1.3), tone);
    e.position.y = h / 2;
    b.add(t, e);
    for (let i = 0; i < 4; i++) {
      const s = new Mesh(new PlaneGeometry(0.72, 0.025), toneMat(tone));
      s.position.set(0, h - 0.28 - i * 0.17, 0.655);
      b.add(s);
    }
    const led = new Mesh(new BoxGeometry(0.06, 0.06, 0.02), toneMat(tone));
    led.position.set(0.32, 0.22, 0.66);
    led.userData.phase = Math.random() * 6;
    leds.push(led);
    b.add(led);
  }
  makeNode('target', 'edge', (b) => { tower(b, 1.9, 'edge'); b.userData.top = 2.45; });

  // Wazuh: sunucu + üstünde halka
  let halo, halo2;
  makeNode('wazuh', 'edge', (b) => {
    tower(b, 1.55, 'edge');
    halo = new Mesh(new TorusGeometry(0.78, 0.028, 12, 96), toneMat('alert'));
    halo.position.y = 2.15;
    halo.rotation.x = Math.PI / 2;
    halo2 = new Mesh(new TorusGeometry(0.56, 0.014, 8, 80), toneMat('edge'));
    halo2.position.y = 2.15;
    halo2.rotation.x = Math.PI / 2.3;
    b.add(halo, halo2);
    b.userData.top = 2.75;
  });

  /* bağlantılar */
  function curve(a, b, lift = 1.2, ya = 0.5, yb = 0.5) {
    const p0 = a.clone().setY(ya), p2 = b.clone().setY(yb);
    const p1 = p0.clone().lerp(p2, 0.5).setY(Math.max(ya, yb) + lift);
    return new QuadraticBezierCurve3(p0, p1, p2);
  }
  const curves = {
    attack: curve(NODE_POS.kali, NODE_POS.pfsense, 1.3, 0.55, 0.7),
    lan: curve(NODE_POS.pfsense, NODE_POS.target, 1.1, 0.7, 0.9),
    lanBack: curve(NODE_POS.target, NODE_POS.pfsense, 1.1, 0.9, 0.7),
    syslog: curve(NODE_POS.pfsense, NODE_POS.wazuh, 1.4, 0.7, 0.9),
  };
  const links = {};
  for (const [k, tone] of [['attack', 'threat'], ['lan', 'edge'], ['syslog', 'log']]) {
    const m = linkMaterial();
    m.userData.tone = tone;
    const mesh = new Mesh(new TubeGeometry(curves[k], 96, 0.022, 6, false), m);
    scene.add(mesh);
    links[k] = m;
  }
  links.syslog.uniforms.uSpeed.value = 0.9;
  links.lan.uniforms.uSpeed.value = 0.35;

  // Saldırı paketinin kalkana çarptığı nokta (eğri üzerindeki oran)
  let hitT = 0.8;
  for (let t = 0.4; t < 1; t += 0.002) {
    const p = curves.attack.getPointAt(t);
    if (Math.hypot(p.x - NODE_POS.pfsense.x, p.z - NODE_POS.pfsense.z) <= SHIELD_R) { hitT = t; break; }
  }

  /* paketler */
  const glowTex = glowTexture();
  const packets = [];
  const packetGeo = new SphereGeometry(0.085, 16, 12);
  function packet(tone) {
    let p = packets.find((x) => !x.active && x.tone === tone);
    if (!p) {
      const mesh = new Mesh(packetGeo, new MeshBasicMaterial({ transparent: true }));
      const glow = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
      glow.scale.setScalar(0.75);
      mesh.add(glow);
      p = { mesh, glow, tone, active: false };
      packets.push(p);
      scene.add(mesh);
      paintPacket(p);
    }
    return p;
  }
  function paintPacket(p) {
    const c = pal[p.tone === 'edge' ? 'edge' : p.tone];
    const boost = pal.additive ? 2.2 : 1;
    p.mesh.material.color.copy(col(c, boost));
    p.glow.material.color.copy(col(c, pal.additive ? 1.2 : 1));
    p.glow.material.blending = pal.additive ? AdditiveBlending : NormalBlending;
    p.glow.material.opacity = pal.additive ? 0.9 : 0.35;
    p.glow.material.needsUpdate = true;
  }
  function launch(curveKey, tone, dur, end, onArrive, scale = 1) {
    const p = packet(tone);
    Object.assign(p, { active: true, curve: curves[curveKey], t0: sim, dur, end, onArrive });
    p.mesh.visible = true;
    p.mesh.scale.setScalar(scale);
    p.mesh.position.copy(p.curve.getPointAt(0));
  }

  /* kıvılcım (çarpma) ve dalga (alarm) */
  const bursts = [];
  for (let i = 0; i < 4; i++) {
    const n = 26;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    const m = toneMat('threat', PointsMaterial, { size: 0.075, depthWrite: false, opacity: 0 });
    const pts = new Points(geo, m);
    pts.frustumCulled = false;
    scene.add(pts);
    bursts.push({ pts, vel: new Float32Array(n * 3), life: 1, n });
  }
  function burst(at) {
    const b = bursts.find((x) => x.life >= 1) || bursts[0];
    const pos = b.pts.geometry.attributes.position.array;
    const away = NODE_POS.kali.clone().sub(NODE_POS.pfsense).setY(0).normalize();
    for (let i = 0; i < b.n; i++) {
      pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z;
      const s = 1.2 + Math.random() * 2.2;
      b.vel[i * 3] = (away.x + (Math.random() - 0.5) * 1.6) * s;
      b.vel[i * 3 + 1] = (Math.random() * 1.4 + 0.2) * s;
      b.vel[i * 3 + 2] = (away.z + (Math.random() - 0.5) * 1.6) * s;
    }
    b.pts.geometry.attributes.position.needsUpdate = true;
    b.life = 0;
  }
  const waves = [];
  for (let i = 0; i < 2; i++) {
    const w = new Mesh(new RingGeometry(0.92, 1.0, 80), toneMat('alert', MeshBasicMaterial, { opacity: 0, side: DoubleSide, depthWrite: false }));
    w.rotation.x = -Math.PI / 2;
    w.position.copy(NODE_POS.wazuh).setY(0.02);
    scene.add(w);
    waves.push({ mesh: w, life: 1 });
  }

  /* zaman çizelgesi (yalnız sahne çalışırken ilerler) */
  let sim = 0;
  const queue = [];
  const schedule = (delay, fn) => queue.push({ at: sim + delay, fn });
  let shieldHit = 0, alertPulse = 0, blocked = 0;

  function cycle() {
    onEvent('attempt');
    for (let i = 0; i < 3; i++) {
      schedule(i * 0.24, () => launch('attack', 'threat', 1.1, hitT, () => {
        shieldHit = 1;
        burst(curves.attack.getPointAt(hitT));
        if (i === 2) {
          blocked += 1;
          onEvent('block', { blocked });
          schedule(0.4, () => {
            onEvent('syslog');
            launch('syslog', 'log', 1.0, 1, () => {
              alertPulse = 1;
              (waves.find((w) => w.life >= 1) || waves[0]).life = 0;
              schedule(0.35, () => { const w = waves.find((x) => x.life >= 1); if (w) w.life = 0; });
              nodes.wazuh.el.classList.add('is-alert');
              schedule(1.6, () => nodes.wazuh.el.classList.remove('is-alert'));
              onEvent('alert');
              schedule(3.0, cycle);
            });
          });
        }
      }));
    }
  }
  function lanTraffic() {
    if (Math.random() < 0.5) launch('lan', 'edge', 1.3, 1, null, 0.7);
    else launch('lanBack', 'edge', 1.3, 1, null, 0.7);
    schedule(1.3 + Math.random() * 1.4, lanTraffic);
  }

  /* kamera */
  const size = { w: 1, h: 1 };
  const cur = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 };
  let want = null;
  let viewName = 'hero';
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  function resolveView(name) {
    const v = VIEWS[name] || VIEWS.hero;
    const mob = size.w < 760;
    const p = new Vector3(...v.pos), t = new Vector3(...v.target);
    if (mob) {
      p.sub(t).multiplyScalar(v.mobDist || 1.75);
      if (v.mobTarget) t.set(...v.mobTarget);
      p.add(t);
    }
    return {
      px: p.x, py: p.y, pz: p.z, tx: t.x, ty: t.y, tz: t.z,
      ox: mob ? 0 : v.off, oy: mob ? (v.mobOy ?? 0.27) : 0, focus: v.focus,
    };
  }
  function setView(name, instant = false) {
    viewName = name;
    want = resolveView(name);
    for (const k of Object.keys(nodes)) nodes[k].focusTarget = want.focus[k] ?? 1;
    if (instant || !motion) {
      Object.assign(cur, want);
      for (const k of Object.keys(nodes)) nodes[k].focus = nodes[k].focusTarget;
    }
    if (!running) renderOnce();
  }

  function applyCamera(time) {
    const sway = motion ? Math.sin(time * 0.12) * 0.35 : 0;
    camera.position.set(cur.px + sway + pointer.sx * 0.7, cur.py - pointer.sy * 0.35, cur.pz);
    camera.lookAt(cur.tx, cur.ty, cur.tz);
    camera.setViewOffset(size.w, size.h, -cur.ox * size.w, cur.oy * size.h, size.w, size.h);
  }

  /* boyama */
  function paint() {
    scene.background = new Color(pal.bg);
    const gu = grid.material.uniforms;
    gu.uMinor.value.set(pal.gridMinor); gu.uMajor.value.set(pal.gridMajor);
    gu.uBg.value.set(pal.bg); gu.uPool.value.set(pal.pool);
    for (const m of reg.bodies) m.color.set(pal.body);
    const tones = { edge: reg.edges, threat: reg.threats, alert: reg.alerts, log: reg.logs };
    for (const [tone, list] of Object.entries(tones)) {
      for (const m of list) {
        m.color.copy(col(pal[tone], m.userData.soft ? 1 : pal.edgeBoost));
        if (m.isPointsMaterial) m.blending = pal.additive ? AdditiveBlending : NormalBlending;
        m.needsUpdate = true;
      }
    }
    scene.traverse((o) => {
      if (o.userData.zoneFill) o.material.opacity = pal.zoneAlpha;
    });
    for (const [k, m] of Object.entries(links)) m.uniforms.uColor.value.copy(col(pal[m.userData.tone], pal.edgeBoost));
    shield.material.uniforms.uColor.value.copy(col(pal.edge, pal.additive ? 1.3 : 1));
    shield.material.uniforms.uBase.value = pal.additive ? 0.34 : 0.4;
    shield.material.blending = pal.additive ? AdditiveBlending : NormalBlending;
    shield.material.needsUpdate = true;
    ambient.intensity = pal.ambient;
    key.intensity = pal.key;
    rim.intensity = pal.rim;
    rim.color.set(pal.edge);
    bloom.enabled = pal.bloom > 0;
    bloom.strength = pal.bloom;
    bloom.radius = pal.bloomRadius;
    bloom.threshold = pal.bloomThreshold;
    alertLight.color.set(pal.alert);
    for (const p of packets) paintPacket(p);
    for (const b of bursts) b.pts.material.color.copy(col(pal.threat, pal.additive ? 1.8 : 1));
  }

  // Odak: seçili olmayan cihazları soldur
  const baseOpacity = new Map();
  function applyFocus() {
    for (const n of Object.values(nodes)) {
      const f = n.focus;
      for (const m of n.mats) {
        if (!m.transparent || m.isShaderMaterial) continue;
        if (!baseOpacity.has(m)) baseOpacity.set(m, m.opacity);
        m.opacity = baseOpacity.get(m) * (m.userData.blink ?? 1) * (0.18 + 0.82 * f);
      }
      n.el.style.opacity = String(0.25 + 0.75 * f);
    }
  }

  /* tanıtım animasyonu */
  const intro = { t: motion ? 0 : 1 };
  function setIntro(v) {
    intro.t = v;
    const order = ['kali', 'pfsense', 'target', 'wazuh'];
    order.forEach((k, i) => {
      const local = Math.min(Math.max((v * 1.6 - i * 0.18), 0), 1);
      const e = 1 - Math.pow(1 - local, 3);
      nodes[k].body.scale.set(1, Math.max(e, 0.001), 1);
      nodes[k].body.position.y = (1 - e) * -0.2;
      nodes[k].el.classList.toggle('is-on', local > 0.85);
    });
    const ld = Math.min(Math.max((v - 0.45) / 0.55, 0), 1);
    for (const m of Object.values(links)) m.uniforms.uDraw.value = ld;
    shield.material.uniforms.uAlpha.value = ld;
    zoneLabels.forEach((el) => el.classList.toggle('is-on', v > 0.3));
  }
  setIntro(intro.t);

  /* döngü */
  // Basit saat (THREE.Clock kullanımdan kalktı)
  const clock = {
    last: performance.now(), elapsedTime: 0,
    getDelta() { const now = performance.now(); const d = (now - this.last) / 1000; this.last = now; this.elapsedTime += d; return d; },
  };
  let running = false, raf = 0, started = false, introStart = -1;

  function step(dt, time) {
    sim += dt;
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].at <= sim) { const q = queue.splice(i, 1)[0]; q.fn(); }
    }
    if (introStart >= 0 && intro.t < 1) setIntro(Math.min((sim - introStart) / 2.2, 1));

    for (const p of packets) {
      if (!p.active) continue;
      const k = Math.min((sim - p.t0) / p.dur, 1);
      const t = k * p.end;
      p.mesh.position.copy(p.curve.getPointAt(t));
      if (k >= 1) {
        p.active = false;
        p.mesh.visible = false;
        if (p.onArrive) p.onArrive();
      }
    }
    for (const b of bursts) {
      if (b.life >= 1) continue;
      b.life = Math.min(b.life + dt * 1.5, 1);
      const pos = b.pts.geometry.attributes.position.array;
      for (let i = 0; i < b.n; i++) {
        pos[i * 3] += b.vel[i * 3] * dt;
        pos[i * 3 + 1] += b.vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += b.vel[i * 3 + 2] * dt;
        b.vel[i * 3 + 1] -= 6 * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = (1 - b.life) * 0.95;
    }
    for (const w of waves) {
      if (w.life >= 1) { w.mesh.material.opacity = 0; continue; }
      w.life = Math.min(w.life + dt * 0.8, 1);
      const s = 1 + w.life * 2.6;
      w.mesh.scale.set(s, s, s);
      w.mesh.material.opacity = (1 - w.life) * 0.85;
    }
    shieldHit *= Math.exp(-dt * 3.2);
    alertPulse *= Math.exp(-dt * 1.8);
    shield.material.uniforms.uHit.value = shieldHit;
    shield.material.uniforms.uTime.value = time;
    for (const m of Object.values(links)) m.uniforms.uTime.value = time;
    halo.rotation.z += dt * 0.6;
    halo2.rotation.z -= dt * 0.9;
    const hs = 1 + alertPulse * 0.18;
    halo.scale.set(hs, hs, hs);
    halo.material.color.copy(col(pal.alert, pal.edgeBoost * (1 + alertPulse * 0.6)));
    alertLight.intensity = alertPulse * (pal.additive ? 7 : 3);
    screenTex.offset.y -= dt * 0.04;
    for (const l of leds) l.material.userData.blink = Math.sin(time * 3 + l.userData.phase) > 0.2 ? 1 : 0.3;
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    step(dt, time);
    const k = 1 - Math.exp(-dt * 2.2);
    if (want) for (const key2 of Object.keys(cur)) cur[key2] += (want[key2] - cur[key2]) * k;
    for (const n of Object.values(nodes)) n.focus += (n.focusTarget - n.focus) * k;
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
    applyFocus();
    applyCamera(time);
    composer.render();
    labelRenderer.render(scene, camera);
  }

  function renderOnce() {
    applyFocus();
    applyCamera(clock.elapsedTime);
    composer.render();
    labelRenderer.render(scene, camera);
  }

  function start() {
    if (!started) {
      started = true;
      introStart = sim;
      schedule(1.6, cycle);
      schedule(2.4, lanTraffic);
    }
  }

  function setActive(on) {
    if (!motion) { renderOnce(); return; }
    if (on && !running) {
      running = true;
      clock.getDelta();
      start();
      raf = requestAnimationFrame(frame);
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  function resize() {
    const host = canvas.parentElement;
    const w = Math.max(host.clientWidth, 1), h = Math.max(host.clientHeight, 1);
    const wasMobile = size.w < 760;
    size.w = w; size.h = h;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 760 ? 1.5 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < 760 ? 40 : 32;
    camera.updateProjectionMatrix();
    if (!want || wasMobile !== (w < 760)) setView(viewName, !want);
    else want = resolveView(viewName);
    if (!running) renderOnce();
  }

  function setPointer(x, y) { pointer.x = x; pointer.y = y; }

  function setTheme(name) {
    pal = PALETTES[name] || PALETTES.dark;
    paint();
    if (!running) renderOnce();
  }

  function setLabels(labels, zonesText) {
    for (const [k, n] of Object.entries(nodes)) {
      const l = labels[k];
      if (!l) continue;
      n.el.querySelector('b').textContent = l.name;
      n.el.querySelector('span').textContent = l.role;
    }
    if (zonesText) zoneLabels.forEach((el, i) => { el.textContent = zonesText[i]; });
    if (!running) renderOnce();
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setActive(false); });

  paint();
  if (opts.labels) setLabels(opts.labels, opts.zones);
  resize();
  if (!motion) { setIntro(1); renderOnce(); }

  // Yalnızca yerel geliştirmede kamera ayarı için
  function debugView(v) { VIEWS.__dbg = { ...VIEWS[viewName], ...v }; setView('__dbg'); }

  return { setView, setActive, resize, setTheme, setLabels, setPointer, debugView, get blocked() { return blocked; } };
}
