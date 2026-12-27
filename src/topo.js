// Proje sayfalarının 3D sahnesi.
// Arşiv: karanlık bir operasyon odasında sistem dolabı (rack); her proje dolaba takılı 2U bir cihaz.
// Sahne nötrdür; bir cihaz kızaktan çıkınca o cihaz ve odadaki hedef ekranları kırmızıya döner.
// Proje: projects.json'daki flow düğümlerinden kurulan ağ şeması, paket akışı ve kamera durakları;
// cihazların rengi projenin takım rengini alır.
// projeler.js bu modülü yalnızca WebGL varsa yükler.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  PlaneGeometry, CylinderGeometry, TorusGeometry, RingGeometry, CircleGeometry, SphereGeometry, BoxGeometry,
  OctahedronGeometry, ShaderMaterial, EdgesGeometry, LineSegments, LineBasicMaterial, LineDashedMaterial, Line,
  BufferGeometry, BufferAttribute, QuadraticBezierCurve3, CatmullRomCurve3, Vector3, TubeGeometry,
  AdditiveBlending, NormalBlending, Sprite, SpriteMaterial, CanvasTexture, AmbientLight, DirectionalLight,
  PointLight, DoubleSide, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace, NoToneMapping,
  IcosahedronGeometry, ConeGeometry, Raycaster, Vector2,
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
    edgeBoost: 1.7, ambient: 0.9, key: 1.5, rim: 1.4,
    bloom: 0.95, bloomRadius: 0.6, bloomThreshold: 0.2, additive: true,
    red: '#ff4d5e', orange: '#ff8a3d', yellow: '#ffd23f', green: '#34e0a1', blue: '#4ea8ff', purple: '#a87cff', white: '#e6edf7',
    dial: '#4a4c58', steel: '#8d93a2',
    // arşivdeki oda: grafit gövde ve zemin; kırmızı yalnızca seçilen cihazda
    arch: { bg: '#0a0b0f', body: '#17181e', wall: '#17181e', gridMinor: '#15171c', gridMajor: '#262933', pool: '#14161c' },
  },
  light: {
    bg: '#eef3f8', gridMinor: '#dce5f0', gridMajor: '#b8c8dc', pool: '#e2ebf6',
    body: '#ffffff', edge: '#1f63d1', threat: '#cf343b', alert: '#b86e00', log: '#1f63d1',
    edgeBoost: 1.0, ambient: 1.6, key: 1.6, rim: 0.5,
    bloom: 0, bloomRadius: 0, bloomThreshold: 1, additive: false,
    red: '#d62f40', orange: '#d9631a', yellow: '#b07f00', green: '#0f8f63', blue: '#1f63d1', purple: '#7a4fe0', white: '#5b6b82',
    dial: '#a3a5b0', steel: '#646a79',
    // açık temada oda beyaz değil, açık gri: gövdeler orta gri, duvar bir ton koyu
    arch: { bg: '#cfd2d8', body: '#bcc0c7', wall: '#a9adb7', gridMinor: '#c4c7ce', gridMajor: '#adb1bb', pool: '#c8cbd2' },
  },
};

// Düğüm adından cihaz biçimi çıkarma. projects.json'da "kind" yazılırsa o kullanılır.
const KINDS = ['attacker', 'firewall', 'server', 'siem', 'log', 'rule', 'action', 'web', 'lock', 'disk', 'bug', 'cloud', 'globe', 'user', 'chip'];
const KIND_RULES = [
  ['attacker', /kali|parrot|attacker|saldırgan|saldirgan|metasploit/i],
  ['log', /filterlog|syslog|\blogs?\b|kayıt|günlük/i],
  ['firewall', /pfsense|opnsense|firewall|güvenlik duvarı|fortigate|iptables|router/i],
  ['siem', /wazuh|siem|splunk|elastic|\belk\b|graylog|security onion|qradar|kibana/i],
  ['rule', /decoder|kural|rule|sigma|yara|suricata|snort|filtre/i],
  ['action', /response|yanıt|soar|playbook|otomatik|automation|script/i],
  ['web', /burp|owasp|dvwa|juice shop|xss|sqli|sql injection|web app|web uygulama|tarayıcı|browser|\bapi\b/i],
  ['lock', /kripto|crypt|şifrele|\btls\b|\bssl\b|\bvpn\b|wireguard|openvpn|\bhash|\bpki\b|sertifika|anahtar/i],
  ['disk', /adli|forensic|autopsy|volatility|disk imaj|disk image|bellek|memory dump|\bftk\b|sleuth/i],
  ['bug', /malware|zararlı|virüs|virus|ransom|trojan|tersine|reverse|ghidra|\bida\b|sandbox/i],
  ['cloud', /cloud|bulut|\baws\b|azure|\bgcp\b|kubernetes|\bk8s\b|docker|container|konteyner/i],
  ['globe', /osint|shodan|maltego|recon|keşif|whois|\bdns\b|internet/i],
  ['user', /kullanıcı|\buser\b|phish|oltalama|çalışan|employee|sosyal mühendislik|social/i],
  ['chip', /\biot\b|arduino|raspberry|esp32|firmware|donanım|hardware|\bplc\b|scada|\bics\b/i],
  ['server', /server|sunucu|ubuntu|windows|debian|web|host|vm\b|client|istemci/i],
];
export function inferKind(...texts) {
  for (const s of texts) {
    if (!s) continue;
    for (const [k, re] of KIND_RULES) if (re.test(s)) return k;
  }
  return 'server';
}
export const isKind = (k) => KINDS.includes(k);

const SHIELD_R = 2.05;
const TAU = Math.PI * 2;
const col = (hex, k = 1) => new Color(hex).multiplyScalar(k);

/* ---------- dokular ---------- */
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

function codeTexture(colors, bg = '#05080f') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  for (let y = 12; y < 256; y += 13) {
    let x = 14 + (Math.random() < 0.3 ? 16 : 0);
    const n = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n && x < 232; i++) {
      const w = 10 + Math.random() * 56;
      g.globalAlpha = 0.35 + Math.random() * 0.65;
      g.fillStyle = Math.random() < 0.18 ? '#ffffff' : colors[Math.random() < 0.5 ? 0 : 1];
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
      float d = length(vW.xz * vec2(0.8, 1.0));
      float fade = 1.0 - smoothstep(11.0, 34.0, d);
      vec3 c = mix(uBg, uPool, (1.0 - smoothstep(0.0, 15.0, d)) * 0.9);
      c = mix(c, uMinor, grid(vW.xz, 1.0, 1.0) * fade);
      c = mix(c, uMajor, grid(vW.xz, 5.0, 1.3) * fade);
      gl_FragColor = vec4(c, 1.0);
    }`,
});

const linkMaterial = () => {
  const m = new ShaderMaterial({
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
  m.userData.role = 'link';
  return m;
};

const shieldMaterial = () => {
  const m = new ShaderMaterial({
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
  m.userData.role = 'shield';
  return m;
};

/* ---------- sahne ---------- */
export function createTopo(canvas, labelHost, opts = {}) {
  const motion = opts.motion !== false;
  let pal = PALETTES[opts.theme] || PALETTES.dark;

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 260);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(undefined, 1, 0.5, 0.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const labelRenderer = new CSS2DRenderer({ element: labelHost });

  const ambient = new AmbientLight(0xffffff, 1);
  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(6, 12, 9);
  const rim = new DirectionalLight(0xffffff, 1);
  rim.position.set(-8, 6, -12);
  const alertLight = new PointLight(0xffb23e, 0, 9, 1.6);
  scene.add(ambient, key, rim, alertLight);

  const grid = new Mesh(new PlaneGeometry(120, 120), gridMaterial());
  grid.rotation.x = -Math.PI / 2;
  scene.add(grid);

  const world = new Group();
  scene.add(world);

  const fill = new PointLight(0xff3344, 0, 14, 1.4);
  fill.position.set(-2.5, 3, 5);
  const glow = new PointLight(0xaab6cc, 0, 16, 1.2);
  glow.position.set(6.4, 4.4, -6.2);
  scene.add(fill, glow);

  /* vurgu rengi: proje sayfasında projenin takım rengi, arşivde nötr çelik */
  let accent = null;
  const WHITE = new Color('#ffffff');
  function toneHex(t) {
    if (accent && pal[accent]) {
      if (t === 'edge') return pal[accent];
      if (t === 'log') return `#${new Color(pal[accent]).lerp(WHITE, pal.additive ? 0.3 : 0.08).getHexString()}`;
    }
    return pal[t] || pal.edge;
  }

  /* malzemeler */
  const bodyMat = () => { const m = new MeshStandardMaterial({ metalness: 0.25, roughness: 0.55 }); m.userData.role = 'body'; return m; };
  const toneMat = (tone, Mat = MeshBasicMaterial, extra = {}, soft = false) => {
    const m = new Mat({ transparent: true, ...extra });
    m.userData.role = 'tone';
    m.userData.tone = tone;
    m.userData.soft = soft;
    return m;
  };
  const edgesFor = (geo, tone, Mat = LineBasicMaterial, extra = {}) => {
    const l = new LineSegments(new EdgesGeometry(geo, 30), toneMat(tone, Mat, extra));
    if (Mat === LineDashedMaterial) l.computeLineDistances();
    return l;
  };

  const shared = (o) => { o.userData.shared = true; return o; };
  const glowTex = glowTexture();
  const redScreen = codeTexture(['#ff6b70', '#ff9a9d']);
  const blueScreen = codeTexture(['#5ab0ff', '#a9d6ff']);
  const greyScreen = codeTexture(['#8f98aa', '#cdd3de'], '#07090d');
  glowTex.userData.shared = redScreen.userData.shared = blueScreen.userData.shared = greyScreen.userData.shared = true;

  /* paketler, kıvılcımlar, dalgalar (sahne boyunca paylaşılır) */
  const packets = [];
  const packetGeo = shared(new SphereGeometry(0.085, 16, 12));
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
    const c = toneHex(p.tone);
    p.mesh.material.color.copy(col(c, pal.additive ? 2.2 : 1));
    p.glow.material.color.copy(col(c, pal.additive ? 1.2 : 1));
    p.glow.material.blending = pal.additive ? AdditiveBlending : NormalBlending;
    p.glow.material.opacity = pal.additive ? 0.9 : 0.35;
    p.glow.material.needsUpdate = true;
  }
  function launch(curve, tone, dur, end, onArrive, scale = 1) {
    const p = packet(tone);
    Object.assign(p, { active: true, curve, t0: sim, dur, end, onArrive });
    p.mesh.visible = true;
    p.mesh.scale.setScalar(scale);
    p.mesh.position.copy(curve.getPointAt(0));
  }

  const bursts = [];
  for (let i = 0; i < 4; i++) {
    const n = 26;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    const m = toneMat('threat', PointsMaterial, { size: 0.075, depthWrite: false, opacity: 0 });
    m.userData.boost = 1.05;
    const pts = new Points(geo, m);
    pts.frustumCulled = false;
    scene.add(pts);
    bursts.push({ pts, vel: new Float32Array(n * 3), life: 1, n });
  }
  function burst(at, away) {
    const b = bursts.find((x) => x.life >= 1) || bursts[0];
    const pos = b.pts.geometry.attributes.position.array;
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
  for (let i = 0; i < 4; i++) {
    const w = new Mesh(new RingGeometry(0.92, 1.0, 80), toneMat('alert', MeshBasicMaterial, { opacity: 0, side: DoubleSide, depthWrite: false }));
    w.rotation.x = -Math.PI / 2;
    scene.add(w);
    waves.push({ mesh: w, life: 1, size: 2.6 });
  }
  function wave(at, tone, size = 2.6) {
    const w = waves.find((x) => x.life >= 1) || waves[0];
    w.mesh.position.set(at.x, 0.02, at.z);
    w.mesh.material.userData.tone = tone;
    paintMat(w.mesh.material);
    w.size = size;
    w.life = 0;
  }

  /* zaman çizelgesi: yalnız sahne çalışırken ilerler; görünüm değişince eski işler iptal olur */
  let sim = 0, gen = 0;
  const queue = [];
  const schedule = (delay, fn) => { const g = gen; queue.push({ at: sim + delay, fn: () => { if (g === gen) fn(); } }); };

  /* görünüm durumu */
  let mode = null;
  let units = [];
  let links = [];
  let rotors = [];
  let leds = [];
  let pathLine = null;
  let def = null;
  const baseOpacity = new Map();

  function clearWorld() {
    gen++;
    queue.length = 0;
    for (const p of packets) { p.active = false; p.mesh.visible = false; }
    for (const b of bursts) { b.life = 1; b.pts.material.opacity = 0; }
    for (const w of waves) { w.life = 1; w.mesh.material.opacity = 0; }
    world.traverse((o) => {
      if (o.isCSS2DObject) o.element.remove();
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material) {
        [].concat(o.material).forEach((m) => {
          if (m.map && !m.map.userData.shared) m.map.dispose();
          if (!m.userData.shared) m.dispose();
        });
      }
    });
    world.clear();
    units = []; links = []; rotors = []; leds = []; pathLine = null;
    rack = null; brackets = null; slotScreen = null;
    pickers = []; cables = []; screens = []; rackLeds = []; hoverIdx = -1;
    wallScreens = []; monitors = []; hotIdx = -1; termLines = []; termNext = 0;
    fill.intensity = 0; glow.intensity = 0;
    baseOpacity.clear();
    alertLight.intensity = 0;
  }

  function labelEl(cls, name, sub) {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = '<b></b><span></span>';
    el.querySelector('b').textContent = name || '';
    el.querySelector('span').textContent = sub || '';
    return el;
  }

  function pedestal(tone, r = 1.32, dashed = false) {
    const g = new Group();
    if (dashed) {
      const pts = [];
      for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(Math.cos(a) * r, 0.014, Math.sin(a) * r); }
      const lg = new BufferGeometry();
      lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
      const ring = new Line(lg, toneMat(tone, LineDashedMaterial, { dashSize: 0.22, gapSize: 0.16, opacity: 0.8 }));
      ring.computeLineDistances();
      g.add(ring);
      rotors.push({ obj: ring, speed: 0.25, axis: 'y' });
    } else {
      const ring = new Mesh(new RingGeometry(r, r + 0.06, 72), toneMat(tone, MeshBasicMaterial, { opacity: 0.55, side: DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      g.add(ring);
    }
    const disc = new Mesh(new CircleGeometry(r, 72), toneMat(tone, MeshBasicMaterial, { opacity: pal.additive ? 0.05 : 0.07, depthWrite: false }, true));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.008;
    g.add(disc);
    return g;
  }

  function addUnit(pos, build, label, tone) {
    const g = new Group();
    g.position.copy(pos);
    const body = new Group();
    const u = { group: g, body, pos: pos.clone(), tone, focus: 1, focusTarget: 1, mats: [], scale: 1, scaleTarget: 1, pulse: 0 };
    const top = build(body, u) || 2;
    u.top = top;
    g.add(body);
    world.add(g);
    if (label) {
      const lab = new CSS2DObject(label);
      lab.position.set(0, top, 0);
      lab.center.set(0.5, 1);
      g.add(lab);
      u.el = label;
      u.lab = lab;
    }
    g.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => u.mats.push(m)); });
    units.push(u);
    return u;
  }

  /* ---------- cihaz biçimleri ---------- */
  function buildLaptop(b, tone) {
    const stand = new Mesh(new RoundedBoxGeometry(1.95, 0.25, 1.35, 3, 0.05), bodyMat());
    stand.position.y = 0.125;
    const base = new Mesh(new RoundedBoxGeometry(1.8, 0.09, 1.2, 3, 0.03), bodyMat());
    base.position.y = 0.3;
    const hinge = new Group();
    hinge.position.set(0, 0.35, -0.58);
    hinge.rotation.x = -0.24;
    const scr = new Mesh(new RoundedBoxGeometry(1.8, 1.12, 0.07, 3, 0.03), bodyMat());
    scr.position.y = 0.56;
    const face = new Mesh(new PlaneGeometry(1.64, 0.96), new MeshBasicMaterial({ map: tone === 'threat' ? redScreen : blueScreen, transparent: true }));
    face.position.set(0, 0.56, 0.037);
    const se = edgesFor(new BoxGeometry(1.8, 1.12, 0.07), tone);
    se.position.y = 0.56;
    hinge.add(scr, face, se);
    const be = edgesFor(new BoxGeometry(1.95, 0.25, 1.35), tone);
    be.position.y = 0.125;
    b.add(stand, base, hinge, be);
    return 1.75;
  }

  function buildFirewall(b, tone, u, faceFrom) {
    for (let i = 0; i < 2; i++) {
      const y = 0.22 + i * 0.5;
      const box = new Mesh(new RoundedBoxGeometry(2.3, 0.4, 1.4, 3, 0.05), bodyMat());
      box.position.y = y;
      const e = edgesFor(new BoxGeometry(2.3, 0.4, 1.4), tone);
      e.position.y = y;
      const stripe = new Mesh(new PlaneGeometry(1.5, 0.035), toneMat(tone));
      stripe.position.set(-0.25, y + 0.07, 0.705);
      b.add(box, e, stripe);
      for (let j = 0; j < 5; j++) {
        const led = new Mesh(new BoxGeometry(0.07, 0.05, 0.02), toneMat(j === 4 && i === 1 ? 'threat' : tone));
        led.position.set(0.65 + j * 0.11, y - 0.06, 0.71);
        led.userData.phase = Math.random() * 6;
        leds.push(led);
        b.add(led);
      }
    }
    if (faceFrom) {
      const dir = Math.atan2(faceFrom.x - u.pos.x, faceFrom.z - u.pos.z);
      const arc = 1.25;
      const shield = new Mesh(new CylinderGeometry(SHIELD_R, SHIELD_R, 2.3, 48, 1, true, dir - arc / 2, arc), shieldMaterial());
      shield.position.y = 1.05;
      b.add(shield);
      u.shield = shield;
      u.shieldHit = 0;
    }
    return 2.0;
  }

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

  function buildServer(b, tone) { tower(b, 1.9, tone); return 2.45; }

  function buildSiem(b, tone, u) {
    tower(b, 1.55, tone === 'alert' ? 'edge' : tone);
    const halo = new Mesh(new TorusGeometry(0.78, 0.028, 12, 96), toneMat('alert'));
    halo.position.y = 2.15;
    halo.rotation.x = Math.PI / 2;
    const halo2 = new Mesh(new TorusGeometry(0.56, 0.014, 8, 80), toneMat('edge'));
    halo2.position.y = 2.15;
    halo2.rotation.x = Math.PI / 2.3;
    b.add(halo, halo2);
    rotors.push({ obj: halo, speed: 0.6, axis: 'z' }, { obj: halo2, speed: -0.9, axis: 'z' });
    u.halo = halo;
    return 2.75;
  }

  function buildLog(b, tone) {
    const base = new Mesh(new RoundedBoxGeometry(1.9, 0.22, 1.3, 3, 0.05), bodyMat());
    base.position.y = 0.11;
    const be = edgesFor(new BoxGeometry(1.9, 0.22, 1.3), tone);
    be.position.y = 0.11;
    b.add(base, be);
    for (let k = 0; k < 3; k++) {
      const sheet = new Group();
      sheet.position.set(-0.14 + k * 0.14, 0.86 + k * 0.06, 0.32 - k * 0.34);
      sheet.rotation.y = -0.14;
      const face = new Mesh(new PlaneGeometry(1.3, 0.84), new MeshBasicMaterial({
        map: blueScreen, transparent: true, opacity: 0.92 - k * 0.24, side: DoubleSide, depthWrite: false,
      }));
      const fr = edgesFor(new PlaneGeometry(1.3, 0.84), tone, LineBasicMaterial, { opacity: 0.9 - k * 0.2 });
      sheet.add(face, fr);
      b.add(sheet);
    }
    return 1.95;
  }

  function buildRule(b, tone) {
    const prismGeo = new CylinderGeometry(0.95, 0.95, 0.36, 6);
    const prism = new Mesh(prismGeo, bodyMat());
    prism.position.y = 0.18;
    const pe = edgesFor(prismGeo, tone);
    pe.position.y = 0.18;
    const core = new Mesh(new CylinderGeometry(0.46, 0.46, 0.05, 6), toneMat(tone, MeshBasicMaterial, { opacity: 0.9 }));
    core.position.y = 0.385;
    b.add(prism, pe, core);
    for (let k = 0; k < 3; k++) {
      const ring = new Mesh(new TorusGeometry(0.6 + k * 0.16, 0.02, 4, 6), toneMat(tone, MeshBasicMaterial, { opacity: 0.9 - k * 0.2 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.85 + k * 0.34;
      b.add(ring);
      rotors.push({ obj: ring, speed: (k % 2 ? -1 : 1) * (0.35 + k * 0.18), axis: 'z' });
    }
    return 2.25;
  }

  function buildAction(b, tone, u) {
    const baseGeo = new CylinderGeometry(0.8, 0.95, 0.3, 40);
    const base = new Mesh(baseGeo, bodyMat());
    base.position.y = 0.15;
    const bee = edgesFor(new CylinderGeometry(0.8, 0.95, 0.3, 12), tone);
    bee.position.y = 0.15;
    const coreGroup = new Group();
    coreGroup.position.y = 1.25;
    const core = new Mesh(new OctahedronGeometry(0.5), bodyMat());
    const wire = edgesFor(new OctahedronGeometry(0.5), tone);
    coreGroup.add(core, wire);
    const orbit = new Mesh(new TorusGeometry(0.86, 0.016, 8, 80), toneMat(tone));
    orbit.position.y = 1.25;
    orbit.rotation.x = Math.PI / 2.4;
    b.add(base, bee, coreGroup, orbit);
    rotors.push({ obj: coreGroup, speed: 0.7, axis: 'y' }, { obj: orbit, speed: 0.5, axis: 'z' });
    u.bob = coreGroup;
    return 2.3;
  }

  /* diğer alanların cihazları: web uygulaması, kriptografi, adli bilişim, zararlı yazılım, bulut, OSINT, kullanıcı, donanım */
  function plinth(b, tone, r = 0.75) {
    const geo = new CylinderGeometry(r, r + 0.12, 0.2, 6);
    const p = new Mesh(geo, bodyMat());
    p.position.y = 0.1;
    const e = edgesFor(geo, tone);
    e.position.y = 0.1;
    b.add(p, e);
  }

  function buildWeb(b, tone) {
    const foot = new Mesh(new CylinderGeometry(0.42, 0.52, 0.07, 32), bodyMat());
    foot.position.y = 0.035;
    const neck = new Mesh(new CylinderGeometry(0.06, 0.06, 0.3, 12), bodyMat());
    neck.position.y = 0.2;
    const frame = new Mesh(new RoundedBoxGeometry(2.05, 1.38, 0.1, 3, 0.04), bodyMat());
    frame.position.y = 1.04;
    const fe = edgesFor(new BoxGeometry(2.05, 1.38, 0.1), tone);
    fe.position.y = 1.04;
    const bar = new Mesh(new PlaneGeometry(1.9, 0.17), toneMat(tone, MeshBasicMaterial, { opacity: 0.4 }));
    bar.position.set(0, 1.6, 0.052);
    const page = new Mesh(new PlaneGeometry(1.9, 1.06), new MeshBasicMaterial({ map: blueScreen, transparent: true, opacity: 0.85 }));
    page.position.set(0, 0.95, 0.052);
    b.add(foot, neck, frame, fe, bar, page);
    for (let k = 0; k < 3; k++) {
      const dot = new Mesh(new CircleGeometry(0.035, 14), toneMat(k === 0 ? 'threat' : tone));
      dot.position.set(-0.84 + k * 0.11, 1.6, 0.056);
      b.add(dot);
    }
    return 2.1;
  }

  function buildLock(b, tone, u) {
    plinth(b, tone, 0.8);
    const lock = new Mesh(new RoundedBoxGeometry(1.25, 0.95, 0.55, 4, 0.12), bodyMat());
    lock.position.y = 0.72;
    const le = edgesFor(new BoxGeometry(1.25, 0.95, 0.55), tone);
    le.position.y = 0.72;
    const shackle = new Mesh(new TorusGeometry(0.4, 0.085, 12, 40, Math.PI), bodyMat());
    shackle.position.y = 1.2;
    const sline = new Mesh(new TorusGeometry(0.4, 0.022, 8, 40, Math.PI), toneMat(tone));
    sline.position.set(0, 1.2, 0.09);
    const hole = new Mesh(new CircleGeometry(0.1, 20), toneMat(tone));
    hole.position.set(0, 0.8, 0.28);
    const slot = new Mesh(new PlaneGeometry(0.06, 0.2), toneMat(tone));
    slot.position.set(0, 0.64, 0.28);
    b.add(lock, le, shackle, sline, hole, slot);
    const bits = new Group();
    bits.position.y = 0.8;
    for (let k = 0; k < 12; k++) {
      const t = (k / 12) * TAU;
      const c = new Mesh(new BoxGeometry(0.08, 0.08, 0.08), toneMat(tone, MeshBasicMaterial, { opacity: k % 3 ? 0.55 : 1 }));
      c.position.set(Math.cos(t) * 1.15, Math.sin(k * 1.3) * 0.15, Math.sin(t) * 1.15);
      bits.add(c);
    }
    b.add(bits);
    rotors.push({ obj: bits, speed: 0.5, axis: 'y' });
    return 2.0;
  }

  function buildDisk(b, tone, u) {
    const dc = new Mesh(new RoundedBoxGeometry(1.75, 0.32, 1.2, 3, 0.06), bodyMat());
    dc.position.y = 0.16;
    const de = edgesFor(new BoxGeometry(1.75, 0.32, 1.2), tone);
    de.position.y = 0.16;
    const platter = new Mesh(new RingGeometry(0.1, 0.46, 48), toneMat(tone, MeshBasicMaterial, { opacity: 0.35, side: DoubleSide }));
    platter.rotation.x = -Math.PI / 2;
    platter.position.set(-0.25, 0.325, 0);
    const arm = new Mesh(new BoxGeometry(0.5, 0.02, 0.05), toneMat(tone));
    arm.position.set(0.22, 0.34, 0.2);
    arm.rotation.y = 0.6;
    b.add(dc, de, platter, arm);
    const mag = new Group();
    mag.position.set(0.15, 1.45, 0.1);
    const tilt = new Group();
    tilt.rotation.z = -0.55;
    const rim = new Mesh(new TorusGeometry(0.42, 0.065, 12, 48), bodyMat());
    const rline = new Mesh(new TorusGeometry(0.42, 0.02, 8, 48), toneMat(tone));
    rline.position.z = 0.07;
    const lens = new Mesh(new CircleGeometry(0.4, 40), toneMat(tone, MeshBasicMaterial, { opacity: 0.14, side: DoubleSide, depthWrite: false }, true));
    const handle = new Mesh(new CylinderGeometry(0.06, 0.075, 0.6, 12), bodyMat());
    handle.position.y = -0.74;
    tilt.add(rim, rline, lens, handle);
    mag.add(tilt);
    b.add(mag);
    rotors.push({ obj: mag, speed: 0.4, axis: 'y' });
    u.bob = mag;
    return 2.25;
  }

  function buildBug(b, tone, u) {
    plinth(b, tone, 0.7);
    const g = new Group();
    g.position.y = 1.15;
    const geo = new IcosahedronGeometry(0.48, 0);
    g.add(new Mesh(geo, bodyMat()), edgesFor(geo, tone));
    const core = new Mesh(new SphereGeometry(0.2, 16, 12), toneMat(tone, MeshBasicMaterial, { opacity: 0.9 }));
    g.add(core);
    const pos = geo.attributes.position;
    const seen = new Set();
    const up = new Vector3(0, 1, 0);
    for (let k = 0; k < pos.count; k++) {
      const d = new Vector3().fromBufferAttribute(pos, k).normalize();
      const id = d.toArray().map((x) => x.toFixed(2)).join();
      if (seen.has(id)) continue;
      seen.add(id);
      const spike = new Mesh(new ConeGeometry(0.06, 0.3, 8), toneMat(tone));
      spike.quaternion.setFromUnitVectors(up, d);
      spike.position.copy(d).multiplyScalar(0.6);
      g.add(spike);
    }
    b.add(g);
    rotors.push({ obj: g, speed: 0.55, axis: 'y' });
    u.bob = g;
    return 2.2;
  }

  function buildCloud(b, tone, u) {
    plinth(b, tone, 0.8);
    const g = new Group();
    g.position.y = 1.45;
    for (const [x, y, z, r] of [[-0.5, 0, 0, 0.42], [0, 0.2, 0, 0.56], [0.52, 0.02, 0, 0.4], [0.18, -0.12, 0.26, 0.38], [-0.2, -0.1, -0.26, 0.36]]) {
      const s = new Mesh(new SphereGeometry(r, 24, 16), bodyMat());
      s.position.set(x, y, z);
      const w = new Mesh(new SphereGeometry(r * 1.02, 10, 7), toneMat(tone, MeshBasicMaterial, { wireframe: true, opacity: 0.28 }));
      w.position.set(x, y, z);
      g.add(s, w);
    }
    b.add(g);
    for (const x of [-0.3, 0, 0.3]) {
      const s = new Mesh(new CylinderGeometry(0.012, 0.012, 0.85, 6), toneMat(tone, MeshBasicMaterial, { opacity: 0.6 }));
      s.position.set(x, 0.62, 0);
      b.add(s);
    }
    u.bob = g;
    return 2.4;
  }

  function buildGlobe(b, tone, u) {
    plinth(b, tone, 0.65);
    const rod = new Mesh(new CylinderGeometry(0.04, 0.04, 0.5, 8), bodyMat());
    rod.position.y = 0.45;
    b.add(rod);
    const g = new Group();
    g.position.y = 1.3;
    g.add(new Mesh(new SphereGeometry(0.58, 32, 24), bodyMat()));
    g.add(new Mesh(new SphereGeometry(0.6, 18, 12), toneMat(tone, MeshBasicMaterial, { wireframe: true, opacity: 0.45 })));
    for (const [la, lo] of [[0.5, 0.4], [-0.2, 2.1], [0.9, 4.0]]) {
      const pin = new Mesh(new SphereGeometry(0.06, 10, 8), toneMat('alert'));
      pin.position.set(Math.cos(la) * Math.cos(lo) * 0.62, Math.sin(la) * 0.62, Math.cos(la) * Math.sin(lo) * 0.62);
      g.add(pin);
    }
    const ring = new Mesh(new TorusGeometry(0.86, 0.016, 8, 90), toneMat(tone));
    ring.rotation.x = Math.PI / 2.6;
    g.add(ring);
    b.add(g);
    rotors.push({ obj: g, speed: 0.35, axis: 'y' });
    return 2.25;
  }

  function buildUser(b, tone, u) {
    plinth(b, tone, 0.7);
    const torsoGeo = new CylinderGeometry(0.28, 0.55, 0.78, 28);
    const torso = new Mesh(torsoGeo, bodyMat());
    torso.position.y = 0.59;
    const te = edgesFor(torsoGeo, tone);
    te.position.y = 0.59;
    const head = new Mesh(new SphereGeometry(0.3, 24, 16), bodyMat());
    head.position.y = 1.3;
    const halo = new Mesh(new TorusGeometry(0.36, 0.016, 8, 60), toneMat(tone));
    halo.position.y = 1.3;
    halo.rotation.x = Math.PI / 2;
    b.add(torso, te, head, halo);
    const mail = new Group();
    mail.position.set(0.85, 1.55, 0.2);
    const envGeo = new BoxGeometry(0.62, 0.42, 0.05);
    mail.add(new Mesh(envGeo, bodyMat()), edgesFor(envGeo, 'threat'));
    const v = new BufferGeometry();
    v.setAttribute('position', new BufferAttribute(new Float32Array([-0.31, 0.21, 0.03, 0, -0.02, 0.03, 0, -0.02, 0.03, 0.31, 0.21, 0.03]), 3));
    mail.add(new LineSegments(v, toneMat('threat', LineBasicMaterial)));
    mail.rotation.y = -0.4;
    b.add(mail);
    u.bob = mail;
    return 2.0;
  }

  function buildChip(b, tone) {
    const board = new Mesh(new RoundedBoxGeometry(1.9, 0.12, 1.45, 3, 0.03), bodyMat());
    board.position.y = 0.36;
    const bde = edgesFor(new BoxGeometry(1.9, 0.12, 1.45), tone);
    bde.position.y = 0.36;
    b.add(board, bde);
    for (const [x, z] of [[-0.8, -0.58], [0.8, -0.58], [-0.8, 0.58], [0.8, 0.58]]) {
      const leg = new Mesh(new CylinderGeometry(0.05, 0.05, 0.3, 8), bodyMat());
      leg.position.set(x, 0.15, z);
      b.add(leg);
    }
    const chip = new Mesh(new BoxGeometry(0.78, 0.16, 0.78), bodyMat());
    chip.position.y = 0.5;
    const ce = edgesFor(new BoxGeometry(0.78, 0.16, 0.78), tone);
    ce.position.y = 0.5;
    const die = new Mesh(new PlaneGeometry(0.34, 0.34), toneMat(tone, MeshBasicMaterial, { opacity: 0.6 }));
    die.rotation.x = -Math.PI / 2;
    die.position.y = 0.585;
    b.add(chip, ce, die);
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < 5; k++) {
        const o = -0.28 + k * 0.14;
        const pin = new Mesh(new BoxGeometry(0.05, 0.03, 0.12), toneMat(tone));
        const tr = new Mesh(new PlaneGeometry(0.018, 0.32), toneMat(tone, MeshBasicMaterial, { opacity: 0.45 }));
        tr.rotation.x = -Math.PI / 2;
        if (s < 2) {
          const sg = s ? 1 : -1;
          pin.position.set(o, 0.44, sg * 0.45);
          tr.position.set(o, 0.425, sg * 0.66);
        } else {
          const sg = s === 3 ? 1 : -1;
          pin.rotation.y = Math.PI / 2;
          pin.position.set(sg * 0.45, 0.44, o);
          tr.rotation.z = Math.PI / 2;
          tr.position.set(sg * 0.66, 0.425, o);
        }
        b.add(pin, tr);
      }
    }
    const led = new Mesh(new BoxGeometry(0.08, 0.05, 0.08), toneMat(tone));
    led.position.set(0.72, 0.44, 0.5);
    led.userData.phase = Math.random() * 6;
    leds.push(led);
    b.add(led);
    return 1.35;
  }

  /* ---------- proje görünümü ---------- */
  // Düğümler soldan sağa ve önden arkaya doğru dizilir; zincir derinlik kazanır.
  function chainLayout(n) {
    const gap = n <= 3 ? 5.0 : n === 4 ? 4.5 : 4.0;
    const depth = n <= 3 ? 2.2 : 1.8;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      const z = -k * depth + (n > 2 ? (i % 2 === 0 ? 0.7 : -0.7) : 0);
      pts.push(new Vector3(k * gap, 0, z));
    }
    return { pts, gap };
  }

  function curve(a, b, lift = 1.25, ya = 0.6, yb = 0.7) {
    const p0 = a.clone().setY(ya), p2 = b.clone().setY(yb);
    const p1 = p0.clone().lerp(p2, 0.5).setY(Math.max(ya, yb) + lift);
    return new QuadraticBezierCurve3(p0, p1, p2);
  }

  function buildProject(d) {
    const n = d.nodes.length;
    const { pts, gap } = chainLayout(n);
    d.nodes.forEach((nd, i) => {
      const kind = isKind(nd.kind) ? nd.kind : 'server';
      const tone = nd.tone === 'threat' || nd.tone === 'alert' ? nd.tone : (kind === 'attacker' ? 'threat' : 'edge');
      const cls = `n-label${tone === 'threat' ? ' n-label--threat' : tone === 'alert' ? ' n-label--alert' : ''}`;
      const el = labelEl(cls, nd.name, nd.role);
      const u = addUnit(pts[i], (b, unit) => {
        unit.kind = kind;
        b.add(pedestal(tone));
        const lineTone = tone === 'alert' && kind !== 'siem' ? 'alert' : tone;
        if (kind === 'attacker') return buildLaptop(b, lineTone);
        if (kind === 'firewall') return buildFirewall(b, lineTone, unit, i > 0 ? pts[i - 1] : null);
        if (kind === 'siem') return buildSiem(b, tone, unit);
        if (kind === 'log') return buildLog(b, lineTone);
        if (kind === 'rule') return buildRule(b, lineTone);
        if (kind === 'action') return buildAction(b, lineTone, unit);
        if (kind === 'web') return buildWeb(b, lineTone, unit);
        if (kind === 'lock') return buildLock(b, lineTone, unit);
        if (kind === 'disk') return buildDisk(b, lineTone, unit);
        if (kind === 'bug') return buildBug(b, lineTone, unit);
        if (kind === 'cloud') return buildCloud(b, lineTone, unit);
        if (kind === 'globe') return buildGlobe(b, lineTone, unit);
        if (kind === 'user') return buildUser(b, lineTone, unit);
        if (kind === 'chip') return buildChip(b, lineTone, unit);
        return buildServer(b, lineTone);
      }, el, tone);
      u.kind = kind;
    });
    for (let i = 0; i < n - 1; i++) {
      const a = units[i], b = units[i + 1];
      const c = curve(a.pos, b.pos, 1.25 + (gap - 4.3) * 0.08);
      const tone = a.tone === 'threat' ? 'threat' : a.tone === 'alert' ? 'alert' : 'log';
      const m = linkMaterial();
      m.userData.tone = tone;
      m.uniforms.uSpeed.value = tone === 'threat' ? 0.6 : 0.85;
      const mesh = new Mesh(new TubeGeometry(c, 96, 0.022, 6, false), m);
      world.add(mesh);
      let hitT = 1;
      if (b.shield) {
        for (let t = 0.3; t < 1; t += 0.002) {
          const p = c.getPointAt(t);
          if (Math.hypot(p.x - b.pos.x, p.z - b.pos.z) <= SHIELD_R) { hitT = t; break; }
        }
      }
      const L = { mat: m, curve: c, a: i, b: i + 1, hitT, tone };
      const text = d.edges?.[i];
      const el = document.createElement('div');
      el.className = 'e-label';
      el.textContent = text || '';
      el.hidden = !text;
      const lab = new CSS2DObject(el);
      lab.position.copy(c.getPoint(0.5)).add(new Vector3(0, 0.32, 0));
      lab.center.set(0.5, 1);
      world.add(lab);
      L.el = el;
      L.lab = lab;
      links.push(L);
    }
  }

  /* paket döngüsü: ilk düğümden son düğüme; tehdit paketi güvenlik duvarında durur */
  function nextTone(u) { return u.tone === 'threat' ? 'threat' : u.tone === 'alert' ? 'alert' : 'log'; }

  function arrive(u) {
    if (u.tone === 'alert') {
      u.pulse = 1;
      wave(u.pos, 'alert', 2.6);
      schedule(0.35, () => wave(u.pos, 'alert', 2.6));
      if (u.el) { u.el.classList.add('is-alert'); schedule(1.6, () => u.el.classList.remove('is-alert')); }
      alertLight.position.copy(u.pos).add(new Vector3(0, 2.4, 0.6));
      alertLight.userData.unit = u;
    } else {
      wave(u.pos, u.tone === 'threat' ? 'threat' : 'log', 1.6);
    }
  }

  function sendFrom(i, tone) {
    if (i >= links.length) { schedule(2.8, cycle); return; }
    const L = links[i];
    const target = units[L.b];
    const blocked = tone === 'threat' && target.kind === 'firewall' && target.shield;
    const count = tone === 'threat' ? 3 : 1;
    for (let k = 0; k < count; k++) {
      schedule(k * 0.24, () => launch(L.curve, tone, 1.1, blocked ? L.hitT : 1, () => {
        if (blocked) {
          target.shieldHit = 1;
          const at = L.curve.getPointAt(L.hitT);
          burst(at, units[L.a].pos.clone().sub(target.pos).setY(0).normalize());
          if (k === count - 1) schedule(0.45, () => sendFrom(i + 1, 'log'));
          return;
        }
        if (k !== count - 1) return;
        arrive(target);
        schedule(0.35, () => sendFrom(i + 1, nextTone(target)));
      }));
    }
  }
  function cycle() {
    if (mode !== 'project' || !units.length) return;
    if (!links.length) { arrive(units[0]); schedule(3, cycle); return; }
    sendFrom(0, nextTone(units[0]));
  }

  /* ---------- arşiv: sistem dolabı (rack) ---------- */
  // Her proje dolaba takılı 2U bir cihaz. Fareyle üstüne gelince ya da kaydırınca cihaz
  // kızaktan dışarı kayar ve kırmızıya döner; kablolardan paketler akar.
  // Dizilim (yukarıdan aşağı): patch panel, switch, kablo düzenleyici, projeler, boş yuva, havalandırma, UPS.
  // projeler.js'teki yuva numaraları (U09–10 gibi) bu dizilime göre hesaplanır.
  const UH = 0.44;            // 1U yüksekliği
  const FW = 4.8;             // cihaz ön paneli genişliği
  const RW = 5.9, RD = 3.7;   // dolabın dış genişliği ve derinliği
  const BASE = 0.47;          // en alttaki yuvanın yerden yüksekliği
  const SLIDE = 1.75;         // seçilen cihazın kızaktan dışarı çıkma mesafesi
  const PEEK = 1.45;          // fareyle üstüne gelinen cihazın çıkma mesafesi
  const MONO = '"Martian Mono", ui-monospace, Menlo, Consolas, monospace';
  let rack = null, rackTop = 0, brackets = null, slotScreen = null;
  let pickers = [], cables = [], screens = [], rackLeds = [];
  let hoverIdx = -1, lcdClock = 0, lcdBlink = true;

  /* yazı ve panel dokuları */
  function canvasTex(w, h, cw) {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = Math.min(4096, Math.max(8, Math.round((cw * h) / w)));
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return { c, g: c.getContext('2d'), tex };
  }
  // Ön panelin üstüne binen çizim (port delikleri, havalandırma, yazılar); gövde rengini temadan alır.
  function decal(parent, w, h, draw, z = 0.125, cw = 1024) {
    const d = canvasTex(w, h, cw);
    draw(d.g, d.c.width, d.c.height);
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: d.tex, transparent: true, depthWrite: false }));
    m.position.z = z;
    parent.add(m);
    return { mesh: m, map: (x, y) => new Vector2((x / d.c.width - 0.5) * w, (0.5 - y / d.c.height) * h) };
  }
  function makeScreen(parent, w, h, x, y, cw = 512) {
    const d = canvasTex(w, h, cw);
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: d.tex, transparent: true }));
    mesh.position.set(x, y, 0.13);
    const frame = edgesFor(new PlaneGeometry(w + 0.06, h + 0.06), 'edge', LineBasicMaterial, { opacity: 0.35 });
    frame.position.set(x, y, 0.129);
    parent.add(mesh, frame);
    const s = { ...d, mesh, draw: null };
    screens.push(s);
    return s;
  }
  function fitText(g, text, x, y, maxW, size, weight = 700) {
    let s = size;
    g.font = `${weight} ${s}px ${MONO}`;
    while (g.measureText(text).width > maxW && s > size * 0.6) { s -= 1; g.font = `${weight} ${s}px ${MONO}`; }
    let out = text;
    while (g.measureText(out).width > maxW && out.length > 4) out = `${out.slice(0, -2).trimEnd()}…`;
    g.fillText(out, x, y);
    return g.measureText(out).width;
  }
  function lcdBase(g, W, H, hot = false) {
    g.clearRect(0, 0, W, H);
    g.fillStyle = hot ? '#12050a' : '#07080b';
    g.fillRect(0, 0, W, H);
    g.fillStyle = hot ? 'rgba(255,70,90,0.07)' : 'rgba(200,210,230,0.035)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  }
  function port(g, x, y, w, h) {
    g.fillStyle = 'rgba(4,4,8,0.92)';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(70,70,82,0.9)';
    g.fillRect(x + w * 0.32, y + h * 0.78, w * 0.36, h * 0.22);
  }
  function vents(g, x0, x1, y0, y1, W) {
    g.fillStyle = 'rgba(4,4,8,0.78)';
    const step = W * 0.016, r = step * 0.3;
    let row = 0;
    for (let y = y0; y <= y1; y += step * 0.9, row++) {
      for (let x = x0 + (row % 2) * step * 0.5; x <= x1; x += step) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  function smallText(g, text, x, y, size, align = 'left', color = 'rgba(150,150,165,0.85)') {
    g.font = `500 ${size}px ${MONO}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(text, x, y);
    g.textAlign = 'left';
  }

  function drawDevice(s, it, i, blink, hot) {
    const { g } = s;
    const W = s.c.width, H = s.c.height;
    const wip = it.status === 'wip';
    lcdBase(g, W, H, hot);
    g.textBaseline = 'alphabetic';
    smallText(g, opId(i), W * 0.05, H * 0.27, Math.round(H * 0.17), 'left', hot ? 'rgba(255,130,140,0.8)' : 'rgba(170,178,192,0.8)');
    smallText(g, hot ? 'TARGET' : wip ? 'BUILD' : 'ONLINE', W * 0.95, H * 0.27, Math.round(H * 0.17), 'right', hot ? '#ff6b78' : wip ? '#ffb347' : '#46d39a');
    g.fillStyle = hot ? '#ff5a6a' : '#dfe3ea';
    const w = fitText(g, it.name || '', W * 0.05, H * 0.63, W * 0.84, Math.round(H * 0.26));
    if (blink) g.fillRect(W * 0.05 + w + 8, H * 0.43, H * 0.12, H * 0.22);
    const segs = 24, sw = (W * 0.9) / segs, on = Math.round(segs * (wip ? 0.62 : 1));
    const segOn = hot ? '#ff5a6a' : wip ? '#ffb347' : '#cfd5df';
    for (let k = 0; k < segs; k++) {
      g.fillStyle = k < on ? segOn : hot ? 'rgba(255,90,106,0.16)' : 'rgba(200,210,225,0.12)';
      g.fillRect(W * 0.05 + k * sw + 1, H * 0.78, sw - 4, H * 0.09);
    }
    s.tex.needsUpdate = true;
  }
  function drawSlot(s, text) {
    const { g } = s;
    const W = s.c.width, H = s.c.height;
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle';
    smallText(g, `+  ${text || ''}`, W / 2, H / 2, Math.round(H * 0.2), 'center', 'rgba(165,171,186,0.7)');
    s.tex.needsUpdate = true;
  }
  function redrawScreens() {
    for (const s of screens) if (s.draw) s.draw();
  }

  /* dolap iskeleti */
  function buildFrame(N) {
    const H = rackTop + 0.12;
    const postGeo = new BoxGeometry(0.16, H - 0.42, 0.16);
    for (const x of [-RW / 2 + 0.12, RW / 2 - 0.12]) {
      for (const z of [0.3, -RD + 0.52]) {
        const p = new Mesh(postGeo, bodyMat());
        p.position.set(x, 0.42 + (H - 0.42) / 2, z);
        const e = edgesFor(postGeo, 'edge', LineBasicMaterial, { opacity: z > 0 ? 0.5 : 0.16 });
        e.position.copy(p.position);
        rack.add(p, e);
      }
    }
    const zc = 0.4 - RD / 2;
    const capGeo = new BoxGeometry(RW, 0.2, RD);
    const cap = new Mesh(capGeo, bodyMat());
    cap.position.set(0, H + 0.1, zc);
    const ce = edgesFor(capGeo, 'edge', LineBasicMaterial, { opacity: 0.4 });
    ce.position.copy(cap.position);
    const plGeo = new BoxGeometry(RW, 0.3, RD);
    const plinth = new Mesh(plGeo, bodyMat());
    plinth.position.set(0, 0.27, zc);
    const pe = edgesFor(plGeo, 'edge', LineBasicMaterial, { opacity: 0.3 });
    pe.position.copy(plinth.position);
    rack.add(cap, ce, plinth, pe);
    for (const x of [-RW / 2 + 0.35, RW / 2 - 0.35]) {
      for (const z of [0.1, -RD + 0.7]) {
        const w = new Mesh(new CylinderGeometry(0.1, 0.1, 0.07, 14), bodyMat());
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.1, z);
        rack.add(w);
      }
    }
    // montaj rayları; soldakinde U numaraları
    for (const s of [-1, 1]) {
      const rail = new Mesh(new BoxGeometry(0.12, N * UH, 0.04), bodyMat());
      rail.position.set(s * (FW / 2 + 0.26), BASE + (N * UH) / 2, 0.18);
      rack.add(rail);
    }
    const num = decal(rack, 0.12, N * UH, (g, W, Hc) => {
      const per = Hc / N;
      g.textBaseline = 'middle';
      for (let u = 1; u <= N; u++) {
        const y = Hc - (u - 0.5) * per;
        smallText(g, String(u), W / 2, y, Math.round(W * 0.42), 'center', 'rgba(160,160,175,0.8)');
        g.fillStyle = 'rgba(160,160,175,0.35)';
        g.fillRect(W * 0.2, Hc - u * per, W * 0.6, 2);
      }
    }, 0, 64);
    num.mesh.position.set(-(FW / 2 + 0.26), BASE + (N * UH) / 2, 0.205);
    // füme cam yan paneller
    for (const s of [-1, 1]) {
      const geo = new BoxGeometry(0.04, H - 0.5, RD - 0.3);
      const glass = new MeshStandardMaterial({ transparent: true, opacity: 0.14, metalness: 0.4, roughness: 0.25, depthWrite: false });
      glass.userData.role = 'body';
      const panel = new Mesh(geo, glass);
      panel.position.set(s * (RW / 2 - 0.02), 0.42 + (H - 0.42) / 2, zc);
      const e = edgesFor(geo, 'edge', LineBasicMaterial, { opacity: 0.22 });
      e.position.copy(panel.position);
      rack.add(panel, e);
    }
    // üst kapağın altında ışık şeridi ve zeminde hafif yansıma
    const strip = new Mesh(new BoxGeometry(FW, 0.035, 0.035), toneMat('edge', MeshBasicMaterial, { opacity: 0.95 }));
    strip.material.userData.boost = 1.3;
    strip.position.set(0, H - 0.05, 0.36);
    const floor = new Mesh(new PlaneGeometry(13, 13), toneMat('edge', MeshBasicMaterial, { map: glowTex, opacity: 0.16, depthWrite: false }, true));
    floor.material.userData.additive = true;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.01, -1.2);
    rack.add(strip, floor);
  }

  /* gövde: ön panel, kulaklar, vidalar ve arkaya uzanan kasa */
  function chassis(parent, h, depth = 3.4) {
    const hh = h * UH - 0.035;
    const faceGeo = new BoxGeometry(FW, hh, 0.12);
    const face = new Mesh(faceGeo, bodyMat());
    face.position.z = 0.06;
    const fe = edgesFor(faceGeo, 'edge', LineBasicMaterial, { opacity: 0.5 });
    fe.position.z = 0.06;
    const box = new Mesh(new BoxGeometry(FW - 0.16, hh - 0.04, depth), bodyMat());
    box.position.z = -depth / 2;
    parent.add(face, fe, box);
    for (const s of [-1, 1]) {
      const ear = new Mesh(new BoxGeometry(0.2, hh, 0.05), bodyMat());
      ear.position.set(s * (FW / 2 + 0.1), 0, 0.1);
      parent.add(ear);
      for (const y of h > 1 ? [-hh / 2 + 0.13, hh / 2 - 0.13] : [0]) {
        const screw = new Mesh(new CircleGeometry(0.045, 14), toneMat('dial', MeshBasicMaterial, { opacity: 0.9 }, true));
        screw.position.set(s * (FW / 2 + 0.1), y, 0.13);
        parent.add(screw);
      }
    }
    return hh;
  }
  function led(parent, x, y, tone, list, speed = 3) {
    const m = new Mesh(new BoxGeometry(0.06, 0.035, 0.03), toneMat(tone, MeshBasicMaterial, { opacity: 1 }));
    m.material.userData.boost = 1.4;
    m.position.set(x, y, 0.135);
    m.userData.phase = Math.random() * 6;
    m.userData.speed = speed;
    parent.add(m);
    list.push(m);
    return m;
  }
  function part(cy) {
    const g = new Group();
    g.position.set(0, cy, 0);
    rack.add(g);
    return g;
  }

  const PARTS = {
    patch(h, cy, at) {
      const g = part(cy);
      const hh = chassis(g, h, 0.6);
      const ports = [];
      const d = decal(g, FW - 0.3, hh, (c, W, H) => {
        c.textBaseline = 'middle';
        for (let k = 0; k < 24; k++) {
          const x = W * 0.05 + k * W * 0.036 + Math.floor(k / 6) * W * 0.024;
          port(c, x, H * 0.36, W * 0.026, H * 0.44);
          smallText(c, String(k + 1), x + W * 0.013, H * 0.18, Math.round(H * 0.17), 'center');
          ports.push([x + W * 0.013, H * 0.58]);
        }
        smallText(c, 'PATCH 1-24', W * 0.985, H * 0.55, Math.round(H * 0.2), 'right');
      });
      at.patch = ports.map(([x, y]) => { const p = d.map(x, y); return new Vector3(p.x, cy + p.y, 0.13); });
    },
    switch(h, cy, at) {
      const g = part(cy);
      const hh = chassis(g, h, 2.2);
      const ports = [];
      const leds = [];
      const d = decal(g, FW - 0.3, hh, (c, W, H) => {
        smallText(c, 'SW-CORE', W * 0.015, H * 0.6, Math.round(H * 0.22));
        for (let k = 0; k < 12; k++) {
          const x = W * 0.2 + k * W * 0.046 + Math.floor(k / 6) * W * 0.03;
          port(c, x, H * 0.12, W * 0.034, H * 0.34);
          port(c, x, H * 0.54, W * 0.034, H * 0.34);
          ports.push([x + W * 0.017, H * 0.3], [x + W * 0.017, H * 0.72]);
          leds.push(x + W * 0.017);
        }
        for (let k = 0; k < 4; k++) {
          c.fillStyle = 'rgba(4,4,8,0.92)';
          c.fillRect(W * 0.84 + k * W * 0.038, H * 0.28, W * 0.03, H * 0.42);
        }
      });
      at.switch = ports.map(([x, y]) => { const p = d.map(x, y); return new Vector3(p.x, cy + p.y, 0.13); });
      at.switchY = cy;
      for (const x of leds) led(g, d.map(x, 0).x, hh / 2 - 0.035, Math.random() < 0.25 ? 'alert' : 'green', rackLeds, 4 + Math.random() * 6);
      led(g, -FW / 2 + 0.5, -0.1, 'green', rackLeds, 0);
    },
    manager(h, cy) {
      const g = part(cy);
      const hh = chassis(g, h, 0.3);
      decal(g, FW - 0.3, hh, (c, W, H) => {
        c.fillStyle = 'rgba(4,4,8,0.9)';
        c.fillRect(W * 0.04, H * 0.38, W * 0.92, H * 0.24);
      });
      for (let k = 0; k < 5; k++) {
        const ring = new Mesh(new TorusGeometry(0.12, 0.022, 8, 22), bodyMat());
        ring.rotation.y = Math.PI / 2;
        ring.position.set(-1.9 + k * 0.95, 0, 0.24);
        g.add(ring);
      }
    },
    blank(h, cy) {
      const g = part(cy);
      const hh = chassis(g, h, 0.2);
      decal(g, FW - 0.3, hh, (c, W, H) => vents(c, W * 0.04, W * 0.96, H * 0.25, H * 0.78, W));
    },
    slot(h, cy, at, info) {
      const g = part(cy);
      const hh = h * UH - 0.05;
      const geo = new PlaneGeometry(FW, hh);
      const box = edgesFor(geo, 'edge', LineDashedMaterial, { dashSize: 0.14, gapSize: 0.1, opacity: 0.5 });
      box.position.z = 0.1;
      const fill = new Mesh(geo, toneMat('edge', MeshBasicMaterial, { opacity: 0.035, depthWrite: false }, true));
      fill.position.z = 0.09;
      g.add(box, fill);
      const d = canvasTex(FW, hh, 1024);
      const m = new Mesh(new PlaneGeometry(FW, hh), new MeshBasicMaterial({ map: d.tex, transparent: true, depthWrite: false }));
      m.position.z = 0.11;
      g.add(m);
      slotScreen = { ...d, mesh: m, text: info?.slot || '' };
      slotScreen.draw = () => drawSlot(slotScreen, slotScreen.text);
      screens.push(slotScreen);
      slotScreen.draw();
    },
    ups(h, cy) {
      const g = part(cy);
      const hh = chassis(g, h, 2.5);
      decal(g, FW, hh, (c, W, H) => {
        vents(c, W * 0.05, W * 0.42, H * 0.2, H * 0.8, W);
        smallText(c, 'UPS 1500VA', W * 0.94, H * 0.86, Math.round(H * 0.11), 'right');
      });
      const s = makeScreen(g, 1.3, 0.42, 0.75, 0.05, 512);
      s.draw = () => {
        const W = s.c.width, H = s.c.height;
        lcdBase(s.g, W, H);
        s.g.textBaseline = 'alphabetic';
        smallText(s.g, 'ON LINE', W * 0.06, H * 0.34, Math.round(H * 0.2), 'left', '#46d39a');
        smallText(s.g, 'BAT 100%', W * 0.94, H * 0.34, Math.round(H * 0.2), 'right', 'rgba(170,178,192,0.8)');
        smallText(s.g, 'LOAD 38%', W * 0.06, H * 0.72, Math.round(H * 0.2), 'left', 'rgba(170,178,192,0.8)');
        for (let k = 0; k < 10; k++) {
          s.g.fillStyle = k < 4 ? '#cfd5df' : 'rgba(200,210,225,0.12)';
          s.g.fillRect(W * 0.5 + k * W * 0.044, H * 0.58, W * 0.032, H * 0.16);
        }
        s.tex.needsUpdate = true;
      };
      s.draw();
      for (let k = 0; k < 3; k++) led(g, 1.75 + k * 0.16, -0.22, 'green', rackLeds, 0);
    },
  };

  /* proje cihazı (2U) */
  function buildDevice(it, i, cy) {
    const g = new Group();
    g.position.set(0, cy, 0);
    const body = new Group();
    g.add(body);
    rack.add(g);
    const wip = it.status === 'wip';
    const u = {
      group: g, body, pos: new Vector3(0, cy, 0), tone: 'edge', team: it.team, h: 2, item: { ...it }, idx: i,
      focus: 1, focusTarget: 1, mats: [], scale: 1, scaleTarget: 1, fixed: true, slide: 0, hov: 0, flash: 0, pulse: 0,
      heat: 0, lit: false, heatMats: [],
    };
    const hh = chassis(body, 2, 2.7);
    // kızaklar: cihaz dışarı çıkınca yanlarda görünür
    for (const s of [-1, 1]) {
      const rail = new Mesh(new BoxGeometry(0.05, 0.07, 2.5), toneMat('dial', MeshBasicMaterial, { opacity: 1 }, true));
      rail.position.set(s * (FW / 2 - 0.05), -hh / 2 + 0.12, -1.3);
      body.add(rail);
    }
    // takım rengi şeridi
    const stripe = new Mesh(new PlaneGeometry(0.07, hh - 0.14), toneMat(it.team, MeshBasicMaterial, { opacity: 0.95 }));
    stripe.position.set(-FW / 2 + 0.17, 0, 0.125);
    body.add(stripe);
    const portsAt = [];
    const d = decal(body, FW, hh, (c, W, H) => {
      for (let k = 0; k < 4; k++) {
        const x = W * 0.075 + (k % 2) * W * 0.05, y = k < 2 ? H * 0.2 : H * 0.56;
        port(c, x, y, W * 0.038, H * 0.27);
        portsAt.push([x + W * 0.019, y + H * 0.13]);
      }
      smallText(c, 'ETH 0-3', W * 0.1, H * 0.94, Math.round(H * 0.08), 'center');
      vents(c, W * 0.7, W * 0.9, H * 0.2, H * 0.8, W);
    });
    u.port = d.map(...portsAt[0]);
    const scr = makeScreen(body, 1.6, 0.5, -0.05, 0.06, 512);
    scr.draw = () => drawDevice(scr, u.item, i, lcdBlink, u.lit);
    scr.draw();
    u.screen = scr;
    const bar = new Mesh(new PlaneGeometry(1.6, 0.025), toneMat('edge', MeshBasicMaterial, { opacity: 0.45 }));
    bar.position.set(-0.05, -0.27, 0.13);
    body.add(bar);
    u.bar = bar;
    led(body, 0.95, 0.2, 'green', leds, 0);
    led(body, 0.95, 0.06, wip ? 'alert' : 'green', leds, wip ? 2 : 0);
    u.act = led(body, 0.95, -0.08, 'edge', leds, 9);
    for (const s of [-1, 1]) {
      const handle = new Mesh(new TorusGeometry(0.15, 0.024, 8, 20, Math.PI), bodyMat());
      handle.rotation.set(0, -Math.PI / 2, -Math.PI / 2);
      handle.position.set(s * (FW / 2 - 0.2), 0, 0.12);
      body.add(handle);
    }
    const pick = new Mesh(new BoxGeometry(FW + 0.4, hh, 0.5), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    pick.position.z = 0.1;
    pick.userData.index = i;
    g.add(pick);
    pickers.push(pick);
    const el = labelEl(`n-label pj-label${wip ? ' is-wip' : ''}`, it.name, it.sub);
    el.style.setProperty('--c', 'var(--red)');
    const lab = new CSS2DObject(el);
    lab.position.set(-FW / 2 + 0.1, hh / 2 + 0.16, 0.15);
    lab.center.set(0, 1);
    g.add(lab);
    u.el = el;
    u.lab = lab;
    g.traverse((o) => { if (o.material && o !== pick) [].concat(o.material).forEach((m) => u.mats.push(m)); });
    u.heatMats = u.mats.filter((m) => m.userData.role === 'tone' && m.userData.tone === 'edge');
    units.push(u);
    return u;
  }

  /* kablolar: dışarıdan patch panele, patch panelden switch'e, switch'ten cihazlara */
  function addCable(make, tone, opts = {}) {
    const cb = { make, tone, curve: null, mesh: null, t: Math.random(), speed: opts.speed || 0, dir: opts.dir || 1, unit: opts.unit || null, dot: null };
    cb.curve = new CatmullRomCurve3(make(), false, 'catmullrom', 0.35);
    cb.mesh = new Mesh(new TubeGeometry(cb.curve, 80, opts.r || 0.026, 6, false), toneMat(tone, MeshBasicMaterial, { opacity: opts.opacity ?? 0.9 }, true));
    cb.mesh.material.userData.dim = tone === 'dial' ? 1 : 0.42;
    rack.add(cb.mesh);
    if (cb.speed) {
      cb.dot = new Mesh(packetGeo, toneMat(tone === 'dial' ? 'edge' : tone, MeshBasicMaterial, { opacity: 1 }));
      cb.dot.material.userData.boost = 1.8;
      cb.dot.scale.setScalar(0.85);
      rack.add(cb.dot);
    }
    cables.push(cb);
    return cb;
  }
  function rebuildCable(cb) {
    cb.curve = new CatmullRomCurve3(cb.make(), false, 'catmullrom', 0.35);
    cb.mesh.geometry.dispose();
    cb.mesh.geometry = new TubeGeometry(cb.curve, 80, 0.026, 6, false);
  }
  function buildCables(at) {
    const v = (x, y, z) => new Vector3(x, y, z);
    if (at.patch) {
      const p = at.patch[0];
      addCable(() => [p.clone(), v(p.x, p.y, 0.45), v(p.x + 0.05, rackTop + 0.35, 0.3), v(p.x + 0.2, rackTop + 0.5, -0.6), v(p.x + 0.3, rackTop + 0.45, -RD + 0.6)],
        'edge', { speed: 0.32, dir: -1, r: 0.032 });
    }
    if (at.patch && at.switch) {
      const tones = ['edge', 'dial', 'dial', 'alert', 'dial', 'edge', 'dial', 'dial'];
      tones.forEach((tone, k) => {
        const a = at.patch[k * 3 + 1], b = at.switch[k * 2 + 1];
        const sag = 0.42 + (k % 3) * 0.08;
        addCable(() => [a.clone(), v(a.x, a.y - 0.04, a.z + 0.22), v((a.x + b.x) / 2, b.y - sag, 0.5 + k * 0.012), v(b.x, b.y - 0.05, b.z + 0.22), b.clone()],
          tone, { speed: k === 0 || k === 5 ? 0.45 : 0, opacity: tone === 'dial' ? 0.9 : 0.75 });
      });
    }
    if (at.switch) {
      units.forEach((u, k) => {
        const s = at.switch[(k * 2) % at.switch.length];
        const x0 = -RW / 2 + 0.22 + k * 0.07;
        u.cable = addCable(() => {
          const z = 0.13 + u.slide, px = u.port.x, py = u.pos.y + u.port.y;
          return [s.clone(), v(s.x, s.y - 0.06, 0.45), v(x0 + 0.4, at.switchY - 0.42, 0.55), v(x0, at.switchY - 0.9, 0.55),
            v(x0, py + 0.35, 0.55), v(px - 0.35, py, z + 0.45), v(px, py, z)];
        }, u.item.status === 'wip' ? 'alert' : 'edge', { speed: 0.36, unit: u });
        u.heatMats.push(u.cable.mesh.material, u.cable.dot.material);
      });
    }
  }

  // Etkin cihazın çevresinde hedef köşelikleri
  function buildBrackets() {
    brackets = new Group();
    const mat = toneMat('red', MeshBasicMaterial, { opacity: 0 });
    mat.userData.boost = 1.5;
    const w = FW / 2 + 0.34, hg = UH + 0.3, L = 0.5, T = 0.035;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const a = new Mesh(new BoxGeometry(L, T, 0.01), mat);
        a.position.set(sx * (w - L / 2), sy * hg, 0);
        const b = new Mesh(new BoxGeometry(T, L * 0.6, 0.01), mat);
        b.position.set(sx * w, sy * (hg - L * 0.3), 0);
        brackets.add(a, b);
      }
    }
    brackets.userData.k = 0;
    brackets.userData.mat = mat;
    rack.add(brackets);
  }

  function buildRack(items, info) {
    rack = new Group();
    world.add(rack);
    const layout = [['patch', 1], ['switch', 1], ['manager', 1]];
    items.forEach((it, i) => layout.push(['device', 2, i]));
    layout.push(['slot', 2], ['blank', 1], ['ups', 2]);
    const N = layout.reduce((a, l) => a + l[1], 0);
    rackTop = BASE + N * UH;
    buildFrame(N);
    const at = {};
    let cursor = N;
    for (const [kind, h, i] of layout) {
      const bottom = cursor - h + 1;
      cursor -= h;
      const cy = BASE + (bottom - 1) * UH + (h * UH) / 2;
      if (kind === 'device') buildDevice(items[i], i, cy);
      else PARTS[kind](h, cy, at, info);
    }
    buildCables(at);
    buildBrackets();
    buildRoom();
    const g0 = gen;
    document.fonts?.ready.then(() => { if (g0 === gen) redrawScreens(); });
  }

  /* ---------- oda: dolabın yanında operasyon masası ve ekran duvarı ---------- */
  // Sahne varsayılan olarak nötr; bir cihaz kızaktan çıkınca (fare ya da kaydırma) o cihaz,
  // duvardaki hedef haritası ve masadaki orta monitör kırmızıya döner.
  const ROOM = { wallZ: -9.2, wallX: 5.2, deskX: 7.4, deskZ: -5.6, deskY: 2.3, wallY: 6.6 };
  const HOT = '#ff4d5e';
  let wallScreens = [], monitors = [], hotIdx = -1, termLines = [], termNext = 0, termClock = 0;
  const TERM = [
    'kali@lab:~$ nmap -sS 192.168.1.0/24',
    '[+] 192.168.1.1   pfsense   443/tcp',
    '[+] 192.168.1.20  wazuh     1514/udp',
    '[+] 192.168.1.30  web       8080/tcp',
    'kali@lab:~$ nikto -h 192.168.1.30:8080',
    '[!] pfsense: block in opt1 10.0.10.5',
    '[!] wazuh: rule 87701 level 10',
    'kali@lab:~$ tail -f /var/ossec/alerts.log',
    '[+] alert forwarded to SIEM',
    '[*] notes saved: op-report.md',
  ];
  const NET = [
    { n: 'internet', x: 0.08, y: 0.18 }, { n: 'pfsense', x: 0.38, y: 0.3 }, { n: 'kali', x: 0.1, y: 0.78 },
    { n: 'wazuh', x: 0.7, y: 0.14 }, { n: 'web', x: 0.66, y: 0.6 }, { n: 'win10', x: 0.93, y: 0.84 },
  ];
  const NET_LINKS = [[0, 1], [2, 1], [1, 3], [1, 4], [4, 5], [3, 5]];
  // her proje için saldırı yolu: kali'den hedefe
  const NET_PATHS = [[[2, 1]], [[2, 1], [1, 3]], [[2, 1], [1, 4]], [[2, 1], [1, 4], [4, 5]]];
  const opId = (i) => `OP-${String(i + 1).padStart(2, '0')}`;

  function screenBase(g, W, H, title, hot) {
    g.clearRect(0, 0, W, H);
    g.fillStyle = hot ? '#14060a' : '#07090d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = hot ? 'rgba(255,70,90,0.05)' : 'rgba(200,210,230,0.03)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    g.fillStyle = hot ? 'rgba(255,77,94,0.88)' : 'rgba(190,198,212,0.14)';
    g.fillRect(0, 0, W, H * 0.12);
    g.textBaseline = 'middle';
    smallText(g, title, W * 0.035, H * 0.062, Math.round(H * 0.064), 'left', hot ? '#ffffff' : 'rgba(215,220,230,0.85)');
  }
  function drawMap(s) {
    const { g } = s;
    const W = s.c.width, H = s.c.height;
    const hot = hotIdx >= 0;
    screenBase(g, W, H, hot ? `TARGET  ${opId(hotIdx)}` : 'NETWORK  192.168.1.0/24', hot);
    const P = NET.map((p) => [W * (0.08 + p.x * 0.84), H * (0.22 + p.y * 0.66)]);
    const path = hot ? NET_PATHS[hotIdx % NET_PATHS.length] : [];
    const tgt = hot ? path[path.length - 1][1] : -1;
    const onPath = (a, b) => path.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    g.lineWidth = 3;
    for (const [a, b] of NET_LINKS) {
      const on = onPath(a, b);
      g.strokeStyle = on ? HOT : 'rgba(170,178,192,0.32)';
      g.setLineDash(on ? [12, 9] : []);
      g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.stroke();
    }
    g.setLineDash([]);
    NET.forEach((p, k) => {
      const [x, y] = P[k];
      const on = k === tgt;
      g.fillStyle = on ? HOT : k === 2 && hot ? '#ffb347' : 'rgba(205,211,222,0.9)';
      g.fillRect(x - 9, y - 9, 18, 18);
      g.textBaseline = 'top';
      smallText(g, p.n, x, y + 18, Math.round(H * 0.052), 'center', on ? HOT : 'rgba(170,176,190,0.85)');
      if (on) {
        g.strokeStyle = HOT;
        g.lineWidth = 3;
        g.beginPath(); g.arc(x, y, 30, 0, TAU); g.stroke();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          g.beginPath(); g.moveTo(x + dx * 22, y + dy * 22); g.lineTo(x + dx * 42, y + dy * 42); g.stroke();
        }
      }
    });
    s.tex.needsUpdate = true;
  }
  function drawOps(s) {
    const { g } = s;
    const W = s.c.width, H = s.c.height;
    screenBase(g, W, H, 'OPERATIONS', false);
    const rows = units.map((u) => u.item);
    const rh = Math.min(H * 0.15, (H * 0.8) / (rows.length + 1));
    rows.forEach((it, k) => {
      const y = H * 0.2 + k * rh;
      const on = k === hotIdx;
      if (on) {
        g.fillStyle = 'rgba(255,77,94,0.16)';
        g.fillRect(0, y, W, rh * 0.86);
        g.fillStyle = HOT;
        g.fillRect(0, y, 8, rh * 0.86);
      }
      g.textBaseline = 'middle';
      const cy = y + rh * 0.43, fs = Math.round(Math.min(H * 0.062, rh * 0.42));
      smallText(g, opId(k), W * 0.05, cy, fs, 'left', on ? HOT : 'rgba(160,166,180,0.85)');
      g.fillStyle = on ? '#ffd9dd' : 'rgba(222,226,234,0.92)';
      fitText(g, it.name || '', W * 0.24, cy, W * 0.5, fs, 600);
      const wip = it.status === 'wip';
      smallText(g, on ? 'ENGAGED' : wip ? 'BUILD' : 'DONE', W * 0.96, cy, Math.round(fs * 0.85), 'right', on ? HOT : wip ? '#ffb347' : '#46d39a');
    });
    const y = H * 0.2 + rows.length * rh + rh * 0.43;
    smallText(g, `--   ${slotScreen?.text || ''}`, W * 0.05, y, Math.round(Math.min(H * 0.05, rh * 0.36)), 'left', 'rgba(140,146,160,0.7)');
    s.tex.needsUpdate = true;
  }
  function drawTerm(s) {
    const { g } = s;
    const W = s.c.width, H = s.c.height;
    const hot = hotIdx >= 0;
    screenBase(g, W, H, hot ? `ENGAGED  ${opId(hotIdx)}` : 'kali@lab', hot);
    const lines = termLines.slice(-8);
    if (hot) lines.push(`[*] ${opId(hotIdx).toLowerCase()}: target locked`);
    const fs = Math.round(H * 0.056);
    g.textBaseline = 'middle';
    lines.slice(-9).forEach((ln, k, arr) => {
      const y = H * 0.2 + k * H * 0.085;
      const c = ln.startsWith('[*]') && hot ? HOT : ln.startsWith('[!]') ? '#ffb347' : ln.startsWith('[+]') ? 'rgba(214,219,228,0.9)' : 'rgba(150,156,170,0.8)';
      g.fillStyle = c;
      const w = fitText(g, ln, W * 0.035, y, W * 0.93, fs, 500);
      if (k === arr.length - 1 && lcdBlink) g.fillRect(W * 0.035 + w + 6, y - fs * 0.45, fs * 0.5, fs * 0.9);
    });
    s.tex.needsUpdate = true;
  }
  function stepTerm() {
    termLines.push(TERM[termNext % TERM.length]);
    termNext++;
    if (termLines.length > 12) termLines.shift();
  }

  function buildRoom() {
    const room = new Group();
    rack.add(room);
    const { wallZ, wallX, deskX, deskZ, deskY, wallY } = ROOM;
    // arka duvar: koyu paneller ve ince derzler
    const wall = new Mesh(new PlaneGeometry(40, 14), bodyMat());
    wall.material.userData.wall = true;
    wall.position.set(4, 7, wallZ);
    room.add(wall);
    const seamMat = toneMat('dial', MeshBasicMaterial, { opacity: 0.32 }, true);
    for (let x = -14; x <= 22; x += 2.6) {
      const s = new Mesh(new PlaneGeometry(0.025, 14), seamMat);
      s.position.set(x, 7, wallZ + 0.01);
      room.add(s);
    }
    const base = new Mesh(new PlaneGeometry(40, 0.04), seamMat);
    base.position.set(4, 0.32, wallZ + 0.01);
    room.add(base);

    // ekran duvarı: ağ haritası, operasyon listesi, terminal
    const SW = 2.9, SH = 1.66, GAP = 0.1;
    const bezGeo = new BoxGeometry(SW * 3 + GAP * 2 + 0.24, SH + 0.24, 0.12);
    const bez = new Mesh(bezGeo, bodyMat());
    bez.position.set(wallX, wallY, wallZ + 0.07);
    const be = edgesFor(bezGeo, 'edge', LineBasicMaterial, { opacity: 0.3 });
    be.position.copy(bez.position);
    room.add(bez, be);
    [drawMap, drawOps, drawTerm].forEach((fn, k) => {
      const d = canvasTex(SW, SH, 768);
      const m = new Mesh(new PlaneGeometry(SW, SH), new MeshBasicMaterial({ map: d.tex }));
      m.position.set(wallX + (k - 1) * (SW + GAP), wallY, wallZ + 0.135);
      room.add(m);
      const s = { ...d, mesh: m };
      s.draw = () => fn(s);
      wallScreens.push(s);
      screens.push(s);
    });
    for (let k = 0; k < 5; k++) stepTerm();

    // masa
    const topGeo = new BoxGeometry(5.6, 0.1, 1.6);
    const top = new Mesh(topGeo, bodyMat());
    top.position.set(deskX, deskY, deskZ);
    const te = edgesFor(topGeo, 'edge', LineBasicMaterial, { opacity: 0.4 });
    te.position.copy(top.position);
    room.add(top, te);
    for (const s of [-1, 1]) {
      const legGeo = new BoxGeometry(0.1, deskY - 0.05, 1.4);
      const leg = new Mesh(legGeo, bodyMat());
      leg.position.set(deskX + s * 2.65, (deskY - 0.05) / 2, deskZ);
      const le = edgesFor(legGeo, 'dial', LineBasicMaterial, { opacity: 0.5 });
      le.position.copy(leg.position);
      room.add(leg, le);
    }
    const modesty = new Mesh(new BoxGeometry(5.2, 1.1, 0.05), bodyMat());
    modesty.position.set(deskX, deskY - 0.65, deskZ - 0.6);
    room.add(modesty);

    // üç monitör; ortadaki hedef seçilince kırmızı koda döner
    for (let k = -1; k <= 1; k++) {
      const g = new Group();
      g.position.set(deskX + k * 1.66, deskY + 0.05, deskZ - 0.3 + Math.abs(k) * 0.24);
      g.rotation.y = -k * 0.34;
      const foot = new Mesh(new BoxGeometry(0.5, 0.03, 0.32), bodyMat());
      const neck = new Mesh(new BoxGeometry(0.07, 0.52, 0.05), bodyMat());
      neck.position.set(0, 0.27, -0.08);
      const bzGeo = new BoxGeometry(1.58, 0.95, 0.06);
      const bz = new Mesh(bzGeo, bodyMat());
      bz.position.set(0, 0.98, -0.05);
      const bze = edgesFor(bzGeo, 'dial', LineBasicMaterial, { opacity: 0.6 });
      bze.position.copy(bz.position);
      const scr = new Mesh(new PlaneGeometry(1.48, 0.85), new MeshBasicMaterial({ map: greyScreen }));
      scr.position.set(0, 0.98, -0.015);
      g.add(foot, neck, bz, bze, scr);
      room.add(g);
      monitors.push(scr);
    }
    const kbGeo = new BoxGeometry(1.15, 0.035, 0.34);
    const kb = new Mesh(kbGeo, bodyMat());
    kb.position.set(deskX - 0.1, deskY + 0.07, deskZ + 0.42);
    const kbe = edgesFor(kbGeo, 'dial', LineBasicMaterial, { opacity: 0.6 });
    kbe.position.copy(kb.position);
    const mouse = new Mesh(new RoundedBoxGeometry(0.13, 0.05, 0.2, 2, 0.02), bodyMat());
    mouse.position.set(deskX + 0.75, deskY + 0.075, deskZ + 0.44);
    room.add(kb, kbe, mouse);

    // operatör sandalyesi (sırtı kameraya dönük)
    const chair = new Group();
    chair.position.set(deskX - 0.45, 0, deskZ + 1.75);
    chair.rotation.y = 0.42;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      const leg = new Mesh(new BoxGeometry(0.06, 0.06, 0.66), bodyMat());
      leg.position.set(Math.sin(a) * 0.33, 0.12, Math.cos(a) * 0.33);
      leg.rotation.y = a;
      chair.add(leg);
    }
    const pole = new Mesh(new CylinderGeometry(0.05, 0.05, 1.05, 10), bodyMat());
    pole.position.y = 0.66;
    const seatGeo = new RoundedBoxGeometry(1.05, 0.16, 0.95, 3, 0.06);
    const seat = new Mesh(seatGeo, bodyMat());
    seat.position.y = 1.22;
    const backGeo = new RoundedBoxGeometry(0.95, 1.25, 0.12, 3, 0.05);
    const back = new Mesh(backGeo, bodyMat());
    back.position.set(0, 2.02, 0.5);
    back.rotation.x = -0.12;
    const bke = edgesFor(backGeo, 'edge', LineBasicMaterial, { opacity: 0.28 });
    bke.position.copy(back.position);
    bke.rotation.copy(back.rotation);
    chair.add(pole, seat, back, bke);
    room.add(chair);
    redrawWall();
  }
  function redrawWall() {
    for (const s of wallScreens) s.draw();
    if (monitors[1]) monitors[1].material.map = hotIdx >= 0 ? redScreen : greyScreen;
  }

  // Cihazın "ısınması": kenar çizgileri, ekran çerçevesi, kablo ve paket nötrden kırmızıya geçer.
  function heatBase() {
    for (const u of units) {
      if (!u.heatMats) continue;
      for (const m of u.heatMats) {
        const k = (m.userData.soft ? 1 : pal.edgeBoost * (m.userData.boost || 1)) * (m.userData.dim ? Math.min(1, m.userData.dim * 1.9) : 1);
        m.userData.c0 = m.color.clone();
        m.userData.c1 = col(pal.red, k);
      }
      applyHeat(u);
    }
  }
  function applyHeat(u) {
    for (const m of u.heatMats) if (m.userData.c0) m.color.lerpColors(m.userData.c0, m.userData.c1, u.heat);
  }

  /* ---------- kamera ---------- */
  const size = { w: 1, h: 1 };
  const cur = { px: 0, py: 14, pz: 40, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 };
  let want = null;
  let spec = null;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const mobile = () => size.w < 760;


  // Genel görünümler: cihazlar ekranda yazının olmadığı bölgeye sığacak şekilde çerçevelenir (NDC koordinatları).
  const RECT = {
    desk: { x0: 0.04, x1: 0.93, y0: -0.6, y1: 0.64 },
    mob: { x0: -0.88, x1: 0.88, y0: -0.94, y1: -0.16 },
    // mobilde adım kartı alttan gelir; cihazlar kartın üstündeki şeride sığdırılır
    mobStep: { x0: -0.84, x1: 0.84, y0: 0.02, y1: 0.6 },
    // arşivde dolap: masaüstünde sağda, mobilde ekranın alt yarısında
    arch: { x0: 0.12, x1: 0.95, y0: -0.86, y1: 0.74 },
    archMob: { x0: -0.9, x1: 0.9, y0: -0.97, y1: -0.12 },
    // kızaktan çıkan cihaz: masaüstünde kartın sağında, mobilde kartın üstünde
    dev: { x0: 0.04, x1: 0.95, y0: -0.5, y1: 0.58 },
    devMob: { x0: -0.94, x1: 0.94, y0: -0.06, y1: 0.7 },
  };
  const tmpCam = new PerspectiveCamera(32, 1, 0.1, 300);
  function samplePts(list) {
    const out = [];
    for (const u of list) {
      const k = u.base || 1, r = 1.45 * k;
      out.push(
        u.pos.clone().add(new Vector3(-r, 0, 0)), u.pos.clone().add(new Vector3(r, 0, 0)),
        u.pos.clone().add(new Vector3(0, 0, r)), u.pos.clone().add(new Vector3(0, 0, -r)),
        u.pos.clone().add(new Vector3(0, (u.top + 0.7) * k, 0)),
      );
    }
    return out;
  }
  function fitSpec(pts, dir, rect, minDist = 0) {
    tmpCam.fov = camera.fov;
    tmpCam.aspect = size.w / size.h;
    tmpCam.updateProjectionMatrix();
    const d = dir.clone().normalize();
    const target = new Vector3();
    pts.forEach((q) => target.add(q));
    target.divideScalar(pts.length);
    const v = new Vector3();
    const bbox = (dd) => {
      tmpCam.position.copy(target).addScaledVector(d, dd);
      tmpCam.lookAt(target);
      tmpCam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of pts) {
        v.copy(q).project(tmpCam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      return { x0, x1, y0, y1 };
    };
    const rw = rect.x1 - rect.x0, rh = rect.y1 - rect.y0;
    let dist = 20;
    for (let it = 0; it < 4; it++) {
      let lo = 4, hi = 140;
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2;
        const b = bbox(mid);
        if (b.x1 - b.x0 <= rw && b.y1 - b.y0 <= rh) hi = mid; else lo = mid;
      }
      dist = Math.max(hi, minDist);
      const b = bbox(dist);
      const dx = (rect.x0 + rect.x1) / 2 - (b.x0 + b.x1) / 2;
      const dy = (rect.y0 + rect.y1) / 2 - (b.y0 + b.y1) / 2;
      const halfH = Math.tan((tmpCam.fov * Math.PI) / 360) * dist, halfW = halfH * tmpCam.aspect;
      const right = new Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 1);
      target.addScaledVector(right, -dx * halfW).addScaledVector(up, -dy * halfH);
    }
    return { target, dist };
  }

  function resolve(s) {
    const mob = mobile();
    const dir = s.dir.clone().normalize();
    const fitList = s.fit || (mob && s.mobFit);
    if (s.pts || fitList) {
      const rect = s.rect ? RECT[mob ? `${s.rect}Mob` : s.rect] : s.fit || s.pts ? (mob ? RECT.mob : RECT.desk) : RECT.mobStep;
      const r = fitSpec(s.pts ? s.pts() : samplePts(fitList()), dir, rect, s.fit || s.pts ? 0 : 15);
      const p = r.target.clone().addScaledVector(dir, r.dist);
      return { px: p.x, py: p.y, pz: p.z, tx: r.target.x, ty: r.target.y, tz: r.target.z, ox: 0, oy: 0 };
    }
    const dist = typeof s.dist === 'function' ? s.dist(mob) : s.dist;
    const t = s.target.clone();
    const p = t.clone().addScaledVector(dir, dist);
    return { px: p.x, py: p.y, pz: p.z, tx: t.x, ty: t.y, tz: t.z, ox: mob ? 0 : s.off, oy: mob ? (s.mobOy ?? 0.27) : 0 };
  }

  function go(s, focus, instant = false) {
    spec = s;
    want = resolve(s);
    units.forEach((u, i) => { u.focusTarget = focus ? focus(u, i) : 1; });
    if (instant || !motion) {
      Object.assign(cur, want);
      units.forEach((u) => { u.focus = u.focusTarget; });
    }
    if (!running) renderOnce();
  }

  function spanOf(list) {
    let minX = Infinity, maxX = -Infinity, sx = 0, sz = 0;
    for (const u of list) { minX = Math.min(minX, u.pos.x); maxX = Math.max(maxX, u.pos.x); sx += u.pos.x; sz += u.pos.z; }
    return { span: maxX - minX, cx: sx / list.length, cz: sz / list.length };
  }

  let archiveFocus = -1;
  // Genel görünüm: dolap ve (masaüstünde) yanındaki masa ile ekran duvarının bir kısmı.
  function rackPts() {
    const pts = [];
    for (const x of [-RW / 2, RW / 2]) for (const y of [0, rackTop + 0.6]) for (const z of [-RD + 0.4, 0.7]) pts.push(new Vector3(x, y, z));
    if (!mobile()) pts.push(new Vector3(ROOM.deskX + 2.8, 0, ROOM.deskZ + 0.8), new Vector3(ROOM.wallX + 4.7, ROOM.wallY + 1.05, ROOM.wallZ));
    return pts;
  }
  function devicePts(u) {
    const z = SLIDE, y = u.pos.y, hh = UH + 0.32, w = FW / 2 + 0.4;
    return [
      new Vector3(-w, y - hh, z + 0.3), new Vector3(w, y - hh, z + 0.3),
      new Vector3(-w, y + hh + 0.45, z + 0.3), new Vector3(w, y + hh + 0.45, z + 0.3),
      new Vector3(-w, y, z - 1.6), new Vector3(w, y, z - 1.6),
    ];
  }
  // Arşiv: -1 bütün dolap, i o projenin cihazı (kızaktan dışarı çıkar, köşelikler kilitlenir)
  function focusItem(i, instant = false) {
    if (mode !== 'archive') return;
    archiveFocus = units[i] ? i : -1;
    if (archiveFocus < 0) {
      go({ pts: rackPts, rect: 'arch', dir: new Vector3(-0.2, 0.25, 1) }, null, instant);
      return;
    }
    const u = units[i];
    go({ pts: () => devicePts(u), rect: 'dev', dir: new Vector3(-0.4, 0.24, 1) }, (x, j) => (j === i ? 1 : 0.4), instant);
  }
  function hover(i) { hoverIdx = mode === 'archive' ? i : -1; }

  const ray = new Raycaster();
  const ndc = new Vector2();
  function pick(nx, ny) {
    if (mode !== 'archive' || !pickers.length) return -1;
    ndc.set(nx, ny);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickers, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  // Proje: 0 genel görünüm, n. adım
  let stepIndex = 0;
  function setStep(n, instant = false) {
    if (mode !== 'project') return;
    stepIndex = n;
    const st = n > 0 ? def.steps?.[n - 1] : null;
    if (!st) {
      go({ fit: () => units, dir: new Vector3(-0.22, 0.5, 1) }, null, instant);
      return;
    }
    const F = (st.focus || []).filter((k) => units[k]);
    const list = F.length ? F.map((k) => units[k]) : units;
    const { span, cx, cz } = spanOf(list);
    const right = st.side !== 'left';
    const near = new Set();
    F.forEach((k) => { near.add(k - 1); near.add(k + 1); });
    go({
      target: new Vector3(cx, F.length === 1 ? 1.3 : 1.05, cz), dir: new Vector3(right ? -0.55 : 0.55, 0.42, 1), off: right ? -0.22 : 0.22, mobOy: 0.27,
      dist: (mob) => (8.6 + span * 1.05) * (mob ? 1.55 : 1),
      mobFit: () => list,
    }, (u, i) => (!F.length || F.includes(i) ? 1 : near.has(i) ? 0.5 : 0.2), instant);
  }

  function applyCamera(time) {
    const sway = motion ? Math.sin(time * 0.12) * 0.35 : 0;
    camera.position.set(cur.px + sway + pointer.sx * 0.7, cur.py - pointer.sy * 0.35, cur.pz);
    camera.lookAt(cur.tx, cur.ty, cur.tz);
    camera.setViewOffset(size.w, size.h, -cur.ox * size.w, cur.oy * size.h, size.w, size.h);
  }

  /* ---------- boyama ---------- */
  function paintMat(m) {
    const r = m.userData.role;
    if (r === 'body') m.color.set(mode === 'archive' ? (m.userData.wall ? pal.arch.wall : pal.arch.body) : pal.body);
    else if (r === 'tone') {
      m.color.copy(col(toneHex(m.userData.tone), (m.userData.soft ? 1 : pal.edgeBoost * (m.userData.boost || 1)) * (m.userData.dim || 1)));
      if (m.isPointsMaterial || m.userData.additive) m.blending = pal.additive ? AdditiveBlending : NormalBlending;
      m.needsUpdate = true;
    } else if (r === 'link') {
      m.uniforms.uColor.value.copy(col(toneHex(m.userData.tone), pal.edgeBoost));
    } else if (r === 'shield') {
      m.uniforms.uColor.value.copy(col(toneHex('edge'), pal.additive ? 1.3 : 1));
      m.uniforms.uBase.value = pal.additive ? 0.34 : 0.4;
      m.blending = pal.additive ? AdditiveBlending : NormalBlending;
      m.needsUpdate = true;
    }
  }
  function paint() {
    const A = mode === 'archive' ? pal.arch : null;
    scene.background = new Color(A ? A.bg : pal.bg);
    const gu = grid.material.uniforms;
    const gMajor = new Color(A ? A.gridMajor : pal.gridMajor), gPool = new Color(A ? A.pool : pal.pool);
    if (accent && mode === 'project' && pal[accent]) {
      gMajor.lerp(new Color(pal[accent]), 0.3);
      gPool.lerp(new Color(pal[accent]), pal.additive ? 0.32 : 0.16);
    }
    gu.uMinor.value.set(A ? A.gridMinor : pal.gridMinor); gu.uMajor.value.copy(gMajor);
    gu.uBg.value.set(A ? A.bg : pal.bg); gu.uPool.value.copy(gPool);
    fill.color.set(pal.red);
    glow.intensity = A ? (pal.additive ? 3.5 : 0.8) : 0;
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach(paintMat); });
    heatBase();
    ambient.intensity = pal.ambient;
    key.intensity = pal.key;
    rim.intensity = pal.rim;
    rim.color.set(toneHex('edge'));
    bloom.enabled = pal.bloom > 0;
    bloom.strength = pal.bloom;
    bloom.radius = pal.bloomRadius;
    bloom.threshold = pal.bloomThreshold;
    alertLight.color.set(pal.alert);
    for (const p of packets) paintPacket(p);
  }

  // Ekran kenarına taşan etiketler yumuşakça kaybolur (yarım kesik kutu görünmez).
  const edgeV = new Vector3();
  function edgeFade(obj) {
    if (!obj) return 1;
    obj.getWorldPosition(edgeV).project(camera);
    const ax = Math.abs(edgeV.x);
    return ax < 0.8 ? 1 : Math.max(0, 1 - (ax - 0.8) / 0.12);
  }
  function applyFocus() {
    for (const u of units) {
      const f = u.focus;
      for (const m of u.mats) {
        if (!m.transparent || m.isShaderMaterial) continue;
        if (!baseOpacity.has(m)) baseOpacity.set(m, m.opacity);
        m.opacity = baseOpacity.get(m) * (m.userData.blink ?? 1) * (0.16 + 0.84 * f);
      }
      // arşivde cihazın adı kendi ekranında yazdığı için sahne etiketi gösterilmez
      const lf = mode === 'archive' ? 0 : 0.22 + 0.78 * f;
      if (u.el) u.el.style.opacity = String(Math.min(lf, 1) * edgeFade(u.lab));
    }
    for (const L of links) {
      const f = Math.min(units[L.a].focus, units[L.b].focus);
      L.mat.uniforms.uAlpha.value = 0.25 + 0.75 * f;
      if (L.el) L.el.style.opacity = String(intro.t > 0.9 ? (0.15 + 0.85 * f) * edgeFade(L.lab) : 0);
    }
  }

  /* tanıtım: cihazlar yerden yükselir, bağlantılar çizilir */
  const intro = { t: 1, start: -1, pending: false };
  function setIntro(v) {
    intro.t = v;
    if (mode === 'archive') {
      // cihazlar dolabın içinden sırayla öne kayar
      units.forEach((u, i) => {
        const local = Math.min(Math.max(v * 1.6 - i * 0.16, 0), 1);
        const e = 1 - Math.pow(1 - local, 3);
        u.body.position.z = -(1 - e) * 3.4;
        u.el?.classList.toggle('is-on', local > 0.9);
      });
      return;
    }
    const n = units.length;
    units.forEach((u, i) => {
      const local = Math.min(Math.max(v * 1.6 - (i / Math.max(n - 1, 1)) * 0.55, 0), 1);
      const e = 1 - Math.pow(1 - local, 3);
      u.body.scale.set(1, Math.max(e, 0.001), 1);
      u.body.position.y = (1 - e) * -0.2;
      u.el?.classList.toggle('is-on', local > 0.85);
    });
    const ld = Math.min(Math.max((v - 0.45) / 0.55, 0), 1);
    for (const L of links) L.mat.uniforms.uDraw.value = ld;
    for (const u of units) if (u.shield) u.shield.material.uniforms.uAlpha.value = ld;
    if (pathLine) pathLine.material.opacity = 0.5 * Math.min(v * 2, 1);
  }
  function startIntro() {
    if (!motion) { setIntro(1); return; }
    setIntro(0);
    intro.pending = true;
  }

  /* ---------- döngü ---------- */
  const clock = {
    last: performance.now(), elapsedTime: 0,
    getDelta() { const now = performance.now(); const d = (now - this.last) / 1000; this.last = now; this.elapsedTime += d; return d; },
  };
  let running = false, raf = 0;

  function step(dt, time) {
    sim += dt;
    if (intro.pending) { intro.pending = false; intro.start = sim; }
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].at <= sim) { const q = queue.splice(i, 1)[0]; q.fn(); }
    }
    if (intro.start >= 0 && intro.t < 1) setIntro(Math.min((sim - intro.start) / 2.2, 1));

    for (const p of packets) {
      if (!p.active) continue;
      const k = Math.min((sim - p.t0) / p.dur, 1);
      p.mesh.position.copy(p.curve.getPointAt(k * p.end));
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
      const s = 1 + w.life * w.size;
      w.mesh.scale.set(s, s, s);
      w.mesh.material.opacity = (1 - w.life) * 0.85;
    }
    let pulseMax = 0;
    for (const u of units) {
      if (u.shield) {
        u.shieldHit *= Math.exp(-dt * 3.2);
        u.shield.material.uniforms.uHit.value = u.shieldHit;
        u.shield.material.uniforms.uTime.value = time;
      }
      if (u.pulse) {
        u.pulse *= Math.exp(-dt * 1.8);
        pulseMax = Math.max(pulseMax, u.pulse);
      }
      if (u.halo) {
        const hs = 1 + u.pulse * 0.18;
        u.halo.scale.set(hs, hs, hs);
        u.halo.material.color.copy(col(pal.alert, pal.edgeBoost * (1 + u.pulse * 0.6)));
      }
      if (u.bob) { u.bobBase ??= u.bob.position.y; u.bob.position.y = u.bobBase + Math.sin(time * 1.3 + u.pos.x) * 0.07; }
      if (!u.fixed) {
        u.scale += (u.scaleTarget - u.scale) * (1 - Math.exp(-dt * 3));
        u.group.scale.setScalar(u.scale * (u.base || 1) * (1 + (u.hov || 0) * 0.12));
      }
    }
    alertLight.intensity = pulseMax * (pal.additive ? 7 : 3);
    for (const L of links) L.mat.uniforms.uTime.value = time;
    for (const r of rotors) {
      const boost = r.unit ? 0.4 + r.unit.focus * (archiveFocus >= 0 && units[archiveFocus] === r.unit ? 2.2 : 0.8) : 1;
      r.obj.rotation[r.axis] += dt * r.speed * boost;
    }
    if (rack) {
      const kk = 1 - Math.exp(-dt * 3.2);
      const kh = 1 - Math.exp(-dt * 5);
      let maxHeat = 0, hotU = null;
      units.forEach((u, j) => {
        const tgt = j === archiveFocus ? SLIDE : j === hoverIdx ? PEEK : 0;
        const prev = u.slide;
        u.slide += (tgt - u.slide) * kk;
        if (Math.abs(tgt - u.slide) < 1e-3) u.slide = tgt;
        u.group.position.z = u.slide;
        if (u.slide !== prev && u.cable) rebuildCable(u.cable);
        u.hov += ((j === hoverIdx && j !== archiveFocus ? 1 : 0) - u.hov) * kk;
        u.flash *= Math.exp(-dt * 3);
        u.bar.material.userData.blink = 1 + u.flash * 1.2;
        // dışarı çıkan cihaz kırmızıya döner
        const want = j === hoverIdx || j === archiveFocus ? 1 : 0;
        const ph = u.heat;
        u.heat += (want - u.heat) * kh;
        if (Math.abs(want - u.heat) < 2e-3) u.heat = want;
        if (u.heat !== ph) applyHeat(u);
        if ((u.heat > 0.5) !== u.lit) { u.lit = u.heat > 0.5; u.screen?.draw(); }
        if (u.heat > maxHeat) { maxHeat = u.heat; hotU = u; }
      });
      fill.intensity = maxHeat * (pal.additive ? 7 : 1.6);
      if (hotU) fill.position.set(-0.6, hotU.pos.y + 0.6, hotU.slide + 1.8);
      const h = hoverIdx >= 0 ? hoverIdx : archiveFocus;
      if (h !== hotIdx) { hotIdx = h; redrawWall(); }
      termClock += dt;
      if (termClock > 1.3 && motion) { termClock = 0; stepTerm(); wallScreens[2]?.draw(); }
      if (brackets) {
        const u = units[archiveFocus];
        const bk = brackets.userData;
        bk.k += ((u ? 1 : 0) - bk.k) * kk;
        if (u) brackets.position.set(0, u.pos.y, u.slide + 0.3);
        const sc = 1.18 - 0.18 * bk.k + Math.sin(time * 3) * 0.008;
        brackets.scale.set(sc, sc, 1);
        bk.mat.opacity = bk.k * 0.95;
        brackets.visible = bk.k > 0.01;
      }
      for (const cb of cables) {
        if (!cb.dot) continue;
        cb.t += dt * cb.speed * (motion ? 1 : 0);
        if (cb.t >= 1) { cb.t -= 1; if (cb.unit) cb.unit.flash = Math.max(cb.unit.flash, 0.7); }
        cb.dot.position.copy(cb.curve.getPointAt(cb.dir > 0 ? cb.t : 1 - cb.t));
      }
      for (const l of rackLeds) {
        const sp = l.userData.speed;
        l.material.opacity = sp ? (Math.sin(time * sp + l.userData.phase) > 0.1 ? 1 : 0.22) : 1;
      }
      lcdClock += dt;
      if (lcdClock > 0.55) { lcdClock = 0; lcdBlink = !lcdBlink; for (const u of units) u.screen?.draw(); }
    }
    redScreen.offset.y -= dt * 0.04;
    blueScreen.offset.y -= dt * 0.05;
    greyScreen.offset.y -= dt * 0.03;
    for (const l of leds) {
      const sp = l.userData.speed ?? 3;
      l.material.userData.blink = sp ? (Math.sin(time * sp + l.userData.phase) > 0.2 ? 1 : 0.3) : 1;
    }
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    step(dt, time);
    const k = 1 - Math.exp(-dt * 2.2);
    if (want) for (const kk of Object.keys(cur)) cur[kk] += (want[kk] - cur[kk]) * k;
    for (const u of units) u.focus += (u.focusTarget - u.focus) * k;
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

  function setActive(on) {
    if (!motion) { renderOnce(); return; }
    if (on && !running) {
      running = true;
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  function resize() {
    const host = canvas.parentElement;
    const w = Math.max(host.clientWidth, 1), h = Math.max(host.clientHeight, 1);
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
    if (spec) want = resolve(spec);
    if (!running) renderOnce();
  }

  /* ---------- dışa açılan işlevler ---------- */
  let first = true;
  function showArchive(items, info) {
    clearWorld();
    mode = 'archive';
    def = null;
    accent = 'steel';
    buildRack(items, info);
    paint();
    startIntro();
    focusItem(-1, first);
    first = false;
    if (!running) renderOnce();
  }

  function showProject(d) {
    clearWorld();
    mode = 'project';
    def = d;
    accent = d.team && d.team !== 'white' ? d.team : null;
    buildProject(d);
    paint();
    startIntro();
    setStep(0, first);
    first = false;
    schedule(1.8, cycle);
    if (!running) renderOnce();
  }

  function relabel(list, edges, info) {
    if (info && slotScreen) { slotScreen.text = info.slot || ''; slotScreen.draw(); }
    units.forEach((u, i) => {
      const l = list?.[i];
      if (l && u.item) { u.item.name = l.name; u.item.sub = l.sub; u.screen?.draw(); }
      if (!l || !u.el) return;
      u.el.querySelector('b').textContent = l.name || '';
      u.el.querySelector('span').textContent = l.sub ?? l.role ?? '';
    });
    links.forEach((L, i) => {
      if (!edges) return;
      L.el.textContent = edges[i] || '';
      L.el.hidden = !edges[i];
    });
    if (!running) renderOnce();
  }

  function setTheme(name) {
    pal = PALETTES[name] || PALETTES.dark;
    paint();
    if (!running) renderOnce();
  }

  function setPointer(x, y) { pointer.x = x; pointer.y = y; }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setActive(false); });

  paint();
  resize();

  return { showArchive, showProject, focusItem, hover, pick, setStep, relabel, setActive, resize, setTheme, setPointer, get mode() { return mode; } };
}
