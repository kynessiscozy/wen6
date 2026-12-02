/* ============================================================
   西方星象 · Three.js 星相剧场引擎（精修版）
   ------------------------------------------------------------
   · 三个分域独立 3D 场景：astro 本命星盘 / horo 黄道天球 / num 生命灵数矩阵
   · 响应式取景：按容器宽高比自适应相机距离与视点，移动端完整展示全盘无裁切
   · 交互拾取：轻触/点击 3D 星体（或下方星曜条）高亮该星与关联相位，联动 HUD 读数
   · 渲染守护：软件 WebGL 自动跳过多通道 Bloom，硬件环境使用克制辉光与 ACES 电影色调
   · 无障碍与节能：prefers-reduced-motion 静态单帧；切换分区/切后台自动停帧
   ============================================================ */

import { drawZodiacArt } from '../render/zodiac-art.js';

let THREE = null;
let ADDONS = null;
let threeLoading = null;
const built = {};
const STATE = { activeKey: null, disposed: false };
let syncQueued = false;

const ZODIAC = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const PLANET_GLYPHS = {
  Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂',
  Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇',
};
const KEYS = { astro: 'astro', horo: 'horo', num: 'num' };
const WSIGN_IDS = ['ari', 'tau', 'gem', 'cnc', 'leo', 'vir', 'lib', 'sco', 'sgr', 'cap', 'aqu', 'pis'];
const CONTAINER_IDS = { astro: 'w3d-astro', horo: 'w3d-horo', num: 'w3d-num' };

function activeKey() {
  const astro = document.getElementById('s-astro');
  if (!astro) return null;
  const pane = astro.querySelector('.astro-pane.active')?.getAttribute('data-astro');
  const key = pane && KEYS[pane] ? KEYS[pane] : 'astro';
  const container = document.getElementById(CONTAINER_IDS[key]);
  if (!container || container.offsetWidth === 0 || container.offsetHeight === 0) return null;
  return key;
}

/* ---------- 主题色与舞台底色 ---------- */
function themeColors() {
  const cs = getComputedStyle(document.documentElement);
  const accent = (cs.getPropertyValue('--trait-color') || cs.getPropertyValue('--c-accent') || '#d9b36a').trim();
  const sceneBg = (cs.getPropertyValue('--result-scene-bg') || '').trim();
  const stage = sceneBg && /^#|rgb|hsl/.test(sceneBg) ? sceneBg : '#090e1c';
  return { accent, stage };
}

function isSoftwareWebGL(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(String(info || ''));
  } catch {
    return false;
  }
}

/* ---------- 程序化纹理 ---------- */
function glyphTexture(char, color, size = 160, fontScale = 0.58) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.font = `600 ${Math.floor(size * fontScale)}px "Noto Serif SC", "Songti SC", Georgia, serif`;
  const text = `${char}\uFE0E`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = size * 0.08;
  g.fillText(text, size / 2, size / 2 + size * 0.02);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function glowSpriteTexture(color = '#f0d6a6') {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.22, color);
  grd.addColorStop(0.6, 'rgba(255,255,255,0.06)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sprite(tex, s, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false });
  const sp = new THREE.Sprite(m);
  sp.scale.setScalar(s);
  return sp;
}

function textSprite(char, color, size, fontScale = 0.58) {
  return sprite(glyphTexture(char, color, 160, fontScale), size, 1);
}

/* ---------- 公共几何体与灯光 ---------- */
function ring(THREE, r, tube, color, opacity = 1) {
  const m = new THREE.Mesh(
    new THREE.TorusGeometry(r, tube, 12, 128),
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })
  );
  m.rotation.x = Math.PI / 2;
  return m;
}

function starField(THREE, count = 360, radius = 11) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const r = radius * (0.58 + Math.random() * 0.42);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(t);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.72;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(t);
    const tint = Math.random();
    if (tint < 0.25) tmp.setHex(0xe8d4a6);
    else if (tint < 0.5) tmp.setHex(0xbcd4f5);
    else tmp.setHex(0xf3f6fc);
    tmp.multiplyScalar(0.45 + Math.random() * 0.55);
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(
    g,
    new THREE.PointsMaterial({
      size: 0.032,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
}

function baseLights(THREE, scene, accent) {
  scene.add(new THREE.HemisphereLight(0xd9e8ff, 0x0b1020, 0.75));
  const key = new THREE.DirectionalLight(0xfff4de, 1.35);
  key.position.set(3.5, 6, 4.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88a8e6, 0.75);
  rim.position.set(-4.5, 3, -4);
  scene.add(rim);
  const glow = new THREE.PointLight(new THREE.Color(accent), 4.5, 14, 1.8);
  glow.position.set(0, 1.6, 0.4);
  scene.add(glow);
  return glow;
}

function makeRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);
  return renderer;
}

function makeCamera(container) {
  const w = Math.max(1, container.clientWidth || 1);
  const h = Math.max(1, container.clientHeight || 1);
  return new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
}

function computeOrbitInit(key, container) {
  const w = Math.max(1, container.clientWidth || 360);
  const h = Math.max(1, container.clientHeight || 380);
  const aspect = w / h;
  if (key === 'astro') {
    const portraitBoost = aspect < 1.15 ? (1.15 - aspect) * 3.4 : 0;
    return {
      theta: 0.18,
      phi: aspect < 1 ? 0.66 : 0.62,
      radius: Math.min(8.2, 5.75 + portraitBoost),
      target: { x: 0, y: aspect < 1 ? -0.22 : -0.1, z: 0 },
      minPhi: 0.22,
      maxPhi: 1.18,
      autoSpeed: 0.000045,
    };
  }
  if (key === 'horo') {
    const portraitBoost = aspect < 1.15 ? (1.15 - aspect) * 3.0 : 0;
    return {
      theta: 0.1,
      phi: 1.02,
      radius: Math.min(7.8, 5.7 + portraitBoost),
      target: { x: 0, y: -0.14, z: 0 },
      minPhi: 0.45,
      maxPhi: 1.32,
      autoSpeed: 0.00006,
    };
  }
  const portraitBoost = aspect < 1.15 ? (1.15 - aspect) * 2.4 : 0;
  return {
    theta: 0,
    phi: 1.12,
    radius: Math.min(7.2, 5.45 + portraitBoost),
    target: { x: 0, y: 1.05, z: 0 },
    minPhi: 0.5,
    maxPhi: 1.38,
    autoSpeed: 0.00004,
  };
}

/* ============================================================
   场景 1：astro 本命星盘 · 精密天球仪（可点选星体 + 相位高亮）
   ============================================================ */
const GOLD = 0xd6b472;
const PCOLORS = {
  Sun: 0xf2c56b,
  Moon: 0xd8e3f0,
  Mercury: 0xb7c2d1,
  Venus: 0xe6cfa4,
  Mars: 0xd1755a,
  Jupiter: 0xdca468,
  Saturn: 0xd8be8a,
  Uranus: 0x82b8bf,
  Neptune: 0x6f8fd6,
  Pluto: 0xa480c4,
};

function goldMat(THREE) {
  return new THREE.MeshStandardMaterial({
    color: GOLD,
    metalness: 0.88,
    roughness: 0.3,
    envMapIntensity: 1.1,
  });
}

function darkDiscMat(THREE) {
  return new THREE.MeshStandardMaterial({
    color: 0x0d1527,
    roughness: 0.72,
    metalness: 0.25,
  });
}

function dialTexture() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const cx = s / 2;
  const grd = g.createRadialGradient(cx, cx, s * 0.04, cx, cx, s * 0.5);
  grd.addColorStop(0, '#16223d');
  grd.addColorStop(0.68, '#0f182d');
  grd.addColorStop(1, '#091020');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);

  // 72 精密刻度（每 5° 一小格）
  g.strokeStyle = 'rgba(214,180,114,0.22)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const rIn = isMajor ? s * 0.445 : s * 0.468;
    const rOut = s * 0.492;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rIn, cx + Math.sin(a) * rIn);
    g.lineTo(cx + Math.cos(a) * rOut, cx + Math.sin(a) * rOut);
    g.stroke();
  }

  // 12 宫位射线
  g.strokeStyle = 'rgba(214,180,114,0.34)';
  g.lineWidth = 1.8;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * s * 0.11, cx + Math.sin(a) * s * 0.11);
    g.lineTo(cx + Math.cos(a) * s * 0.495, cx + Math.sin(a) * s * 0.495);
    g.stroke();
  }

  // 同心细线环
  g.strokeStyle = 'rgba(214,180,114,0.22)';
  g.lineWidth = 1.4;
  [0.18, 0.31, 0.415, 0.492].forEach((r) => {
    g.beginPath();
    g.arc(cx, cx, s * r, 0, Math.PI * 2);
    g.stroke();
  });

  // 微弱盘面星尘
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(235,244,255,${0.06 + Math.random() * 0.22})`;
    const a = Math.random() * Math.PI * 2;
    const r = s * (0.1 + Math.random() * 0.38);
    g.fillRect(cx + Math.cos(a) * r, cx + Math.sin(a) * r, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function bandTexture() {
  const w = 2048;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#080e1c');
  grd.addColorStop(0.5, '#121c33');
  grd.addColorStop(1, '#080e1c');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);

  const cell = w / 12;
  g.strokeStyle = 'rgba(214,180,114,0.58)';
  g.lineWidth = 3;
  for (let i = 0; i <= 12; i++) {
    g.beginPath();
    g.moveTo(i * cell, 0);
    g.lineTo(i * cell, h);
    g.stroke();
  }
  g.strokeStyle = 'rgba(214,180,114,0.32)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 10);
  g.lineTo(w, 10);
  g.moveTo(0, h - 10);
  g.lineTo(w, h - 10);
  g.stroke();

  for (let i = 0; i < 12; i++) {
    drawZodiacArt(g, WSIGN_IDS[i], i * cell + cell / 2, h / 2 - 18, h * 0.56, '#eef4ff', 'rgba(214,180,114,0.78)');
    g.fillStyle = '#e4c78c';
    g.font = '600 40px "Noto Serif SC", "Songti SC", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${ZODIAC[i]}\uFE0E`, i * cell + cell / 2, h - 42);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function planetTexture(baseHex, banded) {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const base = new THREE.Color(baseHex);
  g.fillStyle = `rgb(${(base.r * 255) | 0},${(base.g * 255) | 0},${(base.b * 255) | 0})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    const y = Math.random() * h;
    const hh = 2 + Math.random() * 7;
    const lighter = Math.random() > 0.5;
    g.fillStyle = lighter
      ? `rgba(255,255,255,${0.05 + Math.random() * 0.13})`
      : `rgba(0,0,0,${0.05 + Math.random() * 0.16})`;
    if (banded) {
      g.fillRect(0, y, w, hh);
    } else {
      g.beginPath();
      g.ellipse(Math.random() * w, y, 10 + Math.random() * 24, hh, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAstro(THREE, container, data) {
  const { stage } = themeColors();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(stage);
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  const softwareGl = isSoftwareWebGL(renderer);

  if (!softwareGl && ADDONS?.RoomEnvironment) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new ADDONS.RoomEnvironment(), 0.05).texture;
    pmrem.dispose();
  }

  // 柔和、层次分明的天文台布光
  scene.add(new THREE.HemisphereLight(0xcde0ff, 0x0b1020, softwareGl ? 1.15 : 0.72));
  const keyLight = new THREE.DirectionalLight(0xfff0d4, softwareGl ? 1.65 : 1.35);
  keyLight.position.set(3.2, 5.8, 3.6);
  const rimLight = new THREE.DirectionalLight(0x88a9eb, 0.85);
  rimLight.position.set(-4.2, 2.8, -3.5);
  const coreLight = new THREE.PointLight(0xe5c484, softwareGl ? 5.5 : 8, 12, 2);
  coreLight.position.set(0, 2.2, 0.8);
  scene.add(keyLight, rimLight, coreLight);

  const world = new THREE.Group();
  scene.add(world);

  // 1. 精密星盘基座 + 悬浮内盘
  const base = new THREE.Mesh(
    new THREE.CircleGeometry(2.44, 96),
    new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.82, metalness: 0.16 })
  );
  base.rotation.x = -Math.PI / 2;
  world.add(base);

  const inner = new THREE.Mesh(new THREE.CircleGeometry(1.88, 96), darkDiscMat(THREE));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.025;
  world.add(inner);

  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.012, 10, 96), goldMat(THREE));
  innerRim.rotation.x = Math.PI / 2;
  innerRim.position.y = 0.032;
  world.add(innerRim);

  // 2. 12 宫细金辐条
  const spokeMat = goldMat(THREE);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.012, 1.5), spokeMat);
    spoke.position.set(Math.sin(a) * 1.13, 0.032, Math.cos(a) * 1.13);
    spoke.rotation.y = a;
    world.add(spoke);
  }

  // 3. 外圈黄道环带（更纤薄精致的比例）
  const bandHeight = 0.4;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.48, 2.48, bandHeight, 96, 1, true),
    new THREE.MeshStandardMaterial({
      map: bandTexture(),
      roughness: 0.58,
      metalness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  band.position.y = bandHeight / 2;
  world.add(band);

  [0.0, bandHeight].forEach((y) => {
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.48, 0.02, 10, 96), spokeMat);
    edge.rotation.x = Math.PI / 2;
    edge.position.y = y;
    world.add(edge);
  });

  // 4. 宫位数字
  for (let n = 1; n <= 12; n++) {
    const a = ((n - 1) / 12) * Math.PI * 2 + Math.PI / 12;
    const sp = textSprite(String(n), '#c8ab72', 0.135);
    sp.position.set(Math.sin(a) * 2.15, 0.06, Math.cos(a) * 2.15);
    world.add(sp);
  }

  // 5. 四轴 MC / IC / ASC / DSC
  [['MC', 0, -2.74], ['IC', 0, 2.74], ['ASC', -2.74, 0], ['DSC', 2.74, 0]].forEach(([label, x, z]) => {
    const sp = textSprite(label, '#e6cc96', 0.2, 0.52);
    sp.position.set(x, 0.28, z);
    world.add(sp);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.2), spokeMat);
    tick.position.set(x * 0.9, 0.04, z * 0.9);
    if (x !== 0) tick.rotation.y = Math.PI / 2;
    world.add(tick);
  });

  // 6. 中央精密浑天仪核心（取代原先被盘面生硬裁切的白雾光晕）
  const armillary = new THREE.Group();
  armillary.position.y = 0.42;
  world.add(armillary);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 36, 26),
    new THREE.MeshStandardMaterial({
      color: 0x263566,
      emissive: 0x1a2652,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.55,
    })
  );
  armillary.add(core);

  const gimbalA = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.009, 10, 72), spokeMat);
  const gimbalB = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.008, 10, 72), spokeMat);
  gimbalB.rotation.x = Math.PI / 2.6;
  const gimbalC = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.006, 8, 72),
    new THREE.MeshBasicMaterial({ color: 0x9fb8e8, transparent: true, opacity: 0.45 })
  );
  gimbalC.rotation.y = Math.PI / 3;
  armillary.add(gimbalA, gimbalB, gimbalC);

  // 7. 十大星曜（真实落座角度 + 隐形点击热区 + 点选高亮环）
  const markerPos = {};
  const pickables = [];
  const planetList = data.planets || [];

  planetList.forEach((p, idx) => {
    const a = -((p.absDegree || 0) - 90) * Math.PI / 180;
    // 轻微错开径向轨道，避免合相行星互相叠死
    const orbitR = 1.56 + (idx % 3) * 0.09;
    const x = Math.sin(a) * orbitR;
    const z = Math.cos(a) * orbitR;
    const color = PCOLORS[p.key] || GOLD;
    const tex = planetTexture(color, p.key === 'Jupiter' || p.key === 'Saturn');
    const radius = p.key === 'Sun' ? 0.145 : p.key === 'Moon' ? 0.115 : 0.102;

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 28, 20),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(color),
        emissiveIntensity: p.key === 'Sun' ? 0.55 : 0.2,
        roughness: 0.48,
        metalness: 0.12,
      })
    );
    orb.position.set(x, 0.16, z);
    orb.userData = {
      planet: p,
      bobSeed: idx * 0.85,
      baseY: 0.16,
      angle: a,
      baseEmissive: p.key === 'Sun' ? 0.55 : 0.2,
    };
    world.add(orb);
    markerPos[p.key] = orb;

    // 隐形扩大点击热区，触屏轻松点中
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.userData = { planetKey: p.key, planet: p };
    orb.add(hitSphere);
    pickables.push(hitSphere);

    // 细垂直落点针（连接星体与黄道盘面）
    const pinGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x, 0.03, z),
      new THREE.Vector3(x, 0.15, z),
    ]);
    world.add(new THREE.Line(pinGeo, new THREE.LineBasicMaterial({ color: 0xd6b472, transparent: true, opacity: 0.35 })));

    if (p.key === 'Saturn') {
      const sr = new THREE.Mesh(
        new THREE.TorusGeometry(0.175, 0.015, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0xdcc79c, transparent: true, opacity: 0.78 })
      );
      sr.rotation.x = Math.PI / 2.3;
      orb.add(sr);
    }
    if (p.key === 'Sun') {
      const sunHalo = sprite(glowSpriteTexture('#f5d592'), 0.62, 0.55);
      orb.add(sunHalo);
    }

    const glyph = textSprite(PLANET_GLYPHS[p.key] || '✦', '#ecd29e', 0.165);
    glyph.position.set(x * 1.07, 0.41, z * 1.07);
    world.add(glyph);
  });

  // 选中星曜的金色指示环
  const selectionRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.012, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xf6dfaa, transparent: true, opacity: 0.92 })
  );
  selectionRing.rotation.x = Math.PI / 2;
  selectionRing.visible = false;
  world.add(selectionRing);

  // 8. 相位连线（保留引用，点选星曜时突出相关相位）
  const aspectLines = [];
  (data.aspects || []).forEach((asp) => {
    const k1 = asp.p1?.key;
    const k2 = asp.p2?.key;
    const A = markerPos[k1];
    const B = markerPos[k2];
    if (!A || !B) return;
    const seg = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(A.position.x, 0.055, A.position.z),
      new THREE.Vector3(B.position.x, 0.055, B.position.z),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(asp.color || GOLD),
      transparent: true,
      opacity: 0.5,
    });
    const line = new THREE.Line(seg, mat);
    world.add(line);
    aspectLines.push({ line, mat, k1, k2, asp });
  });

  scene.add(starField(THREE, 420, 12));

  // 克制 Bloom（仅硬件 WebGL 启用）
  let composer = null;
  if (!softwareGl && ADDONS?.EffectComposer) {
    const { EffectComposer, RenderPass, UnrealBloomPass } = ADDONS;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.22,
      0.42,
      0.86
    );
    composer.addPass(bloom);
  }

  let selectedKey = null;
  function selectPlanet(key) {
    selectedKey = key && markerPos[key] ? key : null;
    Object.entries(markerPos).forEach(([k, orb]) => {
      const isSel = k === selectedKey;
      orb.material.emissiveIntensity = isSel ? 0.9 : orb.userData.baseEmissive;
      orb.scale.setScalar(isSel ? 1.24 : 1);
    });
    if (selectedKey && markerPos[selectedKey]) {
      const targetOrb = markerPos[selectedKey];
      selectionRing.position.set(targetOrb.position.x, targetOrb.position.y, targetOrb.position.z);
      selectionRing.visible = true;
    } else {
      selectionRing.visible = false;
    }
    aspectLines.forEach(({ mat, k1, k2 }) => {
      if (!selectedKey) {
        mat.opacity = 0.5;
      } else if (k1 === selectedKey || k2 === selectedKey) {
        mat.opacity = 0.94;
      } else {
        mat.opacity = 0.14;
      }
    });
    const planet = selectedKey ? markerPos[selectedKey].userData.planet : null;
    const related = selectedKey
      ? aspectLines.filter(({ k1, k2 }) => k1 === selectedKey || k2 === selectedKey).map((x) => x.asp)
      : [];
    window.dispatchEvent(new CustomEvent('tj:astro-planet-select', {
      detail: { key: selectedKey, planet, aspects: related },
    }));
  }

  const anim = (t) => {
    gimbalA.rotation.y = t * 0.00042;
    gimbalA.rotation.x = Math.sin(t * 0.0003) * 0.25;
    gimbalB.rotation.z = -t * 0.00035;
    gimbalC.rotation.y = -t * 0.00024;
    planetList.forEach((p) => {
      const orb = markerPos[p.key];
      if (!orb) return;
      orb.position.y = orb.userData.baseY + Math.sin(t * 0.001 + orb.userData.bobSeed) * 0.022;
      if (selectedKey === p.key) {
        selectionRing.position.set(orb.position.x, orb.position.y, orb.position.z);
        selectionRing.rotation.z = t * 0.0012;
      }
    });
  };

  return {
    renderer,
    scene,
    camera,
    anim,
    mats: {},
    accent: '#d6b472',
    stage,
    composer,
    pickables,
    selectPlanet,
  };
}

/* ============================================================
   场景 2：horo 星座运程 · 黄道天球
   ============================================================ */
function buildHoro(THREE, container) {
  const { accent, stage } = themeColors();
  const text = '#edf2fa';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(stage);
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  const accentLight = baseLights(THREE, scene, accent);

  const g = new THREE.Group();
  scene.add(g);

  const outerRing = ring(THREE, 2.38, 0.016, accent, 0.72);
  const outerRing2 = ring(THREE, 2.52, 0.006, 0xffffff, 0.16);
  g.add(outerRing, outerRing2);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = sprite(glyphTexture(ZODIAC[i], text), 0.3, 0.92);
    sp.position.set(Math.cos(a) * 2.38, 0, Math.sin(a) * 2.38);
    g.add(sp);
  }

  const sunMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accent),
    emissive: new THREE.Color(accent),
    emissiveIntensity: 1.35,
    roughness: 0.36,
    metalness: 0.18,
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 20), sunMat);
  g.add(sun);

  const orbs = [];
  const GLYPHS = ['☽', '☿', '♀', '♂', '♃', '♄', '♅', '♆', '♇'];
  for (let i = 0; i < GLYPHS.length; i++) {
    const r = 0.88 + i * 0.165;
    const orbit = ring(THREE, r, 0.005, 0xffffff, 0.14);
    orbit.rotation.x = Math.PI / 2 + Math.sin(i * 1.7) * 0.14;
    orbit.rotation.z = Math.cos(i * 2.1) * 0.1;
    g.add(orbit);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 18, 12),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(accent),
        emissive: new THREE.Color(accent),
        emissiveIntensity: 0.85,
        roughness: 0.45,
        metalness: 0.1,
      })
    );
    orb.userData = {
      r,
      speed: 0.2 + i * 0.048,
      phase: i * 1.3,
      tiltX: orbit.rotation.x - Math.PI / 2,
    };
    const glyph = sprite(glyphTexture(GLYPHS[i], text), 0.18, 0.82);
    glyph.position.y = 0.14;
    orb.add(glyph);
    g.add(orb);
    orbs.push(orb);
  }

  scene.add(starField(THREE, 320, 11));

  const anim = (t) => {
    g.rotation.y = t * 0.00009;
    orbs.forEach((o) => {
      const u = t * 0.00032 * o.userData.speed + o.userData.phase;
      const x = Math.cos(u) * o.userData.r;
      const z = Math.sin(u) * o.userData.r;
      const y = Math.sin(u) * Math.tan(o.userData.tiltX) * o.userData.r * 0.4;
      o.position.set(x, y, z);
    });
    sun.scale.setScalar(1 + Math.sin(t * 0.0018) * 0.04);
  };

  return {
    renderer,
    scene,
    camera,
    anim,
    mats: { accent: [outerRing.material, sunMat, ...orbs.map((o) => o.material)] },
    accent,
    stage,
    accentLight,
  };
}

/* ============================================================
   场景 3：num 生命灵数矩阵 · 粒子灵数图腾
   ============================================================ */
function canv(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function numberCubeTex(n, accentHex) {
  const s = 256;
  const c = canv(s, s);
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,26,0.94)';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = accentHex || 'rgba(224,196,132,0.75)';
  g.lineWidth = 6;
  g.strokeRect(12, 12, s - 24, s - 24);
  g.fillStyle = '#f6e7c5';
  g.font = `700 ${String(n).length > 1 ? 92 : 124}px "Noto Serif SC", Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), s / 2, s / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildNum(THREE, container, data) {
  const { accent, stage } = themeColors();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(stage);
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  baseLights(THREE, scene, accent);

  const CY = 1.08;
  const g = new THREE.Group();
  scene.add(g);

  const haloA = new THREE.Mesh(
    new THREE.TorusGeometry(2.02, 0.008, 8, 160),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.45 })
  );
  haloA.position.y = CY;
  const haloB = new THREE.Mesh(
    new THREE.TorusGeometry(2.28, 0.006, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0x9ab6f2, transparent: true, opacity: 0.25 })
  );
  haloB.position.y = CY;
  haloB.rotation.x = 0.5;
  g.add(haloA, haloB);

  const cubes = [];
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33].forEach((n, i) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.MeshBasicMaterial({ map: numberCubeTex(n, accent), transparent: true, opacity: 0.9 })
    );
    g.add(m);
    cubes.push({
      m,
      r: 1.92 + (i % 4) * 0.28,
      y: Math.sin(i * 2.1) * 0.56,
      a: i * 0.55,
      sp: 0.14 + Math.random() * 0.16,
      rx: 0.25 + Math.random() * 0.55,
      ry: 0.25 + Math.random() * 0.55,
      ph: i * 1.3,
    });
  });

  const starMap = glowSpriteTexture('#ffffff');
  scene.add(starField(THREE, 280, 12));

  let numCloud = null;
  let numTargets = null;
  function setNumNumber(n) {
    const str = String(n);
    const cw = str.length > 1 ? 340 : 220;
    const ch = 280;
    const c = canv(cw, ch);
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.font = '700 204px Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(str, cw / 2, ch / 2 + 8);
    const img = x.getImageData(0, 0, cw, ch).data;
    const step = 3;
    let pts = [];
    for (let py = 0; py < ch; py += step) {
      for (let px = 0; px < cw; px += step) {
        if (img[(py * cw + px) * 4 + 3] > 128) pts.push([px, py]);
      }
    }
    if (pts.length > 3600) {
      const nth = Math.ceil(pts.length / 3600);
      const f = [];
      for (let i = 0; i < pts.length; i += nth) f.push(pts[i]);
      pts = f;
    }
    const W = str.length > 1 ? 4.4 : 3.1;
    const targets = new Float32Array(pts.length * 3);
    const starts = new Float32Array(pts.length * 3);
    const col = new Float32Array(pts.length * 3);
    const cc2 = new THREE.Color();
    const accentCol = new THREE.Color(accent);
    for (let k = 0; k < pts.length; k++) {
      targets[k * 3] = (pts[k][0] / cw - 0.5) * W;
      targets[k * 3 + 1] = CY + (0.5 - pts[k][1] / ch) * 3.15;
      targets[k * 3 + 2] = (Math.random() - 0.5) * 0.16;
      const r = 4.8 + Math.random() * 3.2;
      const th2 = Math.random() * Math.PI * 2;
      const ph2 = Math.acos(2 * Math.random() - 1);
      starts[k * 3] = r * Math.sin(ph2) * Math.cos(th2);
      starts[k * 3 + 1] = CY + r * Math.cos(ph2);
      starts[k * 3 + 2] = r * Math.sin(ph2) * Math.sin(th2);
      cc2.set(0xf8e7c2).lerp(accentCol, Math.min(1, Math.max(0, (pts[k][1] / ch) * 1.1)));
      col[k * 3] = cc2.r;
      col[k * 3 + 1] = cc2.g;
      col[k * 3 + 2] = cc2.b;
    }
    if (numCloud) {
      numCloud.geometry.dispose();
      g.remove(numCloud);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(reducedMotion() ? targets : starts, 3));
    pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    numCloud = new THREE.Points(
      pg,
      new THREE.PointsMaterial({
        size: 0.075,
        map: starMap,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
      })
    );
    g.add(numCloud);
    numTargets = targets;
  }
  setNumNumber(data.lifePath || 1);

  const anim = (t, dt) => {
    const d = Math.min(0.05, dt || 0.016);
    if (numCloud && numTargets) {
      const np = numCloud.geometry.attributes.position.array;
      for (let i = 0; i < np.length; i += 3) {
        np[i] += (numTargets[i] - np[i]) * d * 4.8;
        np[i + 1] += (numTargets[i + 1] - np[i + 1]) * d * 4.8;
        np[i + 2] += (numTargets[i + 2] - np[i + 2]) * d * 4.8;
      }
      numCloud.geometry.attributes.position.needsUpdate = true;
    }
    cubes.forEach((cu) => {
      cu.a += d * cu.sp;
      cu.m.position.set(
        Math.cos(cu.a) * cu.r,
        CY + cu.y + Math.sin(t * 0.0007 + cu.ph) * 0.12,
        Math.sin(cu.a) * cu.r
      );
      cu.m.rotation.x += d * cu.rx;
      cu.m.rotation.y += d * cu.ry;
    });
    haloA.rotation.x = Math.sin(t * 0.0004) * 0.14;
    haloA.rotation.y = Math.cos(t * 0.00031) * 0.18;
    haloB.rotation.x = 0.5 + Math.cos(t * 0.00037) * 0.16;
    haloB.rotation.z = Math.sin(t * 0.00029) * 0.2;
  };

  return { renderer, scene, camera, anim, mats: {}, accent, stage };
}

const BUILDERS = { astro: buildAstro, horo: buildHoro, num: buildNum };

/* ---------- 交互：轨道旋转 + 缩放 + 星体点击拾取 ---------- */
function redrawInteraction(s) {
  if (!s) return;
  s._applyOrbit?.();
  if (s.composer) s.composer.render();
  else s.renderer.render(s.scene, s.camera);
}

function attachOrbit(s, container) {
  const o = (s.orbit = Object.assign(
    {
      theta: 0,
      phi: 1.02,
      radius: 5.8,
      target: { x: 0, y: 0, z: 0 },
      minPhi: 0.25,
      maxPhi: 1.35,
      vTheta: 0,
      vPhi: 0,
      autoSpeed: 0,
      dragging: false,
    },
    s.orbitInit || {}
  ));
  o.target = o.target && o.target.isVector3
    ? o.target
    : new THREE.Vector3(o.target.x || 0, o.target.y || 0, o.target.z || 0);

  const raycaster = s.pickables?.length ? new THREE.Raycaster() : null;
  const ndc = raycaster ? new THREE.Vector2() : null;

  let startX = 0;
  let startY = 0;
  let px = 0;
  let py = 0;
  let moved = 0;

  const onDown = (e) => {
    if (e.target.closest?.('button')) return;
    if (STATE.activeKey !== Object.keys(built).find((k) => built[k] === s)) return;
    o.dragging = true;
    startX = px = e.clientX;
    startY = py = e.clientY;
    moved = 0;
    o.vTheta = 0;
    o.vPhi = 0;
    container.classList.add('grabbing');
    try { container.setPointerCapture(e.pointerId); } catch {}
  };

  const onMove = (e) => {
    if (!o.dragging) return;
    const dx = e.clientX - px;
    const dy = e.clientY - py;
    px = e.clientX;
    py = e.clientY;
    moved += Math.hypot(dx, dy);
    o.theta -= dx * 0.0042;
    o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi - dy * 0.003));
    o.vTheta = -dx * 0.0042 * 0.45;
    o.vPhi = -dy * 0.003 * 0.45;
    if (reducedMotion()) redrawInteraction(s);
  };

  const onUp = (e) => {
    const wasDragging = o.dragging;
    o.dragging = false;
    container.classList.remove('grabbing');
    // 轻触未拖动 → 射线拾取行星
    if (wasDragging && moved < 7 && raycaster && s.pickables?.length && e.type === 'pointerup') {
      const rect = s.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, s.camera);
        const hits = raycaster.intersectObjects(s.pickables, false);
        if (hits.length > 0) {
          const hitKey = hits[0].object?.userData?.planetKey || null;
          s.selectPlanet?.(hitKey);
        } else {
          s.selectPlanet?.(null);
        }
        if (reducedMotion()) redrawInteraction(s);
      }
    }
  };

  const onWheel = (e) => {
    if (STATE.activeKey !== Object.keys(built).find((k) => built[k] === s)) return;
    e.preventDefault();
    o.radius = Math.max(3.8, Math.min(9.2, o.radius + e.deltaY * 0.003));
    if (reducedMotion()) redrawInteraction(s);
  };

  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);
  container.addEventListener('pointerleave', onUp);
  container.addEventListener('wheel', onWheel, { passive: false });

  s._applyOrbit = () => {
    s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
    s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  };
  s._applyOrbit();
}

if (typeof window !== 'undefined') window._w3d = { built, STATE };

/* ---------- 生命周期 ---------- */
const motionQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
function reducedMotion() {
  return !!motionQuery?.matches;
}

async function ensure(key) {
  const current = document.getElementById(CONTAINER_IDS[key]);
  if (built[key] && built[key].container === current && current?.isConnected) return built[key];
  if (built[key]) dispose(key);
  if (!THREE || !ADDONS) {
    if (!threeLoading) {
      threeLoading = Promise.all([
        import('./three-runtime.js'),
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/environments/RoomEnvironment.js'),
      ])
        .then(([three, composer, pass, bloom, environment]) => {
          THREE = three;
          ADDONS = {
            EffectComposer: composer.EffectComposer,
            RenderPass: pass.RenderPass,
            UnrealBloomPass: bloom.UnrealBloomPass,
            RoomEnvironment: environment.RoomEnvironment,
          };
        })
        .catch((error) => {
          threeLoading = null;
          throw error;
        });
    }
    await threeLoading;
  }
  if (
    STATE.activeKey !== key ||
    document.hidden ||
    !document.body.classList.contains('report-active') ||
    document.body.classList.contains('wen-page')
  ) {
    return null;
  }
  const container = document.getElementById(CONTAINER_IDS[key]);
  if (built[key] && built[key].container === container && container?.isConnected) return built[key];
  if (built[key]) dispose(key);
  if (!container || !container.offsetWidth) return null;

  const data = (window.__w3dData || {})[key] || {};
  const s = BUILDERS[key](THREE, container, data);
  s.container = container;
  s.orbitInit = computeOrbitInit(key, container);
  attachOrbit(s, container);
  container.querySelector('.w3d-loading')?.remove();

  if (typeof ResizeObserver !== 'undefined') {
    let lastW = container.clientWidth;
    let lastH = container.clientHeight;
    s._ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h || (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2)) return;
      lastW = w;
      lastH = h;
      s.renderer.setSize(w, h);
      s.camera.aspect = w / h;
      s.camera.updateProjectionMatrix();
      if (s.composer) s.composer.setSize(w, h);
      redrawInteraction(s);
    });
    s._ro.observe(container);
  }
  built[key] = Object.assign(s, { container, raf: 0 });
  return built[key];
}

function tick(key, t) {
  const s = built[key];
  if (!s || !s.orbit || STATE.activeKey !== key) return;
  s.frames = (s.frames || 0) + 1;
  const o = s.orbit;
  const now = performance.now();
  const dt = Math.min(50, now - (s._lastT || now));
  s._lastT = now;
  if (!o.dragging) {
    if (Math.abs(o.vTheta) > 0.00002 || Math.abs(o.vPhi) > 0.00002) {
      o.theta += o.vTheta * dt;
      o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi + o.vPhi * dt));
      o.vTheta *= 0.93;
      o.vPhi *= 0.93;
    } else if (o.autoSpeed) {
      o.theta += o.autoSpeed * dt;
    }
  }
  s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
  s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  s.anim(t, dt / 1000);
  if (s.composer) s.composer.render();
  else s.renderer.render(s.scene, s.camera);
  s.raf = requestAnimationFrame((tt) => tick(key, tt));
}

function start(key) {
  const s = built[key];
  if (!s || s.raf) return;
  if (reducedMotion()) {
    s.anim(1000, 0.016);
    redrawInteraction(s);
    return;
  }
  s.frames = 0;
  s._lastT = performance.now();
  s.anim(800, 0.016);
  redrawInteraction(s);
  s.raf = requestAnimationFrame((tt) => tick(key, tt));
  s.fallbackTimer = setTimeout(() => {
    s.fallbackTimer = 0;
    if (built[key] !== s || !s.raf) return;
    if (s.frames < 2 && STATE.activeKey === key && !document.hidden) {
      stop(key);
      const s2 = built[key];
      if (!s2) return;
      s2.raf = 1;
      s2.timer = setInterval(() => {
        if (STATE.activeKey !== key) {
          stop(key);
          return;
        }
        s2.anim(performance.now(), 0.033);
        if (s2.composer) s2.composer.render();
        else s2.renderer.render(s2.scene, s2.camera);
        s2.frames++;
      }, 33);
    }
  }, 600);
}

function stop(key) {
  const s = built[key];
  if (!s) return;
  if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }
  if (s.timer) { clearInterval(s.timer); s.timer = 0; }
  if (s.fallbackTimer) { clearTimeout(s.fallbackTimer); s.fallbackTimer = 0; }
  s.frames = 0;
}

motionQuery?.addEventListener?.('change', () => {
  const key = STATE.activeKey;
  if (!key || !built[key] || STATE.disposed) return;
  stop(key);
  start(key);
});

function dispose(key) {
  stop(key);
  const s = built[key];
  if (!s) return;
  s._ro?.disconnect();
  s.renderer.dispose();
  s.container.querySelector('canvas')?.remove();
  delete built[key];
}

function disposeAll() {
  Object.keys(built).forEach(dispose);
}

function syncTraitAccent(scene) {
  if (!scene) return;
  const { accent, stage } = themeColors();
  if (scene.stage !== stage) {
    scene.scene.background?.set(stage);
    scene.stage = stage;
  }
  if (!scene.mats?.accent || scene.accent === accent) return;
  scene.mats.accent.forEach((material) => {
    material.color?.set(accent);
    material.emissive?.set(accent);
  });
  scene.accentLight?.color.set(accent);
  scene.accent = accent;
}

export function syncWestern3D() {
  if (syncQueued) return;
  syncQueued = true;
  setTimeout(async () => {
    syncQueued = false;
    if (STATE.disposed) return;
    const astroActive = document.getElementById('s-astro')?.classList.contains('active');
    const key =
      !document.hidden &&
      document.body.classList.contains('report-active') &&
      !document.body.classList.contains('wen-page') &&
      astroActive
        ? activeKey()
        : null;
    STATE.activeKey = key;
    Object.values(KEYS).forEach((sceneKey) => {
      if (sceneKey !== key) stop(sceneKey);
    });
    if (!key) return;
    try {
      const s = await ensure(key);
      if (
        s &&
        !STATE.disposed &&
        STATE.activeKey === key &&
        !document.hidden &&
        document.body.classList.contains('report-active') &&
        s.container.isConnected
      ) {
        const cw = s.container.clientWidth;
        const ch = s.container.clientHeight;
        if (cw > 0 && ch > 0) {
          s.renderer.setSize(cw, ch);
          s.camera.aspect = cw / ch;
          s.camera.updateProjectionMatrix();
          if (s.composer) s.composer.setSize(cw, ch);
        }
        syncTraitAccent(s);
        start(key);
        redrawInteraction(s);
      }
    } catch (e) {
      console.warn('[western3d]', e);
      const ld = document.querySelector(`#${CONTAINER_IDS[key]} .w3d-loading`);
      if (ld) {
        const modulesMissing = !THREE || !ADDONS;
        ld.textContent = modulesMissing
          ? navigator.onLine === false
            ? '离线时无法加载星象画面，联网后刷新重试'
            : '星象画面加载失败，请检查网络后刷新重试'
          : '当前设备暂不支持 3D 渲染';
      }
    }
  }, 90);
}

function resetSceneView(key) {
  const s = built[key];
  if (!s || !s.orbit) return;
  const def = computeOrbitInit(key, s.container);
  Object.assign(s.orbit, {
    theta: def.theta,
    phi: def.phi,
    radius: def.radius,
    target: new THREE.Vector3(def.target.x || 0, def.target.y || 0, def.target.z || 0),
    vTheta: 0,
    vPhi: 0,
  });
  s.selectPlanet?.(null);
  redrawInteraction(s);
}

function selectAstroPlanet(planetKey) {
  const s = built.astro;
  if (!s || typeof s.selectPlanet !== 'function') return;
  s.selectPlanet(planetKey || null);
  if (reducedMotion()) redrawInteraction(s);
}

if (typeof window !== 'undefined') {
  window._w3dReset = resetSceneView;
  window._w3dSelectPlanet = selectAstroPlanet;
}

export function disposeWestern3D() {
  STATE.disposed = true;
  disposeAll();
}

export function initWestern3D() {
  const resync = () => {
    if (
      document.hidden ||
      !document.body.classList.contains('report-active') ||
      document.body.classList.contains('wen-page') ||
      !document.getElementById('s-astro')?.classList.contains('active')
    ) {
      STATE.activeKey = null;
      Object.values(KEYS).forEach(stop);
    }
    syncWestern3D();
  };
  document.addEventListener('visibilitychange', resync);

  document.addEventListener(
    'click',
    (e) => {
      if (
        e.target.closest?.('.tab-item') ||
        e.target.closest?.('.astro-tab') ||
        e.target.closest?.('.astro-mode-group .mode-top-switch') ||
        e.target.closest?.('.wastro-tab, .whoro-tab, .wnum-tab') ||
        e.target.closest?.('#s-astro .qr-act')
      ) {
        syncWestern3D();
      }
    },
    true
  );
  window.addEventListener('tj:astro-tab', () => syncWestern3D());

  new MutationObserver(resync).observe(document.body, {
    attributes: true,
    attributeFilter: ['class', 'data-system-mode'],
  });
  new MutationObserver(resync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-home-theme', 'style'],
  });

  const p2 = document.getElementById('p2Inner');
  if (p2) new MutationObserver(resync).observe(p2, { childList: true });
  else {
    let tries = 0;
    const t = setInterval(() => {
      const el = document.getElementById('p2Inner');
      if (el) {
        clearInterval(t);
        new MutationObserver(resync).observe(el, { childList: true });
      } else if (++tries > 40) {
        clearInterval(t);
      }
    }, 500);
  }

  if (document.body.classList.contains('report-active')) resync();
}
