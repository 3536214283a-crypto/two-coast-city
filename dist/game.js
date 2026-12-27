/* =========================================================
   SLOYAT CITY · 斯洛亚特市 — 开放世界动作游戏 主程序
   金湾港 × 霜鸦城 · 银镜海峡 · 双主角
   Three.js r149 (UMD) · 手机触控 / 平板横屏 / 电脑键鼠
   ========================================================= */
(function () {
'use strict';
var T = window.THREE;
if (!T) { var lt = document.getElementById('loading-text'); if (lt) lt.textContent = '加载 three.js 失败'; return; }

/* ---------------- 工具 ---------------- */
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
var TAU = Math.PI * 2;
function angDiff(a, b) { return ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; }
function angLerp(a, b, t) { return a + angDiff(a, b) * t; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var srand = mulberry32(20491226);
function sr(a, b) { return a + srand() * (b - a); }

var IS_TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
document.body.classList.toggle('touch', !!IS_TOUCH);

/* ---------------- 世界常量 ---------------- */
var PITCH = 52, ROAD = 16, WORLD_LIM = 400, GROUND_Y = 0.1;
var ROADS = [-390, -338, -286, -234, -182, -130, -78, -26, 26, 78, 130, 182, 234, 286, 338, 390];
var ROAD_NAMES_X = ['西境大道','霜鸦西街','银镜西街','白鸥西街','赤陶西街','金湾大桥','金湾西街','星港西街','星港东街','夜汐西街','白鸥大桥','白鸥东街','黑锚西街','苔原西街','潮声街','东境大道'];
var ROAD_NAMES_Z = ['北境大道','松脂街','银镜北街','白鸥北街','赤陶大道','金湾大道','北岸街','北岸大道','南岸大道','星港街','夜汐大道','白鸥南街','黑锚大道','苔原街','潮声大道','南境大道'];
var BLOCKS = [-364, -312, -260, -208, -156, -104, -52, 0, 52, 104, 156, 208, 260, 312, 364];
var SEA_HALF = 26, BRIDGE_X = 130, BRIDGE_HALF = 9.6;
var BRIDGES = [-338, -234, -130, -26, 26, 130, 234, 338];
var PLAZA = { x: 0, z: -104 };
var PLAYER_START = { x: 0, z: -96 };
var PARK_COORDS = { '-208,-104':1, '-104,-208':1, '104,-208':1, '156,52':1, '-208,52':1, '52,156':1, '-104,208':1, '260,-52':1, '-260,104':1 };
var NEON = [0x00f0ff, 0xff2d95, 0xffe14a, 0x39ff88, 0x8b5cff, 0xff7a2f];
function isBridgeX(x) { for (var b = 0; b < BRIDGES.length; b++) if (Math.abs(x - BRIDGES[b]) <= BRIDGE_HALF) return true; return false; }
function inSea(x, z) { return Math.abs(z) < SEA_HALF && !isBridgeX(x); }
function landZ(a, b) { var z = sr(a, b); if (z > -SEA_HALF - 8 && z < SEA_HALF + 8) z += z >= 0 ? (SEA_HALF + 8 - z) : -(SEA_HALF + 8 + z); return z; }
function landRoad() { var r; do { r = ROADS[2 + Math.floor(srand() * 12)]; } while (Math.abs(ROADS[r]) > 0 && Math.abs(ROADS[r]) <= SEA_HALF); return r; }

/* ---------------- 渲染器 / 场景 ---------------- */
var canvas = $('game');
var renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' });
} catch (err) {
  var lt2 = $('loading-text'); if (lt2) lt2.textContent = '此设备不支持 WebGL，无法运行游戏';
  return;
}
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.enabled = true;

var scene = new T.Scene();
scene.background = makeSkyTexture();
scene.fog = new T.FogExp2(0x14103a, 0.0020);

// 环境反射贴图（给金属车漆 / 玻璃 / 潮湿路面用）
var envTex = null;
if (!(/[?&]noenv=1/.test(location.search))) try {
  var pmrem = new T.PMREMGenerator(renderer);
  var envScene = new T.Scene();
  envScene.background = makeSkyTexture();
  var envGlow1 = new T.Mesh(new T.SphereGeometry(30, 16, 12), new T.MeshBasicMaterial({ color: 0xff5aa0 }));
  envGlow1.position.set(-50, 20, -40); envScene.add(envGlow1);
  var envGlow2 = new T.Mesh(new T.SphereGeometry(24, 16, 12), new T.MeshBasicMaterial({ color: 0x35e0ff }));
  envGlow2.position.set(45, 26, 30); envScene.add(envGlow2);
  var envGlow3 = new T.Mesh(new T.SphereGeometry(18, 16, 12), new T.MeshBasicMaterial({ color: 0xffc27a }));
  envGlow3.position.set(10, 55, 10); envScene.add(envGlow3);
  envTex = pmrem.fromScene(envScene, 0.03).texture;
  scene.environment = envTex;
  pmrem.dispose();
} catch (e) { envTex = null; }

var camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 9, 30);
scene.add(camera);

function makeSkyTexture() {
  var c = document.createElement('canvas'); c.width = 64; c.height = 512;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0.0, '#02030b');
  gr.addColorStop(0.28, '#070b26');
  gr.addColorStop(0.5, '#171043');
  gr.addColorStop(0.68, '#3a1959');
  gr.addColorStop(0.8, '#7b2963');
  gr.addColorStop(0.87, '#c94a72');
  gr.addColorStop(0.92, '#41204f');
  gr.addColorStop(1.0, '#090b1c');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  return tex;
}
function makeRadialTex() {
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var g = c.getContext('2d');
  var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0.0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.2)');
  gr.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
var glowTex = makeRadialTex();

/* ---------------- 灯光 ---------------- */
var hemi = new T.HemisphereLight(0x86a8ff, 0x2a1435, 0.55);
scene.add(hemi);
var sun = new T.DirectionalLight(0xffc6de, 1.55);
sun.position.set(42, 70, 30);
sun.castShadow = true;
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 2.4;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
scene.add(sun.target);
var rim = new T.DirectionalLight(0x00dcff, 0.9);
rim.position.set(-80, 40, -60);
scene.add(rim);
var plazaLight = new T.PointLight(0x00e5ff, 1.5, 60, 1.8);
plazaLight.position.set(0, 8, 0);
scene.add(plazaLight);
var headLight = new T.SpotLight(0xfff0d6, 2.4, 60, 0.55, 0.6, 1.3);
headLight.visible = false;
scene.add(headLight);
scene.add(headLight.target);

/* ---------------- 天空 / 星点 / 水面 / 雨 ---------------- */
(function () {
  var N = 500, pos = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) {
    var a = sr(0, TAU), el = sr(0.12, 1.35), r = 620;
    pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
    pos[i * 3 + 1] = Math.sin(el) * r + 20;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  var mat = new T.PointsMaterial({ color: 0xcfe4ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
  var stars = new T.Points(geo, mat);
  stars.frustumCulled = false;
  scene.add(stars);
  var moon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffd8ec, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  moon.scale.set(130, 130, 1);
  moon.position.set(-260, 230, -520);
  scene.add(moon);
  var moonCore = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  moonCore.scale.set(34, 34, 1);
  moonCore.position.copy(moon.position);
  scene.add(moonCore);
})();

var waterMat = new T.ShaderMaterial({
  fog: true,
  uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uTime: { value: 0 } }]),
  vertexShader: [
    'varying vec2 vUv;',
    '#include <fog_pars_vertex>',
    'void main(){',
    '  vUv = uv;',
    '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
    '  gl_Position = projectionMatrix * mvPosition;',
    '  #include <fog_vertex>',
    '}'
  ].join('\n'),
  fragmentShader: [
    'uniform float uTime; varying vec2 vUv;',
    '#include <fog_pars_fragment>',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }',
    'void main(){',
    '  vec2 p = vUv * vec2(180.0, 90.0);',
    '  float w1 = noise(p * 0.25 + vec2(uTime * 0.35, uTime * 0.12));',
    '  float w2 = noise(p * 0.7 - vec2(uTime * 0.22, uTime * 0.3));',
    '  float glow = smoothstep(0.55, 0.95, w1 * 0.65 + w2 * 0.5);',
    '  vec3 deep = vec3(0.008, 0.03, 0.08);',
    '  vec3 cyan = vec3(0.0, 0.42, 0.55);',
    '  vec3 pink = vec3(0.85, 0.12, 0.5);',
    '  vec3 col = mix(deep, cyan, glow * 0.8);',
    '  col += pink * smoothstep(0.82, 1.0, w2) * 0.55;',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '  #include <fog_fragment>',
    '}'
  ].join('\n')
});
var water = new T.Mesh(new T.PlaneGeometry(3200, 3200, 1, 1), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.y = -2.4;
scene.add(water);

/* 雨 */
var rain = null;
(function () {
  var N = 520, pos = new Float32Array(N * 6);
  for (var i = 0; i < N; i++) {
    var x = rand(-28, 28), y = rand(0, 30), z = rand(-28, 28);
    pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
    pos[i * 6 + 3] = x + 0.06; pos[i * 6 + 4] = y - 1.1; pos[i * 6 + 5] = z;
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  var mat = new T.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28, depthWrite: false });
  rain = new T.LineSegments(geo, mat);
  rain.frustumCulled = false;
  scene.add(rain);
})();
function updateRain(dt) {
  if (!rain) return;
  rain.visible = quality !== 'low';
  if (!rain.visible) return;
  var attr = rain.geometry.attributes.position;
  var arr = attr.array;
  rain.position.set(camera.position.x, 0, camera.position.z);
  for (var i = 0; i < arr.length; i += 6) {
    arr[i + 1] -= 24 * dt; arr[i + 4] -= 24 * dt;
    if (arr[i + 1] < 0) {
      var nx = rand(-28, 28), nz = rand(-28, 28);
      var ny = rand(22, 32);
      arr[i] = nx; arr[i + 1] = ny; arr[i + 2] = nz;
      arr[i + 3] = nx + 0.06; arr[i + 4] = ny - 1.1; arr[i + 5] = nz;
    }
  }
  attr.needsUpdate = true;
}

/* ---------------- 城市地面 / 道路 / 街区 ---------------- */
var buildingRects = [];
var buildingMeshes = [];
var shootables = [];

function makeAsphaltTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 512;
  var g = c.getContext('2d');
  g.fillStyle = '#141824'; g.fillRect(0, 0, 512, 512);
  for (var i = 0; i < 5000; i++) {
    var v = 18 + Math.floor(srand() * 30);
    g.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 16) + ',' + (0.3 + srand() * 0.4) + ')';
    g.fillRect(srand() * 512, srand() * 512, 1 + srand() * 2, 1 + srand() * 2);
  }
  for (var k = 0; k < 26; k++) {
    g.strokeStyle = 'rgba(8,10,18,0.55)'; g.lineWidth = 1 + srand() * 1.4;
    g.beginPath();
    var x0 = srand() * 512, y0 = srand() * 512;
    g.moveTo(x0, y0);
    g.lineTo(x0 + (srand() - 0.5) * 90, y0 + (srand() - 0.5) * 90);
    g.stroke();
  }
  for (var b2 = 0; b2 < 14; b2++) {
    g.fillStyle = 'rgba(30,36,58,' + (0.25 + srand() * 0.2) + ')';
    g.beginPath(); g.ellipse(srand() * 512, srand() * 512, 14 + srand() * 30, 8 + srand() * 14, srand() * 3, 0, Math.PI * 2); g.fill();
  }
  var tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(26, 26);
  tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}
function makePavingTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#252c42'; g.fillRect(0, 0, 256, 256);
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      var v = 34 + Math.floor(srand() * 14);
      g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 22) + ')';
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      g.fillStyle = 'rgba(255,255,255,0.04)';
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 3);
    }
  }
  g.strokeStyle = '#111524'; g.lineWidth = 4;
  for (var i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
  }
  var tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}
var roadTex = makeAsphaltTexture();
roadTex.repeat.set(53, 25);
var roadMat = new T.MeshStandardMaterial({ map: roadTex, color: 0xd6ddff, roughness: 0.32, metalness: 0.32, envMapIntensity: 1.0 });
function makeRoadSlab(z0, z1) {
  var rp = new T.Mesh(new T.PlaneGeometry(WORLD_LIM * 2 + 80, z1 - z0), roadMat);
  rp.rotation.x = -Math.PI / 2;
  rp.position.set(0, 0.02, (z0 + z1) / 2);
  rp.receiveShadow = true;
  scene.add(rp);
  shootables.push(rp);
}
makeRoadSlab(-WORLD_LIM - 40, -SEA_HALF);
makeRoadSlab(SEA_HALF, WORLD_LIM + 40);

var slabGeo = new T.BoxGeometry(36, 0.12, 36);
var pavingTex = makePavingTexture();
pavingTex.repeat.set(5, 5);
var slabMat = new T.MeshStandardMaterial({ map: pavingTex, roughness: 0.62, metalness: 0.18, envMapIntensity: 0.55 });
var curbMat = new T.MeshStandardMaterial({ color: 0x3a4870, roughness: 0.5, metalness: 0.4, emissive: 0x0e1830, emissiveIntensity: 0.6 });

function makeWindowTexture(seed) {
  var rand = mulberry32(seed);
  var c = document.createElement('canvas'); c.width = 128; c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#070a14'; g.fillRect(0, 0, 128, 256);
  var cols = 8, rows = 16, cw = 128 / cols, ch = 256 / rows;
  var litColors = ['255,214,140', '140,220,255', '255,150,210', '190,255,220', '255,190,120'];
  for (var r = 0; r < rows; r++) {
    for (var col = 0; col < cols; col++) {
      var lit = rand() > 0.5;
      var x = col * cw + 2, y = r * ch + 2, w = cw - 4, h = ch - 4;
      if (lit) {
        var cc = litColors[Math.floor(rand() * litColors.length)];
        g.fillStyle = 'rgba(' + cc + ',0.95)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillRect(x, y, w, 2);
        if (rand() > 0.6) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + w * 0.45, y, w * 0.1, h); }
      } else {
        g.fillStyle = 'rgba(22,32,60,0.95)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(70,110,170,0.25)';
        g.fillRect(x, y, w, h * 0.4);
      }
      g.strokeStyle = 'rgba(120,160,220,0.22)';
      g.lineWidth = 1;
      g.strokeRect(col * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
    }
  }
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
var baseWindowTex = [makeWindowTexture(11), makeWindowTexture(29), makeWindowTexture(53), makeWindowTexture(77)];
var roofMat = new T.MeshStandardMaterial({ color: 0x141b2b, roughness: 0.82, metalness: 0.3, envMapIntensity: 0.5 });
var winTexCache = {};
var unitBox = new T.BoxGeometry(1, 1, 1);
var BUILDINGS = [];
var BUILDING_NAMES = ['金湾大厦','银镜中心','霜鸦商厦','霓虹公寓','白鸥酒店','赤陶工坊','海汐银行','斯洛亚特百货','苔原泽商务楼','夜汐影城','斯洛亚特时报','黑锚港务','海晶设计所','潮声律所','星港公寓','雾港咖啡楼'];
var doorSignCache = {};
function makeDoorSign(text) {
  if (doorSignCache[text]) return doorSignCache[text];
  try {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; var g = cv.getContext('2d');
    g.fillStyle = 'rgba(4,10,20,0.9)'; g.fillRect(0, 0, 512, 96);
    g.strokeStyle = '#3fe6ff'; g.lineWidth = 4; g.strokeRect(4, 4, 504, 88);
    g.fillStyle = '#d8fbff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
    var tx = new T.CanvasTexture(cv); doorSignCache[text] = tx; return tx;
  } catch (e) { return null; }
}

function addBuilding(cx, cz, w, h, d, colorIdx) {
  var base = baseWindowTex[colorIdx % baseWindowTex.length];
  // 每格窗约 1.5m 宽 × 3m 高；整张窗户贴图 8 列 × 16 行，按整数行列缩放，避免半截窗格
  // 侧向面（±x）横向对应进深 d，正面（±z）横向对应面宽 w；屋顶用纯色材质
  var ci = colorIdx % baseWindowTex.length;
  var rows = Math.max(2, Math.round(h / 3));
  var colsX = Math.max(2, Math.round(d / 1.5)), colsZ = Math.max(2, Math.round(w / 1.5));
  function texFor(cols, rr) {
    var key = ci + '|' + cols + '|' + rr;
    var tx = winTexCache[key];
    if (!tx) { tx = base.clone(); tx.needsUpdate = true; tx.repeat.set(cols / 8, rr / 16); winTexCache[key] = tx; }
    return tx;
  }
  function wallMat(tx) { return new T.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.72, roughness: 0.52, metalness: 0.38, envMapIntensity: 0.65 }); }
  var matX = wallMat(texFor(colsX, rows)), matZ = wallMat(texFor(colsZ, rows));
  var mesh = new T.Mesh(unitBox, [matX, matX, roofMat, roofMat, matZ, matZ]);
  mesh.scale.set(w, h, d);
  mesh.position.set(cx, GROUND_Y + h / 2, cz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  buildingMeshes.push(mesh);
  shootables.push(mesh);
  buildingRects.push({ x1: cx - w / 2 - 0.25, x2: cx + w / 2 + 0.25, z1: cz - d / 2 - 0.25, z2: cz + d / 2 + 0.25 });
  // 楼顶霓虹灯带
  if (srand() < 0.62) {
    var col = NEON[Math.floor(srand() * NEON.length)];
    var bar = new T.Mesh(unitBox, new T.MeshBasicMaterial({ color: col }));
    bar.scale.set(w + 0.2, 0.22, 0.22);
    bar.position.set(cx, GROUND_Y + h + 0.12, cz + d / 2);
    scene.add(bar);
  }
  if (h > 28 && srand() < 0.7) {
    var ant = new T.Mesh(new T.CylinderGeometry(0.07, 0.12, 6, 5), new T.MeshBasicMaterial({ color: 0xff2d95 }));
    ant.position.set(cx, GROUND_Y + h + 3, cz);
    scene.add(ant);
  }
  // 霓虹招牌
  if (srand() < 0.45) {
    var sc = NEON[Math.floor(srand() * NEON.length)];
    var sign = new T.Mesh(new T.PlaneGeometry(Math.min(w * 0.7, 8), 1.4), new T.MeshBasicMaterial({ color: sc, side: T.DoubleSide }));
    sign.position.set(cx, GROUND_Y + Math.min(h - 2.2, 4 + srand() * 8), cz + d / 2 + 0.15);
    scene.add(sign);
  }
  // 可进入的大门（每栋楼都有独立大堂）
  (function () {
    var idx = BUILDINGS.length;
    var side = Math.floor(srand() * 4);
    var nx = 0, nz = 0;
    if (side === 0) nz = 1; else if (side === 1) nx = 1; else if (side === 2) nz = -1; else nx = -1;
    var dx = cx + nx * (w / 2 + 0.09), dz = cz + nz * (d / 2 + 0.09);
    var name = BUILDING_NAMES[idx % BUILDING_NAMES.length];
    var fm = new T.MeshStandardMaterial({ color: 0x101826, roughness: 0.4, metalness: 0.7 });
    var gm = new T.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x1d9fc2, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.3 });
    var frame, glass, canopy;
    if (nz !== 0) {
      frame = new T.Mesh(new T.BoxGeometry(2.1, 2.75, 0.16), fm); frame.position.set(dx, 1.45, dz);
      glass = new T.Mesh(new T.BoxGeometry(1.6, 2.35, 0.07), gm); glass.position.set(dx, 1.33, dz + nz * 0.07);
      canopy = new T.Mesh(new T.BoxGeometry(2.6, 0.12, 1.0), fm); canopy.position.set(dx, 2.95, dz + nz * 0.45);
    } else {
      frame = new T.Mesh(new T.BoxGeometry(0.16, 2.75, 2.1), fm); frame.position.set(dx, 1.45, dz);
      glass = new T.Mesh(new T.BoxGeometry(0.07, 2.35, 1.6), gm); glass.position.set(dx + nx * 0.07, 1.33, dz);
      canopy = new T.Mesh(new T.BoxGeometry(1.0, 0.12, 2.6), fm); canopy.position.set(dx + nx * 0.45, 2.95, dz);
    }
    scene.add(frame); scene.add(glass); scene.add(canopy);
    var step = new T.Mesh(new T.BoxGeometry(nz !== 0 ? 2.3 : 0.8, 0.12, nz !== 0 ? 0.8 : 2.3), new T.MeshStandardMaterial({ color: 0x26344a, roughness: 0.8 }));
    step.position.set(dx + nx * 0.5, 0.16, dz + nz * 0.5); scene.add(step);
    try {
      var tx = makeDoorSign(name);
      if (tx) {
        var spr = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
        spr.scale.set(2.7, 0.5, 1); spr.position.set(dx + nx * 0.32, 3.35, dz + nz * 0.32); scene.add(spr);
      }
    } catch (e) {}
    BUILDINGS.push({ idx: idx, cx: cx, cz: cz, w: w, d: d, h: h, nx: nx, nz: nz, doorX: dx, doorZ: dz, name: name });
  })();
}

var treeTrunkMat = new T.MeshStandardMaterial({ color: 0x3d2c22, roughness: 0.9 });
var leafMatA = new T.MeshStandardMaterial({ color: 0x1a6b4a, roughness: 0.85, flatShading: true });
var leafMatB = new T.MeshStandardMaterial({ color: 0x14523c, roughness: 0.85, flatShading: true });
var leafGeoBig = new T.IcosahedronGeometry(1.35, 1);
var leafGeoSmall = new T.IcosahedronGeometry(0.95, 1);
var trunkGeo = new T.CylinderGeometry(0.14, 0.24, 2.1, 8);
function makeTree(x, z) {
  var g = new T.Group();
  var trunk = new T.Mesh(trunkGeo, treeTrunkMat);
  trunk.position.y = 1.05 + GROUND_Y; trunk.castShadow = true; g.add(trunk);
  var l1 = new T.Mesh(leafGeoBig, leafMatA); l1.position.y = 3.0 + GROUND_Y; l1.castShadow = true; g.add(l1);
  var l2 = new T.Mesh(leafGeoSmall, leafMatB); l2.position.set(0.75, 2.45 + GROUND_Y, 0.3); l2.castShadow = true; g.add(l2);
  var l3 = new T.Mesh(leafGeoSmall, leafMatA); l3.position.set(-0.65, 2.5 + GROUND_Y, -0.4); l3.rotation.y = 1.3; l3.castShadow = true; g.add(l3);
  g.position.set(x, 0, z);
  g.rotation.y = sr(0, TAU);
  scene.add(g);
}
var lampPoleMat = new T.MeshStandardMaterial({ color: 0x2a3350, roughness: 0.4, metalness: 0.7 });
var lampBulbMat = new T.MeshStandardMaterial({ color: 0xdfffff, emissive: 0x9fe8ff, emissiveIntensity: 2.4, roughness: 0.3 });
var lampGlowMat = new T.SpriteMaterial({ map: glowTex, color: 0x8fe6ff, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false });
var lampPoleGeo = new T.CylinderGeometry(0.065, 0.11, 5.6, 8);
var lampBulbGeo = new T.SphereGeometry(0.24, 10, 8);
var lampArmGeo = new T.BoxGeometry(0.1, 0.1, 1.1);
function makeLamp(x, z) {
  var g = new T.Group();
  var pole = new T.Mesh(lampPoleGeo, lampPoleMat); pole.position.y = 2.8; pole.castShadow = true; g.add(pole);
  var arm = new T.Mesh(lampArmGeo, lampPoleMat); arm.position.set(0, 5.55, 0.5); g.add(arm);
  var bulb = new T.Mesh(lampBulbGeo, lampBulbMat); bulb.position.set(0, 5.45, 1.0); g.add(bulb);
  var sp = new T.Sprite(lampGlowMat); sp.scale.set(3.2, 3.2, 1); sp.position.set(0, 5.45, 1.0); g.add(sp);
  g.position.set(x, GROUND_Y, z);
  scene.add(g);
}

(function buildCity() {
  // 街区地台（z=0 一整排是银镜海峡）
  for (var i = 0; i < BLOCKS.length; i++) {
    for (var j = 0; j < BLOCKS.length; j++) {
      var bx = BLOCKS[i], bz = BLOCKS[j];
      if (j === 7) continue; // 海峡
      var slab = new T.Mesh(slabGeo, slabMat);
      slab.position.set(bx, GROUND_Y - 0.06, bz);
      slab.receiveShadow = true;
      scene.add(slab);
      if (bx === PLAZA.x && bz === PLAZA.z) continue; // 白鸥岛广场
      if ((bx === BLOCKS[9] && bz === BLOCKS[3]) || (bx === BLOCKS[5] && bz === BLOCKS[11])) continue; // 加油站/充电站
      if (PARK_COORDS[bx + ',' + bz]) {
        for (var t = 0; t < 10; t++) makeTree(bx + sr(-13, 13), bz + sr(-13, 13));
        continue;
      }
      var w = sr(18, 26), d = sr(18, 26);
      var h = sr(11, 26) + (srand() < 0.28 ? sr(10, 26) : 0);
      if (Math.abs(bx) > 260 || Math.abs(bz) > 260) h = sr(8, 18) + (srand() < 0.12 ? sr(6, 12) : 0);
      addBuilding(bx + sr(-0.25, 0.25), bz + sr(-0.25, 0.25), w, h, d, Math.floor(srand() * 4));
    }
  }
  // 白鸥岛广场：喷泉、树、灯
  var px = PLAZA.x, pz = PLAZA.z;
  var fBase = new T.Mesh(new T.CylinderGeometry(3.1, 3.4, 0.9, 18), new T.MeshLambertMaterial({ color: 0x1d2942 }));
  fBase.position.set(px, GROUND_Y + 0.45, pz);
  fBase.castShadow = true;
  scene.add(fBase);
  shootables.push(fBase);
  var fWater = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 0.5, 18), new T.MeshBasicMaterial({ color: 0x00b8e6 }));
  fWater.position.set(px, GROUND_Y + 0.82, pz);
  scene.add(fWater);
  var fJet = new T.Mesh(new T.ConeGeometry(0.5, 2.6, 10), new T.MeshBasicMaterial({ color: 0x7fefff, transparent: true, opacity: 0.7 }));
  fJet.position.set(px, GROUND_Y + 2.2, pz);
  scene.add(fJet);
  var fRing = new T.Mesh(new T.TorusGeometry(3.7, 0.1, 6, 28), new T.MeshBasicMaterial({ color: 0x00f0ff }));
  fRing.rotation.x = -Math.PI / 2;
  fRing.position.set(px, GROUND_Y + 0.12, pz);
  scene.add(fRing);
  buildingRects.push({ x1: px - 3.1, x2: px + 3.1, z1: pz - 3.1, z2: pz + 3.1 });
  makeTree(px - 7.2, pz - 7.2); makeTree(px + 7.2, pz - 7.2); makeTree(px - 7.2, pz + 7.2); makeTree(px + 7.2, pz + 7.2);
  makeLamp(px - 8.8, pz); makeLamp(px + 8.8, pz); makeLamp(px, pz - 8.8); makeLamp(px, pz + 8.8);
  // 道路边路灯
  var lampIdx = [2, 10];
  for (var r = 0; r < ROADS.length; r++) {
    for (var m = 0; m < lampIdx.length; m++) {
      var zz = BLOCKS[lampIdx[m]];
      makeLamp(ROADS[r] + ROAD / 2 + 1.0, zz);
      makeLamp(BLOCKS[lampIdx[m]], ROADS[r] + ROAD / 2 + 1.0);
    }
  }
  // 银镜海峡：双桥
  function makeBridge(bx) {
    var deck = new T.Mesh(new T.BoxGeometry(BRIDGE_HALF * 2 + 1.4, 0.32, SEA_HALF * 2 + 8), new T.MeshStandardMaterial({ color: 0x1a2644, roughness: 0.4, metalness: 0.6, envMapIntensity: 0.8 }));
    deck.position.set(bx, GROUND_Y - 0.16, 0);
    deck.receiveShadow = true;
    scene.add(deck);
    var railMat = new T.MeshStandardMaterial({ color: 0x26385e, roughness: 0.35, metalness: 0.7, emissive: 0x0a4a70, emissiveIntensity: 0.5 });
    for (var s = -1; s <= 1; s += 2) {
      var rx = bx + s * (BRIDGE_HALF + 0.3);
      var rail = new T.Mesh(new T.BoxGeometry(0.4, 1.1, SEA_HALF * 2 + 6), railMat);
      rail.position.set(rx, 0.55, 0);
      scene.add(rail);
      var glow = new T.Mesh(new T.BoxGeometry(0.12, 0.16, SEA_HALF * 2 + 5), new T.MeshBasicMaterial({ color: s < 0 ? 0xff2d95 : 0x00f0ff }));
      glow.position.set(rx - s * 0.22, 1.05, 0);
      scene.add(glow);
    }
    for (var zz = -1; zz <= 1; zz += 2) {
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        var tower = new T.Mesh(new T.BoxGeometry(1.3, 18, 1.3), railMat);
        tower.position.set(bx + s2 * (BRIDGE_HALF + 1.2), 9, zz * SEA_HALF);
        scene.add(tower);
        var cap = new T.Mesh(new T.SphereGeometry(0.55, 8, 6), new T.MeshBasicMaterial({ color: zz < 0 ? 0xff2d95 : 0x00f0ff }));
        cap.position.set(tower.position.x, 18.4, tower.position.z);
        scene.add(cap);
      }
      var arch = new T.Mesh(new T.BoxGeometry(BRIDGE_HALF * 2 + 3.4, 0.45, 0.5), railMat);
      arch.position.set(bx, 17.2, zz * SEA_HALF);
      scene.add(arch);
    }
    makeLamp(bx - BRIDGE_HALF + 0.8, -SEA_HALF * 0.5);
    makeLamp(bx + BRIDGE_HALF - 0.8, -SEA_HALF * 0.5);
    makeLamp(bx - BRIDGE_HALF + 0.8, SEA_HALF * 0.5);
    makeLamp(bx + BRIDGE_HALF - 0.8, SEA_HALF * 0.5);
  }
  for (var bi = 0; bi < BRIDGES.length; bi++) makeBridge(BRIDGES[bi]);
  // 海岸护栏（所有桥洞处留口）
  var wallMat = new T.MeshStandardMaterial({ color: 0x22335a, roughness: 0.45, metalness: 0.55, emissive: 0x0b3a5c, emissiveIntensity: 0.7 });
  var ranges = [];
  (function () {
    var xs = BRIDGES.slice().sort(function (a, b) { return a - b; }), c = -WORLD_LIM - 40;
    for (var q2 = 0; q2 < xs.length; q2++) { ranges.push([c, xs[q2] - BRIDGE_HALF]); c = xs[q2] + BRIDGE_HALF; }
    ranges.push([c, WORLD_LIM + 40]);
  })();
  for (var sh = -1; sh <= 1; sh += 2) {
    var wz = sh * (SEA_HALF + 0.4);
    for (var q = 0; q < ranges.length; q++) {
      var a = ranges[q][0], b = ranges[q][1];
      var wall = new T.Mesh(new T.BoxGeometry(b - a, 0.9, 0.45), wallMat);
      wall.position.set((a + b) / 2, 0.55, wz);
      scene.add(wall);
    }
  }
  // 海水碰撞：所有桥面之间留出水域
  (function () {
    for (var wq = 0; wq < ranges.length; wq++) {
      var a2 = ranges[wq][0], b2 = ranges[wq][1];
      if (b2 - a2 > 0.5) buildingRects.push({ x1: a2, x2: b2, z1: -SEA_HALF, z2: SEA_HALF, water: true });
    }
  })();
})();

/* ---------------- 碰撞 ---------------- */
function resolveCircle(x, z, r) {
  for (var i = 0; i < buildingRects.length; i++) {
    var R = buildingRects[i];
    if (x > R.x1 - r && x < R.x2 + r && z > R.z1 - r && z < R.z2 + r) {
      var dl = x - (R.x1 - r), dr = (R.x2 + r) - x, dtp = z - (R.z1 - r), db = (R.z2 + r) - z;
      var m = Math.min(dl, dr, dtp, db);
      if (m === dl) x = R.x1 - r; else if (m === dr) x = R.x2 + r; else if (m === dtp) z = R.z1 - r; else z = R.z2 + r;
    }
  }
  x = clamp(x, -WORLD_LIM + 0.8, WORLD_LIM - 0.8);
  z = clamp(z, -WORLD_LIM + 0.8, WORLD_LIM - 0.8);
  return { x: x, z: z };
}
function circleBlocked(x, z, r) {
  for (var i = 0; i < buildingRects.length; i++) {
    var R = buildingRects[i];
    var cx = clamp(x, R.x1, R.x2), cz = clamp(z, R.z1, R.z2);
    var dx = x - cx, dz = z - cz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/* ---------------- 人物模型 ---------------- */
var pedTops = [0x2e6fff, 0xff7a2f, 0x39c58a, 0xdcdcdc, 0xb44dff, 0xffd23f, 0xe0507a, 0x4dc7e8, 0x8a6bff];
var thighGeo = new T.CapsuleGeometry(0.098, 0.3, 4, 8); thighGeo.translate(0, -0.2, 0);
var shinGeo = new T.CapsuleGeometry(0.082, 0.3, 4, 8); shinGeo.translate(0, -0.2, 0);
var upperArmGeo = new T.CapsuleGeometry(0.062, 0.2, 4, 8); upperArmGeo.translate(0, -0.14, 0);
var forearmGeo = new T.CapsuleGeometry(0.052, 0.19, 4, 8); forearmGeo.translate(0, -0.13, 0);
var shoeGeo = new T.BoxGeometry(0.13, 0.085, 0.27); shoeGeo.translate(0, 0.0, 0.055);
var handGeo = new T.SphereGeometry(0.055, 8, 6);
var hipGeo = new T.SphereGeometry(0.17, 10, 8);
var torsoGeo = new T.CylinderGeometry(0.205, 0.155, 0.46, 12);
var chestGeo = new T.SphereGeometry(0.2, 12, 8);
var neckGeo = new T.CylinderGeometry(0.055, 0.065, 0.1, 8);
var headGeo = new T.SphereGeometry(0.155, 14, 10);
var hairGeo = new T.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.43);
hairGeo.rotateX(-0.06);
var hairBackGeo = new T.BoxGeometry(0.26, 0.4, 0.1); hairBackGeo.translate(0, -0.18, 0);
var visorGeo = new T.BoxGeometry(0.27, 0.032, 0.05);
var eyeWhiteGeo = new T.SphereGeometry(0.03, 10, 8);
var pupilGeo = new T.SphereGeometry(0.014, 8, 6);
var browGeo = new T.BoxGeometry(0.06, 0.013, 0.013);
var earGeo = new T.SphereGeometry(0.032, 8, 6);
var mouthGeo = new T.BoxGeometry(0.062, 0.013, 0.02);
var fingerGeo = new T.CapsuleGeometry(0.012, 0.032, 3, 6);
var fingerGeo2 = new T.CapsuleGeometry(0.014, 0.045, 3, 6);
var eyeWhiteMat = new T.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.35 });
var pupilMat = new T.MeshStandardMaterial({ color: 0x1a2236, roughness: 0.2 });
var lipMat = new T.MeshStandardMaterial({ color: 0x8a4a45, roughness: 0.6 });
var badgeMat = new T.MeshStandardMaterial({ color: 0xe8f6ff, emissive: 0x45c8ff, emissiveIntensity: 0.55, roughness: 0.4 });
var zipMat = new T.MeshStandardMaterial({ color: 0x9aa7b8, roughness: 0.3, metalness: 0.8 });
var noseGeo = new T.BoxGeometry(0.04, 0.055, 0.05);
var beltGeo = new T.CylinderGeometry(0.178, 0.178, 0.06, 12);

function makeHuman(opt) {
  opt = opt || {};
  var topC = opt.top !== undefined ? opt.top : 0x3a5fd9;
  var pantsC = opt.pants !== undefined ? opt.pants : 0x1a2030;
  var skinC = opt.skin !== undefined ? opt.skin : 0xd8a37c;
  var hairC = opt.hair !== undefined ? opt.hair : 0x1a1a24;
  var bottomC = opt.bottom !== undefined ? opt.bottom : 0x11141f;
  var topMat = new T.MeshStandardMaterial({ color: topC, roughness: 0.72, metalness: 0.08 });
  var pantsMat = new T.MeshStandardMaterial({ color: pantsC, roughness: 0.8, metalness: 0.05 });
  var skinMat = new T.MeshStandardMaterial({ color: skinC, roughness: 0.62, metalness: 0.02 });
  var hairMat = new T.MeshStandardMaterial({ color: hairC, roughness: 0.85, metalness: 0.05 });
  var bottomMat = new T.MeshStandardMaterial({ color: bottomC, roughness: 0.6, metalness: 0.15 });
  var visorMat = new T.MeshStandardMaterial({ color: 0x0a1020, emissive: opt.visor !== undefined ? opt.visor : 0x00e5ff, emissiveIntensity: 1.9, roughness: 0.15, metalness: 0.6 });

  var group = new T.Group();
  var rig = new T.Group();
  group.add(rig);

  // 骨盆
  var pelvis = new T.Mesh(hipGeo, pantsMat);
  pelvis.scale.set(1.05, 0.78, 0.85);
  pelvis.position.y = 0.93;
  pelvis.castShadow = true;
  rig.add(pelvis);

  // 腿
  var legL = new T.Group(); legL.position.set(-0.105, 0.93, 0); rig.add(legL);
  var thighL = new T.Mesh(thighGeo, pantsMat); thighL.castShadow = true; legL.add(thighL);
  var kneeL = new T.Group(); kneeL.position.set(0, -0.4, 0); legL.add(kneeL);
  var shinL = new T.Mesh(shinGeo, pantsMat); shinL.castShadow = true; kneeL.add(shinL);
  var shoeL = new T.Mesh(shoeGeo, bottomMat); shoeL.position.set(0, -0.43, 0.03); shoeL.castShadow = true; kneeL.add(shoeL);
  var soleL = new T.Mesh(new T.BoxGeometry(0.135, 0.022, 0.275), bottomMat); soleL.position.set(0, -0.475, 0.03); kneeL.add(soleL);

  var legR = new T.Group(); legR.position.set(0.105, 0.93, 0); rig.add(legR);
  var thighR = new T.Mesh(thighGeo, pantsMat); thighR.castShadow = true; legR.add(thighR);
  var kneeR = new T.Group(); kneeR.position.set(0, -0.4, 0); legR.add(kneeR);
  var shinR = new T.Mesh(shinGeo, pantsMat); shinR.castShadow = true; kneeR.add(shinR);
  var shoeR = new T.Mesh(shoeGeo, bottomMat); shoeR.position.set(0, -0.43, 0.03); shoeR.castShadow = true; kneeR.add(shoeR);
  var soleR = new T.Mesh(new T.BoxGeometry(0.135, 0.022, 0.275), bottomMat); soleR.position.set(0, -0.475, 0.03); kneeR.add(soleR);

  // 躯干
  var torso = new T.Group();
  torso.position.set(0, 0.95, 0);
  rig.add(torso);
  var belt = new T.Mesh(beltGeo, bottomMat); belt.position.y = 0.02; torso.add(belt);
  var waist = new T.Mesh(torsoGeo, topMat); waist.position.y = 0.25; waist.castShadow = true; waist.scale.set(1.15, 1, 0.8); torso.add(waist);
  var chest = new T.Mesh(chestGeo, topMat); chest.position.y = 0.45; chest.scale.set(1.25, 1.0, 0.78); chest.castShadow = true; torso.add(chest);
  // 肩部装饰（护甲风）
  var padGeo = new T.SphereGeometry(0.088, 10, 8);
  var shoulderPadL = new T.Mesh(padGeo, bottomMat); shoulderPadL.position.set(-0.255, 0.52, 0); shoulderPadL.scale.set(1, 0.7, 1); torso.add(shoulderPadL);
  var shoulderPadR = new T.Mesh(padGeo, bottomMat); shoulderPadR.position.set(0.255, 0.52, 0); shoulderPadR.scale.set(1, 0.7, 1); torso.add(shoulderPadR);
  // v9 衣领 / 拉链 / 胸牌 / 口袋
  var collar = new T.Mesh(new T.TorusGeometry(0.095, 0.022, 6, 14), bottomMat); collar.position.y = 0.615; collar.rotation.x = Math.PI / 2; torso.add(collar);
  var zipper = new T.Mesh(new T.BoxGeometry(0.014, 0.5, 0.012), zipMat); zipper.position.set(0, 0.3, 0.155); torso.add(zipper);
  var badge = new T.Mesh(new T.BoxGeometry(0.075, 0.045, 0.014), badgeMat); badge.position.set(0.1, 0.47, 0.15); torso.add(badge);
  var pocketL = new T.Mesh(new T.BoxGeometry(0.09, 0.06, 0.015), bottomMat); pocketL.position.set(-0.085, 0.16, 0.132); torso.add(pocketL);
  var pocketR = new T.Mesh(new T.BoxGeometry(0.09, 0.06, 0.015), bottomMat); pocketR.position.set(0.085, 0.16, 0.132); torso.add(pocketR);

  // 头
  var neck = new T.Mesh(neckGeo, skinMat); neck.position.y = 0.62; torso.add(neck);
  var head = new T.Group();
  head.position.set(0, 0.76, 0);
  torso.add(head);
  var skull = new T.Mesh(headGeo, skinMat); skull.scale.set(0.96, 1.05, 1.0); skull.castShadow = true; head.add(skull);
  var hair = new T.Mesh(hairGeo, hairMat); hair.position.y = 0.012; head.add(hair);
  if (opt.longHair) {
    var hb = new T.Mesh(hairBackGeo, hairMat); hb.position.set(0, 0.13, -0.12); hb.rotation.x = -0.12; head.add(hb);
  }
  var visor = new T.Mesh(visorGeo, visorMat); visor.position.set(0, 0.085, 0.125); head.add(visor);
  var nose = new T.Mesh(noseGeo, skinMat); nose.position.set(0, -0.045, 0.155); head.add(nose);
  // v9 精细五官：眼白 + 瞳孔 + 眉毛 + 耳朵 + 嘴唇
  for (var es = -1; es <= 1; es += 2) {
    var ew = new T.Mesh(eyeWhiteGeo, eyeWhiteMat); ew.position.set(es * 0.056, 0.022, 0.132); ew.scale.set(1.05, 0.78, 0.55); head.add(ew);
    var pp = new T.Mesh(pupilGeo, pupilMat); pp.position.set(es * 0.056, 0.022, 0.149); pp.scale.set(1, 1, 0.5); head.add(pp);
    var bw = new T.Mesh(browGeo, hairMat); bw.position.set(es * 0.058, 0.062, 0.138); bw.rotation.z = -es * 0.12; bw.rotation.x = -0.25; head.add(bw);
    var ear = new T.Mesh(earGeo, skinMat); ear.position.set(es * 0.148, 0.0, 0.0); ear.scale.set(0.55, 1, 0.8); head.add(ear);
    var sb = new T.Mesh(new T.BoxGeometry(0.025, 0.09, 0.05), hairMat); sb.position.set(es * 0.135, 0.06, 0.02); head.add(sb);
  }
  var lip = new T.Mesh(mouthGeo, lipMat); lip.position.set(0, -0.078, 0.136); lip.scale.set(1, 1, 0.5); head.add(lip);
  for (var hs = -2; hs <= 2; hs++) {
    var strand = new T.Mesh(new T.BoxGeometry(0.045, 0.075, 0.06), hairMat);
    strand.position.set(hs * 0.045, 0.105, 0.118 - Math.abs(hs) * 0.01); strand.rotation.x = -0.35; strand.rotation.z = hs * 0.08; head.add(strand);
  }

  // 手臂
  var armL = new T.Group(); armL.position.set(-0.27, 0.5, 0); torso.add(armL);
  var upperL = new T.Mesh(upperArmGeo, topMat); upperL.castShadow = true; armL.add(upperL);
  var elbowL = new T.Group(); elbowL.position.set(0, -0.3, 0); armL.add(elbowL);
  var foreL = new T.Mesh(forearmGeo, skinMat); foreL.castShadow = true; elbowL.add(foreL);
  var handL = new T.Mesh(handGeo, skinMat); handL.position.set(0, -0.27, 0); elbowL.add(handL);
  for (var fl = 0; fl < 4; fl++) {
    var fgL = new T.Mesh(fl === 0 ? fingerGeo2 : fingerGeo, skinMat);
    fgL.position.set(-0.028 + fl * 0.017, -0.325, 0.01); fgL.rotation.x = 0.35; elbowL.add(fgL);
  }
  var thumbL = new T.Mesh(fingerGeo2, skinMat); thumbL.position.set(0.04, -0.27, 0.03); thumbL.rotation.z = -0.85; elbowL.add(thumbL);

  var armR = new T.Group(); armR.position.set(0.27, 0.5, 0); torso.add(armR);
  var upperR = new T.Mesh(upperArmGeo, topMat); upperR.castShadow = true; armR.add(upperR);
  var elbowR = new T.Group(); elbowR.position.set(0, -0.3, 0); armR.add(elbowR);
  var foreR = new T.Mesh(forearmGeo, skinMat); foreR.castShadow = true; elbowR.add(foreR);
  var handR = new T.Mesh(handGeo, skinMat); handR.position.set(0, -0.27, 0); elbowR.add(handR);
  for (var fr = 0; fr < 4; fr++) {
    var fgR = new T.Mesh(fr === 0 ? fingerGeo2 : fingerGeo, skinMat);
    fgR.position.set(-0.028 + fr * 0.017, -0.325, 0.01); fgR.rotation.x = 0.35; elbowR.add(fgR);
  }
  var thumbR = new T.Mesh(fingerGeo2, skinMat); thumbR.position.set(-0.04, -0.27, 0.03); thumbR.rotation.z = 0.85; elbowR.add(thumbR);

  // 枪（握在右手）
  var gun = new T.Group();
  gun.position.set(0, -0.27, 0.05);
  elbowR.add(gun);
  var gunMat = new T.MeshStandardMaterial({ color: 0x14161d, roughness: 0.35, metalness: 0.85 });
  var gunBody = new T.Mesh(new T.BoxGeometry(0.055, 0.09, 0.3), gunMat); gunBody.position.set(0, 0.02, 0.1); gun.add(gunBody);
  var gunBarrel = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.16, 8), gunMat); gunBarrel.rotation.x = Math.PI / 2; gunBarrel.position.set(0, 0.04, 0.3); gun.add(gunBarrel);
  var gunGrip = new T.Mesh(new T.BoxGeometry(0.045, 0.12, 0.06), gunMat); gunGrip.position.set(0, -0.05, 0.02); gunGrip.rotation.x = 0.25; gun.add(gunGrip);
  gun.visible = !!opt.gun;

  group.rotation.order = 'YXZ';
  return { group: group, rig: rig, legL: legL, legR: legR, kneeL: kneeL, kneeR: kneeR, armL: armL, armR: armR, elbowL: elbowL, elbowR: elbowR, torso: torso, head: head, neck: neck, gun: gun, mats: { top: topMat, pants: pantsMat, skin: skinMat, hair: hairMat, bottom: bottomMat, visor: visorMat }, phase: 0, aimLeg: -1 };
}
function animHuman(h, moving, dt, speed) {
  var aiming = h.armR.userData && h.armR.userData.aim;
  if (aiming) {
    if (moving) {
      h.phase += dt * (speed || 8) * 1.2;
      var s = Math.sin(h.phase), c = Math.cos(h.phase);
      h.legL.rotation.x = s * 0.82;
      h.legR.rotation.x = -s * 0.82;
      h.kneeL.rotation.x = Math.max(0, -c) * 1.05;
      h.kneeR.rotation.x = Math.max(0, c) * 1.05;
    } else {
      lagPose(h.legL, 0, dt, 7); lagPose(h.legR, 0, dt, 7);
      lagPose(h.kneeL, 0, dt, 7); lagPose(h.kneeR, 0, dt, 7);
    }
    lagPose(h.armL, -1.2, dt, 9);
    lagPose(h.elbowL, 0.9, dt, 9);
    h.armR.rotation.x = -1.35; h.elbowR.rotation.x = -0.05;
    h.rig.position.y = lerp(h.rig.position.y, 0.015, 1 - Math.exp(-8 * dt));
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0.03, 1 - Math.exp(-8 * dt));
    h.torso.rotation.y = lerp(h.torso.rotation.y, -0.12, 1 - Math.exp(-8 * dt));
  } else if (moving) {
    h.phase += dt * (speed || 7.5) * 1.2;
    var s2 = Math.sin(h.phase), c2 = Math.cos(h.phase);
    h.legL.rotation.x = s2 * 0.78; h.legR.rotation.x = -s2 * 0.78;
    h.kneeL.rotation.x = (0.1 + Math.max(0, -c2) * 1.05); h.kneeR.rotation.x = (0.1 + Math.max(0, c2) * 1.05);
    h.armL.rotation.x = -s2 * 0.72; h.armR.rotation.x = s2 * 0.72;
    h.elbowL.rotation.x = 0.25 + Math.max(0, -s2) * 0.55; h.elbowR.rotation.x = 0.25 + Math.max(0, s2) * 0.55;
    h.rig.position.y = Math.abs(Math.cos(h.phase)) * -0.04 + 0.02;
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0.09, 1 - Math.exp(-8 * dt));
    h.rig.rotation.z = Math.sin(h.phase) * 0.025;
    h.torso.rotation.y = s2 * 0.09;
  } else {
    lagPose(h.legL, 0, dt, 6); lagPose(h.legR, 0, dt, 6);
    lagPose(h.kneeL, 0, dt, 6); lagPose(h.kneeR, 0, dt, 6);
    lagPose(h.armL, 0.05, dt, 6); lagPose(h.armR, 0.05, dt, 6);
    lagPose(h.elbowL, 0.15, dt, 6); lagPose(h.elbowR, 0.15, dt, 6);
    h.rig.position.y = lerp(h.rig.position.y, 0, 1 - Math.exp(-6 * dt));
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0, 1 - Math.exp(-6 * dt));
    h.rig.rotation.z = lerp(h.rig.rotation.z, 0, 1 - Math.exp(-6 * dt));
    h.torso.rotation.y = lerp(h.torso.rotation.y, 0, 1 - Math.exp(-6 * dt));
  }
}
function lagPose(obj, target, dt, k) {
  obj.rotation.x = lerp(obj.rotation.x, target, 1 - Math.exp(-(k || 8) * dt));
}

/* ---------------- 武器 ---------------- */
var WEAPONS = [
  { id: 'pistol', name: '手枪', icon: '🔫', dmg: 22, auto: false, rpm: 260, mag: 12, reserve: Infinity, reload: 1.0, spread: 0.010, pellets: 1, range: 120 },
  { id: 'smg', name: '冲锋枪', icon: '🔫', dmg: 11, auto: true, rpm: 720, mag: 32, reserve: 192, reload: 1.5, spread: 0.030, pellets: 1, range: 110 },
  { id: 'shotgun', name: '霰弹枪', icon: '💥', dmg: 9, auto: false, rpm: 70, mag: 6, reserve: 42, reload: 1.9, spread: 0.085, pellets: 8, range: 45 },
  { id: 'rifle', name: '突击步枪', icon: '🔥', dmg: 17, auto: true, rpm: 600, mag: 30, reserve: 210, reload: 1.8, spread: 0.018, pellets: 1, range: 170 },
  { id: 'sniper', name: '狙击枪', icon: '🎯', dmg: 100, auto: false, rpm: 42, mag: 5, reserve: 25, reload: 2.4, spread: 0.002, pellets: 1, range: 260 },
  { id: 'rpg', name: '火箭筒', icon: '🚀', dmg: 140, auto: false, rpm: 30, mag: 1, reserve: 6, reload: 2.5, spread: 0.008, pellets: 1, range: 220, rocket: true }
];
var AMMO_PACK = [0, 40, 8, 45, 6, 2];
var wstates = WEAPONS.map(function (w) { return { mag: w.mag, reserve: w.reserve }; });

/* ---------------- 玩家 ---------------- */
var player = {
  pos: new T.Vector3(PLAYER_START.x, GROUND_Y, PLAYER_START.z),
  vx: 0, vz: 0, vy: 0, onGround: true, yaw: Math.PI,
  health: 100, armor: 0, money: 500,
  inCar: null, weapon: 0, fireCd: 0, reloading: 0, animT: 0
};
var playerObj = makeHuman({ top: 0x00d9ff, pants: 0x10131f, visor: 0xff2d95, gun: true, hair: 0x1a2038, longHair: true });
playerObj.group.userData.entity = { kind: 'player', ref: player };
scene.add(playerObj.group);

var camYaw = 0, camPitch = 0.28;

/* v9 第一人称持枪手臂与武器视图模型 */
var fpView = new T.Group();
fpView.position.set(0.34, -0.3, -0.55);
fpView.visible = false;
camera.add(fpView);
(function buildFpViewModel() {
  var skinMat = new T.MeshStandardMaterial({ color: 0xd8a37c, roughness: 0.62 });
  var sleeveMat = new T.MeshStandardMaterial({ color: 0x0a2c3a, roughness: 0.75 });
  var cuffMat = new T.MeshStandardMaterial({ color: 0x00d9ff, roughness: 0.5, emissive: 0x005a6b, emissiveIntensity: 0.5 });
  var gloveMat = new T.MeshStandardMaterial({ color: 0x141a26, roughness: 0.8 });
  var gunMat = new T.MeshStandardMaterial({ color: 0x14161d, roughness: 0.32, metalness: 0.85 });
  var gunAccent = new T.MeshStandardMaterial({ color: 0x2a3345, roughness: 0.4, metalness: 0.7 });
  function part(geo, mat, x, y, z, rx, ry, rz) {
    var m = new T.Mesh(geo, mat); m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    m.userData.noMerge = true; fpView.add(m); return m;
  }
  // 右臂（袖口 + 前臂 + 手）
  part(new T.BoxGeometry(0.085, 0.085, 0.42), sleeveMat, 0.1, -0.11, 0.2, -0.35, 0.16, 0);
  part(new T.BoxGeometry(0.095, 0.095, 0.06), cuffMat, 0.075, -0.085, 0.012, -0.35, 0.16, 0);
  part(new T.BoxGeometry(0.07, 0.07, 0.16), skinMat, 0.045, -0.05, 0.03, -0.3, 0.1, 0);
  part(new T.SphereGeometry(0.048, 10, 8), gloveMat, 0.035, -0.035, -0.035, 0, 0, 0);
  // 左臂（托握辅助）
  part(new T.BoxGeometry(0.075, 0.075, 0.42), sleeveMat, -0.15, -0.16, 0.18, -0.45, -0.6, 0.1);
  part(new T.BoxGeometry(0.085, 0.085, 0.06), cuffMat, -0.115, -0.115, 0.02, -0.45, -0.6, 0.1);
  part(new T.BoxGeometry(0.06, 0.06, 0.18), skinMat, -0.075, -0.075, -0.02, -0.2, 0.35, 0.2);
  part(new T.SphereGeometry(0.045, 10, 8), gloveMat, -0.03, -0.055, -0.06, 0, 0, 0);
  // 手枪
  var gx = 0.02, gy = 0.02, gz = -0.1;
  part(new T.BoxGeometry(0.05, 0.062, 0.25), gunMat, gx, gy, gz - 0.02);
  part(new T.BoxGeometry(0.054, 0.02, 0.27), gunAccent, gx, gy + 0.04, gz - 0.02);
  part(new T.CylinderGeometry(0.016, 0.016, 0.14, 10), gunMat, gx, gy + 0.02, gz - 0.2, Math.PI / 2, 0, 0);
  part(new T.BoxGeometry(0.042, 0.11, 0.055), gunAccent, gx, gy - 0.075, gz + 0.06, 0.28, 0, 0);
  part(new T.BoxGeometry(0.012, 0.04, 0.012), gunMat, gx, gy + 0.052, gz - 0.17);
  // 枪口焰
  var flashMat = new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
  var muzzleFlash = new T.Mesh(new T.ConeGeometry(0.055, 0.16, 8), flashMat);
  muzzleFlash.rotation.x = Math.PI / 2; muzzleFlash.position.set(gx, gy + 0.02, gz - 0.33); muzzleFlash.visible = false; fpView.add(muzzleFlash);
  var muzzleLight = new T.PointLight(0xffc46a, 0, 4, 2); muzzleLight.position.set(gx, gy + 0.02, gz - 0.3); fpView.add(muzzleLight);
  fpView.userData.muzzle = muzzleFlash;
  fpView.userData.muzzleLight = muzzleLight;
})();
var fpFlashT = 0, fpRecoil = 0;

/* ---------------- 粒子特效（烟 / 火花） ---------------- */
function sfxCrash() { sfxNoise(0.3, 0.32, 300); sfxTone(85, 0.22, 'sawtooth', 0.2, 38); }
var FX = (function () {
  var pool = [];
  var fgrp = new T.Group(); scene.add(fgrp);
  function get() {
    for (var i = 0; i < pool.length; i++) if (!pool[i].active) return pool[i];
    if (pool.length >= 60) return null;
    var mat = new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
    var sp = new T.Sprite(mat);
    sp.visible = false; fgrp.add(sp);
    var p = { sp: sp, active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, op: 0.5, grav: 0, drag: 1 };
    pool.push(p); return p;
  }
  function emit(x, y, z, vx, vy, vz, life, s0, s1, op, color, additive, grav, drag) {
    var p = get(); if (!p) return;
    p.active = true; p.life = life; p.maxLife = life;
    p.sp.position.set(x, y, z); p.vx = vx; p.vy = vy; p.vz = vz;
    p.s0 = s0; p.s1 = s1; p.op = op; p.grav = grav || 0; p.drag = drag === undefined ? 1 : drag;
    p.sp.material.color.setHex(color); p.sp.material.opacity = op;
    p.sp.material.blending = additive ? T.AdditiveBlending : T.NormalBlending;
    p.sp.visible = true; p.sp.scale.set(s0, s0, 1);
  }
  function update(dt) {
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i]; if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sp.visible = false; continue; }
      var k = 1 - p.life / p.maxLife;
      p.vy -= p.grav * dt;
      var d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d;
      p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
      var s = p.s0 + (p.s1 - p.s0) * k;
      p.sp.scale.set(s, s, 1);
      p.sp.material.opacity = p.op * (1 - k);
    }
  }
  return { emit: emit, update: update };
})();
function spawnSmoke(x, y, z, power) {
  FX.emit(x + rand(-0.25, 0.25), y, z + rand(-0.25, 0.25), rand(-0.7, 0.7), rand(0.5, 1.5), rand(-0.7, 0.7), rand(0.55, 0.95), 0.55, 2.7 + (power || 0), 0.32, 0x8f9bb0, false, -0.35, 1.6);
}
function spawnSparks(x, y, z, n) {
  for (var i = 0; i < n; i++) {
    var a = rand(0, TAU), s = rand(2, 7.5);
    FX.emit(x, y, z, Math.cos(a) * s, rand(1, 5.5), Math.sin(a) * s, rand(0.18, 0.42), 0.16, 0.04, 0.95, 0xffc23d, true, 16, 0.5);
  }
}

/* ---------------- 车辆 ---------------- */
var cars = [];
var carTargetCar = null, carTargetT = 0;
var carNames = ['金湾 GT', '夜行者', '港口出租', '电光轿跑', '午夜魅影', '蓝焰 RS'];
var carColors = [0x00e5ff, 0xff2d95, 0xffd23f, 0x8b5cff, 0xff7a2f, 0xe8eef8, 0x2c3348, 0x36e08a];
var glassMat = new T.MeshStandardMaterial({ color: 0x12233a, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.40, envMapIntensity: 1.7, depthWrite: false });

var tireGeo = new T.CylinderGeometry(0.37, 0.37, 0.27, 22, 1); tireGeo.rotateZ(Math.PI / 2);
var rimGeo = new T.CylinderGeometry(0.235, 0.235, 0.278, 18); rimGeo.rotateZ(Math.PI / 2);
var hubGeo = new T.CylinderGeometry(0.07, 0.07, 0.292, 12); hubGeo.rotateZ(Math.PI / 2);
var spokeGeo = new T.BoxGeometry(0.288, 0.058, 0.43);
var tireMat = new T.MeshStandardMaterial({ color: 0x0b0c11, roughness: 0.92, metalness: 0.0 });
var rimMat = new T.MeshStandardMaterial({ color: 0xcfd6e4, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.3 });
var carTrimMat = new T.MeshStandardMaterial({ color: 0x0b0e15, roughness: 0.5, metalness: 0.45 });
var chromeMat = new T.MeshStandardMaterial({ color: 0xdde4f0, roughness: 0.12, metalness: 1.0, envMapIntensity: 1.4 });
var headLampMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 2.6, roughness: 0.2 });
var plateMat = new T.MeshStandardMaterial({ color: 0xd8deea, roughness: 0.5, metalness: 0.2 });

var CAR_SPECS = {
  coupe: {
    width: 1.82, axF: 1.38, axR: 1.38, frontZ: 2.24, rearZ: -2.2, beltY: 1.0, headY: 0.78, tailY: 0.86, spoiler: true, bPillarZ: 0.55,
    body: [[-2.2, 0.3], [-2.23, 0.62], [-2.17, 0.9], [-1.75, 0.97], [-1.25, 1.0], [1.02, 1.0], [1.68, 0.93], [2.12, 0.84], [2.25, 0.68], [2.22, 0.36], [2.0, 0.24], [-2.0, 0.24]],
    greenhouse: [[-1.3, 1.0], [-0.72, 1.31], [-0.08, 1.35], [0.6, 1.31], [1.2, 1.0]]
  },
  sedan: {
    width: 1.86, axF: 1.42, axR: 1.44, frontZ: 2.3, rearZ: -2.28, beltY: 1.02, headY: 0.82, tailY: 0.9, spoiler: false, bPillarZ: 0.0,
    body: [[-2.28, 0.3], [-2.3, 0.62], [-2.25, 0.95], [-1.9, 1.0], [-1.45, 1.02], [1.02, 1.02], [1.75, 0.96], [2.16, 0.88], [2.3, 0.72], [2.28, 0.36], [2.05, 0.24], [-2.05, 0.24]],
    greenhouse: [[-1.35, 1.02], [-0.88, 1.42], [-0.3, 1.46], [0.22, 1.46], [0.72, 1.42], [1.22, 1.02]]
  },
  van: {
    width: 1.92, axF: 1.46, axR: 1.5, frontZ: 2.32, rearZ: -2.32, beltY: 1.1, headY: 0.88, tailY: 1.05, spoiler: false, bPillarZ: 0.2,
    body: [[-2.32, 0.3], [-2.34, 1.02], [-2.3, 1.1], [1.3, 1.1], [1.95, 1.06], [2.34, 0.96], [2.34, 0.5], [2.24, 0.3], [2.0, 0.22], [-2.0, 0.22]],
    greenhouse: [[-2.3, 1.1], [-2.3, 1.76], [-2.12, 1.86], [0.45, 1.86], [1.3, 1.1]]
  }
};
/* 载具变体：同平台不同尺寸/用途 */
function carVariant(baseName, o) {
  var b = CAR_SPECS[baseName];
  var ys = o.height || 1, zs = o.len || 1;
  var s = {};
  for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) s[k] = b[k];
  s.width = o.width || b.width;
  s.axF = b.axF * zs; s.axR = b.axR * zs;
  s.frontZ = b.frontZ * zs; s.rearZ = b.rearZ * zs;
  s.beltY = b.beltY * ys; s.headY = b.headY * ys; s.tailY = b.tailY * ys;
  s.spoiler = o.spoiler !== undefined ? o.spoiler : b.spoiler;
  s.bPillarZ = b.bPillarZ * zs;
  s.body = b.body.map(function (p) { return [p[0] * zs, p[1] * ys]; });
  s.greenhouse = b.greenhouse.map(function (p) { return [p[0] * zs, p[1] * ys]; });
  s.bed = !!o.bed; s.taxi = !!o.taxi; s.police = !!o.police;
  return s;
}
CAR_SPECS.supercar = carVariant('coupe', { height: 0.84, len: 1.03, width: 2.0, spoiler: true });
CAR_SPECS.sport = carVariant('coupe', { height: 0.9, len: 1.0, width: 1.9, spoiler: true });
CAR_SPECS.muscle = carVariant('coupe', { height: 1.01, len: 1.06, width: 1.98, spoiler: false });
CAR_SPECS.suv = carVariant('sedan', { height: 1.28, len: 1.06, width: 2.0, spoiler: false });
CAR_SPECS.offroad = carVariant('sedan', { height: 1.35, len: 1.02, width: 2.06, spoiler: false });
CAR_SPECS.hatch = carVariant('sedan', { height: 1.08, len: 0.84, width: 1.82, spoiler: false });
CAR_SPECS.pickup = carVariant('sedan', { height: 1.16, len: 1.12, width: 2.0, spoiler: false, bed: true });
CAR_SPECS.truck = carVariant('van', { height: 1.42, len: 1.7, width: 2.3, spoiler: false });
CAR_SPECS.bus = { width: 2.5, axF: 2.75, axR: 2.55, frontZ: 4.9, rearZ: -4.86, beltY: 1.55, headY: 0.95, tailY: 1.1, spoiler: false, bPillarZ: 0, body: [[-4.78, 0.42], [-4.85, 0.9], [-4.8, 1.55], [4.62, 1.55], [4.85, 1.2], [4.85, 0.52], [4.6, 0.38], [-4.5, 0.38]], greenhouse: [[-4.7, 1.55], [-4.7, 2.78], [4.6, 2.78], [4.8, 1.55]] };
CAR_SPECS.limo = carVariant('sedan', { height: 1.05, len: 1.5, width: 1.95, spoiler: false });
CAR_SPECS.taxi = carVariant('sedan', { height: 1.02, len: 1.0, width: 1.86, spoiler: false, taxi: true });
CAR_SPECS.police = carVariant('sedan', { height: 1.02, len: 1.02, width: 1.92, spoiler: false, police: true });
CAR_SPECS.moto = { width: 0.72, axF: 0.7, axR: 0.68, frontZ: 1.02, rearZ: -0.95, beltY: 0.9, headY: 0.95, tailY: 0.8, bike: true, bikeR: 0.31 };
CAR_SPECS.bike = { width: 0.55, axF: 0.62, axR: 0.6, frontZ: 0.9, rearZ: -0.86, beltY: 0.78, headY: 0.84, tailY: 0.68, bike: true, bikeR: 0.29 };

/* 车辆物理/能量参数（按风格） */
var CAR_PHYS = {
  coupe:    { mass: 1360, accel: 14.0, maxSpeed: 42, brake: 34, grip: 6.8, steer: 1.00, drive: 'rwd', fuelType: 'gas', tank: 52, burn: 0.075, offroad: 0.80 },
  sedan:    { mass: 1320, accel: 10.5, maxSpeed: 38, brake: 31, grip: 6.5, steer: 1.00, drive: 'fwd', fuelType: 'gas', tank: 50, burn: 0.070, offroad: 0.78 },
  van:      { mass: 1950, accel: 8.0,  maxSpeed: 31, brake: 26, grip: 5.5, steer: 0.92, drive: 'rwd', fuelType: 'gas', tank: 68, burn: 0.095, offroad: 0.78 },
  supercar: { mass: 1480, accel: 19.0, maxSpeed: 50, brake: 40, grip: 8.0, steer: 1.15, drive: 'awd', fuelType: 'ev',  tank: 80, burn: 0.105, offroad: 0.72 },
  sport:    { mass: 1320, accel: 15.5, maxSpeed: 46, brake: 36, grip: 7.2, steer: 1.08, drive: 'rwd', fuelType: 'gas', tank: 55, burn: 0.085, offroad: 0.76 },
  muscle:   { mass: 1560, accel: 16.5, maxSpeed: 44, brake: 31, grip: 6.0, steer: 0.95, drive: 'rwd', fuelType: 'gas', tank: 62, burn: 0.105, offroad: 0.76 },
  suv:      { mass: 1980, accel: 9.5,  maxSpeed: 36, brake: 29, grip: 5.9, steer: 0.90, drive: 'awd', fuelType: 'gas', tank: 70, burn: 0.095, offroad: 0.94 },
  offroad:  { mass: 2050, accel: 9.0,  maxSpeed: 34, brake: 28, grip: 5.7, steer: 0.92, drive: 'awd', fuelType: 'gas', tank: 75, burn: 0.100, offroad: 1.00 },
  hatch:    { mass: 1080, accel: 9.5,  maxSpeed: 34, brake: 29, grip: 6.3, steer: 1.00, drive: 'fwd', fuelType: 'ev',  tank: 45, burn: 0.065, offroad: 0.80 },
  pickup:   { mass: 2050, accel: 9.0,  maxSpeed: 34, brake: 28, grip: 5.8, steer: 0.92, drive: 'rwd', fuelType: 'gas', tank: 76, burn: 0.100, offroad: 0.92 },
  truck:    { mass: 8500, accel: 5.5,  maxSpeed: 24, brake: 21, grip: 4.7, steer: 0.82, drive: 'rwd', fuelType: 'gas', tank: 160, burn: 0.20, offroad: 0.72 },
  bus:      { mass: 11000, accel: 5.0, maxSpeed: 23, brake: 19, grip: 4.5, steer: 0.80, drive: 'rwd', fuelType: 'gas', tank: 150, burn: 0.20, offroad: 0.72 },
  limo:     { mass: 2100, accel: 9.0,  maxSpeed: 34, brake: 29, grip: 5.8, steer: 0.90, drive: 'rwd', fuelType: 'gas', tank: 80, burn: 0.105, offroad: 0.74 },
  taxi:     { mass: 1340, accel: 10.5, maxSpeed: 38, brake: 31, grip: 6.5, steer: 1.00, drive: 'fwd', fuelType: 'gas', tank: 50, burn: 0.070, offroad: 0.78 },
  police:   { mass: 1420, accel: 13.5, maxSpeed: 44, brake: 36, grip: 7.0, steer: 1.05, drive: 'awd', fuelType: 'gas', tank: 60, burn: 0.090, offroad: 0.78 },
  moto:     { mass: 230,  accel: 14.0, maxSpeed: 44, brake: 38, grip: 6.0, steer: 1.20, drive: 'rwd', fuelType: 'gas', tank: 16, burn: 0.035, offroad: 0.66 },
  bike:     { mass: 90,   accel: 3.8,  maxSpeed: 15, brake: 16, grip: 4.2, steer: 1.45, drive: 'rwd', fuelType: 'human', tank: 0, burn: 0, offroad: 0.88 }
};
var STYLE_NAMES = {
  coupe: '金湾 GT', sedan: '港都轿车', van: '港务面包车', supercar: '极光超跑', sport: '夜风跑车', muscle: '铁砧肌肉车',
  suv: '斯洛亚特 SUV', offroad: '红土越野', hatch: '海晶两厢', pickup: '苔原皮卡', truck: '黑锚重卡', bus: '斯洛亚特巴士',
  limo: '霓虹礼宾', taxi: '金湾出租', police: '斯洛亚特警车', moto: '海风摩托', bike: '岸线单车'
};

function extrudeCarProfile(pts, width, bth, bsz) {
  var shape = new T.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  var depth = Math.max(0.02, width - bth * 2);
  var geo = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: bth > 0 && bsz > 0, bevelThickness: bth, bevelSize: bsz, bevelSegments: 2, curveSegments: 4, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function buildCarMesh(colorHex, styleName) {
  var spec = CAR_SPECS[styleName] || CAR_SPECS.sedan;
  var g = new T.Group();
  var chassis = new T.Group(); g.add(chassis);
  var paint = new T.MeshStandardMaterial({ color: colorHex, metalness: 0.72, roughness: 0.27, envMapIntensity: 1.25 });
  var plate = plateMat;

  var body = new T.Mesh(extrudeCarProfile(spec.body, spec.width, 0.085, 0.07), paint);
  body.castShadow = true; body.receiveShadow = true; chassis.add(body);

  var ghW = spec.width - 0.05;
  var gh = new T.Mesh(extrudeCarProfile(spec.greenhouse, ghW, 0.022, 0.022), glassMat);
  gh.castShadow = true; chassis.add(gh);

  var chain = spec.greenhouse.slice(1, spec.greenhouse.length - 1);
  var roofPts = [];
  roofPts.push([chain[0][0] - 0.12, chain[0][1]]);
  roofPts.push([chain[chain.length - 1][0] + 0.1, chain[chain.length - 1][1]]);
  for (var ci = chain.length - 1; ci >= 0; ci--) roofPts.push([chain[ci][0], chain[ci][1] + 0.055]);
  var roof = new T.Mesh(extrudeCarProfile(roofPts, spec.width - 0.1, 0.02, 0.018), paint);
  roof.castShadow = true; chassis.add(roof);

  var px = ghW / 2 - 0.005;
  function addPillar(za, ya, zb, yb, thick) {
    var dz = zb - za, dy = yb - ya, len = Math.hypot(dz, dy);
    for (var s = -1; s <= 1; s += 2) {
      var m = new T.Mesh(new T.BoxGeometry(thick || 0.08, len, thick || 0.08), paint);
      m.position.set(s * px, (ya + yb) / 2, (za + zb) / 2);
      m.rotation.x = Math.atan2(dz, dy);
      chassis.add(m);
    }
  }
  var gpts = spec.greenhouse, gn = gpts.length;
  addPillar(gpts[0][0], gpts[0][1], gpts[1][0], gpts[1][1]);
  addPillar(gpts[gn - 2][0], gpts[gn - 2][1], gpts[gn - 1][0], gpts[gn - 1][1]);
  if (spec.bPillarZ !== undefined) {
    var bz = spec.bPillarZ;
    var roofY = spec.beltY + 0.36;
    for (var bi = 1; bi < gn - 1; bi++) {
      if (gpts[bi][0] <= bz && gpts[bi + 1][0] >= bz) {
        roofY = gpts[bi][1] + (gpts[bi + 1][1] - gpts[bi][1]) * ((bz - gpts[bi][0]) / Math.max(0.001, gpts[bi + 1][0] - gpts[bi][0]));
        break;
      }
    }
    addPillar(bz, spec.beltY, bz, roofY, 0.064);
  }

  var wheels = [];
  function addWheel(side, z, front) {
    var pivot = new T.Group();
    pivot.position.set(side * (spec.width / 2 - 0.04), 0.37, z);
    g.add(pivot);
    var spin = new T.Group(); pivot.add(spin);
    var tire = new T.Mesh(tireGeo, tireMat); tire.castShadow = true; spin.add(tire);
    var rim = new T.Mesh(rimGeo, rimMat); spin.add(rim);
    var hub = new T.Mesh(hubGeo, chromeMat); spin.add(hub);
    for (var k = 0; k < 5; k++) { var sp = new T.Mesh(spokeGeo, rimMat); sp.rotation.x = k * Math.PI * 0.4; spin.add(sp); }
    wheels.push({ pivot: pivot, spin: spin, front: front });
  }
  addWheel(-1, spec.axF, true); addWheel(1, spec.axF, true);
  addWheel(-1, -spec.axR, false); addWheel(1, -spec.axR, false);

  var half = spec.width / 2;
  var under = new T.Mesh(new T.BoxGeometry(spec.width - 0.3, 0.14, spec.frontZ - spec.rearZ - 0.75), carTrimMat);
  under.position.set(0, 0.28, (spec.frontZ + spec.rearZ) / 2); chassis.add(under);
  for (var sd = -1; sd <= 1; sd += 2) {
    var skirt = new T.Mesh(new T.BoxGeometry(0.06, 0.1, spec.axF + spec.axR - 0.7), carTrimMat);
    skirt.position.set(sd * (half + 0.005), 0.3, (spec.axF - spec.axR) / 2 - 0.02); chassis.add(skirt);
  }
  var splitter = new T.Mesh(new T.BoxGeometry(spec.width - 0.22, 0.07, 0.22), carTrimMat);
  splitter.position.set(0, 0.26, spec.frontZ - 0.02); chassis.add(splitter);
  var diffuser = new T.Mesh(new T.BoxGeometry(spec.width - 0.3, 0.1, 0.16), carTrimMat);
  diffuser.position.set(0, 0.27, spec.rearZ + 0.02); chassis.add(diffuser);

  var grille = new T.Mesh(new T.BoxGeometry(spec.width * 0.5, 0.16, 0.06), carTrimMat);
  grille.position.set(0, spec.headY - 0.2, spec.frontZ - 0.01); chassis.add(grille);
  for (var gi = -1; gi <= 1; gi++) {
    var gs = new T.Mesh(new T.BoxGeometry(spec.width * 0.46, 0.018, 0.07), chromeMat);
    gs.position.set(0, spec.headY - 0.2 + gi * 0.045, spec.frontZ - 0.005); chassis.add(gs);
  }

  var headMat = headLampMat.clone();
  var headGlows = [];
  for (var l = -1; l <= 1; l += 2) {
    var hl = new T.Mesh(new T.BoxGeometry(0.34, 0.085, 0.06), headMat);
    hl.position.set(l * half * 0.56, spec.headY, spec.frontZ + 0.015);
    chassis.add(hl);
    var hg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xfff2d2, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }));
    hg.scale.set(1.15, 0.55, 1);
    hg.position.set(l * half * 0.56, spec.headY, spec.frontZ + 0.12);
    chassis.add(hg); headGlows.push(hg);
  }
  var tailMat = new T.MeshStandardMaterial({ color: 0x35000c, emissive: 0xff1f4d, emissiveIntensity: 1.5, roughness: 0.25 });
  var tailGlows = [];
  var tl1 = new T.Mesh(new T.BoxGeometry(spec.width * 0.44, 0.07, 0.055), tailMat);
  tl1.position.set(0, spec.tailY, spec.rearZ - 0.01); chassis.add(tl1);
  for (var t2 = -1; t2 <= 1; t2 += 2) {
    var tg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff2d55, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
    tg.scale.set(1.0, 0.5, 1);
    tg.position.set(t2 * half * 0.55, spec.tailY, spec.rearZ - 0.1);
    chassis.add(tg); tailGlows.push(tg);
  }

  for (var mi = -1; mi <= 1; mi += 2) {
    var mir = new T.Mesh(new T.BoxGeometry(0.15, 0.085, 0.075), paint);
    mir.position.set(mi * (half + 0.085), spec.beltY + 0.07, spec.axF - 0.42);
    chassis.add(mir);
    var stalk = new T.Mesh(new T.BoxGeometry(0.09, 0.035, 0.05), carTrimMat);
    stalk.position.set(mi * (half + 0.02), spec.beltY + 0.05, spec.axF - 0.42);
    chassis.add(stalk);
  }
  for (var di = -1; di <= 1; di += 2) {
    var dh = new T.Mesh(new T.BoxGeometry(0.025, 0.03, 0.18), chromeMat);
    dh.position.set(di * (half + 0.012), spec.beltY - 0.14, -0.25);
    chassis.add(dh);
  }
  for (var ei = -1; ei <= 1; ei += 2) {
    var ex = new T.Mesh(new T.CylinderGeometry(0.045, 0.05, 0.2, 10), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(ei * 0.36, 0.265, spec.rearZ - 0.02);
    chassis.add(ex);
  }
  var plR = new T.Mesh(new T.BoxGeometry(0.44, 0.11, 0.02), plate);
  plR.position.set(0, spec.beltY - 0.34, spec.rearZ - 0.05); chassis.add(plR);
  var plF = new T.Mesh(new T.BoxGeometry(0.44, 0.11, 0.02), plate);
  plF.position.set(0, 0.42, spec.frontZ + 0.03); chassis.add(plF);

  if (spec.spoiler) {
    var wing = new T.Mesh(new T.BoxGeometry(spec.width - 0.34, 0.045, 0.24), paint);
    wing.position.set(0, spec.beltY + 0.22, spec.rearZ + 0.1);
    wing.rotation.x = 0.12; chassis.add(wing);
    for (var wi = -1; wi <= 1; wi += 2) {
      var strut = new T.Mesh(new T.BoxGeometry(0.055, 0.22, 0.1), carTrimMat);
      strut.position.set(wi * 0.6, spec.beltY + 0.11, spec.rearZ + 0.12);
      chassis.add(strut);
    }
  }

  var glow = new T.Mesh(new T.PlaneGeometry(spec.frontZ - spec.rearZ + 0.7, spec.width + 0.55), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.045; // 车底光圈不再显示（此前像一圈碰撞盒）

  var roofTop = 0; for (var rt = 0; rt < gpts.length; rt++) roofTop = Math.max(roofTop, gpts[rt][1]);
  if (spec.taxi) {
    var sign = new T.Mesh(new T.BoxGeometry(0.66, 0.2, 0.26), new T.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb81f, emissiveIntensity: 0.9, roughness: 0.4 }));
    sign.position.set(0, roofTop + 0.17, -0.15); chassis.add(sign);
  }
  if (spec.police) {
    var bar = new T.Group(); bar.position.set(0, roofTop + 0.14, -0.05);
    var lb = new T.Mesh(new T.BoxGeometry(0.38, 0.15, 0.22), new T.MeshStandardMaterial({ color: 0x2f7bff, emissive: 0x2f7bff, emissiveIntensity: 2.2 }));
    lb.position.x = -0.21; bar.add(lb);
    var rb = new T.Mesh(new T.BoxGeometry(0.38, 0.15, 0.22), new T.MeshStandardMaterial({ color: 0xff2d55, emissive: 0xff2d55, emissiveIntensity: 2.2 }));
    rb.position.x = 0.21; bar.add(rb);
    chassis.add(bar);
  }
  if (spec.bed) {
    var bedLen = Math.abs(spec.rearZ) * 0.62;
    var bed = new T.Mesh(new T.BoxGeometry(spec.width * 0.82, 0.1, bedLen), carTrimMat);
    bed.position.set(0, spec.beltY + 0.045, spec.rearZ + bedLen * 0.5 + 0.05); chassis.add(bed);
    for (var bs = -1; bs <= 1; bs += 2) {
      var rail = new T.Mesh(new T.BoxGeometry(0.08, 0.2, bedLen), paint);
      rail.position.set(bs * spec.width * 0.39, spec.beltY + 0.13, spec.rearZ + bedLen * 0.5 + 0.05); chassis.add(rail);
    }
  }
  try { addCarInterior(chassis, spec, paint, styleName); } catch (e) {}
  try { mergeChassisByMaterial(chassis); } catch (e) {}
  chassis.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return { group: g, chassis: chassis, body: body, cabin: gh, bodyMat: paint, glow: glow, wheels: wheels, headMat: headMat, tailMat: tailMat, headGlows: headGlows, tailGlows: tailGlows, spec: spec };
}



/* 将静态车身零件按材质合并，降低 draw call（车内饰、公交零件很多） */
function mergeChassisByMaterial(chassis) {
  if (!chassis || chassis.userData.__merged) return;
  chassis.updateMatrixWorld(true);
  var buckets = {}, order = [], dead = [];
  chassis.traverse(function (o) {
    if (!o.isMesh || !o.geometry || Array.isArray(o.material)) return;
    if (o.userData && o.userData.noMerge) return;
    var mat = o.material, key = mat.uuid;
    if (!buckets[key]) { buckets[key] = { mat: mat, geos: [] }; order.push(key); }
    var g2 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g2.applyMatrix4(o.matrixWorld);
    if (!g2.attributes.normal) g2.computeVertexNormals();
    buckets[key].geos.push(g2);
    dead.push(o);
  });
  for (var i = 0; i < dead.length; i++) if (dead[i].parent) dead[i].parent.remove(dead[i]);
  for (var k = 0; k < order.length; k++) {
    var bk = buckets[order[k]], geos = bk.geos;
    var total = 0;
    for (var j = 0; j < geos.length; j++) total += geos[j].attributes.position.count;
    var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    var offV = 0;
    for (var j2 = 0; j2 < geos.length; j2++) {
      var gg = geos[j2], pa = gg.attributes.position.array, na = gg.attributes.normal.array;
      pos.set(pa, offV * 3); nor.set(na, offV * 3);
      if (gg.attributes.uv) uv.set(gg.attributes.uv.array, offV * 2);
      offV += gg.attributes.position.count;
      gg.dispose();
    }
    var mgeo = new T.BufferGeometry();
    mgeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    mgeo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    mgeo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    mgeo.computeBoundingSphere();
    var mesh = new T.Mesh(mgeo, bk.mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    chassis.add(mesh);
  }
  chassis.userData.__merged = true;
}

/* ---------------- 汽车内饰 ---------------- */
var carSeatMatA = new T.MeshStandardMaterial({ color: 0x1d2432, roughness: 0.92 });
var carSeatMatB = new T.MeshStandardMaterial({ color: 0x313a4e, roughness: 0.9 });
var carDashMat = new T.MeshStandardMaterial({ color: 0x11151f, roughness: 0.55, metalness: 0.25 });
var carScreenMat = new T.MeshBasicMaterial({ color: 0x4df0ff });
var carFloorMat = new T.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.95 });

function addCarInterior(chassis, spec, paint, styleName) {
  if (!spec.body || !spec.greenhouse) return;
  var gpts = spec.greenhouse, gn = gpts.length;
  var half = spec.width / 2;
  var frontBase = gpts[gn - 1][0], rearBase = gpts[0][0];
  var dashZ = frontBase - 0.28;
  var eyeY = spec.beltY + 0.36;
  // 仪表台
  var dash = new T.Mesh(new T.BoxGeometry(spec.width - 0.22, 0.2, 0.42), carDashMat);
  dash.position.set(0, spec.beltY + 0.12, dashZ); chassis.add(dash);
  var dtop = new T.Mesh(new T.BoxGeometry(spec.width - 0.34, 0.06, 0.26), carSeatMatB);
  dtop.position.set(0, spec.beltY + 0.24, dashZ); chassis.add(dtop);
  // 中控屏
  var screen = new T.Mesh(new T.BoxGeometry(0.34, 0.16, 0.02), carScreenMat);
  screen.position.set(0.02, spec.beltY + 0.27, dashZ - 0.16); screen.rotation.x = -0.35; chassis.add(screen);
  // 方向盘（左舵）
  var wheelGrp = new T.Group(); wheelGrp.position.set(-0.37, spec.beltY + 0.34, dashZ - 0.26); wheelGrp.rotation.x = -1.02;
  var sw = new T.Mesh(new T.TorusGeometry(0.17, 0.028, 8, 18), carTrimMat); wheelGrp.add(sw);
  var swh = new T.Mesh(new T.BoxGeometry(0.31, 0.035, 0.035), carTrimMat); wheelGrp.add(swh);
  var swv = new T.Mesh(new T.BoxGeometry(0.035, 0.31, 0.035), carTrimMat); wheelGrp.add(swv);
  var hub = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.06, 10), chromeMat); hub.rotation.x = Math.PI / 2; wheelGrp.add(hub);
  sw.userData.noMerge = true; swh.userData.noMerge = true; swv.userData.noMerge = true; hub.userData.noMerge = true;
  chassis.add(wheelGrp);
  chassis.userData.steerWheel = wheelGrp;
  // v9 车内细节：遮阳板、后视镜、脚垫、门板储物槽与扶手
  var sunVisorL = new T.Mesh(new T.BoxGeometry(0.34, 0.02, 0.16), carSeatMatB); sunVisorL.position.set(-0.36, spec.beltY + 0.5, dashZ + 0.16); sunVisorL.rotation.x = 0.35; chassis.add(sunVisorL);
  var sunVisorR = sunVisorL.clone(); sunVisorR.position.x = 0.36; chassis.add(sunVisorR);
  var rearMirror = new T.Mesh(new T.BoxGeometry(0.22, 0.06, 0.03), carTrimMat); rearMirror.position.set(0, spec.beltY + 0.47, dashZ + 0.1); chassis.add(rearMirror);
  var matL = new T.Mesh(new T.BoxGeometry(0.5, 0.02, 0.66), carFloorMat); matL.position.set(-0.38, spec.beltY - 0.05, dashZ - 0.86); chassis.add(matL);
  var matR = matL.clone(); matR.position.x = 0.38; chassis.add(matR);
  for (var dv = -1; dv <= 1; dv += 2) {
    var doorPocket = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 1.4), carDashMat); doorPocket.position.set(dv * (half - 0.16), spec.beltY - 0.02, (frontBase + rearBase) / 2 + 0.2); chassis.add(doorPocket);
    var armRest = new T.Mesh(new T.BoxGeometry(0.08, 0.05, 0.7), carSeatMatB); armRest.position.set(dv * (half - 0.15), spec.beltY + 0.09, (frontBase + rearBase) / 2 + 0.2); chassis.add(armRest);
  }
  // 排挡
  var gear = new T.Mesh(new T.BoxGeometry(0.07, 0.2, 0.07), chromeMat); gear.position.set(0.01, spec.beltY + 0.28, dashZ - 0.62); gear.rotation.x = -0.2; chassis.add(gear);
  var consoleBox = new T.Mesh(new T.BoxGeometry(0.24, 0.26, 0.9), carDashMat); consoleBox.position.set(0, spec.beltY - 0.02, dashZ - 0.48); chassis.add(consoleBox);
  // 前排座椅
  var seatBaseY = spec.beltY + 0.02;
  function seat(x, z, w, depth, tilted) {
    var base = new T.Mesh(new T.BoxGeometry(w, 0.14, depth), carSeatMatA);
    base.position.set(x, seatBaseY + 0.06, z); chassis.add(base);
    var back = new T.Mesh(new T.BoxGeometry(w, 0.62, 0.13), carSeatMatA);
    back.position.set(x, seatBaseY + 0.42, z - depth / 2 + 0.03); back.rotation.x = -0.16; chassis.add(back);
    var head = new T.Mesh(new T.BoxGeometry(w * 0.62, 0.2, 0.11), carSeatMatB);
    head.position.set(x, seatBaseY + 0.8, z - depth / 2 - 0.06); head.rotation.x = -0.16; chassis.add(head);
  }
  seat(-0.38, dashZ - 0.9, 0.5, 0.5, 0); seat(0.38, dashZ - 0.9, 0.5, 0.5, 0);
  // 后排
  var benchZ = rearBase + Math.min(0.95, (frontBase - rearBase) * 0.32);
  if (frontBase - rearBase > 1.8) {
    var bw = Math.min(spec.width - 0.34, 1.45);
    var bb = new T.Mesh(new T.BoxGeometry(bw, 0.14, 0.55), carSeatMatA); bb.position.set(0, seatBaseY + 0.06, benchZ); chassis.add(bb);
    var bk = new T.Mesh(new T.BoxGeometry(bw, 0.6, 0.13), carSeatMatA); bk.position.set(0, seatBaseY + 0.4, benchZ - 0.32); bk.rotation.x = -0.18; chassis.add(bk);
    for (var hh = -1; hh <= 1; hh += 2) {
      var hr = new T.Mesh(new T.BoxGeometry(bw * 0.3, 0.19, 0.1), carSeatMatB); hr.position.set(hh * bw * 0.26, seatBaseY + 0.76, benchZ - 0.38); hr.rotation.x = -0.18; chassis.add(hr);
    }
    if (spec.bed) {
      var tray = new T.Mesh(new T.BoxGeometry(spec.width - 0.25, 0.05, Math.abs(spec.rearZ) * 0.55), carFloorMat);
      tray.position.set(0, spec.beltY + 0.05, spec.rearZ + Math.abs(spec.rearZ) * 0.3); chassis.add(tray);
    } else {
      var rearShelf = new T.Mesh(new T.BoxGeometry(spec.width - 0.3, 0.06, Math.abs(rearBase) * 0.55), carFloorMat);
      rearShelf.position.set(0, spec.beltY + 0.02, (rearBase + benchZ - 0.3) / 2 - 0.15); chassis.add(rearShelf);
    }
  }
  // 顶灯
  var roofLight = new T.Mesh(new T.BoxGeometry(0.26, 0.025, 0.46), new T.MeshBasicMaterial({ color: 0xfff2cf }));
  roofLight.position.set(0, spec.beltY + 0.52, 0.0); chassis.add(roofLight);
  // 警车驾驶位：警员（蓝制服 + 警帽），让车内不再是空座
  if (styleName === 'police') {
    var dTorso = new T.Mesh(new T.BoxGeometry(0.42, 0.5, 0.26), new T.MeshStandardMaterial({ color: 0x2f6bff, roughness: 0.75 }));
    dTorso.position.set(-0.38, spec.beltY + 0.62, dashZ - 0.88); chassis.add(dTorso);
    var dHead = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), new T.MeshStandardMaterial({ color: 0xd8a37c, roughness: 0.8 }));
    dHead.position.set(-0.38, spec.beltY + 1.03, dashZ - 0.9); chassis.add(dHead);
    var dCap = new T.Mesh(new T.BoxGeometry(0.3, 0.08, 0.3), new T.MeshStandardMaterial({ color: 0x101b33, roughness: 0.6 }));
    dCap.position.set(-0.38, spec.beltY + 1.18, dashZ - 0.9); chassis.add(dCap);
  }
  // 门内侧把手/饰条
  for (var ds = -1; ds <= 1; ds += 2) {
    var strip = new T.Mesh(new T.BoxGeometry(0.025, 0.035, frontBase - rearBase - 0.8), chromeMat);
    strip.position.set(ds * (half - 0.07), spec.beltY + 0.08, (frontBase + rearBase) / 2); chassis.add(strip);
  }
}

/* ---------------- 斯洛亚特巴士（专用模型，可第一人称进入驾驶位） ---------------- */
function makeBusCanvasTexture(text, sub, colorCss, w, h) {
  var cv = document.createElement('canvas'); cv.width = w || 512; cv.height = h || 96;
  var g = cv.getContext('2d');
  g.fillStyle = '#050a12'; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = colorCss; g.lineWidth = 4; g.strokeRect(3, 3, cv.width - 6, cv.height - 6);
  g.fillStyle = '#ffd54a'; g.font = 'bold 62px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(text || 'BUS', 18, cv.height / 2 - 2);
  if (sub) { g.fillStyle = '#e8fbff'; g.font = 'bold 38px sans-serif'; g.textAlign = 'right'; g.fillText(sub, cv.width - 16, cv.height / 2); }
  var tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; return tx;
}

function buildBusMesh(colorHex, busName) {
  var spec = CAR_SPECS.bus;
  var g = new T.Group(), chassis = new T.Group(); g.add(chassis);
  var paint = new T.MeshStandardMaterial({ color: colorHex, metalness: 0.55, roughness: 0.32, envMapIntensity: 1.1 });
  var cream = new T.MeshStandardMaterial({ color: 0xe8edf4, metalness: 0.25, roughness: 0.45 });
  var dark = new T.MeshStandardMaterial({ color: 0x0c111a, roughness: 0.55, metalness: 0.35 });
  var floorMat = new T.MeshStandardMaterial({ color: 0x121722, roughness: 0.95 });
  var seatA = new T.MeshStandardMaterial({ color: 0x1a3b6e, roughness: 0.9 });
  var seatB = new T.MeshStandardMaterial({ color: 0x2c5e9e, roughness: 0.9 });
  var seatFrame = new T.MeshStandardMaterial({ color: 0x0e1320, roughness: 0.6, metalness: 0.4 });
  var ledMat = new T.MeshBasicMaterial({ color: 0xdff8ff });
  var routeTxt = (busName || '公交').replace('公交 ', '').split(' · ')[0];
  var routeSub = (busName || '').split(' · ')[1] || '斯洛亚特公交';
  var colorCss = '#' + ('000000' + (colorHex >>> 0).toString(16)).slice(-6);

  // 车身下半壳
  var lower = new T.Mesh(extrudeCarProfile(spec.body, spec.width, 0.09, 0.07), paint);
  lower.castShadow = true; lower.receiveShadow = true; chassis.add(lower);
  // 车身中段/上半围板（喷漆）
  var upper = new T.Mesh(new T.BoxGeometry(2.44, 1.28, 9.42), paint); upper.position.set(0, 2.18, -0.08); upper.castShadow = true; chassis.add(upper);
  // 车顶
  var roof = new T.Mesh(new T.BoxGeometry(2.5, 0.16, 9.44), cream); roof.position.set(0, 2.88, -0.08); roof.castShadow = true; chassis.add(roof);
  var roofLip = new T.Mesh(new T.BoxGeometry(2.54, 0.08, 9.5), dark); roofLip.position.set(0, 2.78, -0.08); chassis.add(roofLip);
  // 车顶空调/电池包
  var ac = new T.Mesh(new T.BoxGeometry(1.45, 0.22, 2.6), cream); ac.position.set(0, 3.07, -1.4); chassis.add(ac);
  var acGrille = new T.Mesh(new T.BoxGeometry(1.1, 0.06, 2.0), dark); acGrille.position.set(0, 3.19, -1.4); chassis.add(acGrille);
  for (var rh = 0; rh < 3; rh++) { var hatch = new T.Mesh(new T.BoxGeometry(0.62, 0.045, 0.72), dark); hatch.position.set(0, 3.0, 1.6 + rh * 1.0); chassis.add(hatch); }

  // 侧窗玻璃（每侧 6 块，窗间留喷漆立柱）
  var winZ = [-3.95, -2.62, -1.29, 0.04, 1.37, 2.7];
  for (var ws = -1; ws <= 1; ws += 2) {
    for (var wi = 0; wi < winZ.length; wi++) {
      var wz = winZ[wi];
      if (ws === -1 && (Math.abs(wz - 3.75) < 0.8 || Math.abs(wz + 1.65) < 0.8)) continue; // 右侧车门位置留空
      var pane = new T.Mesh(new T.BoxGeometry(0.035, 1.02, 1.19), glassMat); pane.position.set(ws * 1.223, 2.18, wz); chassis.add(pane);
    }
    // 车窗上下沿亮条
    var sill = new T.Mesh(new T.BoxGeometry(0.03, 0.045, 9.2), chromeMat); sill.position.set(ws * 1.24, 1.66, -0.1); chassis.add(sill);
    var topRail = new T.Mesh(new T.BoxGeometry(0.03, 0.045, 9.2), chromeMat); topRail.position.set(ws * 1.24, 2.72, -0.1); chassis.add(topRail);
    // 侧面线路牌
    var sideSign = new T.Mesh(new T.PlaneGeometry(1.35, 0.28), new T.MeshBasicMaterial({ map: makeBusCanvasTexture(routeTxt, routeSub, colorCss, 512, 96) }));
    sideSign.position.set(ws * 1.247, 1.42, 3.15); sideSign.rotation.y = ws > 0 ? Math.PI / 2 : -Math.PI / 2; chassis.add(sideSign);
  }

  // 右侧车门（局部 -x 侧）：前门+后门
  function makeDoor(zPos, width) {
    var frame = new T.Mesh(new T.BoxGeometry(0.06, 2.25, width), dark); frame.position.set(-1.235, 1.53, zPos); chassis.add(frame);
    var glass = new T.Mesh(new T.BoxGeometry(0.075, 1.38, width - 0.16), glassMat); glass.position.set(-1.25, 1.85, zPos); chassis.add(glass);
    var split = new T.Mesh(new T.BoxGeometry(0.085, 1.42, 0.04), dark); split.position.set(-1.25, 1.85, zPos); chassis.add(split);
    var step = new T.Mesh(new T.BoxGeometry(0.34, 0.06, width), dark); step.position.set(-1.35, 0.5, zPos); chassis.add(step);
    for (var hl2 = -1; hl2 <= 1; hl2 += 2) { var hnd = new T.Mesh(new T.BoxGeometry(0.05, 0.3, 0.045), chromeMat); hnd.position.set(-1.285, 1.72, zPos + hl2 * 0.12); chassis.add(hnd); }
  }
  makeDoor(3.75, 1.12); makeDoor(-1.65, 1.12);

  // 前挡风+后窗
  var wsGlass = new T.Mesh(new T.BoxGeometry(2.28, 1.2, 0.05), glassMat); wsGlass.position.set(0, 2.26, 4.77); wsGlass.rotation.x = -0.06; chassis.add(wsGlass);
  var wsTop = new T.Mesh(new T.BoxGeometry(2.36, 0.12, 0.16), paint); wsTop.position.set(0, 2.86, 4.68); chassis.add(wsTop);
  var rearGlass = new T.Mesh(new T.BoxGeometry(2.02, 0.86, 0.05), glassMat); rearGlass.position.set(0, 2.3, -4.74); chassis.add(rearGlass);
  var rearPanel = new T.Mesh(new T.BoxGeometry(2.32, 0.72, 0.05), paint); rearPanel.position.set(0, 1.27, -4.77); chassis.add(rearPanel);
  // 前脸保险杠/格栅/车灯
  var bumperF = new T.Mesh(new T.BoxGeometry(2.46, 0.22, 0.22), dark); bumperF.position.set(0, 0.62, 4.86); chassis.add(bumperF);
  var grille = new T.Mesh(new T.BoxGeometry(1.1, 0.2, 0.05), dark); grille.position.set(0, 0.95, 4.88); chassis.add(grille);
  var headMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 2.4, roughness: 0.2 });
  var tailMat = new T.MeshStandardMaterial({ color: 0x35000c, emissive: 0xff1f4d, emissiveIntensity: 1.7, roughness: 0.25 });
  var headGlows = [], tailGlows = [];
  for (var l = -1; l <= 1; l += 2) {
    var lamp = new T.Mesh(new T.BoxGeometry(0.46, 0.15, 0.06), headMat); lamp.position.set(l * 0.86, 0.96, 4.9); chassis.add(lamp);
    var hg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xfff2d2, transparent: true, opacity: 0.65, blending: T.AdditiveBlending, depthWrite: false }));
    hg.scale.set(1.25, 0.62, 1); hg.position.set(l * 0.86, 0.96, 5.0); chassis.add(hg); headGlows.push(hg);
    var tl = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.06), tailMat); tl.position.set(l * 0.98, 1.3, -4.86); chassis.add(tl);
    var tg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff2d55, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false }));
    tg.scale.set(0.8, 0.7, 1); tg.position.set(l * 0.98, 1.3, -4.96); chassis.add(tg); tailGlows.push(tg);
  }
  // 线路显示屏（前、后、左前）
  var frontSign = new T.Mesh(new T.PlaneGeometry(2.05, 0.34), new T.MeshBasicMaterial({ map: makeBusCanvasTexture(routeTxt, routeSub, colorCss, 512, 96) }));
  frontSign.position.set(0, 2.83, 4.81); chassis.add(frontSign);
  var rearSign = new T.Mesh(new T.PlaneGeometry(1.2, 0.26), new T.MeshBasicMaterial({ map: makeBusCanvasTexture(routeTxt, routeSub, colorCss, 512, 96) }));
  rearSign.position.set(0, 2.62, -4.83); rearSign.rotation.y = Math.PI; chassis.add(rearSign);
  var plate1 = new T.Mesh(new T.BoxGeometry(0.5, 0.13, 0.02), plateMat); plate1.position.set(0, 0.63, 4.98); chassis.add(plate1);
  var plate2 = new T.Mesh(new T.BoxGeometry(0.5, 0.13, 0.02), plateMat); plate2.position.set(0, 0.63, -4.9); plate2.rotation.y = Math.PI; chassis.add(plate2);
  // 雨刷
  for (var wp2 = -1; wp2 <= 1; wp2 += 2) { var wiper = new T.Mesh(new T.BoxGeometry(0.04, 0.68, 0.035), dark); wiper.position.set(wp2 * 0.5, 2.0, 4.84); wiper.rotation.z = wp2 * 0.5; chassis.add(wiper); }

  // 车轮（前 2 + 后双轴 4）
  var busTireGeo = new T.CylinderGeometry(0.48, 0.48, 0.32, 20, 1); busTireGeo.rotateZ(Math.PI / 2);
  var busRimGeo = new T.CylinderGeometry(0.29, 0.29, 0.33, 16); busRimGeo.rotateZ(Math.PI / 2);
  var busHubGeo = new T.CylinderGeometry(0.1, 0.1, 0.35, 12); busHubGeo.rotateZ(Math.PI / 2);
  var busSpokeGeo = new T.BoxGeometry(0.34, 0.075, 0.5);
  var wheels = [];
  function addBusWheel(sx, z, front) {
    var pivot = new T.Group(); pivot.position.set(sx, 0.48, z); g.add(pivot);
    var spin = new T.Group(); pivot.add(spin);
    var tire = new T.Mesh(busTireGeo, tireMat); tire.castShadow = true; spin.add(tire);
    var rim = new T.Mesh(busRimGeo, rimMat); spin.add(rim);
    var hub = new T.Mesh(busHubGeo, chromeMat); spin.add(hub);
    for (var k = 0; k < 5; k++) { var sp = new T.Mesh(busSpokeGeo, rimMat); sp.rotation.x = k * Math.PI * 0.4; spin.add(sp); }
    wheels.push({ pivot: pivot, spin: spin, front: front });
  }
  for (var sx = -1; sx <= 1; sx += 2) { addBusWheel(sx * 1.18, 3.0, true); addBusWheel(sx * 1.18, -2.35, false); addBusWheel(sx * 1.18, -3.45, false); }
  // 轮拱
  for (var sx2 = -1; sx2 <= 1; sx2 += 2) {
    var archF = new T.Mesh(new T.BoxGeometry(0.12, 0.85, 1.25), dark); archF.position.set(sx2 * 1.25, 0.85, 3.0); chassis.add(archF);
    var archR = new T.Mesh(new T.BoxGeometry(0.12, 0.85, 2.25), dark); archR.position.set(sx2 * 1.25, 0.85, -2.9); chassis.add(archR);
  }

  // 车内：地板、通道、灯带
  var floor = new T.Mesh(new T.BoxGeometry(2.26, 0.08, 9.1), floorMat); floor.position.set(0, 0.5, -0.08); chassis.add(floor);
  var aisle = new T.Mesh(new T.BoxGeometry(0.78, 0.025, 8.9), new T.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.85 })); aisle.position.set(0, 0.56, -0.1); chassis.add(aisle);
  for (var cl = -1; cl <= 1; cl += 2) {
    var ceilLight = new T.Mesh(new T.BoxGeometry(0.16, 0.03, 8.0), new T.MeshBasicMaterial({ color: 0xd8fbff })); ceilLight.position.set(cl * 0.62, 2.78, -0.1); chassis.add(ceilLight);
  }
  // 司机区：左舵（局部 -x 侧）、仪表台、方向盘、座椅
  var dash = new T.Mesh(new T.BoxGeometry(2.1, 0.34, 0.42), dark); dash.position.set(0, 1.62, 4.28); chassis.add(dash);
  var cluster = new T.Mesh(new T.BoxGeometry(0.5, 0.24, 0.03), new T.MeshBasicMaterial({ color: 0x39d8ff })); cluster.position.set(-0.72, 1.78, 4.08); cluster.rotation.x = -0.3; chassis.add(cluster);
  var busWheel = new T.Group(); busWheel.position.set(-0.72, 1.82, 4.05); busWheel.rotation.x = -0.95;
  busWheel.add(new T.Mesh(new T.TorusGeometry(0.26, 0.035, 8, 22), dark));
  var bwh = new T.Mesh(new T.BoxGeometry(0.5, 0.05, 0.05), dark); busWheel.add(bwh);
  var bwv = new T.Mesh(new T.BoxGeometry(0.05, 0.5, 0.05), dark); busWheel.add(bwv);
  busWheel.children.forEach(function (o) { if (o.userData) o.userData.noMerge = true; });
  chassis.add(busWheel);
  chassis.userData.steerWheel = busWheel;
  var col = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.5, 8), dark); col.rotation.x = -1.0; col.position.set(-0.72, 1.72, 4.22); chassis.add(col);
  var driverSeat = new T.Group(); driverSeat.position.set(-0.72, 0.58, 3.45);
  var dsBase = new T.Mesh(new T.BoxGeometry(0.62, 0.14, 0.56), seatFrame); dsBase.position.y = 0.36; driverSeat.add(dsBase);
  var dsBack = new T.Mesh(new T.BoxGeometry(0.62, 0.78, 0.14), seatA); dsBack.position.set(0, 0.78, -0.27); dsBack.rotation.x = -0.12; driverSeat.add(dsBack);
  var dsHead = new T.Mesh(new T.BoxGeometry(0.4, 0.24, 0.13), seatB); dsHead.position.set(0, 1.23, -0.33); driverSeat.add(dsHead);
  var dsStand = new T.Mesh(new T.BoxGeometry(0.34, 0.3, 0.34), dark); dsStand.position.y = 0.14; driverSeat.add(dsStand);
  chassis.add(driverSeat);
  // 投币/刷卡机
  var fareBox = new T.Mesh(new T.BoxGeometry(0.3, 0.72, 0.3), dark); fareBox.position.set(0.55, 1.05, 3.72); chassis.add(fareBox);
  var fareLed = new T.Mesh(new T.BoxGeometry(0.22, 0.12, 0.02), new T.MeshBasicMaterial({ color: 0x49ff9a })); fareLed.position.set(0.55, 1.32, 3.86); chassis.add(fareLed);
  // 乘客座椅（每排两侧双人座，右侧避开车门）
  var rowsZ = [2.75, 1.95, 1.15, 0.35, -0.45, -1.25, -2.05, -2.85, -3.65];
  rowsZ.forEach(function (rz, ri) {
    for (var side = -1; side <= 1; side += 2) {
      if (side === -1 && (Math.abs(rz - 3.75) < 0.9 || Math.abs(rz + 1.65) < 0.95)) continue;
      var bx = side * 0.75;
      var base = new T.Mesh(new T.BoxGeometry(0.86, 0.12, 0.5), ri % 2 ? seatA : seatB); base.position.set(bx, 0.98, rz); chassis.add(base);
      var back = new T.Mesh(new T.BoxGeometry(0.86, 0.58, 0.12), ri % 2 ? seatA : seatB); back.position.set(bx, 1.28, rz - 0.3); back.rotation.x = -0.15; chassis.add(back);
      var top = new T.Mesh(new T.BoxGeometry(0.86, 0.07, 0.07), new T.MeshStandardMaterial({ color: 0xffc94a, roughness: 0.7 })); top.position.set(bx, 1.57, rz - 0.34); chassis.add(top);
      var frame = new T.Mesh(new T.BoxGeometry(0.1, 0.42, 0.1), seatFrame); frame.position.set(bx + side * 0.32, 0.77, rz - 0.1); chassis.add(frame);
    }
  });
  // 扶手杆与吊环
  var poleGeo = new T.CylinderGeometry(0.028, 0.028, 2.2, 8);
  var poleXs = [-0.36, 0.36];
  [3.05, 1.7, 0.35, -1.0, -2.4, -3.9].forEach(function (pz) {
    for (var pi2 = 0; pi2 < poleXs.length; pi2++) {
      var pole = new T.Mesh(poleGeo, chromeMat); pole.position.set(poleXs[pi2], 1.66, pz); chassis.add(pole);
      var btn = new T.Mesh(new T.BoxGeometry(0.07, 0.18, 0.07), new T.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb61f, emissiveIntensity: 0.5 })); btn.position.set(poleXs[pi2], 1.25, pz + 0.05); chassis.add(btn);
    }
  });
  for (var hr2 = -1; hr2 <= 1; hr2 += 2) {
    var rail = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 8.4), chromeMat); rail.position.set(hr2 * 0.36, 2.68, -0.2); chassis.add(rail);
    for (var ringZ = -4.0; ringZ <= 3.8; ringZ += 1.2) {
      var ring = new T.Mesh(new T.TorusGeometry(0.09, 0.018, 6, 12), chromeMat); ring.position.set(hr2 * 0.36, 2.52, ringZ); ring.rotation.y = Math.PI / 2; chassis.add(ring);
    }
  }
  // 内壁装饰/广告牌
  for (var ad = -1; ad <= 1; ad += 2) {
    var adBoard = new T.Mesh(new T.PlaneGeometry(1.5, 0.6), new T.MeshBasicMaterial({ color: ad > 0 ? 0x2a88c8 : 0xff5a9a }));
    adBoard.position.set(ad * 1.19, 1.9, -2.6); adBoard.rotation.y = ad > 0 ? -Math.PI / 2 : Math.PI / 2; chassis.add(adBoard);
  }
  // 车底投影光圈（默认不可见）
  var glow = new T.Mesh(new T.PlaneGeometry(10.5, 3.2), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.045; glow.visible = false;
  try { mergeChassisByMaterial(chassis); } catch (e) {}
  chassis.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return { group: g, chassis: chassis, body: lower, cabin: wsGlass, bodyMat: paint, glow: glow, wheels: wheels, headMat: headMat, tailMat: tailMat, headGlows: headGlows, tailGlows: tailGlows, spec: spec, interior: true };
}

/* 摩托车/单车网格（两轮，无车厢） */
function buildBikeMesh(colorHex, styleName) {
  var spec = CAR_SPECS[styleName] || CAR_SPECS.moto;
  var g = new T.Group(), chassis = new T.Group(); g.add(chassis);
  var paint = new T.MeshStandardMaterial({ color: colorHex, metalness: 0.6, roughness: 0.32, envMapIntensity: 1.1 });
  var isBike = styleName === 'bike';
  var wheelR = spec.bikeR;
  var bTireMat = new T.MeshStandardMaterial({ color: 0x0b0c11, roughness: 0.9 });
  var bTireGeo = new T.CylinderGeometry(wheelR, wheelR, isBike ? 0.08 : 0.14, 18, 1); bTireGeo.rotateZ(Math.PI / 2);
  var wheels = [];
  function addBWheel(z, front) {
    var pivot = new T.Group(); pivot.position.set(0, wheelR, z); g.add(pivot);
    var spin = new T.Group(); pivot.add(spin);
    var tire = new T.Mesh(bTireGeo, bTireMat); tire.castShadow = true; spin.add(tire);
    var rim = new T.Mesh(new T.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, isBike ? 0.085 : 0.15, 12), rimMat); rim.rotation.z = Math.PI / 2; spin.add(rim);
    wheels.push({ pivot: pivot, spin: spin, front: front });
  }
  addBWheel(spec.axF, true); addBWheel(-spec.axR, false);
  var bodyLen = isBike ? 1.25 : 1.35;
  var frame = new T.Mesh(new T.BoxGeometry(0.2, isBike ? 0.07 : 0.22, bodyLen), paint);
  frame.position.set(0, isBike ? 0.7 : 0.78, 0); chassis.add(frame);
  if (!isBike) {
    var tank = new T.Mesh(new T.BoxGeometry(0.42, 0.34, 0.68), paint); tank.position.set(0, 0.94, 0.18); chassis.add(tank);
    var seat = new T.Mesh(new T.BoxGeometry(0.4, 0.12, 0.68), carTrimMat); seat.position.set(0, 1.08, -0.42); chassis.add(seat);
    var rider = new T.Group(); rider.position.set(0, 1.05, -0.18);
    var torso = new T.Mesh(new T.BoxGeometry(0.42, 0.66, 0.32), new T.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.8 })); torso.position.y = 0.33; rider.add(torso);
    var helmet = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), paint); helmet.position.y = 0.82; rider.add(helmet);
    chassis.add(rider);
  } else {
    var stem = new T.Mesh(new T.BoxGeometry(0.06, 0.68, 0.06), paint); stem.position.set(0, 0.98, spec.axF - 0.06); stem.rotation.x = -0.25; chassis.add(stem);
    var bar = new T.Mesh(new T.BoxGeometry(0.56, 0.04, 0.05), carTrimMat); bar.position.set(0, 1.28, spec.axF - 0.14); chassis.add(bar);
  }
  var headMat = headLampMat.clone();
  var tailMat = new T.MeshStandardMaterial({ color: 0x35000c, emissive: 0xff1f4d, emissiveIntensity: 1.5, roughness: 0.25 });
  var headGlows = [], tailGlows = [];
  var hl = new T.Mesh(new T.SphereGeometry(isBike ? 0.06 : 0.1, 8, 6), headMat);
  hl.position.set(0, spec.headY, spec.frontZ + 0.02); chassis.add(hl);
  var hg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xfff2d2, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }));
  hg.scale.set(0.8, 0.5, 1); hg.position.set(0, spec.headY, spec.frontZ + 0.1); chassis.add(hg); headGlows.push(hg);
  var tl = new T.Mesh(new T.BoxGeometry(0.2, 0.07, 0.05), tailMat); tl.position.set(0, spec.tailY, spec.rearZ - 0.01); chassis.add(tl);
  var tg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff2d55, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
  tg.scale.set(0.5, 0.4, 1); tg.position.set(0, spec.tailY, spec.rearZ - 0.08); chassis.add(tg); tailGlows.push(tg);
  var glow = new T.Mesh(new T.PlaneGeometry(spec.frontZ - spec.rearZ + 0.5, spec.width + 0.4), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.045;
  chassis.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return { group: g, chassis: chassis, body: frame, cabin: frame, bodyMat: paint, glow: glow, wheels: wheels, headMat: headMat, tailMat: tailMat, headGlows: headGlows, tailGlows: tailGlows, spec: spec };
}

function createCar(x, z, yaw, colorHex, name, mode, style) {
  var styles = ['coupe', 'sedan', 'van', 'sedan', 'coupe', 'sedan', 'hatch', 'suv', 'pickup', 'taxi', 'sport', 'muscle', 'hatch', 'offroad'];
  var styleName = style || styles[Math.floor(Math.random() * styles.length)];
  var m = styleName === 'bus' ? buildBusMesh(colorHex, name) : ((styleName === 'moto' || styleName === 'bike') ? buildBikeMesh(colorHex, styleName) : buildCarMesh(colorHex, styleName));
  var phys = CAR_PHYS[styleName] || CAR_PHYS.sedan;
  var fuelMax = phys.tank || 0;
  var c = {
    group: m.group, chassis: m.chassis, body: m.body, bodyMat: m.bodyMat, glow: m.glow,
    wheels: m.wheels, headMat: m.headMat, tailMat: m.tailMat, headGlows: m.headGlows, tailGlows: m.tailGlows, spec: m.spec,
    phys: phys, isBike: styleName === 'moto' || styleName === 'bike', fuelType: phys.fuelType,
    fuel: fuelMax > 0 ? fuelMax * (mode === 'player' ? 0.85 : (0.55 + Math.random() * 0.45)) : 0, fuelMax: fuelMax,
    damage: { engine: 0, tires: 0, trans: 0 }, _emptyToastT: 0, _reFuelT: 0, _refuelStation: null, _lowFuelWarned: false,
    name: name, color: colorHex, styleName: styleName, x: x, z: z, yaw: yaw, speed: 0, vx: 0, vz: 0,
    steer: 0, wheelRot: 0, roll: 0, pitch: 0, slip: 0, braking: false,
    health: 100, mode: mode || 'parked', ai: null, hitCd: 0, flashT: 0, smokeT: 0
  };
  c.policeBlue = []; c.policeRed = [];
  if (styleName === 'police') {
    c.chassis.traverse(function (o) {
      if (o.isMesh && o.material && o.material.emissive) {
        var eh = o.material.emissive.getHex();
        if (eh === 0x2f7bff) c.policeBlue.push(o.material);
        else if (eh === 0xff2d55) c.policeRed.push(o.material);
      }
    });
  }
  var ent = { kind: 'car', ref: c };
  m.body.userData.entity = ent; m.cabin.userData.entity = ent; m.chassis.userData.entity = ent; m.group.userData.entity = ent;
  m.group.position.set(x, 0, z);
  m.group.rotation.y = yaw;
  scene.add(m.group);
  shootables.push(m.group);
  cars.push(c);
  return c;
}

/* 初始车辆：任务车 + 停放车 + 车流 */
var missionCar = createCar(26, -104, 7.8, 0xffe14a, '金湾 GT', 'parked', 'coupe');
// 停车位：广场四角 & 公园边，不占用车道、不与站台/建筑重叠
var _parkSlots = [
  [PLAZA.x - 12.5, PLAZA.z - 12.5, Math.PI / 2], [PLAZA.x + 12.5, PLAZA.z - 12.5, -Math.PI / 2],
  [PLAZA.x - 12.5, PLAZA.z + 12.5, Math.PI / 2], [PLAZA.x + 12.5, PLAZA.z + 12.5, -Math.PI / 2],
  [BLOCKS[3] - 12.5, BLOCKS[11] - 12.5, 0], [BLOCKS[3] + 12.5, BLOCKS[11] + 12.5, 0],
  [BLOCKS[10] - 12.5, BLOCKS[4] + 12.5, Math.PI / 2], [BLOCKS[10] + 12.5, BLOCKS[4] - 12.5, Math.PI / 2]
];
for (var pc = 0; pc < _parkSlots.length; pc++) {
  createCar(_parkSlots[pc][0], _parkSlots[pc][1], _parkSlots[pc][2], carColors[Math.floor(srand() * carColors.length)], carNames[Math.floor(srand() * carNames.length)], 'parked');
}

/* ---------------- 拾取物 ---------------- */
var pickups = [];
var pickupGeo = new T.BoxGeometry(0.55, 0.55, 0.55);
var pickupColors = { cash: 0x39ff88, health: 0xff4d6d, armor: 0x4da3ff, ammo: 0xffe14a };
function createPickup(kind, x, z, amount, respawn) {
  var mat = new T.MeshBasicMaterial({ color: pickupColors[kind] || 0xffffff });
  var mesh = new T.Mesh(pickupGeo, mat);
  var g = new T.Group();
  g.add(mesh);
  var ring = new T.Mesh(new T.TorusGeometry(0.7, 0.04, 5, 18), new T.MeshBasicMaterial({ color: pickupColors[kind] || 0xffffff, transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.5; g.add(ring);
  g.position.set(x, 0.9, z);
  scene.add(g);
  var p = { kind: kind, x: x, z: z, amount: amount || 0, group: g, mesh: mesh, active: true, respawnT: respawn === false ? -1 : 0, baseRespawn: respawn === false ? 0 : 32 };
  pickups.push(p);
  return p;
}
(function spawnBasePickups() {
  var kinds = ['cash', 'cash', 'health', 'armor', 'ammo', 'cash', 'ammo', 'health'];
  for (var i = 0; i < 40; i++) {
    var vertical = i % 2 === 0;
    var road = i % 2 === 0 ? ROADS[2 + Math.floor(srand() * 12)] : landRoad();
    var off = sr(-5, 5), along = sr(-370, 370);
    if (vertical) along = landZ(-370, 370);
    var px = vertical ? road + off : along;
    var pz = vertical ? along : road + off;
    if (Math.abs(px) < 8 && Math.abs(pz + 104) < 8) { px += 24; }
    createPickup(kinds[i % kinds.length], px, pz, 0, true);
  }
})();
function spawnDropPickup(kind, x, z) {
  if (pickups.length > 70) return;
  createPickup(kind, x, z, 0, false);
}
function updatePickups(dt, playing) {
  for (var i = pickups.length - 1; i >= 0; i--) {
    var p = pickups[i];
    if (!p.active) {
      if (p.baseRespawn > 0) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) { p.active = true; p.group.visible = true; }
      } else {
        scene.remove(p.group);
        pickups.splice(i, 1);
      }
      continue;
    }
    p.group.rotation.y += dt * 1.8;
    p.mesh.rotation.x += dt * 0.9;
    p.group.position.y = 0.9 + Math.sin(performance.now() * 0.003 + p.x) * 0.12;
    if (!playing) continue;
    var px = player.inCar ? player.inCar.x : player.pos.x;
    var pz = player.inCar ? player.inCar.z : player.pos.z;
    if (Math.hypot(px - p.x, pz - p.z) < 1.9) {
      collectPickup(p);
    }
  }
}
function collectPickup(p) {
  if (p.kind === 'cash') { var amt = p.amount || randInt(60, 140); player.money += amt; toast('现金 +$' + amt, 1200); sfxPickup(1); }
  else if (p.kind === 'health') { player.health = Math.min(100, player.health + 30); toast('生命 +30', 1200); sfxPickup(2); }
  else if (p.kind === 'armor') { player.armor = Math.min(100, player.armor + 30); toast('护甲 +30', 1200); sfxPickup(3); }
  else if (p.kind === 'ammo') {
    for (var w = 1; w < WEAPONS.length; w++) { if (wstates[w].reserve !== Infinity) wstates[w].reserve = Math.min(WEAPONS[w].reserve * 2 + 40, wstates[w].reserve + AMMO_PACK[w]); }
    toast('弹药补给 +', 1200); sfxPickup(4);
  }
  p.active = false;
  p.group.visible = false;
  if (p.baseRespawn > 0) p.respawnT = p.baseRespawn;
  updateHud();
}

/* ---------------- 行人 ---------------- */
var peds = [];
function spawnPed() {
  var bx, bz, tries = 0;
  do { bx = BLOCKS[Math.floor(Math.random() * BLOCKS.length)]; bz = BLOCKS[Math.floor(Math.random() * BLOCKS.length)]; tries++; }
  while ((bz === 0 || (bx === PLAZA.x && bz === PLAZA.z)) && tries < 30);
  var mode = randInt(0, 3);
  var x = bx + (mode === 0 ? -16.4 : mode === 1 ? 16.4 : rand(-15, 15));
  var z = bz + (mode === 2 ? -16.4 : mode === 3 ? 16.4 : rand(-15, 15));
  var res = resolveCircle(x, z, 0.5);
  var h = makeHuman({ top: pedTops[Math.floor(Math.random() * pedTops.length)], pants: 0x1a2030, skin: [0xd8a37c, 0xb9825a, 0xf0c39b][randInt(0, 2)], visor: NEON[randInt(0, 5)] });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var p = {
    kind: 'ped', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    home: { x: res.x, z: res.z }, blockX: bx, blockZ: bz, yaw: rand(0, TAU), dir: rand(0, TAU), t: rand(1, 3), flee: 0, dead: false, deadT: 0, speed: rand(1.0, 1.7),
    cross: null, crossT: rand(2, 6), mode: 'walk'
  };
  h.group.userData.entity = { kind: 'ped', ref: p };
  h.group.rotation.y = p.yaw;
  peds.push(p);
  shootables.push(h.group);
}
for (var pi = 0; pi < 16; pi++) spawnPed();
function updateRagdollBody(b, grp, dt) {
  if (b.landed) {
    var target = b.fallSide * Math.PI / 2;
    b.fallRot = lerp(b.fallRot, target, 1 - Math.exp(-10 * dt));
    grp.rotation.x = b.fallRot; grp.rotation.z = 0;
    grp.position.y = GROUND_Y + 0.16;
    return;
  }
  b.fallVy -= 19 * dt;
  var nx = grp.position.x + b.fallVx * dt, nz = grp.position.z + b.fallVz * dt;
  var res = resolveCircle(nx, nz, 0.5);
  if (b.pos) { b.pos.x = res.x; b.pos.z = res.z; }
  grp.position.x = res.x; grp.position.z = res.z;
  var ny = grp.position.y + b.fallVy * dt;
  b.fallRot += dt * 6.2 * b.fallSide;
  if (ny <= GROUND_Y + 0.16 && b.fallVy < 0) {
    grp.position.y = GROUND_Y + 0.16;
    b.fallVx *= 0.35; b.fallVz *= 0.35;
    if (Math.hypot(b.fallVx, b.fallVz) < 1.5) b.landed = true;
  } else grp.position.y = ny;
  grp.rotation.x = b.fallRot;
  grp.rotation.z = 0;
  var h = b.human;
  if (h) {
    var tt = performance.now() * 0.02;
    h.armL.rotation.x = -1.1 + Math.sin(tt) * 0.45;
    h.armR.rotation.x = -0.7 + Math.cos(tt) * 0.45;
    h.legL.rotation.x = 0.55 + Math.sin(tt * 0.7) * 0.2;
    h.legR.rotation.x = -0.45;
    h.kneeL.rotation.x = 0.65; h.kneeR.rotation.x = 0.4;
  }
}
function killPed(p, byCar, vx, vz, byPlayer) {
  if (p.dead) return;
  p.dead = true; p.deadT = 0;
  var px0 = player.inCar ? player.inCar.x : player.pos.x;
  var pz0 = player.inCar ? player.inCar.z : player.pos.z;
  var dx = p.pos.x - px0, dz = p.pos.z - pz0;
  var dl = Math.hypot(dx, dz) || 1;
  var hvx = vx !== undefined ? vx * 0.8 : dx / dl * 5.0;
  var hvz = vz !== undefined ? vz * 0.8 : dz / dl * 5.0;
  p.fallVx = hvx; p.fallVz = hvz; p.fallVy = 3.4;
  p.fallRot = 0; p.fallSide = (Math.random() < 0.5 ? -1 : 1); p.landed = false;
  if (p.human) {
    p.human.armR.userData.aim = false;
    p.human.armL.rotation.x = -0.6; p.human.armR.rotation.x = 0.4;
    p.human.elbowL.rotation.x = 0.8; p.human.elbowR.rotation.x = 0.6;
  }
  var idx = shootables.indexOf(p.group); if (idx >= 0) shootables.splice(idx, 1);
  if (byPlayer !== false) {
    addWanted(byCar ? 1 : 2, true);
    toast(byCar ? '撞倒行人！通缉上升' : '民众目击凶案！通缉上升', 1500);
  }
}

function updatePeds(dt, playing) {
  for (var i = peds.length - 1; i >= 0; i--) {
    var p = peds[i];
    if (p.dead) {
      p.deadT += dt;
      if (p.fallVx !== undefined) updateRagdollBody(p, p.group, dt);
      if (p.deadT > 6) {
        scene.remove(p.group);
        var idx = shootables.indexOf(p.group); if (idx >= 0) shootables.splice(idx, 1);
        if (typeof TRANSIT !== 'undefined' && TRANSIT.onPedRemoved) TRANSIT.onPedRemoved(p);
        peds.splice(i, 1);
      }
      continue;
    }
    if (p.mode === 'seated') continue;
    if (p.mode === 'bus_wait' || p.mode === 'boarding') {
      if (typeof TRANSIT !== 'undefined' && TRANSIT.updateWaitingPed) { TRANSIT.updateWaitingPed(p, dt, playing); continue; }
    }
    var moving = false, spd = p.speed;
    if (playing && p.flee > 0) {
      p.flee -= dt; p.cross = null;
      var ax = (player.inCar ? player.inCar.x : player.pos.x) - p.pos.x;
      var az = (player.inCar ? player.inCar.z : player.pos.z) - p.pos.z;
      p.dir = Math.atan2(-ax, -az) + Math.sin(performance.now() * 0.006 + i) * 0.4;
      spd = 4.2; moving = true;
    } else if (playing && player.inCar && Math.abs(player.inCar.speed) > 5) {
      var ddx = p.pos.x - player.inCar.x, ddz = p.pos.z - player.inCar.z;
      if (ddx * ddx + ddz * ddz < 16) { p.flee = 3; p.cross = null; }
    }
    if (!p.flee && p.cross) {
      var cand = p.cross;
      p.dir = Math.atan2((p.crossTarget ? p.crossTarget.x : cand.endX) - p.pos.x, (p.crossTarget ? p.crossTarget.z : cand.endZ) - p.pos.z);
      if (!playing || TRAFFIC.pedCrossAllowed(p, cand)) {
        spd = 2.15; moving = true;
      } else { spd = 0; }
      var ex = p.crossTarget ? p.crossTarget.x : cand.endX, ez = p.crossTarget ? p.crossTarget.z : cand.endZ;
      if (Math.hypot(ex - p.pos.x, ez - p.pos.z) < 0.75) {
        p.home.x = ex; p.home.z = ez;
        p.blockX = cand.blockX; p.blockZ = cand.blockZ;
        p.corner = cand.corner;
        p.cross = null; p.crossT = rand(2.5, 7);
        p.t = rand(1, 2.5);
      }
    } else if (!p.flee) {
      p.t -= dt;
      if (p.t <= 0) { p.t = rand(1.6, 4.5); p.dir = p.yaw + rand(-1.3, 1.3); }
      p.crossT -= dt;
      if (p.crossT <= 0 && playing && p.blockX !== undefined) {
        p.crossT = rand(3, 8);
        var dxb = p.pos.x - p.blockX, dzb = p.pos.z - p.blockZ;
        if (Math.max(Math.abs(dxb), Math.abs(dzb)) > 15.4) {
          var sx = dxb >= 0 ? 1 : -1, sz = dzb >= 0 ? 1 : -1;
          var corner = (sx > 0 && sz < 0) ? 1 : (sx > 0 && sz > 0) ? 2 : (sx < 0 && sz > 0) ? 3 : 0;
          var cands = TRAFFIC.crossCandidatesAt(p.blockX, p.blockZ, corner);
          if (cands.length) {
            p.cross = cands[Math.floor(Math.random() * cands.length)];
            p.crossTarget = { x: p.cross.endX, z: p.cross.endZ };
            p.dir = Math.atan2(p.cross.crossX - p.pos.x, p.cross.crossZ - p.pos.z);
          }
        }
      }
    }
    var nx = p.pos.x + Math.sin(p.dir) * spd * dt;
    var nz = p.pos.z + Math.cos(p.dir) * spd * dt;
    if (!p.cross) {
      var hx = nx - p.home.x, hz = nz - p.home.z;
      if (hx * hx + hz * hz > 17 * 17) { p.dir = Math.atan2(p.home.x - p.pos.x, p.home.z - p.pos.z); }
    }
    var res = resolveCircle(nx, nz, 0.5);
    moving = moving || Math.abs(res.x - p.pos.x) + Math.abs(res.z - p.pos.z) > 0.001;
    p.pos.x = res.x; p.pos.z = res.z;
    p.yaw = angLerp(p.yaw, p.dir, 1 - Math.exp(-6 * dt));
    p.group.position.set(p.pos.x, GROUND_Y, p.pos.z);
    p.group.rotation.y = p.yaw;
    animHuman(p.human, moving, dt, 7);
    if (playing && player.inCar && Math.hypot(player.inCar.vx || 0, player.inCar.vz || 0) > 4.5) {
      if (carCoversPoint(player.inCar, p.pos.x, p.pos.z, 0.3)) killPed(p, true, (player.inCar.vx || 0) * 0.8, (player.inCar.vz || 0) * 0.8);
    }
  }
  if (playing && peds.length < 15) {
    pedSpawnT -= dt;
    if (pedSpawnT <= 0) { pedSpawnT = 3; spawnPed(); }
  }
}
var pedSpawnT = 0;

/* ---------------- 敌人（帮派 / 警察） ---------------- */
var enemies = [];
var copSpawnCd = 0, wantedCarCd = 0;
function spawnThug(x, z, missionThug) {
  var res = resolveCircle(x, z, 0.6);
  var h = makeHuman({ top: 0xff3b5c, pants: 0x14101a, skin: 0xc99870, visor: 0xff2d95, gun: true, hair: 0x101018 });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var e = {
    kind: 'thug', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    yaw: rand(0, TAU), hp: 55, maxHp: 55, speed: 4.6, fireCd: rand(0.5, 1.5),
    aggro: false, dead: false, deadT: 0, missionThug: !!missionThug, wanderT: 0, wanderYaw: rand(0, TAU),
    home: { x: res.x, z: res.z }, hurt: false
  };
  h.group.userData.entity = { kind: 'enemy', ref: e };
  h.group.rotation.y = e.yaw;
  enemies.push(e);
  shootables.push(h.group);
  return e;
}
function spawnCop(opt) {
  opt = opt || {};
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var a = rand(0, TAU), d = rand(32, 50);
  var x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
  if (opt.x != null && opt.z != null) { x = opt.x; z = opt.z; a = Math.atan2(px - x, pz - z); }
  if (inSea(x, z)) z += z < 0 ? -SEA_HALF - 12 : SEA_HALF + 12;
  var res = resolveCircle(x, z, 0.6);
  var h = makeHuman({ top: 0x2f6bff, pants: 0x0c1424, skin: 0xd8a37c, visor: 0xbfe8ff, gun: true, hair: 0x0c1226 });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var e = {
    kind: 'cop', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    yaw: a, hp: 70, maxHp: 70, speed: 6.4, fireCd: rand(0.6, 1.4),
    aggro: !(opt.warnT > 0), dead: false, deadT: 0, missionThug: false, wanderT: 0, wanderYaw: 0,
    home: { x: res.x, z: res.z }, hurt: false, warnT: opt.warnT || 0
  };
  h.group.userData.entity = { kind: 'enemy', ref: e };
  enemies.push(e);
  shootables.push(h.group);
  return e;
}
for (var ti = 0; ti < 9; ti++) {
  var vertical2 = ti % 2 === 0;
  var rd = vertical2 ? (srand() < 0.5 ? -BRIDGE_X : BRIDGE_X) : landRoad();
  var al = vertical2 ? sr(-370, 370) : landZ(-370, 370);
  var tx = vertical2 ? rd + sr(-4, 4) : al;
  var tz = vertical2 ? al : rd + sr(-4, 4);
  if (Math.hypot(tx - PLAZA.x, tz - PLAZA.z) < 36) { tx += 44; }
  spawnThug(tx, tz, false);
}
function removeEnemyNow(e) {
  scene.remove(e.group);
  var i = shootables.indexOf(e.group); if (i >= 0) shootables.splice(i, 1);
  i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
}
function aliveCops() {
  var n = 0;
  for (var i = 0; i < enemies.length; i++) if (enemies[i].kind === 'cop' && !enemies[i].dead) n++;
  return n;
}
function damageEnemy(e, dmg) {
  if (e.dead) return;
  e.hp -= dmg; e.aggro = true; e.hurt = true;
  if (e.hp <= 0) killEnemy(e); else { showHitmarker(); }
}
function killEnemy(e) {
  if (e.dead) return;
  e.dead = true; e.deadT = 0;
  var ppx = player.inCar ? player.inCar.x : player.pos.x, ppz = player.inCar ? player.inCar.z : player.pos.z;
  var ddx = e.pos.x - ppx, ddz = e.pos.z - ppz, ddl = Math.hypot(ddx, ddz) || 1;
  e.fallVx = ddx / ddl * 4.2; e.fallVz = ddz / ddl * 4.2; e.fallVy = 3.2;
  e.fallRot = 0; e.fallSide = (Math.random() < 0.5 ? -1 : 1); e.landed = false;
  if (e.human) { e.human.armR.userData.aim = false; e.human.armL.rotation.x = -0.5; e.human.armR.rotation.x = 0.5; e.human.elbowL.rotation.x = 0.7; e.human.elbowR.rotation.x = 0.6; }
  var idx = shootables.indexOf(e.group); if (idx >= 0) shootables.splice(idx, 1);
  if (e.kind === 'cop') addWanted(1, true);
  if (Math.random() < 0.5) spawnDropPickup('cash', e.pos.x, e.pos.z);
  else if (Math.random() < 0.35) spawnDropPickup('ammo', e.pos.x, e.pos.z);
  showHitmarker();
  sfxHit();
  if (curMission && curMission.def.id === 2) updateMissionHud();
}
function enemyShoot(e, dist) {
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var py = player.inCar ? 0.9 : 1.15;
  var from = new T.Vector3(e.pos.x + Math.sin(e.yaw) * 0.7, GROUND_Y + 1.35, e.pos.z + Math.cos(e.yaw) * 0.7);
  var to = new T.Vector3(px + rand(-1.3, 1.3), py, pz + rand(-1.3, 1.3));
  spawnTracer(from, to, e.kind === 'cop' ? 0x7fd8ff : 0xff7a6a);
  sfxShot({});
  var chance = clamp(0.58 - dist * 0.013, 0.1, 0.55);
  if (Math.random() < chance) damagePlayer(e.kind === 'cop' ? 6 : 5, e.pos);
}
function updateEnemies(dt, playing) {
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (e.dead) {
      e.deadT += dt;
      if (e.fallVx !== undefined) updateRagdollBody(e, e.group, dt);
      if (e.deadT > 5) removeEnemyNow(e);
      continue;
    }
    var dx = px - e.pos.x, dz = pz - e.pos.z;
    var d = Math.hypot(dx, dz);
    var aggro = playing && !(e.kind === 'cop' && e.warnT > 0) && (e.kind === 'cop' || e.hurt || d < 26 || (e.missionThug && d < 70));
    var moving = false, spd = 0;
    if (aggro) {
      e.aggro = true;
      var wantYaw = Math.atan2(dx, dz);
      var stopD = e.kind === 'cop' ? 7 : 9;
      if (d > stopD) {
        spd = e.speed;
        var nx = e.pos.x + Math.sin(wantYaw) * spd * dt;
        var nz = e.pos.z + Math.cos(wantYaw) * spd * dt;
        var res = resolveCircle(nx, nz, 0.5);
        if (Math.abs(res.x - nx) + Math.abs(res.z - nz) > 0.3) {
          // 被挡：侧移绕行
          nx = e.pos.x + Math.sin(wantYaw + 1.2) * spd * dt;
          nz = e.pos.z + Math.cos(wantYaw + 1.2) * spd * dt;
          res = resolveCircle(nx, nz, 0.5);
        }
        e.pos.x = res.x; e.pos.z = res.z;
        moving = true;
      }
      e.yaw = angLerp(e.yaw, wantYaw, 1 - Math.exp(-9 * dt));
      e.human.armR.userData.aim = true;
      e.human.armR.rotation.x = -1.35;
      e.fireCd -= dt;
      if (playing && d < (e.kind === 'cop' ? 30 : 24) && e.fireCd <= 0 && state === 'playing') {
        e.fireCd = rand(1.0, 1.7);
        enemyShoot(e, d);
      }
    } else if (e.kind === 'cop' && e.warnT > 0) {
      e.warnT -= dt;
      e.yaw = angLerp(e.yaw, Math.atan2(dx, dz), 1 - Math.exp(-5 * dt));
      e.human.armR.userData.aim = true;
      e.human.armR.rotation.x = -1.2;
      if (e.warnT <= 0) {
        e.aggro = true; e.fireCd = rand(0.35, 0.8);
        toast('警察：最后警告——再跑就开枪！', 2200);
      }
    } else {
      if (!e.hurt) {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rand(1.5, 4); e.wanderYaw = e.yaw + rand(-1.5, 1.5); }
        var wx = e.pos.x + Math.sin(e.wanderYaw) * 1.1 * dt;
        var wz = e.pos.z + Math.cos(e.wanderYaw) * 1.1 * dt;
        var hx = wx - e.home.x, hz = wz - e.home.z;
        if (hx * hx + hz * hz > 15 * 15) e.wanderYaw = Math.atan2(e.home.x - e.pos.x, e.home.z - e.pos.z);
        var rr = resolveCircle(wx, wz, 0.5);
        e.pos.x = rr.x; e.pos.z = rr.z;
        e.yaw = angLerp(e.yaw, e.wanderYaw, 1 - Math.exp(-5 * dt));
        moving = true; spd = 1.5;
      }
      e.human.armR.userData.aim = false;
    }
    if (!e.dead) { e.group.position.set(e.pos.x, GROUND_Y, e.pos.z); e.group.rotation.y = e.yaw; e.group.rotation.x = 0; e.group.rotation.z = 0; }
    if (e.human.armR.userData.aim) {
      if (moving) {
        e.human.phase += dt * 11;
        var s2 = Math.sin(e.human.phase) * 0.55;
        e.human.legL.rotation.x = s2; e.human.legR.rotation.x = -s2;
        e.human.kneeL.rotation.x = Math.max(0, -s2) * 1.0; e.human.kneeR.rotation.x = Math.max(0, s2) * 1.0;
      } else {
        e.human.legL.rotation.x *= 0.85; e.human.legR.rotation.x *= 0.85;
        e.human.kneeL.rotation.x *= 0.85; e.human.kneeR.rotation.x *= 0.85;
      }
    } else animHuman(e.human, moving, dt, 10);
    // 被玩家车撞
    if (playing && player.inCar && Math.hypot(player.inCar.vx || 0, player.inCar.vz || 0) > 4) {
      var ddx = e.pos.x - player.inCar.x, ddz = e.pos.z - player.inCar.z;
      if (ddx * ddx + ddz * ddz < 3.4) {
        damageEnemy(e, Math.abs(player.inCar.speed) * 3.2);
        if (!player.inCar) return;
        player.inCar.speed *= 0.9;
      }
    }
  }
}

/* ---------------- 极简音频 ---------------- */
var audio = { ctx: null, master: null, muted: false, radioOn: true, step: 0 };
var noiseBuf = null;
function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = (typeof settings !== 'undefined' && settings) ? settings.volume : 0.5;
  audio.master.connect(audio.ctx.destination);
}
function getNoise(ctx) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function sfxTone(freq, dur, type, vol, slideTo, when) {
  if (!audio.ctx || audio.muted) return;
  var ctx = audio.ctx, t = when || ctx.currentTime;
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(audio.master);
  o.start(t); o.stop(t + dur + 0.03);
}
function sfxNoise(dur, vol, freq) {
  if (!audio.ctx || audio.muted) return;
  var ctx = audio.ctx, t = ctx.currentTime;
  var src = ctx.createBufferSource(); src.buffer = getNoise(ctx);
  var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1400;
  var g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start(t); src.stop(t + dur + 0.04);
}
function sfxShot(w) {
  if (w && w.rocket) { sfxNoise(0.32, 0.28, 800); sfxTone(95, 0.3, 'sawtooth', 0.12, 40); }
  else if (w && w.id === 'shotgun') { sfxNoise(0.16, 0.3, 1800); sfxTone(140, 0.12, 'square', 0.14, 50); }
  else if (w && w.id === 'sniper') { sfxNoise(0.2, 0.34, 2200); sfxTone(180, 0.16, 'sawtooth', 0.16, 45); }
  else { sfxNoise(0.07, 0.2, 1500); sfxTone(190, 0.06, 'square', 0.11, 70); }
}
function sfxHit() { sfxTone(900, 0.05, 'square', 0.07, 500); }
function sfxPickup(n) { sfxTone(520 + n * 90, 0.08, 'sine', 0.1); sfxTone(780 + n * 110, 0.1, 'sine', 0.08, null, audio.ctx ? audio.ctx.currentTime + 0.07 : 0); }
function sfxHurt() { sfxTone(150, 0.18, 'sawtooth', 0.18, 60); }
function sfxClick() { sfxTone(420, 0.04, 'square', 0.05, 300); }
function sfxReload() { sfxTone(300, 0.06, 'square', 0.06); sfxTone(240, 0.06, 'square', 0.06, null, audio.ctx ? audio.ctx.currentTime + 0.12 : 0); }
function sfxExplosion() { sfxNoise(0.75, 0.5, 420); sfxTone(70, 0.6, 'sawtooth', 0.3, 28); }
function sfxHorn(dur) {
  if (!audio.ctx || audio.muted) return;
  sfxTone(392, dur || 0.22, 'square', 0.07);
  sfxTone(494, dur || 0.22, 'square', 0.055);
}
function sfxEnter() { sfxTone(340, 0.06, 'sine', 0.08); sfxTone(460, 0.08, 'sine', 0.08, null, audio.ctx ? audio.ctx.currentTime + 0.06 : 0); }

setInterval(function () {
  if (!audio.ctx || !audio.radioOn || audio.muted || state !== 'playing') return;
  var t = audio.ctx.currentTime;
  audio.step = (audio.step + 1) % 16;
  var bass = [0, 0, 3, 5, 7, 5, 3, 5, 0, 0, 3, 5, 10, 7, 5, 3];
  if (audio.step % 2 === 0) sfxTone(55 * Math.pow(2, bass[(audio.step / 2) | 0] / 12), 0.16, 'triangle', 0.11, null, t);
  if (audio.step % 4 === 2) sfxTone(220 * Math.pow(2, bass[audio.step] / 12), 0.09, 'square', 0.025, null, t);
  if (audio.step % 8 === 4) sfxTone(880, 0.05, 'sine', 0.02, null, t);
}, 140);

/* ---------------- 输入 ---------------- */
var input = {
  keys: {}, joy: { x: 0, y: 0 }, joyId: null,
  firing: false, fireEdge: false, aimMouse: false, aimTouch: false, sprintTouch: false,
  jumpEdge: false, handbrake: false, aiming: false, moveX: 0, moveY: 0, hornEdge: false,
  lookId: null, lookX: 0, lookY: 0,
  drive: { fwd: false, back: false, left: false, right: false }
};
var state = 'menu';
var clock = new T.Clock();
var gameMinutes = 22 * 60;
var trafficClock = 0;
var wanted = 0, wantedTimer = 0, crimeCd = 0, hurtT = 0, shakeT = 0;
var allDone = false, missionIndex = 0, missionGap = 0.8, curMission = null;
var markerOn = false, markerPos = { x: 0, z: 0 }, markerGroup = null, markerMats = [];
var rockets = [], explosions = [];
var tracers = [], hitmarkerT = 0;
var quality = 'high', autoQuality = true, lowFpsCount = 0, qualityApplied = false, resScale = 1;

/* ---------------- v9 用户设置（灵敏度 / 音量） ---------------- */
var SETTINGS_KEY = 'sloyat_settings_v1';
var settings = { sensitivity: 1, touchSensitivity: 1, volume: 0.5 };
try {
  var sd = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (sd && typeof sd === 'object') {
    if (typeof sd.sensitivity === 'number') settings.sensitivity = clamp(sd.sensitivity, 0.3, 2.5);
    if (typeof sd.touchSensitivity === 'number') settings.touchSensitivity = clamp(sd.touchSensitivity, 0.3, 2.5);
    if (typeof sd.volume === 'number') settings.volume = clamp(sd.volume, 0, 1);
  }
} catch (e) {}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }

/* HUD 缓存 */
var ui = {};
['money', 'stars', 'health-fill', 'health-num', 'armor-fill', 'armor-num', 'minimap', 'area', 'clock', 'fps',
 'mission-title', 'mission-obj', 'mission-prog', 'mission-reward', 'weapon-icon', 'weapon-name', 'ammo',
 'ammo-reserve', 'speed-num', 'car-name', 'car-health-fill', 'car-target', 'car-target-name', 'car-target-num', 'car-target-fill', 'crosshair', 'hitmarker', 'prompt', 'toast',
 'weapon-bar', 'btn-mute', 'btn-radio', 'btn-pause', 'btn-fullscreen', 'btn-enter', 'btn-jump', 'btn-view', 'btn-fire', 'btn-aim', 'btn-sprint',
 'btn-reload', 'btn-switch', 'joystick', 'joystick-knob', 'menu', 'pause', 'death', 'rotate-tip', 'loading',
 'loading-text', 'hurt-vignette', 'quality-menu', 'quality-pause', 'hero-name', 'hero-tag'].forEach(function (id) { ui[id] = $(id); });

/* ---------------- 双主角 ---------------- */
var HEROES = [
  { name: '伊莱·布恩', short: '伊莱', tag: '换弹更快 · 枪法沉稳', reloadMul: 0.78, speedMul: 1.0, top: 0x00d9ff, pants: 0x10131f, skin: 0xd8a37c, hair: 0x1a2038, bottom: 0x11141f, visor: 0xff2d95 },
  { name: '诺拉·昆塔纳', short: '诺拉', tag: '移动更快 · 换弹较慢', reloadMul: 1.12, speedMul: 1.16, top: 0xc9305f, pants: 0x1a1226, skin: 0xcf9068, hair: 0x3a1010, bottom: 0x1c0e1a, visor: 0xffe14a }
];
var heroIdx = 0;
function updateHeroUi() {
  var h = HEROES[heroIdx];
  if (ui['hero-name']) ui['hero-name'].textContent = h.name;
  if (ui['hero-tag']) ui['hero-tag'].textContent = ' · ' + h.tag;
}
function applyHeroLook() {
  var h = HEROES[heroIdx], m = playerObj.mats;
  if (m) { m.top.color.setHex(h.top); m.pants.color.setHex(h.pants); m.skin.color.setHex(h.skin); m.hair.color.setHex(h.hair); m.bottom.color.setHex(h.bottom); m.visor.emissive.setHex(h.visor); }
  updateHeroUi();
}
function switchHero() {
  if (state !== 'playing') return;
  heroIdx = (heroIdx + 1) % HEROES.length;
  applyHeroLook();
  toast('切换主角：' + HEROES[heroIdx].name + ' · ' + HEROES[heroIdx].tag, 2200);
}

function isTouch() { return document.body.classList.contains('touch'); }
function flashToast(msg, dur) { toast(msg, dur); }
function toast(msg, ms) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { ui.toast.classList.remove('show'); }, ms || 2200);
}
var hitmarkerTimer = 0;
function showHitmarker() {
  hitmarkerT = 0.14;
  ui.hitmarker.classList.add('show');
  clearTimeout(hitmarkerTimer);
  hitmarkerTimer = setTimeout(function () { ui.hitmarker.classList.remove('show'); }, 150);
}
function fmtTime(min) {
  var m = ((min % 1440) + 1440) % 1440;
  var h = Math.floor(m / 60), mm = Math.floor(m % 60);
  return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
}
function streetAt(x, z) {
  var best = '', bd = 17;
  for (var i = 0; i < ROADS.length; i++) {
    var d = Math.abs(x - ROADS[i]);
    if (d < bd) { bd = d; best = ROAD_NAMES_X[i]; }
  }
  for (var j = 0; j < ROADS.length; j++) {
    var d2 = Math.abs(z - ROADS[j]);
    if (d2 < bd) { bd = d2; best = ROAD_NAMES_Z[j]; }
  }
  return best;
}
function areaName(x, z) {
  if (Math.abs(z) < SEA_HALF + 2) {
    if (Math.abs(Math.abs(x) - BRIDGE_X) < BRIDGE_HALF) return x < 0 ? '金湾大桥' : '白鸥大桥';
    return '银镜海峡';
  }
  var rd = streetAt(x, z), dist;
  if (z < 0) {
    if (Math.abs(x) < 78 && Math.abs(z + 104) < 60) dist = '白鸥岛';
    else dist = x > 0 ? '霓虹栈桥' : '赤陶台地';
  } else {
    if (Math.abs(x) < 78 && Math.abs(z - 104) < 60) dist = '苔原泽';
    else dist = x < 0 ? '黑锚港区' : '苔原泽';
  }
  return rd ? rd + ' · ' + dist : dist;
}

/* ---------------- 标记光柱 ---------------- */
(function () {
  markerGroup = new T.Group();
  var cMat = new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
  var beam = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 26, 14, 1, true), cMat);
  beam.position.y = 13;
  var rMat = new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.85 });
  var ring = new T.Mesh(new T.TorusGeometry(2.4, 0.14, 6, 28), rMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
  markerGroup.add(beam, ring);
  markerGroup.userData.ring = ring;
  markerGroup.visible = false;
  scene.add(markerGroup);
  markerMats = [cMat, rMat];
})();
function setMarker(x, z, color) {
  markerPos.x = x; markerPos.z = z; markerOn = true;
  markerGroup.position.set(x, 0, z);
  markerGroup.visible = true;
  markerGroup.userData.ring.position.y = 0.25;
  for (var i = 0; i < markerMats.length; i++) markerMats[i].color.setHex(color || 0xffe14a);
}
function hideMarker() { markerOn = false; markerGroup.visible = false; }

/* ---------------- 任务 ---------------- */
var MISSION_DEFS = [
  {
    id: 1, title: '序章 · 抵达斯洛亚特市', reward: 250,
    setup: function (m) { m.step = 0; m.car = missionCar; setMarker(0, -92, 0x00f0ff); },
    obj: function (m) { return m.step === 0 ? '前往白鸥岛广场喷泉旁的光柱' : m.step === 1 ? '到街边找到那辆黄色跑车并上车' : '驾车穿过银镜大桥，前往南岸的黄色光柱'; },
    prog: function (m) {
      if (m.step === 0) { var d = Math.hypot(player.pos.x - 0, player.pos.z + 92); return '距离 ' + Math.round(d) + ' m'; }
      if (m.step === 1) return '目标车辆就在广场东侧路边';
      return player.inCar ? '已上车 · 跨桥前往南岸' : '需要驾驶车辆';
    },
    update: function (m, dt) {
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      if (m.step === 0) {
        if (Math.hypot(px - 0, pz + 92) < 3) { m.step = 1; setMarker(m.car.x, m.car.z, 0xffe14a); toast('任务更新：去开上那辆黄色跑车'); }
      } else if (m.step === 1) {
        if (player.inCar) { m.step = 2; setMarker(130, 78, 0xffe14a); toast('任务更新：穿过银镜大桥去南岸'); }
      } else if (m.step === 2) {
        if (player.inCar && Math.hypot(player.inCar.x - 130, player.inCar.z - 78) < 12) missionComplete(m);
      }
    }
  },
  {
    id: 2, title: '清理赤陶台地', reward: 400,
    setup: function (m) { m.thugs = []; m.spawned = false; m.count = 0; setMarker(-78, -130, 0xff4d6d); },
    ensure: function (m) {
      if (m.spawned) return;
      var pts = [[-78, -130], [-130, -130], [-78, -78], [-130, -78], [-78, -182]];
      for (var i = 0; i < pts.length; i++) m.thugs.push(spawnThug(pts[i][0] + (i % 2 ? 2 : -2), pts[i][1] + (i % 3 ? 2 : -2), true));
      m.spawned = true;
    },
    obj: function (m) { return '清理赤陶台地的帮派分子（' + m.count + '/5）'; },
    prog: function (m) { return m.spawned ? '剩余 ' + Math.max(0, 5 - m.count) + ' 名' : '前往赤陶台地 · 靠近后敌人会出现'; },
    update: function (m, dt) {
      if (!m.spawned) {
        var mx = player.inCar ? player.inCar.x : player.pos.x;
        var mz = player.inCar ? player.inCar.z : player.pos.z;
        if (Math.hypot(mx + 104, mz + 130) < 58) m.def.ensure(m);
        return;
      }
      var c = 0;
      for (var i = 0; i < m.thugs.length; i++) if (m.thugs[i].dead) c++;
      if (c !== m.count) { m.count = c; updateMissionHud(); }
      if (c >= 5) missionComplete(m);
    },
    cleanup: function (m) { if (m.thugs) for (var i = 0; i < m.thugs.length; i++) { m.thugs[i].missionThug = false; } }
  },
  {
    id: 3, title: '斯洛亚特快递', reward: 600,
    setup: function (m) { m.cp = 0; m.t = 130; m.pts = [[26, -130], [130, 78], [-130, 78]]; setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); },
    obj: function (m) { return '驾车依次穿过 3 个检查点（' + m.cp + '/3）'; },
    prog: function (m) { return '剩余时间 ' + Math.ceil(m.t) + ' 秒' + (player.inCar ? '' : ' · 需在车内'); },
    update: function (m, dt) {
      m.t -= dt;
      if (m.t <= 0) { m.cp = 0; m.t = 130; setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); toast('超时！重新开始计时'); return; }
      if (!player.inCar) return;
      var p = m.pts[m.cp];
      if (Math.hypot(player.inCar.x - p[0], player.inCar.z - p[1]) < 11) {
        m.cp++;
        sfxPickup(1);
        if (m.cp >= 3) { missionComplete(m); return; }
        setMarker(m.pts[m.cp][0], m.pts[m.cp][1], 0xffe14a);
        toast('检查点 ' + m.cp + '/3', 1200);
      }
    }
  },
  {
    id: 4, title: '军火补给', reward: 500,
    setup: function (m) {
      m.items = []; m.t = 150; m.count = 0;
      var pts = [[26, -104], [104, -30], [78, 130], [-130, 78]];
      for (var i = 0; i < pts.length; i++) {
        var g = new T.Group();
        var box = new T.Mesh(new T.BoxGeometry(0.9, 0.7, 0.9), new T.MeshBasicMaterial({ color: 0xffa030 }));
        box.position.y = 0.5;
        var rim = new T.Mesh(new T.TorusGeometry(0.95, 0.06, 5, 18), new T.MeshBasicMaterial({ color: 0xffe14a }));
        rim.rotation.x = -Math.PI / 2; rim.position.y = 0.12;
        g.add(box, rim);
        g.position.set(pts[i][0], GROUND_Y, pts[i][1]);
        scene.add(g);
        m.items.push({ x: pts[i][0], z: pts[i][1], group: g, got: false });
      }
      m.markerIdx = 0; setMarker(pts[0][0], pts[0][1], 0xffa030);
    },
    obj: function (m) { return '收集散布斯洛亚特街头的军火箱（' + m.count + '/4）'; },
    prog: function (m) { return '剩余时间 ' + Math.ceil(m.t) + ' 秒'; },
    update: function (m, dt) {
      m.t -= dt;
      if (m.t <= 0) { m.t = 60; toast('时间到，补给计时延长 60 秒'); }
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      for (var i = 0; i < m.items.length; i++) {
        var it = m.items[i];
        if (it.got) continue;
        if (Math.hypot(px - it.x, pz - it.z) < 3.0) {
          it.got = true; scene.remove(it.group); m.count++;
          wstates[1].reserve = Math.min(340, wstates[1].reserve + 40);
          wstates[3].reserve = Math.min(360, wstates[3].reserve + 45);
          player.money += 40;
          sfxPickup(4); toast('军火箱 ' + m.count + '/4 · 弹药 + 现金 +$40', 1300);
          var next = null;
          for (var j = 0; j < m.items.length; j++) if (!m.items[j].got) { next = m.items[j]; break; }
          if (next) setMarker(next.x, next.z, 0xffa030); else hideMarker();
          updateMissionHud();
          if (m.count >= 4) { missionComplete(m); return; }
        }
      }
    },
    cleanup: function (m) { if (m.items) for (var i = 0; i < m.items.length; i++) if (!m.items[i].got) scene.remove(m.items[i].group); }
  },
  {
    id: 5, title: '通缉风暴', reward: 800,
    setup: function (m) { m.t = 95; setWantedLevel(3); hideMarker(); },
    obj: function (m) { return '在警察围捕下存活 95 秒'; },
    prog: function (m) { return '剩余 ' + Math.ceil(m.t) + ' 秒 · 通缉 ' + wanted + ' 星'; },
    update: function (m, dt) {
      m.t -= dt;
      if (wanted < 2) setWantedLevel(2);
      if (m.t <= 0) missionComplete(m);
    }
  },
  {
    id: 6, title: '终局 · 斯洛亚特狂飙', reward: 1200,
    setup: function (m) { m.cp = 0; m.t = 125; m.pts = [[130, -78], [130, 78], [-130, 78], [-130, -78]]; setWantedLevel(2); setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); },
    obj: function (m) { return '在警察追捕下穿越 4 个检查点（' + m.cp + '/4）'; },
    prog: function (m) { return '剩余 ' + Math.ceil(m.t) + ' 秒 · 通缉 ' + wanted + ' 星'; },
    update: function (m, dt) {
      m.t -= dt;
      if (m.t <= 0) { m.cp = 0; m.t = 125; setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); toast('超时！重新开始计时'); return; }
      if (wanted < 2) setWantedLevel(2);
      if (!player.inCar) return;
      var p = m.pts[m.cp];
      if (Math.hypot(player.inCar.x - p[0], player.inCar.z - p[1]) < 11) {
        m.cp++;
        sfxPickup(1);
        if (m.cp >= 4) { missionComplete(m); return; }
        setMarker(m.pts[m.cp][0], m.pts[m.cp][1], 0xffe14a);
        toast('检查点 ' + m.cp + '/4', 1200);
      }
    }
  }
];
function updateMissionHud() {
  if (curMission) {
    var d = curMission.def;
    ui['mission-title'].textContent = d.title;
    ui['mission-obj'].textContent = d.obj(curMission);
    ui['mission-prog'].textContent = d.prog ? d.prog(curMission) : '';
    ui['mission-reward'].textContent = '奖励 $' + d.reward;
  } else if (allDone) {
    ui['mission-title'].textContent = '自由模式';
    ui['mission-obj'].textContent = '主线已通关 · 斯洛亚特市任你驰骋';
    ui['mission-prog'].textContent = '帮派、警察、补给箱与车辆都在等你';
    ui['mission-reward'].textContent = '';
  } else {
    ui['mission-title'].textContent = '新的委托';
    ui['mission-obj'].textContent = '正在接入下一项任务…';
    ui['mission-prog'].textContent = '';
    ui['mission-reward'].textContent = '';
  }
  document.body.classList.add('has-mission');
}
function startMission(i) {
  missionIndex = i;
  var def = MISSION_DEFS[i];
  curMission = { def: def, id: def.id, step: 0, t: 0, count: 0 };
  if (def.setup) def.setup(curMission);
  updateMissionHud();
  toast('新任务：' + def.title, 2000);
}
function cleanupMission(m) {
  if (m && m.def && m.def.cleanup) { try { m.def.cleanup(m); } catch (e) {} }
  hideMarker();
}
function missionComplete(m) {
  var reward = m.def.reward;
  player.money += reward;
  toast('任务完成：' + m.def.title + '  +$' + reward, 2600);
  sfxPickup(1);
  cleanupMission(m);
  curMission = null;
  if (missionIndex + 1 >= MISSION_DEFS.length) {
    missionIndex = MISSION_DEFS.length;
    allDone = true;
    missionGap = 0;
    setTimeout(function () { toast('主线通关！斯洛亚特市进入自由模式', 3200); }, 1500);
  } else {
    missionIndex++;
    missionGap = 3.0;
  }
  updateMissionHud();
  updateHud();
}
function skipMission() {
  if (!curMission) return;
  cleanupMission(curMission);
  curMission = null;
  missionIndex++;
  if (missionIndex >= MISSION_DEFS.length) { missionIndex = MISSION_DEFS.length; allDone = true; missionGap = 0; }
  else missionGap = 1.6;
  toast('已跳过当前任务');
  updateMissionHud();
}
function updateMission(dt) {
  if (curMission) {
    if (curMission.def.update) curMission.def.update(curMission, dt);
  } else if (!allDone) {
    missionGap -= dt;
    if (missionGap <= 0) startMission(missionIndex);
  }
}

/* ---------------- 通缉 ---------------- */
function setWantedLevel(n) {
  wanted = clamp(n, 0, 5);
  crimeCd = 0; wantedTimer = 0;
  if (wanted === 0) despawnCops();
  updateHud();
}
function addWanted(n, silent) {
  if (n <= 0) return;
  var old = wanted;
  wanted = clamp(wanted + n, 0, 5);
  crimeCd = 0; wantedTimer = 0;
  if (wanted > old && !silent) toast('通缉等级上升 ' + '★'.repeat(wanted), 1400);
  if (old === 0 && wanted > 0 && !silent) toast('警察正在赶来！甩开他们可以降低通缉', 2000);
  updateHud();
}
function despawnCops() {
  for (var i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].kind === 'cop' && !enemies[i].dead) removeEnemyNow(enemies[i]);
  }
  for (var ci = cars.length - 1; ci >= 0; ci--) {
    var pc = cars[ci];
    if (!pc.isPolice) continue;
    if (player.inCar === pc) { try { exitCar(); } catch (e) {} }
    scene.remove(pc.group);
    var si = shootables.indexOf(pc.group); if (si >= 0) shootables.splice(si, 1);
    cars.splice(ci, 1);
  }
}
function updateWanted(dt) {
  crimeCd += dt;
  if (wanted > 0) {
    var pxw = player.inCar ? player.inCar.x : player.pos.x;
    var pzw = player.inCar ? player.inCar.z : player.pos.z;
    // 警车追捕：按通缉等级派出 1~3 辆，公路寻路来到玩家附近
    wantedCarCd -= dt;
    var pursuers = 0;
    for (var ci2 = 0; ci2 < cars.length; ci2++) if (cars[ci2].isPolice) pursuers++;
    var carTarget = Math.min(3, Math.max(1, Math.ceil(wanted / 2)));
    if (wantedCarCd <= 0 && pursuers < carTarget) {
      if (typeof TRAFFIC !== 'undefined' && TRAFFIC.spawnPursuit && TRAFFIC.spawnPursuit()) {
        wantedCarCd = Math.max(4.5, 10 - wanted * 1.2);
        if (pursuers === 0) toast('警车正在追捕你！停车配合检查', 2400);
      } else wantedCarCd = 2;
    }
    // 警车靠近且减速后：放下两名步行警员，先 3.5 秒口头警告再追/开枪
    for (var ci3 = 0; ci3 < cars.length; ci3++) {
      var pc2 = cars[ci3];
      if (!pc2.isPolice || pc2._deployed) continue;
      var dpc = Math.hypot(pc2.x - pxw, pc2.z - pzw);
      if (dpc < 30 && Math.abs(pc2.speed) < 12) {
        pc2._deployed = true;
        pc2.mode = 'parked'; pc2.ai = null; pc2.speed = 0; pc2.vx = 0; pc2.vz = 0;
        for (var sSide = -1; sSide <= 1; sSide += 2) {
          var rxp = Math.cos(pc2.yaw) * 1.15 * sSide, rzp = -Math.sin(pc2.yaw) * 1.15 * sSide;
          spawnCop({ x: pc2.x + rxp + Math.sin(pc2.yaw) * 0.9, z: pc2.z + rzp + Math.cos(pc2.yaw) * 0.9, warnT: 3.5 });
        }
        toast('警车已拦下——警察：停车接受检查！', 2400);
      }
    }
    var target = wanted <= 1 ? 0 : Math.min(8, wanted * 2);
    if (aliveCops() < target) {
      copSpawnCd -= dt;
      if (copSpawnCd <= 0) {
        copSpawnCd = Math.max(0.9, 2.4 - wanted * 0.25);
        spawnCop();
      }
    }
    if (curMission && curMission.def.id === 5) { wantedTimer = 0; }
    else {
      var nearestCop = 999;
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.kind === 'cop' && !e.dead) nearestCop = Math.min(nearestCop, Math.hypot(e.pos.x - px, e.pos.z - pz));
      }
      if (nearestCop > 34 && crimeCd > 8) {
        wantedTimer += dt;
        if (wantedTimer > 16) {
          wanted--; wantedTimer = 0; crimeCd = 0;
          if (wanted === 0) { despawnCops(); toast('已甩开警察'); }
          else toast('通缉降低 · ' + '★'.repeat(wanted), 1600);
          updateHud();
        }
      } else wantedTimer = 0;
    }
  } else {
    copSpawnCd = 0.5;
  }
}

/* ---------------- 玩家伤害 / 死亡 / 重生 ---------------- */
function damagePlayer(dmg, src) {
  if (state !== 'playing') return;
  var d = dmg;
  if (player.armor > 0) {
    var a = Math.min(player.armor, d * 0.6);
    player.armor -= a; d -= a;
  }
  player.health -= d;
  hurtT = 0.35;
  sfxHurt();
  if (player.health <= 0) {
    player.health = 0;
    updateHud();
    die();
  } else updateHud();
}
function die() {
  if (state === 'dead') return;
  if (typeof METRO !== 'undefined') METRO.resetRide();
  state = 'dead';
  if (player.inCar) exitCar();
  input.firing = false; input.aimTouch = false; input.aimMouse = false; input.moveX = input.moveY = 0;
  syncToggleBtns();
  document.body.classList.add('dead');
  $('death').classList.add('show');
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  syncBody();
}
function respawn() {
  if (state !== 'dead') return;
  if (typeof METRO !== 'undefined') METRO.resetRide();
  $('death').classList.remove('show');
  player.health = 100; player.armor = 0;
  player.money = Math.max(0, player.money - 200);
  player.pos.set(PLAYER_START.x, GROUND_Y, PLAYER_START.z);
  player.vx = player.vz = player.vy = 0; player.onGround = true;
  playerObj.group.visible = true;
  setWantedLevel(0);
  state = 'playing';
  document.body.classList.remove('dead');
  syncBody();
  updateHud();
  requestLock();
  toast('在白鸥岛广场重生 · 医疗费 $200', 2000);
}

/* ---------------- 射击 / 武器 ---------------- */
var raycaster = new T.Raycaster();
var tv1 = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
function getPlayerPos() {
  if (player.inCar) return { x: player.inCar.x, z: player.inCar.z };
  return { x: player.pos.x, z: player.pos.z };
}
function currentWeapon() { return WEAPONS[player.weapon]; }
function wstate() { return wstates[player.weapon]; }
function startReload() {
  if (player.inCar || state !== 'playing') return;
  var w = currentWeapon(), st = wstate();
  if (player.reloading > 0 || st.mag >= w.mag || st.reserve <= 0) return;
  player.reloading = w.reload * HEROES[heroIdx].reloadMul;
  fpRecoil = 0.4;
  sfxReload();
  updateWeaponHud();
}
function switchWeapon(i) {
  if (i < 0) i = WEAPONS.length - 1;
  if (i >= WEAPONS.length) i = 0;
  if (i === player.weapon) return;
  player.weapon = i;
  player.reloading = 0;
  player.fireCd = Math.min(player.fireCd, 0.12);
  sfxClick();
  updateWeaponHud();
}
function cycleWeapon() { switchWeapon((player.weapon + 1) % WEAPONS.length); }
function spawnTracer(a, b, color) {
  var tr = null;
  for (var i = 0; i < tracers.length; i++) if (!tracers[i].active) { tr = tracers[i]; break; }
  if (!tr) {
    if (tracers.length >= 18) tr = tracers[0];
    else {
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
      var mat = new T.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false });
      var line = new T.Line(geo, mat);
      line.frustumCulled = false;
      scene.add(line);
      tr = { line: line, active: false, t: 0, dur: 0.08 };
      tracers.push(tr);
    }
  }
  var pos = tr.line.geometry.attributes.position;
  pos.setXYZ(0, a.x, a.y, a.z);
  pos.setXYZ(1, b.x, b.y, b.z);
  pos.needsUpdate = true;
  tr.line.material.color.setHex(color || 0xffe08a);
  tr.line.material.opacity = 0.92;
  tr.line.visible = true;
  tr.active = true; tr.t = 0;
}
function updateTracers(dt) {
  for (var i = 0; i < tracers.length; i++) {
    var tr = tracers[i];
    if (!tr.active) continue;
    tr.t += dt;
    tr.line.material.opacity = Math.max(0, 0.92 * (1 - tr.t / tr.dur));
    if (tr.t >= tr.dur) { tr.active = false; tr.line.visible = false; }
  }
}
function tryFire() {
  if (state !== 'playing' || player.inCar) return;
  var w = currentWeapon(), st = wstate();
  if (player.reloading > 0 || player.fireCd > 0) return;
  if (st.mag <= 0) {
    if (st.reserve > 0) startReload(); else { sfxClick(); toast('弹药耗尽', 800); }
    return;
  }
  st.mag--;
  player.fireCd = 60 / w.rpm;
  fpRecoil = 1; fpFlashT = 0.06;
  sfxShot(w);
  camera.getWorldDirection(tv1);
  var origin = tv2.copy(camera.position);
  var fwdX = Math.sin(player.yaw), fwdZ = Math.cos(player.yaw);
  var muzzle = new T.Vector3(player.pos.x + fwdX * 0.75 + Math.cos(player.yaw) * 0.28, player.pos.y + 1.38, player.pos.z + fwdZ * 0.75 - Math.sin(player.yaw) * 0.28);
  if (w.rocket) {
    spawnRocket(muzzle, tv1);
    shakeT = Math.max(shakeT, 0.12);
    // 附近行人逃跑
    for (var p = 0; p < peds.length; p++) if (!peds[p].dead && Math.hypot(peds[p].pos.x - player.pos.x, peds[p].pos.z - player.pos.z) < 30) peds[p].flee = 5;
    updateWeaponHud();
    return;
  }
  for (var s = 0; s < w.pellets; s++) {
    var dir = tv3.copy(tv1);
    dir.x += rand(-1, 1) * w.spread;
    dir.y += rand(-1, 1) * w.spread * 0.7;
    dir.z += rand(-1, 1) * w.spread;
    dir.normalize();
    raycaster.set(origin, dir);
    raycaster.far = w.range;
    raycaster.camera = camera;
    var hits = raycaster.intersectObjects(shootables, true);
    var end = new T.Vector3(origin.x + dir.x * w.range, origin.y + dir.y * w.range, origin.z + dir.z * w.range);
    if (hits.length > 0) {
      var h = hits[0];
      end.copy(h.point);
      resolveBulletHit(h, w.dmg);
    }
    spawnTracer(muzzle, end, w.id === 'sniper' ? 0x9ff4ff : 0xffe08a);
  }
  camPitch = clamp(camPitch + (w.id === 'sniper' ? 0.02 : 0.006), -0.25, 0.85);
  shakeT = Math.max(shakeT, w.id === 'shotgun' ? 0.14 : 0.05);
  for (var p2 = 0; p2 < peds.length; p2++) {
    if (!peds[p2].dead && Math.hypot(peds[p2].pos.x - player.pos.x, peds[p2].pos.z - player.pos.z) < 24) peds[p2].flee = 4;
  }
  updateWeaponHud();
}
function resolveBulletHit(hit, dmg) {
  var o = hit.object;
  while (o && !o.userData.entity) o = o.parent;
  if (!o) return;
  var ent = o.userData.entity;
  if (!ent) return;
  if (ent.kind === 'enemy') {
    damageEnemy(ent.ref, dmg);
  } else if (ent.kind === 'ped') {
    killPed(ent.ref, false);
  } else if (ent.kind === 'car') {
    if (hit.point) spawnSparks(hit.point.x, hit.point.y, hit.point.z, 4);
    damageCar(ent.ref, dmg * 0.6);
  }
}
function updateWeaponTimers(dt) {
  player.fireCd = Math.max(0, player.fireCd - dt);
  if (player.reloading > 0) {
    player.reloading -= dt;
    if (player.reloading <= 0) {
      player.reloading = 0;
      var w = currentWeapon(), st = wstate();
      var need = w.mag - st.mag;
      if (st.reserve === Infinity) st.mag = w.mag;
      else { var take = Math.min(need, st.reserve); st.mag += take; st.reserve -= take; }
      updateWeaponHud();
    }
  }
}
function updateWeaponHud() {
  var w = currentWeapon(), st = wstate();
  ui['weapon-icon'].textContent = w.icon;
  ui['weapon-name'].textContent = w.name;
  ui.ammo.textContent = st.mag;
  ui['ammo-reserve'].textContent = '/ ' + (st.reserve === Infinity ? '∞' : st.reserve);
  if (st.mag <= Math.max(1, Math.ceil(w.mag * 0.2))) ui.ammo.classList.add('low'); else ui.ammo.classList.remove('low');
  if (player.reloading > 0) ui['weapon-name'].textContent = w.name + ' · 换弹中';
  updateWeaponBar();
}
var wslotEls = [];
function buildWeaponBar() {
  ui['weapon-bar'].innerHTML = '';
  wslotEls.length = 0;
  for (var i = 0; i < WEAPONS.length; i++) {
    (function (idx) {
      var b = document.createElement('button');
      b.className = 'wslot';
      b.innerHTML = '<b>' + (idx + 1) + '</b><span>' + WEAPONS[idx].icon + '</span><span class="cnt">' + wstates[idx].mag + '</span>';
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); switchWeapon(idx); }, { passive: false });
      ui['weapon-bar'].appendChild(b);
      wslotEls.push(b);
    })(i);
  }
}
function updateWeaponBar() {
  for (var i = 0; i < wslotEls.length; i++) {
    var b = wslotEls[i];
    b.classList.toggle('active', i === player.weapon);
    var cnt = b.querySelector('.cnt');
    cnt.textContent = wstates[i].mag;
    var low = wstates[i].mag <= Math.max(1, Math.ceil(WEAPONS[i].mag * 0.2));
    cnt.classList.toggle('low', low);
  }
}

/* ---------------- 子弹命中 / 火箭弹 / 爆炸 ---------------- */
function spawnRocket(pos, dir) {
  var mesh = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), new T.MeshBasicMaterial({ color: 0xffb050 }));
  mesh.position.copy(pos);
  scene.add(mesh);
  rockets.push({ mesh: mesh, pos: pos.clone(), dir: dir.clone(), life: 4.5 });
}
function updateRockets(dt) {
  for (var i = rockets.length - 1; i >= 0; i--) {
    var r = rockets[i];
    r.pos.addScaledVector(r.dir, 58 * dt);
    r.mesh.position.copy(r.pos);
    r.life -= dt;
    var hit = r.pos.y < 0.35 || r.life <= 0 || Math.abs(r.pos.x) > WORLD_LIM + 10 || Math.abs(r.pos.z) > WORLD_LIM + 10;
    if (!hit) {
      for (var b = 0; b < buildingRects.length; b++) {
        var R = buildingRects[b];
        if (r.pos.x > R.x1 && r.pos.x < R.x2 && r.pos.z > R.z1 && r.pos.z < R.z2) { hit = true; break; }
      }
    }
    if (!hit) {
      for (var e = 0; e < enemies.length; e++) {
        var en = enemies[e];
        if (!en.dead && (en.pos.x - r.pos.x) * (en.pos.x - r.pos.x) + (en.pos.z - r.pos.z) * (en.pos.z - r.pos.z) < 5.5 && r.pos.y < 3) { hit = true; break; }
      }
    }
    if (!hit) {
      for (var c = 0; c < cars.length; c++) {
        var car = cars[c];
        if (car.mode === 'wreck' || car === player.inCar) continue;
        if (r.pos.y < 2.4 && carCoversPoint(car, r.pos.x, r.pos.z, 0.55)) { hit = true; break; }
      }
    }
    if (hit) {
      explode(r.pos.clone());
      scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      rockets.splice(i, 1);
    }
  }
}
function explode(pos) {
  var mesh = new T.Mesh(new T.SphereGeometry(1, 12, 10), new T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
  mesh.position.copy(pos);
  scene.add(mesh);
  explosions.push({ mesh: mesh, t: 0, dur: 0.38 });
  sfxExplosion();
  shakeT = Math.max(shakeT, 0.45);
  for (var fi = 0; fi < 22; fi++) {
    FX.emit(pos.x, pos.y + 0.2, pos.z, rand(-11, 11), rand(2, 11), rand(-11, 11), rand(0.25, 0.65), rand(0.35, 0.7), 0.05, 1, fi % 3 ? 0xffb060 : 0xffe08a, true, 14, 0.5);
  }
  for (var si = 0; si < 8; si++) {
    FX.emit(pos.x + rand(-1, 1), pos.y + rand(0.2, 1), pos.z + rand(-1, 1), rand(-2, 2), rand(1, 3.5), rand(-2, 2), rand(0.9, 1.6), 0.9, 3.6, 0.5, 0x25262e, false, -0.5, 1.2);
  }
  // 敌人伤害
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (e.dead) continue;
    var d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
    if (d < 9) damageEnemy(e, 60 + 90 * (1 - d / 9));
  }
  // 车辆伤害
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c];
    if (car.mode === 'wreck') continue;
    var dc = Math.hypot(car.x - pos.x, car.z - pos.z);
    if (dc < 8.5) damageCar(car, 55 + 70 * (1 - dc / 8.5));
  }
  // 行人
  for (var p = 0; p < peds.length; p++) {
    var pd = peds[p];
    if (!pd.dead && Math.hypot(pd.pos.x - pos.x, pd.pos.z - pos.z) < 7) { pd.flee = 6; }
  }
  // 玩家
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var dp = Math.hypot(px - pos.x, pz - pos.z);
  if (dp < 7.5) damagePlayer(38 * (1 - dp / 7.5) + 6);
  addWanted(1, true);
}
function updateExplosions(dt) {
  for (var i = explosions.length - 1; i >= 0; i--) {
    var ex = explosions[i];
    ex.t += dt;
    var k = ex.t / ex.dur;
    var s = 0.8 + k * 7.5;
    ex.mesh.scale.setScalar(s);
    ex.mesh.material.opacity = 0.85 * (1 - k);
    if (ex.t >= ex.dur) {
      scene.remove(ex.mesh);
      ex.mesh.geometry.dispose();
      ex.mesh.material.dispose();
      explosions.splice(i, 1);
    }
  }
}

/* ---------------- 车辆逻辑 ---------------- */
function nearestCar(radius) {
  var px = player.pos.x, pz = player.pos.z;
  var best = null, bd = radius;
  for (var i = 0; i < cars.length; i++) {
    var c = cars[i];
    if (c.mode !== 'parked') continue;
    var d = Math.hypot(c.x - px, c.z - pz);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function enterCar(c) {
  if (!c || c.mode === 'wreck') return;
  player.inCar = c;
  c.mode = 'player'; c.speed = 0; c.vx = 0; c.vz = 0; c.steer = 0; c.roll = 0; c.pitch = 0; c.slip = 0; c.hitCd = 0;
  playerObj.group.visible = false;
  player.vx = player.vz = 0;
  input.joy.x = 0; input.joy.y = 0; input.firing = false;
  input.aimTouch = false; input.sprintTouch = false; syncToggleBtns();
  sfxEnter();
  toast('已上车 · ' + c.name, 1200);
  syncBody();
  updateHud();
}
function exitCar() {
  var c = player.inCar;
  if (!c) return;
  if (typeof TRANSIT !== 'undefined') TRANSIT.onPlayerExitVehicle(c);
  c.mode = 'parked'; c.speed = 0; c.vx = 0; c.vz = 0; c.steer = 0; c.roll = 0; c.pitch = 0; c.braking = false; c.brakeSmoke = false;
  if (headLight) headLight.visible = false;
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = -Math.cos(c.yaw), lz = Math.sin(c.yaw);
  var cands = [
    { x: c.x + lx * 2.8, z: c.z + lz * 2.8 },
    { x: c.x - lx * 2.8, z: c.z - lz * 2.8 },
    { x: c.x + fx * 3.6, z: c.z + fz * 3.6 },
    { x: c.x - fx * 3.6, z: c.z - fz * 3.6 }
  ];
  var chosen = null;
  for (var i = 0; i < cands.length; i++) {
    var cc = cands[i];
    if (!circleBlocked(cc.x, cc.z, 0.6)) { chosen = cc; break; }
  }
  if (!chosen) { var pushed = resolveCircle(c.x + lx * 2.8, c.z + lz * 2.8, 0.6); chosen = { x: pushed.x, z: pushed.z }; }
  player.pos.set(chosen.x, GROUND_Y, chosen.z);
  player.vx = player.vz = 0; player.vy = 0; player.onGround = true;
  player.yaw = c.yaw;
  playerObj.group.visible = true;
  playerObj.group.position.copy(player.pos);
  playerObj.group.rotation.y = player.yaw;
  player.inCar = null;
  input.firing = false;
  sfxClick();
  syncBody();
  updateHud();
}
function toggleEnterCar() {
  if (state !== 'playing') return;
  if (typeof METRO !== 'undefined' && METRO.handleInteract()) return;
  if (typeof INTERIORS !== 'undefined' && INTERIORS.handleInteract()) return;
  if (typeof TRANSIT !== 'undefined' && TRANSIT.handleInteract()) return;
  if (player.inCar) { exitCar(); return; }
  var c = nearestCar(4.6);
  if (c) enterCar(c);
}
function damageCar(c, dmg) {
  if (c.mode === 'wreck' || dmg <= 0) return;
  if (c.isBus && typeof TRANSIT !== 'undefined') TRANSIT.onBusAttacked(c, dmg);
  c.health -= dmg;
  c.flashT = 0.16;
  if (c.health > 0 && c !== player.inCar) { carTargetCar = c; carTargetT = 4.0; }
  if (c.health <= 0) {
    c.health = 0;
    wreckCar(c);
  }
}
function wreckCar(c) {
  if (c.mode === 'wreck') return;
  if (c.isBus && typeof TRANSIT !== 'undefined') TRANSIT.onBusWrecked(c);
  var wasPlayer = player.inCar === c;
  if (wasPlayer) { exitCar(); damagePlayer(45); }
  c.mode = 'wreck'; c.speed = 0;
  if (c.ai) c.ai = null;
  c.bodyMat.color.setHex(0x141418);
  c.bodyMat.metalness = 0.15; c.bodyMat.roughness = 0.85;
  if ('clearcoat' in c.bodyMat) c.bodyMat.clearcoat = 0;
  c.bodyMat.emissive = new T.Color(0x000000);
  c.glow.material.opacity = 0.04;
  if (c.headMat) { c.headMat.emissiveIntensity = 0; c.headMat.color.setHex(0x262626); }
  if (c.tailMat) { c.tailMat.emissiveIntensity = 0; c.tailMat.color.setHex(0x220008); }
  if (c.headGlows) c.headGlows.forEach(function (s) { s.visible = false; });
  if (c.tailGlows) c.tailGlows.forEach(function (s) { s.visible = false; });
  c.chassis.rotation.z = 0.06; c.chassis.rotation.x = -0.04;
  c.vx = 0; c.vz = 0; c.speed = 0; c.steer = 0; c.slip = 0;
  explode(new T.Vector3(c.x, 1.2, c.z));
  var idx = shootables.indexOf(c.group); if (idx >= 0) shootables.splice(idx, 1);
  if (c === missionCar) {
    // 任务车被打爆：3 秒后原地重生一辆，保证序章任务能继续
    setTimeout(function () {
      if (missionCar !== c) return;
      var nm = createCar(26, -104, 0, 0xffe14a, '金湾 GT', 'parked', 'coupe');
      missionCar = nm;
      if (curMission && curMission.def.id === 1 && curMission.step < 2) {
        curMission.car = nm;
        if (curMission.step === 1) setMarker(nm.x, nm.z, 0xffe14a);
      }
    }, 3200);
  }
  setTimeout(function () {
    if (c.mode === 'wreck') {
      // 变成普通残骸后，补一辆车流
      if (cars.length < 40) spawnTrafficCarNear(c.x, c.z);
    }
  }, 6000);
}
/* ===== 交通模块 ===== */
/* ============================================================================
   斯洛亚特市 · 交通系统
   信号灯 / 绿波 / 行人过街 / 路网路由 / 载具调度 / 路况 / 能量站
   ============================================================================ */
var PED_WALK_S = 16.4;
function pedCornerIndex(sx, sz) {
  if (sx > 0 && sz < 0) return 1;
  if (sx > 0 && sz > 0) return 2;
  if (sx < 0 && sz > 0) return 3;
  return 0;
}
function pedCornerPos(bx, bz, c) {
  var sx = (c === 1 || c === 2) ? 1 : -1;
  var sz = (c >= 2) ? 1 : -1;
  return { x: bx + sx * PED_WALK_S, z: bz + sz * PED_WALK_S, sx: sx, sz: sz };
}
var TRAFFIC_STATIONS = [
  { x: BLOCKS[9], z: BLOCKS[3], type: 'gas', name: '霜鸦加油站' },
  { x: BLOCKS[5], z: BLOCKS[11], type: 'ev', name: '金湾充电站' }
];

var TRAFFIC = (function () {
  var N = ROADS.length;
  var roadIndex = {};
  for (var ri = 0; ri < N; ri++) roadIndex[ROADS[ri]] = ri;
  var nodes = [];
  for (var ii = 0; ii < N; ii++) for (var jj = 0; jj < N; jj++) {
    var nx = ROADS[ii], nz = ROADS[jj];
    nodes.push({ id: ii * N + jj, i: ii, j: jj, x: nx, z: nz, sig: true, signal: null, heads: [], _state: null, lightGroup: null, queue: [], _lampBase: -1 });
  }
  nodes.forEach(function (nd) {
    if (!nd.sig) return;
    // 沿车流方向组织绿波：东西向道路按 x 递推，南北向道路按 z 递推
    var offset = (nd.i % 2 === 0) ? -nd.x / 11.5 : -nd.z / 11.5;
    nd.signal = { cycle: 64, green: 27, yellow: 3, offset: ((offset % 64) + 64) % 64 };
  });
  function nodeAt(i, j) { if (i < 0 || j < 0 || i >= N || j >= N) return null; return nodes[i * N + j]; }
  function nodeByCoord(x, z) { var i = roadIndex[x], j = roadIndex[z]; if (i === undefined || j === undefined) return null; return nodes[i * N + j]; }
  function edgeAllowed(a, b) {
    if ((a.j === 7 && b.j === 8) || (a.j === 8 && b.j === 7)) {
      return isBridgeX(a.x) && a.i === b.i;
    }
    return true;
  }
  function neighbors(nd) {
    if (nd._nbr) return nd._nbr;
    var arr = [];
    if (nd.i > 0) { var a = nodeAt(nd.i - 1, nd.j); if (a && edgeAllowed(nd, a)) arr.push(a); }
    if (nd.i < N - 1) { var b = nodeAt(nd.i + 1, nd.j); if (b && edgeAllowed(nd, b)) arr.push(b); }
    if (nd.j > 0) { var c = nodeAt(nd.i, nd.j - 1); if (c && edgeAllowed(nd, c)) arr.push(c); }
    if (nd.j < N - 1) { var d = nodeAt(nd.i, nd.j + 1); if (d && edgeAllowed(nd, d)) arr.push(d); }
    nd._nbr = arr; return arr;
  }
  function edgeKey(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
  function speedLimitFor(a, b) {
    var fixed = (a.x === b.x) ? a.x : a.z;
    var av = Math.abs(fixed);
    if (av === 26 || av === 78) return 13;
    if (av === 130) return 15;
    return 10.5;
  }
  function signalPhase(nd, t) {
    if (!nd || !nd.sig) return null;
    var s = nd.signal, cyc = 64, g = 27, y = 3;
    var local = ((t + s.offset) % cyc + cyc) % cyc;
    if (nd._holdAxis && t < nd._holdUntil) {
      if (nd._holdAxis === 'ns' && local >= 24) local = 26.95;
      else if (nd._holdAxis === 'ew' && local >= 56) local = 58.95;
    }
    var o = { local: local, ns: 'red', ew: 'red', nsLeft: 0, ewLeft: 0 };
    if (local < g) { o.ns = 'green'; o.nsLeft = g - local; }
    else if (local < g + y) { o.ns = 'yellow'; o.nsLeft = g + y - local; }
    else if (local < 32) { o.ns = 'red'; o.nsLeft = 32 - local; }
    else if (local < 32 + g) { o.ns = 'red'; o.nsLeft = 64 - local + 32; o.ew = 'green'; o.ewLeft = 32 + g - local; }
    else if (local < 32 + g + y) { o.ns = 'red'; o.nsLeft = 64 - local + 32; o.ew = 'yellow'; o.ewLeft = 32 + g + y - local; }
    else { o.ns = 'red'; o.nsLeft = 32 - (local - 64); o.ew = 'red'; o.ewLeft = 64 - local + 32; }
    if (local >= 32 && local < 64 && o.nsLeft < 0) o.nsLeft = 32 - (local - 64);
    return o;
  }
  function axisState(nd, axis, t) {
    var p = signalPhase(nd, t);
    if (!p) return { state: 'none', left: 0 };
    return axis === 'ns' ? { state: p.ns, left: p.nsLeft } : { state: p.ew, left: p.ewLeft };
  }
  function requestPriority(nd, axis, t) {
    if (!nd || !nd.sig) return false;
    var p = signalPhase(nd, t);
    if (!p) return false;
    var st = axis === 'ns' ? p.ns : p.ew;
    var left = axis === 'ns' ? p.nsLeft : p.ewLeft;
    if (st === 'green' && left > 0.5 && left < 3.2) {
      nd._holdAxis = axis; nd._holdUntil = t + 3.2;
      return true;
    }
    return false;
  }

  /* 路况/事故/拥堵 */
  var hazards = [], congestion = {}, trafficTime = 0, started = false;
  function segDistSq(px, pz, ax, az, bx, bz) {
    var vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
    var l2 = vx * vx + vz * vz; var t = l2 > 0 ? (wx * vx + wz * vz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    var qx = ax + vx * t, qz = az + vz * t;
    return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
  }
  function addHazard(x, z, radius, penalty, seconds) {
    for (var i = 0; i < hazards.length; i++) {
      if (hazards[i].until > trafficTime && Math.hypot(hazards[i].x - x, hazards[i].z - z) < 10) {
        hazards[i].until = Math.max(hazards[i].until, trafficTime + seconds);
        return;
      }
    }
    hazards.push({ x: x, z: z, r: radius || 14, penalty: penalty || 4, until: trafficTime + (seconds || 20) });
    if (hazards.length > 32) hazards.shift();
  }
  function pruneHazards() { for (var i = hazards.length - 1; i >= 0; i--) if (hazards[i].until <= trafficTime) hazards.splice(i, 1); }
  function updateCongestion() {
    var cg = {};
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.mode !== 'traffic' || !c.ai || c.ai.fromId === undefined || c.ai.mode === 'turn') continue;
      if (Math.abs(c.speed) < 2.2) { var k = edgeKey(c.ai.fromId, c.ai.toId); cg[k] = (cg[k] || 0) + 1; }
    }
    congestion = cg;
  }
  function edgeCost(a, b) {
    var cost = 52 / (speedLimitFor(a, b) * 0.86);
    if (b.sig) cost += 2.2;
    var k = edgeKey(a.id, b.id), cg = congestion[k] || 0;
    if (cg >= 2) cost += (cg - 1) * 1.6;
    for (var i = 0; i < hazards.length; i++) {
      var h = hazards[i]; if (h.until <= trafficTime) continue;
      if (segDistSq(h.x, h.z, a.x, a.z, b.x, b.z) < h.r * h.r) cost += h.penalty;
    }
    return cost;
  }
  function dijkstra(startId, destId, avoidFirstId) {
    var n = nodes.length, dist = new Float32Array(n), prev = new Int16Array(n), done = new Uint8Array(n);
    for (var i = 0; i < n; i++) { dist[i] = 1e9; prev[i] = -1; }
    dist[startId] = 0;
    for (var it = 0; it < n; it++) {
      var u = -1, best = 1e9;
      for (var k = 0; k < n; k++) if (!done[k] && dist[k] < best) { best = dist[k]; u = k; }
      if (u < 0 || u === destId) break;
      done[u] = 1;
      var arr = neighbors(nodes[u]);
      for (var j = 0; j < arr.length; j++) {
        var v = arr[j];
        if (u === startId && v.id === avoidFirstId) continue;
        var nd = dist[u] + edgeCost(nodes[u], v);
        if (nd < dist[v.id]) { dist[v.id] = nd; prev[v.id] = u; }
      }
    }
    if (prev[destId] < 0 && destId !== startId) return [];
    var path = [destId], cur = destId, guard = 0;
    while (cur !== startId && guard++ < 400) { cur = prev[cur]; if (cur < 0) return []; path.unshift(cur); }
    return path;
  }
  function pickDest(startId) {
    var s = nodes[startId], id = startId, tries = 0;
    while (tries++ < 30) {
      var cand = Math.floor(Math.random() * nodes.length);
      if (cand === startId) continue;
      var d = Math.hypot(nodes[cand].x - s.x, nodes[cand].z - s.z);
      if (d > 150) { id = cand; break; }
    }
    return id;
  }
  function turnKind(dx, dz, ox, oz) {
    var dot = dx * ox + dz * oz;
    if (dot > 0.5) return 0;
    var rx = -dz, rz = dx; // right vector
    if (ox * rx + oz * rz > 0.5) return 1;
    return -1;
  }

  /* 车辆 AI */
  function attach(c, fromId, toId, s, opt) {
    opt = opt || {};
    var a = nodes[fromId], b = nodes[toId];
    if (!a || !b) return false;
    var dx = b.x - a.x, dz = b.z - a.z;
    dx = dx > 0 ? 1 : (dx < 0 ? -1 : 0); dz = dz > 0 ? 1 : (dz < 0 ? -1 : 0);
    if ((dx === 0 && dz === 0) || (dx !== 0 && dz !== 0)) return false;
    var rx = -dz, rz = dx;
    var dest = pickDest(toId);
    var path = dijkstra(toId, dest, fromId);
    if (!path.length || path.length < 2) { dest = pickDest(toId); path = dijkstra(toId, dest, fromId); }
    var persona = opt.persona || {
      aggr: Math.random(), patience: 0.45 + Math.random() * 0.55,
      distracted: Math.random() < 0.10, speedMul: 0.84 + Math.random() * 0.24,
      accelMul: 0.8 + Math.random() * 0.35, brakeMul: 0.85 + Math.random() * 0.3, horn: Math.random() < 0.45
    };
    if (c.styleName === 'bike') persona.speedMul *= 0.3;
    else if (c.styleName === 'truck' || c.styleName === 'bus') persona.speedMul *= 0.82;
    else if (c.isBike) persona.speedMul *= 0.95;
    c.ai = {
      fromId: fromId, toId: toId, dx: dx, dz: dz, rx: rx, rz: rz, s: s, off: (opt.off != null ? opt.off : [2.0, 6.0][Math.floor(Math.random() * 2)]), mode: 'lane', route: (path.length > 1 ? path.slice(1) : []),
      dest: dest, committed: false, stopArr: null, redWait: 0, lastRouteT: trafficTime, hornCd: 0, stuckT: 0, lastBumpT: -99,
      persona: persona, turn: null
    };
    c.mode = 'traffic';
    setOnEdge(c);
    return true;
  }
  function setOnEdge(c) {
    var ai = c.ai; if (!ai) return;
    var a = nodes[ai.fromId];
    c.x = a.x + ai.dx * ai.s + ai.rx * ai.off;
    c.z = a.z + ai.dz * ai.s + ai.rz * ai.off;
    c.yaw = Math.atan2(ai.dx, ai.dz);
  }
  function ensureNextEdge(c) {
    var ai = c.ai;
    if (!ai) return null;
    if (!ai.route.length) {
      var dest = pickDest(ai.toId);
      if (dest === ai.toId) dest = (ai.toId + 7) % nodes.length;
      var path = dijkstra(ai.toId, dest, ai.fromId);
      if (path.length < 2) {
        var nbs = neighbors(nodes[ai.toId]), pick = null;
        for (var i = 0; i < nbs.length; i++) if (nbs[i].id !== ai.fromId) { pick = nbs[i]; break; }
        if (!pick) pick = nbs[0];
        if (!pick) return null;
        path = [ai.toId, pick.id];
      }
      ai.dest = dest; ai.route = path.slice(1); ai.lastRouteT = trafficTime;
    }
    return nodes[ai.route[0]];
  }
  function maybeReroute(c) {
    var ai = c.ai; if (!ai || ai.mode === 'turn') return;
    if (trafficTime - ai.lastRouteT < 5 + (c.id || 0)) return;
    ai.lastRouteT = trafficTime;
    if (ai.s > 25) return;
    if (!ai.dest || ai.dest === ai.toId) return;
    var path = dijkstra(ai.toId, ai.dest, ai.fromId);
    if (path.length >= 2) ai.route = path.slice(1);
  }
  function intersectionClear(c, nd) {
    for (var i = 0; i < cars.length; i++) {
      var o = cars[i]; if (o === c) continue;
      if (o.mode === 'wreck' || o.mode === 'player' || o.mode === 'traffic' || o.mode === 'parked') {
        var dx = o.x - nd.x, dz = o.z - nd.z;
        if (dx * dx + dz * dz < 21.5 * 21.5) {
          if (o.mode === 'parked' && o.ai === null && Math.abs(o.x - nd.x) > 11 && Math.abs(o.z - nd.z) > 11) continue;
          return false;
        }
      }
    }
    return true;
  }
  function pedNearIntersection(nd, r) {
    if (typeof peds === 'undefined') return false;
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i]; if (p.dead) continue;
      var dx = p.pos.x - nd.x, dz = p.pos.z - nd.z;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }
  function pushQueue(nd, c) {
    var q = [];
    for (var i = 0; i < nd.queue.length; i++) {
      var id = nd.queue[i], o = null;
      for (var k = 0; k < cars.length; k++) if (cars[k].__tid === id) { o = cars[k]; break; }
      if (o && o.mode === 'traffic' && o.ai && o.ai.toId === nd.id && !o.ai.committed) q.push(id);
    }
    if (c && q.indexOf(c.__tid) < 0) q.push(c.__tid);
    nd.queue = q;
  }
  function queueHead(nd) {
    var q = nd.queue, head = null;
    for (var i = 0; i < q.length; i++) {
      var o = null;
      for (var k = 0; k < cars.length; k++) if (cars[k].__tid === q[i]) { o = cars[k]; break; }
      if (!o) continue;
      if (!o.ai || o.ai.toId !== nd.id || o.ai.committed || o.ai.mode !== 'lane') continue;
      // 车还在路口前；按到达时间排队
      if (!head || (o.ai.stopArr || 1e9) < (head.ai.stopArr || 1e9)) head = o;
    }
    return head;
  }
  function yieldToRight(c, nd) {
    var ai = c.ai;
    for (var i = 0; i < cars.length; i++) {
      var o = cars[i]; if (o === c || o.mode !== 'traffic' || !o.ai || o.ai.toId !== nd.id) continue;
      if (!o.ai.stopArr || o.ai.mode !== 'lane') continue;
      if (Math.abs(o.ai.s - (52 - 21 - o.spec.frontZ)) > 2.0) continue;
      if (Math.abs(o.ai.stopArr - ai.stopArr) < 0.9) {
        // 对方来自我的右侧：对方行进方向与我的右侧向量相反
        var dot = o.ai.dx * ai.rx + o.ai.dz * ai.rz;
        if (dot < -0.7) return true;
      }
    }
    return false;
  }

  /* 前车/行人碰撞预判 */
  function findLead(c) {
    var ai = c.ai, best = null;
    var fx = ai.dx, fz = ai.dz, rx = ai.rx, rz = ai.rz;
    for (var i = 0; i < cars.length; i++) {
      var o = cars[i]; if (o === c) continue;
      if (o === c) continue;
      var dxx = o.x - c.x, dzz = o.z - c.z;
      var ahead = dxx * fx + dzz * fz, side = Math.abs(dxx * rx + dzz * rz);
      if (ahead <= 0.4 || ahead > 36) continue;
      if (side > 2.35) continue;
      var gap = ahead - c.spec.frontZ - Math.abs((o.spec && o.spec.rearZ) || 2.2);
      if (gap < -1.5) continue;
      var ospeed = 0, sameDir = false;
      if (o.mode === 'traffic' && o.ai && o.ai.mode === 'lane') {
        sameDir = (o.ai.dx * fx + o.ai.dz * fz) > 0.5;
        ospeed = sameDir ? o.speed : 0;
      } else if (o.mode === 'player') {
        var pv = Math.abs(o.vx * fx + o.vz * fz);
        // 玩家车头朝向无关，按静止障碍处理更安全
        sameDir = false; ospeed = 0;
      }
      if (!sameDir && o.mode === 'traffic' && o.speed > 1) {
        // 对向/横穿车辆，留给路口清空逻辑，不算前车
        continue;
      }
      var cand = { car: o, gap: gap, speed: ospeed, obstacle: !sameDir || ospeed < 0.4 };
      if (!best || gap < best.gap) best = cand;
    }
    return best;
  }
  function pedAhead(c) {
    if (typeof peds === 'undefined') return null;
    var ai = c.ai, fx = ai.dx, fz = ai.dz, rx = ai.rx, rz = ai.rz, best = null;
    var halfW = c.spec.width / 2 + 0.55;
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i]; if (p.dead) continue;
      var dxx = p.pos.x - c.x, dzz = p.pos.z - c.z;
      var ahead = dxx * fx + dzz * fz, side = Math.abs(dxx * rx + dzz * rz);
      if (ahead > 1.2 && ahead < 12.5 && side < halfW) {
        var gap = ahead - c.spec.frontZ - 0.35;
        if (gap < 0.2) gap = 0.2;
        if (best === null || gap < best) best = gap;
      }
    }
    return best;
  }
  function trafficBump(c, lead) {
    if (!lead) return;
    if (trafficTime - c.ai.lastBumpT < 5) return;
    if (lead.gap < 0.75 && c.speed > 3.0 && lead.speed < 1.0) {
      var closing = c.speed - lead.speed;
      if (closing > 3.5) {
        c.ai.lastBumpT = trafficTime;
        var before = c.speed; c.speed = 0;
        damageCar(c, Math.min(16, 3 + closing * 1.2));
        if (lead.car && lead.car.mode === 'traffic') {
          lead.car.ai.lastBumpT = trafficTime;
          lead.car.speed = 0; damageCar(lead.car, Math.min(14, 2 + closing));
        }
        addHazard(c.x, c.z, 13, 4.2, 20);
        if (Math.hypot(c.x - getPlayerPos().x, c.z - getPlayerPos().z) < 80 && typeof sfxCrash === 'function') sfxCrash(0.6);
      }
    }
  }
  function checkPedCollision(c) {
    if (typeof peds === 'undefined') return;
    var ai = c.ai;
    var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i]; if (p.dead) continue;
      var dxp = p.pos.x - c.x, dzp = p.pos.z - c.z;
      var ahead = dxp * fx + dzp * fz, side = Math.abs(dxp * (-fz) + dzp * fx);
      if (ahead > c.spec.rearZ - 0.3 && ahead < c.spec.frontZ + 0.3 && side < c.spec.width / 2 + 0.25 && c.speed > 2.0) {
        killPed(p, true, c.vx || fx * c.speed, c.vz || fz * c.speed, false);
      }
    }
  }

  /* 转弯 */
  function startTurn(c) {
    var ai = c.ai;
    var outNode = ensureNextEdge(c);
    if (!outNode) { ai.s = 52 - 21; return; }
    var outId = ai.route.shift();
    var outNode2 = nodes[outId] || outNode;
    var toNode = nodes[ai.toId];
    var ox = outNode2.x - toNode.x, oz = outNode2.z - toNode.z;
    ox = ox > 0 ? 1 : (ox < 0 ? -1 : 0); oz = oz > 0 ? 1 : (oz < 0 ? -1 : 0);
    if ((ox === 0 && oz === 0) || (ox !== 0 && oz !== 0)) return;
    var turnD = turnKind(ai.dx, ai.dz, ox, oz);
    var orx = -oz, orz = ox;
    var turnS = 52 - 21;
    var p0x = toNode.x - ai.dx * 21 + ai.rx * ai.off, p0z = toNode.z - ai.dz * 21 + ai.rz * ai.off;
    var p3x = outNode2.x + ox * 21 + orx * ai.off, p3z = outNode2.z + oz * 21 + orz * ai.off;
    var p1x = p0x + ai.dx * 21, p1z = p0z + ai.dz * 21;
    var p2x = p3x - ox * 21, p2z = p3z - oz * 21;
    var len = Math.abs(p1x - p0x) + Math.abs(p1z - p0z) + Math.abs(p2x - p1x) + Math.abs(p2z - p1z) + Math.abs(p3x - p2x) + Math.abs(p3z - p2z);
    if (len < 4) len = 23;
    var limit = speedLimitFor(toNode, outNode2) * ai.persona.speedMul * 0.88;
    var target = turnD === 0 ? Math.min(limit, c.phys.maxSpeed * 0.85) : (turnD === 1 ? Math.min(limit * 0.55, 5.8) : Math.min(limit * 0.6, 6.6));
    target = Math.max(2.5, target);
    ai.turn = {
      fromId: ai.toId, toId: outId, fromDx: ai.dx, fromDz: ai.dz, outDx: ox, outDz: oz,
      p0x: p0x, p0z: p0z, p1x: p1x, p1z: p1z, p2x: p2x, p2z: p2z, p3x: p3x, p3z: p3z,
      len: len, t: 0, speed: target, turnD: turnD, outNodeId: outId
    };
    ai.mode = 'turn';
    ai.s = turnS;
    c.x = p0x; c.z = p0z;
    c.speed = Math.min(c.speed, target + 2);
    if (c.steer !== undefined) c.steer = turnD * 0.6;
  }
  function advanceTurn(c, dt) {
    var ai = c.ai, tt = ai.turn; if (!tt) { ai.mode = 'lane'; return; }
    // 转弯中让行行人
    var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), pedBlock = false;
    if (typeof peds !== 'undefined') {
      for (var pi = 0; pi < peds.length; pi++) {
        var pp = peds[pi]; if (pp.dead) continue;
        var dpx = pp.pos.x - c.x, dpz = pp.pos.z - c.z;
        var pa = dpx * fx + dpz * fz, ps = Math.abs(dpx * (-fz) + dpz * fx);
        if (pa > 0.5 && pa < 7.5 && ps < c.spec.width / 2 + 0.9) { pedBlock = true; break; }
      }
    }
    if (pedBlock) c.speed = Math.max(0, c.speed - c.phys.brake * 0.55 * dt);
    else c.speed = Math.min(tt.speed, c.speed + c.phys.accel * 0.32 * dt);
    // 前车在路口内挡路
    var lead = findLead(c);
    if (lead && lead.gap < 3.0) c.speed = Math.max(0, c.speed - c.phys.brake * 0.55 * dt);
    tt.t += (Math.max(0, c.speed) * dt) / tt.len;
    if (tt.t >= 1) {
      var fromNode = nodes[tt.fromId], toNode = nodes[tt.toId];
      c.x = tt.p3x; c.z = tt.p3z;
      ai.fromId = tt.fromId; ai.toId = tt.toId;
      var dx = toNode.x - fromNode.x, dz = toNode.z - fromNode.z;
      ai.dx = dx > 0 ? 1 : (dx < 0 ? -1 : 0); ai.dz = dz > 0 ? 1 : (dz < 0 ? -1 : 0);
      ai.rx = -ai.dz; ai.rz = ai.dx;
      ai.s = 21; ai.mode = 'lane'; ai.turn = null; ai.committed = false; ai.stopArr = null; ai.redWait = 0;
      c.yaw = Math.atan2(ai.dx, ai.dz);
      c.steer = 0;
      c.vx = ai.dx * c.speed; c.vz = ai.dz * c.speed;
      return;
    }
    var t = tt.t, u = 1 - t;
    var x = u * u * u * tt.p0x + 3 * u * u * t * tt.p1x + 3 * u * t * t * tt.p2x + t * t * t * tt.p3x;
    var z = u * u * u * tt.p0z + 3 * u * u * t * tt.p1z + 3 * u * t * t * tt.p2z + t * t * t * tt.p3z;
    var dxT = 3 * u * u * (tt.p1x - tt.p0x) + 6 * u * t * (tt.p2x - tt.p1x) + 3 * t * t * (tt.p3x - tt.p2x);
    var dzT = 3 * u * u * (tt.p1z - tt.p0z) + 6 * u * t * (tt.p2z - tt.p1z) + 3 * t * t * (tt.p3z - tt.p2z);
    var yy = Math.atan2(dxT, dzT);
    if (isFinite(yy)) c.yaw = yy;
    c.x = x; c.z = z;
    c.vx = Math.sin(c.yaw) * c.speed; c.vz = Math.cos(c.yaw) * c.speed;
    checkPedCollision(c);
  }

  /* 每帧车辆更新 */
  function updateVehicle(c, dt) {
    if (!c.ai) return;
    if (c.ai.mode === 'turn') { advanceTurn(c, dt); return; }
    var ai = c.ai;
    var from = nodes[ai.fromId], to = nodes[ai.toId];
    if (!from || !to) { c.ai = null; return; }
    var dx = ai.dx, dz = ai.dz, rx = ai.rx, rz = ai.rz;
    var frontZ = c.spec.frontZ || 2.2;
    var stopS = 52 - 21 - frontZ;
    var turnS = 52 - 21;
    var limitBase = speedLimitFor(from, to) * ai.persona.speedMul * 0.88;
    var v0 = Math.min(limitBase, c.phys.maxSpeed * 0.9);
    var outNode = null, turnD = 0;
    if (ai.s > stopS - 16) {
      outNode = ensureNextEdge(c);
      if (outNode) turnD = turnKind(dx, dz, outNode.x - to.x, outNode.z - to.z);
    }
    var canEnter = true, reason = '';
    var distStop = stopS - ai.s;
    if (distStop > -0.1) {
      if (to.sig && !c.isPolice) {
        var axis = dz !== 0 ? 'ns' : 'ew';
        var st = axisState(to, axis, trafficTime);
        if (st.state === 'green') {
          canEnter = intersectionClear(c, to);
          if (!canEnter) reason = 'blocked';
        } else if (st.state === 'yellow') {
          var stopAbility = (c.speed * c.speed) / (2 * Math.max(4, c.phys.brake * ai.persona.brakeMul * 0.5));
          if (distStop > stopAbility + 1.2) { canEnter = false; reason = 'yellow'; }
          else { canEnter = intersectionClear(c, to); if (!canEnter) { canEnter = false; reason = 'blocked'; } }
        } else {
          // 红灯：右转可停稳后观察放行
          if (turnD === 1 && ai.s > stopS - 0.9 && c.speed < 1.0) {
            ai.redWait += dt;
            if (ai.redWait > 0.75 + ai.persona.patience * 0.45 && intersectionClear(c, to) && (turnD === 0 || !pedNearIntersection(to, 9.5))) canEnter = true;
            else { canEnter = false; reason = 'red'; }
          } else { canEnter = false; reason = 'red'; if (turnD !== 1) ai.redWait = 0; }
        }
        if (canEnter && turnD !== 0 && pedNearIntersection(to, 9.5)) { canEnter = false; reason = 'ped'; }
      } else {
        // 无信号：全向停车 + 右侧优先
        if (c.isPolice) {
          canEnter = intersectionClear(c, to);
          if (!canEnter) reason = 'blocked';
        } else if (ai.s >= stopS - 0.18 && c.speed < 0.75) {
          if (!ai.stopArr) ai.stopArr = trafficTime;
          pushQueue(to, c);
          var head = queueHead(to);
          var yieldR = yieldToRight(c, to);
          canEnter = (head === c) && !yieldR && intersectionClear(c, to) && !(turnD !== 0 && pedNearIntersection(to, 9));
          if (!canEnter && (trafficTime - ai.stopArr) > 9 && intersectionClear(c, to) && head === c) canEnter = true;
        } else { canEnter = false; reason = 'stop'; }
      }
    } else {
      ai.committed = true;
      canEnter = true;
    }

    var vTarget = v0;
    if (c.isPolice) {
      var ppP = getPlayerPos();
      var pdx = ppP.x - c.x, pdz = ppP.z - c.z;
      var aheadP = pdx * Math.sin(c.yaw) + pdz * Math.cos(c.yaw);
      var distP = Math.hypot(pdx, pdz);
      if (distP < 36 && aheadP > -2) vTarget = Math.min(vTarget, Math.max(0, (distP - 13) * 0.85));
    }
    if (!canEnter) {
      var dstop = Math.max(0, stopS - ai.s - 0.25);
      var decel = Math.max(3.2, Math.min(6.2, c.phys.brake * ai.persona.brakeMul * 0.45));
      vTarget = Math.min(vTarget, Math.sqrt(2 * decel * dstop));
      if (dstop < 0.3) vTarget = 0;
    }
    var lead = findLead(c);
    if (lead) {
      var minGap = 2.3 + frontZ * 0.12;
      if (lead.gap < minGap + 0.7) vTarget = 0;
      else {
        var follow = Math.max(0, lead.speed + (lead.gap - minGap) * 0.5);
        vTarget = Math.min(vTarget, follow);
        if (lead.obstacle && lead.gap < 16) vTarget = Math.min(vTarget, Math.sqrt(2 * 3.5 * Math.max(0, lead.gap - minGap)));
      }
      trafficBump(c, lead);
    }
    if (reason === 'blocked' || reason === 'red' || reason === 'ped') {
      if (lead && lead.car === player.inCar) { /* 等玩家离开 */ }
      if (trafficTime - ai.hornCd > 3.5 && ai.persona.horn && Math.hypot(c.x - getPlayerPos().x, c.z - getPlayerPos().z) < 55) {
        if (intersectionClearFalseByPlayer(c, to) || (lead && lead.obstacle && lead.gap < 5)) {
          ai.hornCd = trafficTime;
          if (typeof sfxHorn === 'function') sfxHorn();
        }
      }
    }
    var pg = pedAhead(c);
    if (pg !== null) {
      var pv = Math.max(0, (pg - 1.8) * 1.15);
      vTarget = Math.min(vTarget, pv);
      if (c.speed > 6 && pg < 5 && trafficTime - ai.hornCd > 4) { ai.hornCd = trafficTime; if (ai.persona.horn && typeof sfxHorn === 'function') sfxHorn(); }
    }
    // 偶尔分心：收油/反应慢
    if (ai.persona.distracted && Math.random() < 0.0015) ai.distractT = 1.6;
    if (ai.distractT > 0) { ai.distractT -= dt; vTarget *= 0.55; }
    if (c.phys.fuelType === 'human') vTarget = Math.min(vTarget, 4.0);
    if (vTarget > c.speed) c.speed = Math.min(vTarget, c.speed + c.phys.accel * 0.42 * ai.persona.accelMul * dt);
    else c.speed = Math.max(vTarget, c.speed - Math.max(2.5, c.phys.brake * 0.55 * ai.persona.brakeMul) * dt);

    var nextS = ai.s + c.speed * dt;
    if (!canEnter && nextS > stopS && ai.s <= stopS + 0.05) { nextS = stopS; c.speed = 0; }
    ai.s = nextS;
    if (ai.s >= turnS) {
      // 进入路口，开始转弯/直行穿越
      var outCheck = ensureNextEdge(c);
      if (outCheck && ai.route.length) {
        startTurn(c);
        return;
      }
      // 没有路线（边界），锁在路口外
      ai.s = turnS - 0.05; c.speed = 0;
    }
    c.x = from.x + dx * ai.s + rx * ai.off;
    c.z = from.z + dz * ai.s + rz * ai.off;
    c.yaw = Math.atan2(dx, dz);
    c.vx = dx * c.speed; c.vz = dz * c.speed;
    if (ai.s > stopS - 12) c.steer = turnD * 0.35 * Math.min(1, c.speed / 6);
    else c.steer = 0;
    // 卡死检测
    if (c.speed < 0.2) ai.stuckT += dt; else ai.stuckT = Math.max(0, ai.stuckT - dt * 2);
    if (ai.stuckT > 38) {
      var pp = getPlayerPos();
      if (Math.hypot(c.x - pp.x, c.z - pp.z) > 95 || !inViewForSpawn(c.x, c.z, 110)) { respawn(c); return; }
      ai.stuckT = 18;
    }
    checkPedCollision(c);
  }
  function intersectionClearFalseByPlayer(c, nd) {
    if (!player || !player.inCar) return false;
    var o = player.inCar;
    return Math.hypot(o.x - nd.x, o.z - nd.z) < 21.5;
  }

  /* 生成与回收 */
  var tmpV = new T.Vector3();
  function inViewForSpawn(x, z, maxDist) {
    var pp = getPlayerPos();
    var dist = Math.hypot(x - pp.x, z - pp.z);
    if (dist > maxDist) return false;
    if (!camera) return dist < 40;
    camera.getWorldDirection(tmpV);
    var dx = x - camera.position.x, dz = z - camera.position.z;
    var len = Math.hypot(dx, dz) || 1;
    var dot = (tmpV.x * dx + tmpV.z * dz) / len;
    // 玩家到目标间有遮挡则不认为在视野内（简化）
    if (dist < 120 && dot > 0.12) return true;
    return dist < 34;
  }
  function playerDistance(x, z) { var pp = getPlayerPos(); return Math.hypot(x - pp.x, z - pp.z); }
  var SP = {
    'coupe': 4, 'sedan': 18, 'van': 8, 'supercar': 2, 'sport': 5, 'muscle': 5, 'suv': 10, 'offroad': 4, 'hatch': 8,
    'pickup': 5, 'truck': 4, 'bus': 3, 'limo': 1, 'taxi': 12, 'police': 2, 'moto': 5, 'bike': 3
  };
  var SP_OUT = { 'coupe': 2, 'sedan': 12, 'van': 10, 'supercar': 1, 'sport': 2, 'muscle': 3, 'suv': 14, 'offroad': 6, 'hatch': 7, 'pickup': 10, 'truck': 7, 'bus': 4, 'limo': 0, 'taxi': 3, 'police': 2, 'moto': 4, 'bike': 4 };
  function pickStyle(a, b) {
    var table = (Math.abs(a.x) <= 78 && Math.abs(a.z) <= 78) ? SP : SP_OUT;
    var total = 0; for (var k in table) total += table[k];
    var r = Math.random() * total;
    for (var k2 in table) { r -= table[k2]; if (r <= 0) return k2; }
    return 'sedan';
  }
  function pickColor(style) {
    if (style === 'taxi') return 0xffc21f;
    if (style === 'police') return 0xe8eef8;
    if (style === 'bus') return [0x4fd0ff, 0xff8855, 0x55e0a0][Math.floor(Math.random() * 3)];
    if (style === 'truck') return [0xff7a2f, 0x6b7a8f, 0xd8dde8][Math.floor(Math.random() * 3)];
    return carColors[Math.floor(Math.random() * carColors.length)];
  }
  function pickSpawn(opt) {
    opt = opt || {};
    var pp = getPlayerPos();
    var tries = 0;
    while (tries++ < 80) {
      var a = nodes[Math.floor(Math.random() * nodes.length)];
      var nbs = neighbors(a); if (!nbs.length) continue;
      var b = nbs[Math.floor(Math.random() * nbs.length)];
      if (Math.abs(a.x) === 130 && Math.abs(b.x) === 130 && Math.abs(a.z + b.z) < 60) {
        // 桥上也要有车，但允许
      }
      var dx = b.x - a.x, dz = b.z - a.z;
      dx = dx > 0 ? 1 : (dx < 0 ? -1 : 0); dz = dz > 0 ? 1 : (dz < 0 ? -1 : 0);
      var s = 13 + Math.random() * 20;
      var lane = [2.0, 6.0][Math.floor(Math.random() * 2)], rx = -dz, rz = dx;
      var x = a.x + dx * s + rx * lane, z = a.z + dz * s + rz * lane;
      if (inSea(x, z)) continue;
      var dist = Math.hypot(x - pp.x, z - pp.z);
      if (dist < (opt.minDist || 62) || dist > 250) continue;
      if (inViewForSpawn(x, z, 118)) continue;
      var blocked = false;
      for (var i = 0; i < cars.length; i++) {
        var o = cars[i]; if (Math.hypot(o.x - x, o.z - z) < 9) { blocked = true; break; }
      }
      if (blocked) continue;
      return { a: a, b: b, s: s, x: x, z: z, yaw: Math.atan2(dx, dz), dx: dx, dz: dz, off: lane };
    }
    return null;
  }
  function respawn(c) {
    var sp = pickSpawn({ minDist: 55 });
    if (!sp) return false;
    c.ai = null;
    c.mode = 'traffic';
    c.health = 100; c.damage = { engine: 0, tires: 0, trans: 0 };
    c.fuel = c.fuelMax > 0 ? c.fuelMax * (0.5 + Math.random() * 0.5) : 0;
    c.vx = 0; c.vz = 0; c.speed = 0; c.roll = 0; c.pitch = 0; c.flashT = 0; c.smokeT = 0;
    var ok = attach(c, sp.a.id, sp.b.id, sp.s);
    if (ok) { c.speed = Math.min(speedLimitFor(sp.a, sp.b) * 0.6, c.phys.maxSpeed * 0.55); c.x = sp.x; c.z = sp.z; }
    return ok;
  }
  function spawnOne() {
    for (var tries = 0; tries < 8; tries++) {
      var sp = pickSpawn({});
      if (!sp) continue;
      var style = pickStyle(sp.a, sp.b);
      var color = pickColor(style);
      var name = STYLE_NAMES[style] || '港都轿车';
      var c = createCar(sp.x, sp.z, sp.yaw, color, name, 'traffic', style);
      c.__tid = ++tidCounter;
      var ok = attach(c, sp.a.id, sp.b.id, sp.s, { off: sp.off });
      if (ok) { c.speed = Math.min(speedLimitFor(sp.a, sp.b) * 0.55, c.phys.maxSpeed * 0.5); return c; }
      // 失败就移除
      scene.remove(c.group); var si = shootables.indexOf(c.group); if (si >= 0) shootables.splice(si, 1);
      var ci = cars.indexOf(c); if (ci >= 0) cars.splice(ci, 1);
    }
    return null;
  }
  var tidCounter = 0;
  function countTraffic() { var n = 0; for (var i = 0; i < cars.length; i++) if (cars[i].mode === 'traffic' && cars[i].ai && cars[i].ai.fromId !== undefined) n++; return n; }
  function targetTraffic() {
    var q = (typeof quality !== 'undefined') ? quality : 'high';
    var t = q === 'low' ? 15 : q === 'medium' ? 18 : q === 'ultra' ? 28 : 22;
    if (state === 'menu' || state === 'dead') t = 10;
    return t;
  }
  function recycleFar() {
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.mode !== 'traffic' || !c.ai || c.ai.mode === 'turn' || c.isPolice) continue;
      var d = playerDistance(c.x, c.z);
      if (d > 265 && !inViewForSpawn(c.x, c.z, 140)) respawn(c);
    }
  }
  function nearestNodeId(x, z) {
    var bi = Math.max(0, Math.min(N - 1, Math.round((x + 390) / 52)));
    var bj = Math.max(0, Math.min(N - 1, Math.round((z + 390) / 52)));
    return nodeAt(bi, bj).id;
  }
  function spawnPursuit() {
    var pp = getPlayerPos();
    var best = null;
    for (var tr = 0; tr < 80; tr++) {
      var nd = nodes[Math.floor(Math.random() * nodes.length)];
      var dd = Math.hypot(nd.x - pp.x, nd.z - pp.z);
      if (dd >= 52 && dd <= 115 && !inSea(nd.x, nd.z)) { best = nd; break; }
    }
    if (!best) best = nodes[Math.floor(Math.random() * nodes.length)];
    var nbs = neighbors(best); if (!nbs.length) return null;
    var nxt = nbs[Math.floor(Math.random() * nbs.length)];
    var c = createCar(best.x, best.z, Math.atan2(nxt.x - best.x, nxt.z - best.z), 0xe8eef8, '警车 · 追捕', 'traffic', 'police');
    var ok = attach(c, best.id, nxt.id, 14 + Math.random() * 12, {
      persona: { aggr: 1, patience: 0.3, distracted: false, speedMul: 1.3, accelMul: 1.2, brakeMul: 1.15, horn: true }
    });
    if (!ok) {
      scene.remove(c.group);
      var si0 = shootables.indexOf(c.group); if (si0 >= 0) shootables.splice(si0, 1);
      var ci0 = cars.indexOf(c); if (ci0 >= 0) cars.splice(ci0, 1);
      return null;
    }
    c.isPolice = true; c._deployed = false;
    if (c.ai) { c.ai.route = []; c.ai.dest = nearestNodeId(pp.x, pp.z); }
    return c;
  }
  var policeT = 0;
  function ensureStarted() {
    if (started) return; started = true;
    var firstId = 0;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.mode === 'traffic' && (!c.ai || c.ai.fromId === undefined)) {
        if (!c.__tid) c.__tid = ++tidCounter;
        c.ai = null;
        respawn(c);
      } else if (c.ai && c.ai.fromId !== undefined && !c.__tid) c.__tid = ++tidCounter;
    }
  }
  var spawnT = 0, congT = 0, recycleT = 0, rerouteT = 0;
  function updateWorld(dt) {
    trafficTime += dt;
    updateLights(dt);
    if (!started) ensureStarted();
    congT -= dt; if (congT <= 0) { congT = 1.0; updateCongestion(); pruneHazards(); }
    recycleT -= dt; if (recycleT <= 0) { recycleT = 0.5; recycleFar(); }
    spawnT -= dt;
    if (spawnT <= 0) {
      var cnt = countTraffic(), tgt = targetTraffic();
      if (cnt < tgt) {
        spawnOne();
        spawnT = cnt < tgt * 0.55 ? 0.18 : 0.85;
      } else spawnT = 0.6;
    }
    rerouteT -= dt;
    if (rerouteT <= 0) {
      rerouteT = 1.5;
      for (var i = 0; i < cars.length; i++) {
        var c = cars[i];
        if (c.mode === 'traffic' && c.ai && c.ai.mode === 'lane') maybeReroute(c);
      }
    }
    policeT -= dt;
    if (policeT <= 0) {
      policeT = 0.55;
      var ppc = getPlayerPos(), pDest = nearestNodeId(ppc.x, ppc.z);
      for (var pi = 0; pi < cars.length; pi++) {
        var pc = cars[pi];
        if (!pc.isPolice || pc.mode !== 'traffic' || !pc.ai || pc.ai.mode !== 'lane') continue;
        var pai = pc.ai;
        if (pai.toId === pDest) {
          var pnbs = neighbors(nodes[pai.toId]);
          if (pnbs.length) { var pk = pnbs[Math.floor(Math.random() * pnbs.length)]; pai.dest = pk.id; pai.route = [pk.id]; pai.lastRouteT = trafficTime; }
        } else {
          var pth = dijkstra(pai.toId, pDest, pai.fromId);
          if (pth.length >= 2) { pai.dest = pDest; pai.route = pth.slice(1); pai.lastRouteT = trafficTime; }
        }
      }
    }
  }

  /* 信号灯材质与灯杆 */
  var lampGeo = new T.SphereGeometry(0.15, 10, 8);
  var headMatBlack = new T.MeshStandardMaterial({ color: 0x0b0f16, roughness: 0.55, metalness: 0.4 });
  var poleMat = new T.MeshStandardMaterial({ color: 0x26303d, roughness: 0.5, metalness: 0.6 });
  var lampMats = {
    redOn: new T.MeshBasicMaterial({ color: 0xff365c }), redOff: new T.MeshBasicMaterial({ color: 0x3a1018 }),
    yelOn: new T.MeshBasicMaterial({ color: 0xffe36a }), yelOff: new T.MeshBasicMaterial({ color: 0x3a3114 }),
    grnOn: new T.MeshBasicMaterial({ color: 0x3cff9a }), grnOff: new T.MeshBasicMaterial({ color: 0x0d2a1e })
  };
  var headCoreGeo = new T.BoxGeometry(0.48, 1.34, 0.30);
  var headBackGeo = new T.BoxGeometry(0.62, 1.48, 0.08);
  var poleGeo = new T.CylinderGeometry(0.055, 0.08, 4.5, 8);
  var lampOffsets = [0.42, 0.0, -0.42];
  var headPut = [
    { axis: 'ns', ox: 9.7, oz: -9.7, ry: Math.PI },
    { axis: 'ns', ox: -9.7, oz: 9.7, ry: 0 },
    { axis: 'ew', ox: -9.7, oz: -9.7, ry: -Math.PI / 2 },
    { axis: 'ew', ox: 9.7, oz: 9.7, ry: Math.PI / 2 }
  ];
  var COL_ON = [new T.Color(0xff365c), new T.Color(0xffe36a), new T.Color(0x3cff9a)];
  var COL_OFF = [new T.Color(0x3a1018), new T.Color(0x3a3114), new T.Color(0x0d2a1e)];
  var lampInsts = [], sigTotal = 0;
  function buildSignals() {
    var sigNodes = [];
    for (var i = 0; i < nodes.length; i++) if (nodes[i].sig) sigNodes.push(nodes[i]);
    sigTotal = sigNodes.length * 4;
    if (!sigTotal) return;
    function mkInst(geo, mat) {
      var inst = new T.InstancedMesh(geo, mat, sigTotal);
      inst.frustumCulled = false; inst.castShadow = false; inst.receiveShadow = false;
      scene.add(inst); return inst;
    }
    var poleInst = mkInst(poleGeo, poleMat);
    var coreInst = mkInst(headCoreGeo, headMatBlack);
    var backInst = mkInst(headBackGeo, headMatBlack);
    lampInsts = [];
    for (var kk = 0; kk < 3; kk++) {
      var lmMat = new T.MeshBasicMaterial({ color: 0xffffff });
      lampInsts.push(mkInst(lampGeo, lmMat));
    }
    var dummyH = new T.Object3D(), local = new T.Object3D(), M = new T.Matrix4();
    var idx = 0;
    for (var ni = 0; ni < sigNodes.length; ni++) {
      var nd = sigNodes[ni];
      nd._lampBase = idx;
      nd._state = null;
      for (var h = 0; h < 4; h++) {
        var cfg = headPut[h];
        dummyH.position.set(nd.x + cfg.ox, 0, nd.z + cfg.oz);
        dummyH.rotation.set(0, cfg.ry, 0);
        dummyH.updateMatrix();
        (function (lx, ly, lz, inst) {
          local.position.set(lx, ly, lz); local.rotation.set(0, 0, 0); local.scale.set(1, 1, 1); local.updateMatrix();
          M.multiplyMatrices(dummyH.matrix, local.matrix); inst.setMatrixAt(idx, M);
        })(0, 2.25, 0, poleInst);
        (function (lx, ly, lz, inst) {
          local.position.set(lx, ly, lz); local.updateMatrix();
          M.multiplyMatrices(dummyH.matrix, local.matrix); inst.setMatrixAt(idx, M);
        })(0, 4.35, 0, coreInst);
        (function (lx, ly, lz, inst) {
          local.position.set(lx, ly, lz); local.updateMatrix();
          M.multiplyMatrices(dummyH.matrix, local.matrix); inst.setMatrixAt(idx, M);
        })(0, 4.35, -0.15, backInst);
        for (var k = 0; k < 3; k++) {
          local.position.set(0, 4.35 + lampOffsets[k], 0.16); local.updateMatrix();
          M.multiplyMatrices(dummyH.matrix, local.matrix);
          lampInsts[k].setMatrixAt(idx, M);
          lampInsts[k].setColorAt(idx, COL_OFF[k]);
        }
        idx++;
      }
    }
    poleInst.instanceMatrix.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    backInst.instanceMatrix.needsUpdate = true;
    for (var q = 0; q < 3; q++) {
      lampInsts[q].instanceMatrix.needsUpdate = true;
      if (lampInsts[q].instanceColor) lampInsts[q].instanceColor.needsUpdate = true;
    }
  }
  function setNodeLamps(nd, ph) {
    if (nd._lampBase < 0) return;
    for (var h = 0; h < 4; h++) {
      var state = h < 2 ? ph.ns : ph.ew;
      var onIdx = state === 'red' ? 0 : (state === 'yellow' ? 1 : 2);
      for (var k = 0; k < 3; k++) lampInsts[k].setColorAt(nd._lampBase + h, k === onIdx ? COL_ON[k] : COL_OFF[k]);
    }
  }
  function updateLights(dt) {
    var pp = getPlayerPos(), dirty = false;
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i]; if (!nd.sig) continue;
      var dx = nd.x - pp.x, dz = nd.z - pp.z, d2 = dx * dx + dz * dz;
      var ph = signalPhase(nd, trafficTime);
      var key = ph.ns + '|' + ph.ew;
      if (d2 < 185 * 185 && nd._state !== key) {
        nd._state = key; setNodeLamps(nd, ph); dirty = true;
      }
      nd._phase = ph;
    }
    if (dirty) for (var k = 0; k < 3; k++) if (lampInsts[k] && lampInsts[k].instanceColor) lampInsts[k].instanceColor.needsUpdate = true;
  }

  /* 行人过街 */
  function crossCandidatesAt(bx, bz, corner) {
    var cpos = pedCornerPos(bx, bz, corner); if (bz === 0) return [];
    var xint = bx + cpos.sx * 26, zint = bz + cpos.sz * 26;
    var nd = nodeByCoord(xint, zint); if (!nd) return [];
    var out = [];
    var nbx = bx + cpos.sx * 52;
    if (nbx >= -364 && nbx <= 364) {
      var ec = pedCornerIndex(-cpos.sx, cpos.sz), ep = pedCornerPos(nbx, bz, ec);
      if (!inSea(xint, zint - cpos.sz * 10.6) && !inSea(ep.x, ep.z)) {
        out.push({ axis: 'x', nodeId: nd.id, endX: ep.x, endZ: ep.z, blockX: nbx, blockZ: bz, corner: ec, crossX: xint, crossZ: zint - cpos.sz * 10.6 });
      }
    }
    var nbz = bz + cpos.sz * 52;
    if (nbz >= -364 && nbz <= 364 && nbz !== 0) {
      var ec2 = pedCornerIndex(cpos.sx, -cpos.sz), ep2 = pedCornerPos(bx, nbz, ec2);
      if (!inSea(xint - cpos.sx * 10.6, zint) && !inSea(ep2.x, ep2.z)) {
        out.push({ axis: 'z', nodeId: nd.id, endX: ep2.x, endZ: ep2.z, blockX: bx, blockZ: nbz, corner: ec2, crossX: xint - cpos.sx * 10.6, crossZ: zint });
      }
    }
    return out;
  }
  function hasLOS(x1, z1, x2, z2) {
    var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    var steps = Math.floor(len / 3.2);
    for (var i = 1; i < steps; i++) {
      var t = i / steps, px = x1 + dx * t, pz = z1 + dz * t;
      if (circleBlocked(px, pz, 0.45)) return false;
      for (var k = 0; k < cars.length; k++) {
        var c = cars[k];
        if (c.mode !== 'parked' && c.mode !== 'wreck') continue;
        if (Math.hypot(c.x - px, c.z - pz) < 2.0) return false;
      }
    }
    return true;
  }
  function pedCrossAllowed(p, cand) {
    var nd = nodes[cand.nodeId]; if (!nd) return false;
    var walkAxis = cand.axis === 'x' ? 'ew' : 'ns';
    if (nd.sig) {
      var st = axisState(nd, walkAxis, trafficTime);
      if (!(st.state === 'green' && st.left > 2.0)) return false;
    }
    // 检查来车（包括抢黄灯/闯红灯与转弯车）
    if (carThreatAtCrosswalk(cand, p)) return false;
    return true;
  }
  function carThreatAtCrosswalk(cand, p) {
    var crossX = cand.crossX, crossZ = cand.crossZ;
    var nd = nodes[cand.nodeId];
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.mode !== 'player' && c.mode !== 'traffic' && c.mode !== 'parked' && c.mode !== 'wreck') continue;
      var sp = Math.hypot(c.vx || 0, c.vz || 0);
      if (c.mode === 'parked' || c.mode === 'wreck') continue;
      var px = c.x, pz = c.z;
      var distToNode = Math.hypot(px - nd.x, pz - nd.z);
      // 已在路口内或转弯中的车，任何速度都避开
      if (distToNode < 21.0 && sp > 1.0) { if (hasLOS(p.pos.x, p.pos.z, px, pz)) return true; continue; }
      if (distToNode < 27 && distToNode >= 21.0 && sp > 2.0 && c.mode === 'traffic' && c.ai && c.ai.mode === 'turn') {
        if (hasLOS(p.pos.x, p.pos.z, px, pz)) return true;
        continue;
      }
      if (cand.axis === 'x') {
        // 穿行竖向道路（x 方向过街），冲突车沿 z 行驶
        if (Math.abs(px - crossX) > 6.2) continue;
        var dz = pz - crossZ, vz = c.vz || 0;
        if (sp < 1.0) continue;
        if (Math.abs(vz) < sp * 0.45) continue;
        var toward = (dz > 0 && vz < -0.5) || (dz < 0 && vz > 0.5);
        if (!toward) continue;
        var gapz = Math.abs(dz) - 2.4;
        if (gapz > 0 && gapz < 8 + sp * 2.0) {
          if (hasLOS(p.pos.x, p.pos.z, px, pz)) return true;
        }
      } else {
        if (Math.abs(pz - crossZ) > 6.2) continue;
        var dx = px - crossX, vx = c.vx || 0;
        if (sp < 1.0) continue;
        if (Math.abs(vx) < sp * 0.45) continue;
        var towardX = (dx > 0 && vx < -0.5) || (dx < 0 && vx > 0.5);
        if (!towardX) continue;
        var gapx = Math.abs(dx) - 2.4;
        if (gapx > 0 && gapx < 8 + sp * 2.0) {
          if (hasLOS(p.pos.x, p.pos.z, px, pz)) return true;
        }
      }
    }
    return false;
  }
  function anyCarYielding(cand) {
    var nd = nodes[cand.nodeId];
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.mode !== 'player' && c.mode !== 'traffic') continue;
      var sp = Math.hypot(c.vx || 0, c.vz || 0);
      if (sp > 1.3) continue;
      if (Math.hypot(c.x - nd.x, c.z - nd.z) < 22) return true;
    }
    return false;
  }

  /* 开局/复位 */
  function spawnInitial() {
    buildSignals();
    ensureStarted();
  }

  // 路标/站牌视觉
  function buildMarkings() {
    var whiteMat = new T.MeshBasicMaterial({ color: 0xe6edf4, transparent: true, opacity: 0.78 });
    var stopMat = new T.MeshBasicMaterial({ color: 0xffdd7a, transparent: true, opacity: 0.82 });
    var unit = new T.BoxGeometry(1, 0.022, 1);
    var cwCells = [], stopCells = [];
    function addCell(list, x, z, w, d, y) { list.push({ x: x, z: z, w: w, d: d, y: y }); }
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      // 斑马线：四个方向
      for (var s = -1; s <= 1; s += 2) {
        var zc = nd.z + s * 10;
        if (!inSea(nd.x - 8, zc) && !inSea(nd.x + 8, zc)) {
          for (var k = -2.5; k <= 2.5; k++) addCell(cwCells, nd.x + k * 2.8, zc, 0.95, 3.0, 0.055);
        }
        var xc = nd.x + s * 10;
        if (!inSea(xc, nd.z - 8) && !inSea(xc, nd.z + 8)) {
          for (var k2 = -2.5; k2 <= 2.5; k2++) addCell(cwCells, xc, nd.z + k2 * 2.8, 3.0, 0.95, 0.055);
        }
      }
      // 停车线：四个进口道
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var d = 0; d < 4; d++) {
        var dx = dirs[d][0], dz = dirs[d][1];
        var rx = -dz, rz = dx;
        var sx = nd.x + dx * 12.8 + rx * 3.6, sz = nd.z + dz * 12.8 + rz * 3.6;
        if (inSea(sx, sz)) continue;
        if (dx === 0) addCell(stopCells, sx, sz, 3.4, 0.48, 0.06);
        else addCell(stopCells, sx, sz, 0.48, 3.4, 0.06);
      }
    }
    function buildInst(list, mat) {
      var inst = new T.InstancedMesh(unit, mat, list.length);
      var dummy = new T.Object3D();
      for (var i = 0; i < list.length; i++) {
        var q = list[i];
        dummy.position.set(q.x, q.y, q.z); dummy.scale.set(q.w, 1, q.d); dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      scene.add(inst);
      return inst;
    }
    buildInst(cwCells, whiteMat);
    buildInst(stopCells, stopMat);
  }
  function buildStations() {
    for (var i = 0; i < TRAFFIC_STATIONS.length; i++) {
      var st = TRAFFIC_STATIONS[i];
      var col = st.type === 'gas' ? 0xffb347 : 0x47f5ff;
      var mat = new T.MeshStandardMaterial({ color: 0x131c28, roughness: 0.8, metalness: 0.3 });
      var pad = new T.Mesh(new T.BoxGeometry(7.4, 0.16, 7.4), mat); pad.position.set(st.x, 0.13, st.z); pad.receiveShadow = true; scene.add(pad);
      var ring = new T.Mesh(new T.RingGeometry(3.2, 3.8, 36), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(st.x, 0.24, st.z); scene.add(ring);
      st.ring = ring;
      // 顶棚 + 立柱 + 加油机
      var roof = new T.Mesh(new T.BoxGeometry(6.6, 0.28, 4.2), new T.MeshStandardMaterial({ color: 0x1d2836, roughness: 0.5, metalness: 0.5 }));
      roof.position.set(st.x, 4.0, st.z); roof.castShadow = true; scene.add(roof);
      var neon = new T.Mesh(new T.BoxGeometry(6.7, 0.07, 4.3), new T.MeshBasicMaterial({ color: col })); neon.position.set(st.x, 3.88, st.z); scene.add(neon);
      for (var ps = -1; ps <= 1; ps += 2) {
        var post = new T.Mesh(new T.BoxGeometry(0.18, 4.0, 0.18), mat); post.position.set(st.x + ps * 2.9, 2.05, st.z); scene.add(post);
      }
      for (var pm = -1; pm <= 1; pm += 2) {
        var pump = new T.Mesh(new T.BoxGeometry(0.85, 1.85, 0.62), new T.MeshStandardMaterial({ color: 0x2c3a4d, roughness: 0.5, metalness: 0.4 }));
        pump.position.set(st.x + pm * 1.2, 0.98, st.z - 0.6); pump.castShadow = true; scene.add(pump);
        var screen = new T.Mesh(new T.PlaneGeometry(0.5, 0.3), new T.MeshBasicMaterial({ color: col })); screen.position.set(st.x + pm * 1.2, 1.36, st.z - 0.285); scene.add(screen);
      }
      // 招牌
      try {
        var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
        var g = cv.getContext('2d');
        g.fillStyle = 'rgba(8,14,22,0.86)'; g.fillRect(0, 0, 256, 64);
        g.strokeStyle = st.type === 'gas' ? '#ffb347' : '#47f5ff'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 56);
        g.fillStyle = st.type === 'gas' ? '#ffcf8a' : '#a8fbff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(st.type === 'gas' ? '加油站 · GAS' : '充电站 · EV', 128, 34);
        var tx = new T.CanvasTexture(cv);
        var spr = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
        spr.scale.set(5.4, 1.35, 1); spr.position.set(st.x, 5.2, st.z); scene.add(spr);
      } catch (e) {}
    }
  }

  /* 玩家驾驶 HUD 用：前方路口状态 */
  function signalAheadForCar(c) {
    if (!c) return null;
    var dirx = Math.sin(c.yaw), dirz = Math.cos(c.yaw);
    var best = null;
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      var dx = nd.x - c.x, dz = nd.z - c.z;
      var ahead = dx * dirx + dz * dirz;
      var side = Math.abs(dx * (-dirz) + dz * dirx);
      if (ahead > 4 && ahead < 70 && side < 12) {
        // 只取接近当前道路方向的路口
        var alongX = Math.abs(dirx) > Math.abs(dirz);
        if (alongX && Math.abs(c.z - nd.z) > 11) continue;
        if (!alongX && Math.abs(c.x - nd.x) > 11) continue;
        if (!best || ahead < best.ahead) best = { node: nd, ahead: ahead };
      }
    }
    if (!best) return null;
    var nd2 = best.node, alongX = Math.abs(dirx) > Math.abs(dirz);
    if (!nd2.sig) return { node: nd2, ahead: best.ahead, sig: false, state: 'stop', left: 0 };
    var st = axisState(nd2, alongX ? 'ew' : 'ns', trafficTime);
    return { node: nd2, ahead: best.ahead, sig: true, state: st.state, left: st.left };
  }

  return {
    nodes: nodes, hazards: hazards, stations: TRAFFIC_STATIONS,
    init: spawnInitial, buildMarkings: buildMarkings, buildStations: buildStations,
    updateWorld: updateWorld, updateVehicle: updateVehicle, updateLights: updateLights,
    addHazard: addHazard, checkPed: checkPedCollision, attach: attach,
    crossCandidatesAt: crossCandidatesAt, pedCrossAllowed: pedCrossAllowed, anyCarYielding: anyCarYielding,
    signalAheadForCar: signalAheadForCar, signalPhase: signalPhase, axisState: axisState,
    requestPriority: requestPriority, isBusLaneAt: isBusLaneAt,
    respawn: respawn, spawnOne: spawnOne, spawnPursuit: spawnPursuit, nearestNodeId: nearestNodeId, nodes: nodes,
    isIntersection: function (nd) { return !!nd.sig; },
    nearestNode: function (x, z) {
      var bi = Math.round((x + 390) / 52), bj = Math.round((z + 390) / 52);
      return nodeAt(Math.max(0, Math.min(N - 1, bi)), Math.max(0, Math.min(N - 1, bj)));
    }
  };
})();

/* 顶层便捷函数 */
function trafficNodeAtCoord(x, z) {
  for (var i = 0; i < TRAFFIC.nodes.length; i++) { var nd = TRAFFIC.nodes[i]; if (nd.x === x && nd.z === z) return nd; }
  return null;
}
function updateTrafficCar(c, dt) { if (c.ai && c.ai.fromId !== undefined) TRAFFIC.updateVehicle(c, dt); }
function updateTrafficSystem(dt) { TRAFFIC.updateWorld(dt); }
function trafficAddHazard(x, z, r, p, s) { TRAFFIC.addHazard(x, z, r, p, s); }

TRAFFIC.init();
TRAFFIC.buildStations();

/* ============================================================================
   斯洛亚特地铁 · 滨海环线（高架，4 站，付费快速换乘）
   ============================================================================ */
var METRO = (function () {
  var FARE = 3, PLAT_LEN = 30, CARS = 6, CAR_LEN = 4.3, CAR_GAP = 0.25;
  var CAR_SPACING = CAR_LEN + CAR_GAP; // 4.55
  var DWELL = 4.0, ACC = 2.4, BRAKE = 2.0, VMAX = 11.0, WRAP_TIME = 4.0;
  var M = 15.8, SPC = 32.2;
  var HALL_HX = 2.3, HALL_HZ = 2.7, HALL_TOP = 0.16, HALL_WALL_H = 3.5;
  var ESC_TOP_X = 5.0, GATE_OFF = 0.65, DOOR_HALF = 0.92, INNER_HALF = 1.12;
  var ESC_Z = 0.58, ESC_LANE_HALF = 0.44, ESC_STEP_LEN = 0.56, ESC_SPEED = 1.15, ESC_STEPS_MAX = 26;
  var PLAT_TOP = HALL_TOP; // placeholder, overwritten per station below
  var LINE_COLORS = [0xe23b4f, 0x2f7de1, 0x39b86b, 0xf0a431, 0x8b5bd6, 0x22a9a4, 0x9aa4b2];
  var LINE_HEX = ['#e23b4f', '#2f7de1', '#39b86b', '#f0a431', '#8b5bd6', '#22a9a4', '#9aa4b2'];
  var LINE_DEFS = [
    { name: '赤线', en: 'RED LINE', pts: [[-338,-338],[-234,-338],[-234,-130],[-130,-130],[-130,-26],[-26,-26],[-26,78],[78,78],[78,234],[234,234],[234,338],[338,338]], count: 34, ring: false, terms: [['北塔湾','North Tower Bay'],['南塔湾','South Tower Bay']] },
    { name: '蓝线', en: 'BLUE LINE', pts: [[338,-338],[234,-338],[234,-130],[130,-130],[130,-26],[26,-26],[26,130],[-78,130],[-78,234],[-234,234],[-234,338],[-338,338]], count: 31, ring: false, terms: [['东海湾','East Bay'],['西海湾','West Bay']] },
    { name: '绿环线', en: 'GREEN LOOP', pts: [[-234,-234],[234,-234],[234,234],[-234,234],[-234,-234]], count: 38, ring: true, terms: [['环形广场','Ring Plaza'],['中环广场','Central Plaza']] },
    { name: '琥珀线', en: 'AMBER LINE', pts: [[-234,-78],[-234,26],[338,26],[338,130],[234,130],[234,234],[338,234]], count: 29, ring: false, terms: [['云港','Cloudport'],['晴湾','Clearwater']] },
    { name: '紫线', en: 'VIOLET LINE', pts: [[286,-338],[286,-234],[-338,-234],[-338,78],[-338,234],[-234,234]], count: 26, ring: false, terms: [['空港湾','Airport Bay'],['码头镇','Wharfside']] },
    { name: '青线', en: 'TEAL LINE', pts: [[-286,-78],[234,-78],[234,78],[78,78]], count: 24, ring: false, terms: [['大学城','University'],['港口中心','Harbor Center']] },
    { name: '银线', en: 'SILVER LINE', pts: [[-286,-78],[-234,-78],[-234,286],[130,286]], count: 17, ring: false, terms: [['西岭','West Ridge'],['东丘','East Hill']] }
  ];
  var PREFIXES = [
    ['白鸥','Gull'],['银沙','Silver Sands'],['潮汐','Tide'],['灯塔','Beacon'],['海风','Sea Breeze'],['双岸','Two-Coast'],['棕榈','Palm'],['珊瑚','Coral'],['雾港','Fog Harbor'],['星礁','Star Reef'],['蓝湾','Blue Bay'],['落日','Sunset'],['白帆','Sail'],['云港','Cloudport'],['石桥','Stonebridge'],['南岸','Southshore'],['北岬','Northpoint'],['霓虹','Neon'],['晴湾','Clearwater'],['海盐','Salt'],['青屿','Cyan Isle'],['镜海','Mirror Sea'],['银镜','Silver Mirror'],['金湾','Golden Bay']
  ];
  var SUFFIXES = [
    ['路','Road'],['街','Street'],['广场','Plaza'],['大道','Avenue'],['公园','Park'],['码头','Dock'],['湾','Bay'],['港','Harbor'],['中心','Center'],['门','Gate'],['桥','Bridge'],['台','Terrace'],['巷','Lane'],['坡','Hill'],['岛','Island'],['湾畔','Bayfront']
  ];

  var lines = [], stations = [], trains = [], stationById = {}, nameToStation = {};
  var inited = false, panelOpen = false, selected = null, selectedLine = 0;
  var view = { k: 1, ox: 0, oy: 0 };
  var drag = null, suppressClick = false;
  var uiBound = false, liveT = 0;
  var H = {}, mats = {}, buckets = {}, base = 1;
  var carSlots = 0, carBodyIM = null, carRoofIM = null, carWinIM = null, carStripeIM = null;
  var carDoorIM = null, carHoleIM = null, DOOR_Z = [-1.46, -0.49, 0.49, 1.46];
  var carInFloorIM = null, carInCeilIM = null, carInWallIM = null, carInDoorIM = null, carInDoorWinIM = null;
  var carSeatIM = null, carSeatBackIM = null, carPoleIM = null, carRailIM = null, carStrapIM = null, carLightIM = null, carInWinIM = null;
  var escIM = null;
  var ticketStation = null, destination = null, riding = null;
  var HALL_RECT = { hx: HALL_HX + 0.25, hz: HALL_HZ + 0.25 };  var passBodyIM = null, passHeadIM = null, passengers = [];
  var tGlobal = 0, lastAnnounce = -99;
  var PASS_COLORS = [0x2b3b52, 0x4a4f63, 0x7a3d3d, 0x2f5d55, 0x6b5a44, 0x3c3a55, 0x9a7b4f, 0x415a7a];
  var SKIN_COLORS = [0xf0c8a0, 0xe0b084, 0xc68d5f, 0x9a6a45, 0xf4d5b8];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------- geometry ----------
  function lineGeo(def) {
    var cum = [0];
    for (var j = 0; j < def.pts.length - 1; j++) {
      var a = def.pts[j], b = def.pts[j + 1];
      cum.push(cum[j] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    return { cum: cum, L: cum[cum.length - 1], n: def.pts.length - 1 };
  }
  function linePointAt(line, s) {
    var L = line.L; s = ((s % L) + L) % L;
    for (var j = 0; j < line.n; j++) {
      if (s <= line.cum[j + 1] + 1e-6 || j === line.n - 1) {
        var a = line.pts[j], b = line.pts[j + 1], len = line.cum[j + 1] - line.cum[j];
        var t = clamp((s - line.cum[j]) / len, 0, 1);
        var dx = b[0] - a[0], dz = b[1] - a[1];
        return { x: a[0] + dx * t, z: a[1] + dz * t, yaw: Math.atan2(dx, dz) };
      }
    }
  }
  function lineYawAt(line, s) { return linePointAt(line, s).yaw; }
  function stationPositions(line, n) {
    var caps = [], lens = [], cnts = [], total = 0;
    for (var j = 0; j < line.n; j++) {
      var lo = line.cum[j] + M, hi = line.cum[j + 1] - M;
      var len = Math.max(0, hi - lo);
      lens.push(len);
      var cap = len < 0 ? 0 : Math.floor(len / SPC + 1e-9) + 1;
      if (cap < 1) cap = (line.cum[j + 1] - line.cum[j]) > 1 ? 1 : 0;
      caps.push(cap); cnts.push(cap > 0 ? 1 : 0);
    }
    var used = 0; for (var q = 0; q < cnts.length; q++) used += cnts[q];
    var rem = n - used;
    if (rem < 0) rem = 0;
    if (rem > 0 && caps.reduce(function (a, b) { return a + b; }, 0) < n) {
      // 极端保底：均匀布点
      var out0 = [];
      for (var u = 0; u < n; u++) out0.push(M + (line.L - 2 * M) * (n === 1 ? 0.5 : u / (n - 1)));
      return out0;
    }
    for (var r = 0; r < rem; r++) {
      var best = -1, bestScore = -1;
      for (var k = 0; k < line.n; k++) {
        if (cnts[k] >= caps[k]) continue;
        var sc = lens[k] / cnts[k];
        if (sc > bestScore) { bestScore = sc; best = k; }
      }
      if (best < 0) break;
      cnts[best]++;
    }
    var ss = [];
    for (var m = 0; m < line.n; m++) {
      var c = cnts[m]; if (!c) continue;
      var lo2 = line.cum[m] + M, hi2 = line.cum[m + 1] - M;
      if (c === 1) ss.push((lo2 + hi2) / 2);
      else for (var t2 = 0; t2 < c; t2++) ss.push(lo2 + (hi2 - lo2) * t2 / (c - 1));
    }
    ss.sort(function (a, b) { return a - b; });
    return ss;
  }

  // ---------- names ----------
  function makeNames() {
    var usedZh = {}, usedEn = {};
    LINE_DEFS.forEach(function (def) {
      if (!def.ring) def.terms.forEach(function (t) { usedZh[t[0]] = 1; usedEn[t[1]] = 1; });
    });
    var gi = 0;
    LINE_DEFS.forEach(function (def, li) {
      def.stNames = [];
      for (var i = 0; i < def.count; i++) {
        var nm = null;
        for (var tries = 0; tries < 5000; tries++) {
          gi++;
          var pr = PREFIXES[(gi * 7 + li * 13) % PREFIXES.length];
          var su = SUFFIXES[(gi + li * 5) % SUFFIXES.length];
          var zh = pr[0] + su[0], en = pr[1] + ' ' + su[1];
          if (!usedZh[zh] && !usedEn[en]) { nm = { zh: zh, en: en }; usedZh[zh] = 1; usedEn[en] = 1; break; }
        }
        def.stNames.push(nm || { zh: '未名站' + gi, en: 'Station ' + gi });
      }
      if (!def.ring) {
        def.stNames[0] = { zh: def.terms[0][0], en: def.terms[0][1] };
        def.stNames[def.count - 1] = { zh: def.terms[1][0], en: def.terms[1][1] };
      }
    });
  }

  // ---------- collision aware booth placement ----------
  function rectBusy(x1, x2, z1, z2) {
    for (var i = 0; i < buildingRects.length; i++) {
      var r = buildingRects[i];
      if (x1 < r.x2 && x2 > r.x1 && z1 < r.z2 && z2 > r.z1) return true;
    }
    return false;
  }
  function tryBooth(st) {
    var c0 = Math.cos(st.yaw), s0 = -Math.sin(st.yaw);
    var cands = [];
    // 优先人行道：面宽 4.6m 的站厅放在路缘 8m 与建筑红线约 15.5m 之间
    for (var d0 = 10.2; d0 <= 13.4; d0 += 0.3) { cands.push([1, d0]); cands.push([-1, d0]); }
    for (var d1 = 13.7; d1 <= 24.0; d1 += 0.4) { cands.push([1, d1]); cands.push([-1, d1]); }
    for (var i = 0; i < cands.length; i++) {
      var sg = cands[i][0], d = cands[i][1];
      var sx = c0 * sg, sz = s0 * sg;
      var bx = st.x + sx * d, bz = st.z + sz * d;
      var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
      var ex = HALL_HX + 0.35, ez = HALL_HZ + 0.35;
      var x1 = bx - Math.abs(sx) * ex - Math.abs(tx) * ez;
      var x2 = bx + Math.abs(sx) * ex + Math.abs(tx) * ez;
      var z1 = bz - Math.abs(sz) * ex - Math.abs(tz) * ez;
      var z2 = bz + Math.abs(sz) * ex + Math.abs(tz) * ez;
      if (!rectBusy(x1, x2, z1, z2)) {
        return { sx: sx, sz: sz, bx: bx, bz: bz, dist: d, hx: ex, hz: ez, sg: sg };
      }
    }
    return null;
  }
  function chooseBooth(st) {
    var b = tryBooth(st);
    if (b) return b;
    var c0 = Math.cos(st.yaw), s0 = -Math.sin(st.yaw);
    var sx2 = c0, sz2 = s0;
    return { sx: sx2, sz: sz2, bx: st.x + sx2 * 17.4, bz: st.z + sz2 * 17.4, dist: 17.4, hx: HALL_HX + 0.35, hz: HALL_HZ + 0.35, sg: 1, fallback: true };
  }

  // ---------- setup data ----------
  function setupLines() {
    var gid = 0;
    makeNames();
    LINE_DEFS.forEach(function (def, idx) {
      var g = lineGeo(def);
      var line = {
        idx: idx, id: idx + 1, name: def.name, en: def.en, ring: def.ring, color: LINE_COLORS[idx], hex: LINE_HEX[idx],
        pts: def.pts, cum: g.cum, L: g.L, n: g.n, terms: def.terms, stations: [], trains: [],
        segs: []
      };
      for (var j = 0; j < g.n; j++) {
        var a = def.pts[j], b = def.pts[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        line.segs.push({ a: a, b: b, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2, len: len, yaw: Math.atan2(dx, dz) });
      }
      line.Y = 8.0 + idx * 0.22;
      line.maxV = VMAX;
      var ss = stationPositions(line, def.count);
      line.stS = ss;
      for (var si = 0; si < ss.length; si++) {
        var s = ss[si], p = linePointAt(line, s);
        var nm = def.stNames[si] || { zh: '未名站', en: 'Station' };
        var st = {
          id: gid++, lineIdx: idx, line: line, li: si, s: s, x: p.x, z: p.z, yaw: p.yaw, Y: line.Y,
          name: nm.zh, en: nm.en, interchange: false, terminus: (!def.ring && (si === 0 || si === ss.length - 1)),
          links: [], major: false
        };
        var b = tryBooth(st);
        if (!b) {
          // 落在海面/桥面的站：沿线路把站点挪到最近的可用陆地人行道，站台与站厅一起挪
          for (var off = 4; off <= 96 && !b; off += 4) {
            for (var di = 0; di < 2 && !b; di++) {
              var s2 = s + (di === 0 ? off : -off);
              if (!line.ring && (s2 < 2.2 || s2 > line.L - 2.2)) continue;
              s2 = ((s2 % line.L) + line.L) % line.L;
              var p2 = linePointAt(line, s2);
              var st2 = { x: p2.x, z: p2.z, yaw: p2.yaw, Y: line.Y };
              var b2 = tryBooth(st2);
              if (b2) {
                s = s2; p = p2; b = b2;
                st.s = s; st.x = p.x; st.z = p.z; st.yaw = p.yaw;
                ss[si] = s;
              }
            }
          }
        }
        if (!b) b = chooseBooth(st);
        st.sx = b.sx; st.sz = b.sz; st.bx = b.bx; st.bz = b.bz; st.sideDist = b.dist; st.sgn = b.sg;
        st.side = [b.sx, b.sz];
        line.stations.push(st); stations.push(st); stationById[st.id] = st;
        if (!nameToStation[st.name]) nameToStation[st.name] = st;
      }
      lines.push(line);
    });
  }

  // ---------- transfer links ----------
  function segIntersect(a, b, c, d) {
    var r1 = b[0] - a[0], r2 = b[1] - a[1], s1 = d[0] - c[0], s2 = d[1] - c[1];
    var den = r1 * s2 - r2 * s1;
    if (Math.abs(den) < 1e-9) return null;
    var t = ((c[0] - a[0]) * s2 - (c[1] - a[1]) * s1) / den;
    var u = ((c[0] - a[0]) * r2 - (c[1] - a[1]) * r1) / den;
    if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return null;
    return { x: a[0] + r1 * t, z: a[1] + r2 * t };
  }
  function nearestStation(line, x, z) {
    var best = null, bd = 1e9;
    for (var i = 0; i < line.stations.length; i++) {
      var st = line.stations[i];
      var d = Math.hypot(st.x - x, st.z - z);
      if (d < bd) { bd = d; best = st; }
    }
    return { st: best, d: bd };
  }
  function buildLinks() {
    var cands = [];
    for (var i = 0; i < lines.length; i++) for (var j = i + 1; j < lines.length; j++) {
      var A = lines[i], B = lines[j], seen = {};
      for (var a = 0; a < A.segs.length; a++) for (var b = 0; b < B.segs.length; b++) {
        var pt = segIntersect(A.segs[a].a, A.segs[a].b, B.segs[b].a, B.segs[b].b);
        if (!pt) continue;
        var key = Math.round(pt.x * 10) + ',' + Math.round(pt.z * 10);
        if (seen[key]) continue; seen[key] = 1;
        var sa = nearestStation(A, pt.x, pt.z), sb = nearestStation(B, pt.x, pt.z);
        if (!sa.st || !sb.st || sa.st === sb.st) continue;
        cands.push({ A: A, B: B, a: sa.st, b: sb.st, pt: pt, cost: sa.d + sb.d });
      }
    }
    cands.sort(function (p, q) { return p.cost - q.cost; });
    var picked = [], hubSet = {}, hubCount = 0;
    // 按交叉位置几何去重；换乘站总数对齐 24 座（不是 24 组）
    for (var c = 0; c < cands.length && picked.length < 40; c++) {
      var cd = cands[c];
      if (cd.cost > 90) continue;
      var dup = false;
      for (var p = 0; p < picked.length; p++) {
        if (picked[p].a === cd.a && picked[p].b === cd.b) { dup = true; break; }
      }
      if (dup) continue;
      var add = 0;
      if (!hubSet[cd.a.id]) add++;
      if (!hubSet[cd.b.id]) add++;
      if (hubCount + add > 24) continue;
      picked.push(cd); hubSet[cd.a.id] = 1; hubSet[cd.b.id] = 1; hubCount += add;
      if (hubCount >= 24) break;
    }
    picked.forEach(function (cd, i) {
      var link = { id: i, a: cd.a, b: cd.b, x: cd.pt.x, z: cd.pt.z, cost: cd.cost, cross: i < 6 };
      cd.a.links.push({ st: cd.b, link: link, cross: i < 6 });
      cd.b.links.push({ st: cd.a, link: link, cross: i < 6 });
      cd.a.interchange = cd.b.interchange = true;
    });
    lines.links = picked;
    stations.forEach(function (st) { st.major = st.interchange || st.terminus; });
  }

  // ---------- instancing ----------
  function inst(key, mat, geo, x, y, z, sx, sy, sz, yaw, color, roll) {
    var b = buckets[key];
    if (!b) { b = buckets[key] = { mat: mat, geo: geo, items: [], colored: false }; }
    if (color != null) b.colored = true;
    b.items.push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, yaw: yaw || 0, color: color, roll: roll || 0 });
  }
  function finalizeBuckets() {
    var G_BOX = new T.BoxGeometry(1, 1, 1);
    var G_CYL = new T.CylinderGeometry(0.5, 0.5, 1, 8);
    var dm = new T.Object3D(), col = new T.Color();
    Object.keys(buckets).forEach(function (k) {
      var b = buckets[k]; if (!b.items.length) return;
      var im = new T.InstancedMesh(b.geo === 'cyl' ? G_CYL : G_BOX, b.mat, b.items.length);
      for (var i = 0; i < b.items.length; i++) {
        var it = b.items[i];
        dm.rotation.order = 'YXZ';
        dm.rotation.set(0, it.yaw, it.roll || 0);
        dm.position.set(it.x, it.y, it.z); dm.scale.set(it.sx, it.sy, it.sz); dm.updateMatrix();
        im.setMatrixAt(i, dm.matrix);
        if (it.color != null) { col.set(it.color); im.setColorAt(i, col); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor && im.instanceColor.needsUpdate !== undefined) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.name = 'metro-' + k;
      scene.add(im); b.mesh = im;
    });
  }
  function makeMats() {
    mats.conc = new T.MeshStandardMaterial({ color: 0x46505e, roughness: 0.86, metalness: 0.18 });
    mats.plat = new T.MeshStandardMaterial({ color: 0x6a7684, roughness: 0.82, metalness: 0.15 });
    mats.roof = new T.MeshStandardMaterial({ color: 0x232c39, roughness: 0.74, metalness: 0.3 });
    mats.steel = new T.MeshStandardMaterial({ color: 0x98a5b4, roughness: 0.34, metalness: 0.82 });
    mats.dark = new T.MeshStandardMaterial({ color: 0x18202a, roughness: 0.78, metalness: 0.3 });
    mats.glass = new T.MeshStandardMaterial({ color: 0x9ad9f2, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.28, depthWrite: false });
    mats.body = new T.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.42, metalness: 0.35 });
    mats.win = new T.MeshStandardMaterial({ color: 0x0f2233, emissive: 0x8fdcff, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.4 });
    mats.col = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.22 });
    mats.light = new T.MeshBasicMaterial({ color: 0xffdf8a });
    mats.wood = new T.MeshStandardMaterial({ color: 0x7a5736, roughness: 0.85 });
    mats.inner = new T.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 0.8, metalness: 0.08 });
    mats.infloor = new T.MeshStandardMaterial({ color: 0x39424d, roughness: 0.72, metalness: 0.22 });
    mats.seat = new T.MeshStandardMaterial({ color: 0x2f5b8a, roughness: 0.78, metalness: 0.05 });
    mats.seat2 = new T.MeshStandardMaterial({ color: 0xe0a23a, roughness: 0.78, metalness: 0.05 });
    mats.inwin = new T.MeshStandardMaterial({ color: 0x9ad9f2, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false });
    mats.esc = new T.MeshStandardMaterial({ color: 0xb8c2ce, roughness: 0.36, metalness: 0.78 });
    mats.led = new T.MeshBasicMaterial({ color: 0x53ff9a });
    mats.ledRed = new T.MeshBasicMaterial({ color: 0xff5a5a });  }

  // ---------- station geometry helpers ----------
  function stBox(st, key, mat, lx, ly, lz, w, h, d, color, roll) {
    var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
    var wx = st.x + st.sx * lx + tx * lz;
    var wz = st.z + st.sz * lx + tz * lz;
    inst(key, mat, 'box', wx, ly, wz, w, h, d, st.yaw, color, roll);
  }
  function stWorld(st, lx, lz) {
    var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
    return { x: st.x + st.sx * lx + tx * lz, z: st.z + st.sz * lx + tz * lz };
  }
  function stLocal(st, wx, wz) {
    var dx = wx - st.x, dz = wz - st.z;
    var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
    return { lx: dx * st.sx + dz * st.sz, lz: dx * tx + dz * tz };
  }
  function stCyl(st, key, mat, lx, lz, h, yBase, dia) {
    var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
    var wx = st.x + st.sx * lx + tx * lz;
    var wz = st.z + st.sz * lx + tz * lz;
    inst(key, mat, 'cyl', wx, yBase + h / 2, wz, dia, h, dia, 0, null);
  }

  function buildTracks() {
    lines.forEach(function (line) {
      var Y = line.Y, C = line.color;
      line.segs.forEach(function (sg) {
        var len = sg.len;
        inst('conc', mats.conc, 'box', sg.mx, Y - 0.28, sg.mz, 3.0, 0.5, len, sg.yaw, null);
        inst('steel', mats.steel, 'box', sg.mx + Math.cos(sg.yaw) * 0.72, Y + 0.02, sg.mz - Math.sin(sg.yaw) * 0.72, 0.16, 0.12, len, sg.yaw, null);
        inst('steel', mats.steel, 'box', sg.mx - Math.cos(sg.yaw) * 0.72, Y + 0.02, sg.mz + Math.sin(sg.yaw) * 0.72, 0.16, 0.12, len, sg.yaw, null);
        inst('dark', mats.dark, 'box', sg.mx + Math.cos(sg.yaw) * 1.45, Y + 0.35, sg.mz - Math.sin(sg.yaw) * 1.45, 0.14, 0.65, len, sg.yaw, null);
        inst('dark', mats.dark, 'box', sg.mx - Math.cos(sg.yaw) * 1.45, Y + 0.35, sg.mz + Math.sin(sg.yaw) * 1.45, 0.14, 0.65, len, sg.yaw, null);
        inst('linecol', mats.col, 'box', sg.mx + Math.cos(sg.yaw) * 1.53, Y + 0.44, sg.mz - Math.sin(sg.yaw) * 1.53, 0.06, 0.12, len, sg.yaw, C);
        inst('linecol', mats.col, 'box', sg.mx - Math.cos(sg.yaw) * 1.53, Y + 0.44, sg.mz + Math.sin(sg.yaw) * 1.53, 0.06, 0.12, len, sg.yaw, C);
      });
      // piers
      for (var s = 8; s < line.L - 2; s += 26) {
        if (line.ring && s > line.L - 8) continue;
        var near = false;
        for (var i = 0; i < line.stS.length; i++) if (Math.abs(line.stS[i] - s) < 19) { near = true; break; }
        if (near) continue;
        var p = linePointAt(line, s);
        var hh = Y - 0.52;
        if (hh <= 0.5) continue;
        inst('concCyl', mats.conc, 'cyl', p.x, hh / 2, p.z, 0.72, hh, 0.72, 0, null);
        inst('conc', mats.conc, 'box', p.x, Y - 0.58, p.z, 1.9, 0.22, 1.9, p.yaw, null);
      }
    });
  }

  function buildStations() {
    stations.forEach(function (st) {
      var Y = st.Y, C = st.line.color, sd = st.sideDist;
      var platTop = Y + 0.06;
      var escBotX = sd - HALL_HX, hallOutX = sd + HALL_HX;
      st.platTop = platTop; st.escBotX = escBotX; st.hallOutX = hallOutX; st.gateX = sd - GATE_OFF;
      var escRun = Math.max(0.5, escBotX - ESC_TOP_X);
      var rise = platTop - HALL_TOP;
      var sgn = st.sgn || 1;
      var ang = Math.atan2(rise, escRun);
      var roll = -ang * sgn;
      var slopeLen = Math.hypot(escRun, rise);
      var midX = (ESC_TOP_X + escBotX) / 2;
      var midY = (platTop + HALL_TOP) / 2;
      st.escRun = escRun; st.escRoll = roll; st.escAngle = ang; st.escSlopeLen = slopeLen;
      // ---- platform ----
      stBox(st, 'plat', mats.plat, 3.15, Y - 0.09, 0, 2.8, 0.3, PLAT_LEN);
      stBox(st, 'light', mats.light, 1.83, Y + 0.075, 0, 0.2, 0.03, PLAT_LEN);
      stBox(st, 'linecol', mats.col, 2.28, Y + 0.085, 0, 0.34, 0.025, PLAT_LEN - 1.0, 0xd9b23a);
      // roof & posts
      stBox(st, 'roof', mats.roof, 3.1, Y + 4.18, 0, 3.85, 0.13, PLAT_LEN + 1.2);
      stBox(st, 'linecol', mats.col, 3.1, Y + 4.28, 0, 0.5, 0.1, PLAT_LEN + 0.6, C);
      stBox(st, 'light', mats.light, 3.1, Y + 4.08, 8.0, 0.22, 0.04, 8.0);
      stBox(st, 'light', mats.light, 3.1, Y + 4.08, -8.0, 0.22, 0.04, 8.0);
      stBox(st, 'steel', mats.steel, 1.55, Y + 2.12, (PLAT_LEN / 2 - 1.6), 0.18, 3.9, 0.18);
      stBox(st, 'steel', mats.steel, 1.55, Y + 2.12, -(PLAT_LEN / 2 - 1.6), 0.18, 3.9, 0.18);
      stBox(st, 'steel', mats.steel, 4.55, Y + 2.12, (PLAT_LEN / 2 - 1.6), 0.18, 3.9, 0.18);
      stBox(st, 'steel', mats.steel, 4.55, Y + 2.12, -(PLAT_LEN / 2 - 1.6), 0.18, 3.9, 0.18);
      // back glass split around escalator landing opening
      stBox(st, 'glass', mats.glass, 4.62, Y + 1.75, 6.85, 0.07, 1.65, 10.8);
      stBox(st, 'glass', mats.glass, 4.62, Y + 1.75, -6.85, 0.07, 1.65, 10.8);
      stBox(st, 'steel', mats.steel, 4.62, Y + 1.55, 1.45, 0.1, 3.1, 0.1);
      stBox(st, 'steel', mats.steel, 4.62, Y + 1.55, -1.45, 0.1, 3.1, 0.1);
      stBox(st, 'linecol', mats.col, 4.62, Y + 3.35, 0, 0.12, 0.45, 2.95, C);
      // platforms ends guard
      stBox(st, 'steel', mats.steel, 3.15, Y + 0.7, PLAT_LEN / 2 - 0.2, 2.75, 1.25, 0.1);
      stBox(st, 'steel', mats.steel, 3.15, Y + 0.7, -(PLAT_LEN / 2 - 0.2), 2.75, 1.25, 0.1);
      // benches
      stBox(st, 'wood', mats.wood, 4.05, Y + 0.53, 8.6, 0.55, 0.12, 2.3);
      stBox(st, 'wood', mats.wood, 4.05, Y + 0.53, -8.6, 0.55, 0.12, 2.3);
      stBox(st, 'steel', mats.steel, 4.33, Y + 0.88, 8.6, 0.07, 0.65, 2.3);
      stBox(st, 'steel', mats.steel, 4.33, Y + 0.88, -8.6, 0.07, 0.65, 2.3);
      // platform columns
      stCyl(st, 'concCyl', mats.conc, 3.15, 11.2, Math.max(0.5, Y - 0.24), 0, 0.6);
      stCyl(st, 'concCyl', mats.conc, 3.15, -11.2, Math.max(0.5, Y - 0.24), 0, 0.6);
      // ---- top landing ----
      var landMid = (4.55 + ESC_TOP_X) / 2;
      stBox(st, 'plat', mats.plat, landMid, Y - 0.03, 0, ESC_TOP_X - 4.55 + 0.15, 0.18, 2.9);
      stBox(st, 'linecol', mats.col, 4.75, Y + 0.075, 0, 0.28, 0.025, 2.5, 0xd9b23a);
      // ---- PSD (4 doors x 6 cars) ----
      var doorGaps = [];
      for (var cj = 0; cj < CARS; cj++) {
        var cz = (cj - (CARS - 1) / 2) * CAR_SPACING;
        for (var dk = 0; dk < 4; dk++) doorGaps.push(cz + DOOR_Z[dk]);
      }
      doorGaps.sort(function (a, b) { return a - b; });
      var gapW = 0.74, segStart = -PLAT_LEN / 2 + 0.35;
      for (var dg = 0; dg < doorGaps.length; dg++) {
        var gs = doorGaps[dg] - gapW / 2;
        if (gs > segStart + 0.08) {
          var segLen = gs - segStart;
          stBox(st, 'glass', mats.glass, 1.98, Y + 0.84, segStart + segLen / 2, 0.045, 1.58, segLen);
          stBox(st, 'steel', mats.steel, 1.95, Y + 0.2, segStart + segLen / 2, 0.08, 0.16, segLen);
          stBox(st, 'steel', mats.steel, 1.98, Y + 0.9, gs - 0.03, 0.09, 1.85, 0.07);
        }
        segStart = doorGaps[dg] + gapW / 2;
      }
      if (segStart < PLAT_LEN / 2 - 0.35) {
        var lastLen = PLAT_LEN / 2 - 0.35 - segStart;
        stBox(st, 'glass', mats.glass, 1.98, Y + 0.84, segStart + lastLen / 2, 0.045, 1.58, lastLen);
        stBox(st, 'steel', mats.steel, 1.95, Y + 0.2, segStart + lastLen / 2, 0.08, 0.16, lastLen);
      }
      stBox(st, 'steel', mats.steel, 1.95, Y + 1.68, 0, 0.12, 0.1, PLAT_LEN - 0.6);
      // platform info boards, bins, help point
      stBox(st, 'dark', mats.dark, 4.5, Y + 1.72, 5.4, 0.08, 0.92, 2.3);
      stBox(st, 'linecol', mats.col, 4.45, Y + 2.2, 5.4, 0.1, 0.06, 2.4, C);
      stBox(st, 'linecol', mats.col, 4.45, Y + 1.24, 5.4, 0.1, 0.06, 2.4, C);
      stBox(st, 'poly', mats.col, 4.5, Y + 1.72, 5.4, 0.05, 0.7, 2.0, 0x9ad9f2);
      stBox(st, 'dark', mats.dark, 4.05, Y + 0.38, 10.6, 0.42, 0.72, 0.42);
      stBox(st, 'dark', mats.dark, 4.05, Y + 0.38, -10.6, 0.42, 0.72, 0.42);
      stBox(st, 'linecol', mats.col, 2.65, Y + 1.15, 3.4, 0.16, 2.3, 0.16, 0x2f7de1);
      stBox(st, 'linecol', mats.col, 2.65, Y + 2.32, 3.4, 0.3, 0.26, 0.3, 0x7df3ff);
      if (st.interchange) {
        stBox(st, 'linecol', mats.col, 3.1, Y + 4.36, 0, 3.98, 0.08, PLAT_LEN + 1.33, 0x7df3ff);
      }
      // ---- escalator (2 lanes, animated steps) ----
      // trunk / structure
      stBox(st, 'dark', mats.dark, midX, midY - 0.2, 0, slopeLen, 0.34, 2.3, null, roll);
      for (var bz = -1; bz <= 1; bz += 2) {
        var zz = bz * 1.13;
        stBox(st, 'glass', mats.glass, midX, midY + 0.52, zz, slopeLen, 1.0, 0.06, null, roll);
        stBox(st, 'steel', mats.steel, midX, midY + 1.03, zz, slopeLen, 0.1, 0.17, null, roll);
        stBox(st, 'steel', mats.steel, midX, midY - 0.02, zz * 0.99, slopeLen, 0.18, 0.1, null, roll);
      }
      stBox(st, 'glass', mats.glass, midX, midY + 0.42, 0, slopeLen, 0.78, 0.05, null, roll);
      stBox(st, 'steel', mats.steel, midX, midY + 0.86, 0, slopeLen, 0.07, 0.12, null, roll);
      // comb plates at ends
      stBox(st, 'linecol', mats.col, ESC_TOP_X + 0.2, platTop + 0.015, 0, 0.36, 0.03, 2.36, 0xf2c94c);
      stBox(st, 'linecol', mats.col, escBotX - 0.2, HALL_TOP + 0.015, 0, 0.36, 0.03, 2.36, 0xf2c94c);
      // support legs
      for (var lf = 1; lf <= 3; lf++) {
        var lxp = ESC_TOP_X + escRun * (lf / 4);
        var supY = HALL_TOP + rise * (escBotX - lxp) / escRun;
        stCyl(st, 'concCyl', mats.conc, lxp, 0, Math.max(0.6, supY - 0.3), 0, 0.46);
      }
      // ---- street-level hall ----
      var wallT = 0.14;
      var wallY = HALL_TOP + HALL_WALL_H / 2;
      // floor
      stBox(st, 'plat', mats.plat, sd, HALL_TOP / 2, 0, HALL_HX * 2, HALL_TOP, HALL_HZ * 2);
      // outer wall (street side) with central door
      var segL = HALL_HZ - DOOR_HALF, segC = (HALL_HZ + DOOR_HALF) / 2;
      stBox(st, 'conc', mats.conc, hallOutX, wallY, segC, wallT, HALL_WALL_H, segL);
      stBox(st, 'conc', mats.conc, hallOutX, wallY, -segC, wallT, HALL_WALL_H, segL);
      var doorTop = HALL_TOP + 2.55, lintH = HALL_TOP + HALL_WALL_H - doorTop;
      stBox(st, 'conc', mats.conc, hallOutX, (doorTop + HALL_TOP + HALL_WALL_H) / 2, 0, wallT, lintH, DOOR_HALF * 2);
      stBox(st, 'steel', mats.steel, hallOutX, HALL_TOP + 1.28, DOOR_HALF, 0.2, 2.55, 0.12);
      stBox(st, 'steel', mats.steel, hallOutX, HALL_TOP + 1.28, -DOOR_HALF, 0.2, 2.55, 0.12);
      stBox(st, 'linecol', mats.col, hallOutX + 0.09, 3.12, 0, 0.08, 0.52, 2.55, C);
      stBox(st, 'light', mats.light, hallOutX + 0.14, 3.42, 0, 0.03, 0.08, 2.0);
      // canopy over street door
      stBox(st, 'roof', mats.roof, hallOutX + 0.7, 3.78, 0, 1.5, 0.12, 3.9);
      stBox(st, 'linecol', mats.col, hallOutX + 1.44, 3.78, 0, 0.1, 0.16, 3.9, C);
      // side walls
      stBox(st, 'conc', mats.conc, sd, wallY, HALL_HZ, HALL_HX * 2 + wallT, HALL_WALL_H, wallT);
      stBox(st, 'conc', mats.conc, sd, wallY, -HALL_HZ, HALL_HX * 2 + wallT, HALL_WALL_H, wallT);
      stBox(st, 'linecol', mats.col, sd, HALL_TOP + HALL_WALL_H - 0.18, HALL_HZ + 0.04, HALL_HX * 2 - 0.3, 0.16, 0.06, C);
      stBox(st, 'linecol', mats.col, sd, HALL_TOP + HALL_WALL_H - 0.18, -HALL_HZ - 0.04, HALL_HX * 2 - 0.3, 0.16, 0.06, C);
      stBox(st, 'glass', mats.glass, sd + 0.7, HALL_TOP + 1.75, HALL_HZ - 0.02, 1.7, 0.95, 0.06);
      stBox(st, 'glass', mats.glass, sd + 0.7, HALL_TOP + 1.75, -HALL_HZ + 0.02, 1.7, 0.95, 0.06);
      // inner wall (escalator side) with opening for both lanes
      var isegL = HALL_HZ - 1.28, isegC = (HALL_HZ + 1.28) / 2;
      stBox(st, 'conc', mats.conc, escBotX, wallY, isegC, wallT, HALL_WALL_H, isegL);
      stBox(st, 'conc', mats.conc, escBotX, wallY, -isegC, wallT, HALL_WALL_H, isegL);
      var innerTop = HALL_TOP + 2.75;
      stBox(st, 'conc', mats.conc, escBotX, (innerTop + HALL_TOP + HALL_WALL_H) / 2, 0, wallT, HALL_TOP + HALL_WALL_H - innerTop, 2.56);
      stBox(st, 'steel', mats.steel, escBotX, HALL_TOP + 1.38, 1.28, 0.16, 2.7, 0.1);
      stBox(st, 'steel', mats.steel, escBotX, HALL_TOP + 1.38, -1.28, 0.16, 2.7, 0.1);
      stBox(st, 'linecol', mats.col, escBotX + 0.08, 3.2, 0, 0.06, 0.42, 2.5, C);
      // roof
      stBox(st, 'roof', mats.roof, sd, HALL_TOP + HALL_WALL_H + 0.1, 0, HALL_HX * 2 + 0.45, 0.18, HALL_HZ * 2 + 0.45);
      stBox(st, 'glass', mats.glass, sd + 0.2, HALL_TOP + HALL_WALL_H + 0.2, 0, 1.5, 0.04, 2.6);
      stBox(st, 'dark', mats.dark, hallOutX + 0.12, HALL_TOP + HALL_WALL_H + 0.75, 0, 0.14, 0.92, 3.4);
      stBox(st, 'linecol', mats.col, hallOutX + 0.2, HALL_TOP + HALL_WALL_H + 0.75, 0, 0.05, 0.52, 3.0, C);
      // interior lights
      stBox(st, 'light', mats.light, sd + 0.4, HALL_TOP + HALL_WALL_H - 0.12, 1.2, 2.4, 0.04, 0.22);
      stBox(st, 'light', mats.light, sd + 0.4, HALL_TOP + HALL_WALL_H - 0.12, -1.2, 2.4, 0.04, 0.22);
      // TVMs on side walls
      for (var tz2 = -1; tz2 <= 1; tz2 += 2) {
        stBox(st, 'dark', mats.dark, sd + 1.35, HALL_TOP + 0.9, tz2 * 2.32, 0.78, 1.8, 0.56);
        stBox(st, 'light', mats.light, sd + 1.35, HALL_TOP + 1.46, tz2 * 2.02, 0.56, 0.46, 0.045);
        stBox(st, 'linecol', mats.col, sd + 1.35, HALL_TOP + 1.9, tz2 * 2.32, 0.82, 0.1, 0.6, 0xf2c94c);
      }
      // fare gates
      var gateX = st.gateX;
      var postZ = [-1.95, -0.65, 0.65, 1.95];
      for (var pi = 0; pi < postZ.length; pi++) {
        stBox(st, 'dark', mats.dark, gateX, HALL_TOP + 0.52, postZ[pi], 0.56, 1.04, 0.24);
        stBox(st, 'steel', mats.steel, gateX, HALL_TOP + 1.04, postZ[pi], 0.5, 0.06, 0.2);
        stBox(st, 'led', mats.led, gateX - 0.1, HALL_TOP + 1.07, postZ[pi], 0.16, 0.025, 0.1);
      }
      var laneZ = [-1.3, 0, 1.3];
      for (var li = 0; li < laneZ.length; li++) {
        stBox(st, 'glass', mats.glass, gateX, HALL_TOP + 0.86, laneZ[li], 0.08, 0.5, 0.9);
        stBox(st, 'linecol', mats.col, gateX, HALL_TOP + 0.6, laneZ[li], 0.1, 0.06, 0.95, 0xf2c94c);
      }
      stBox(st, 'dark', mats.dark, gateX, HALL_TOP + 0.58, 2.45, 0.5, 1.16, 0.9);
      stBox(st, 'dark', mats.dark, gateX, HALL_TOP + 0.58, -2.45, 0.5, 1.16, 0.9);
      // floor guide lines
      stBox(st, 'linecol', mats.col, (hallOutX + gateX) / 2 + 0.05, HALL_TOP + 0.012, 0, Math.max(0.3, hallOutX - gateX - 0.4), 0.024, 0.3, 0xf2c94c);
      stBox(st, 'linecol', mats.col, (escBotX + gateX) / 2, HALL_TOP + 0.012, 0, Math.max(0.3, gateX - escBotX - 0.3), 0.024, 0.3, 0x7df3ff);
      // subtle platform door count label already in panel
    });
    // transfer skybridges for links
    (lines.links || []).forEach(function (lk) {
      var A = lk.a, B = lk.b;
      var ax = A.x + A.sx * 3.15, az = A.z + A.sz * 3.15;
      var bx2 = B.x + B.sx * 3.15, bz2 = B.z + B.sz * 3.15;
      var dx = bx2 - ax, dz = bz2 - az, len2 = Math.hypot(dx, dz);
      if (len2 < 1) return;
      var yaw2 = Math.atan2(dx, dz);
      var yTop = (A.Y + B.Y) / 2 + 0.02;
      var mx = (ax + bx2) / 2, mz = (az + bz2) / 2;
      inst('glass', mats.glass, 'box', mx, yTop, mz, 1.9, 0.2, len2, yaw2, null);
      var px = Math.cos(yaw2) * 1.02, pz = -Math.sin(yaw2) * 1.02;
      inst('steel', mats.steel, 'box', mx + px, yTop + 0.72, mz + pz, 0.08, 0.85, len2, yaw2, null);
      inst('steel', mats.steel, 'box', mx - px, yTop + 0.72, mz - pz, 0.08, 0.85, len2, yaw2, null);
      inst('linecol', mats.col, 'box', mx, yTop + 1.18, mz, 0.06, 0.08, len2, yaw2, 0x7df3ff);
    });
  }

  // ---------- labels ----------
  function fitFont(g, text, maxW, baseSize, minSize) {
    var size = baseSize;
    while (size > minSize) { g.font = 'bold ' + size + 'px "Microsoft YaHei", "PingFang SC", sans-serif'; if (g.measureText(text).width <= maxW) break; size -= 2; }
    return size;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function makeStationLabelTex(st) {
    var cv = document.createElement('canvas'); cv.width = 384; cv.height = 96;
    var g = cv.getContext('2d');
    roundRect(g, 5, 6, 374, 84, 18); g.fillStyle = 'rgba(6,14,26,0.95)'; g.fill();
    g.strokeStyle = st.line.hex; g.lineWidth = 5; g.stroke();
    roundRect(g, 16, 19, 72, 58, 12); g.fillStyle = st.line.hex; g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 30px "Microsoft YaHei", sans-serif'; g.fillText('M' + st.line.id, 52, 49);
    g.textAlign = 'left';
    var fs = fitFont(g, st.name, 264, 40, 22); g.fillStyle = '#ffffff'; g.fillText(st.name, 102, 42);
    g.font = '600 18px "Microsoft YaHei", sans-serif'; g.fillStyle = '#9fc9e8';
    var etxt = st.en.toUpperCase(); if (g.measureText(etxt).width > 264) { g.font = '600 13px sans-serif'; }
    g.fillText(etxt, 102, 76);
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
  }
  function buildLabels() {
    stations.forEach(function (st) {
      try {
        var tex = makeStationLabelTex(st);
        var sm = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        var tx = Math.sin(st.yaw), tz = Math.cos(st.yaw);
        var pw = { x: st.x + st.sx * 3.1, z: st.z + st.sz * 3.1 };
        var spr = new T.Sprite(sm);
        spr.scale.set(5.6, 1.4, 1); spr.position.set(pw.x, st.Y + 4.9, pw.z);
        scene.add(spr); st.label = spr; st.labelTex = tex;
        if (st.major) {
          var spr2 = new T.Sprite(sm);
          spr2.scale.set(4.7, 1.18, 1);
          var ex = st.x + st.sx * (st.sideDist + HALL_HX + 0.15), ez = st.z + st.sz * (st.sideDist + HALL_HX + 0.15);
          spr2.position.set(ex, 5.5, ez); scene.add(spr2);
        }
      } catch (e) {}
    });
  }

  // ---------- trains (instanced) ----------
  function carPose(tr, j) {
    var line = tr.line, L = line.L, N = (CARS - 1) / 2;
    var cs = tr.pos + (j - N) * CAR_SPACING;
    if (line.ring) { cs = ((cs % L) + L) % L; } else { cs = clamp(cs, 0.01, L - 0.01); }
    var p = linePointAt(line, cs);
    return { x: p.x, z: p.z, yaw: p.yaw };
  }
  function carLocalToWorld(pose, lx, lz) {
    var s = Math.sin(pose.yaw), c = Math.cos(pose.yaw);
    return { x: pose.x + c * lx + s * lz, z: pose.z - s * lx + c * lz };
  }
  function carSet(im, idx, pose, Yb, lx, ly, lz, sx, sy, sz) {
    var s = Math.sin(pose.yaw), c = Math.cos(pose.yaw);
    carDummy.position.set(pose.x + c * lx + s * lz, Yb + ly, pose.z - s * lx + c * lz);
    carDummy.rotation.set(0, pose.yaw, 0); carDummy.scale.set(sx, sy, sz); carDummy.updateMatrix();
    im.setMatrixAt(idx, carDummy.matrix);
  }
  function carHide(im, idx) {
    carDummy.position.set(0, -1000, 0); carDummy.rotation.set(0, 0, 0); carDummy.scale.set(1, 1, 1); carDummy.updateMatrix();
    im.setMatrixAt(idx, carDummy.matrix);
  }
  var carDummy = new T.Object3D();
  function mkIM(geo, mat, count) {
    var im = new T.InstancedMesh(geo, mat, count);
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; scene.add(im); return im;
  }
  function buildTrains() {
    lines.forEach(function (line) {
      var L = line.L, n = line.stS.length;
      var count = 2;
      for (var k = 0; k < count; k++) {
        var stIdx = Math.floor(k * n / count) % n;
        var tr = {
          line: line, pos: line.stS[stIdx], v: 0, stIdx: stIdx, state: 'dwell', dwell: DWELL + k * 2.0, dwellHold: DWELL + k * 2.0,
          wrapT: 0, slotBase: trains.length * CARS, dir: 1, _intVis: false
        };
        line.trains.push(tr); trains.push(tr);
      }
    });
    var total = trains.length * CARS;
    carSlots = total;
    function geo(w, h, d, dy) { var gg = new T.BoxGeometry(w, h, d); gg.translate(0, dy, 0); return gg; }
    carBodyIM = mkIM(geo(2.5, 2.3, CAR_LEN, 1.35), mats.body, total);
    carRoofIM = mkIM(geo(2.32, 0.24, CAR_LEN - 0.2, 2.6), mats.roof, total);
    carWinIM = mkIM(geo(2.54, 0.82, CAR_LEN - 1.15, 1.72), mats.win, total);
    carStripeIM = mkIM(geo(2.56, 0.34, CAR_LEN, 0.72), mats.col, total);
    carDoorIM = mkIM(new T.BoxGeometry(0.07, 1.55, 0.62), mats.col, total * 8); carDoorIM.name = 'metro-car-doors';
    carHoleIM = mkIM(new T.BoxGeometry(0.04, 1.55, 0.62), mats.dark, total * 8);
    // interior
    var unit = new T.BoxGeometry(1, 1, 1);
    carInFloorIM = mkIM(unit, mats.infloor, total); carInFloorIM.name = 'metro-car-in-floor';
    carInCeilIM = mkIM(unit, mats.inner, total); carInCeilIM.name = 'metro-car-in-ceil';
    carLightIM = mkIM(unit, mats.light, total * 2); carLightIM.name = 'metro-car-in-light';
    carInWallIM = mkIM(unit, mats.inner, total * 12); carInWallIM.name = 'metro-car-in-wall';
    carInDoorIM = mkIM(unit, mats.inner, total * 8); carInDoorIM.name = 'metro-car-in-door';
    carInDoorWinIM = mkIM(unit, mats.win, total * 8); carInDoorWinIM.name = 'metro-car-in-doorwin';
    carSeatIM = mkIM(unit, mats.seat, total * 6); carSeatIM.name = 'metro-car-in-seat';
    carSeatBackIM = mkIM(unit, mats.seat, total * 6); carSeatBackIM.name = 'metro-car-in-seatback';
    carPoleIM = mkIM(new T.CylinderGeometry(0.035, 0.035, 1, 6), mats.steel, total * 4); carPoleIM.name = 'metro-car-in-pole';
    carRailIM = mkIM(unit, mats.steel, total * 2); carRailIM.name = 'metro-car-in-rail';
    carStrapIM = mkIM(unit, mats.seat2, total * 6); carStrapIM.name = 'metro-car-in-strap';
    // door colors
    var dcol = new T.Color();
    trains.forEach(function (tr) {
      for (var sj = 0; sj < CARS * 8; sj++) { dcol.set(tr.line.color); carDoorIM.setColorAt(tr.slotBase * 8 + sj, dcol); }
    });
    if (carDoorIM.instanceColor && carDoorIM.instanceColor.needsUpdate !== undefined) carDoorIM.instanceColor.needsUpdate = true;
    var col = new T.Color();
    trains.forEach(function (tr) {
      for (var j = 0; j < CARS; j++) { col.set(tr.line.color); carStripeIM.setColorAt(tr.slotBase + j, col); }
      for (var sj2 = 0; sj2 < CARS * 6; sj2++) { col.set(tr.line.color); carSeatIM.setColorAt(tr.slotBase * 6 + sj2, col); carSeatBackIM.setColorAt(tr.slotBase * 6 + sj2, col); }
    });
    if (carStripeIM.instanceColor && carStripeIM.instanceColor.needsUpdate !== undefined) carStripeIM.instanceColor.needsUpdate = true;
    if (carSeatIM.instanceColor && carSeatIM.instanceColor.needsUpdate !== undefined) carSeatIM.instanceColor.needsUpdate = true;
    if (carSeatBackIM.instanceColor && carSeatBackIM.instanceColor.needsUpdate !== undefined) carSeatBackIM.instanceColor.needsUpdate = true;
    // hide interior initially
    var hideAll = [carInFloorIM, carInCeilIM, carLightIM, carInWallIM, carInDoorIM, carInDoorWinIM, carSeatIM, carSeatBackIM, carPoleIM, carRailIM, carStrapIM];
    hideAll.forEach(function (im) {
      for (var ii = 0; ii < im.count; ii++) carHide(im, ii);
      im.instanceMatrix.needsUpdate = true;
    });
  }
  function updateInteriorTrain(tr, show) {
    var N = (CARS - 1) / 2;
    var WALLS = [[-2.15, -1.77], [-1.15, -0.80], [-0.18, 0.18], [0.80, 1.15], [1.77, 2.15]];
    var open = 0;
    if (tr.state === 'dwell') { var hold = tr.dwellHold || DWELL; open = clamp(Math.min((hold - tr.dwell) / 0.8, tr.dwell / 0.8), 0, 1); }
    for (var j = 0; j < CARS; j++) {
      var slot = tr.slotBase + j, Yb = tr.line.Y + 0.06;
      if (!show) {
        carHide(carInFloorIM, slot); carHide(carInCeilIM, slot);
        var s2 = Math.sin(tr.line.L ? 0 : 0); // unused
        for (var li = 0; li < 2; li++) { carHide(carLightIM, slot * 2 + li); carHide(carRailIM, slot * 2 + li); }
        for (var wi = 0; wi < 12; wi++) carHide(carInWallIM, slot * 12 + wi);
        for (var di = 0; di < 8; di++) { carHide(carInDoorIM, slot * 8 + di); carHide(carInDoorWinIM, slot * 8 + di); }
        for (var si2 = 0; si2 < 6; si2++) { carHide(carSeatIM, slot * 6 + si2); carHide(carSeatBackIM, slot * 6 + si2); carHide(carStrapIM, slot * 6 + si2); }
        for (var pi2 = 0; pi2 < 4; pi2++) carHide(carPoleIM, slot * 4 + pi2);
        continue;
      }
      var pose = carPose(tr, j), p = pose;
      carSet(carInFloorIM, slot, p, Yb, 0, 0.14, 0, 2.06, 0.06, CAR_LEN - 0.3);
      carSet(carInCeilIM, slot, p, Yb, 0, 2.42, 0, 2.06, 0.05, CAR_LEN - 0.3);
      for (var li2 = 0; li2 < 2; li2++) {
        carSet(carLightIM, slot * 2 + li2, p, Yb, 0, 2.38, li2 === 0 ? 1.05 : -1.05, 0.26, 0.03, 1.8);
        carSet(carRailIM, slot * 2 + li2, p, Yb, (li2 === 0 ? -1 : 1) * 0.42, 2.14, 0, 0.035, 0.035, CAR_LEN - 0.5);
      }
      for (var si = 0; si < 2; si++) {
        var side = si === 0 ? -1 : 1;
        for (var wi2 = 0; wi2 < 5; wi2++) {
          var a = WALLS[wi2][0], b = WALLS[wi2][1];
          carSet(carInWallIM, slot * 12 + si * 6 + wi2, p, Yb, side * 1.1, 1.17, (a + b) / 2, 0.06, 1.9, b - a);
        }
        carSet(carInWallIM, slot * 12 + si * 6 + 5, p, Yb, side * 1.1, 2.26, 0, 0.06, 0.42, CAR_LEN - 0.3);
        for (var k = 0; k < 4; k++) {
          var slide = (k % 2 === 0 ? -1 : 1) * open * 0.44;
          carSet(carInDoorIM, slot * 8 + si * 4 + k, p, Yb, side * 1.04, 1.11, DOOR_Z[k] + slide, 0.06, 1.78, 0.64);
          carSet(carInDoorWinIM, slot * 8 + si * 4 + k, p, Yb, side * 1.005, 1.42, DOOR_Z[k] + slide, 0.03, 0.55, 0.46);
        }
        for (var r = 0; r < 3; r++) {
          var rz = r === 0 ? 1.9 : (r === 1 ? 0 : -1.9);
          var idx = slot * 6 + r * 2 + si;
          carSet(carSeatIM, idx, p, Yb, side * 0.82, 0.52, rz, 0.42, 0.11, 0.52);
          carSet(carSeatBackIM, idx, p, Yb, side * 1.04, 0.86, rz, 0.07, 0.52, 0.52);
          var stX = (r * 2 + si) % 2 === 0 ? -0.42 : 0.42;
          carSet(carStrapIM, slot * 6 + r * 2 + si, p, Yb, stX, 1.94, rz, 0.04, 0.28, 0.05);
        }
      }
      for (var pi3 = 0; pi3 < 4; pi3++) {
        var px2 = (pi3 % 2 === 0 ? -0.52 : 0.52), pz2 = (pi3 < 2 ? -1.96 : 1.96);
        carSet(carPoleIM, slot * 4 + pi3, p, Yb, px2, 1.18, pz2, 1, 1.86, 1);
      }
    }
    [carInFloorIM, carInCeilIM, carLightIM, carInWallIM, carInDoorIM, carInDoorWinIM, carSeatIM, carSeatBackIM, carPoleIM, carRailIM, carStrapIM].forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
  }
  function placeCars() {
    var pp = null;
    try { if (typeof player !== 'undefined' && player && player.pos) pp = player.pos; } catch (e) {}
    var rd = player && player.mtrRide ? player.mtrRide : null;
    for (var ti = 0; ti < trains.length; ti++) {
      var tr = trains[ti], line = tr.line, L = line.L;
      var hidden = tr.state === 'wrap';
      for (var j = 0; j < CARS; j++) {
        var idx = tr.slotBase + j;
        if (hidden) {
          for (var m = 0; m < 4; m++) {
            var im = [carBodyIM, carRoofIM, carWinIM, carStripeIM][m];
            carDummy.position.set(0, -1000, 0); carDummy.rotation.set(0, 0, 0); carDummy.scale.set(1, 1, 1); carDummy.updateMatrix(); im.setMatrixAt(idx, carDummy.matrix);
          }
          continue;
        }
        var p = carPose(tr, j);
        carDummy.position.set(p.x, line.Y + 0.06, p.z); carDummy.rotation.set(0, p.yaw, 0); carDummy.scale.set(1, 1, 1); carDummy.updateMatrix();
        carBodyIM.setMatrixAt(idx, carDummy.matrix); carRoofIM.setMatrixAt(idx, carDummy.matrix);
        carWinIM.setMatrixAt(idx, carDummy.matrix); carStripeIM.setMatrixAt(idx, carDummy.matrix);
      }
      // interior near player only (for performance)
      var near = true;
      if (!hidden && !(rd && rd.tr === tr) && pp) {
        var hp = linePointAt(line, tr.pos);
        near = Math.hypot(pp.x - hp.x, pp.z - hp.z) < 130;
      }
      if (near !== tr._intVis) { updateInteriorTrain(tr, near); tr._intVis = near; }
      else if (near) updateInteriorTrain(tr, true);
    }
    carBodyIM.instanceMatrix.needsUpdate = true; carRoofIM.instanceMatrix.needsUpdate = true;
    carWinIM.instanceMatrix.needsUpdate = true; carStripeIM.instanceMatrix.needsUpdate = true;
  }

  function announceAt(tr) {
    try {
      var st = tr.line.stations[tr.stIdx];
      if (!st) return;
      var rider = !!(player && player.mtrRide && player.mtrRide.tr === tr);
      if (rider) {
        if (tGlobal - lastAnnounce < 2.2) return;
        lastAnnounce = tGlobal;
        var msg = '🚇 M' + tr.line.id + ' ' + tr.line.name + ' 到达：' + st.name + ' · 车门开启请当心';
        if (destination && destination.id === st.id) msg = '● 目标站到了 · ' + st.name + ' · 请起身在车门边按 E 下车';
        if (typeof toast === 'function') toast(msg, 2000);
        return;
      }
      if (tGlobal - lastAnnounce < 12) return;
      var px = player ? (player.inCar ? player.inCar.x : player.pos.x) : st.bx + 999;
      var pz = player ? (player.inCar ? player.inCar.z : player.pos.z) : st.bz + 999;
      if (Math.hypot(px - st.bx, pz - st.bz) > 30) return;
      lastAnnounce = tGlobal;
      if (typeof toast === 'function') toast('🚇 M' + tr.line.id + ' ' + tr.line.name + ' 进站：' + st.name + ' · 车门开启请当心', 1600);
    } catch (e) {}
  }
  function placeDoors() {
    if (!carDoorIM || !carHoleIM) return;
    var dummy = new T.Object3D(), N = (CARS - 1) / 2;
    for (var ti = 0; ti < trains.length; ti++) {
      var tr = trains[ti], line = tr.line, L = line.L;
      var hidden = tr.state === 'wrap';
      var open = 0;
      if (tr.state === 'dwell') {
        var hold = tr.dwellHold || DWELL;
        var elapsed = hold - tr.dwell;
        open = clamp(Math.min(elapsed / 0.8, tr.dwell / 0.8), 0, 1);
      }
      for (var j = 0; j < CARS; j++) {
        var slot = tr.slotBase + j;
        if (hidden) {
          for (var di = 0; di < 8; di++) {
            dummy.position.set(0, -1000, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            carDoorIM.setMatrixAt(slot * 8 + di, dummy.matrix); carHoleIM.setMatrixAt(slot * 8 + di, dummy.matrix);
          }
          continue;
        }
        var cs = tr.pos + (j - N) * CAR_SPACING;
        if (line.ring) { cs = ((cs % L) + L) % L; } else { cs = clamp(cs, 0.01, L - 0.01); }
        var p = linePointAt(line, cs);
        var s = Math.sin(p.yaw), c = Math.cos(p.yaw), y = line.Y + 0.06 + 1.28;
        for (var si = 0; si < 2; si++) {
          var side = si === 0 ? -1 : 1;
          for (var k = 0; k < 4; k++) {
            var idx = slot * 8 + si * 4 + k;
            // hole first
            var hx = side * 1.255, hz = DOOR_Z[k];
            dummy.position.set(p.x + c * hx + s * hz, y, p.z - s * hx + c * hz);
            dummy.rotation.set(0, p.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            carHoleIM.setMatrixAt(idx, dummy.matrix);
            // sliding door
            var slide = (k % 2 === 0 ? -1 : 1) * open * 0.44;
            var dx = side * 1.30, dz = DOOR_Z[k] + slide;
            dummy.position.set(p.x + c * dx + s * dz, y, p.z - s * dx + c * dz);
            dummy.updateMatrix();
            carDoorIM.setMatrixAt(idx, dummy.matrix);
          }
        }
      }
    }
    carDoorIM.instanceMatrix.needsUpdate = true; carHoleIM.instanceMatrix.needsUpdate = true;
  }

  function buildEscalatorIM() {
    var totalSlots = stations.length * 2 * ESC_STEPS_MAX;
    var g = new T.BoxGeometry(ESC_STEP_LEN - 0.05, 0.08, 0.84);
    escIM = mkIM(g, mats.esc, totalSlots); escIM.name = 'metro-escalator-steps';
    escIM.instanceMatrix.setUsage(T.DynamicDrawUsage);
    var d = new T.Object3D();
    for (var i = 0; i < totalSlots; i++) {
      d.position.set(0, -2000, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); escIM.setMatrixAt(i, d.matrix);
    }
    escIM.instanceMatrix.needsUpdate = true;
    updateEscalators(0, true);
  }
  function updateEscalators(t, force) {
    if (!escIM) return;
    var px = 0, pz = 0, haveP = false;
    try { if (typeof player !== 'undefined' && player && player.pos) { px = player.pos.x; pz = player.pos.z; haveP = true; } } catch (e) {}
    var d = new T.Object3D();
    var changed = false;
    for (var si = 0; si < stations.length; si++) {
      var st = stations[si];
      if (!force && haveP && Math.hypot(st.x - px, st.z - pz) > 95) continue;
      var run = st.escRun, stepDx = ESC_STEP_LEN * 0.92;
      var N = Math.min(ESC_STEPS_MAX, Math.ceil(run / stepDx) + 2);
      var base = st.id * 2 * ESC_STEPS_MAX;
      var rise = st.platTop - HALL_TOP;
      for (var lane = 0; lane < 2; lane++) {
        var zz = lane === 0 ? -ESC_Z : ESC_Z;
        var dir = lane === 0 ? -1 : 0; // up lane moves toward smaller lx
        var phase = ((t * ESC_SPEED / stepDx) % N + N) % N;
        for (var k = 0; k < ESC_STEPS_MAX; k++) {
          var idx = base + lane * ESC_STEPS_MAX + k;
          if (k >= N) { if (force) { d.position.set(0, -2000, 0); d.updateMatrix(); escIM.setMatrixAt(idx, d.matrix); } continue; }
          var pos = (k + phase) % N;
          var lx;
          if (lane === 0) lx = st.escBotX - pos * stepDx;
          else lx = ESC_TOP_X + pos * stepDx;
          if (lx < ESC_TOP_X - 0.02 || lx > st.escBotX + 0.02) {
            d.position.set(0, -2000, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); escIM.setMatrixAt(idx, d.matrix);
          } else {
            var tc = clamp((st.escBotX - lx) / run, 0, 1);
            var sup = HALL_TOP + rise * tc;
            var w = stWorld(st, lx, zz);
            d.position.set(w.x, sup - 0.012, w.z); d.rotation.set(0, st.yaw, 0); d.scale.set(1, 1, 1); d.updateMatrix();
            escIM.setMatrixAt(idx, d.matrix);
          }
          changed = true;
        }
      }
    }
    if (changed || force) escIM.instanceMatrix.needsUpdate = true;
  }

  function buildPassengers() {
    passengers = [];
    var list = [];
    var seed = 1;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    stations.forEach(function (st) {
      var n = 2 + (st.interchange ? 2 : 0);
      for (var i = 0; i < n; i++) {
        var lx = 2.8 + rnd() * 1.2;
        var lz = -12.5 + rnd() * 25;
        var ph = rnd() * 6.28, sc = 0.88 + rnd() * 0.18;
        var body = PASS_COLORS[Math.floor(rnd() * PASS_COLORS.length)];
        var skin = SKIN_COLORS[Math.floor(rnd() * SKIN_COLORS.length)];
        list.push({ st: st, lx: lx, lz: lz, ph: ph, sc: sc, body: body, skin: skin });
      }
    });
    passengers = list;
    var nb = list.length;
    var bg = new T.BoxGeometry(0.36, 1.0, 0.24); bg.translate(0, 0.5, 0);
    var hg = new T.BoxGeometry(0.24, 0.24, 0.22); hg.translate(0, 1.12, 0);
    var bodyMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.02 });
    var headMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
    passBodyIM = new T.InstancedMesh(bg, bodyMat, nb);
    passHeadIM = new T.InstancedMesh(hg, headMat, nb);
    var col = new T.Color();
    list.forEach(function (p, i) {
      col.set(p.body); passBodyIM.setColorAt(i, col);
      col.set(p.skin); passHeadIM.setColorAt(i, col);
    });
    [passBodyIM, passHeadIM].forEach(function (im) {
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; scene.add(im);
    });
    placePassengers(0);
  }
  function placePassengers(t) {
    if (!passBodyIM || !passHeadIM) return;
    var dummy = new T.Object3D();
    for (var i = 0; i < passengers.length; i++) {
      var p = passengers[i], st = p.st;
      var sway = Math.sin(t * 0.7 + p.ph) * 0.12;
      var bob = Math.abs(Math.sin(t * 0.9 + p.ph)) * 0.012;
      var wx = st.x + st.sx * p.lx + Math.sin(st.yaw) * p.lz;
      var wz = st.z + st.sz * p.lx + Math.cos(st.yaw) * p.lz;
      dummy.position.set(wx, st.Y + 0.06 + bob, wz);
      dummy.rotation.set(0, st.yaw + sway, 0);
      dummy.scale.set(1, p.sc, 1);
      dummy.updateMatrix();
      passBodyIM.setMatrixAt(i, dummy.matrix); passHeadIM.setMatrixAt(i, dummy.matrix);
    }
    passBodyIM.instanceMatrix.needsUpdate = true; passHeadIM.instanceMatrix.needsUpdate = true;
  }
  function updateTrain(tr, dt) {
    var line = tr.line, n = line.stS.length, L = line.L;
    if (tr.state === 'wrap') {
      tr.wrapT -= dt; tr.v = 0;
      if (tr.wrapT <= 0) {
        tr.stIdx = 0; tr.pos = line.stS[0]; tr.v = 0; tr.dwell = DWELL; tr.dwellHold = DWELL; tr.state = 'dwell'; announceAt(tr);
      }
      return;
    }
    if (tr.state === 'dwell') {
      tr.dwell -= dt; tr.v = 0;
      if (tr.dwell <= 0) {
        if (!line.ring && tr.stIdx === n - 1) {
          if (riding && riding.tr === tr) exitTrain(true, false);
          tr.state = 'wrap'; tr.wrapT = WRAP_TIME; tr.v = 0; return;
        }
        tr.state = 'move'; tr.v = 0;
      }
      return;
    }
    // move toward next station
    var nextIdx = (tr.stIdx + 1) % n;
    var targetS = line.stS[nextIdx];
    if (line.ring) {
      if (nextIdx <= tr.stIdx) targetS += L; // wrap
      tr.pos = tr.pos >= L ? tr.pos - L : tr.pos;
      // use unwrapped current
      var cur = tr.pos; if (tr.pos < line.stS[tr.stIdx]) cur += L;
      var dist = targetS - cur;
      var vTarget = Math.min(VMAX, Math.sqrt(Math.max(0, 2 * BRAKE * Math.max(0, dist - 0.25))));
      tr.v += clamp(vTarget - tr.v, -BRAKE * 1.5 * dt, ACC * dt);
      if (dist <= 0.35 && tr.v < 3.5) {
        tr.pos = line.stS[nextIdx]; tr.stIdx = nextIdx; tr.v = 0; tr.state = 'dwell'; tr.dwell = DWELL; tr.dwellHold = DWELL; announceAt(tr);
      } else {
        tr.pos += tr.v * dt;
        while (tr.pos >= L) tr.pos -= L;
      }
    } else {
      var dist2 = targetS - tr.pos;
      if (dist2 < 0) dist2 = 0;
      var vTarget2 = Math.min(VMAX, Math.sqrt(Math.max(0, 2 * BRAKE * Math.max(0, dist2 - 0.25))));
      tr.v += clamp(vTarget2 - tr.v, -BRAKE * 1.5 * dt, ACC * dt);
      if (dist2 <= 0.35 && tr.v < 3.5) {
        tr.pos = targetS; tr.stIdx = nextIdx; tr.v = 0; tr.state = 'dwell'; tr.dwell = DWELL; tr.dwellHold = DWELL; announceAt(tr);
      } else {
        tr.pos += tr.v * dt;
        if (tr.pos >= targetS - 0.35) {
          tr.pos = targetS; tr.stIdx = nextIdx; tr.v = 0; tr.state = 'dwell'; tr.dwell = DWELL; tr.dwellHold = DWELL; announceAt(tr);
        }
      }
    }
  }

  // ---------- walkable station / escalator / riding ----------
  function laneOf(lz) {
    if (lz >= -1.08 && lz <= -0.12) return 0;
    if (lz >= 0.12 && lz <= 1.08) return 1;
    return -1;
  }
  function dwellOpen(tr) {
    if (tr.state !== 'dwell') return 0;
    var hold = tr.dwellHold || DWELL;
    return clamp(Math.min((hold - tr.dwell) / 0.8, tr.dwell / 0.8), 0, 1);
  }
  function nearStationInfo(px, pz, maxD) {
    maxD = maxD || 36;
    var best = null, bd = 1e9, fb = null, fbd = 1e9;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i], dx = st.x - px, dz = st.z - pz, d = Math.hypot(dx, dz);
      if (d > 62) continue;
      var q = stLocal(st, px, pz);
      // station walkable footprint: hall + escalator + platform strip
      if (q.lx >= 2.0 && q.lx <= st.hallOutX + 0.55 && Math.abs(q.lz) <= PLAT_LEN / 2 + 0.6) {
        if (d < bd) { bd = d; best = { st: st, lx: q.lx, lz: q.lz }; }
      }
      if (d < maxD && d < fbd) { fbd = d; fb = { st: st, lx: q.lx, lz: q.lz }; }
    }
    return best || fb;
  }
  function floorAt(px, pz, curY) {
    var info = nearStationInfo(px, pz, 44);
    if (!info) return 0.1;
    var st = info.st, lx = info.lx, lz = info.lz;
    // platform
    if (lx >= 1.7 && lx <= 4.62 && Math.abs(lz) <= PLAT_LEN / 2 + 0.2 && curY > st.Y - 1.6) return st.platTop;
    // landing behind platform
    if (lx > 4.62 && lx <= ESC_TOP_X + 0.12 && Math.abs(lz) <= 1.5 && curY > st.Y - 1.6) return st.platTop;
    // escalator lanes
    if (lx >= ESC_TOP_X - 0.05 && lx <= st.escBotX + 0.03 && laneOf(lz) >= 0) {
      var run = st.escRun, tc = clamp((st.escBotX - lx) / run, 0, 1);
      var sup = HALL_TOP + (st.platTop - HALL_TOP) * tc;
      if (Math.abs(curY - sup) < 0.5) return sup;
    }
    // hall
    if (lx >= st.escBotX - 0.03 && lx <= st.hallOutX + 0.02 && Math.abs(lz) <= HALL_HZ && curY < 2.6) return HALL_TOP;
    // top landing lx<=ESC_TOP_X? included above if high
    if (lx >= 4.55 && lx <= ESC_TOP_X + 0.12 && Math.abs(lz) <= 1.5 && curY > st.Y - 1.6) return st.platTop;
    return 0.1;
  }
  function constrainMove(prevX, prevZ, dt) {
    if (!player || player.mtrRide) return;
    var info = nearStationInfo(player.pos.x, player.pos.z, 44);
    if (!info) return;
    var st = info.st, lx = info.lx, lz = info.lz;
    var prev = stLocal(st, prevX, prevZ), plx = prev.lx, plz = prev.lz;
    var run = st.escRun, escBotX = st.escBotX, hallOutX = st.hallOutX, gateX = st.gateX;
    if (run <= 0.1) return;
    function write() { var w = stWorld(st, lx, lz); player.pos.x = w.x; player.pos.z = w.z; }
    var high = player.pos.y > st.Y - 1.6;
    // 1) escalator lanes (auto carry)
    if (lx >= ESC_TOP_X - 0.05 && lx <= escBotX + 0.03) {
      var ln = laneOf(lz);
      if (ln >= 0) {
        var tc = clamp((escBotX - lx) / run, 0, 1);
        var sup = HALL_TOP + (st.platTop - HALL_TOP) * tc;
        var prevLane = laneOf(plz);
        var fromHall = plx > escBotX - 0.08;
        var fromTop = plx < ESC_TOP_X + 0.08 && player.pos.y > st.Y - 1.6;
        if ((prevLane >= 0 || fromHall || fromTop) && player.pos.y > sup - 0.75 && player.pos.y < sup + 0.85) {
          var center = ln === 0 ? -ESC_Z : ESC_Z;
          lz = center + clamp(lz - center, -ESC_LANE_HALF, ESC_LANE_HALF);
          lx += (ln === 0 ? -1 : 1) * ESC_SPEED * dt;
          lx = clamp(lx, ESC_TOP_X, escBotX);
          write();
          player.pos.y = sup; player.vy = 0; player.onGround = true;
          return;
        }
      }
    }
    // 2) elevated platform / landing
    if (high && lx <= escBotX + 0.05) {
      var halfZ = PLAT_LEN / 2 - 0.55;
      lz = clamp(lz, -halfZ, halfZ);
      if (lx > ESC_TOP_X + 0.06 && lx <= escBotX + 0.05) {
        // over escalator non-lane (or not carried): back onto landing edge
        lx = ESC_TOP_X + 0.05; lz = clamp(lz, -1.32, 1.32);
      } else if (lx > 4.5) {
        // back wall of platform, gap |lz|<=1.28
        if (Math.abs(lz) > 1.28) lx = 4.5;
        else if (lx > ESC_TOP_X + 0.05) lx = ESC_TOP_X + 0.05;
      } else {
        if (lx < 2.12) lx = 2.12;
      }
      write(); return;
    }
    // 3) street-side / hall (low)
    if (lx > escBotX + 0.02) {
      var prevInsideX = plx > escBotX + 0.02 && plx < hallOutX - 0.02;
      var prevInside = prevInsideX && Math.abs(plz) < HALL_HZ;
      var inHall = lx < hallOutX - 0.02 && Math.abs(lz) < HALL_HZ;
      if (inHall) {
        var blockedSide = false;
        if (plx >= hallOutX - 0.02) {
          if (Math.abs(lz) > DOOR_HALF - 0.08) { lx = hallOutX + 0.25; blockedSide = true; }
        } else if (Math.abs(plz) >= HALL_HZ) {
          lz = (plz > 0 ? 1 : -1) * (HALL_HZ + 0.25); blockedSide = true;
        }
        if (!blockedSide) {
          lz = clamp(lz, -(HALL_HZ - 0.18), HALL_HZ - 0.18);
          if (plx > gateX + 0.02 && lx < gateX + 0.02) {
            if (ticketStation !== st.id) lx = gateX + 0.26;
          }
          if (lx <= escBotX + 0.02 && laneOf(lz) < 0) lx = escBotX + 0.14;
          write(); return;
        }
      }
      // leaving hall through side wall is blocked; outside beside hall is free
      if (prevInside && lx > escBotX + 0.02 && lx < hallOutX - 0.02 && Math.abs(lz) >= HALL_HZ - 0.02) {
        lz = (lz > 0 ? 1 : -1) * (HALL_HZ - 0.18);
        write(); return;
      }
      if (lx >= hallOutX - 0.02) {
        if (prevInside) {
          var insideZ = Math.abs(plz) <= DOOR_HALF - 0.08, outZ = Math.abs(lz) <= DOOR_HALF - 0.08;
          if (!insideZ && !outZ) { lx = hallOutX - 0.15; write(); return; }
        } else if (lx < hallOutX) {
          if (Math.abs(lz) > DOOR_HALF - 0.08) { lx = hallOutX + 0.2; write(); return; }
        }
        if (lx > hallOutX + 0.08 && ticketStation !== null) ticketStation = null;
        write(); return;
      }
      // otherwise free (beside hall / outside)
    }
    // under-platform / street level: free
  }
  function findBoardTarget(st, info) {
    if (!info) return null;
    if (info.lx > 2.95 || info.lx < 2.0) return null;
    if (Math.abs(info.lz) > PLAT_LEN / 2) return null;
    if (player.pos.y < st.Y - 0.6) return null;
    var N = (CARS - 1) / 2, best = null, bd = 0.62;
    for (var ti = 0; ti < trains.length; ti++) {
      var tr = trains[ti];
      if (tr.line !== st.line || tr.state !== 'dwell' || tr.stIdx !== st.li) continue;
      if (dwellOpen(tr) < 0.5) continue;
      for (var j = 0; j < CARS; j++) {
        var cz = (j - N) * CAR_SPACING;
        for (var k = 0; k < 4; k++) {
          var ddoor = Math.abs(info.lz - (cz + DOOR_Z[k]));
          if (ddoor < bd) { bd = ddoor; best = { tr: tr, carIdx: j, k: k, doorZ: cz + DOOR_Z[k], open: dwellOpen(tr), st: st }; }
        }
      }
    }
    return best;
  }
  function boardTrain(bp) {
    if (!bp || riding) return false;
    riding = { tr: bp.tr, carIdx: bp.carIdx, lx: 0.28, lz: DOOR_Z[bp.k], seat: -1 };
    player.mtrRide = riding;
    player.vx = player.vz = player.vy = 0; player.onGround = true;
    player.camEye = 1.45;
    positionRider();
    if (typeof toast === 'function') toast('已上车 · M' + bp.tr.line.id + ' ' + bp.tr.line.name + ' · 列车启动请扶好', 1700);
    return true;
  }
  function positionRider() {
    if (!riding) return;
    var tr = riding.tr;
    var pose = carPose(tr, riding.carIdx);
    var w = carLocalToWorld(pose, riding.lx, riding.lz);
    var yb = tr.line.Y + 0.06 + 0.22 + (riding.seat >= 0 ? -0.02 : 0);
    player.pos.set(w.x, yb, w.z);
    player.vx = player.vz = player.vy = 0; player.onGround = true;
    player.yaw = pose.yaw;
    player.camEye = riding.seat >= 0 ? 0.98 : 1.45;
  }
  var SEAT_SLOTS = [
    { x: -0.82, z: 1.9 }, { x: -0.82, z: 0 }, { x: -0.82, z: -1.9 },
    { x: 0.82, z: 1.9 }, { x: 0.82, z: 0 }, { x: 0.82, z: -1.9 }
  ];
  function nearestSeat(rd) {
    var best = -1, bd = 0.62;
    for (var i = 0; i < SEAT_SLOTS.length; i++) {
      var s = SEAT_SLOTS[i], d = Math.hypot(rd.lx - s.x, rd.lz - s.z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function nearestDoorZ(lz) {
    var best = 0, bd = 99;
    for (var k = 0; k < 4; k++) {
      var d = Math.abs(lz - DOOR_Z[k]);
      if (d < bd) { bd = d; best = DOOR_Z[k]; }
    }
    return { z: best, d: bd };
  }
  function exitTrain(force, silent) {
    if (!riding) return;
    var tr = riding.tr, st = tr.line.stations[tr.stIdx] || tr.line.stations[0];
    var N = (CARS - 1) / 2;
    var lz = (riding.carIdx - N) * CAR_SPACING + riding.lz;
    lz = clamp(lz, -PLAT_LEN / 2 + 1.0, PLAT_LEN / 2 - 1.0);
    var lx = 2.62;
    var w = stWorld(st, lx, lz);
    var oldRide = riding;
    riding = null; player.mtrRide = null;
    if (player) {
      player.pos.set(w.x, st.platTop, w.z);
      player.vx = player.vz = player.vy = 0; player.onGround = true;
      player.camEye = 1.45;
    }
    if (!silent && typeof toast === 'function') toast('已下车 · ' + st.name, 1700);
  }
  function clearRide() {
    riding = null;
    if (player) { player.mtrRide = null; player.camEye = 1.45; }
  }
  function riderPrompt() {
    if (!riding) return '';
    var tr = riding.tr, st = tr.line.stations[tr.stIdx];
    var verb = (typeof isTouch !== 'function' || !isTouch()) ? '按 E' : '按「主按钮」';
    var stn = st ? st.name : '下一站';
    if (tr.state === 'dwell' && dwellOpen(tr) > 0.45) {
      if (riding.seat >= 0) return verb + ' 起身';
      var dz = nearestDoorZ(riding.lz);
      if (dz.d < 0.62 && Math.abs(riding.lx) < 0.8) return verb + ' 下车 · ' + stn;
      var seat = nearestSeat(riding);
      if (seat >= 0) return verb + ' 坐下';
      return verb + ' 下车 · ' + stn + '（车门已开）';
    }
    if (riding.seat < 0) {
      var seat2 = nearestSeat(riding);
      if (seat2 >= 0) return verb + ' 坐下';
    }
    var next = st ? ('下一站 ' + stn) : '';
    return '乘车中 · M' + tr.line.id + ' ' + tr.line.name + ' · ' + next;
  }
  function riderInteract() {
    if (!riding) return false;
    var tr = riding.tr, st = tr.line.stations[tr.stIdx];
    var open = tr.state === 'dwell' && dwellOpen(tr) > 0.45;
    if (riding.seat >= 0) {
      riding.seat = -1; riding.lx = 0.28; riding.lz = clamp(riding.lz, -1.2, 1.2);
      player.camEye = 1.45; positionRider();
      if (typeof toast === 'function') toast('已起身', 1000);
      return true;
    }
    if (open) {
      var dz = nearestDoorZ(riding.lz);
      if (dz.d < 0.62 && Math.abs(riding.lx) < 0.8) {
        exitTrain(false, false); return true;
      }
    }
    var seat = nearestSeat(riding);
    if (seat >= 0) {
      var s = SEAT_SLOTS[seat];
      riding.seat = seat; riding.lx = s.x; riding.lz = s.z;
      player.camEye = 0.98; positionRider();
      if (typeof toast === 'function') toast('已坐下 · 到站请起身按 E 下车', 1500);
      return true;
    }
    return false;
  }
  function updateRider(dt) {
    if (!riding) return;
    if (player && riding.tr) {
      // if train wrapped at terminal while player aboard -> drop off at end station
      if (riding.tr.state === 'wrap') {
        exitTrain(true, false);
      } else {
        positionRider();
      }
    }
  }
  function resetRide() { clearRide(); ticketStation = null; destination = null; }

  // ---------- UI ----------
  var ui = {};
  function cacheUi() {
    ui.panel = document.getElementById('metro-panel');
    ui.map = document.getElementById('metro-map');
    ui.lines = document.getElementById('metro-lines');
    ui.name = document.getElementById('metro-route-name');
    ui.info = document.getElementById('metro-route-info');
    ui.detail = document.getElementById('metro-route-detail');
    ui.target = document.getElementById('metro-target-info');
    ui.stops = document.getElementById('metro-stops');
    ui.from = document.getElementById('metro-from');
    ui.travel = document.getElementById('metro-travel');
    ui.close = document.getElementById('metro-close');
    ui.zin = document.getElementById('metro-zoom-in');
    ui.zout = document.getElementById('metro-zoom-out');
    ui.zfit = document.getElementById('metro-zoom-fit');
  }
  function fmtEta(sec) {
    if (!isFinite(sec)) return '—';
    if (sec < 60) return Math.max(1, Math.round(sec)) + ' 秒';
    return Math.floor(sec / 60) + ' 分 ' + Math.round(sec % 60) + ' 秒';
  }
  function etaForStation(st) {
    if (!st) return Infinity;
    var line = st.line, L = line.L, n = line.stS.length;
    var best = Infinity;
    for (var ti = 0; ti < line.trains.length; ti++) {
      var tr = line.trains[ti], t = 0;
      if (tr.state === 'dwell') {
        t += Math.max(0, tr.dwell);
        var nxt = (tr.stIdx + 1) % n;
        if (line.ring) {
          var d = ((st.s - line.stS[tr.stIdx]) + L) % L;
          // after dwell, direction +s
          var stops = 0; for (var k = 1; k < n; k++) { var idxS = (tr.stIdx + k) % n; var ds = ((line.stS[idxS] - line.stS[tr.stIdx]) + L) % L; if (ds > 0 && ds <= d) stops++; }
          if (d < 0.6) { t = 0; } else { t += d / (VMAX * 0.68) + stops * DWELL; }
        } else {
          if (st.li === tr.stIdx) { t = 0; }
          else if (st.li > tr.stIdx) {
            var d2 = st.s - line.stS[tr.stIdx];
            t += d2 / (VMAX * 0.68) + (st.li - tr.stIdx - 1) * DWELL;
          } else {
            t = Infinity;
          }
        }
      } else if (tr.state === 'move') {
        if (line.ring) {
          var d3 = ((st.s - tr.pos) + L) % L;
          var stops3 = 0;
          for (var m = 0; m < n; m++) {
            var ds3 = ((line.stS[m] - tr.pos) + L) % L;
            if (ds3 > 0.4 && ds3 <= d3) stops3++;
          }
          if (d3 < 0.5) t = 0; else t = tr.v > 0.5 ? Math.min(d3 / (tr.v + 0.4), d3 / (VMAX * 0.55)) + stops3 * DWELL + (BRAKE * 0.2) : 1e9;
          // simpler robust estimate: distance/avg + dwells + remaining current accel
          t = d3 / (VMAX * 0.62) + stops3 * DWELL;
        } else {
          if (st.s >= tr.pos) {
            var d4 = st.s - tr.pos;
            var stops4 = 0;
            for (var q = 0; q < n; q++) { var sq = line.stS[q]; if (sq > tr.pos + 0.4 && sq < st.s + 0.01) stops4++; }
            t = d4 / (VMAX * 0.62) + stops4 * DWELL;
          } else {
            t = Infinity;
          }
        }
      } else if (tr.state === 'wrap') {
        t = Math.max(0, tr.wrapT) + WRAP_TIME + (st.li === 0 ? 0 : st.s / (VMAX * 0.62) + st.li * DWELL);
      }
      if (t < best) best = t;
    }
    return best;
  }
  function selectLine(idx) {
    if (idx < 0 || idx >= lines.length) return;
    selectedLine = idx;
    selected = null;
    view.k = 1; view.ox = 0; view.oy = 0;
    renderPanel();
    drawMap();
  }
  function selectStation(st) {
    if (!st) return;
    selected = st;
    selectedLine = st.lineIdx;
    renderPanel();
    drawMap();
  }
  function openPanel(startIdx) {
    cacheUi();
    panelOpen = true;
    selected = null;
    selectedLine = 0;
    view.k = 1; view.ox = 0; view.oy = 0;
    renderPanel();
    drawMap();
    if (ui.panel) ui.panel.classList.add('show');
  }
  function closePanel() {
    panelOpen = false;
    if (ui.panel) ui.panel.classList.remove('show');
  }
  function setLineColorVars() {
    // ensure canvas theme colors are defined inline
  }
  function renderLineList() {
    if (!ui.lines) return;
    ui.lines.innerHTML = '';
    lines.forEach(function (line, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'metro-line-btn' + (idx === selectedLine ? ' active' : '');
      btn.innerHTML = '<span class="metro-dot" style="background:' + line.hex + '"></span><span class="metro-line-name">M' + line.id + ' ' + line.name + '</span><span class="metro-line-meta">' + line.stations.length + ' 站</span>';
      btn.onclick = function () { selectLine(idx); };
      ui.lines.appendChild(btn);
    });
  }
  function renderStops() {
    if (!ui.stops) return;
    ui.stops.innerHTML = '';
    var line = lines[selectedLine];
    line.stations.forEach(function (st) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'metro-stop-btn' + (selected === st ? ' active' : '') + (st.interchange ? ' inter' : '');
      btn.innerHTML = '<span class="ms-dot" style="background:' + line.hex + '"></span><span class="ms-name">' + st.name + '</span>' + (st.interchange ? '<span class="ms-badge">换乘</span>' : '') + (st.terminus ? '<span class="ms-badge term">终点</span>' : '');
      btn.onclick = function () { selectStation(st); };
      ui.stops.appendChild(btn);
    });
    var activeEl = ui.stops.querySelector('.metro-stop-btn.active');
    if (activeEl && activeEl.scrollIntoView) activeEl.scrollIntoView({ block: 'nearest' });
  }
  function renderPanel() {
    cacheUi();
    if (!ui.panel) return;
    var line = lines[selectedLine];
    if (ui.name) ui.name.textContent = 'M' + line.id + ' · ' + line.name + ' ' + line.en;
    if (ui.info) {
      var inter = line.stations.filter(function (s) { return s.interchange; }).length;
      ui.info.textContent = (line.ring ? '环线' : '横贯线') + ' · ' + line.stations.length + ' 站 · ' + (line.L / 1000).toFixed(2) + ' km · 换乘站 ' + inter + ' 座 · 最高 ' + Math.round(VMAX * 3.6) + ' km/h';
    }
    if (ui.detail) ui.detail.textContent = '列车 ' + line.trains.length + ' 列 · 行车间隔约 ' + Math.round(line.L / (VMAX * line.trains.length)) + ' 秒 · 每站停靠 ' + DWELL + ' 秒 · 6 节编组 · 每侧 4 门 · 站厅+扶梯+站台可步行';
    renderLineList(); renderStops(); renderTravel();
  }
  function renderTravel() {
    if (!ui.travel) return;
    var info = nearStationInfo(player.pos.x, player.pos.z, 30);
    var inHall = info && info.lx >= info.st.escBotX - 0.2 && info.lx <= info.st.hallOutX + 0.3 && Math.abs(info.lz) <= HALL_HZ + 0.3;
    var fromName = inHall ? info.st.name : '（不在站内 · 走到街面站厅）';
    var tk = ticketStation != null ? stationById[ticketStation] : null;
    if (ui.from) {
      ui.from.innerHTML = '出发站：<b>' + fromName + '</b> · 单程 <b>$' + FARE + '</b> · 余额 <b>$' + Math.floor(player.money) + '</b>' +
        (tk ? ' · 已购票：<b>' + tk.name + '</b>' : ' · <b>未购票</b>');
    }
    var st = selected;
    if (ui.target) {
      if (!st) ui.target.innerHTML = '目标站：<b>请在列表或地图上选择</b>';
      else {
        var eta = etaForStation(st);
        var inter = st.interchange ? ' · 换乘站' : '';
        ui.target.innerHTML = '目标站：<b>' + st.name + '</b>（M' + st.line.id + ' ' + st.line.name + inter + '）<br><span>下一班预计 ' + fmtEta(eta) + ' 到达</span>';
      }
    }
    var sameDest = !!(st && destination && st.id === destination.id);
    ui.travel.disabled = !st || sameDest;
    if (!st) ui.travel.textContent = '请选择目标站';
    else if (sameDest) ui.travel.textContent = '已设为目标站 · 请到闸机购票进站';
    else ui.travel.textContent = '设为目标站：' + st.name;
  }
  function travel(st) {
    if (st == null) return false;
    if (typeof st !== 'object') st = stationById[st] || stations[st] || null;
    if (!st) return false;
    if (state !== 'playing' || player.inCar || player.mtrRide) return false;
    destination = st;
    closePanel();
    toast('目标站：' + st.name + ' · 请到街面站厅购票进闸、乘扶梯上站台候车', 2600);
    return true;
  }
  function nearestBooth(maxD) {
    maxD = maxD || 3.4;
    var px = player.pos.x, pz = player.pos.z, best = null, bd = maxD;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i], d = Math.hypot(st.bx - px, st.bz - pz);
      if (d < bd) { bd = d; best = { st: st, i: i, d: d }; }
    }
    return best;
  }
  function promptText() {
    if (state !== 'playing' || player.inCar || panelOpen) return '';
    var verb = (typeof isTouch === 'function' && isTouch()) ? '按「主按钮」' : '按 E';
    if (player.mtrRide) return riderPrompt();
    var info = nearStationInfo(player.pos.x, player.pos.z, 34);
    if (!info) return '';
    var st = info.st, lx = info.lx, lz = info.lz;
    // gate zone (outer side of gates)
    var gateX = st.gateX;
    if (player.pos.y < 2.0 && Math.abs(lz) <= 2.35 && lx > gateX - 0.05 && lx < gateX + 1.45) {
      if (ticketStation !== st.id) {
        if (player.money >= FARE) return verb + ' 购票进闸 · $' + FARE + '（余额 $' + Math.floor(player.money) + '）';
        return '余额不足 · 进站需要 $' + FARE + '（余额 $' + Math.floor(player.money) + '）';
      }
    }
    // platform doors / boarding
    if (player.pos.y > st.Y - 0.8) {
      var bp = findBoardTarget(st, info);
      if (bp) return verb + ' 上车 · M' + bp.tr.line.id + ' ' + bp.tr.line.name + '（车门已开）';
      if (lx >= 1.9 && lx <= 4.7 && Math.abs(lz) <= PLAT_LEN / 2) {
        return '候车中 · M' + st.line.id + ' ' + st.line.name + ' · 下一班 ' + fmtEta(etaForStation(st)) + ' · 请站在屏蔽门前等车';
      }
    }
    // hall / map panel
    if (lx >= st.escBotX - 0.2 && lx <= st.hallOutX + 0.35 && Math.abs(lz) <= HALL_HZ + 0.3) {
      return verb + ' 查看地铁线路图 · ' + st.name;
    }
    return '';
  }
  function handleInteract() {
    if (panelOpen) return true;
    if (state !== 'playing' || player.inCar) return false;
    if (player.mtrRide) { riderInteract(); return true; }
    var info = nearStationInfo(player.pos.x, player.pos.z, 34);
    if (!info) return false;
    var st = info.st, lx = info.lx, lz = info.lz, gateX = st.gateX;
    // pay at gates
    if (player.pos.y < 2.0 && Math.abs(lz) <= 2.35 && lx > gateX - 0.05 && lx < gateX + 1.45 && ticketStation !== st.id) {
      if (player.money < FARE) { if (typeof toast === 'function') toast('余额不足 · 地铁单程 $' + FARE, 1600); return true; }
      player.money -= FARE; ticketStation = st.id;
      if (typeof updateHud === 'function') updateHud();
      if (typeof toast === 'function') toast('购票成功 · -$' + FARE + ' · 请通过闸机乘扶梯上站台', 2000);
      return true;
    }
    // board
    if (player.pos.y > st.Y - 0.8) {
      var bp = findBoardTarget(st, info);
      if (bp) return boardTrain(bp);
    }
    // open panel in hall
    if (lx >= st.escBotX - 0.2 && lx <= st.hallOutX + 0.35 && Math.abs(lz) <= HALL_HZ + 0.3) {
      openPanel(st.lineIdx);
      return true;
    }
    return false;
  }

  // ---------- map rendering ----------
  function mapScale() { return base * view.k; }
  function toScreen(x, z) {
    var sc = mapScale();
    return { x: 260 + view.ox + x * sc, y: 260 + view.oy + z * sc, sc: sc };
  }
  function drawMap() {
    if (!ui.map) { ui.map = document.getElementById('metro-map'); if (!ui.map) return; }
    var cv = ui.map, ctx = cv.getContext('2d');
    var W = cv.width, H2 = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H2);
    // backdrop
    var bg = ctx.createLinearGradient(0, 0, W, H2);
    bg.addColorStop(0, '#081522'); bg.addColorStop(0.5, '#0a1a2b'); bg.addColorStop(1, '#081421');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H2);
    // water strip (|z| < 26 except bridge gaps) — simplified
    ctx.fillStyle = 'rgba(30,120,170,0.22)';
    var z0 = toScreen(-360, -26), z1 = toScreen(360, 26);
    ctx.fillRect(z0.x, z0.y, z1.x - z0.x, z1.y - z0.y);
    // roads grid
    ctx.strokeStyle = 'rgba(120,160,200,0.10)'; ctx.lineWidth = 1;
    for (var r = 0; r < ROADS.length; r++) {
      var p1 = toScreen(ROADS[r], -390), p2 = toScreen(ROADS[r], 390);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      var q1 = toScreen(-390, ROADS[r]), q2 = toScreen(390, ROADS[r]);
      ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
    }
    // transfer links dashed
    (lines.links || []).forEach(function (lk) {
      var a = toScreen(lk.a.x, lk.a.z), b = toScreen(lk.b.x, lk.b.z);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(125,243,255,0.42)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
    });
    // lines
    lines.forEach(function (line, idx) {
      var sel = idx === selectedLine;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = sel ? line.hex : 'rgba(160,185,210,0.30)';
      ctx.lineWidth = sel ? 6.2 : 2.6;
      ctx.beginPath();
      for (var i = 0; i < line.pts.length; i++) {
        var p = toScreen(line.pts[i][0], line.pts[i][1]);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    });
    // stations
    stations.forEach(function (st) {
      var onSel = st.lineIdx === selectedLine;
      var p = toScreen(st.x, st.z);
      if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H2 + 20) return;
      var rad = onSel ? 3.4 : (st.interchange ? 3.0 : 2.0);
      ctx.beginPath(); ctx.arc(p.x, p.y, rad + 1.4, 0, Math.PI * 2); ctx.fillStyle = '#07111d'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fillStyle = onSel ? st.line.hex : '#8ba0b8'; ctx.fill();
      if (st.interchange) {
        ctx.beginPath(); ctx.arc(p.x, p.y, rad + 1.0, 0, Math.PI * 2); ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.save(); ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(p.x, p.y, rad + 4.4, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
      }
      if (selected === st) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(125,243,255,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
    });
    // selected label
    if (selected) {
      var sp = toScreen(selected.x, selected.z);
      var txt = selected.name;
      ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
      var tw = ctx.measureText(txt).width + 18;
      var lx = clamp(sp.x - tw / 2, 8, W - tw - 8), ly = clamp(sp.y - 30, 8, H2 - 26);
      ctx.fillStyle = 'rgba(4,12,24,0.94)'; roundRect(ctx, lx, ly, tw, 22, 7); ctx.fill();
      ctx.strokeStyle = selected.line.hex; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#eafcff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, lx + 9, ly + 12);
    }
    // legend hint
    ctx.fillStyle = 'rgba(140,190,220,0.56)'; ctx.font = '10px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('可拖动 · 滚轮/双指缩放', W - 8, H2 - 6);
  }
  function canvasPoint(ev) {
    var rect = ui.map.getBoundingClientRect();
    var x = (ev.clientX - rect.left) * (ui.map.width / rect.width);
    var y = (ev.clientY - rect.top) * (ui.map.height / rect.height);
    return { x: x, y: y };
  }
  function zoomAt(px, py, factor) {
    var scOld = base * view.k;
    var wx = (px - 260 - view.ox) / scOld, wz = (py - 260 - view.oy) / scOld;
    view.k = clamp(view.k * factor, 0.7, 3.2);
    var scNew = base * view.k;
    view.ox = px - 260 - wx * scNew; view.oy = py - 260 - wz * scNew;
    clampPan(); drawMap(); renderTravel();
  }
  function clampPan() {
    var sc = base * view.k;
    view.ox = clamp(view.ox, -420 * sc, 420 * sc);
    view.oy = clamp(view.oy, -420 * sc, 420 * sc);
  }
  function pickStationAt(px, py) {
    var best = null, bd = 14;
    stations.forEach(function (st) {
      var p = toScreen(st.x, st.z), d = Math.hypot(p.x - px, p.y - py);
      if (d < bd) { bd = d; best = st; }
    });
    return best;
  }

  // ---------- event binding ----------
  function bindUi() {
    if (uiBound) return; uiBound = true;
    cacheUi();
    if (ui.close) ui.close.onclick = closePanel;
    if (ui.travel) ui.travel.onclick = function () { travel(selected); };
    if (ui.zin) ui.zin.onclick = function () { zoomAt(260, 260, 1.35); };
    if (ui.zout) ui.zout.onclick = function () { zoomAt(260, 260, 1 / 1.35); };
    if (ui.zfit) ui.zfit.onclick = function () { view.k = 1; view.ox = 0; view.oy = 0; drawMap(); renderTravel(); };
    if (ui.map) {
      ui.map.style.touchAction = 'none';
      ui.map.addEventListener('wheel', function (ev) {
        ev.preventDefault();
        var p = canvasPoint(ev);
        zoomAt(p.x, p.y, ev.deltaY < 0 ? 1.12 : 1 / 1.12);
      }, { passive: false });
      ui.map.addEventListener('pointerdown', function (ev) {
        var p = canvasPoint(ev);
        drag = { id: ev.pointerId, x: p.x, y: p.y, ox: view.ox, oy: view.oy, moved: false };
        suppressClick = false;
        if (ui.map.setPointerCapture) try { ui.map.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      ui.map.addEventListener('pointermove', function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var p = canvasPoint(ev);
        var dx = p.x - drag.x, dy = p.y - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved) {
          view.ox = drag.ox + dx; view.oy = drag.oy + dy;
          clampPan(); drawMap();
        }
      });
      ui.map.addEventListener('pointerup', function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var p = canvasPoint(ev);
        var wasMoved = drag.moved; drag = null;
        if (wasMoved) { suppressClick = true; return; }
        var st = pickStationAt(p.x, p.y);
        if (st) selectStation(st);
      });
      ui.map.addEventListener('pointercancel', function () { drag = null; });
      ui.map.addEventListener('dblclick', function (ev) {
        ev.preventDefault(); var p = canvasPoint(ev); zoomAt(p.x, p.y, 1.5);
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (!panelOpen) return;
      if (ev.key === 'Escape') { closePanel(); ev.preventDefault(); }
    });
  }

  // ---------- public init/update ----------
  function init() {
    if (inited) return; inited = true;
    makeMats();
    setupLines();
    buildLinks();
    base = (520 - 48) / 720;
    buildTracks();
    buildStations();
    finalizeBuckets();
    buildLabels();
    buildTrains();
    buildEscalatorIM();
    placeCars();
    placeDoors();
    buildPassengers();
    bindUi();
    cacheUi();
    drawMap();
  }
  function update(dt) {
    if (!inited) return;
    tGlobal += dt;
    for (var i = 0; i < trains.length; i++) updateTrain(trains[i], dt);
    if (state === 'playing') updateRider(dt);
    placeCars();
    placeDoors();
    placePassengers(tGlobal);
    updateEscalators(tGlobal, false);
    if (panelOpen) {
      liveT += dt;
      if (liveT > 0.4) { liveT = 0; renderTravel(); }
      if (state !== 'playing') closePanel();
    }
  }

  var api = {
    init: init, update: update, promptText: promptText, handleInteract: handleInteract,
    stations: stations, lines: lines, trains: trains, stationById: stationById, nameToStation: nameToStation,
    openPanel: openPanel, closePanel: closePanel, selectLine: selectLine, selectStation: selectStation,
    travel: travel, nearestBooth: nearestBooth, etaForStation: etaForStation, drawMap: drawMap,
    renderPanel: renderPanel, zoomIn: function () { zoomAt(260, 260, 1.35); }, zoomOut: function () { zoomAt(260, 260, 1 / 1.35); },
    zoomFit: function () { view.k = 1; view.ox = 0; view.oy = 0; drawMap(); },
    get selected() { return selected; }, get selectedLine() { return selectedLine; },
    get panelOpen() { return panelOpen; }, get view() { return view; }, get trainS() { return trains[0] ? trains[0].pos : 0; },
    floorAt: floorAt, constrainMove: constrainMove, resetRide: resetRide, exitTrain: exitTrain,
    nearStationInfo: nearStationInfo, get ticketStation() { return ticketStation; },
    get riding() { return riding; }, get destination() { return destination; },
    get escalatorMesh() { return escIM; },
    FARE: FARE, linesCount: LINE_DEFS.length, get stationCount() { return stations.length; }
  };
  return api;
})();
METRO.init();



/* ============================================================================
   斯洛亚特市 · 道路标线系统 + 公共公交系统
   ============================================================================ */
var BUS_CORRIDORS = [
  { axis: 'x', at: -78, from: -182, to: 182 },
  { axis: 'x', at: 78, from: -182, to: 182 },
  { axis: 'z', at: -130, from: -78, to: 78 },
  { axis: 'z', at: 130, from: -78, to: 78 },
  { axis: 'x', at: -182, from: -182, to: -78 },
  { axis: 'x', at: -78, from: -182, to: -78 },
  { axis: 'z', at: -182, from: -182, to: -78 },
  { axis: 'z', at: -78, from: -182, to: -78 },
  { axis: 'x', at: -26, from: 26, to: 182 },
  { axis: 'x', at: -182, from: 26, to: 182 },
  { axis: 'z', at: 26, from: -182, to: -26 },
  { axis: 'z', at: 182, from: -182, to: -26 }
];
function busCorridorLane(x, z) {
  for (var i = 0; i < BUS_CORRIDORS.length; i++) {
    var c = BUS_CORRIDORS[i];
    if (c.axis === 'x') {
      if (Math.abs(z - c.at) > 8.0 || Math.abs(z - c.at) < 4.2) continue;
      if (x < c.from - 4 || x > c.to + 4) continue;
      return c;
    } else {
      if (Math.abs(x - c.at) > 8.0 || Math.abs(x - c.at) < 4.2) continue;
      if (z < c.from - 4 || z > c.to + 4) continue;
      return c;
    }
  }
  return null;
}
function isBusLaneAt(x, z) { return !!busCorridorLane(x, z); }

var MARKINGS = (function () {
  var whiteMat = new T.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.80, depthWrite: false });
  var yellowMat = new T.MeshBasicMaterial({ color: 0xffd14a, transparent: true, opacity: 0.88, depthWrite: false });
  var blueMat = new T.MeshBasicMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0.28, depthWrite: false });
  var unit = new T.BoxGeometry(1, 0.02, 1);
  var whiteCells = [], yellowCells = [], blueCells = [];
  var HALF = ROAD / 2, CLEAR = HALF + 5, EDGE = HALF - 0.4;
  function cell(list, x, z, w, d, y) { list.push({ x: x, z: z, w: w, d: d, y: y || 0.056 }); }
  function inSeaSafe(x, z) { return typeof inSea === 'function' && inSea(x, z); }
  function addLine(list, x1, z1, x2, z2, width, dash, gap, y) {
    var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    if (len < 0.3) return;
    var ux = dx / len, uz = dz / len;
    if (!dash) { cell(list, (x1 + x2) / 2, (z1 + z2) / 2, Math.abs(ux) > 0.5 ? len : width, Math.abs(ux) > 0.5 ? width : len, y); return; }
    var pos = 0;
    while (pos < len) {
      var seg = Math.min(dash, len - pos);
      var cx = x1 + ux * (pos + seg / 2), cz = z1 + uz * (pos + seg / 2);
      cell(list, cx, cz, Math.abs(ux) > 0.5 ? seg : width, Math.abs(ux) > 0.5 ? width : seg, y);
      pos += dash + gap;
    }
  }
  function corridorRanges(axis, at, from, to) {
    var res = [];
    for (var i = 0; i < BUS_CORRIDORS.length; i++) {
      var c = BUS_CORRIDORS[i];
      if (c.axis !== axis || c.at !== at) continue;
      var a = Math.max(from, c.from), b = Math.min(to, c.to);
      if (b - a > 1) res.push([a, b]);
    }
    return res;
  }
  function laneStrip(axis, at, a, b, side) {
    var dir = side;
    if (axis === 'z') {
      addLine(yellowCells, at + dir * 0.18, a, at + dir * 0.18, b, 0.11, false, 0);
      addLine(whiteCells, at + dir * EDGE, a, at + dir * EDGE, b, 0.14, false, 0);
      addLine(whiteCells, at + dir * 4.0, a, at + dir * 4.0, b, 0.11, true, 3.6);
      corridorRanges('z', at, a, b).forEach(function (r) {
        cell(blueCells, at + dir * 6.0, (r[0] + r[1]) / 2, 3.55, r[1] - r[0], 0.046);
        addLine(blueCells, at + dir * 4.0, r[0], at + dir * 4.0, r[1], 0.14, false, 0, 0.058);
      });
    } else {
      addLine(yellowCells, a, at + dir * 0.18, b, at + dir * 0.18, 0.11, false, 0);
      addLine(whiteCells, a, at + dir * EDGE, b, at + dir * EDGE, 0.14, false, 0);
      addLine(whiteCells, a, at + dir * 4.0, b, at + dir * 4.0, 0.11, true, 3.6);
      corridorRanges('x', at, a, b).forEach(function (r) {
        cell(blueCells, (r[0] + r[1]) / 2, at + dir * 6.0, r[1] - r[0], 3.55, 0.046);
        addLine(blueCells, r[0], at + dir * 4.0, r[1], at + dir * 4.0, 0.14, false, 0, 0.058);
      });
    }
  }
  function buildLines() {
    for (var i = 0; i < ROADS.length; i++) {
      var r = ROADS[i];
      for (var j = 0; j < ROADS.length - 1; j++) {
        var a = ROADS[j] + CLEAR, b = ROADS[j + 1] - CLEAR;
        if (b - a < 2) continue;
        if (!inSeaSafe(r, (a + b) / 2)) { laneStrip('z', r, a, b, -1); laneStrip('z', r, a, b, 1); }
        if (!inSeaSafe((a + b) / 2, r)) { laneStrip('x', r, a, b, -1); laneStrip('x', r, a, b, 1); }
      }
    }
  }
  function buildCrossings() {
    var zoff = HALF + 2.6;
    for (var i = 0; i < ROADS.length; i++) {
      for (var j = 0; j < ROADS.length; j++) {
        var x = ROADS[i], z = ROADS[j];
        var sides = [-1, 1];
        for (var s = 0; s < 2; s++) {
          var zc = z + sides[s] * zoff;
          if (!inSeaSafe(x - HALF + 0.8, zc) && !inSeaSafe(x + HALF - 0.8, zc)) {
            for (var k = -4; k <= 4; k++) cell(whiteCells, x + k * 1.8, zc, 0.95, 2.4, 0.06);
          }
          var xc = x + sides[s] * zoff;
          if (!inSeaSafe(xc, z - HALF + 0.8) && !inSeaSafe(xc, z + HALF - 0.8)) {
            for (var k2 = -4; k2 <= 4; k2++) cell(whiteCells, xc, z + k2 * 1.8, 2.4, 0.95, 0.06);
          }
        }
        // 所有信号路口的停车线（每个进口道一条，覆盖该方向两条车道）
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < 4; d++) {
          var dx = dirs[d][0], dz = dirs[d][1], rx = -dz, rz = dx;
          var sx = x - dx * (zoff + 1.3) + rx * 4.0, sz = z - dz * (zoff + 1.3) + rz * 4.0;
          if (inSeaSafe(sx, sz)) continue;
          cell(whiteCells, sx, sz, dx === 0 ? 7.0 : 0.5, dx === 0 ? 0.5 : 7.0, 0.062);
        }
      }
    }
  }
  function makeArrowTexture(kind) {
    var cv = document.createElement('canvas'); cv.width = 96; cv.height = 256;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, 96, 256);
    g.fillStyle = 'rgba(235,242,250,0.95)';
    g.strokeStyle = 'rgba(235,242,250,0.95)'; g.lineWidth = 22; g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 0) {
      g.fillRect(38, 78, 20, 150);
      g.beginPath(); g.moveTo(48, 22); g.lineTo(82, 100); g.lineTo(14, 100); g.closePath(); g.fill();
    } else if (kind === 1) {
      g.fillRect(46, 92, 22, 140);
      g.beginPath(); g.moveTo(48, 30); g.lineTo(26, 86); g.lineTo(70, 86); g.closePath(); g.fill();
      g.lineWidth = 20; g.beginPath(); g.moveTo(56, 118); g.lineTo(28, 118); g.lineTo(28, 76); g.stroke();
      g.beginPath(); g.moveTo(28, 48); g.lineTo(8, 84); g.lineTo(48, 84); g.closePath(); g.fill();
    } else {
      g.fillRect(28, 92, 22, 140);
      g.beginPath(); g.moveTo(48, 30); g.lineTo(70, 86); g.lineTo(26, 86); g.closePath(); g.fill();
      g.lineWidth = 20; g.beginPath(); g.moveTo(40, 118); g.lineTo(68, 118); g.lineTo(68, 76); g.stroke();
      g.beginPath(); g.moveTo(68, 48); g.lineTo(48, 84); g.lineTo(88, 84); g.closePath(); g.fill();
    }
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 4; return tex;
  }
  function makeTextTexture(text, color) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
    var g = cv.getContext('2d'); g.clearRect(0, 0, 256, 96);
    g.fillStyle = color || 'rgba(235,242,250,0.95)'; g.font = 'bold 62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 52);
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 4; return tex;
  }
  function instFromCells(list, mat) {
    if (!list.length) return null;
    var inst = new T.InstancedMesh(unit, mat, list.length);
    var dummy = new T.Object3D();
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(q.w, 1, q.d); dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; scene.add(inst);
    return inst;
  }
  function buildArrows() {
    var kinds = [[], [], []];
    var texts = [];
    for (var i = 0; i < ROADS.length; i++) {
      for (var j = 0; j < ROADS.length; j++) {
        var x = ROADS[i], z = ROADS[j];
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < 4; d++) {
          var dx = dirs[d][0], dz = dirs[d][1], rx = -dz, rz = dx;
          var ax = x - dx * (CLEAR + 5.5), az = z - dz * (CLEAR + 5.5);
          var lanes = [[2.0, 1], [6.0, 0]];
          for (var li = 0; li < lanes.length; li++) {
            var px = ax + rx * lanes[li][0], pz = az + rz * lanes[li][0];
            if (inSeaSafe(px, pz)) continue;
            kinds[lanes[li][1]].push({ x: px, z: pz, dx: dx, dz: dz });
            if (lanes[li][0] === 6.0 && ((i + j) % 2 === 0) && busCorridorLane(px, pz)) {
              texts.push({ x: px, z: pz, dx: dx, dz: dz });
            }
          }
        }
      }
    }
    var texs = [makeArrowTexture(0), makeArrowTexture(1), makeArrowTexture(2)];
    var geo = new T.PlaneGeometry(1.5, 4.2);
    for (var k = 0; k < 3; k++) {
      if (!kinds[k].length) continue;
      var mat = new T.MeshBasicMaterial({ map: texs[k], transparent: true, depthWrite: false, opacity: 0.86 });
      var inst = new T.InstancedMesh(geo, mat, kinds[k].length);
      var dummy = new T.Object3D();
      for (var q = 0; q < kinds[k].length; q++) {
        var item = kinds[k][q];
        dummy.position.set(item.x, 0.068, item.z);
        dummy.rotation.set(-Math.PI / 2, 0, Math.atan2(-item.dx, -item.dz), 'YXZ');
        dummy.updateMatrix(); inst.setMatrixAt(q, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; scene.add(inst);
    }
    if (texts.length) {
      var tg = new T.PlaneGeometry(1.7, 3.6);
      var tmat = new T.MeshBasicMaterial({ map: makeTextTexture('BUS', 'rgba(110,220,255,0.92)'), transparent: true, depthWrite: false, opacity: 0.85 });
      var tinst = new T.InstancedMesh(tg, tmat, texts.length);
      var dm = new T.Object3D();
      for (var t = 0; t < texts.length; t++) {
        var it = texts[t];
        dm.position.set(it.x, 0.069, it.z);
        dm.rotation.set(-Math.PI / 2, 0, Math.atan2(-it.dx, -it.dz), 'YXZ');
        dm.updateMatrix(); tinst.setMatrixAt(t, dm.matrix);
      }
      tinst.instanceMatrix.needsUpdate = true; tinst.frustumCulled = false; scene.add(tinst);
    }
  }
  function build() {
    buildLines(); buildCrossings();
    instFromCells(whiteCells, whiteMat);
    instFromCells(yellowCells, yellowMat);
    instFromCells(blueCells, blueMat);
    buildArrows();
  }
  return { build: build };
})();
/* ============================================================================
   公共公交系统：线路 / 时刻表 / 站台 / 乘客 / 乘坐 / 逃票 / 劫持 / 驾驶小游戏
   ============================================================================ */
var TRANSIT = (function () {
  var ROUTE_DEFS = [
    { code: 'B1', name: '银镜环线', color: 0x38c8ff, fare: 3, headway: 6, serviceStart: 330, serviceEnd: 1410,
      speed: 11, lane: 6.0, dwell: 9, capacity: 34, brt: true,
      waypoints: [[-130,-78],[-78,-78],[-26,-78],[26,-78],[78,-78],[130,-78],[130,78],[78,78],[26,78],[-26,78],[-78,78],[-130,78]],
      stops: [{name:'桥西枢纽',at:0},{name:'赤陶台地',at:1},{name:'白鸥岛西',at:2},{name:'白鸥岛东',at:3},{name:'霓虹栈桥西',at:4},{name:'霓虹栈桥',at:5},{name:'港湾东站',at:6},{name:'霜鸦东',at:7},{name:'苔原泽北',at:8},{name:'苔原泽',at:9},{name:'霜鸦城',at:10},{name:'港湾西站',at:11}] },
    { code: 'B2', name: '赤陶支线', color: 0x39ff88, fare: 1.5, headway: 10, serviceStart: 330, serviceEnd: 1350,
      speed: 9, lane: 6.0, dwell: 7, capacity: 28, brt: false,
      waypoints: [[-182,-182],[-130,-182],[-78,-182],[-78,-130],[-78,-78],[-130,-78],[-182,-78],[-182,-130]],
      stops: [{name:'赤陶西',at:0},{name:'赤陶台地',at:1},{name:'白鸥南',at:2},{name:'白鸥岛',at:3},{name:'赤陶台地北',at:4},{name:'桥西',at:5},{name:'港湾西',at:6},{name:'赤陶码头',at:7}] },
    { code: 'N1', name: '夜汐线', color: 0xff2d95, fare: 2, headway: 15, serviceStart: 1320, serviceEnd: 180,
      speed: 9.5, lane: 6.0, dwell: 8, capacity: 28, brt: false,
      waypoints: [[26,-26],[78,-26],[130,-26],[182,-26],[182,-78],[182,-130],[182,-182],[130,-182],[78,-182],[26,-182],[26,-130],[26,-78]],
      stops: [{name:'霓虹南',at:0},{name:'霓虹栈桥',at:1},{name:'栈桥东',at:2},{name:'夜汐东',at:3},{name:'东岸口',at:4},{name:'霓虹仓库',at:5},{name:'霓虹北',at:6},{name:'栈桥北',at:7},{name:'夜汐北',at:8},{name:'白鸥东',at:9},{name:'白鸥岛东',at:10},{name:'白鸥东枢纽',at:11}] }
  ];

  var routes = [], routeByCode = {}, stationList = [], active = {};
  var built = false, recT = 0, uiReady = false;
  var uiEls = {};

  function colorCss(hex) { return '#' + ('000000' + hex.toString(16)).slice(-6); }
  function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
  function playerPos() { return player.inCar ? { x: player.inCar.x, z: player.inCar.z } : { x: player.pos.x, z: player.pos.z }; }

  /* ---------- 线路几何 ---------- */
  function buildRoute(def) {
    var wp = def.waypoints.map(function (p) { return { x: p[0], z: p[1] }; });
    var n = wp.length, corners = [];
    for (var i = 0; i < n; i++) {
      var p0 = wp[(i + n - 1) % n], p1 = wp[i], p2 = wp[(i + 1) % n];
      var l1 = Math.hypot(p1.x - p0.x, p1.z - p0.z), l2 = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      var d1x = (p1.x - p0.x) / (l1 || 1), d1z = (p1.z - p0.z) / (l1 || 1);
      var d2x = (p2.x - p1.x) / (l2 || 1), d2z = (p2.z - p1.z) / (l2 || 1);
      var trim = Math.min(11, l1 * 0.35, l2 * 0.35);
      corners.push({
        at: p1, pin: { x: p1.x - d1x * trim, z: p1.z - d1z * trim }, pout: { x: p1.x + d2x * trim, z: p1.z + d2z * trim }
      });
    }
    var pts = [], cum = [0], cornerS = [0];
    function push(x, z) {
      var last = pts[pts.length - 1];
      var len = last ? Math.hypot(x - last.x, z - last.z) : 0;
      pts.push({ x: x, z: z });
      cum.push(cum[cum.length - 1] + len);
    }
    push(corners[0].pin.x, corners[0].pin.z);
    for (var i2 = 0; i2 < n; i2++) {
      var c = corners[i2];
      // 入弯点 → 出弯点的二次贝塞尔
      for (var t = 1; t <= 8; t++) {
        var u = t / 8, uu = 1 - u;
        var bx = uu * uu * c.pin.x + 2 * uu * u * c.at.x + u * u * c.pout.x;
        var bz = uu * uu * c.pin.z + 2 * uu * u * c.at.z + u * u * c.pout.z;
        push(bx, bz);
      }
      if (i2 < n - 1) {
        push(corners[i2 + 1].pin.x, corners[i2 + 1].pin.z);
        cornerS[i2 + 1] = cum[cum.length - 1];
      } else {
        push(corners[0].pin.x, corners[0].pin.z);
      }
    }
    var route = {
      code: def.code, name: def.name, color: def.color, fare: def.fare, headway: def.headway,
      serviceStart: def.serviceStart, serviceEnd: def.serviceEnd, speed: def.speed, lane: def.lane,
      dwell: def.dwell, capacity: def.capacity, brt: def.brt, def: def,
      samples: pts, cum: cum, total: cum[cum.length - 1], stations: []
    };
    route.stations = def.stops.map(function (s, idx) {
      var at2 = s.at, n2 = def.waypoints.length, i1 = 9 * at2 + 8, i2 = Math.min(9 * at2 + 9, 9 * n2);
      var stS = (cum[i1] + cum[i2]) / 2;
      return { route: route, idx: idx, name: s.name, at: s.at, s: stS, peds: [], slots: [null, null, null, null, null], spawnT: 1 + Math.random() * 3 };
    });
    // 站台位置
    route.stations.forEach(function (st) {
      var q = sampleRoute(route, st.s, ROAD / 2 + 2.7);
      if (inSea(q.x, q.z)) {
        var q2 = sampleRoute(route, st.s, -(ROAD / 2 + 2.7));
        if (!inSea(q2.x, q2.z)) q = q2;
        else { q = sampleRoute(route, st.s, 0); }
      }
      st.px = q.x; st.pz = q.z; st.tx = q.tx; st.tz = q.tz; st.tangentYaw = Math.atan2(q.tx, q.tz);
      st.faceX = q.tz; st.faceZ = -q.tx; st.faceYaw = Math.atan2(q.tz, -q.tx);
      stationList.push(st);
    });
    // 时刻参数
    route.arrOffset = []; route.legDist = []; route.legT = [];
    var tm = 0;
    for (var k = 0; k < route.stations.length; k++) {
      route.arrOffset[k] = tm;
      tm += route.dwell;
      var nk = (k + 1) % route.stations.length;
      var dist = (route.stations[nk].s - route.stations[k].s + route.total) % route.total;
      route.legDist[k] = dist; route.legT[k] = dist / route.speed;
      tm += route.legT[k];
    }
    route.cycle = tm;
    routes.push(route); routeByCode[route.code] = route;
    return route;
  }

  function sampleRoute(route, s, extra) {
    s = ((s % route.total) + route.total) % route.total;
    var cum = route.cum, lo = 0, hi = cum.length - 1;
    while (lo + 1 < hi) { var mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
    var a = route.samples[lo], b = route.samples[Math.min(lo + 1, route.samples.length - 1)];
    var seg = cum[lo + 1] - cum[lo]; var u = seg > 0 ? (s - cum[lo]) / seg : 0;
    var tx = seg > 0 ? (b.x - a.x) / seg : 1, tz = seg > 0 ? (b.z - a.z) / seg : 0;
    var len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
    var off = extra || 0;
    return { x: a.x + (b.x - a.x) * u - tz * off, z: a.z + (b.z - a.z) * u + tx * off, tx: tx, tz: tz, yaw: Math.atan2(tx, tz), s: s };
  }

  /* ---------- 时刻表 ---------- */
  function serviceBounds(route, day) {
    var start = day * 1440 + route.serviceStart;
    var end = day * 1440 + (route.serviceEnd >= route.serviceStart ? route.serviceEnd : route.serviceEnd + 1440);
    return { start: start, end: end };
  }
  function forEachDeparture(route, now, cb) {
    var day = Math.floor(now / 1440);
    for (var d = day - 1; d <= day + 1; d++) {
      var b = serviceBounds(route, d);
      for (var dep = b.start; dep <= b.end + 0.001; dep += route.headway) {
        if (cb(dep) === false) return;
      }
    }
  }
  function nextArrival(route, stationIdx, now) {
    var best = Infinity;
    forEachDeparture(route, now + route.cycle, function (dep) {
      var arr = dep + route.arrOffset[stationIdx];
      if (arr >= now - 0.3 && arr < best) best = arr;
    });
    return best === Infinity ? null : Math.max(0, best - now);
  }
  function phaseInfo(route, phase) {
    phase = ((phase % route.cycle) + route.cycle) % route.cycle;
    var n = route.stations.length;
    for (var k = 0; k < n; k++) {
      var a = route.arrOffset[k], stopEnd = a + route.dwell;
      if (phase < stopEnd) {
        return { state: 'stop', stationIdx: k, stopTime: phase - a, remain: stopEnd - phase, s: route.stations[k].s, legT: 0, legTime: 0 };
      }
      var moveEnd = stopEnd + route.legT[k];
      if (phase < moveEnd) {
        var t = phase - stopEnd;
        return { state: 'moving', stationIdx: (k + 1) % n, from: k, legT: t, legTime: route.legT[k],
          s: (route.stations[k].s + t * route.speed) % route.total };
      }
    }
    return { state: 'stop', stationIdx: 0, stopTime: 0, remain: route.dwell, s: route.stations[0].s, legT: 0, legTime: 0 };
  }

  /* ---------- 视觉：站牌、候车亭、线路牌 ---------- */
  var labelCache = {};
  function makeLabelTexture(text, bg, fg) {
    var key = text + '|' + bg + '|' + fg;
    if (labelCache[key]) return labelCache[key];
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = bg; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4;
    var r = 22;
    g.beginPath(); g.moveTo(r, 4); g.lineTo(508 - r, 4); g.quadraticCurveTo(508, 4, 508, 4 + r);
    g.lineTo(508, 124 - r); g.quadraticCurveTo(508, 124, 508 - r, 124); g.lineTo(r, 124);
    g.quadraticCurveTo(4, 124, 4, 124 - r); g.lineTo(4, 4 + r); g.quadraticCurveTo(4, 4, r, 4); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = fg; g.font = 'bold 62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 68);
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 4; labelCache[key] = tex; return tex;
  }
  function makeLabelSprite(text, bg, fg, w, h) {
    var mat = new T.SpriteMaterial({ map: makeLabelTexture(text, bg, fg), transparent: true, depthWrite: false });
    var spr = new T.Sprite(mat); spr.scale.set(w || 4.2, h || 1.05, 1); return spr;
  }
  var stationBuilt = false;
  function buildStations() {
    if (stationBuilt) return; stationBuilt = true;
    var concrete = new T.MeshStandardMaterial({ color: 0x1d2a3e, roughness: 0.82, metalness: 0.18 });
    var glass = new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.14, side: T.DoubleSide, depthWrite: false });
    var dark = new T.MeshStandardMaterial({ color: 0x0b1424, roughness: 0.5, metalness: 0.5 });
    stationList.forEach(function (st) {
      var g = new T.Group(); g.position.set(st.px, 0, st.pz); g.rotation.y = st.tangentYaw;
      var slab = new T.Mesh(new T.BoxGeometry(2.3, 0.08, 6.6), concrete); slab.position.set(0, 0.08, 0); slab.receiveShadow = true; g.add(slab);
      var edge = new T.Mesh(new T.BoxGeometry(0.09, 0.03, 6.4), new T.MeshBasicMaterial({ color: st.route.color })); edge.position.set(1.12, 0.13, 0); g.add(edge);
      // 候车亭（靠路外侧）
      var roof = new T.Mesh(new T.BoxGeometry(2.0, 0.08, 4.6), dark); roof.position.set(-0.35, 2.6, 0); g.add(roof);
      for (var pz = -1; pz <= 1; pz += 2) {
        var post = new T.Mesh(new T.BoxGeometry(0.09, 2.5, 0.09), dark); post.position.set(-1.05, 1.32, pz * 2.0); g.add(post);
      }
      var back = new T.Mesh(new T.BoxGeometry(0.05, 1.4, 4.2), glass); back.position.set(-1.05, 1.5, 0); g.add(back);
      var bench = new T.Mesh(new T.BoxGeometry(0.5, 0.08, 2.4), concrete); bench.position.set(-0.55, 0.56, 0); g.add(bench);
      var signPost = new T.Mesh(new T.BoxGeometry(0.07, 2.9, 0.07), dark); signPost.position.set(0.6, 1.52, -2.9); g.add(signPost);
      var spr = makeLabelSprite(st.route.code + ' ' + st.name, 'rgba(5,13,24,0.88)', colorCss(st.route.color), 4.3, 1.08);
      spr.position.set(0, 3.30, 0); g.add(spr);
      var poleSpr = makeLabelSprite(st.route.code, colorCss(st.route.color), '#041018', 1.0, 0.5);
      poleSpr.position.set(0.6, 2.65, -2.9); g.add(poleSpr);
      scene.add(g);
      st.group = g;
    });
  }

  /* ---------- 候车人 ---------- */
  function removePedNow(p) {
    if (!p || p.gone) return;
    p.gone = true;
    scene.remove(p.group);
    var si = shootables.indexOf(p.group); if (si >= 0) shootables.splice(si, 1);
    var pi = peds.indexOf(p); if (pi >= 0) peds.splice(pi, 1);
    if (p.station) {
      var qi = p.station.peds.indexOf(p); if (qi >= 0) p.station.peds.splice(qi, 1);
      if (p.slot !== undefined) p.station.slots[p.slot] = null;
    }
  }
  function onPedRemoved(p) {
    if (!p) return;
    if (p.station) {
      var qi = p.station.peds.indexOf(p); if (qi >= 0) p.station.peds.splice(qi, 1);
      if (p.slot !== undefined) p.station.slots[p.slot] = null;
    }
  }
  function spawnWaiter(st) {
    if (st.peds.length >= 5 || peds.length >= 52) return null;
    var slot = -1;
    for (var s = 0; s < 5; s++) { if (!st.slots[s]) { slot = s; break; } }
    if (slot < 0) return null;
    var off = -1.6 + slot * 0.8;
    var px = st.px + st.tx * off + st.faceX * 0.2, pz = st.pz + st.tz * off + st.faceZ * 0.2;
    var h = makeHuman({ top: pedTops[randInt(0, pedTops.length - 1)], pants: 0x1a2030, skin: [0xd8a37c, 0xb9825a, 0xf0c39b][randInt(0, 2)], visor: NEON[randInt(0, 5)] });
    h.group.position.set(px, GROUND_Y + 0.02, pz);
    h.group.rotation.y = st.faceYaw;
    scene.add(h.group);
    var p = {
      kind: 'ped', group: h.group, human: h, pos: new T.Vector3(px, GROUND_Y + 0.16, pz),
      home: { x: px, z: pz }, blockX: 0, blockZ: 0, yaw: st.faceYaw, dir: st.faceYaw, t: 1, flee: 0,
      dead: false, deadT: 0, speed: 0, cross: null, crossT: 99, mode: 'bus_wait',
      station: st, slot: slot, waitT: rand(0, 6), boardBus: null, boardT: 0
    };
    h.group.userData.entity = { kind: 'ped', ref: p };
    peds.push(p); shootables.push(h.group); st.peds.push(p); st.slots[slot] = p;
    return p;
  }
  function spawnAlighter(st) {
    if (peds.length >= 62) return null;
    var before = peds.length; spawnPed(); if (peds.length === before) return null;
    var p = peds[peds.length - 1];
    var px = st.px + st.faceX * (1.2 + Math.random()) + st.tx * rand(-1.6, 1.6);
    var pz = st.pz + st.faceZ * (1.2 + Math.random()) + st.tz * rand(-1.6, 1.6);
    var res = resolveCircle(px, pz, 0.5);
    p.mode = 'walk'; p.home = { x: res.x, z: res.z }; p.cross = null; p.crossT = rand(2, 6); p.flee = 0; p.t = rand(1, 2);
    p.yaw = p.dir = rand(0, TAU);
    p.pos.set(res.x, GROUND_Y, res.z); p.group.position.set(res.x, GROUND_Y, res.z); p.group.rotation.set(0, p.yaw, 0);
    var bx = 0, bz = 0, bd = 1e9;
    for (var i = 0; i < BLOCKS.length; i++) {
      var ddx = BLOCKS[i] - res.x, ddz = BLOCKS[i] - res.z;
      if (ddx * ddx < bd) { bd = ddx * ddx; bx = BLOCKS[i]; }
    }
    bd = 1e9;
    for (var j = 0; j < BLOCKS.length; j++) {
      var dz2 = BLOCKS[j] - res.z; if (dz2 * dz2 < bd) { bd = dz2 * dz2; bz = BLOCKS[j]; }
    }
    p.blockX = bx; p.blockZ = bz;
    return p;
  }
  function updateWaitingPed(p, dt, playing) {
    if (p.mode === 'boarding') {
      p.boardT += dt;
      var b = p.boardBus;
      if (!b || !b.c) { p.mode = 'bus_wait'; p.boardBus = null; return; }
      var c = b.c;
      var rx = -Math.cos(c.yaw), rz = Math.sin(c.yaw);
      var doorX = c.x + rx * (c.spec.width / 2 + 0.9), doorZ = c.z + rz * (c.spec.width / 2 + 0.9);
      var dx = doorX - p.pos.x, dz = doorZ - p.pos.z, dd = Math.hypot(dx, dz);
      p.yaw = Math.atan2(dx, dz); p.dir = p.yaw;
      if (dd > 0.2) {
        var step = Math.min(dd, 4.2 * dt);
        p.pos.x += dx / dd * step; p.pos.z += dz / dd * step;
      }
      if (p.pos.y > GROUND_Y) p.pos.y = Math.max(GROUND_Y, p.pos.y - dt * 1.6);
      p.group.position.copy(p.pos); p.group.rotation.y = p.yaw;
      animHuman(p.human, true, dt, 7.5);
      if (dd < 0.55 || p.boardT > 1.6) {
        b.occ = Math.min(b.route.capacity, (b.occ || 0) + 1);
        floatFare(c.x, 2.6, c.z, '+$' + (b.route.fare % 1 === 0 ? b.route.fare : b.route.fare.toFixed(1)), colorCss(b.route.color));
        removePedNow(p);
      }
      return;
    }
    if (p.mode !== 'bus_wait') return;
    if (!playing) return;
    var st = p.station; if (!st) return;
    p.waitT += dt;
    var off = -1.6 + p.slot * 0.8;
    var sx = st.px + st.tx * off + st.faceX * 0.2, sz = st.pz + st.tz * off + st.faceZ * 0.2;
    var ddx = sx - p.pos.x, ddz = sz - p.pos.z, d2 = Math.hypot(ddx, ddz);
    var moving = false;
    if (d2 > 0.08) {
      var stp = Math.min(d2, 1.3 * dt); p.pos.x += ddx / d2 * stp; p.pos.z += ddz / d2 * stp; moving = true;
    }
    p.pos.y = GROUND_Y + 0.02;
    p.yaw = angLerp(p.yaw, st.faceYaw, 1 - Math.exp(-8 * dt));
    p.group.position.set(p.pos.x, p.pos.y, p.pos.z); p.group.rotation.y = p.yaw;
    animHuman(p.human, moving, dt, 5.5);
    if (!moving) {
      p.human.armR.rotation.x = -1.05 + Math.sin(performance.now() * 0.0021 + p.slot) * 0.06;
      p.human.elbowR.rotation.x = -0.95;
      p.human.armL.rotation.x = 0.05;
    }
  }

  /* ---------- 公交实体 ---------- */
  function makeBus(route, dep) {
    var b = {
      key: route.code + '@' + dep.toFixed(3), route: route, dep: dep, extraDwell: 0,
      occ: Math.floor(Math.random() * Math.min(10, route.capacity * 0.3)),
      c: null, info: null, doorsOpen: false, lastStop: -1, boardCool: 1.0, gone: false, keep: false
    };
    return b;
  }
  function makeBusCar(b) {
    var p = sampleRoute(b.route, b.info.s, b.route.lane);
    var c = createCar(p.x, p.z, p.yaw, b.route.color, '公交 ' + b.route.code + ' · ' + b.route.name, 'bus', 'bus');
    c.isBus = true; c.__transitBus = b; c.ai = null; c.mode = 'bus';
    c.speed = b.info.state === 'moving' ? b.route.speed : 0; c.vx = 0; c.vz = 0;
    c.fuel = 0; c.fuelMax = 0; c.fuelType = 'human'; c.health = 100; c.damage = { engine: 0, tires: 0, trans: 0 };
    var badge = makeLabelSprite(b.route.code + ' ' + b.route.name, colorCss(b.route.color), '#041018', 4.0, 1.0);
    badge.position.set(0, 3.35, 0.2); c.group.add(badge);
    b.c = c; b.badge = badge;
    return c;
  }
  function despawnMesh(b) {
    if (!b.c) return;
    var c = b.c;
    if (player.inCar === c) return;
    scene.remove(c.group);
    var si = shootables.indexOf(c.group); if (si >= 0) shootables.splice(si, 1);
    var ci = cars.indexOf(c); if (ci >= 0) cars.splice(ci, 1);
    b.c = null; b.badge = null;
  }
  function visibleBusCount(route) {
    var n = 0;
    for (var k in active) { var b = active[k]; if (b.c && !b.gone && b.route === route) n++; }
    return n;
  }
  function reconcile(now) {
    var alive = {};
    routes.forEach(function (route) {
      forEachDeparture(route, now, function (dep) {
        if (now >= dep - 0.01 && now < dep + route.cycle) {
          var key = route.code + '@' + dep.toFixed(3);
          alive[key] = true;
          if (!active[key]) active[key] = makeBus(route, dep);
        }
      });
    });
    for (var key in active) {
      if (alive[key]) continue;
      var b = active[key];
      if (b === (player.busRide && player.busRide.bus)) continue;
      if (b === (player.busDrive && player.busDrive.bus)) continue;
      if (b.c && player.inCar === b.c) continue;
      if (b.c) despawnMesh(b);
      delete active[key];
    }
  }
  function stoppedBusAt(st) {
    for (var k in active) {
      var b = active[k];
      if (!b.c || !b.info || b.route !== st.route) continue;
      if (b.info.state !== 'stop') continue;
      if (b.route.stations[b.info.stationIdx] !== st) continue;
      if (Math.hypot(b.c.x - st.px, b.c.z - st.pz) < 26) return b;
    }
    return null;
  }
  function nearestTransitBus(r) {
    var pp = playerPos(), best = null, bd = r * r;
    for (var k in active) {
      var b = active[k]; if (!b.c) continue;
      var d = dist2(b.c.x, b.c.z, pp.x, pp.z); if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function nearestStation(r) {
    var pp = playerPos(), best = null, bd = r * r;
    for (var i = 0; i < stationList.length; i++) {
      var st = stationList[i];
      var d = dist2(st.px, st.pz, pp.x, pp.z);
      if (d < bd) { bd = d; best = st; }
    }
    return best;
  }

  /* ---------- 乘坐 / 司机 / 劫持 ---------- */
  function etaLabel(st) { var e = nextArrival(st.route, st.idx, gameMinutes); return e === null ? '—' : (Math.ceil(e) + ' 分钟'); }
  function boardBus(b, evade) {
    if (!b || !b.c || !b.info || b.info.state !== 'stop') { toast('公交车还没停稳', 1500); return false; }
    if (player.inCar) return false;
    var route = b.route;
    if (!evade) {
      if (player.money < route.fare) { toast('现金不足 · 按 H 可以逃票', 1800); return false; }
      player.money -= route.fare; updateHud();
    } else {
      if (Math.random() < 0.35) { addWanted(1, true); toast('司机发现你逃票，记下了你的样子 · 通缉 +1', 2200); }
      else toast('你混上了车，没买票', 1600);
    }
    player.busRide = { bus: b, route: route, boardedAt: gameMinutes, bell: false, paid: !evade };
    player.busWait = null;
    player.inCar = b.c; b.c.mode = 'bus';
    b.occ = Math.min(route.capacity, (b.occ || 0) + 1);
    b.extraDwell += 0.7;
    playerObj.group.visible = false;
    player.vx = player.vz = 0;
    input.keys = {}; input.joy.x = 0; input.joy.y = 0; input.firing = false; input.aimTouch = false; input.sprintTouch = false;
    if (typeof sfxEnter === 'function') sfxEnter();
    var nextSt = route.stations[b.info.stationIdx];
    toast('已上车 · ' + route.code + ' ' + route.name + ' · ' + (b.info.state === 'stop' ? '当前站 ' : '下一站 ') + nextSt.name, 2200);
    syncBody(); updateHud(); return true;
  }
  function alightBus() {
    var ride = player.busRide; if (!ride) return false;
    var b = ride.bus, c = b.c;
    if (!c || !b.info || b.info.state !== 'stop') { toast('车辆行驶中 · 到站停稳后再下车（H 拉铃）', 2000); return false; }
    var st = b.route.stations[b.info.stationIdx];
    var ix = st.px + st.faceX * 1.1 + st.tx * 0.3, iz = st.pz + st.faceZ * 1.1 + st.tz * 0.3;
    var chosen = resolveCircle(ix, iz, 0.6);
    player.pos.set(chosen.x, GROUND_Y, chosen.z);
    player.vx = player.vz = 0; player.vy = 0; player.onGround = true; player.yaw = st.faceYaw;
    playerObj.group.visible = true; playerObj.group.position.copy(player.pos); playerObj.group.rotation.y = player.yaw;
    player.inCar = null; player.busRide = null;
    b.occ = Math.max(0, (b.occ || 1) - 1);
    if (typeof sfxClick === 'function') sfxClick();
    syncBody(); updateHud(); toast('已下车 · ' + st.name, 1800); return true;
  }
  function ringBell() {
    var r = player.busRide; if (!r) return false;
    r.bell = true;
    if (typeof sfxTone === 'function') { sfxTone(1320, 0.16, 'sine', 0.16); sfxTone(990, 0.2, 'sine', 0.13); }
    toast('叮——已按铃，到站停车', 1600); return true;
  }
  function scatterFleeing(bus, count) {
    for (var i = 0; i < count; i++) {
      if (peds.length >= 64) break;
      var before = peds.length; spawnPed(); if (peds.length === before) break;
      var p = peds[peds.length - 1];
      var a = Math.random() * TAU, rr = 2.5 + Math.random() * 3;
      var px = bus.c.x + Math.sin(a) * rr, pz = bus.c.z + Math.cos(a) * rr;
      var res = resolveCircle(px, pz, 0.5);
      p.mode = 'walk'; p.flee = 6 + Math.random() * 2; p.dead = false; p.cross = null;
      p.home = { x: res.x, z: res.z }; p.pos.set(res.x, GROUND_Y, res.z);
      p.yaw = p.dir = Math.atan2(-Math.sin(a), -Math.cos(a));
      p.group.position.set(res.x, GROUND_Y, res.z); p.group.rotation.set(0, p.yaw, 0);
    }
  }
  function hijack() {
    if (state !== 'playing') return false;
    var bus = null;
    if (player.busRide) bus = player.busRide.bus;
    else if (player.busDrive) { toast('你已经在驾驶这辆车了', 1400); return false; }
    else if (!player.inCar) {
      var st = nearestStation(9);
      if (st) bus = stoppedBusAt(st);
      if (!bus) bus = nearestTransitBus(11);
    }
    if (!bus || !bus.c) { toast('附近没有可劫持的公交车', 1500); return false; }
    var c = bus.c, route = bus.route;
    if (player.busRide) { player.busRide = null; }
    player.busWait = null;
    c.mode = 'player'; c.ai = null; c.speed = 0; c.vx = c.vz = 0; c.steer = 0; c.roll = 0; c.pitch = 0; c.hitCd = 0;
    player.inCar = c;
    playerObj.group.visible = false;
    player.vx = player.vz = 0;
    input.keys = {}; input.joy.x = 0; input.joy.y = 0; input.firing = false; input.aimTouch = false; input.sprintTouch = false;
    bus.doorsOpen = false; bus.boardCool = 999; bus.keep = true;
    var n = Math.min(bus.occ || 0, 5); bus.occ = 0;
    scatterFleeing(bus, n);
    // 找线路上最近的站
    var s = nearestS(route, c.x, c.z); bus.driveS = s;
    var bestIdx = 0, bestD = 1e9;
    for (var i = 0; i < route.stations.length; i++) {
      var d = ((route.stations[i].s - s + route.total) % route.total);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    player.busDrive = { bus: bus, nextStopIdx: bestIdx, doorsOpen: false, scoreSum: 0, stops: 0, lastScore: 0,
      arrived: false, expectedArrival: gameMinutes + Math.max(12, bestD / (route.speed * 0.9) + 8), distToStop: bestD };
    addWanted(3, true);
    TRAFFIC.addHazard(c.x, c.z, 18, 8, 30);
    if (typeof sfxTone === 'function') { sfxTone(90, 0.42, 'sawtooth', 0.22, 55); sfxCrash(); }
    toast('劫持公交！乘客惊慌逃离 · 通缉 +3', 2600);
    syncBody(); updateHud();
    return true;
  }
  function closeDoors(advance) {
    var d = player.busDrive; if (!d) return;
    var c = player.inCar, route = d.bus.route;
    d.doorsOpen = false; d.bus.doorsOpen = false;
    if (advance) {
      d.nextStopIdx = (d.nextStopIdx + 1) % route.stations.length;
      var q = sampleRoute(route, route.stations[d.nextStopIdx].s);
      var dist = c ? Math.hypot(c.x - q.x, c.z - q.z) : 0;
      d.expectedArrival = gameMinutes + Math.max(9, dist / (route.speed * 0.85) + 6);
      d.arrived = false;
    }
  }
  function toggleDoors() {
    var d = player.busDrive; if (!d) return false;
    var c = player.inCar, route = d.bus.route;
    if (d.doorsOpen) {
      closeDoors(true);
      toast('车门已关 · 开往 ' + route.stations[d.nextStopIdx].name, 1700);
      if (typeof sfxClick === 'function') sfxClick();
      updateHud(); return true;
    }
    if (!d.arrived) { toast('需在站台停稳后再开门', 1600); return true; }
    var st = route.stations[d.nextStopIdx];
    d.doorsOpen = true; d.bus.doorsOpen = true;
    var dev = Math.abs(gameMinutes - d.expectedArrival);
    var score = dev <= 10 ? 100 : (dev <= 25 ? 65 : 25);
    d.lastScore = score; d.scoreSum += score; d.stops++;
    var boarded = 0;
    for (var i = st.peds.length - 1; i >= 0 && boarded < 2; i--) {
      var p = st.peds[i]; if (p.dead || p.mode !== 'bus_wait') continue;
      removePedNow(p); boarded++;
    }
    if (boarded > 0) {
      player.money += boarded * route.fare;
      floatFare(c.x, 2.7, c.z, '+$' + (boarded * route.fare), colorCss(route.color));
      d.bus.occ = Math.min(route.capacity, (d.bus.occ || 0) + boarded);
    }
    for (var a = 0; a < 2; a++) if (Math.random() < 0.7) spawnAlighter(st);
    toast('开门 · ' + st.name + ' · 准点评分 ' + score + ' 分 · 均分 ' + Math.round(d.scoreSum / d.stops), 2400);
    if (typeof sfxTone === 'function') { sfxTone(660, 0.12, 'sine', 0.12); }
    updateHud(); return true;
  }
  function nearestS(route, x, z) {
    var best = 0, bd = 1e18, step = Math.max(1, Math.floor(route.samples.length / 120));
    for (var i = 0; i < route.samples.length; i += step) {
      var q = route.samples[i], d = dist2(q.x, q.z, x, z);
      if (d < bd) { bd = d; best = route.cum[i]; }
    }
    return best;
  }
  function updateBusDrive(dt) {
    var d = player.busDrive; if (!d) return;
    var c = player.inCar; if (!c || c !== d.bus.c) { player.busDrive = null; return; }
    var route = d.bus.route;
    if (route.brt && typeof TRAFFIC.requestPriority === 'function') {
      var sig = TRAFFIC.signalAheadForCar(c);
      if (sig && sig.sig && sig.state === 'green' && sig.left > 0.5 && sig.left < 3.2 && sig.ahead < 55) {
        var axis = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)) ? 'ew' : 'ns';
        TRAFFIC.requestPriority(sig.node, axis, trafficClock);
      }
    }
    var st = route.stations[d.nextStopIdx];
    var q = sampleRoute(route, st.s);
    var dist = Math.hypot(c.x - q.x, c.z - q.z);
    d.distToStop = dist;
    if (d.doorsOpen) {
      if (Math.abs(c.speed) > 2.6) {
        closeDoors(true); toast('车速过快，车门自动关闭', 1500);
      } else {
        d.arrived = dist < 22 && Math.abs(c.speed) < 2.4;
      }
    } else {
      d.arrived = dist < 15 && Math.abs(c.speed) < 2.2;
    }
  }
  function onPlayerExitVehicle(c) {
    if (player.busRide && player.busRide.bus && player.busRide.bus.c === c) player.busRide = null;
    if (player.busDrive && player.busDrive.bus && player.busDrive.bus.c === c) {
      var b = player.busDrive.bus;
      player.busDrive = null;
      b.keep = false; b.doorsOpen = false;
      if (active[b.key] === b) delete active[b.key];
      if (c.isBus) c.__transitBus = null;
    }
  }

  /* ---------- 交通事件钩子 ---------- */
  function onBusAttacked(c, dmg) {
    if (!c || !c.isBus) return;
    if (c.__busAttackedToast) return;
    c.__busAttackedToast = true;
    addWanted(4, true);
    TRAFFIC.addHazard(c.x, c.z, 18, 8, 30);
    toast('袭击公交车！满车目击者报警 · 通缉 +4', 2400);
  }
  function onBusWrecked(c) {
    if (!c || !c.isBus) return;
    var b = c.__transitBus;
    if (b) { b.occ = 0; b.doorsOpen = false; b.gone = true; b.keep = false; c.__transitBus = null; }
    if (!c.__busWreckedToast) {
      c.__busWreckedToast = true;
      toast('银镜快讯：公交车遭破坏，区域舆论哗然 · 声望下降', 2800);
      addWanted(1, true);
    }
  }

  /* ---------- 每帧更新 ---------- */
  function updateWorld(dt, playing) {
    if (!built) init();
    if (!playing && state !== 'playing') return;
    recT += dt;
    if (recT > 0.35) { recT = 0; reconcile(gameMinutes); }
    var pp = playerPos();
    // 站台候车人
    for (var si = 0; si < stationList.length; si++) {
      var st = stationList[si];
      var sd = Math.hypot(st.px - pp.x, st.pz - pp.z);
      if (sd > 150) {
        if (st.peds.length) {
          var copy = st.peds.slice();
          for (var ci = 0; ci < copy.length; ci++) {
            var cp = copy[ci];
            if (cp && !cp.dead && (cp.mode === 'bus_wait' || cp.mode === 'boarding')) removePedNow(cp);
          }
        }
        continue;
      }
      if (state === 'playing') {
        st.spawnT -= dt;
        if (st.spawnT <= 0 && sd < 115 && st.peds.length < 5 && peds.length < 52) {
          spawnWaiter(st); st.spawnT = rand(2.4, 5.5);
        }
      }
    }
    for (var key in active) {
      var b = active[key];
      if (b.gone) continue;
      if (b === (player.busDrive && player.busDrive.bus) && player.inCar === b.c) {
        updateBusDrive(dt);
        continue;
      }
      var wasStop = b.info && b.info.state === 'stop';
      b.extraDwell = Math.max(0, b.extraDwell - dt * (wasStop ? 1.0 : 0.45));
      var info = phaseInfo(b.route, gameMinutes - b.dep - b.extraDwell);
      if (info.state === 'moving' && b.c && !(player.busDrive && player.busDrive.bus === b)) {
        var busy = false, bc = b.c, bfx = Math.sin(bc.yaw), bfz = Math.cos(bc.yaw);
        // 红灯 / 前车占道时原地等待，不穿模也不闯灯
        var bsig = TRAFFIC.signalAheadForCar({ x: bc.x, z: bc.z, yaw: bc.yaw });
        if (bsig && bsig.sig && bsig.ahead < 12 && (bsig.state === 'red' || (bsig.state === 'yellow' && bsig.left < 1.6))) busy = true;
        if (!busy) {
          for (var bi2 = 0; bi2 < cars.length; bi2++) {
            var oc = cars[bi2]; if (oc === bc || oc.mode === 'wreck') continue;
            var odx = oc.x - bc.x, odz = oc.z - bc.z;
            var oa = odx * bfx + odz * bfz, os = Math.abs(odx * -bfz + odz * bfx);
            if (oa > 0.5 && oa < 11 && os < 2.8) { busy = true; break; }
          }
        }
        if (busy) {
          b.extraDwell += dt;
          info = phaseInfo(b.route, gameMinutes - b.dep - b.extraDwell);
        }
      }
      b.info = info;
      var inUse = (player.busRide && player.busRide.bus === b) || (!!player.inCar && player.inCar === b.c);
      if (!b.c) {
        if (state !== 'playing' || inUse) continue;
        var qv = sampleRoute(b.route, info.s, b.route.lane);
        var dv = Math.hypot(qv.x - pp.x, qv.z - pp.z);
        if (dv < 175) {
          var canMake = visibleBusCount(b.route) < 4;
          if (!canMake) {
            // 优先让离玩家最近的公交实体化：替换掉同线最远的一辆
            var far = null, fd = 0;
            for (var vk in active) {
              var ob = active[vk];
              if (!ob.c || ob.route !== b.route || ob === b || player.inCar === ob.c) continue;
              var od = dist2(ob.c.x, ob.c.z, pp.x, pp.z);
              if (od > fd) { fd = od; far = ob; }
            }
            if (far && dv * dv < fd - 225) { despawnMesh(far); canMake = true; }
          }
          if (canMake) { makeBusCar(b); }
        }
      }
      if (!b.c) continue;
      var c = b.c;
      if (!(player.busDrive && player.busDrive.bus === b)) {
        var p = sampleRoute(b.route, info.s, b.route.lane);
        c.x = p.x; c.z = p.z; c.yaw = p.yaw;
        c.speed = info.state === 'moving' ? b.route.speed : 0;
        c.vx = 0; c.vz = 0; c.braking = info.state === 'stop'; c.steer = 0; c.roll = 0; c.pitch = 0;
        b.doorsOpen = info.state === 'stop' && info.stopTime > 0.8 && info.remain > 0.9;
      }
      if (info.state === 'stop') {
        var station = b.route.stations[info.stationIdx];
        if (b.lastStop !== info.stationIdx) {
          b.lastStop = info.stationIdx; b.boardCool = 0.7;
          if (b.occ > 0 && Math.hypot(station.px - pp.x, station.pz - pp.z) < 115) {
            var na = Math.min(b.occ, 1 + Math.floor(Math.random() * Math.min(3, b.occ)));
            b.occ -= na;
            for (var ai2 = 0; ai2 < Math.min(na, 2); ai2++) spawnAlighter(station);
          }
        }
        if (b.boardCool > 0) b.boardCool -= dt;
        if (b.doorsOpen && b.boardCool <= 0 && b.occ < b.route.capacity && peds.length < 58) {
          var cand = null, candIdx = -1;
          for (var wi = 0; wi < station.peds.length; wi++) {
            var wp = station.peds[wi];
            if (wp && !wp.dead && wp.mode === 'bus_wait') { cand = wp; candIdx = wi; break; }
          }
          if (cand) {
            station.peds.splice(candIdx, 1);
            if (cand.slot !== undefined) station.slots[cand.slot] = null;
            cand.mode = 'boarding'; cand.boardBus = b; cand.boardT = 0;
            b.boardCool = 1.25; b.extraDwell += 1.25;
          }
        }
      } else {
        b.lastStop = -1;
      }
      if (!inUse && state === 'playing' && Math.hypot(c.x - pp.x, c.z - pp.z) > 245) {
        despawnMesh(b); continue;
      }
      // 候车自动上车：车停稳即上（无需再点一次）
      if (player.busWait && !player.inCar && state === 'playing' && !player.busRide) {
        var wst = nearestStation(12.5);
        if (wst !== player.busWait) { player.busWait = null; }
        else {
          var wb = stoppedBusAt(wst);
          if (wb && wb.info && wb.info.state === 'stop' && player.money >= wb.route.fare) boardBus(wb, false);
        }
      }
      // BRT 信号优先
      if (b.route.brt && info.state === 'moving' && typeof TRAFFIC.requestPriority === 'function' && b.c) {
        var sig = TRAFFIC.signalAheadForCar({ x: c.x, z: c.z, yaw: c.yaw });
        if (sig && sig.sig && sig.state === 'green' && sig.left > 0.4 && sig.left < 3.2 && sig.ahead < 60) {
          var axis = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)) ? 'ew' : 'ns';
          TRAFFIC.requestPriority(sig.node, axis, trafficClock);
        }
      }
    }
  }

  /* ---------- 交互与 UI ---------- */
  function promptText() {
    if (state !== 'playing') return '';
    var touch = typeof isTouch === 'function' && isTouch();
    var key = touch ? '主按钮' : 'F / E';
    if (player.busRide) {
      var r = player.busRide, b = r.bus;
      if (!b.info) return '';
      if (b.info.state === 'stop') return (touch ? '按「下车」' : '按 F / E') + ' 下车 · ' + b.route.stations[b.info.stationIdx].name;
      return '下一站 · ' + b.route.stations[b.info.stationIdx].name;
    }
    if (player.busDrive) {
      var d = player.busDrive;
      if (d.doorsOpen) return '车门已开 · 按 ' + key + ' 关门 · H 离开';
      if (d.arrived) return '已到 ' + d.bus.route.stations[d.nextStopIdx].name + ' · 按 ' + key + ' 开门';
      return '公交司机 · 下一站 ' + d.bus.route.stations[d.nextStopIdx].name + ' · 停稳后开门';
    }
    if (player.inCar) return '';
    var st = nearestStation(12.5);
    if (st) {
      var bus = stoppedBusAt(st);
      if (bus) return (touch ? '按「上车」' : '按 F / E') + ' 上公交 · ' + st.route.code + ' ' + st.name + '（$' + st.route.fare + '）';
      return (touch ? '按「候车」' : '按 F / E') + ' 候车 · ' + st.route.code + ' 下一班 ' + etaLabel(st);
    }
    var nb = nearestTransitBus(11);
    if (nb) return (touch ? '点面板「劫持」' : '按 J') + ' 劫持公交 · ' + nb.route.code;
    return '';
  }
  function handleInteract() {
    if (state !== 'playing') return false;
    if (player.busRide) { alightBus(); return true; }
    if (player.busDrive) { toggleDoors(); return true; }
    if (player.inCar) return false;
    var st = nearestStation(12.5);
    if (st) {
      var b = stoppedBusAt(st);
      if (b) { boardBus(b, false); return true; }
      if (player.busWait === st) { player.busWait = null; toast('已取消候车', 1300); }
      else { player.busWait = st; toast('候车：' + st.route.code + ' ' + st.name + ' · 下一班约 ' + etaLabel(st), 2000); }
      updateHud();
      return true;
    }
    var nb = nearestTransitBus(11);
    if (nb) { toast('按 J 可以劫持这辆公交', 1600); return true; }
    return false;
  }
  function handleAlt() {
    if (state !== 'playing') return false;
    if (player.busRide) { ringBell(); return true; }
    if (player.busDrive) {
      toast('已离开驾驶座', 1400);
      exitCar(); return true;
    }
    if (!player.inCar) {
      var st = nearestStation(12.5);
      if (st) {
        var b = stoppedBusAt(st);
        if (b) { boardBus(b, true); return true; }
      }
    }
    if (player.inCar) { input.hornEdge = true; return true; }
    return false;
  }
  function ensureUi() {
    if (uiReady) return; uiReady = true;
    var ids = ['bus-panel','bus-line-badge','bus-panel-title','bus-panel-fare','bus-panel-body','bus-panel-hint','bus-btn-main','bus-btn-alt','bus-btn-hijack','speedo-extra'];
    ids.forEach(function (id) { uiEls[id] = document.getElementById(id); });
    if (uiEls['bus-btn-main']) uiEls['bus-btn-main'].addEventListener('click', function (e) { e.preventDefault(); handleInteract(); });
    if (uiEls['bus-btn-alt']) uiEls['bus-btn-alt'].addEventListener('click', function (e) { e.preventDefault(); handleAlt(); });
    if (uiEls['bus-btn-hijack']) uiEls['bus-btn-hijack'].addEventListener('click', function (e) { e.preventDefault(); hijack(); });
  }
  function updateUi() {
    ensureUi();
    if (!uiEls['bus-panel']) return;
    var panel = uiEls['bus-panel'];
    var show = state === 'playing' || state === 'paused';
    var mode = 'none', st = null, bus = null, d = null, ride = null;
    if (player.busDrive) { mode = 'drive'; d = player.busDrive; bus = d.bus; }
    else if (player.busRide) { mode = 'ride'; ride = player.busRide; bus = ride.bus; }
    else if (!player.inCar) {
      st = nearestStation(12.5);
      if (st) {
        mode = 'stop';
        var sb = stoppedBusAt(st); if (sb) bus = sb;
      } else {
        var nb = nearestTransitBus(11);
        if (nb) { mode = 'near'; bus = nb; }
      }
    }
    if (mode === 'none' || (!bus && !st)) { panel.classList.remove('show'); }
    else {
      panel.classList.add('show');
      var route = (bus && bus.route) || (st && st.route);
      uiEls['bus-line-badge'].textContent = route.code;
      uiEls['bus-line-badge'].style.background = colorCss(route.color);
      uiEls['bus-panel-title'].textContent = route.name + (route.brt ? ' · BRT' : '');
      uiEls['bus-panel-fare'].textContent = '$' + route.fare;
      var body = '', hint = '', main = '上车', alt = '', hij = '';
      if (mode === 'drive') {
        var r = d.bus.route, stn = r.stations[d.nextStopIdx];
        body = '下一站：' + stn.name + ' · 距离 ' + Math.round(d.distToStop) + 'm<br>已停靠 ' + d.stops + ' 站 · 均分 ' + (d.stops ? Math.round(d.scoreSum / d.stops) : '—') + (d.stops ? ' · 上次 ' + d.lastScore : '');
        hint = d.doorsOpen ? '车门已开' : (d.arrived ? '已停稳 · 可开门' : '停稳后开门 · 准点有评分');
        main = d.doorsOpen ? '关门' : '开门'; alt = '离开'; hij = '';
      } else if (mode === 'ride') {
        var rb = ride.bus, rr = rb.route;
        if (rb.info && rb.info.state === 'stop') {
          body = '到站：' + rb.route.stations[rb.info.stationIdx].name + ' · 已停稳<br>' + (ride.bell ? '已按铃' : '开门中，可下车');
        } else if (rb.info) {
          body = '下一站：' + rb.route.stations[rb.info.stationIdx].name + '<br>行驶中 · 到站后可下车';
        } else body = '行驶中';
        hint = (ride.paid ? '已付 $' + rr.fare : '未买票') + ' · H 拉铃 · J 劫持';
        main = '下车'; alt = '拉铃'; hij = '劫持';
      } else {
        if (st) {
          var e = etaLabel(st);
          body = '下一班：' + e + ' · 票价 $' + st.route.fare + '<br>' + (st.route.brt ? 'BRT 干线 · 专用道与信号优先' : '社区/夜班线') + (bus ? ' · <b style="color:' + colorCss(st.route.color) + '">车已到站</b>' : '');
          hint = '站台：' + st.name;
          main = bus ? '上车' : (player.busWait === st ? '取消候车' : '候车'); alt = bus ? '逃票' : ''; hij = bus ? '劫持' : '';
        } else if (bus) {
          var ns = null, nd = 1e18, ppx = player.pos.x, ppz = player.pos.z;
          for (var ni = 0; ni < bus.route.stations.length; ni++) {
            var nst = bus.route.stations[ni];
            var ndd = dist2(nst.px, nst.pz, ppx, ppz);
            if (ndd < nd) { nd = ndd; ns = nst; }
          }
          body = '线路 ' + bus.route.code + ' ' + bus.route.name + ' · ' + (ns ? ('最近站 ' + ns.name + ' · 下一班 ' + etaLabel(ns)) : '') + '<br>靠近站台可上车，也可直接劫持';
          hint = '在站台等车，或按 J 劫持';
          main = '看看'; alt = ''; hij = '劫持';
        }
      }
      uiEls['bus-panel-body'].innerHTML = body;
      uiEls['bus-panel-hint'].textContent = hint;
      uiEls['bus-btn-main'].textContent = main; uiEls['bus-btn-main'].style.display = 'inline-block';
      uiEls['bus-btn-alt'].style.display = alt ? 'inline-block' : 'none'; uiEls['bus-btn-alt'].textContent = alt;
      uiEls['bus-btn-hijack'].style.display = hij ? 'inline-block' : 'none'; uiEls['bus-btn-hijack'].textContent = hij;
    }
    // 速度表下方补充：油/电、限速、信号、公交线
    if (uiEls['speedo-extra']) {
      if (player.inCar) {
        var c = player.inCar;
        var limit = '', sigTxt = '', fuelTxt = '';
        if (c.isBus) {
          var rt = null;
          if (player.busRide) rt = player.busRide.route;
          if (player.busDrive) rt = player.busDrive.bus.route;
          fuelTxt = rt ? (rt.code + ' ' + rt.name) : '斯洛亚特巴士';
        } else {
          var inf = typeof nearestRoadInfo === 'function' ? nearestRoadInfo(c.x, c.z) : null;
          limit = inf && inf.onRoad ? ('限速 ' + Math.round(inf.limit * 3.6) + ' km/h') : '';
          if (c.fuelType === 'electric') fuelTxt = '电量 ' + Math.round(c.fuel / (c.fuelMax || 1) * 100) + '%';
          else fuelTxt = '油量 ' + Math.round(c.fuel / (c.fuelMax || 1) * 100) + '%';
          var sg = typeof TRAFFIC.signalAheadForCar === 'function' ? TRAFFIC.signalAheadForCar(c) : null;
          if (sg && sg.sig && sg.ahead < 55) sigTxt = '信号 ' + (sg.state === 'green' ? '绿' : sg.state === 'yellow' ? '黄' : '红') + ' ' + Math.ceil(sg.left) + 's';
        }
        var parts = [];
        if (limit) parts.push(limit); if (sigTxt) parts.push(sigTxt); if (fuelTxt) parts.push(fuelTxt);
        uiEls['speedo-extra'].textContent = parts.join(' · ');
      } else uiEls['speedo-extra'].textContent = '';
    }
    // 触控主按钮文案
    var be = document.getElementById('btn-enter');
    if (be) {
      if (player.busDrive) be.textContent = player.busDrive.doorsOpen ? '关门' : '开门';
      else if (player.busRide) be.textContent = '下车';
      else if (player.inCar) be.textContent = '下车';
      else {
        var stt = nearestStation(12.5);
        be.textContent = stt ? (stoppedBusAt(stt) ? '上公交' : '候车') : '上车';
      }
    }
  }
  function floatFare(x, y, z, text, color) {
    try {
      var v = new T.Vector3(x, y, z).project(camera);
      if (v.z > 1 || v.z < -1) return;
      var el = document.createElement('div'); el.className = 'fare-pop'; el.textContent = text; el.style.color = color || '#9ff';
      el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
      var hud = document.getElementById('hud') || document.body; hud.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1300);
    } catch (e) {}
  }

  function init() {
    if (built) return; built = true;
    routes.length = 0; routeByCode = {}; stationList.length = 0;
    ROUTE_DEFS.forEach(buildRoute);
    buildStations();
    ensureUi();
    reconcile(gameMinutes);
  }

  return {
    init: init, updateWorld: updateWorld, updateWaitingPed: updateWaitingPed,
    onPedRemoved: onPedRemoved, onPlayerExitVehicle: onPlayerExitVehicle,
    onBusAttacked: onBusAttacked, onBusWrecked: onBusWrecked,
    handleInteract: handleInteract, handleAlt: handleAlt, hijack: hijack,
    promptText: promptText, updateUi: updateUi,
    routes: routes, stations: stationList, active: active,
    get playerBusRide() { return player.busRide; },
    etaAt: function (st) { return nextArrival(st.route, st.idx, gameMinutes); }
  };
})();


/* ================= 可进入建筑大堂（每栋楼独立内景，支持第一人称） ================= */
var INTERIORS = (function () {
  var rooms = {}, active = null, roomLight = null, savedView = 2;
  var TILE = 0x1a2434;
  function localOf(b, x, z) { var o = rooms[b.idx]; return { x: x - o.ox, z: z - o.oz }; }
  function makeLabelPlane(text, sub) {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; var g = cv.getContext('2d');
    g.fillStyle = 'rgba(5,12,24,0.92)'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#4de8ff'; g.lineWidth = 3; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#e8fdff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
    g.fillText(text, 256, 56); g.fillStyle = '#7ad9ee'; g.font = '22px sans-serif'; g.fillText(sub || 'LOBBY · 斯洛亚特市', 256, 96);
    var tx = new T.CanvasTexture(cv); tx.anisotropy = 4;
    return new T.Mesh(new T.PlaneGeometry(3.2, 0.8), new T.MeshBasicMaterial({ map: tx, transparent: false }));
  }
  function buildRoomLegacy(b) {
    if (rooms[b.idx]) return rooms[b.idx];
    var ox = 1200 + (b.idx % 16) * 20, oz = 1200 + Math.floor(b.idx / 16) * 20;
    var rw = Math.max(6.4, b.w - 1.0), rd = Math.max(6.4, b.d - 1.0), rh = 3.3;
    var seed = (b.idx + 1) * 9301;
    function rnd() { seed = seed * 9301 + 49297 & 0x7fffffff; return seed / 0x7fffffff; }
    var g = new T.Group(); g.position.set(ox, 0, oz); g.visible = false; scene.add(g);
    var floorCol = [0x30394b, 0x3a3540, 0x2e3e3c, 0x3d3329][b.idx % 4];
    var floorMat = new T.MeshStandardMaterial({ color: floorCol, roughness: 0.55, metalness: 0.18 });
    var wallMat = new T.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.72, metalness: 0.05, side: T.DoubleSide });
    var trimMat = new T.MeshStandardMaterial({ color: 0x151d2b, roughness: 0.45, metalness: 0.5 });
    var accent = NEON[b.idx % NEON.length];
    var floor = new T.Mesh(new T.BoxGeometry(rw, 0.1, rd), floorMat); floor.position.y = 0.06; g.add(floor);
    // 地板拼花
    for (var t = 0; t < 4; t++) { var line = new T.Mesh(new T.BoxGeometry(rw - 0.4, 0.012, 0.035), new T.MeshBasicMaterial({ color: 0x8fa4be })); line.position.set(0, 0.114, -rd / 4 + t * rd / 4); line.material.opacity = 0.22; line.material.transparent = true; g.add(line); }
    var rug = new T.Mesh(new T.PlaneGeometry(rw * 0.42, rd * 0.34), new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.22 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.12, 0.3); g.add(rug);
    // 墙
    var back = new T.Mesh(new T.BoxGeometry(rw, rh, 0.14), wallMat); back.position.set(0, rh / 2, -rd / 2); g.add(back);
    var left = new T.Mesh(new T.BoxGeometry(0.14, rh, rd), wallMat); left.position.set(-rw / 2, rh / 2, 0); g.add(left);
    var right = new T.Mesh(new T.BoxGeometry(0.14, rh, rd), wallMat); right.position.set(rw / 2, rh / 2, 0); g.add(right);
    var doorW = 2.2;
    var fw = (rw - doorW) / 2;
    var frontL = new T.Mesh(new T.BoxGeometry(fw, rh, 0.14), wallMat); frontL.position.set(-(doorW / 2 + fw / 2), rh / 2, rd / 2); g.add(frontL);
    var frontR = new T.Mesh(new T.BoxGeometry(fw, rh, 0.14), wallMat); frontR.position.set(doorW / 2 + fw / 2, rh / 2, rd / 2); g.add(frontR);
    var lintel = new T.Mesh(new T.BoxGeometry(doorW, rh - 2.65, 0.14), wallMat); lintel.position.set(0, 2.65 + (rh - 2.65) / 2, rd / 2); g.add(lintel);
    var ceil = new T.Mesh(new T.BoxGeometry(rw, 0.12, rd), new T.MeshStandardMaterial({ color: 0x252d3c, roughness: 0.85 })); ceil.position.set(0, rh, 0); g.add(ceil);
    // 踢脚线和灯带
    var strip = new T.Mesh(new T.BoxGeometry(rw * 0.8, 0.09, 0.03), new T.MeshBasicMaterial({ color: accent })); strip.position.set(0, 0.24, -rd / 2 + 0.1); g.add(strip);
    var sign = makeLabelPlane(b.name, 'LOBBY · 斯洛亚特市'); sign.position.set(0, 2.35, -rd / 2 + 0.1); g.add(sign);
    // 吊顶灯板
    var lampMat = new T.MeshBasicMaterial({ color: 0xfff3dc });
    for (var li = 0; li < 4; li++) {
      var lp = new T.Mesh(new T.BoxGeometry(1.1, 0.04, 0.26), lampMat);
      lp.position.set((li % 2 === 0 ? -1 : 1) * rw * 0.24, rh - 0.08, (li < 2 ? -1 : 1) * rd * 0.2); g.add(lp);
    }
    // 前台
    var deskW = Math.min(rw * 0.56, 5.0), deskZ = -rd / 2 + 1.45;
    var desk = new T.Mesh(new T.BoxGeometry(deskW, 1.02, 0.6), trimMat); desk.position.set(0, 0.63, deskZ); g.add(desk);
    var deskTop = new T.Mesh(new T.BoxGeometry(deskW + 0.15, 0.08, 0.8), new T.MeshStandardMaterial({ color: 0xd9c7a2, roughness: 0.4, metalness: 0.2 })); deskTop.position.set(0, 1.18, deskZ); g.add(deskTop);
    var dstrip = new T.Mesh(new T.BoxGeometry(deskW * 0.86, 0.06, 0.02), new T.MeshBasicMaterial({ color: accent })); dstrip.position.set(0, 0.75, deskZ + 0.31); g.add(dstrip);
    var monitor = new T.Mesh(new T.BoxGeometry(0.7, 0.42, 0.05), new T.MeshBasicMaterial({ color: 0x62dfff })); monitor.position.set(deskW * 0.18, 1.46, deskZ - 0.08); g.add(monitor);
    var mstand = new T.Mesh(new T.BoxGeometry(0.12, 0.24, 0.1), trimMat); mstand.position.set(deskW * 0.18, 1.3, deskZ - 0.08); g.add(mstand);
    // 沙发区
    var sofaMat = new T.MeshStandardMaterial({ color: 0x2b3f5a, roughness: 0.85 });
    var sx = -rw / 2 + 0.72;
    var sofa = new T.Mesh(new T.BoxGeometry(0.9, 0.42, 2.2), sofaMat); sofa.position.set(sx, 0.36, 0.3); g.add(sofa);
    var sofaBack = new T.Mesh(new T.BoxGeometry(0.2, 0.72, 2.2), sofaMat); sofaBack.position.set(-rw / 2 + 0.35, 0.72, 0.3); g.add(sofaBack);
    var sofaArm1 = new T.Mesh(new T.BoxGeometry(0.9, 0.55, 0.18), sofaMat); sofaArm1.position.set(sx, 0.6, 0.3 - 1.1); g.add(sofaArm1);
    var sofaArm2 = sofaArm1.clone(); sofaArm2.position.z = 0.3 + 1.1; g.add(sofaArm2);
    var table = new T.Mesh(new T.BoxGeometry(0.85, 0.08, 1.15), new T.MeshStandardMaterial({ color: 0x6d5a45, roughness: 0.6 })); table.position.set(sx + 1.45, 0.46, 0.3); g.add(table);
    var tleg = new T.Mesh(new T.BoxGeometry(0.5, 0.36, 0.7), trimMat); tleg.position.set(sx + 1.45, 0.3, 0.3); g.add(tleg);
    // 右侧柜台 / 货架
    var cabX = rw / 2 - 0.45, cabZ = -0.7;
    var cab = new T.Mesh(new T.BoxGeometry(0.78, 2.1, 2.6), trimMat); cab.position.set(cabX, 1.15, cabZ); g.add(cab);
    for (var sc = 0; sc < 4; sc++) {
      var strip2 = new T.Mesh(new T.BoxGeometry(0.03, 0.14, 2.2), new T.MeshBasicMaterial({ color: NEON[(b.idx + sc) % NEON.length] }));
      strip2.position.set(cabX - 0.41, 0.6 + sc * 0.45, cabZ); g.add(strip2);
    }
    // 自动售货机
    var vm = new T.Mesh(new T.BoxGeometry(0.9, 2.0, 1.0), new T.MeshStandardMaterial({ color: 0x16273a, roughness: 0.4, metalness: 0.5 })); vm.position.set(rw / 2 - 0.55, 1.1, rd / 2 - 2.3); g.add(vm);
    var vms = new T.Mesh(new T.BoxGeometry(0.04, 1.35, 0.68), new T.MeshBasicMaterial({ color: 0x71f3ff })); vms.position.set(rw / 2 - 1.01, 1.35, rd / 2 - 2.3); g.add(vms);
    // 电梯门（装饰，不可进）
    var el = new T.Mesh(new T.BoxGeometry(1.7, 2.5, 0.1), new T.MeshStandardMaterial({ color: 0x8e9bb0, roughness: 0.25, metalness: 0.85 })); el.position.set(rw / 2 - 2.0, 1.35, -rd / 2 + 0.1); g.add(el);
    var elsplit = new T.Mesh(new T.BoxGeometry(0.04, 2.5, 0.12), trimMat); elsplit.position.set(rw / 2 - 2.0, 1.35, -rd / 2 + 0.12); g.add(elsplit);
    var elind = new T.Mesh(new T.BoxGeometry(0.4, 0.16, 0.04), new T.MeshBasicMaterial({ color: 0xff7a2f })); elind.position.set(rw / 2 - 2.0, 2.75, -rd / 2 + 0.16); g.add(elind);
    // 绿植
    function plant(px, pz) {
      var pot = new T.Mesh(new T.CylinderGeometry(0.24, 0.18, 0.42, 10), trimMat); pot.position.set(px, 0.34, pz); g.add(pot);
      var leaf = new T.Mesh(new T.SphereGeometry(0.42, 8, 6), new T.MeshStandardMaterial({ color: 0x1f7a52, roughness: 0.85 })); leaf.position.set(px, 0.95, pz); leaf.scale.y = 1.35; g.add(leaf);
    }
    plant(-rw / 2 + 0.65, rd / 2 - 0.8); plant(rw / 2 - 0.65, -rd / 2 + 0.8); plant(rw / 2 - 0.7, rd / 2 - 0.8);
    // 门口地垫 + 出口灯
    var mat = new T.Mesh(new T.BoxGeometry(2.2, 0.02, 1.3), new T.MeshBasicMaterial({ color: 0x242e40 })); mat.position.set(0, 0.12, rd / 2 - 0.8); g.add(mat);
    var exitGlow = new T.Mesh(new T.BoxGeometry(2.25, 0.08, 0.06), new T.MeshBasicMaterial({ color: 0x55ff9a })); exitGlow.position.set(0, 2.66, rd / 2 - 0.08); g.add(exitGlow);
    // 吊灯点光
    if (!roomLight) { roomLight = new T.PointLight(0xffe6c2, 1.2, 20, 1.6); scene.add(roomLight); }
    var blocks = [];
    blocks.push({ x1: -deskW / 2 - 0.1, x2: deskW / 2 + 0.1, z1: deskZ - 0.45, z2: deskZ + 0.45 });
    blocks.push({ x1: -rw / 2, x2: -rw / 2 + 1.25, z1: -0.9, z2: 1.5 });
    blocks.push({ x1: sx + 0.92, x2: sx + 1.98, z1: -0.35, z2: 0.95 });
    blocks.push({ x1: rw / 2 - 0.9, x2: rw / 2, z1: cabZ - 1.4, z2: cabZ + 1.4 });
    blocks.push({ x1: rw / 2 - 1.05, x2: rw / 2, z1: rd / 2 - 2.9, z2: rd / 2 - 1.7 });
    var room = { group: g, ox: ox, oz: oz, rw: rw, rd: rd, rh: rh, blocks: blocks };
    rooms[b.idx] = room;
    return room;
  }
/* ===== v9 主题建筑室内：按楼名主题化的 16 种精细内景，全部带碰撞 ===== */
var THEME_META = [
  { key: 'hq', sub: '金湾集团总部 · CORPORATE HQ', floor: 0x2f3646, wall: 0xd2d9e4, accent: 0x00d9ff, light: 0xdff2ff },
  { key: 'finance', sub: '银镜金融中心 · FINANCE', floor: 0x3b3f46, wall: 0xdde6ee, accent: 0x7fe8ff, light: 0xe6f8ff },
  { key: 'mall', sub: '霜鸦商厦 · SHOPPING MALL', floor: 0x3a3146, wall: 0xd8cfc8, accent: 0xff8a2a, light: 0xffe8d2 },
  { key: 'apt', sub: '霓虹公寓 · RESIDENCES', floor: 0x3a3540, wall: 0xcfc7dc, accent: 0xff2d95, light: 0xffd9ec },
  { key: 'hotel', sub: '白鸥酒店 · HOTEL', floor: 0x332f45, wall: 0xd9d2c4, accent: 0xffd36b, light: 0xffeccb },
  { key: 'pottery', sub: '赤陶工坊 · POTTERY STUDIO', floor: 0x4a3328, wall: 0xd8bfae, accent: 0xff7a4a, light: 0xffd8be },
  { key: 'bank', sub: '海汐银行 · BANK', floor: 0x2a3d3f, wall: 0xd6e4e4, accent: 0x39ffd0, light: 0xdffff6 },
  { key: 'store', sub: '斯洛亚特百货 · DEPARTMENT STORE', floor: 0x3e3446, wall: 0xe0d6e6, accent: 0xff5fb2, light: 0xffe2f2 },
  { key: 'cowork', sub: '苔原泽商务楼 · CO-WORKING', floor: 0x2f3d36, wall: 0xd2ddd4, accent: 0x9dff7a, light: 0xe4ffe0 },
  { key: 'cinema', sub: '夜汐影城 · CINEMA', floor: 0x35283f, wall: 0xcabfd6, accent: 0xb06bff, light: 0xe6d8ff },
  { key: 'news', sub: '斯洛亚特时报 · NEWSROOM', floor: 0x3a3a32, wall: 0xd6d5c9, accent: 0x8fb4ff, light: 0xe6edff },
  { key: 'harbor', sub: '黑锚港务 · HARBOR OFFICE', floor: 0x2e3a47, wall: 0xc9d5dd, accent: 0xff9a3d, light: 0xffe6cf },
  { key: 'design', sub: '海晶设计所 · DESIGN STUDIO', floor: 0x2c3b48, wall: 0xccd8e2, accent: 0x5fe8ff, light: 0xdbf8ff },
  { key: 'law', sub: '潮声律所 · LAW OFFICE', floor: 0x3d3327, wall: 0xd8cbbb, accent: 0xffb347, light: 0xffe6bd },
  { key: 'apt2', sub: '星港公寓 · RESIDENCES', floor: 0x323f50, wall: 0xccd4e0, accent: 0x69a8ff, light: 0xdce8ff },
  { key: 'cafe', sub: '雾港咖啡楼 · CAFE', floor: 0x3b2f25, wall: 0xd7c3ae, accent: 0xffb26a, light: 0xffe0bc }
];

function buildRoom(b) { return buildThemedRoom(b); }

function buildThemedRoom(b) {
  if (rooms[b.idx]) return rooms[b.idx];
  var theme = b.idx % 16, info = THEME_META[theme];
  var ox = 1200 + (b.idx % 16) * 20, oz = 1200 + Math.floor(b.idx / 16) * 20;
  var rw = Math.max(7.2, b.w - 1.0), rd = Math.max(7.2, b.d - 1.0), rh = 3.4;
  var accent = info.accent;
  var g = new T.Group(); g.position.set(ox, 0, oz); g.visible = false; scene.add(g);
  var floorMat = new T.MeshStandardMaterial({ color: info.floor, roughness: 0.55, metalness: 0.18 });
  var wallMat = new T.MeshStandardMaterial({ color: info.wall, roughness: 0.74, metalness: 0.05, side: T.DoubleSide });
  var trimMat = new T.MeshStandardMaterial({ color: 0x151d2b, roughness: 0.45, metalness: 0.5 });
  var accentMat = new T.MeshBasicMaterial({ color: accent });
  var woodMat = new T.MeshStandardMaterial({ color: 0x6d4a2e, roughness: 0.6, metalness: 0.05 });
  var darkMat = new T.MeshStandardMaterial({ color: 0x161b26, roughness: 0.5, metalness: 0.4 });
  var steelMat = new T.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.24, metalness: 0.85 });
  var creamMat = new T.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.7 });
  var glassMat = new T.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.2 });
  var blackMat = new T.MeshStandardMaterial({ color: 0x0a0e16, roughness: 0.55, metalness: 0.3 });
  var blocks = [];
  function addBlock(x, z, hw, hd) { blocks.push({ x1: x - hw, x2: x + hw, z1: z - hd, z2: z + hd }); }
  function box(x, y, z, sx, sy, sz, mat) { var m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); g.add(m); return m; }
  function boxB(x, y, z, sx, sy, sz, mat, hw, hd) { var m = box(x, y, z, sx, sy, sz, mat); addBlock(x, z, hw === undefined ? sx / 2 : hw, hd === undefined ? sz / 2 : hd); return m; }
  function cylB(x, y, z, r1, r2, h, mat, seg, hw) {
    var m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 12), mat); m.position.set(x, y, z); g.add(m);
    if (hw) addBlock(x, z, hw, hw); return m;
  }
  function sphere(x, y, z, r, mat, sx, sy, sz) { var m = new T.Mesh(new T.SphereGeometry(r, 12, 9), mat); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy, sz); g.add(m); return m; }
  function textSign(text, sub, w, h, bg, fg, accentCss) {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.max(96, Math.round(512 * h / w));
    var c = cv.getContext('2d');
    c.fillStyle = bg || '#07101e'; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = accentCss || '#4de8ff'; c.lineWidth = 5; c.strokeRect(6, 6, cv.width - 12, cv.height - 12);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = fg || '#eafcff'; c.font = 'bold ' + Math.round(cv.height * 0.42) + 'px sans-serif';
    c.fillText(text, cv.width / 2, sub ? cv.height * 0.4 : cv.height * 0.5);
    if (sub) { c.fillStyle = accentCss || '#7ad9ee'; c.font = Math.round(cv.height * 0.2) + 'px sans-serif'; c.fillText(sub, cv.width / 2, cv.height * 0.75); }
    var tx = new T.CanvasTexture(cv); tx.anisotropy = 4;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx }));
  }
  function poster(title, sub, w, h, bg, fg) {
    var p = textSign(title, sub, w, h, bg || '#141230', fg || '#fff7e8', '#ffcc66');
    p.material.side = T.DoubleSide; return p;
  }
  function posterAt(title, sub, w, h, bg, fg, x, y, z, ry) {
    var p = poster(title, sub, w, h, bg, fg);
    p.position.set(x, y, z); if (ry) p.rotation.y = ry; g.add(p); return p;
  }
  function chair(x, z, ry, mat) {
    var c = new T.Group(); c.position.set(x, 0.11, z); c.rotation.y = ry || 0; g.add(c);
    var m = mat || trimMat;
    function cb(dx, dy, dz, sx, sy, sz, mm) { var q = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mm || m); q.position.set(dx, dy, dz); c.add(q); }
    cb(0, 0.46, 0, 0.46, 0.07, 0.46); cb(0, 0.76, -0.2, 0.46, 0.48, 0.07);
    cb(-0.19, 0.22, -0.18, 0.05, 0.44, 0.05, trimMat); cb(0.19, 0.22, -0.18, 0.05, 0.44, 0.05, trimMat);
    cb(-0.19, 0.22, 0.18, 0.05, 0.44, 0.05, trimMat); cb(0.19, 0.22, 0.18, 0.05, 0.44, 0.05, trimMat);
    addBlock(x, z, 0.3, 0.3);
  }
  function table(x, z, sx, sz, mat, h) {
    h = h || 0.76;
    boxB(x, 0.11 + h - 0.04, z, sx, 0.08, sz, mat || woodMat, sx / 2, sz / 2);
    box(x - sx / 2 + 0.12, 0.11 + (h - 0.08) / 2, z - sz / 2 + 0.12, 0.08, h - 0.08, 0.08, trimMat);
    box(x + sx / 2 - 0.12, 0.11 + (h - 0.08) / 2, z - sz / 2 + 0.12, 0.08, h - 0.08, 0.08, trimMat);
    box(x - sx / 2 + 0.12, 0.11 + (h - 0.08) / 2, z + sz / 2 - 0.12, 0.08, h - 0.08, 0.08, trimMat);
    box(x + sx / 2 - 0.12, 0.11 + (h - 0.08) / 2, z + sz / 2 - 0.12, 0.08, h - 0.08, 0.08, trimMat);
  }
  function sofa(x, z, ry, w) {
    var c = new T.Group(); c.position.set(x, 0.11, z); c.rotation.y = ry || 0; g.add(c);
    var m = new T.MeshStandardMaterial({ color: 0x33465e, roughness: 0.9 });
    function sb(dx, dy, dz, sx, sy, sz, mm) { var q = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mm || m); q.position.set(dx, dy, dz); c.add(q); }
    w = w || 2.2;
    sb(0, 0.28, 0, w, 0.36, 0.86); sb(0, 0.52, -0.36, w, 0.52, 0.16);
    sb(-w / 2 + 0.08, 0.46, 0, 0.14, 0.46, 0.86); sb(w / 2 - 0.08, 0.46, 0, 0.14, 0.46, 0.86);
    if (ry) addBlock(x, z, 0.9, w / 2); else addBlock(x, z, w / 2, 0.6);
  }
  function plant(px, pz, tall) {
    var pot = new T.Mesh(new T.CylinderGeometry(0.22, 0.17, 0.4, 10), trimMat); pot.position.set(px, 0.31, pz); g.add(pot);
    sphere(px, tall ? 1.25 : 0.95, pz, 0.4, new T.MeshStandardMaterial({ color: 0x1f7a52, roughness: 0.85 }), 1, tall ? 1.7 : 1.35, 1);
    addBlock(px, pz, 0.22, 0.22);
  }
  function mannequin(x, z, ry, color) {
    var c = new T.Group(); c.position.set(x, 0.11, z); c.rotation.y = ry || 0; g.add(c);
    var m = new T.MeshStandardMaterial({ color: color || 0xe8e2d4, roughness: 0.5 });
    var body = new T.Mesh(new T.CylinderGeometry(0.19, 0.14, 0.62, 10), m); body.position.y = 1.12; c.add(body);
    var head = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), m); head.position.y = 1.56; c.add(head);
    var legL = new T.Mesh(new T.CylinderGeometry(0.06, 0.055, 0.62, 8), m); legL.position.set(-0.09, 0.51, 0); c.add(legL);
    var legR = legL.clone(); legR.position.x = 0.09; c.add(legR);
    var armL = new T.Mesh(new T.CylinderGeometry(0.05, 0.045, 0.48, 8), m); armL.position.set(-0.27, 1.14, 0); c.add(armL);
    var armR = armL.clone(); armR.position.x = 0.27; c.add(armR);
    var base = new T.Mesh(new T.CylinderGeometry(0.3, 0.32, 0.06, 16), trimMat); base.position.y = 0.15; c.add(base);
    addBlock(x, z, 0.28, 0.28);
  }

  /* ---- 墙体 / 地板 / 天花：与外观一致的封闭内景 ---- */
  var floor = new T.Mesh(new T.BoxGeometry(rw, 0.1, rd), floorMat); floor.position.y = 0.06; floor.receiveShadow = true; g.add(floor);
  for (var t = 0; t < 4; t++) {
    var line = new T.Mesh(new T.BoxGeometry(rw - 0.4, 0.012, 0.035), new T.MeshBasicMaterial({ color: 0x8fa4be, transparent: true, opacity: 0.2 }));
    line.position.set(0, 0.114, -rd / 4 + t * rd / 4); g.add(line);
  }
  var rug = new T.Mesh(new T.PlaneGeometry(rw * 0.4, rd * 0.3), new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.2 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.12, 0.3); g.add(rug);
  box(0, rh / 2, -rd / 2, rw, rh, 0.14, wallMat);
  box(-rw / 2, rh / 2, 0, 0.14, rh, rd, wallMat);
  box(rw / 2, rh / 2, 0, 0.14, rh, rd, wallMat);
  var doorW = 2.2, fw = (rw - doorW) / 2;
  box(-(doorW / 2 + fw / 2), rh / 2, rd / 2, fw, rh, 0.14, wallMat);
  box(doorW / 2 + fw / 2, rh / 2, rd / 2, fw, rh, 0.14, wallMat);
  box(0, 2.65 + (rh - 2.65) / 2, rd / 2, doorW, rh - 2.65, 0.14, wallMat);
  box(0, rh, 0, rw, 0.12, rd, new T.MeshStandardMaterial({ color: 0x252d3c, roughness: 0.85 }));
  box(0, 0.24, -rd / 2 + 0.1, rw * 0.8, 0.09, 0.03, accentMat);
  var sign = textSign(b.name, info.sub, 3.6, 0.9);
  sign.position.set(0, 2.45, -rd / 2 + 0.1); g.add(sign);
  for (var li = 0; li < 4; li++) {
    var lp = new T.Mesh(new T.BoxGeometry(1.15, 0.04, 0.26), new T.MeshBasicMaterial({ color: 0xfff3dc }));
    lp.position.set((li % 2 === 0 ? -1 : 1) * rw * 0.24, rh - 0.08, (li < 2 ? -1 : 1) * rd * 0.2); g.add(lp);
  }
  box(0, 0.12, rd / 2 - 0.8, 2.2, 0.02, 1.3, new T.MeshBasicMaterial({ color: 0x242e40 }));
  box(0, 2.66, rd / 2 - 0.08, 2.25, 0.08, 0.06, new T.MeshBasicMaterial({ color: 0x55ff9a }));
  plant(-rw / 2 + 0.6, rd / 2 - 0.75); plant(rw / 2 - 0.6, -rd / 2 + 0.7, true);
  if (!roomLight) { roomLight = new T.PointLight(0xffe6c2, 1.35, 20, 1.6); scene.add(roomLight); }

  var xL = -rw / 2, xR = rw / 2, zB = -rd / 2, zF = rd / 2;

  if (theme === 0) {
    /* 金湾大厦：集团总部大堂——前台、电梯、玻璃会议室、企业展厅 */
    boxB(0, 0.11 + 0.56, zB + 1.45, 4.2, 1.08, 0.62, trimMat, 2.2, 0.5);
    box(0, 0.11 + 1.2, zB + 1.45, 4.4, 0.08, 0.84, woodMat);
    box(0, 0.11 + 0.78, zB + 1.77, 3.5, 0.06, 0.03, accentMat);
    box(0.7, 0.11 + 1.5, zB + 1.36, 0.72, 0.42, 0.05, new T.MeshBasicMaterial({ color: 0x62dfff }));
    box(0.7, 0.11 + 1.32, zB + 1.36, 0.12, 0.26, 0.1, trimMat);
    var hqLogo = textSign('金湾集团', 'GOLDEN BAY GROUP', 3.0, 0.8, '#06121e', '#eafcff', '#00d9ff');
    hqLogo.position.set(0, 2.62, zB + 0.1); g.add(hqLogo);
    box(rw / 2 - 2.1, 1.44, zB + 0.1, 1.55, 2.5, 0.08, steelMat);
    box(rw / 2 - 2.1, 1.44, zB + 0.16, 0.04, 2.5, 0.1, trimMat);
    box(rw / 2 - 2.1, 2.78, zB + 0.2, 0.4, 0.16, 0.04, new T.MeshBasicMaterial({ color: 0x39ff88 }));
    sofa(xL + 0.75, 0.5, 0, 2.2);
    table(xL + 2.0, 0.5, 0.9, 1.2, woodMat, 0.5);
    box(xL + 0.2, 1.9, zB + 3.0, 0.06, 1.9, 1.6, glassMat);
    table(xL + 1.9, zB + 3.0, 2.0, 0.9, woodMat);
    chair(xL + 1.9, zB + 2.2, 0, trimMat); chair(xL + 1.9, zB + 3.8, Math.PI, trimMat);
    posterAt('年度业绩', 'GOLDEN BAY · 2049', 1.2, 0.8, '#0a1a2a', '#9ff4ff', xL + 0.12, 1.7, -0.2, Math.PI / 2);
  } else if (theme === 1) {
    /* 银镜中心：金融中心——柜台、ATM、行情大屏 */
    boxB(xL + 1.05, 0.6, -0.5, 0.85, 1.0, 4.2, woodMat, 0.45, 2.1);
    box(xL + 1.05, 1.13, -0.5, 0.95, 0.06, 4.3, steelMat);
    for (var ti = 0; ti < 3; ti++) {
      var tz = -1.5 + ti * 1.0;
      box(xL + 1.05, 1.75, tz, 0.04, 1.2, 0.04, steelMat);
      box(xL + 1.45, 1.55, tz, 0.5, 0.36, 0.04, new T.MeshBasicMaterial({ color: 0x62dfff }));
      box(xL + 0.72, 1.0, tz + 0.2, 0.3, 0.2, 0.2, darkMat);
    }
    boxB(xR - 0.48, 1.05, 0.5, 0.85, 1.4, 1.6, darkMat, 0.46, 0.8);
    box(xR - 0.93, 1.35, 0.2, 0.04, 0.5, 0.6, new T.MeshBasicMaterial({ color: 0x71f3ff }));
    box(xR - 0.93, 1.35, 1.0, 0.04, 0.5, 0.6, new T.MeshBasicMaterial({ color: 0x71f3ff }));
    var ticker = poster('银镜行情   +2.48%   SLOYAT INDEX', 'MIRROR EXCHANGE · LIVE', 3.4, 1.1, '#03121a', '#5fffcf');
    ticker.position.set(0.5, 2.35, zB + 0.1); g.add(ticker);
    posterAt('银镜金融中心', '存款 · 理财 · 外汇', 2.0, 0.7, '#04121c', '#bfefff', rw / 2 - 2.4, 2.35, zB + 0.12, 0);
    boxB(-0.8, 1.05, 2.5, 0.06, 1.9, 0.06, steelMat, 0.25, 0.25);
    box(-0.4, 1.15, 2.5, 0.8, 0.05, 0.05, new T.MeshBasicMaterial({ color: 0x9ff4ff }));
    chair(0.2, 2.6, Math.PI / 2, trimMat);
  } else if (theme === 2) {
    /* 霜鸦商厦：服装货架、模特、扶梯、促销台 */
    boxB(xL + 0.75, 1.05, -1.0, 0.55, 1.85, 3.2, steelMat, 0.42, 1.65);
    box(xL + 0.75, 1.95, -1.0, 0.6, 0.06, 3.3, woodMat);
    for (var rh = 0; rh < 4; rh++) {
      var rc = [0xff7a2a, 0x39c58a, 0xb44dff, 0xffd23f][rh];
      box(xL + 1.05, 1.72, -2.1 + rh * 0.7, 0.12, 0.52, 0.44, new T.MeshStandardMaterial({ color: rc, roughness: 0.8 }));
    }
    mannequin(xR - 1.3, -0.6, -0.5, 0xe8e2d4); mannequin(xR - 1.3, 0.6, 0.4, 0xd9d2c4);
    boxB(xR - 0.5, 1.2, 2.4, 0.8, 1.5, 1.6, woodMat, 0.45, 0.85);
    box(xR - 0.98, 1.5, 2.4, 0.04, 0.9, 1.2, glassMat);
    box(xR - 0.5, 2.0, 2.4, 0.9, 0.06, 1.7, woodMat);
    var steps = 6, stepD = 0.42, stepX = xR - 1.6;
    for (var st = 0; st < steps; st++) box(stepX, 0.11 + st * 0.24, 1.6 - st * stepD, 1.1, 0.22, stepD, steelMat);
    box(stepX - 0.6, 0.11 + 0.7, 0.5, 0.06, 0.06, 2.8, new T.MeshBasicMaterial({ color: 0xff8a2a }));
    box(stepX + 0.6, 0.11 + 0.7, 0.5, 0.06, 0.06, 2.8, new T.MeshBasicMaterial({ color: 0xff8a2a }));
    addBlock(stepX, 1.2, 0.6, 1.6);
    var mallSign = textSign('霜鸦商厦', 'FASHION · LIFESTYLE · 3F', 3.0, 0.8, '#180c16', '#ffe6c2', '#ff8a2a');
    mallSign.position.set(0.2, 2.5, zB + 0.12); g.add(mallSign);
    posterAt('SALE', '全场 5 折起', 1.2, 1.4, '#3a0d10', '#ffd23f', xR - 0.15, 2.0, 0.3, -Math.PI / 2);
  } else if (theme === 3) {
    /* 霓虹公寓：信箱墙、快递柜、 lounge 沙发、单车 */
    for (var mx = 0; mx < 4; mx++) for (var my = 0; my < 3; my++) {
      var mb = box(xL + 0.18, 0.5 + my * 0.38, -1.2 + mx * 0.42, 0.16, 0.3, 0.36, steelMat);
      box(xL + 0.27, 0.58 + my * 0.38, -1.2 + mx * 0.42, 0.02, 0.04, 0.18, accentMat);
    }
    addBlock(xL + 0.35, -0.55, 0.3, 0.9);
    boxB(xR - 0.42, 1.16, -0.5, 0.7, 2.1, 1.8, darkMat, 0.4, 0.95);
    box(xR - 0.79, 1.35, -0.5, 0.04, 0.66, 1.1, new T.MeshBasicMaterial({ color: 0x71f3ff }));
    for (var lk = 0; lk < 3; lk++) box(xR - 0.79, 0.72 + lk * 0.24, -1.0 + (lk % 2) * 0.9, 0.04, 0.06, 0.5, accentMat);
    sofa(xL + 0.75, 1.0, 0, 2.0);
    table(xL + 2.0, 1.0, 0.8, 1.0, woodMat, 0.5);
    /* 单车 */
    var bike = new T.Group(); bike.position.set(xR - 1.4, 0.11, 2.2); g.add(bike);
    var wheelGeo = new T.TorusGeometry(0.34, 0.045, 8, 18); var wm = new T.MeshStandardMaterial({ color: 0x0c111a, roughness: 0.7 });
    var w1 = new T.Mesh(wheelGeo, wm); w1.position.set(0, 0.34, -0.48); w1.rotation.y = Math.PI / 2; bike.add(w1);
    var w2 = new T.Mesh(wheelGeo, wm); w2.position.set(0, 0.34, 0.48); w2.rotation.y = Math.PI / 2; bike.add(w2);
    var bfr = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.95), steelMat); bfr.position.y = 0.55; bike.add(bfr);
    var bst = new T.Mesh(new T.BoxGeometry(0.05, 0.4, 0.06), accentMat); bst.position.set(0, 0.75, 0.38); bike.add(bst);
    box(0, 0.95, 0.4, 0.36, 0.05, 0.06, darkMat);
    addBlock(xR - 1.4, 2.2, 0.3, 0.6);
    var aptSign = textSign('霓虹公寓', 'NEON RESIDENCES · 24H', 3.0, 0.8, '#150a18', '#ffe6f6', '#ff2d95');
    aptSign.position.set(0.2, 2.5, zB + 0.12); g.add(aptSign);
    box(rw / 2 - 2.2, 1.44, zB + 0.1, 1.55, 2.5, 0.08, steelMat);
    box(rw / 2 - 2.2, 1.44, zB + 0.16, 0.04, 2.5, 0.1, trimMat);
  } else if (theme === 4) {
    /* 白鸥酒店：前台、吊灯、沙发会客区、行李车 */
    boxB(0, 0.11 + 0.56, zB + 1.5, 4.6, 1.1, 0.66, new T.MeshStandardMaterial({ color: 0x2a2438, roughness: 0.5, metalness: 0.3 }), 2.35, 0.55);
    box(0, 0.11 + 1.22, zB + 1.5, 4.8, 0.08, 0.86, new T.MeshStandardMaterial({ color: 0xc9a25e, roughness: 0.3, metalness: 0.7 }));
    box(0, 0.11 + 0.78, zB + 1.84, 3.6, 0.06, 0.03, accentMat);
    sphere(1.2, 1.5, zB + 1.4, 0.12, new T.MeshStandardMaterial({ color: 0xffd36b, emissive: 0x6b4b10, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.9 }));
    var ch = new T.Group(); ch.position.set(0, 2.75, 0); g.add(ch);
    var ring = new T.Mesh(new T.TorusGeometry(0.9, 0.045, 8, 24), new T.MeshBasicMaterial({ color: 0xd9a94a })); ring.rotation.x = Math.PI / 2; ch.add(ring);
    for (var cg = 0; cg < 8; cg++) { var ang = cg / 8 * TAU; var bulb = new T.Mesh(new T.SphereGeometry(0.075, 8, 6), new T.MeshBasicMaterial({ color: 0xffe9a8 })); bulb.position.set(Math.cos(ang) * 0.9, -0.12, Math.sin(ang) * 0.9); ch.add(bulb); }
    sofa(xL + 0.75, 0.7, 0, 2.0); sofa(xR - 0.75, 0.7, Math.PI, 2.0);
    table(0, 0.8, 1.3, 0.8, woodMat, 0.5);
    /* 行李车 */
    var cart = new T.Group(); cart.position.set(xR - 1.2, 0.11, -1.6); g.add(cart);
    box(0, 0.08, 0, 0.7, 0.08, 1.1, steelMat);
    box(-0.33, 0.9, 0, 0.04, 1.7, 0.04, steelMat); box(0.33, 0.9, 0, 0.04, 1.7, 0.04, steelMat);
    box(0, 1.75, 0.5, 0.68, 0.05, 0.05, steelMat);
    var sc = box(0, 0.35, -0.2, 0.55, 0.42, 0.75, new T.MeshStandardMaterial({ color: 0x9b3b4f, roughness: 0.6 }));
    box(0, 0.68, -0.15, 0.5, 0.26, 0.6, new T.MeshStandardMaterial({ color: 0x2c3f6e, roughness: 0.7 }));
    box(0, 0.92, -0.1, 0.4, 0.2, 0.45, new T.MeshStandardMaterial({ color: 0xb98a3a, roughness: 0.6 }));
    addBlock(xR - 1.2, -1.6, 0.45, 0.7);
    var hotelSign = textSign('白鸥酒店', 'WHITE GULL HOTEL · SINCE 1968', 3.2, 0.85, '#120e1e', '#fff3d6', '#ffd36b');
    hotelSign.position.set(0, 2.55, zB + 0.12); g.add(hotelSign);
    chair(xL + 1.8, 2.6, Math.PI / 4, trimMat);
    posterAt('ROOM SERVICE · 24H', '白鸥酒店 · 客房服务', 1.6, 0.6, '#140f20', '#ffe9b8', xL + 0.12, 1.9, 1.8, Math.PI / 2);
  } else if (theme === 5) {
    /* 赤陶工坊：工作台、拉坯机、陶窑、陶罐架 */
    boxB(xL + 0.95, 0.11 + 0.45, 0.2, 1.0, 0.9, 3.0, woodMat, 0.55, 1.55);
    box(xL + 0.95, 0.11 + 0.92, 0.2, 1.06, 0.06, 3.1, darkMat);
    for (var pot = 0; pot < 4; pot++) {
      var px = xL + 0.95, pz = -0.9 + pot * 0.75;
      box(px, 1.26, pz, 0.38, 0.3, 0.38, new T.MeshStandardMaterial({ color: [0xb5673c, 0xd98b5a, 0x8e4f2f, 0xe0a070][pot], roughness: 0.85 }));
      cylB(px, 1.48, pz, 0.1, 0.13, 0.1, darkMat, 10);
    }
    var kiln = new T.Group(); kiln.position.set(xR - 1.25, 0.11, zB + 1.6); g.add(kiln);
    var kd = new T.Mesh(new T.CylinderGeometry(0.95, 1.0, 1.9, 16), new T.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.85 })); kd.position.y = 0.95; kiln.add(kd);
    var ktop = new T.Mesh(new T.SphereGeometry(0.95, 16, 8, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.85 })); ktop.position.y = 1.9; kiln.add(ktop);
    var kdoor = new T.Mesh(new T.BoxGeometry(0.55, 0.75, 0.08), new T.MeshBasicMaterial({ color: 0xff9a3d })); kdoor.position.set(0, 0.8, 0.98); kiln.add(kdoor);
    addBlock(xR - 1.25, zB + 1.6, 0.95, 0.95);
    /* 陶罐架 */
    box(xL + 2.2, 1.2, zB + 0.35, 1.8, 2.0, 0.4, woodMat);
    for (var sh = 0; sh < 3; sh++) {
      box(xL + 2.2, 0.6 + sh * 0.58, zB + 0.52, 1.7, 0.05, 0.1, darkMat);
      for (var j = 0; j < 4; j++) sphere(xL + 1.5 + j * 0.45, 0.78 + sh * 0.58, zB + 0.6, 0.17, new T.MeshStandardMaterial({ color: 0xc77a4e, roughness: 0.8 }), 1, 1.25, 1);
    }
    addBlock(xL + 2.2, zB + 0.35, 0.95, 0.3);
    /* 拉坯机 + 小凳 */
    cylB(-0.4, 0.5, 1.0, 0.45, 0.5, 0.78, steelMat, 16, 0.5);
    cylB(-0.4, 0.92, 1.0, 0.35, 0.35, 0.08, new T.MeshStandardMaterial({ color: 0x9c6a45, roughness: 0.9 }), 16);
    chair(-1.5, 1.0, Math.PI / 2, darkMat);
    boxB(rw / 2 - 0.55, 0.6, 2.2, 0.8, 0.9, 1.1, creamMat, 0.45, 0.6);
    var potSign = textSign('赤陶工坊', 'TERRACOTTA WORKSHOP · HANDMADE', 3.2, 0.85, '#1c100c', '#ffe0c8', '#ff7a4a');
    potSign.position.set(0.2, 2.5, zB + 0.12); g.add(potSign);
  } else if (theme === 6) {
    /* 海汐银行：柜台、金库门、ATM、等候区 */
    boxB(xR - 1.05, 0.6, -0.6, 0.85, 1.0, 4.4, woodMat, 0.45, 2.2);
    box(xR - 1.05, 1.13, -0.6, 0.95, 0.06, 4.5, steelMat);
    for (var bi = 0; bi < 3; bi++) {
      var bz = -1.7 + bi * 1.1;
      box(xR - 1.05, 1.8, bz, 0.04, 1.25, 0.04, steelMat);
      box(xR - 1.45, 1.55, bz, 0.5, 0.36, 0.04, new T.MeshBasicMaterial({ color: 0x62dfff }));
      box(xR - 0.66, 1.0, bz + 0.2, 0.26, 0.18, 0.18, darkMat);
    }
    var vault = new T.Group(); vault.position.set(xL + 1.9, 0.11, zB + 0.28); g.add(vault);
    var vd = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.22, 24), steelMat); vd.rotation.x = Math.PI / 2; vd.position.y = 1.3; vault.add(vd);
    var vlock = new T.Mesh(new T.TorusGeometry(0.3, 0.07, 8, 20), trimMat); vlock.position.set(0, 1.3, 0.15); vault.add(vlock);
    var vbar = new T.Mesh(new T.BoxGeometry(0.9, 0.08, 0.08), trimMat); vbar.position.set(0, 1.3, 0.17); vault.add(vbar);
    var vlight = new T.Mesh(new T.BoxGeometry(0.3, 0.1, 0.04), new T.MeshBasicMaterial({ color: 0x39ffd0 })); vlight.position.set(0, 2.55, 0.1); vault.add(vlight);
    box(0, 0.6, 1.4, 2.2, 0.9, 0.7, new T.MeshStandardMaterial({ color: 0x223a44, roughness: 0.85 }));
    box(0, 1.08, 1.4, 2.3, 0.06, 0.8, woodMat);
    boxB(xL + 0.48, 1.05, 1.4, 0.85, 1.4, 1.4, darkMat, 0.46, 0.72);
    box(xL + 0.94, 1.35, 1.4, 0.04, 0.5, 0.7, new T.MeshBasicMaterial({ color: 0x71f3ff }));
    var bankSign = textSign('海汐银行', 'TIDAL BANK · EST. 1972', 3.2, 0.85, '#041818', '#dffff6', '#39ffd0');
    bankSign.position.set(0.2, 2.5, zB + 0.12); g.add(bankSign);
    posterAt('存款保险', '海汐银行 · 值得信赖', 1.4, 0.7, '#04201c', '#bfffe8', xR - 0.12, 2.0, 1.6, -Math.PI / 2);
  } else if (theme === 7) {
    /* 百货：化妆品橱窗、货架、模特、扶梯 */
    boxB(xL + 0.85, 0.75, 0.0, 0.9, 1.1, 1.8, woodMat, 0.46, 0.9);
    box(xL + 0.85, 1.5, 0.0, 0.94, 0.06, 1.9, glassMat);
    for (var ct = 0; ct < 6; ct++) cylB(xL + 0.85 + (ct % 2 ? 0.2 : -0.2), 1.3, -0.7 + ct * 0.28, 0.05, 0.05, 0.22, new T.MeshStandardMaterial({ color: [0xff5fb2, 0xffe14a, 0x7fe8ff, 0xb06bff][ct % 4], roughness: 0.3 }), 8);
    boxB(xR - 0.85, 0.7, 0.2, 0.9, 1.0, 2.0, woodMat, 0.46, 1.0);
    box(xR - 0.85, 1.44, 0.2, 0.94, 0.06, 2.1, glassMat);
    for (var cc = 0; cc < 6; cc++) cylB(xR - 0.85 + (cc % 2 ? 0.2 : -0.2), 1.26, -0.55 + cc * 0.28, 0.06, 0.06, 0.24, new T.MeshStandardMaterial({ color: [0x7fe8ff, 0xffd23f, 0xff7a9a, 0x8a6bff][cc % 4], roughness: 0.3 }), 8);
    /* 货架墙 */
    box(xL + 2.2, 1.25, zB + 0.35, 1.9, 2.3, 0.45, steelMat);
    for (var sl = 0; sl < 4; sl++) {
      box(xL + 2.2, 0.55 + sl * 0.5, zB + 0.58, 1.8, 0.05, 0.12, woodMat);
      for (var pr = 0; pr < 5; pr++) box(xL + 1.45 + pr * 0.36, 0.73 + sl * 0.5, zB + 0.62, 0.24, 0.24, 0.2, new T.MeshStandardMaterial({ color: [0xff5fb2, 0xffd23f, 0x7fe8ff, 0x9dff7a, 0xb06bff][(pr + sl) % 5], roughness: 0.7 }));
    }
    addBlock(xL + 2.2, zB + 0.35, 0.98, 0.34);
    mannequin(rw * 0.12, 1.4, 0.3); mannequin(rw * 0.26, 1.9, -0.2, 0xd9d2c4); mannequin(rw * 0.02, 2.2, 0.6, 0xf0e6d2);
    /* 扶梯 */
    for (var s2 = 0; s2 < 6; s2++) box(0.9, 0.11 + s2 * 0.23, zB + 2.8 + s2 * 0.36, 1.05, 0.2, 0.36, steelMat);
    addBlock(0.9, zB + 3.7, 0.55, 1.2);
    var storeSign = textSign('斯洛亚特百货', 'SLOYAT DEPARTMENT STORE · 4F', 3.4, 0.86, '#1b0f20', '#ffe0f0', '#ff5fb2');
    storeSign.position.set(0.2, 2.52, zB + 0.1); g.add(storeSign);
    posterAt('NEW ARRIVAL', '2049 春夏新品', 1.2, 1.5, '#2a0c22', '#ffd23f', xR - 0.13, 2.0, -1.2, -Math.PI / 2);
  } else if (theme === 8) {
    /* 苔原泽商务楼：开放式工位、会议桌、白板 */
    for (var od = 0; od < 2; od++) {
      var ox2 = xR - 1.75, oz2 = -1.4 + od * 1.8;
      boxB(ox2, 0.11 + 0.72, oz2, 1.5, 0.08, 0.7, woodMat, 0.76, 0.36);
      box(ox2, 0.11 + 0.36, oz2, 0.1, 0.72, 0.58, trimMat);
      box(ox2, 1.2, oz2 - 0.1, 0.46, 0.28, 0.04, new T.MeshBasicMaterial({ color: 0x62dfff }));
      box(ox2, 1.02, oz2 - 0.1, 0.06, 0.1, 0.05, darkMat);
      chair(ox2, oz2 + 0.75, Math.PI, darkMat);
      box(ox2 - 0.35, 0.86, oz2 + 0.2, 0.3, 0.03, 0.18, darkMat);
    }
    boxB(xL + 2.0, 0.11 + 0.74, 0.6, 2.4, 0.08, 1.1, woodMat, 1.2, 0.55);
    chair(xL + 1.2, 0.6, Math.PI / 2, darkMat); chair(xL + 2.0, 0.6, Math.PI / 2, darkMat); chair(xL + 2.8, 0.6, Math.PI / 2, darkMat);
    chair(xL + 1.2, 1.5, -Math.PI / 2, darkMat); chair(xL + 2.0, 1.5, -Math.PI / 2, darkMat); chair(xL + 2.8, 1.5, -Math.PI / 2, darkMat);
    box(0.3, 1.95, zB + 0.12, 2.6, 1.2, 0.06, creamMat);
    var wb = poster('Q4 计划 · TUNDRA', '会议白板', 2.2, 1.0, '#f4f7f2', '#1a2a22'); wb.position.set(0.3, 1.95, zB + 0.15); wb.material.color.setHex(0xffffff); g.add(wb);
    box(-rw / 2 + 1.4, 1.1, zB + 0.4, 1.1, 1.9, 0.45, steelMat);
    box(-rw / 2 + 1.4, 1.2, zB + 0.64, 0.9, 0.7, 0.02, darkMat);
    boxB(rw / 2 - 1.8, 1.0, 2.4, 1.8, 0.9, 0.7, trimMat, 0.9, 0.35);
    box(rw / 2 - 1.8, 1.46, 2.4, 1.9, 0.06, 0.8, woodMat);
    var cwSign = textSign('苔原泽商务楼', 'TUNDRA CO-WORKING · 共享办公', 3.3, 0.86, '#0b1a10', '#e0ffe4', '#9dff7a');
    cwSign.position.set(0.3, 2.52, zB + 0.12); g.add(cwSign);
  } else if (theme === 9) {
    /* 夜汐影城：售票亭、爆米花、海报墙、街机 */
    boxB(xL + 1.05, 1.1, 1.5, 1.4, 2.2, 1.0, darkMat, 0.72, 0.52);
    box(xL + 1.05, 1.45, 2.01, 1.0, 0.8, 0.03, glassMat);
    box(xL + 1.05, 1.45, 2.06, 0.5, 0.38, 0.04, new T.MeshBasicMaterial({ color: 0xffe14a }));
    boxB(xR - 1.4, 0.72, 1.5, 2.2, 1.2, 0.95, darkMat, 1.1, 0.5);
    box(xR - 1.4, 1.35, 1.5, 2.3, 0.06, 1.05, steelMat);
    box(xR - 1.8, 1.55, 1.5, 0.42, 0.42, 0.42, new T.MeshStandardMaterial({ color: 0xc9305f, roughness: 0.4, metalness: 0.3 }));
    box(xR - 1.35, 1.55, 1.5, 0.3, 0.45, 0.3, glassMat);
    for (var pc = 0; pc < 3; pc++) box(xR - 0.9, 1.36, 1.15 + pc * 0.3, 0.26, 0.28, 0.22, new T.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.6 }));
    for (var arc = 0; arc < 2; arc++) {
      var ax = xR - 0.85, az = -1.0 - arc * 0.9;
      boxB(ax, 0.95, az, 0.7, 1.9, 0.75, darkMat, 0.36, 0.38);
      box(ax - 0.36, 1.25, az, 0.04, 0.55, 0.5, new T.MeshBasicMaterial({ color: [0xb06bff, 0x39ff88][arc] }));
      box(ax - 0.36, 0.75, az, 0.02, 0.25, 0.4, new T.MeshBasicMaterial({ color: 0xff2d95 }));
    }
    var posterTitles = [['星海跃迁', 'STAR LEAP · IMAX'], ['暗夜行者', 'NIGHT WALKER'], ['霓虹雨', 'NEON RAIN']];
    for (var pp = 0; pp < 3; pp++) {
      var ps = poster(posterTitles[pp][0], posterTitles[pp][1], 1.35, 1.75, ['#101a3a', '#1e0c1a', '#0c1a24'][pp], ['#9fe8ff', '#ffcf8a', '#ff7ac0'][pp]);
      ps.position.set(0.2 - 1.1 + pp * 1.35, 1.95, zB + 0.12); g.add(ps);
    }
    var yxSign = textSign('夜汐影城', 'NIGHT TIDE CINEMA · IMAX · 4DX', 3.3, 0.86, '#140a1c', '#f0e2ff', '#b06bff');
    yxSign.position.set(0.2, 2.78, zB + 0.12); g.add(yxSign);
    box(0, 0.13, 0.6, 1.4, 0.02, 4.2, new T.MeshBasicMaterial({ color: 0x6b1a2a }));
    box(xL + 0.25, 2.1, -0.5, 0.04, 1.1, 1.8, new T.MeshBasicMaterial({ color: 0x2a1636 }));
    posterAt('正在热映', '夜汐影城 · TICKETS', 0.9, 0.8, '#2a1636', '#ffe9a8', xL + 0.3, 2.1, -0.5, Math.PI / 2);
  } else if (theme === 10) {
    /* 时报：印刷机、编辑桌、报纸架、公告板 */
    var press = new T.Group(); press.position.set(xR - 1.55, 0.11, zB + 1.4); g.add(press);
    var pbody = new T.Mesh(new T.BoxGeometry(2.0, 1.5, 1.3), darkMat); pbody.position.y = 0.75; press.add(pbody);
    for (var roll = 0; roll < 3; roll++) {
      var rl = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 1.3, 16), steelMat); rl.rotation.z = Math.PI / 2; rl.position.set(-0.65 + roll * 0.65, 1.75, 0); press.add(rl);
    }
    var paperWeb = new T.Mesh(new T.PlaneGeometry(1.7, 0.9), new T.MeshBasicMaterial({ color: 0xf2efe2, side: T.DoubleSide })); paperWeb.position.set(0, 1.25, 0.68); press.add(paperWeb);
    box(0.1, 0.35, 0.75, 0.9, 0.45, 0.04, new T.MeshBasicMaterial({ color: 0x8fb4ff }));
    addBlock(xR - 1.55, zB + 1.4, 1.05, 0.75);
    for (var nd = 0; nd < 2; nd++) {
      var dz = -0.2 + nd * 1.6;
      boxB(xL + 1.3, 0.11 + 0.72, dz, 1.7, 0.08, 0.75, woodMat, 0.86, 0.4);
      box(xL + 1.3, 0.11 + 0.36, dz, 0.1, 0.72, 0.62, trimMat);
      box(xL + 1.5, 1.2, dz, 0.5, 0.3, 0.04, new T.MeshBasicMaterial({ color: 0x62dfff }));
      chair(xL + 1.3, dz + 0.8, Math.PI, darkMat);
      for (var pp2 = 0; pp2 < 3; pp2++) box(xL + 1.75 + pp2 * 0.14, 0.9, dz - 0.15, 0.12, 0.03, 0.3, creamMat);
    }
    box(-0.2, 2.0, zB + 0.12, 2.8, 1.35, 0.06, creamMat);
    var newsBoard = poster('今日头条  SLOYAT TIMES', '一湾双城 · 2049', 2.6, 1.2, '#efeade', '#1a1a1a'); newsBoard.position.set(-0.2, 2.0, zB + 0.16); g.add(newsBoard);
    boxB(rw / 2 - 0.65, 0.9, 1.8, 0.55, 1.7, 1.5, steelMat, 0.3, 0.78);
    var paperRack = box(rw / 2 - 0.95, 1.2, 1.8, 0.04, 1.2, 0.04, darkMat);
    for (var rk = 0; rk < 4; rk++) box(rw / 2 - 0.92, 0.75 + rk * 0.28, 1.8 - 0.6 + rk * 0.42, 0.24, 0.05, 0.32, creamMat);
    var tsSign = textSign('斯洛亚特时报', 'SLOYAT TIMES · NEWSROOM', 3.3, 0.86, '#0f1218', '#eef2ff', '#8fb4ff');
    tsSign.position.set(0.2, 2.52, zB + 0.12); g.add(tsSign);
    box(0.5, 2.6, zB + 3.0, 2.2, 0.06, 0.06, accentMat);
    box(0.5, 2.2, zB + 3.0, 0.06, 0.8, 0.06, trimMat);
    posterAt('号外', 'EXTRA · EXTRA', 0.9, 0.9, '#f2ede0', '#b02a2a', 0.5, 2.2, zB + 3.05, Math.PI);
  } else if (theme === 11) {
    /* 黑锚港务：货运箱、救生圈、港口地图屏、锚 */
    function crate(x, z, s, color, y) {
      boxB(x, (y || 0) * 1 + 0.11 + s / 2, z, s, s, s, new T.MeshStandardMaterial({ color: color || 0x7a5a36, roughness: 0.85 }), s / 2, s / 2);
      box(x, 0.11 + (y || 0) + s * 0.75, z, s * 1.02, 0.05, s * 1.02, darkMat);
      box(x, 0.11 + (y || 0) + s * 0.25, z, s * 1.02, 0.05, s * 1.02, darkMat);
    }
    crate(xL + 1.0, 0.2, 1.1, 0x8a5a36); crate(xL + 1.0, -1.1, 1.0, 0x3f5670); crate(xL + 1.0, 0.2, 0.85, 0xc98a3e, 1.1);
    crate(xR - 1.0, 1.6, 1.15, 0x3a6a8a); crate(xR - 1.9, 2.4, 0.8, 0x8a5a36);
    boxB(0.4, 0.6, zB + 1.6, 2.6, 1.0, 0.8, trimMat, 1.32, 0.42);
    box(0.4, 1.14, zB + 1.6, 2.7, 0.06, 0.9, woodMat);
    box(0.4, 1.55, zB + 1.35, 1.0, 0.5, 0.06, new T.MeshBasicMaterial({ color: 0x62dfff }));
    sphere(1.3, 1.25, zB + 1.55, 0.16, new T.MeshStandardMaterial({ color: 0xff9a3d, roughness: 0.4, metalness: 0.5 }));
    function donutSign(txt, w, h, x, y, z, ry) {
      var ring2 = new T.Mesh(new T.TorusGeometry(0.3, 0.09, 8, 20), new T.MeshStandardMaterial({ color: 0xff5a3d, roughness: 0.6 }));
      ring2.position.set(x, y, z); ring2.rotation.y = ry || 0; g.add(ring2);
      var stripe = new T.Mesh(new T.TorusGeometry(0.3, 0.025, 6, 20), new T.MeshBasicMaterial({ color: 0xfff1d6 })); stripe.position.copy(ring2.position); stripe.rotation.copy(ring2.rotation); g.add(stripe);
    }
    donutSign('', 0, 0, xL + 0.16, 1.8, -1.6, Math.PI / 2); donutSign('', 0, 0, xL + 0.16, 1.8, 2.0, Math.PI / 2);
    donutSign('', 0, 0, 0.4, 1.7, zB + 2.7, 0);
    /* 船锚装饰 */
    var anchor = new T.Group(); anchor.position.set(xR - 0.35, 1.7, -1.0); g.add(anchor);
    var ash = new T.Mesh(new T.BoxGeometry(0.08, 1.2, 0.08), steelMat); ash.position.y = 0.1; anchor.add(ash);
    var aarc = new T.Mesh(new T.TorusGeometry(0.36, 0.06, 8, 16, Math.PI), steelMat); aarc.position.y = -0.45; aarc.rotation.z = Math.PI; anchor.add(aarc);
    var abar = new T.Mesh(new T.BoxGeometry(0.8, 0.07, 0.07), steelMat); abar.position.y = 0.55; anchor.add(abar);
    var harborSign = textSign('黑锚港务', 'BLACK ANCHOR HARBOR AUTHORITY', 3.4, 0.86, '#0f1620', '#ffe4c8', '#ff9a3d');
    harborSign.position.set(0.4, 2.5, zB + 0.12); g.add(harborSign);
    posterAt('港区调度图', 'BERTH 1–12 · LIVE', 1.8, 0.9, '#0a1820', '#ffc27a', -rw / 2 + 0.25, 1.9, 0.9, Math.PI / 2);
  } else if (theme === 12) {
    /* 设计所：绘图台、3D 打印机、水晶展台、蓝图墙 */
    for (var dt2 = 0; dt2 < 2; dt2++) {
      var dtx = xL + 1.15, dtz = -1.0 + dt2 * 1.9;
      boxB(dtx, 0.11 + 0.45, dtz, 0.95, 0.9, 1.5, woodMat, 0.48, 0.75);
      var board = box(dtx, 1.06, dtz, 0.9, 0.05, 1.4, creamMat); board.rotation.z = -0.28;
      cylB(dtx + 0.2, 1.45, dtz - 0.3, 0.05, 0.05, 0.3, new T.MeshBasicMaterial({ color: 0x5fe8ff }), 8);
      cylB(dtx + 0.2, 1.62, dtz - 0.3, 0.16, 0.12, 0.1, darkMat, 10);
      chair(dtx + 0.95, dtz, -Math.PI / 2, darkMat);
    }
    /* 3D 打印机 */
    var pr = new T.Group(); pr.position.set(xR - 1.35, 0.11, 1.0); g.add(pr);
    var fr = [[-0.45, 0, -0.45], [0.45, 0, -0.45], [-0.45, 0, 0.45], [0.45, 0, 0.45]];
    for (var i = 0; i < fr.length; i++) { var bfr = new T.Mesh(new T.BoxGeometry(0.06, 1.45, 0.06), steelMat); bfr.position.set(fr[i][0], 0.72, fr[i][2]); pr.add(bfr); }
    var top = new T.Mesh(new T.BoxGeometry(1.0, 0.07, 1.0), steelMat); top.position.y = 1.46; pr.add(top);
    var bed = new T.Mesh(new T.BoxGeometry(0.8, 0.05, 0.8), darkMat); bed.position.y = 0.18; pr.add(bed);
    var nozzle = new T.Mesh(new T.CylinderGeometry(0.09, 0.05, 0.2, 8), trimMat); nozzle.position.set(0.1, 1.15, 0.1); pr.add(nozzle);
    var part = new T.Mesh(new T.IcosahedronGeometry(0.24, 0), new T.MeshStandardMaterial({ color: 0x5fe8ff, emissive: 0x1a6a7a, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3 })); part.position.y = 0.45; pr.add(part);
    addBlock(xR - 1.35, 1.0, 0.55, 0.55);
    /* 水晶展台 */
    for (var pl = 0; pl < 2; pl++) {
      var px2 = xR - 0.9 - pl * 1.1, pz2 = zB + 1.2;
      boxB(px2, 0.55, pz2, 0.6, 1.0, 0.6, trimMat, 0.3, 0.3);
      box(px2, 1.06, pz2, 0.66, 0.06, 0.66, steelMat);
      var crystal = new T.Mesh(new T.OctahedronGeometry(0.28, 0), new T.MeshStandardMaterial({ color: [0x5fe8ff, 0xb06bff][pl], emissive: [0x1a7a8a, 0x55288a][pl], emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.4 }));
      crystal.position.set(px2, 1.42, pz2); crystal.rotation.y = 0.5 + pl; g.add(crystal);
      var cl = new T.Mesh(new T.BoxGeometry(0.6, 0.03, 0.6), new T.MeshBasicMaterial({ color: 0x5fe8ff })); cl.position.set(px2, 1.1, pz2); g.add(cl);
    }
    box(-0.2, 2.0, zB + 0.12, 3.0, 1.3, 0.05, darkMat);
    var bpm = poster('SLOYAT DESIGN · 2049', '海晶设计所 · 概念蓝图', 2.8, 1.2, '#07141c', '#a8f2ff'); bpm.position.set(-0.2, 2.0, zB + 0.16); g.add(bpm);
    var dsSign = textSign('海晶设计所', 'AQUAMARINE DESIGN STUDIO', 3.3, 0.86, '#061822', '#dffcff', '#5fe8ff');
    dsSign.position.set(0.2, 2.8, zB + 0.12); g.add(dsSign);
    boxB(rw / 2 - 1.9, 0.9, 2.5, 1.3, 0.9, 0.6, trimMat, 0.66, 0.32);
    box(rw / 2 - 1.9, 1.38, 2.5, 1.4, 0.05, 0.7, woodMat);
  } else if (theme === 13) {
    /* 潮声律所：书架、会议桌、皮椅、天平 */
    function bookshelf(x, z, ry, w) {
      var c = new T.Group(); c.position.set(x, 0.11, z); c.rotation.y = ry || 0; g.add(c);
      w = w || 1.9;
      var sh = new T.Mesh(new T.BoxGeometry(w, 2.3, 0.5), new T.MeshStandardMaterial({ color: 0x3b2418, roughness: 0.6 })); sh.position.y = 1.15; c.add(sh);
      for (var lv = 0; lv < 4; lv++) {
        var shelf = new T.Mesh(new T.BoxGeometry(w - 0.12, 0.05, 0.56), darkMat); shelf.position.set(0, 0.32 + lv * 0.5, 0.02); c.add(shelf);
        for (var bk = 0; bk < 9; bk++) {
          var bkk = new T.Mesh(new T.BoxGeometry(0.12, 0.36, 0.34), new T.MeshStandardMaterial({ color: [0x8a2f2f, 0x2f4a6e, 0x6b5a2f, 0x3a3a3a, 0x2f6e5a][(bk + lv) % 5], roughness: 0.8 }));
          bkk.position.set(-w / 2 + 0.2 + bk * 0.17, 0.55 + lv * 0.5, 0.02); c.add(bkk);
        }
      }
    }
    bookshelf(xL + 0.4, -1.6, Math.PI / 2, 2.2); bookshelf(xR - 0.4, -1.6, -Math.PI / 2, 2.2);
    addBlock(xL + 0.4, -1.6, 0.28, 1.1); addBlock(xR - 0.4, -1.6, 0.28, 1.1);
    /* 会议桌 */
    boxB(0, 0.11 + 0.72, 0.3, 2.7, 0.09, 1.2, new T.MeshStandardMaterial({ color: 0x4a2a1b, roughness: 0.45, metalness: 0.15 }), 1.37, 0.62);
    box(0, 0.11 + 0.36, -0.25, 0.12, 0.72, 0.12, darkMat);
    box(0, 0.11 + 0.36, 0.85, 0.12, 0.72, 0.12, darkMat);
    chair(-0.85, -0.35, 0, darkMat); chair(0, -0.35, 0, darkMat); chair(0.85, -0.35, 0, darkMat);
    chair(-0.85, 1.0, Math.PI, darkMat); chair(0, 1.0, Math.PI, darkMat); chair(0.85, 1.0, Math.PI, darkMat);
    boxB(0.6, 0.11 + 0.58, zB + 1.4, 3.0, 1.06, 0.6, woodMat, 1.55, 0.46);
    box(0.6, 0.11 + 1.22, zB + 1.4, 3.2, 0.07, 0.8, new T.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.35, metalness: 0.3 }));
    box(0.6, 0.11 + 0.8, zB + 1.72, 2.4, 0.06, 0.03, accentMat);
    /* 天平 */
    var scale = new T.Group(); scale.position.set(-0.4, 1.28, zB + 1.45); g.add(scale);
    var st2 = new T.Mesh(new T.CylinderGeometry(0.025, 0.03, 0.55, 8), new T.MeshStandardMaterial({ color: 0xe6c36a, roughness: 0.25, metalness: 0.9 })); st2.position.y = 0.28; scale.add(st2);
    var beam = new T.Mesh(new T.BoxGeometry(0.55, 0.025, 0.025), st2.material); beam.position.y = 0.55; scale.add(beam);
    for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
      var pan = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.015, 12), st2.material); pan.position.set(sd2 * 0.27, 0.36, 0); scale.add(pan);
      var wire = new T.Mesh(new T.BoxGeometry(0.008, 0.2, 0.008), st2.material); wire.position.set(sd2 * 0.27, 0.46, 0); scale.add(wire);
    }
    box(0.6, 1.85, zB + 0.1, 3.0, 1.1, 0.05, darkMat);
    var lawSign = textSign('潮声律所', 'TIDAL SOUND LAW · ATTORNEYS AT LAW', 2.9, 0.95, '#120d08', '#ffe9c4', '#ffb347');
    lawSign.position.set(0.6, 1.95, zB + 0.15); g.add(lawSign);
    posterAt('SLOYAT LEGAL', '潮声律所 · 法律服务', 1.2, 0.6, '#171009', '#ffd9a0', xL + 0.12, 1.9, 1.4, Math.PI / 2);
  } else if (theme === 14) {
    /* 星港公寓：信箱、快递柜、信箱公告栏、休闲区、自行车架 */
    for (var m2 = 0; m2 < 5; m2++) for (var n2 = 0; n2 < 3; n2++) {
      box(xL + 0.18, 0.5 + n2 * 0.36, -1.4 + m2 * 0.4, 0.16, 0.28, 0.34, steelMat);
      box(xL + 0.27, 0.56 + n2 * 0.36, -1.4 + m2 * 0.4, 0.02, 0.035, 0.16, accentMat);
    }
    addBlock(xL + 0.35, -0.5, 0.3, 1.05);
    boxB(xR - 0.42, 1.16, -0.3, 0.72, 2.1, 2.0, darkMat, 0.42, 1.05);
    box(xR - 0.79, 1.42, -0.3, 0.04, 0.7, 1.2, new T.MeshBasicMaterial({ color: 0x71f3ff }));
    for (var l2 = 0; l2 < 4; l2++) box(xR - 0.8, 0.75 + (l2 % 2) * 0.24, -0.9 + Math.floor(l2 / 2) * 1.2, 0.04, 0.06, 0.55, accentMat);
    sofa(xL + 0.75, 1.4, 0, 2.0);
    table(xL + 2.0, 1.4, 0.85, 1.0, woodMat, 0.5);
    plant(rw * 0.22, 2.3, true);
    for (var bk2 = 0; bk2 < 3; bk2++) {
      var bx2 = xR - 1.5 - bk2 * 0.42;
      var wl1 = new T.Mesh(new T.TorusGeometry(0.3, 0.04, 8, 16), darkMat); wl1.rotation.y = Math.PI / 2; wl1.position.set(bx2, 0.42, 0); g.add(wl1);
    }
    box(rw / 2 - 1.7, 0.85, 0, 0.06, 0.06, 1.2, steelMat);
    addBlock(rw / 2 - 1.7, 0, 0.5, 0.3);
    box(-0.2, 2.0, zB + 0.12, 2.8, 1.35, 0.05, creamMat);
    posterAt('社区公告', '星港公寓 · 住户须知', 2.4, 1.1, '#0e1622', '#cfe3ff', -0.2, 2.0, zB + 0.16, 0);
    var spSign = textSign('星港公寓', 'STARPORT RESIDENCES · 24H', 3.0, 0.82, '#0b1420', '#dce8ff', '#69a8ff');
    spSign.position.set(0.2, 2.6, zB + 0.12); g.add(spSign);
  } else {
    /* 雾港咖啡楼：咖啡吧台、咖啡机、糕点柜、圆桌与菜单黑板 */
    boxB(xR - 0.95, 0.11 + 0.56, -0.2, 1.0, 1.1, 3.4, woodMat, 0.52, 1.75);
    box(xR - 0.95, 0.11 + 1.17, -0.2, 1.08, 0.07, 3.5, darkMat);
    box(xR - 0.95, 0.11 + 0.72, 1.6, 0.9, 0.05, 0.03, accentMat);
    /* 咖啡机 */
    box(xR - 0.95, 1.62, 0.2, 0.5, 0.55, 0.7, steelMat);
    box(xR - 0.95, 1.42, 1.08, 0.44, 0.1, 0.46, darkMat);
    cylB(xR - 0.68, 1.8, 0.2, 0.05, 0.05, 0.34, steelMat, 10);
    box(xR - 1.2, 1.85, 0.2, 0.06, 0.22, 0.5, darkMat);
    for (var cu = 0; cu < 4; cu++) cylB(xR - 1.2, 1.25, -1.2 + cu * 0.28, 0.075, 0.06, 0.14, creamMat, 10);
    /* 糕点柜 */
    box(xR - 0.95, 1.5, -1.15, 0.42, 0.5, 1.1, glassMat);
    box(xR - 0.95, 1.22, -1.15, 0.5, 0.1, 1.2, steelMat);
    for (var pa = 0; pa < 3; pa++) sphere(xR - 0.95, 1.42, -1.55 + pa * 0.4, 0.14, new T.MeshStandardMaterial({ color: [0xd9a05b, 0xff9fb5, 0x8a5a3a][pa], roughness: 0.7 }), 1.4, 0.7, 1);
    /* 圆桌 */
    function cafeTable(tx, tz) {
      cylB(tx, 0.11 + 0.72, tz, 0.42, 0.42, 0.07, woodMat, 16, 0.42);
      cylB(tx, 0.11 + 0.36, tz, 0.05, 0.07, 0.7, trimMat, 8);
      chair(tx - 0.9, tz, Math.PI / 2, darkMat); chair(tx + 0.9, tz, -Math.PI / 2, darkMat);
      cylB(tx, 0.96, tz, 0.075, 0.06, 0.14, creamMat, 10);
    }
    cafeTable(xL + 1.65, -1.3); cafeTable(xL + 1.65, 0.5); cafeTable(xL + 1.65, 2.2);
    var menu = poster('雾港咖啡', 'MIST HARBOR COFFEE · 手冲 · 拿铁 · 可颂', 2.4, 1.0, '#101a12', '#f2e9c9'); menu.position.set(xR - 3.4, 2.3, zB + 0.1); g.add(menu);
    var cafeSign = textSign('雾港咖啡楼', 'MIST HARBOR COFFEE', 3.2, 0.85, '#150f09', '#ffe6c8', '#ffb26a');
    cafeSign.position.set(0.2, 2.52, zB + 0.12); g.add(cafeSign);
    for (var pl2 = 0; pl2 < 3; pl2++) {
      var lamp2 = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), new T.MeshBasicMaterial({ color: 0xffe3b0 })); lamp2.position.set(xR - 1.05, 2.35, -1.2 + pl2 * 1.0); g.add(lamp2);
      box(xR - 1.05, 2.65, -1.2 + pl2 * 1.0, 0.02, 0.6, 0.02, trimMat);
    }
    boxB(0.9, 1.0, 2.6, 0.9, 1.0, 0.8, new T.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 }), 0.46, 0.4);
  }

  var room = { group: g, ox: ox, oz: oz, rw: rw, rd: rd, rh: rh, blocks: blocks, name: b.name, theme: theme, lightColor: info.light };
  rooms[b.idx] = room;
  return room;
}


  function normalizeRoom(room, x, z, r) {
    var lx = Math.max(-room.rw / 2 + 0.5, Math.min(room.rw / 2 - 0.5, x - room.ox));
    var lz = Math.max(-room.rd / 2 + 0.5, Math.min(room.rd / 2 - 0.5, z - room.oz));
    for (var i = 0; i < room.blocks.length; i++) {
      var R = room.blocks[i];
      if (lx > R.x1 - r && lx < R.x2 + r && lz > R.z1 - r && lz < R.z2 + r) {
        var dl = lx - (R.x1 - r), dr = (R.x2 + r) - lx, dtp = lz - (R.z1 - r), db = (R.z2 + r) - lz;
        var m = Math.min(dl, dr, dtp, db);
        if (m === dl) lx = R.x1 - r; else if (m === dr) lx = R.x2 + r; else if (m === dtp) lz = R.z1 - r; else lz = R.z2 + r;
      }
    }
    return { x: lx + room.ox, z: lz + room.oz };
  }
  function nearestDoor(r) {
    var best = null, bd = r * r;
    var px = player.inCar ? player.inCar.x : player.pos.x, pz = player.inCar ? player.inCar.z : player.pos.z;
    for (var i = 0; i < BUILDINGS.length; i++) {
      var b = BUILDINGS[i]; var dx = b.doorX - px, dz = b.doorZ - pz, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function enter(b) {
    if (active || player.inCar || state !== 'playing') return false;
    var room = buildRoom(b);
    active = b; savedView = (typeof viewMode !== 'undefined') ? viewMode : 2;
    if (typeof viewMode !== 'undefined') viewMode = 2;
    room.group.visible = true;
    if (room.lightColor !== undefined) roomLight.color.setHex(room.lightColor);
    roomLight.position.set(room.ox, 2.7, room.oz); roomLight.visible = true;
    player.pos.set(room.ox, GROUND_Y, room.oz + room.rd / 2 - 1.5);
    player.vx = player.vz = player.vy = 0; player.onGround = true;
    if (typeof camYaw !== 'undefined') camYaw = 0;
    if (typeof camPitch !== 'undefined') camPitch = 0.06;
    playerObj.group.visible = true; playerObj.group.position.copy(player.pos);
    if (typeof syncToggleBtns === 'function') syncToggleBtns();
    toast('进入 ' + b.name + ' 大堂 · 第一人称参观 · 门口按 F / E 离开', 2600);
    updateHud();
    return true;
  }
  function nearExit() {
    if (!active) return false;
    var room = rooms[active.idx];
    var lx = player.pos.x - room.ox, lz = player.pos.z - room.oz;
    return lz > room.rd / 2 - 1.5 && Math.abs(lx) < 1.5;
  }
  function leave() {
    if (!active) return false;
    var b = active, room = rooms[b.idx];
    active = null; room.group.visible = false; roomLight.visible = false;
    if (typeof viewMode !== 'undefined') viewMode = savedView;
    var ox = b.doorX + b.nx * 1.5, oz = b.doorZ + b.nz * 1.5;
    var res = resolveCircle(ox, oz, 0.5);
    player.pos.set(res.x, GROUND_Y, res.z);
    player.vx = player.vz = player.vy = 0; player.onGround = true;
    player.yaw = Math.atan2(b.nx, b.nz);
    if (typeof camYaw !== 'undefined') camYaw = Math.atan2(-b.nx, -b.nz);
    if (typeof camPitch !== 'undefined') camPitch = 0.2;
    playerObj.group.visible = true; playerObj.group.position.copy(player.pos); playerObj.group.rotation.y = player.yaw;
    if (typeof syncToggleBtns === 'function') syncToggleBtns();
    toast('离开 ' + b.name, 1300);
    updateHud();
    return true;
  }
  function nearShop() {
    if (!active) return null;
    var theme = active.idx % 16;
    if (theme !== 7 && theme !== 15) return null;
    var room = rooms[active.idx];
    var lx = player.pos.x - room.ox, lz = player.pos.z - room.oz;
    var cx = theme === 7 ? room.rw / 2 - 1.45 : room.rw / 2 - 1.65;
    var cz = theme === 7 ? 0.2 : -0.2;
    if (Math.hypot(lx - cx, lz - cz) < 2.9) return { kind: theme === 7 ? 'store' : 'cafe', name: active.name };
    return null;
  }
  function promptText() {
    if (state !== 'playing') return '';
    var touch = typeof isTouch === 'function' && isTouch();
    var key = touch ? '主按钮' : 'F / E';
    if (active) {
      var shop = nearShop();
      if (shop) return key + (shop.kind === 'store' ? ' 选购商品 · ' : ' 点单 · ') + shop.name;
      return nearExit() ? (key + ' 离开 ' + active.name) : active.name + ' 大堂 · 自由参观';
    }
    if (player.inCar) return '';
    var b = nearestDoor(2.8);
    if (b) return key + ' 进入 ' + b.name;
    return '';
  }
  function handleInteract() {
    if (state !== 'playing') return false;
    if (active) {
      var shop = nearShop();
      if (shop) { if (typeof SHOP !== 'undefined') SHOP.open(shop.kind, shop.name); return true; }
      if (nearExit()) leave();
      return true;
    }
    if (player.inCar) return false;
    var b = nearestDoor(2.8);
    if (b) { enter(b); return true; }
    return false;
  }
  function resolve(x, z, r) {
    if (!active) return null;
    return normalizeRoom(rooms[active.idx], x, z, r);
  }
  function isInside() { return !!active; }
  return { handleInteract: handleInteract, promptText: promptText, resolve: resolve, isInside: isInside, enter: enter, leave: leave, buildings: BUILDINGS };
})();


/* ============================================================================
   商店 / 咖啡厅 —— 支持购买商品（百货：防弹衣 / 医疗包 / 弹药；咖啡：饮品与餐点）
   ============================================================================ */
var SHOP = (function () {
  var items = {
    store: [
      { id: 'armor', name: '防弹衣', icon: '🛡', desc: '护甲回满 100', price: 150, apply: function () { player.armor = 100; } },
      { id: 'med', name: '医疗包', icon: '💊', desc: '生命值 +45', price: 45, apply: function () { player.health = Math.min(100, player.health + 45); } },
      { id: 'smgammo', name: '冲锋枪弹药 ×60', icon: '🔫', desc: '冲锋枪备弹 +60', price: 30, apply: function () { wstates[1].reserve += 60; } },
      { id: 'sniperammo', name: '狙击枪弹药 ×5', icon: '🎯', desc: '狙击枪备弹 +5', price: 35, apply: function () { wstates[4].reserve += 5; } }
    ],
    cafe: [
      { id: 'coffee', name: '手冲咖啡', icon: '☕', desc: '生命值 +20', price: 12, apply: function () { player.health = Math.min(100, player.health + 20); } },
      { id: 'latte', name: '拿铁', icon: '🥛', desc: '生命值 +30', price: 16, apply: function () { player.health = Math.min(100, player.health + 30); } },
      { id: 'croissant', name: '可颂', icon: '🥐', desc: '生命值 +15', price: 9, apply: function () { player.health = Math.min(100, player.health + 15); } },
      { id: 'combo', name: '咖啡 + 可颂套餐', icon: '🍱', desc: '生命值 +45', price: 20, apply: function () { player.health = Math.min(100, player.health + 45); } }
    ]
  };
  var curKind = null, curName = '', open = false;
  function render() {
    var list = document.getElementById('shop-items'); if (!list) return;
    var moneyEl = document.getElementById('shop-money'); if (moneyEl) moneyEl.textContent = '$' + Math.floor(player.money);
    list.innerHTML = '';
    items[curKind].forEach(function (it) {
      var row = document.createElement('button');
      row.type = 'button'; row.className = 'shop-item' + (player.money < it.price ? ' poor' : '');
      row.dataset.id = it.id;
      row.innerHTML = '<span class="shop-ico">' + it.icon + '</span><span class="shop-txt"><b>' + it.name + '</b><small>' + it.desc + '</small></span><span class="shop-price">$' + it.price + '</span>';
      row.addEventListener('click', function () { buy(it.id); });
      list.appendChild(row);
    });
  }
  function show(kind, name) {
    curKind = kind; curName = name; open = true;
    var t = document.getElementById('shop-title'); if (t) t.textContent = name;
    var p = document.getElementById('shop-panel'); if (p) p.classList.add('show');
    render();
  }
  function close() {
    open = false; curKind = null;
    var p = document.getElementById('shop-panel'); if (p) p.classList.remove('show');
  }
  function buy(id) {
    if (!open || !curKind) return false;
    var list = items[curKind], it = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { it = list[i]; break; }
    if (!it) return false;
    if (player.money < it.price) { toast('余额不足 · 需要 $' + it.price, 1500); return false; }
    player.money -= it.price;
    it.apply();
    toast('已购买：' + it.name + '（-$' + it.price + '）', 1700);
    if (typeof updateHud === 'function') updateHud();
    render();
    return true;
  }
  function initUi() {
    var c = document.getElementById('shop-close'); if (c) c.addEventListener('click', close);
    var p = document.getElementById('shop-panel'); if (p) p.addEventListener('click', function (e) { if (e.target === p) close(); });
  }
  initUi();
  return { open: show, close: close, buy: buy, items: items };
})();
MARKINGS.build();
TRANSIT.init();

function spawnTrafficCarNear(x, z) {
  if (typeof TRAFFIC !== 'undefined' && TRAFFIC.spawnOne) TRAFFIC.spawnOne();
}
function updateCars(dt, playing) {
  for (var i = 0; i < cars.length; i++) {
    var c = cars[i];
    if (c.hitCd > 0) c.hitCd -= dt;
    if (c.mode === 'player') continue;
    if (c.mode === 'traffic' && c.ai && c.ai.fromId !== undefined) {
      TRAFFIC.updateVehicle(c, dt);
      if (playing && !player.inCar) {
        var ppOut = pushOutOfCar(c, player.pos.x, player.pos.z, 0.42);
        if (ppOut) {
          player.pos.x = ppOut.x; player.pos.z = ppOut.z;
          if (c.speed > 1.2 && c.hitCd <= 0) {
            damagePlayer(clamp(c.speed * 2.2, 6, 26), { x: c.x, z: c.z });
            c.hitCd = 0.8; c.speed *= 0.4;
            player.vx += Math.sin(c.yaw) * c.speed * 0.9; player.vz += Math.cos(c.yaw) * c.speed * 0.9;
          }
        }
      }
    } else if (c.mode === 'traffic') {
      // 首次初始化前沿用旧逻辑：朝前滑行
      if (c.ai) {
        var ax = c.ai.axis === 'x' ? c.ai.dir : 0, az = c.ai.axis === 'z' ? c.ai.dir : 0;
        c.x += ax * c.ai.speed * dt; c.z += az * c.ai.speed * dt;
      }
    }
    if (c.mode === 'parked' && (Math.abs(c.vx || 0) > 0.02 || Math.abs(c.vz || 0) > 0.02)) {
      c.x += c.vx * dt; c.z += c.vz * dt;
      var dec = Math.exp(-2.8 * dt); c.vx *= dec; c.vz *= dec;
      if (Math.hypot(c.vx, c.vz) < 0.05) { c.vx = 0; c.vz = 0; }
      if (Math.abs(c.x) > WORLD_LIM - 1) { c.x = clamp(c.x, -(WORLD_LIM - 1), WORLD_LIM - 1); c.vx *= -0.3; }
      if (Math.abs(c.z) > WORLD_LIM - 1) { c.z = clamp(c.z, -(WORLD_LIM - 1), WORLD_LIM - 1); c.vz *= -0.3; }
    }
    updateCarVisual(c, dt, performance.now() * 0.001);
  }
}
function updateCarVisual(c, dt, nowS) {
  if (c.mode !== 'wreck') { c.group.position.set(c.x, 0, c.z); c.group.rotation.y = c.yaw; }
  var roll = c.roll || 0, pitch = c.pitch || 0;
  c.chassis.rotation.z = lerp(c.chassis.rotation.z, roll, 1 - Math.exp(-9 * dt));
  c.chassis.rotation.x = lerp(c.chassis.rotation.x, pitch, 1 - Math.exp(-9 * dt));
  c.chassis.position.y = lerp(c.chassis.position.y || 0, 0.012 + Math.abs(c.roll || 0) * 0.02, 1 - Math.exp(-9 * dt));
  if (c.mode !== 'wreck') {
    var spin = (c.speed || 0) * dt / 0.37;
    c.wheelRot += spin;
    for (var i = 0; i < c.wheels.length; i++) {
      var w = c.wheels[i];
      w.spin.rotation.x = c.wheelRot;
      if (w.front) w.pivot.rotation.y = (c.steer || 0) * 0.55;
    }
  }
  var swRef = c.chassis && c.chassis.userData && c.chassis.userData.steerWheel;
  if (swRef) swRef.rotation.z = -(c.steer || 0) * 2.2;
  var wrecked = c.mode === 'wreck';
  if (c.policeBlue && c.policeBlue.length) {
    var pPhase = Math.floor(nowS * 9) % 2;
    var hiP = 4.2 + Math.sin(nowS * 20) * 0.6, loP = 0.25;
    for (var pb = 0; pb < c.policeBlue.length; pb++) c.policeBlue[pb].emissiveIntensity = pPhase ? hiP : loP;
    for (var pr = 0; pr < c.policeRed.length; pr++) c.policeRed[pr].emissiveIntensity = pPhase ? loP : hiP;
  }
  if (c.tailMat) c.tailMat.emissiveIntensity = c.braking ? 3.4 + Math.sin(nowS * 20) * 0.5 : (c.mode === 'player' ? 1.8 : 1.45);
  if (c.headMat) c.headMat.emissiveIntensity = wrecked ? 0 : 2.6;
  // 受击闪白
  c.flashT = (c.flashT || 0) - dt;
  if (c.bodyMat && c.bodyMat.emissive) {
    if (c.flashT > 0 && !wrecked) { c.bodyMat.emissive.setHex(0xffd27a); c.bodyMat.emissiveIntensity = 1.2 + c.flashT * 9; }
    else if (c.bodyMat.emissiveIntensity) { c.bodyMat.emissive.setHex(0x000000); c.bodyMat.emissiveIntensity = 0; }
  }
  if (c.mode === 'player') {
    spawnCarSmoke(c, nowS, dt);
  }
  if (wrecked) {
    c.smokeT = (c.smokeT || 0) - dt;
    if (c.smokeT <= 0) {
      c.smokeT = 0.14;
      spawnSmoke(c.x + rand(-0.5, 0.5), 1.0, c.z + rand(-0.5, 0.5), 2.2);
    }
  } else if (c.health < 60) {
    // 受损冒烟：血越少烟越浓，低于 30% 带火星
    c.smokeT = (c.smokeT || 0) - dt;
    if (c.smokeT <= 0) {
      var heavy = c.health < 30;
      c.smokeT = heavy ? 0.07 : 0.16;
      var hx = c.x + Math.sin(c.yaw) * 1.55, hz = c.z + Math.cos(c.yaw) * 1.55;
      spawnSmoke(hx, 1.15, hz, heavy ? 2.4 : 1.4);
      if (heavy) {
        FX.emit(hx + rand(-0.2, 0.2), 1.05, hz + rand(-0.2, 0.2), rand(-0.5, 0.5), rand(0.8, 1.8), rand(-0.5, 0.5), rand(0.2, 0.4), 0.3, 0.05, 0.9, 0xff8a2a, true, -2, 1);
        if (Math.random() < 0.35) spawnSparks(hx, 1.0, hz, 2);
      }
    }
  }
  if (c.glow && c.glow.material && c.mode === 'player') {
    c.glow.material.opacity = 0.2 + Math.sin(nowS * 2.2 + c.x * 0.1) * 0.05;
  }
}
function spawnCarSmoke(c, nowS, dt) {
  var speed = Math.hypot(c.vx || 0, c.vz || 0);
  var drift = Math.abs(c.slip || 0);
  if (speed < 3 && !(c.brakeSmoke)) return;
  var rate = drift > 0.35 ? 0.03 : (c.brakeSmoke ? 0.05 : 0.12);
  c.smokeAcc = (c.smokeAcc || 0) + dt;
  if (c.smokeAcc < rate) return;
  c.smokeAcc = 0;
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);
  for (var s = -1; s <= 1; s += 2) {
    var wx = c.x - fx * 1.4 + lx * s * 0.9, wz = c.z - fz * 1.4 + lz * s * 0.9;
    if (drift > 0.35 || c.brakeSmoke) spawnSmoke(wx, 0.35, wz, 1.6);
    else FX.emit(wx, 0.3, wz, rand(-0.5, 0.5), rand(0.2, 0.7), rand(-0.5, 0.5), 0.35, 0.35, 1.2, 0.12, 0x9aa6bd, false, -0.1, 2);
  }
}
function carHitTest(c, x, z) {
  var dx = x - c.x, dz = z - c.z;
  var cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  var lx = cs * dx - sn * dz;
  var lz = sn * dx + cs * dz;
  var halfW = ((c.spec && c.spec.width) || 1.86) / 2 + 0.22;
  var front = ((c.spec && c.spec.frontZ) || 2.3) + 0.1;
  var rear = ((c.spec && c.spec.rearZ) || -2.3) - 0.1;
  return Math.abs(lx) < halfW && lz < front && lz > rear;
}
function carCoversPoint(c, x, z, pad) {
  // 按真实车壳（带朝向的矩形）+ 目标自身半径判定，pad 为目标的半宽
  var dx = x - c.x, dz = z - c.z;
  var cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  var lx = cs * dx - sn * dz;
  var lz = sn * dx + cs * dz;
  var spec = c.spec || {};
  var halfW = (spec.width || 1.86) / 2 + (pad || 0);
  var front = (spec.frontZ || 2.3) + (pad || 0);
  var rear = (spec.rearZ || -2.3) - (pad || 0);
  return Math.abs(lx) < halfW && lz < front && lz > rear;
}
function carOBB(c, pad) {
  var spec = c.spec || {};
  var hw = (spec.width || 1.86) / 2 + (pad || 0);
  var hf = (spec.frontZ || 2.3) + (pad || 0), hr = (spec.rearZ || -2.3) - (pad || 0);
  var sn = Math.sin(c.yaw || 0), cs = Math.cos(c.yaw || 0);
  var mid = (hf + hr) / 2, hl = (hf - hr) / 2;
  return { cx: c.x + sn * mid, cz: c.z + cs * mid, sn: sn, cs: cs, hw: hw, hl: hl };
}
function obbOverlap(A, B) {
  var axes = [[A.sn, A.cs], [A.cs, -A.sn], [B.sn, B.cs], [B.cs, -B.sn]];
  var dx = B.cx - A.cx, dz = B.cz - A.cz;
  var best = 1e9, bx = 0, bz = 0;
  for (var i = 0; i < 4; i++) {
    var ax = axes[i][0], az = axes[i][1];
    var ra = A.hw * Math.abs(ax * A.cs - az * A.sn) + A.hl * Math.abs(ax * A.sn + az * A.cs);
    var rb = B.hw * Math.abs(ax * B.cs - az * B.sn) + B.hl * Math.abs(ax * B.sn + az * B.cs);
    var d = dx * ax + dz * az, dist = Math.abs(d);
    var ov = ra + rb - dist;
    if (ov <= 0) return null;
    if (ov < best) { best = ov; var sgn = d < 0 ? -1 : 1; bx = ax * sgn; bz = az * sgn; }
  }
  return { x: bx, z: bz, depth: best };
}
function pushOutOfCar(c, px, pz, r) {
  var spec = c.spec || {};
  var dx = px - c.x, dz = pz - c.z;
  var cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0);
  var lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  var halfW = (spec.width || 1.86) / 2 + r;
  var front = (spec.frontZ || 2.3) + r, rear = (spec.rearZ || -2.3) - r;
  if (Math.abs(lx) >= halfW || lz <= rear || lz >= front) return null;
  var dL = lx + halfW, dR = halfW - lx, dF = front - lz, dB = lz - rear;
  var m = Math.min(dL, dR, dF, dB);
  if (m === dL) lx = -halfW; else if (m === dR) lx = halfW; else if (m === dF) lz = front; else lz = rear;
  return { x: c.x + cs * lx + sn * lz, z: c.z - sn * lx + cs * lz };
}
function nearestRoadInfo(x, z) {
  var best = null;
  for (var i = 0; i < ROADS.length; i++) {
    var r = ROADS[i];
    if (Math.abs(x - r) < (best ? best.dist : 99)) best = { axis: 'z', road: r, dist: Math.abs(x - r), fixed: r };
    if (Math.abs(z - r) < (best ? best.dist : 99)) best = { axis: 'x', road: r, dist: Math.abs(z - r), fixed: r };
  }
  if (best && best.dist < 8.2) {
    var av = Math.abs(best.fixed);
    best.limit = av === 130 ? 15 : (av === 26 || av === 78 ? 13 : 10.5);
  } else if (best) { best.onRoad = false; best.limit = 8; best.dist = best.dist; }
  if (best) best.onRoad = best.dist < 8.2;
  return best;
}
function damageCarPart(c, part, dmg) {
  if (!c.damage) c.damage = { engine: 0, tires: 0, trans: 0 };
  c.damage[part] = clamp((c.damage[part] || 0) + dmg, 0, 100);
}
function finePlayer(amount, msg) {
  var paid = Math.min(player.money, amount);
  player.money -= paid;
  toast(msg + '  -$' + Math.round(paid), 2200);
  if (typeof sfxClick === 'function') sfxClick();
  updateHud();
}
function updateDriving(dt) {
  var c = player.inCar;
  if (!c) return;
  var spec = c.spec || { width: 1.86, frontZ: 2.3, rearZ: -2.3 };
  var phys = c.phys || CAR_PHYS.sedan;
  var steer = clamp(-input.moveX, -1, 1);
  var throttle = clamp(input.moveY, -1, 1);
  c.steer = lerp(c.steer || 0, steer, clamp((8 + (phys.steer || 1) * 2) * dt, 0, 1));
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);
  var speedF = c.vx * fx + c.vz * fz;
  var speedL = c.vx * lx + c.vz * lz;
  var dmgE = 1 - 0.42 * ((c.damage && c.damage.engine) || 0) / 100;
  var dmgT = 1 - 0.35 * ((c.damage && c.damage.trans) || 0) / 100;
  var dmgW = 1 - 0.38 * ((c.damage && c.damage.tires) || 0) / 100;
  var road = nearestRoadInfo(c.x, c.z);
  var offroadK = road && road.onRoad ? 1 : (phys.offroad || 0.8);
  var MAXF = (phys.maxSpeed || 38) * dmgE * dmgT * offroadK;
  if (c.fuelType !== 'human' && (c.fuel || 0) <= 0) MAXF = 0;
  if (c.isBike) MAXF = Math.min(MAXF, 15);
  var ACC = (phys.accel || 10) * dmgE * (c.fuelType !== 'human' && (c.fuel || 0) <= 0 ? 0 : 1) * (c.isBike ? 1 : 1);
  var BRK = (phys.brake || 31) * (0.7 + 0.3 * dmgW);
  // 油门 / 刹车 / 倒车
  if (throttle > 0.05) {
    if (speedF < MAXF) {
      var driveK = phys.drive === 'awd' ? 1.0 : 1.0;
      c.vx += fx * ACC * throttle * driveK * dt; c.vz += fz * ACC * throttle * driveK * dt;
    }
  } else if (throttle < -0.05) {
    if (speedF > 0.5) { c.vx -= fx * BRK * (-throttle) * dt; c.vz -= fz * BRK * (-throttle) * dt; }
    else if (speedF > -12) { c.vx += fx * ACC * 0.62 * throttle * dt; c.vz += fz * ACC * 0.62 * throttle * dt; }
  }
  var braking = (throttle < -0.05 && speedF > 0.5);
  var sp0 = Math.hypot(c.vx, c.vz);
  var dragK = throttle > 0.05 ? 0.10 : (braking ? 0.22 : (throttle < -0.05 ? 0.16 : 0.48));
  dragK += sp0 * sp0 * 0.0009;
  if (!offroadK || offroadK < 0.95) dragK += (1 - offroadK) * 0.9;
  var drag = Math.exp(-dragK * dt);
  c.vx *= drag; c.vz *= drag;
  // 横向抓地 / 手刹漂移
  var brakeSmokeOn = false;
  var grip = (phys.grip || 6.5) * dmgW;
  if (input.handbrake) {
    c.vx -= lx * speedL * Math.min(1, 1.0 * dt);
    c.vz -= lz * speedL * Math.min(1, 1.0 * dt);
    if (Math.abs(speedF) > 6) {
      c.yaw += c.steer * (speedF < 0 ? -1 : 1) * 2.4 * dt * clamp(Math.abs(speedF) / 10, 0, 1);
      brakeSmokeOn = true;
    }
  } else {
    c.vx -= lx * speedL * Math.min(1, grip * dt);
    c.vz -= lz * speedL * Math.min(1, grip * dt);
  }
  // 转向（自行车模型）
  var speedNow = c.vx * fx + c.vz * fz;
  var maxTurn = (2.55 + (phys.steer || 1) * 0.25) * (c.isBike ? 1.25 : 1);
  var turnRate = c.steer * clamp(Math.abs(speedNow) / 5, 0, 1) * (maxTurn - clamp(Math.abs(speedNow) / Math.max(6, MAXF) * 1.05, 0, 0.95)) * (speedNow < 0 ? -1 : 1);
  c.yaw += turnRate * dt;
  var sp = Math.hypot(c.vx, c.vz);
  if (sp > MAXF && MAXF > 0) { c.vx *= MAXF / sp; c.vz *= MAXF / sp; sp = MAXF; }
  if (sp < 0.02 && Math.abs(throttle) < 0.05) { c.vx = 0; c.vz = 0; }
  var sp2 = Math.hypot(c.vx, c.vz);
  c.slip = sp2 > 2 ? Math.asin(clamp(speedL / sp2, -1, 1)) : 0;
  c.brakeSmoke = brakeSmokeOn;
  // 油电消耗
  if (c.fuelType !== 'human' && c.fuelMax > 0) {
    if (Math.abs(throttle) > 0.03) {
      var burn = (phys.burn || 0.07) * (0.18 + Math.abs(throttle) * 0.85 + sp2 * 0.015) * dt;
      if (c.damage && c.damage.engine > 50) burn *= 1.35;
      c.fuel = Math.max(0, (c.fuel || 0) - burn);
    }
    if (c.fuel <= 0 && !c._emptyWarned) {
      c._emptyWarned = true;
      toast(c.fuelType === 'ev' ? '电量耗尽！去充电站补能' : '燃油耗尽！去加油站加油', 2600);
    }
    if (c.fuel > c.fuelMax * 0.05) c._emptyWarned = false;
  }
  // 能量站补能
  var refuelling = false;
  for (var si = 0; si < TRAFFIC.stations.length; si++) {
    var st = TRAFFIC.stations[si];
    var wantType = st.type === 'gas' ? 'gas' : 'ev';
    if (!c.fuelMax || c.fuelType !== wantType) continue;
    if (Math.hypot(c.x - st.x, c.z - st.z) > 6.2) continue;
    if (sp2 > 1.2) continue;
    refuelling = true;
    if (c.fuel < c.fuelMax - 0.01 && player.money > 0.2) {
      var add = Math.min(7.0 * dt, c.fuelMax - c.fuel);
      c.fuel += add;
      player.money = Math.max(0, player.money - add * (st.type === 'gas' ? 0.65 : 0.55));
      if (!c._refuelToastT || trafficClock - c._refuelToastT > 3) { c._refuelToastT = trafficClock; toast((st.type === 'gas' ? '加油中… ' : '充电中… ') + Math.round(c.fuel) + ' / ' + Math.round(c.fuelMax), 1400); }
    } else if (c.fuel >= c.fuelMax - 0.01) {
      if (!c._fullToastT || trafficClock - c._fullToastT > 5) { c._fullToastT = trafficClock; toast(st.name + ' · 已加满', 1400); }
    }
    break;
  }
  // 车体多点碰撞
  var fx2 = Math.sin(c.yaw), fz2 = Math.cos(c.yaw);
  var lx2 = Math.cos(c.yaw), lz2 = -Math.sin(c.yaw);
  var hw = (spec.width || 1.86) / 2 - 0.04, fz3 = spec.frontZ || 2.3, rz3 = spec.rearZ || -2.3;
  var probes = [[0, fz3 - 0.1], [0, rz3 + 0.1], [hw, 0], [-hw, 0], [hw * 0.75, fz3 * 0.68], [-hw * 0.75, fz3 * 0.68], [hw * 0.75, rz3 * 0.68], [-hw * 0.75, rz3 * 0.68]];
  var hit = null;
  for (var pi = 0; pi < probes.length && !hit; pi++) {
    var wx = c.x + fx2 * probes[pi][1] + lx2 * probes[pi][0];
    var wz = c.z + fz2 * probes[pi][1] + lz2 * probes[pi][0];
    var res = resolveCircle(wx, wz, 0.5);
    if (res.x !== wx || res.z !== wz) hit = { x: res.x - wx, z: res.z - wz };
  }
  if (hit) {
    var hl = Math.hypot(hit.x, hit.z) || 1;
    var nx = hit.x / hl, nz = hit.z / hl;
    var vn = c.vx * nx + c.vz * nz;
    var impact = Math.max(0, -vn);
    c.x += nx * Math.min(0.8, hl);
    c.z += nz * Math.min(0.8, hl);
    if (vn < 0) {
      c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35;
      c.vx *= 0.86; c.vz *= 0.86;
    }
    if (impact > 6) {
      damageCar(c, impact * 1.3);
      if (impact > 9) {
        var part = (Math.random() < 0.45 ? 'engine' : (Math.random() < 0.5 ? 'tires' : 'trans'));
        damageCarPart(c, part, impact * 1.4);
        if (part === 'tires') toast('轮胎受损！抓地力下降', 1600);
        else if (part === 'engine') toast('引擎受损！动力下降', 1600);
        else toast('变速箱受损！', 1600);
      }
      spawnSparks(c.x + fx2 * (fz3 * 0.8), 0.7, c.z + fz2 * (fz3 * 0.8), 8);
      sfxCrash();
      shakeT = Math.max(shakeT, Math.min(0.35, impact * 0.014));
    }
  }
  if (Math.abs(c.x) > WORLD_LIM - 1) { c.x = clamp(c.x, -(WORLD_LIM - 1), WORLD_LIM - 1); c.vx *= -0.3; }
  if (Math.abs(c.z) > WORLD_LIM - 1) { c.z = clamp(c.z, -(WORLD_LIM - 1), WORLD_LIM - 1); c.vz *= -0.3; }
  // 车辆互撞：OBB SAT 分离 + 冲量响应（车流/公交/停放车全部参与）
  if (!c.hitCd) c.hitCd = 0;
  if (c.hitCd > 0) c.hitCd -= dt;
  var obbA = carOBB(c, 0.02);
  for (var oi = 0; oi < cars.length; oi++) {
    var o = cars[oi];
    if (o === c) continue;
    var odx = o.x - c.x, odz = o.z - c.z;
    if (odx * odx + odz * odz > 64) continue;
    var obbB = carOBB(o, 0.02);
    var mtv = obbOverlap(obbA, obbB);
    if (!mtv) continue;
    var heavy = o.isBus || o.mode === 'bus';
    var mvA = heavy ? 0.92 : 0.62, mvB = heavy ? 0.08 : 0.38;
    c.x -= mtv.x * mtv.depth * mvA; c.z -= mtv.z * mtv.depth * mvA;
    if (o.mode === 'parked' || o.mode === 'wreck') { o.x += mtv.x * mtv.depth * mvB; o.z += mtv.z * mtv.depth * mvB; }
    else if (!heavy) { o.x += mtv.x * mtv.depth * mvB; o.z += mtv.z * mtv.depth * mvB; }
    // 相对法向速度：>0 表示正在互相靠近
    var vrel = (c.vx - (o.vx || 0)) * mtv.x + (c.vz - (o.vz || 0)) * mtv.z;
    if (vrel > 0) {
      c.vx -= mtv.x * vrel * 0.78; c.vz -= mtv.z * vrel * 0.78;
      if (!heavy) {
        if (o.mode === 'parked' || o.mode === 'wreck' || o.mode === 'player') {
          o.vx = (o.vx || 0) + mtv.x * vrel * 0.55; o.vz = (o.vz || 0) + mtv.z * vrel * 0.55;
        } else if (o.mode === 'traffic' || o.mode === 'bus') {
          if (o.ai) TRAFFIC.addHazard(o.x, o.z, 14, 4.5, 20);
          o.speed = Math.max(0, (o.speed || 0) - vrel * 0.5);
        }
      }
      if ((c.hitCd || 0) <= 0) {
        c.hitCd = 0.32; o.hitCd = 0.42;
        if (vrel > 3) {
          damageCar(o, vrel * 0.6);
          damageCar(c, vrel * 0.3);
          if (vrel > 12) { damageCarPart(c, 'engine', vrel * 0.5); damageCarPart(o, 'engine', vrel * 0.5); }
          sfxCrash();
          spawnSparks((c.x + o.x) / 2, 0.8, (c.z + o.z) / 2, 7);
          if (vrel > 12) shakeT = Math.max(shakeT, 0.3);
        }
      }
    }
    obbA = carOBB(c, 0.02);
  }
  // 行人：高速撞飞；低速推开，不穿模
  var curSpeed = Math.hypot(c.vx, c.vz);
  for (var i = 0; i < peds.length; i++) {
    var pd = peds[i]; if (pd.dead) continue;
    if (carCoversPoint(c, pd.pos.x, pd.pos.z, 0.32)) {
      if (curSpeed > 5) {
        killPed(pd, true, c.vx * 0.9, c.vz * 0.9);
        c.vx *= 0.94; c.vz *= 0.94;
        spawnSparks(pd.pos.x, 1.0, pd.pos.z, 4);
      } else {
        var pdx = pd.pos.x - c.x, pdz = pd.pos.z - c.z;
        var pl = Math.hypot(pdx, pdz) || 1;
        pd.pos.x += pdx / pl * 0.8; pd.pos.z += pdz / pl * 0.8;
        var prr = resolveCircle(pd.pos.x, pd.pos.z, 0.35); pd.pos.x = prr.x; pd.pos.z = prr.z;
      }
    }
  }
  // 敌人
  for (var e2 = 0; e2 < enemies.length; e2++) {
    var en = enemies[e2]; if (en.dead) continue;
    if (curSpeed > 5 && carCoversPoint(c, en.pos.x, en.pos.z, 0.3)) {
      damageEnemy(en, curSpeed * 3.0);
      c.vx *= 0.9; c.vz *= 0.9;
    }
  }
  // 交通违章：超速 / 闯红灯 / 逆行
  var kmh = Math.round(curSpeed * 3.6);
  c._limitMs = road && road.onRoad ? road.limit : 8;
  var over = curSpeed > c._limitMs + 2.2;
  c._speedT = over ? (c._speedT || 0) + dt : 0;
  if (c._speedT > 1.6 && trafficClock - (c._speedFineT || -99) > 12) {
    c._speedFineT = trafficClock; c._speedT = 0;
    finePlayer(60, '超速 ' + Math.round(c._limitMs * 3.6) + ' 限速 / ' + kmh + ' km/h');
  }
  // 闯红灯：对前方最近信号路口做判断
  c._sigT = (c._sigT || 0) - dt;
  if (road && road.onRoad && curSpeed > 2.5 && c._sigT <= 0) {
    var ndFront = null, bestAhead = 14;
    var dirx = Math.sin(c.yaw), dirz = Math.cos(c.yaw);
    for (var ni = 0; ni < TRAFFIC.nodes.length; ni++) {
      var nd = TRAFFIC.nodes[ni]; if (!nd.sig) continue;
      var ddx2 = nd.x - c.x, ddz2 = nd.z - c.z;
      var ahead2 = ddx2 * dirx + ddz2 * dirz;
      var side2 = Math.abs(ddx2 * -dirz + ddz2 * dirx);
      if (ahead2 > -8 && ahead2 < bestAhead && side2 < 9) { bestAhead = ahead2; ndFront = nd; }
    }
    if (ndFront) {
      var axis = Math.abs(fx2) > Math.abs(fz2) ? 'ew' : 'ns';
      var st = TRAFFIC.axisState(ndFront, axis, 0);
      // 使用模块内部时间：可由 signalAheadForCar 获得
      var aheadInfo = TRAFFIC.signalAheadForCar(c);
      if (aheadInfo && aheadInfo.node === ndFront && aheadInfo.ahead < 10.5 && aheadInfo.sig && aheadInfo.state === 'red' && curSpeed > 3) {
        if (c._lastRedFineId !== ndFront.id || trafficClock - (c._redFineT || -99) > 15) {
          c._lastRedFineId = ndFront.id; c._redFineT = trafficClock;
          c._sigT = 4;
          finePlayer(120, '闯红灯！');
          addWanted(1, true);
        }
      }
    }
  }
  // 逆行（按右侧通行车道）
  var wrongT = 0;
  if (road && road.onRoad && curSpeed > 4) {
    if (road.axis === 'z') {
      var latZ = c.x - road.road;
      if ((latZ < -0.8 && fz2 > 0.45) || (latZ > 0.8 && fz2 < -0.45)) wrongT = 1;
    } else {
      var latX = c.z - road.road;
      if ((latX > 0.8 && fx2 > 0.45) || (latX < -0.8 && fx2 < -0.45)) wrongT = 1;
    }
  }
  c._wrongT = wrongT ? (c._wrongT || 0) + dt : 0;
  if (c._wrongT > 1.8 && trafficClock - (c._wrongFineT || -99) > 14) {
    c._wrongFineT = trafficClock; c._wrongT = 0;
    finePlayer(80, '逆行！');
  }
  // 公交专用道占用（非公交车辆）
  if (typeof TRAFFIC.isBusLaneAt === 'function' && c.styleName !== 'bus' && curSpeed > 3) {
    if (TRAFFIC.isBusLaneAt(c.x, c.z)) {
      c._busLaneT = (c._busLaneT || 0) + dt;
      if (c._busLaneT > 1.6 && trafficClock - (c._busLaneFineT || -99) > 12) { c._busLaneFineT = trafficClock; c._busLaneT = 0; finePlayer(100, '占用公交专用道！'); }
    } else c._busLaneT = 0;
  }
  // 喇叭
  if (input.hornEdge && state === 'playing') {
    input.hornEdge = false;
    if (c.isBike) { sfxTone(680, 0.08, 'square', 0.05); }
    else sfxHorn();
  }
  // 侧倾 / 俯仰 / 加速抬头
  var fwdSpeed = c.vx * fx2 + c.vz * fz2;
  var slipK = clamp((c.slip || 0) * Math.abs(c.slip || 0) * Math.sign(c.slip || 1) * 0.25, -0.09, 0.09);
  var targetRoll = clamp(-c.steer * clamp(Math.abs(fwdSpeed) / Math.max(8, MAXF), 0, 1) * 0.085, -0.1, 0.1) + slipK;
  var targetPitch = throttle > 0.05 ? -0.03 : (braking || input.handbrake ? 0.05 : 0);
  c.roll = lerp(c.roll || 0, targetRoll, 1 - Math.exp(-6 * dt));
  c.pitch = lerp(c.pitch || 0, targetPitch, 1 - Math.exp(-8 * dt));
  c.braking = braking || input.handbrake;
  c.speed = fwdSpeed;
  c.x += c.vx * dt; c.z += c.vz * dt;
  updateCarVisual(c, dt, performance.now() * 0.001);
  // 车头大灯
  headLight.position.set(c.x + fx2 * 2.0, 0.95, c.z + fz2 * 2.0);
  headLight.target.position.set(c.x + fx2 * 34, 0.1, c.z + fz2 * 34);
  headLight.visible = true;
  // HUD 与 FOV
  if (ui['speed-num']) ui['speed-num'].textContent = kmh;
  var targetFov = 62 + clamp(Math.hypot(c.vx, c.vz) / Math.max(10, MAXF), 0, 1) * 8;
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

/* ---------------- 玩家步行 / 摄像机 ---------------- */
function updatePlayerOnFoot(dt) {
  if (player.mtrRide) return;
  var speedBase = (input.aiming ? 3.1 : (input.sprint ? 8.2 : 5.2)) * HEROES[heroIdx].speedMul;
  var mtrPrevX = player.pos.x, mtrPrevZ = player.pos.z;
  var fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  var rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  var mx = input.moveX, my = input.moveY;
  var wx = fx * my + rx * mx;
  var wz = fz * my + rz * mx;
  var len = Math.hypot(wx, wz);
  if (len > 1) { wx /= len; wz /= len; }
  var moving = len > 0.1;
  var targetVx = wx * speedBase, targetVz = wz * speedBase;
  player.vx = lerp(player.vx, targetVx, 1 - Math.exp(-12 * dt));
  player.vz = lerp(player.vz, targetVz, 1 - Math.exp(-12 * dt));
  if (input.jumpEdge) {
    if (player.onGround) { player.vy = 7.6; player.onGround = false; }
    input.jumpEdge = false;
  }
  player.vy -= 22 * dt;
  player.pos.x += player.vx * dt;
  player.pos.z += player.vz * dt;
  player.pos.y += player.vy * dt;
  var ires = (typeof INTERIORS !== 'undefined' && INTERIORS.isInside()) ? INTERIORS.resolve(player.pos.x, player.pos.z, 0.45) : null;
  var res = ires || resolveCircle(player.pos.x, player.pos.z, 0.45);
  player.pos.x = res.x; player.pos.z = res.z;
  if (!ires && player.pos.y < 3.0) {
    for (var ci3 = 0; ci3 < cars.length; ci3++) {
      var oc3 = cars[ci3];
      if (oc3.mode === 'player') continue;
      var pushed = pushOutOfCar(oc3, player.pos.x, player.pos.z, 0.42);
      if (pushed) {
        player.pos.x = pushed.x; player.pos.z = pushed.z;
        var osp3 = oc3.mode === 'traffic' || oc3.mode === 'bus' ? (oc3.speed || 0.6) : Math.hypot(oc3.vx || 0, oc3.vz || 0);
        if (osp3 > 1.2) { damagePlayer(clamp(osp3 * 1.8, 5, 22), { x: oc3.x, z: oc3.z }); player.vx += Math.sin(oc3.yaw) * osp3 * 0.6; player.vz += Math.cos(oc3.yaw) * osp3 * 0.6; }
      }
    }
  }
  if (typeof METRO !== 'undefined') {
    METRO.constrainMove(mtrPrevX, mtrPrevZ, dt);
    var mtrFloor = METRO.floorAt(player.pos.x, player.pos.z, player.pos.y + 0.6);
    if (player.pos.y <= mtrFloor) { player.pos.y = mtrFloor; player.vy = 0; player.onGround = true; }
  } else if (player.pos.y <= GROUND_Y) { player.pos.y = GROUND_Y; player.vy = 0; player.onGround = true; }
  if (moving) {
    player.yaw = angLerp(player.yaw, Math.atan2(wx, wz), 1 - Math.exp(-14 * dt));
  } else if (input.aiming || input.firing) {
    player.yaw = angLerp(player.yaw, camYaw + Math.PI, 1 - Math.exp(-16 * dt));
  }
  var run = Math.hypot(player.vx, player.vz);
  playerObj.armR.userData.aim = !!(input.aiming || input.firing);
  animHuman(playerObj, run > 0.25, dt, input.sprint ? 11.5 : 8.6);
  playerObj.group.position.copy(player.pos);
  playerObj.group.rotation.y = player.yaw;
}
function updateCamera(dt, menuMode) {
  if (menuMode) return;
  var target = tv1;
  var fp = viewMode === 2 || !!player.mtrRide, far = viewMode === 1;
  var direct = false, lx = 0, ly = 0, lz = 0;
  if (player.inCar) {
    var c = player.inCar;
    target.set(c.x, 1.55, c.z);
    if (input.lookId === null) {
      camYaw = angLerp(camYaw, c.yaw + Math.PI, 1 - Math.exp(-(fp ? 5 : 2.4) * dt));
      camPitch = lerp(camPitch, fp ? 0.05 : (far ? 0.32 : 0.24), 1 - Math.exp(-3 * dt));
    }
    if (fp) {
      var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      var isBus = c.styleName === 'bus';
      var seatX = isBus ? -0.72 : -0.36;
      var seatZ = isBus ? 3.9 : ((c.spec.greenhouse && c.spec.greenhouse.length > 1 ? c.spec.greenhouse[c.spec.greenhouse.length - 1][0] : 1.1) - 0.75);
      var seatY = isBus ? 2.12 : ((c.spec.beltY || 1.0) + 0.38);
      var hx = c.x + Math.cos(c.yaw) * seatX + fx * seatZ;
      var hz = c.z - Math.sin(c.yaw) * seatX + fz * seatZ;
      var hy = seatY;
      c.driverView = true;
      var kk = 1 - Math.exp(-22 * dt);
      camera.position.x = lerp(camera.position.x, hx, kk);
      camera.position.y = lerp(camera.position.y, hy, kk);
      camera.position.z = lerp(camera.position.z, hz, kk);
      var cp1 = Math.cos(camPitch);
      lx = hx - Math.sin(camYaw) * cp1 * 10;
      ly = hy - Math.sin(camPitch) * 10;
      lz = hz - Math.cos(camYaw) * cp1 * 10;
      direct = true;
    }
  } else {
    var camEyeY = player.camEye || 1.45;
    target.set(player.pos.x, player.pos.y + camEyeY, player.pos.z);
    if (fp) {
      var eyeY = player.pos.y + camEyeY + 0.17;
      var kk2 = 1 - Math.exp(-26 * dt);
      camera.position.x = lerp(camera.position.x, target.x, kk2);
      camera.position.y = lerp(camera.position.y, eyeY, kk2);
      camera.position.z = lerp(camera.position.z, target.z, kk2);
      var cp2 = Math.cos(camPitch);
      lx = camera.position.x - Math.sin(camYaw) * cp2 * 10;
      ly = eyeY - Math.sin(camPitch) * 10;
      lz = camera.position.z - Math.cos(camYaw) * cp2 * 10;
      direct = true;
    }
  }
  if (!player.inCar) { for (var ci2 = 0; ci2 < cars.length; ci2++) if (cars[ci2].driverView) cars[ci2].driverView = false; }
  playerObj.group.visible = !fp && !player.inCar && !player.mtrRide;
  if (!direct) {
    var dist = player.inCar ? (far ? 13.8 : 9.4) : (far ? 11.8 : (input.aiming ? 3.7 : 6.6));
    var cp = Math.cos(camPitch);
    var px = target.x + Math.sin(camYaw) * cp * dist;
    var pz = target.z + Math.cos(camYaw) * cp * dist;
    var py = target.y + Math.sin(camPitch) * dist + 0.5;
    if (py < 0.6) py = 0.6;
    /* 第三人称越肩：把镜头本身横移到角色右肩外侧，再沿准星方向往前看，
       这样准星落在角色前方的空处，角色在画面左侧，不会挡住瞄准点 */
    var sh = 0, oy = 0.25;
    if (!player.inCar) {
      sh = input.aiming ? 1.15 : 1.5;
      oy = input.aiming ? 0.55 : 0.6;
    }
    var rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    var px = target.x + Math.sin(camYaw) * cp * dist + rx * sh;
    var pz = target.z + Math.cos(camYaw) * cp * dist + rz * sh;
    var py = target.y + oy + Math.sin(camPitch) * dist * 0.6;
    if (py < 0.75) py = 0.75;
    var k = 1 - Math.exp(-14 * dt);
    camera.position.x = lerp(camera.position.x, px, k);
    camera.position.y = lerp(camera.position.y, py, k);
    camera.position.z = lerp(camera.position.z, pz, k);
    var fwx = -Math.sin(camYaw) * cp, fwy = -Math.sin(camPitch), fwz = -Math.cos(camYaw) * cp;
    camera.lookAt(px + fwx * 30, py + fwy * 30, pz + fwz * 30);
  } else {
    camera.lookAt(lx, ly, lz);
  }
  sun.position.set(target.x + 42, 70, target.z + 30);
  sun.target.position.set(target.x, 0, target.z);
  if (shakeT > 0) {
    shakeT -= dt;
    camera.position.x += rand(-1, 1) * shakeT * 0.6;
    camera.position.y += rand(-1, 1) * shakeT * 0.6;
  }
  var wantFov = (fp && !input.aiming) ? 72 : (input.aiming ? 48 : 62);
  if (Math.abs(camera.fov - wantFov) > 0.05) {
    camera.fov = lerp(camera.fov, wantFov, 1 - Math.exp(-10 * dt));
    camera.updateProjectionMatrix();
  }
}
function updateFpView(dt) {
  var show = viewMode === 2 && !player.inCar && !player.mtrRide && state === 'playing';
  fpView.visible = show;
  if (!show) { fpView.userData.muzzle.visible = false; return; }
  var moving = !!(Math.abs(input.moveX) + Math.abs(input.moveY) > 0.05);
  var t = player.animT || 0;
  var bob = moving ? 1 : 0.25;
  var targetX = 0.34 + Math.sin(t * 7) * 0.012 * bob;
  var targetY = -0.3 - Math.abs(Math.cos(t * 7)) * 0.012 * bob;
  var targetZ = -0.55;
  var reloadT = currentWeapon().reload || 1;
  if (player.reloading > 0) {
    var rk = clamp(1 - player.reloading / reloadT, 0, 1);
    var dip = Math.sin(rk * Math.PI);
    targetY -= dip * 0.18; targetZ += dip * 0.12;
  }
  var k = 1 - Math.exp(-12 * dt);
  fpView.position.x = lerp(fpView.position.x, targetX, k);
  fpView.position.y = lerp(fpView.position.y, targetY, k);
  fpView.position.z = lerp(fpView.position.z, targetZ, k);
  fpRecoil = Math.max(0, fpRecoil - dt * 9);
  fpView.rotation.x = -fpRecoil * 0.16;
  fpView.rotation.z = player.reloading > 0 ? Math.sin((1 - player.reloading / reloadT) * Math.PI) * 0.45 : 0;
  fpFlashT = Math.max(0, fpFlashT - dt);
  var flash = fpFlashT > 0;
  fpView.userData.muzzle.visible = flash;
  fpView.userData.muzzleLight.intensity = flash ? 2.6 : 0;
}
function updateHud() {
  if (!ui.money) return;
  ui.money.textContent = '$' + Math.floor(player.money);
  var hp = clamp(player.health, 0, 100), ar = clamp(player.armor, 0, 100);
  ui['health-fill'].style.width = hp + '%';
  ui['armor-fill'].style.width = ar + '%';
  ui['health-num'].textContent = Math.ceil(hp);
  ui['armor-num'].textContent = Math.ceil(ar);
  var pos = getPlayerPos();
  ui.area.textContent = areaName(pos.x, pos.z);
  ui.clock.textContent = fmtTime(gameMinutes);
  updateWeaponHud();
  if (player.inCar) {
    var c = player.inCar;
    ui['speed-num'].textContent = Math.round(Math.abs(c.speed) * 3.6);
    ui['car-name'].textContent = c.name;
    ui['car-health-fill'].style.width = clamp(c.health, 0, 100) + '%';
  }
  // 被攻击车辆的血条
  var tc = carTargetCar;
  if (tc && carTargetT > 0 && state === 'playing' && tc.mode !== 'wreck' && tc.health > 0) {
    var cr = clamp(tc.health / 100, 0, 1);
    ui['car-target'].classList.add('show');
    ui['car-target'].classList.toggle('crit', cr <= 0.3);
    ui['car-target'].classList.toggle('warn', cr > 0.3 && cr <= 0.6);
    ui['car-target-name'].textContent = tc.name || '车辆';
    ui['car-target-num'].textContent = Math.ceil(cr * 100) + '%';
    ui['car-target-fill'].style.width = (cr * 100) + '%';
  } else {
    ui['car-target'].classList.remove('show', 'warn', 'crit');
  }
  // 任务框
  if (curMission) updateMissionHud();
  // 通缉星
  if (ui.stars.children.length !== 5) {
    ui.stars.innerHTML = '';
    for (var i = 0; i < 5; i++) { var b = document.createElement('b'); b.textContent = '★'; ui.stars.appendChild(b); }
  }
  for (var s = 0; s < 5; s++) ui.stars.children[s].classList.toggle('lit', s < wanted);
  // 交互提示
  var prompt = '';
  if (state === 'playing') {
    if (typeof INTERIORS !== 'undefined') prompt = INTERIORS.promptText();
    if (!prompt && typeof METRO !== 'undefined') prompt = METRO.promptText();
    if (!prompt && typeof TRANSIT !== 'undefined') prompt = TRANSIT.promptText();
    if (!prompt) {
      if (player.inCar) prompt = (isTouch() ? '按「下车」' : '按 F / E') + ' 下车';
      else {
        var c2 = nearestCar(4.6);
        if (c2) prompt = (isTouch() ? '按「上车」' : '按 F / E') + ' 上车 · ' + c2.name;
      }
    }
  }
  if (prompt) { ui.prompt.textContent = prompt; ui.prompt.classList.add('show'); }
  else ui.prompt.classList.remove('show');
  // 触控按钮文字
  if (ui['btn-enter']) {
    ui['btn-enter'].textContent = player.inCar ? '下车' : '上车';
    ui['btn-jump'].textContent = player.inCar ? '手刹' : '跳跃';
  }
  if (typeof TRANSIT !== 'undefined') TRANSIT.updateUi();
}
function syncBody() {
  var inGame = state === 'playing' || state === 'paused' || state === 'dead';
  document.body.classList.toggle('in-game', inGame);
  document.body.classList.toggle('in-car', !!player.inCar && inGame);
  document.body.classList.toggle('can-shoot', !player.inCar && inGame && state !== 'dead');
  document.body.classList.toggle('dead', state === 'dead');
  document.body.classList.toggle('aiming', !!input.aiming && !player.inCar && state === 'playing');
}

/* ---------------- 小地图 ---------------- */
var mmCanvas = $('minimap'), mctx = mmCanvas.getContext('2d');
function drawMinimap() {
  if (!mctx) return;
  var W = 220, cx = W / 2, cy = W / 2;
  var mmDpr = Math.min(window.devicePixelRatio || 1, 2);
  var mmSize = Math.round(W * mmDpr);
  if (mmCanvas.width !== mmSize) { mmCanvas.width = mmSize; mmCanvas.height = mmSize; }
  mctx.setTransform(mmDpr, 0, 0, mmDpr, 0, 0);
  var pos = getPlayerPos();
  var yaw = player.inCar ? player.inCar.yaw : player.yaw;
  var k = W / 150;
  mctx.clearRect(0, 0, W, W);
  mctx.save();
  mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 5, 0, TAU); mctx.clip();
  mctx.fillStyle = '#0a1220'; mctx.fillRect(0, 0, W, W);
  // 银镜海峡与斯洛亚特大桥
  mctx.fillStyle = '#0a2c4a'; mctx.fillRect(0, tz(-SEA_HALF), W, (SEA_HALF * 2) * k);
  mctx.fillStyle = '#2a4066';
  mctx.fillRect(tx(-BRIDGE_X - BRIDGE_HALF), tz(-SEA_HALF), BRIDGE_HALF * 2 * k, SEA_HALF * 2 * k);
  mctx.fillRect(tx(BRIDGE_X - BRIDGE_HALF), tz(-SEA_HALF), BRIDGE_HALF * 2 * k, SEA_HALF * 2 * k);
  function tx(x) { return cx + (x - pos.x) * k; }
  function tz(z) { return cy + (z - pos.z) * k; }
  // 道路
  mctx.strokeStyle = '#1c2942'; mctx.lineWidth = ROAD * k;
  for (var i = 0; i < ROADS.length; i++) {
    mctx.beginPath(); mctx.moveTo(tx(ROADS[i]), 0); mctx.lineTo(tx(ROADS[i]), W); mctx.stroke();
    mctx.beginPath(); mctx.moveTo(0, tz(ROADS[i])); mctx.lineTo(W, tz(ROADS[i])); mctx.stroke();
  }
  // 街区
  mctx.fillStyle = '#2a3552';
  for (var a = 0; a < BLOCKS.length; a++) {
    for (var b = 0; b < BLOCKS.length; b++) {
      if (BLOCKS[b] === 0) continue;
      var x0 = tx(BLOCKS[a] - 18), z0 = tz(BLOCKS[b] - 18);
      if (x0 > W || z0 > W || x0 + 36 * k < 0 || z0 + 36 * k < 0) continue;
      mctx.fillStyle = PARK_COORDS[BLOCKS[a] + ',' + BLOCKS[b]] ? '#123b2e' : '#2a3552';
      mctx.fillRect(x0, z0, 36 * k, 36 * k);
    }
  }
  // 广场
  mctx.fillStyle = '#1b5e72';
  mctx.beginPath(); mctx.arc(tx(PLAZA.x), tz(PLAZA.z), 12 * k, 0, TAU); mctx.fill();
  // 地铁 7 线网络
  if (typeof METRO !== 'undefined') {
    for (var ml = 0; ml < METRO.lines.length; ml++) {
      var mln = METRO.lines[ml];
      mctx.strokeStyle = mln.hex; mctx.globalAlpha = 0.55; mctx.lineWidth = Math.max(0.7, k * 0.75);
      mctx.beginPath();
      for (var mp = 0; mp < mln.pts.length; mp++) {
        if (mp === 0) mctx.moveTo(tx(mln.pts[mp][0]), tz(mln.pts[mp][1]));
        else mctx.lineTo(tx(mln.pts[mp][0]), tz(mln.pts[mp][1]));
      }
      mctx.stroke();
      for (var ms = 0; ms < mln.stations.length; ms++) {
        var mst = mln.stations[ms];
        if (!mst.interchange && !mst.terminus) continue;
        mctx.globalAlpha = 1; mctx.fillStyle = mst.interchange ? '#ffffff' : mln.hex;
        mctx.beginPath(); mctx.arc(tx(mst.bx), tz(mst.bz), Math.max(1.2, k * (mst.interchange ? 1.5 : 1.1)), 0, TAU); mctx.fill();
      }
    }
    mctx.globalAlpha = 1;
  }
  // 拾取物
  for (var p = 0; p < pickups.length; p++) {
    var pk = pickups[p];
    if (!pk.active) continue;
    mctx.fillStyle = pk.kind === 'cash' ? '#39ff88' : pk.kind === 'health' ? '#ff5a7a' : pk.kind === 'armor' ? '#5ab4ff' : '#ffe14a';
    mctx.fillRect(tx(pk.x) - 2, tz(pk.z) - 2, 4, 4);
  }
  // 车辆
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c];
    if (car === player.inCar || car.mode === 'wreck') continue;
    mctx.fillStyle = car.mode === 'traffic' ? '#cfd8e6' : '#8494ad';
    mctx.fillRect(tx(car.x) - 2, tz(car.z) - 2, 4, 4);
  }
  // 敌人
  for (var e = 0; e < enemies.length; e++) {
    var en = enemies[e];
    if (en.dead) continue;
    if (Math.hypot(en.pos.x - pos.x, en.pos.z - pos.z) > 82) continue;
    mctx.fillStyle = en.kind === 'cop' ? '#4da3ff' : '#ff4d6d';
    mctx.beginPath(); mctx.arc(tx(en.pos.x), tz(en.pos.z), 3.2, 0, TAU); mctx.fill();
  }
  // 任务标记
  if (markerOn) {
    var mx0 = tx(markerPos.x), mz0 = tz(markerPos.z);
    mctx.fillStyle = '#ffe14a';
    mctx.beginPath(); mctx.arc(mx0, mz0, 5, 0, TAU); mctx.fill();
    mctx.strokeStyle = '#ffe14a'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(mx0, mz0, 9, 0, TAU); mctx.stroke();
  }
  // 玩家箭头
  mctx.translate(cx, cy);
  mctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
  mctx.fillStyle = '#00f0ff';
  mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(6, 7); mctx.lineTo(0, 3.5); mctx.lineTo(-6, 7); mctx.closePath(); mctx.fill();
  mctx.restore();
  // 外圈
  mctx.strokeStyle = 'rgba(0,240,255,.4)'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 5, 0, TAU); mctx.stroke();
}

/* ---------------- 质量预设 / 尺寸 ---------------- */
var QUALITY = {
  ultra: { pr: 2, shadows: true, shadowSize: 2048, fog: 0.0015, rain: true },
  high: { pr: 1.35, shadows: true, shadowSize: 1024, fog: 0.0020, rain: true },
  medium: { pr: 1.5, shadows: false, shadowSize: 1024, fog: 0.0023, rain: true },
  low: { pr: 0.9, shadows: false, shadowSize: 512, fog: 0.0030, rain: false }
};
function loadQuality() {
  try {
    var q = localStorage.getItem('neonharbor_quality_v2');
    if (q && QUALITY[q]) return q;
  } catch (e) {}
  return IS_TOUCH ? 'medium' : 'ultra';
}
quality = loadQuality();
function refreshShadowMaterials() {
  scene.traverse(function (o) {
    if (o.isMesh && o.material) {
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < ms.length; i++) ms[i].needsUpdate = true;
    }
  });
}
function applyQuality() {
  var q = QUALITY[quality] || QUALITY.high;
  var shadowChanged = qualityApplied && renderer.shadowMap.enabled !== q.shadows;
  renderer.setPixelRatio(Math.max(0.5, Math.min(q.pr * resScale, window.devicePixelRatio || 1)));
  renderer.shadowMap.enabled = q.shadows;
  if (shadowChanged) refreshShadowMaterials();
  sun.castShadow = q.shadows;
  if (sun.shadow.mapSize.width !== q.shadowSize) {
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  scene.fog.density = q.fog;
  if (rain) rain.visible = q.rain;
  qualityApplied = true;
  renderer.toneMappingExposure = quality === 'low' ? 1.0 : 1.06;
  document.querySelectorAll('.qbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.q === quality); });
  try { localStorage.setItem('neonharbor_quality_v2', quality); } catch (e) {}
  onResize();
}
function onResize() {
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  updateRotateTip();
  if (mapOpen) {
    resizeBigMap();
    mapScale = clamp(mapScale, mapFit * 0.8, mapFit * 14);
    clampMapCenter(); drawBigMap();
  }
}
var rotateDismissed = false;
function updateRotateTip() {
  var portrait = window.innerHeight > window.innerWidth;
  var shouldShow = IS_TOUCH && portrait && state !== 'menu' && !rotateDismissed;
  if (shouldShow && state === 'playing') pauseGame();
  $('rotate-tip').classList.toggle('show', shouldShow);
}
if ($('rotate-close')) {
  $('rotate-close').addEventListener('click', function () {
    rotateDismissed = true;
    updateRotateTip();
    if (state === 'paused') resumeGame();
  });
}

/* ---------------- 菜单 / 暂停 / 状态 ---------------- */
function requestLock() {
  if (IS_TOUCH) return;
  if (document.pointerLockElement !== canvas) {
    try {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
}
function resetInputs() {
  input.keys = {};
  input.lookId = null;
  input.drive.fwd = false; input.drive.back = false; input.drive.left = false; input.drive.right = false;
  input.joy.x = 0; input.joy.y = 0;
  input.firing = false; input.fireEdge = false;
  input.aimMouse = false; input.aimTouch = false; input.sprintTouch = false;
  input.jumpEdge = false; input.handbrake = false;
  if (typeof syncToggleBtns === 'function') syncToggleBtns();
  if (ui['joystick-knob']) ui['joystick-knob'].style.transform = 'translate(0,0)';
  if (ui.joystick) ui.joystick.classList.remove('active');
}
function startGame() {
  initAudio();
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  $('menu').classList.remove('show');
  if (typeof METRO !== 'undefined' && player.mtrRide) METRO.resetRide();
  state = 'playing';
  sessionStarted = true;
  resetInputs();
  syncBody();
  updateHud();
  updateWeaponHud();
  drawMinimap();
  requestLock();
  updateRotateTip();
  toast('欢迎来到斯洛亚特市，' + (isTouch() ? '左摇杆移动，右侧滑屏看视角' : '点击画面锁定鼠标视角'), 2800);
  if (!allDone && !curMission) { missionGap = 0.5; }
  saveGame();
}
function pauseGame() {
  if (state !== 'playing') return;
  saveGame();
  state = 'paused';
  resetInputs();
  $('pause').classList.add('show');
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  syncBody();
  updateRotateTip();
}
function resumeGame() {
  if (state !== 'paused') return;
  $('pause').classList.remove('show');
  state = 'playing';
  resetInputs();
  requestLock();
  syncBody();
  updateRotateTip();
}
function toggleMute() {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : settings.volume;
  ui['btn-mute'].textContent = audio.muted ? '🔇' : '🔊';
  ui['btn-mute'].classList.toggle('off', audio.muted);
}
function toggleRadio() {
  audio.radioOn = !audio.radioOn;
  ui['btn-radio'].classList.toggle('off', !audio.radioOn);
  toast(audio.radioOn ? '电台音乐：开' : '电台音乐：关', 900);
}
/* ---------------- 存档 / 继续旧游戏 ---------------- */
var SAVE_KEY = 'sloyat_save_v9';
var sessionStarted = false;
function readSave() {
  try { var d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return (d && d.v === 1) ? d : null; } catch (e) { return null; }
}
function hasSave() { return !!readSave(); }
function saveGame() {
  if (state !== 'playing' && state !== 'paused') return;
  if (player.health <= 0) return;
  var px = player.pos.x, pz = player.pos.z;
  if (player.inCar) { px = player.inCar.x; pz = player.inCar.z; }
  var d = {
    v: 1, hero: heroIdx, x: +px.toFixed(2), z: +pz.toFixed(2), yaw: +player.yaw.toFixed(3),
    hp: Math.round(player.health), armor: Math.round(player.armor), money: Math.round(player.money),
    weapon: player.weapon, wanted: wanted, missionIndex: missionIndex, allDone: allDone,
    minutes: +gameMinutes.toFixed(1), t: Date.now()
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) {}
  updateSaveInfo();
}
function updateSaveInfo() {
  var el = $('save-info'), cb = $('continue-btn');
  var d = readSave();
  if (!d) {
    if (el) el.textContent = '还没有存档，点击「新游戏」开启斯洛亚特之旅';
    if (cb) cb.classList.add('disabled');
  } else {
    var ts = new Date(d.t);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    if (el) el.textContent = '旧存档 · ' + (ts.getMonth() + 1) + '/' + ts.getDate() + ' ' + pad(ts.getHours()) + ':' + pad(ts.getMinutes()) + ' · $' + d.money + ' · 任务 ' + (d.missionIndex || 0) + '/6';
    if (cb) cb.classList.remove('disabled');
  }
}
function loadGame() {
  var d = readSave();
  if (!d) { toast('还没有旧存档，先开始新游戏吧', 1800); return; }
  initAudio();
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  heroIdx = Math.max(0, Math.min(HEROES.length - 1, d.hero || 0));
  applyHeroLook();
  player.pos.set(clamp(d.x, -WORLD_LIM + 2, WORLD_LIM - 2), GROUND_Y, clamp(d.z, -WORLD_LIM + 2, WORLD_LIM - 2));
  player.vx = 0; player.vz = 0; player.vy = 0; player.onGround = true;
  player.health = clamp(d.hp || 100, 1, 100);
  player.armor = clamp(d.armor || 0, 0, 100);
  player.money = Math.max(0, d.money || 500);
  player.weapon = Math.max(0, Math.min(WEAPONS.length - 1, d.weapon || 0));
  player.inCar = null;
  if (player.busRide) player.busRide = null;
  if (typeof METRO !== 'undefined') METRO.resetRide();
  player.camEye = 1.45;
  if (typeof gameMinutes === 'number' && d.minutes) gameMinutes = d.minutes;
  wanted = clamp(d.wanted || 0, 0, 5); wantedTimer = 0; crimeCd = 0;
  missionIndex = Math.max(0, Math.min(MISSION_DEFS.length, d.missionIndex || 0));
  allDone = !!d.allDone; curMission = null; missionGap = 0.8;
  playerObj.group.visible = true;
  startGame();
  updateWeaponHud(); updateMissionHud();
  toast('已读取旧存档，继续斯洛亚特之旅', 1800);
}
function newGame() {
  if (hasSave() && !window.confirm('开始新游戏会覆盖旧存档，确定吗？')) return;
  try { localStorage.removeItem(SAVE_KEY); sessionStorage.setItem('sloyat_autostart', '1'); } catch (e) {}
  location.reload();
}
function exitApp() { saveGame(); try { window.close(); } catch (e) {} setTimeout(function () { toast('浏览器不允许网页自行关闭，请直接关闭这个页面', 2800); }, 220); }
$('new-game-btn') && $('new-game-btn').addEventListener('click', function () { initAudio(); newGame(); });
$('continue-btn') && $('continue-btn').addEventListener('click', function () { initAudio(); loadGame(); });
$('menu-exit-btn') && $('menu-exit-btn').addEventListener('click', exitApp);
$('menu-quit') && $('menu-quit').addEventListener('click', exitApp);

/* ---------------- v9 设置面板（主菜单与暂停菜单共用） ---------------- */
function updateSettingsUI() {
  var s1 = $('set-sensitivity'), s2 = $('set-tsens'), s3 = $('set-volume');
  if (s1) s1.value = settings.sensitivity;
  if (s2) s2.value = settings.touchSensitivity;
  if (s3) s3.value = Math.round(settings.volume * 100);
  var l1 = $('sens-val'), l2 = $('tsens-val'), l3 = $('vol-val');
  if (l1) l1.textContent = settings.sensitivity.toFixed(2) + '×';
  if (l2) l2.textContent = settings.touchSensitivity.toFixed(2) + '×';
  if (l3) l3.textContent = Math.round(settings.volume * 100) + '%';
  var aq = $('set-auto-quality');
  if (aq) aq.classList.toggle('active', !!autoQuality);
}
function applyVolumeSetting() {
  initAudio();
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : settings.volume;
}
function openSettings() {
  if (editMode) return;
  if (state === 'playing') pauseGame();
  if (state !== 'menu' && state !== 'paused') return;
  $('menu') && $('menu').classList.remove('show');
  $('pause') && $('pause').classList.remove('show');
  $('settings') && $('settings').classList.add('show');
  updateSettingsUI();
}
function closeSettings() {
  $('settings') && $('settings').classList.remove('show');
  if (state === 'menu') { $('menu') && $('menu').classList.add('show'); updateSaveInfo(); }
  else if (state === 'paused') { $('pause') && $('pause').classList.add('show'); }
}
$('menu-settings-btn') && $('menu-settings-btn').addEventListener('click', function () { initAudio(); openSettings(); });
$('pause-settings-btn') && $('pause-settings-btn').addEventListener('click', function () { initAudio(); openSettings(); });
$('settings-close') && $('settings-close').addEventListener('click', closeSettings);
$('set-sensitivity') && $('set-sensitivity').addEventListener('input', function (e) {
  settings.sensitivity = clamp(parseFloat(e.target.value) || 1, 0.3, 2.5); saveSettings(); updateSettingsUI();
});
$('set-tsens') && $('set-tsens').addEventListener('input', function (e) {
  settings.touchSensitivity = clamp(parseFloat(e.target.value) || 1, 0.3, 2.5); saveSettings(); updateSettingsUI();
});
$('set-volume') && $('set-volume').addEventListener('input', function (e) {
  settings.volume = clamp((parseFloat(e.target.value) || 0) / 100, 0, 1); saveSettings(); applyVolumeSetting(); updateSettingsUI();
});
$('set-custom-btn') && $('set-custom-btn').addEventListener('click', function () {
  closeSettings();
  enterButtonEditor();
});
$('set-reset-layout') && $('set-reset-layout').addEventListener('click', function () { resetButtonLayout(); });
$('set-auto-quality') && $('set-auto-quality').addEventListener('click', function () {
  autoQuality = !autoQuality; lowFpsCount = 0;
  if (autoQuality) toast('自动画质：开（帧率低时自动降档）', 1500); else toast('自动画质：关（固定当前画质）', 1500);
  updateSettingsUI();
});
updateSettingsUI();
updateSaveInfo();
setInterval(function () { if (state === 'playing') saveGame(); }, 6000);
window.addEventListener('pagehide', function () { if (state === 'playing' || state === 'paused') saveGame(); });
$('resume-btn').addEventListener('click', function () { initAudio(); resumeGame(); });
$('pause-btn') && $('pause-btn').addEventListener('click', pauseGame);
ui['btn-pause'].addEventListener('click', function () { initAudio(); pauseGame(); });
$('btn-mute').textContent = '🔊';
$('btn-radio').classList.remove('off');
ui['btn-mute'].addEventListener('click', function () { initAudio(); toggleMute(); });
ui['btn-radio'].addEventListener('click', function () { initAudio(); toggleRadio(); });
var hbtn = $('btn-hero'); if (hbtn) hbtn.addEventListener('click', function () { initAudio(); switchHero(); });

/* ---------------- 全屏模式 ---------------- */
var fsPseudo = false, fsChanging = false;
function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null; }
function fsIsOn() { return !!fsEl() || fsPseudo; }
function updateFsUi() {
  var on = fsIsOn();
  if (ui['btn-fullscreen']) ui['btn-fullscreen'].textContent = on ? '⛗' : '⛶';
  var pb = $('fs-pause-btn'); if (pb) pb.textContent = on ? '退出全屏' : '全屏游玩';
  var mb = $('btn-fs-menu'); if (mb) { mb.textContent = on ? '⛗' : '⛶'; mb.title = on ? '退出全屏' : '全屏模式'; }
}
function enterPseudoFs(msg) {
  fsPseudo = true; document.body.classList.add('pseudo-fs'); updateFsUi();
  toast(msg || '已进入沉浸模式（浏览器不支持网页全屏，添加到主屏幕可全屏玩）', 2800);
}
function exitPseudoFs() { fsPseudo = false; document.body.classList.remove('pseudo-fs'); updateFsUi(); toast('已退出沉浸模式', 1200); }
function lockLandscape() {
  if (!isTouch()) return;
  try { if (screen.orientation && screen.orientation.lock) { var lp = screen.orientation.lock('landscape'); if (lp && lp.catch) lp.catch(function () {}); } } catch (e) {}
}
function toggleFullscreen() {
  try {
    if (fsEl()) {
      var ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) { var r0 = ex.call(document); if (r0 && r0.catch) r0.catch(function () {}); }
      return;
    }
    if (fsPseudo) { exitPseudoFs(); return; }
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) {
      fsChanging = true;
      var p = req.call(el, { navigationUI: 'hide' });
      var afterFs = function () {
        lockLandscape(); setTimeout(onResize, 120); updateFsUi();
        setTimeout(function () { fsChanging = false; }, 500);
        if (state === 'playing' && !isTouch()) toast('已进入全屏，点一下画面继续锁定视角', 2200);
      };
      if (p && p.then) p.then(afterFs).catch(function () { fsPseudo = false; document.body.classList.remove('pseudo-fs'); fsChanging = false; enterPseudoFs('这个浏览器不让网页全屏，已改为沉浸模式'); });
      else afterFs();
    } else {
      enterPseudoFs();
    }
  } catch (e) { fsChanging = false; enterPseudoFs('这个浏览器不让网页全屏，已改为沉浸模式'); }
}
function onFsChange() {
  updateFsUi(); lockLandscape(); setTimeout(onResize, 120);
  setTimeout(function () { fsChanging = false; }, 350);
}
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);
document.addEventListener('MSFullscreenChange', onFsChange);
if (ui['btn-fullscreen']) ui['btn-fullscreen'].addEventListener('click', function () { initAudio(); toggleFullscreen(); });
var fspb = $('fs-pause-btn'); if (fspb) fspb.addEventListener('click', function () { initAudio(); toggleFullscreen(); });
var fsm = $('btn-fs-menu'); if (fsm) fsm.addEventListener('click', function () {
  initAudio();
  if (fsIsOn()) toggleFullscreen(); else toggleFullscreen();
});
var fsExit = $('fs-exit'); if (fsExit) fsExit.addEventListener('click', function () { toggleFullscreen(); });
$('skip-btn').addEventListener('click', function () { if (state === 'paused') { skipMission(); $('pause').classList.remove('show'); state = 'playing'; requestLock(); syncBody(); } });
$('restart-btn').addEventListener('click', function () { location.reload(); });
$('respawn-btn').addEventListener('click', function () { initAudio(); respawn(); });
document.querySelectorAll('.qbtn').forEach(function (b) {
  b.addEventListener('click', function () { quality = b.dataset.q; autoQuality = false; applyQuality(); updateSettingsUI(); });
});

/* 指针锁定 */
function requestLockSafe() { requestLock(); }
document.addEventListener('pointerlockchange', function () {
  var locked = document.pointerLockElement === canvas;
  if (!locked && state === 'playing' && !IS_TOUCH && !fsChanging) pauseGame();
});
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state === 'playing') pauseGame();
});

/* ---------------- 键盘 ---------------- */
window.addEventListener('keydown', function (e) {
  var k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
  if (e.repeat) { return; }
  var settingsOpen = $('settings') && $('settings').classList.contains('show');
  if (settingsOpen) { if (k === 'escape') closeSettings(); return; }
  if (editMode) { if (k === 'escape') exitButtonEditor(); return; }
  if (mapOpen) { if (k === 'escape' || k === 'g') closeMap(); return; }
  if (k === 'g' && (state === 'playing' || state === 'paused')) { toggleMap(); return; }
  input.keys[k] = true;
  if (k === 't') { toggleFullscreen(); return; }
  if (k === 'v') { cycleView(); return; }
  if (state === 'playing') {
    if (k === ' ') { if (!player.inCar) input.jumpEdge = true; }
    else if (k === 'r') { if (!player.inCar) startReload(); else { /* noop */ } }
    else if (k === 'f' || k === 'e') toggleEnterCar();
    else if (k === 'q') cycleWeapon();
    else if (k === 'm') toggleMute();
    else if (k === 'b') toggleRadio();
    else if (k === 'x') switchHero();
    else if (k === 'h') { if (!TRANSIT.handleAlt() && player.inCar) input.hornEdge = true; }
    else if (k === 'j') TRANSIT.hijack();
    else if (k === 'escape') pauseGame();
    else if (k === 'p') pauseGame();
    else if (k >= '1' && k <= '6') switchWeapon(parseInt(k, 10) - 1);
  } else if (state === 'dead' && k === 'r') {
    respawn();
  } else if (state === 'menu' && (k === 'enter' || k === ' ')) {
    startGame();
  }
}, { passive: false });
window.addEventListener('keyup', function (e) {
  input.keys[e.key.toLowerCase()] = false;
});
window.addEventListener('blur', function () {
  input.keys = {};
  input.firing = false; input.aimMouse = false;
  input.moveX = 0; input.moveY = 0;
});

/* ---------------- 鼠标（电脑） ---------------- */
document.addEventListener('mousedown', function (e) {
  if (state !== 'playing') return;
  if (document.pointerLockElement !== canvas) {
    if (!IS_TOUCH && e.target === canvas) requestLock();
    return;
  }
  if (e.button === 0) { input.firing = true; input.fireEdge = true; }
  else if (e.button === 2) { input.aimMouse = true; }
});
document.addEventListener('mouseup', function (e) {
  if (e.button === 0) input.firing = false;
  if (e.button === 2) input.aimMouse = false;
});
document.addEventListener('mousemove', function (e) {
  if (document.pointerLockElement === canvas && state === 'playing') {
    camYaw -= (e.movementX || 0) * 0.0022 * settings.sensitivity;
    camPitch = clamp(camPitch + (e.movementY || 0) * 0.0022 * settings.sensitivity, -0.25, 0.85);
  }
});
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
window.addEventListener('wheel', function (e) {
  if (mapOpen || editMode) return;
  if (state !== 'playing') return;
  if (document.pointerLockElement === canvas || !IS_TOUCH) {
    if (e.deltaY > 0) switchWeapon((player.weapon + 1) % WEAPONS.length);
    else switchWeapon((player.weapon - 1 + WEAPONS.length) % WEAPONS.length);
  }
}, { passive: true });

/* ---------------- 触控：视角 / 摇杆 / 按钮 ---------------- */
/* 视角手势挂在 window 上：屏幕任意空白处按住滑动都算，不怕被 HUD 层挡住 */
window.addEventListener('pointerdown', function (e) {
  if (state !== 'playing') return;
  if (e.pointerType === 'mouse') return;
  var tg = e.target;
  if (tg && tg.closest && tg.closest('button, .overlay, #weapon-bar, #top-actions, #minimap, #hud-tr, #mm-expand, #map-overlay, #edit-bar')) return;
  if (input.lookId !== null) return;
  input.lookId = e.pointerId;
  input.lookX = e.clientX; input.lookY = e.clientY;
}, { passive: true });
window.addEventListener('pointermove', function (e) {
  if (e.pointerId !== input.lookId || state !== 'playing') return;
  var dx = e.clientX - input.lookX, dy = e.clientY - input.lookY;
  input.lookX = e.clientX; input.lookY = e.clientY;
  var sens = (input.aiming ? 0.0032 : 0.0052) * settings.touchSensitivity;
  camYaw -= dx * sens;
  camPitch = clamp(camPitch + dy * sens * 0.8, -0.5, 0.85);
}, { passive: true });
function endLook(e) { if (e.pointerId === input.lookId) input.lookId = null; }
window.addEventListener('pointerup', endLook);
window.addEventListener('pointercancel', endLook);
window.addEventListener('blur', function () { input.lookId = null; });
document.addEventListener('touchmove', function (e) {
  if (state === 'playing' && e.cancelable) e.preventDefault();
}, { passive: false });

/* ---------------- 视角切换：标准 / 远景 / 第一人称 ---------------- */
var viewMode = 0;
var VIEW_NAMES = ['标准视角', '远景视角', '第一人称'];
function updateViewBtn() {
  if (ui['btn-view']) ui['btn-view'].textContent = ['标准', '远景', '第一人称'][viewMode];
}
function cycleView() {
  viewMode = (viewMode + 1) % 3;
  camPitch = viewMode === 2 ? 0.05 : (viewMode === 1 ? 0.3 : 0.24);
  updateViewBtn();
  if (state === 'playing') toast('视角：' + VIEW_NAMES[viewMode], 1200);
}
updateViewBtn();

var joyEl = $('joystick'), joyKnob = $('joystick-knob');
var joyRect = null;
function joyStart(e) {
  if (state !== 'playing') return;
  e.preventDefault(); e.stopPropagation();
  if (input.joyId !== null) return;
  input.joyId = e.pointerId;
  joyRect = joyEl.getBoundingClientRect();
  joyEl.classList.add('active');
  try { joyEl.setPointerCapture(e.pointerId); } catch (err) {}
  joyMove(e);
}
function joyMove(e) {
  if (input.joyId !== e.pointerId) return;
  if (!joyRect) joyRect = joyEl.getBoundingClientRect();
  var r = joyRect;
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  var rad = r.width * 0.34;
  var dx = e.clientX - cx, dy = e.clientY - cy;
  var len = Math.hypot(dx, dy);
  if (len > rad) { dx = dx / len * rad; dy = dy / len * rad; }
  joyKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  input.joy.x = dx / rad;
  input.joy.y = -dy / rad;
}
function joyEnd(e) {
  if (input.joyId !== e.pointerId) return;
  input.joyId = null;
  joyEl.classList.remove('active');
  joyKnob.style.transform = 'translate(0,0)';
  input.joy.x = 0; input.joy.y = 0;
  joyRect = null;
}
joyEl.addEventListener('pointerdown', joyStart, { passive: false });
window.addEventListener('pointermove', joyMove, { passive: true });
window.addEventListener('pointerup', joyEnd);
window.addEventListener('pointercancel', joyEnd);

function bindHold(el, onDown, onUp) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    el.classList.add('active');
    if (onDown) onDown(e);
  }, { passive: false });
  var up = function (e) {
    el.classList.remove('active');
    if (onUp) onUp(e);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
function bindTap(el, fn) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    el.classList.add('active');
    setTimeout(function () { el.classList.remove('active'); }, 120);
    fn();
  }, { passive: false });
}
bindHold($('btn-fire'), function () { if (state !== 'playing') return; input.firing = true; input.fireEdge = true; }, function () { input.firing = false; });
function syncToggleBtns() {
  var a = $('btn-aim'), s = $('btn-sprint');
  if (a) a.classList.toggle('active', !!input.aimTouch);
  if (s) s.classList.toggle('active', !!input.sprintTouch);
}
function bindToggle(el, prop) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    input[prop] = !input[prop];
    syncToggleBtns();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
  });
}
bindToggle($('btn-aim'), 'aimTouch');
bindToggle($('btn-sprint'), 'sprintTouch');
bindTap($('btn-reload'), function () { if (state === 'playing') startReload(); });
bindTap($('btn-switch'), function () { if (state === 'playing') cycleWeapon(); });
bindTap($('btn-enter'), function () { if (state === 'playing') toggleEnterCar(); });
bindTap($('btn-view'), function () { cycleView(); });
function bindDriveBtn(id, key) {
  var el = $(id);
  if (!el) return;
  bindHold(el, function () { if (state === 'playing') input.drive[key] = true; }, function () { input.drive[key] = false; });
  el.addEventListener('pointerdown', function (e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }, { passive: true });
}
bindDriveBtn('drv-fwd', 'fwd');
bindDriveBtn('drv-left', 'left');
bindDriveBtn('drv-back', 'back');
bindDriveBtn('drv-right', 'right');
bindHold($('btn-jump'), function () {
  if (state !== 'playing') return;
  if (player.inCar) input.handbrake = true;
  else input.jumpEdge = true;
}, function () { input.handbrake = false; });

/* 为触控按钮添加 pointer capture（防止滑出丢抬起） */
['btn-fire', 'btn-aim', 'btn-sprint', 'btn-reload', 'btn-switch', 'btn-enter', 'btn-jump'].forEach(function (id) {
  var el = $(id);
  if (el) el.addEventListener('pointerdown', function (e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }, { passive: true });
});

/* ================= v4：全屏地图（可拖动 / 缩放） ================= */
var mapOpen = false, mapPrevPlaying = false, mapEverOpened = false, mapInited = false;
var mapCanvas = $('bigmap'), mapCtx = mapCanvas ? mapCanvas.getContext('2d') : null;
var mapCX = 0, mapCZ = 0, mapScale = 1, mapFit = 1, mapDpr = 1;
var mapPts = {};
var MAP_BOUND = WORLD_LIM + 44;
function clampMapCenter() { var lim = MAP_BOUND - 20; mapCX = clamp(mapCX, -lim, lim); mapCZ = clamp(mapCZ, -lim, lim); }
function resizeBigMap() {
  if (!mapCanvas || !mapCtx) return;
  var w = mapCanvas.clientWidth || window.innerWidth, h = mapCanvas.clientHeight || window.innerHeight;
  if (w < 2 || h < 2) return;
  mapDpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = Math.round(w * mapDpr);
  mapCanvas.height = Math.round(h * mapDpr);
  var nf = Math.min(w, h) / ((MAP_BOUND * 2) + 16);
  if (!mapInited || mapScale < mapFit * 0.5) { mapScale = nf; mapInited = true; }
  mapFit = nf;
}
function mapZoomAt(clientX, clientY, factor) {
  if (!mapCanvas || !mapScale) return;
  var rc = mapCanvas.getBoundingClientRect();
  if (rc.width < 2 || rc.height < 2) return;
  var px = clientX - rc.left, py = clientY - rc.top;
  var wx = mapCX + (px - rc.width / 2) / mapScale, wz = mapCZ + (py - rc.height / 2) / mapScale;
  mapScale = clamp(mapScale * factor, mapFit * 0.8, mapFit * 14);
  mapCX = wx - (px - rc.width / 2) / mapScale;
  mapCZ = wz - (py - rc.height / 2) / mapScale;
  clampMapCenter();
  drawBigMap();
}
function mapCenterZoom(factor) {
  if (!mapCanvas) return;
  var rc = mapCanvas.getBoundingClientRect();
  mapZoomAt(rc.left + rc.width / 2, rc.top + rc.height / 2, factor);
}
function drawBigMap() {
  if (!mapCtx || !mapCanvas) return;
  var w = mapCanvas.width / mapDpr, h = mapCanvas.height / mapDpr;
  if (w < 2 || h < 2) return;
  var ctx = mapCtx, k = mapScale;
  ctx.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
  var bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#081427'); bg.addColorStop(1, '#040a15');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  var sx = function (x) { return w / 2 + (x - mapCX) * k; };
  var sz = function (z) { return h / 2 + (z - mapCZ) * k; };
  var city0x = sx(-WORLD_LIM), city0z = sz(-WORLD_LIM), cityS = WORLD_LIM * 2 * k;
  ctx.fillStyle = 'rgba(70,140,190,.10)';
  var spacing = Math.max(26, 46 * k), ox = ((-mapCX * k) % spacing + spacing) % spacing, oz = ((-mapCZ * k) % spacing + spacing) % spacing;
  for (var gx = ox; gx < w; gx += spacing) for (var gz = oz; gz < h; gz += spacing) ctx.fillRect(gx, gz, 1.6, 1.6);
  ctx.fillStyle = '#0c1830'; ctx.fillRect(city0x, city0z, cityS, cityS);
  ctx.fillStyle = '#0a2c4a'; ctx.fillRect(city0x, sz(-SEA_HALF), cityS, SEA_HALF * 2 * k);
  ctx.fillStyle = '#284a72';
  ctx.fillRect(sx(-BRIDGE_X - BRIDGE_HALF), sz(-SEA_HALF), BRIDGE_HALF * 2 * k, SEA_HALF * 2 * k);
  ctx.fillRect(sx(BRIDGE_X - BRIDGE_HALF), sz(-SEA_HALF), BRIDGE_HALF * 2 * k, SEA_HALF * 2 * k);
  ctx.strokeStyle = 'rgba(0,240,255,.45)'; ctx.lineWidth = Math.max(1.5, k * 1.2); ctx.strokeRect(city0x, city0z, cityS, cityS);
  ctx.strokeStyle = '#22365f'; ctx.lineWidth = Math.max(1, ROAD * k); ctx.lineCap = 'butt';
  for (var i = 0; i < ROADS.length; i++) {
    var rx = sx(ROADS[i]);
    if (rx > -ROAD * k && rx < w + ROAD * k) {
      if (Math.abs(Math.abs(ROADS[i]) - BRIDGE_X) < 1) { ctx.beginPath(); ctx.moveTo(rx, city0z); ctx.lineTo(rx, city0z + cityS); ctx.stroke(); }
      else {
        ctx.beginPath(); ctx.moveTo(rx, city0z); ctx.lineTo(rx, sz(-SEA_HALF)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rx, sz(SEA_HALF)); ctx.lineTo(rx, city0z + cityS); ctx.stroke();
      }
    }
    var rz = sz(ROADS[i]);
    if (rz > -ROAD * k && rz < h + ROAD * k) { ctx.beginPath(); ctx.moveTo(city0x, rz); ctx.lineTo(city0x + cityS, rz); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(255,225,74,.30)'; ctx.lineWidth = Math.max(.6, k * .45);
  ctx.setLineDash([Math.max(3, 4 * k), Math.max(3, 4 * k)]);
  for (var i2 = 0; i2 < ROADS.length; i2++) {
    var rx2 = sx(ROADS[i2]);
    if (rx2 > 0 && rx2 < w) {
      if (Math.abs(Math.abs(ROADS[i2]) - BRIDGE_X) < 1) { ctx.beginPath(); ctx.moveTo(rx2, Math.max(city0z, 0)); ctx.lineTo(rx2, Math.min(city0z + cityS, h)); ctx.stroke(); }
      else {
        ctx.beginPath(); ctx.moveTo(rx2, Math.max(city0z, 0)); ctx.lineTo(rx2, Math.min(sz(-SEA_HALF), h)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rx2, Math.max(sz(SEA_HALF), 0)); ctx.lineTo(rx2, Math.min(city0z + cityS, h)); ctx.stroke();
      }
    }
    var rz2 = sz(ROADS[i2]);
    if (rz2 > 0 && rz2 < h) { ctx.beginPath(); ctx.moveTo(Math.max(city0x, 0), rz2); ctx.lineTo(Math.min(city0x + cityS, w), rz2); ctx.stroke(); }
  }
  ctx.setLineDash([]);
  if (typeof METRO !== 'undefined') {
    for (var mli = 0; mli < METRO.lines.length; mli++) {
      var mline = METRO.lines[mli];
      ctx.strokeStyle = mline.hex; ctx.globalAlpha = 0.8; ctx.lineWidth = Math.max(1.3, k * 1.25);
      ctx.beginPath();
      for (var mpt = 0; mpt < mline.pts.length; mpt++) {
        if (mpt === 0) ctx.moveTo(sx(mline.pts[mpt][0]), sz(mline.pts[mpt][1]));
        else ctx.lineTo(sx(mline.pts[mpt][0]), sz(mline.pts[mpt][1]));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.font = Math.round(Math.max(8, 9 * k / 1.2)) + 'px sans-serif'; ctx.textAlign = 'center';
    for (var msi = 0; msi < METRO.stations.length; msi++) {
      var mst2 = METRO.stations[msi];
      ctx.fillStyle = mst2.interchange ? '#ffffff' : '#0a1424';
      ctx.beginPath(); ctx.arc(sx(mst2.bx), sz(mst2.bz), Math.max(2, k * (mst2.interchange ? 2.4 : 1.5)), 0, TAU); ctx.fill();
      if (mst2.interchange || mst2.terminus) {
        ctx.fillStyle = '#dff8ff'; ctx.fillText('M ' + mst2.name, sx(mst2.bx), sz(mst2.bz) - Math.max(6, k * 3));
      }
    }
  }
  for (var a = 0; a < BLOCKS.length; a++) for (var b = 0; b < BLOCKS.length; b++) {
    var bx = BLOCKS[a], bz = BLOCKS[b];
    if (bz === 0) continue;
    if (bx === PLAZA.x && bz === PLAZA.z) continue;
    var x0 = sx(bx - 18), z0 = sz(bz - 18), s = 36 * k;
    if (x0 > w || z0 > h || x0 + s < 0 || z0 + s < 0) continue;
    if (PARK_COORDS[bx + ',' + bz]) {
      ctx.fillStyle = '#0f3d30'; ctx.fillRect(x0, z0, s, s);
      ctx.strokeStyle = 'rgba(57,255,136,.35)'; ctx.lineWidth = Math.max(1, k * .7); ctx.strokeRect(x0, z0, s, s);
      ctx.fillStyle = 'rgba(70,210,140,.55)';
      for (var t = 0; t < 9; t++) {
        var tx = sx(bx - 12 + (t % 3) * 12 + ((t * 7) % 5 - 2)), tz = sz(bz - 12 + Math.floor(t / 3) * 12 + ((t * 3) % 5 - 2));
        ctx.beginPath(); ctx.arc(tx, tz, Math.max(1.5, 2.2 * k), 0, TAU); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#162848'; ctx.fillRect(x0, z0, s, s);
      ctx.strokeStyle = 'rgba(110,160,230,.18)'; ctx.lineWidth = 1; ctx.strokeRect(x0, z0, s, s);
    }
  }
  ctx.fillStyle = '#3a5488'; ctx.strokeStyle = 'rgba(160,205,255,.42)'; ctx.lineWidth = Math.max(.7, k * .6);
  for (var br = 0; br < buildingRects.length; br++) {
    var R = buildingRects[br];
    if (R.water) continue;
    if (R.x2 - R.x1 < 6.5 && R.z2 - R.z1 < 6.5) continue;
    var Rbx = sx(R.x1), Rbz = sz(R.z1), Rbw = (R.x2 - R.x1) * k, Rbh = (R.z2 - R.z1) * k;
    if (Rbx > w || Rbz > h || Rbx + Rbw < 0 || Rbz + Rbh < 0) continue;
    ctx.fillRect(Rbx, Rbz, Rbw, Rbh);
    if (k > 1.3) ctx.strokeRect(Rbx, Rbz, Rbw, Rbh);
  }
  var pcx = sx(PLAZA.x), pcz = sz(PLAZA.z);
  ctx.fillStyle = '#0e4a60'; ctx.beginPath(); ctx.arc(pcx, pcz, Math.max(4, 17 * k), 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,240,255,.6)'; ctx.lineWidth = Math.max(1, k * .8); ctx.stroke();
  ctx.fillStyle = '#35c8ee'; ctx.beginPath(); ctx.arc(pcx, pcz, Math.max(2, 3.4 * k), 0, TAU); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 ' + Math.max(11, Math.min(22, Math.round(12 + k * 2.4))) + 'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  var label = function (text, x, z, color) {
    var px = sx(x), pz = sz(z);
    if (px < -50 || px > w + 50 || pz < 12 || pz > h - 12) return;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(3,8,18,.88)'; ctx.strokeText(text, px, pz);
    ctx.fillStyle = color || 'rgba(205,235,255,.78)'; ctx.fillText(text, px, pz);
  };
  label('金湾港', -208, -300, 'rgba(120,245,255,.9)'); label('霜鸦城', 208, 300, 'rgba(255,180,230,.9)');
  label('赤陶台地', -208, -182); label('霓虹栈桥', 208, -182);
  label('白鸥岛', 0, -186, 'rgba(120,245,255,.95)');
  label('黑锚港区', -208, 182); label('苔原泽', 182, 182);
  label('银镜海峡', 0, 0, 'rgba(140,220,255,.85)'); label('金湾大桥', -130, -12, 'rgba(255,225,74,.9)');
  label('白鸥大桥', 130, 12, 'rgba(255,225,74,.9)');
  label('北岸大道', -290, -26, 'rgba(160,205,235,.5)'); label('南岸大道', 290, 26, 'rgba(160,205,235,.5)');
  label('金湾大道', -300, -130, 'rgba(160,205,235,.5)'); label('夜汐大道', 300, 130, 'rgba(160,205,235,.5)');
  label('赤陶大道', -230, -182, 'rgba(160,205,235,.5)'); label('黑锚大道', 230, 182, 'rgba(160,205,235,.5)');
  for (var p = 0; p < pickups.length; p++) {
    var pk = pickups[p]; if (!pk.active) continue;
    var ppx = sx(pk.x), ppz = sz(pk.z);
    if (ppx < -4 || ppx > w + 4 || ppz < -4 || ppz > h + 4) continue;
    ctx.fillStyle = pk.kind === 'cash' ? '#39ff88' : pk.kind === 'health' ? '#ff5a7a' : pk.kind === 'armor' ? '#5ab4ff' : '#ffe14a';
    ctx.fillRect(ppx - 2.5, ppz - 2.5, 5, 5);
  }
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c]; if (car.mode === 'wreck' || car === player.inCar) continue;
    var cpx = sx(car.x), cpz = sz(car.z);
    if (cpx < -4 || cpx > w + 4 || cpz < -4 || cpz > h + 4) continue;
    ctx.fillStyle = car.mode === 'traffic' ? 'rgba(220,232,245,.85)' : 'rgba(140,160,190,.8)';
    ctx.fillRect(cpx - 2, cpz - 2, 4, 4);
  }
  for (var e = 0; e < enemies.length; e++) {
    var en = enemies[e]; if (en.dead) continue;
    var epx = sx(en.pos.x), epz = sz(en.pos.z);
    if (epx < -6 || epx > w + 6 || epz < -6 || epz > h + 6) continue;
    ctx.fillStyle = en.kind === 'cop' ? '#4da3ff' : '#ff4d6d';
    ctx.beginPath(); ctx.arc(epx, epz, 3.2, 0, TAU); ctx.fill();
  }
  if (markerOn) {
    var mpx = sx(markerPos.x), mpz = sz(markerPos.z);
    ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(mpx, mpz, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mpx, mpz, 10 + Math.sin(performance.now() / 250) * 1.5, 0, TAU); ctx.stroke();
  }
  var pl = getPlayerPos(), yaw = player.inCar ? player.inCar.yaw : player.yaw;
  var pposx = sx(pl.x), pposz = sz(pl.z);
  ctx.save(); ctx.translate(pposx, pposz); ctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
  ctx.fillStyle = '#00f0ff'; ctx.strokeStyle = 'rgba(2,10,20,.95)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = '800 ' + Math.max(11, Math.min(16, Math.round(11 + k))) + 'px "PingFang SC",sans-serif';
  ctx.fillStyle = 'rgba(0,240,255,.85)'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('N ▲ 北', 10, 10);
}
function openMap() {
  if (mapOpen || editMode) return;
  if (state !== 'playing' && state !== 'paused') return;
  mapOpen = true; mapPrevPlaying = (state === 'playing');
  if (state === 'playing') {
    state = 'paused'; resetInputs();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (err) {}
    syncBody(); updateRotateTip();
  }
  var ov = $('map-overlay'); if (ov) ov.classList.add('show');
  if (!mapEverOpened) mapInited = false;
  mapEverOpened = true;
  resizeBigMap();
  if (mapInited) { mapScale = clamp(mapScale, mapFit * 0.8, mapFit * 14); clampMapCenter(); }
  var pl = getPlayerPos();
  var ael = $('map-area'); if (ael) ael.textContent = '· ' + areaName(pl.x, pl.z);
  drawBigMap();
}
function closeMap() {
  if (!mapOpen) return;
  mapOpen = false; mapPts = {};
  var ov = $('map-overlay'); if (ov) ov.classList.remove('show');
  if (mapCanvas) mapCanvas.classList.remove('grabbing');
  if (mapPrevPlaying && state === 'paused') {
    state = 'playing'; resetInputs(); syncBody(); requestLock(); updateRotateTip();
  }
}
function toggleMap() { if (mapOpen) closeMap(); else openMap(); }
if (mapCanvas) {
  mapCanvas.addEventListener('pointerdown', function (e) {
    if (editMode) return;
    e.preventDefault(); e.stopPropagation();
    mapPts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { mapCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    mapCanvas.classList.add('grabbing');
  });
  mapCanvas.addEventListener('pointermove', function (e) {
    var pt = mapPts[e.pointerId]; if (!pt) return;
    e.preventDefault();
    var ids = Object.keys(mapPts);
    if (ids.length >= 2) {
      var idA = ids[0], idB = ids[1];
      var a0 = mapPts[idA], b0 = mapPts[idB];
      var before = Math.hypot(a0.x - b0.x, a0.y - b0.y);
      var eid = String(e.pointerId);
      if (idA === eid) { a0.x = e.clientX; a0.y = e.clientY; } else if (idB === eid) { b0.x = e.clientX; b0.y = e.clientY; }
      var after = Math.hypot(a0.x - b0.x, a0.y - b0.y);
      if (before > 4 && after > 4) mapZoomAt((a0.x + b0.x) / 2, (a0.y + b0.y) / 2, after / before);
      return;
    }
    var dx = e.clientX - pt.x, dy = e.clientY - pt.y;
    pt.x = e.clientX; pt.y = e.clientY;
    mapCX -= dx / mapScale; mapCZ -= dy / mapScale;
    clampMapCenter(); drawBigMap();
  });
  var mapPtrUp = function (e) {
    if (!(e.pointerId in mapPts)) return;
    delete mapPts[e.pointerId];
    if (Object.keys(mapPts).length === 0) mapCanvas.classList.remove('grabbing');
  };
  mapCanvas.addEventListener('pointerup', mapPtrUp);
  mapCanvas.addEventListener('pointercancel', mapPtrUp);
  mapCanvas.addEventListener('wheel', function (e) {
    e.preventDefault(); e.stopPropagation();
    mapZoomAt(e.clientX, e.clientY, e.deltaY > 0 ? 0.86 : 1.16);
  }, { passive: false });
}
(function () {
  var b;
  b = $('map-zoom-out'); if (b) b.addEventListener('click', function () { mapCenterZoom(0.8); });
  b = $('map-zoom-in'); if (b) b.addEventListener('click', function () { mapCenterZoom(1.25); });
  b = $('map-player'); if (b) b.addEventListener('click', function () {
    var p = getPlayerPos(); mapCX = p.x; mapCZ = p.z;
    if (mapScale < mapFit * 2.2) mapScale = mapFit * 6;
    clampMapCenter(); drawBigMap();
  });
  b = $('map-close'); if (b) b.addEventListener('click', closeMap);
  if (mmCanvas) mmCanvas.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMap(); });
  b = $('mm-expand'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMap(); });
})();

/* ================= v4：按钮自定义布局 ================= */
var editMode = false, editScope = 'hud';
var LAYOUT_KEY = 'two_coast_layout_v1';
var savedLayout = {};
try { savedLayout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}') || {}; } catch (err) { savedLayout = {}; }
function hudLayoutTargets() {
  var list = [];
  function add(el, key) { if (el) list.push({ el: el, key: key }); }
  add($('joystick'), 'joystick');
  ['btn-view', 'btn-switch', 'btn-sprint', 'btn-enter', 'btn-reload', 'btn-aim', 'btn-jump', 'btn-fire'].forEach(function (id) { add($(id), id); });
  ['drv-fwd', 'drv-left', 'drv-back', 'drv-right'].forEach(function (id) { add($(id), id); });
  ['btn-fullscreen', 'btn-mute', 'btn-radio', 'btn-pause', 'btn-hero'].forEach(function (id) { add($(id), id); });
  var slots = document.querySelectorAll('#weapon-bar .wslot');
  for (var i = 0; i < slots.length; i++) add(slots[i], 'wslot-' + i);
  add($('hud-tr'), 'hud-tr');
  add($('mm-expand'), 'mm-expand');
  return list;
}
function mapLayoutTargets() {
  var list = [];
  function add(el, key) { if (el) list.push({ el: el, key: key }); }
  ['map-zoom-out', 'map-zoom-in', 'map-player', 'map-close'].forEach(function (id) { add($(id), id); });
  return list;
}
function layoutTargets() { return hudLayoutTargets().concat(mapLayoutTargets()); }
function applySavedLayout() {
  layoutTargets().forEach(function (t) {
    var p = savedLayout[t.key];
    if (p && typeof p.x === 'number' && typeof p.y === 'number') {
      t.el.classList.add('nh-custom-pos');
      t.el.style.left = (p.x * 100).toFixed(3) + 'vw';
      t.el.style.top = (p.y * 100).toFixed(3) + 'vh';
      t.el.style.right = 'auto';
      t.el.style.bottom = 'auto';
    }
  });
}
function pinTargetsForEdit(targets) {
  (targets || hudLayoutTargets()).forEach(function (t) {
    var el = t.el;
    el.dataset.nhKey = t.key;
    el.classList.add('nh-drag');
    var r = el.getBoundingClientRect();
    el.classList.add('nh-fixed');
    el.style.left = Math.round(r.left) + 'px';
    el.style.top = Math.round(r.top) + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  });
}
function enterButtonEditor() {
  if (editMode || mapOpen) return;
  if (state === 'playing') pauseGame();
  if (state !== 'paused' && state !== 'menu') return;
  editMode = true; editScope = 'hud';
  $('pause').classList.remove('show');
  if ($('menu')) $('menu').classList.remove('show');
  if ($('settings')) $('settings').classList.remove('show');
  document.body.classList.remove('edit-map');
  document.body.classList.add('edit-layout');
  syncBody();
  pinTargetsForEdit(hudLayoutTargets());
  toast('拖动任意按钮到喜欢的位置，松手自动保存', 2200);
}
function enterMapButtonEditor() {
  if (editMode || !mapOpen) return;
  editMode = true; editScope = 'map';
  document.body.classList.add('edit-layout', 'edit-map');
  pinTargetsForEdit(mapLayoutTargets());
  toast('拖动地图按钮到喜欢的位置，松手自动保存', 2200);
}
function exitButtonEditor() {
  if (!editMode) return;
  var wasMap = editScope === 'map';
  editMode = false; editScope = 'hud';
  document.body.classList.remove('edit-layout', 'edit-map');
  layoutTargets().forEach(function (t) {
    var el = t.el;
    el.classList.remove('nh-drag', 'nh-fixed', 'nh-custom-pos', 'dragging');
    el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = '';
  });
  applySavedLayout();
  if (wasMap) {
    var ov = $('map-overlay'); if (ov) ov.classList.add('show');
    drawBigMap();
    toast('地图按钮布局已保存', 1400);
  } else if (state === 'menu') {
    if ($('settings')) $('settings').classList.add('show');
    updateSettingsUI();
    toast('按钮布局已保存', 1400);
  } else {
    if (state === 'paused') $('pause').classList.add('show');
    toast('按钮布局已保存', 1400);
  }
}
function resetButtonLayout() {
  savedLayout = {};
  try { localStorage.removeItem(LAYOUT_KEY); } catch (err) {}
  layoutTargets().forEach(function (el) {
    var e = el.el;
    e.classList.remove('nh-custom-pos', 'nh-fixed', 'dragging');
    e.style.left = ''; e.style.top = ''; e.style.right = ''; e.style.bottom = '';
  });
  if (editMode) pinTargetsForEdit(editScope === 'map' ? mapLayoutTargets() : hudLayoutTargets());
  toast('已重置为默认位置', 1500);
}
var editDrag = null;
document.addEventListener('pointerdown', function (e) {
  if (!editMode) return;
  var t = e.target && e.target.closest ? e.target.closest('.nh-drag') : null;
  if (!t) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  var r = t.getBoundingClientRect();
  editDrag = { el: t, id: e.pointerId, sx: e.clientX, sy: e.clientY, l: r.left, t0: r.top, w: r.width, h: r.height };
  t.classList.add('dragging');
  try { t.setPointerCapture(e.pointerId); } catch (err) {}
}, true);
window.addEventListener('pointermove', function (e) {
  if (!editDrag || e.pointerId !== editDrag.id) return;
  e.preventDefault(); e.stopPropagation();
  var d = editDrag;
  var nx = d.l + (e.clientX - d.sx), ny = d.t0 + (e.clientY - d.sy);
  nx = Math.max(0, Math.min(window.innerWidth - d.w, nx));
  ny = Math.max(0, Math.min(window.innerHeight - d.h, ny));
  d.el.style.left = nx.toFixed(1) + 'px';
  d.el.style.top = ny.toFixed(1) + 'px';
  d.el.style.right = 'auto'; d.el.style.bottom = 'auto';
}, true);
function endEditDrag(e) {
  if (!editDrag) return;
  if (e && e.pointerId !== undefined && e.pointerId !== editDrag.id) return;
  var d = editDrag; editDrag = null;
  d.el.classList.remove('dragging');
  var r = d.el.getBoundingClientRect();
  var x = Math.max(0, Math.min(1, r.left / Math.max(1, window.innerWidth)));
  var y = Math.max(0, Math.min(1, r.top / Math.max(1, window.innerHeight)));
  var key = d.el.dataset.nhKey;
  if (key) {
    savedLayout[key] = { x: x, y: y };
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(savedLayout)); } catch (err) {}
    d.el.classList.add('nh-custom-pos');
  }
  d.el.style.left = (x * 100).toFixed(3) + 'vw';
  d.el.style.top = (y * 100).toFixed(3) + 'vh';
}
window.addEventListener('pointerup', endEditDrag, true);
window.addEventListener('pointercancel', endEditDrag, true);
(function () {
  var b;
  b = $('custom-btn'); if (b) b.addEventListener('click', function () { initAudio(); enterButtonEditor(); });
  b = $('map-edit'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); enterMapButtonEditor(); });
  b = $('edit-done'); if (b) b.addEventListener('click', exitButtonEditor);
  b = $('edit-reset'); if (b) b.addEventListener('click', resetButtonLayout);
})();
/* 自定义模式下屏蔽按钮本身的点击动作（编辑栏除外），避免拖动时误触 */
document.addEventListener('click', function (e) {
  if (!editMode) return;
  var t = e.target;
  if (t && t.closest && t.closest('#edit-bar')) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
}, true);

/* ---------------- 主循环 ---------------- */
buildWeaponBar();
applyQuality();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', function () { setTimeout(onResize, 180); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

var hudT = 0, mmT = 0, rainT = 0, fpsFrames = 0, fpsAcc = performance.now(), menuCamT = 0.6;

function updateInputState() {
  var k = input.keys;
  var kx = ((k['d'] || k['arrowright']) ? 1 : 0) - ((k['a'] || k['arrowleft']) ? 1 : 0);
  var ky = ((k['w'] || k['arrowup']) ? 1 : 0) - ((k['s'] || k['arrowdown']) ? 1 : 0);
  var drv = input.drive;
  kx += (drv.right ? 1 : 0) - (drv.left ? 1 : 0);
  ky += (drv.fwd ? 1 : 0) - (drv.back ? 1 : 0);
  var mx = clamp(kx + input.joy.x, -1, 1);
  var my = clamp(ky + input.joy.y, -1, 1);
  if (Math.hypot(mx, my) < 0.08) { mx = 0; my = 0; }
  input.moveX = mx; input.moveY = my;
  input.sprint = !!(k['shift'] || input.sprintTouch);
  input.aiming = !player.inCar && !!(input.aimMouse || input.aimTouch || k['c']);
  if (player.inCar) input.jumpEdge = false;
}
function updateAmbient(dt, playing) {
  waterMat.uniforms.uTime.value = (waterMat.uniforms.uTime.value + dt) % 600;
  if (markerOn) {
    markerGroup.userData.ring.rotation.z += dt * 1.6;
    markerGroup.rotation.y += dt * 0.3;
  }
  trafficClock += dt;
  TRAFFIC.updateWorld(dt);
  TRANSIT.updateWorld(dt, playing);
  updateCars(dt, playing);
  updatePeds(dt, playing);
  updateEnemies(dt, playing);
  updatePickups(dt, playing);
  updateTracers(dt);
  updateRockets(dt);
  updateExplosions(dt);
  FX.update(dt);
  rainT += dt;
  if (rainT > 0.03) { rainT = 0; updateRain(0.03); }
}
function update(dt) {
  updateInputState();
  updateWeaponTimers(dt);
  if (typeof METRO !== 'undefined') METRO.update(dt);
  if (player.mtrRide) { /* 地铁乘坐中：由 METRO 每帧带动玩家 */ }
  else if (!player.inCar) updatePlayerOnFoot(dt);
  else if (player.busRide) { /* 公交乘客：车辆由 TRANSIT 接管 */ }
  else updateDriving(dt);
  // 开火
  if (state === 'playing' && input.firing && !player.inCar && !player.mtrRide) {
    var w = currentWeapon();
    if (w.auto || input.fireEdge) tryFire();
  }
  input.fireEdge = false;
  // 阴影范围跟随玩家（阳光方向保持恒定）
  if (renderer.shadowMap.enabled) {
    var sl = getPlayerPos();
    sun.position.set(sl.x + 42, 70, sl.z + 30);
    sun.target.position.set(sl.x, 0, sl.z);
    sun.target.updateMatrixWorld();
  }
  updateCamera(dt, false);
  updateFpView(dt);
  updateAmbient(dt, true);
  updateMission(dt);
  updateWanted(dt);
  // 受伤暗角
  hurtT = Math.max(0, hurtT - dt);
  carTargetT = Math.max(0, carTargetT - dt);
  var vig = clamp((1 - player.health / 100) * 0.3 + hurtT * 1.6, 0, 0.9);
  ui['hurt-vignette'].style.opacity = vig.toFixed(2);
  // 时间
  gameMinutes += dt * 1.0;
  hudT += dt; mmT += dt;
  if (hudT > 0.1) { hudT = 0; updateHud(); }
  if (mmT > 0.09) { mmT = 0; drawMinimap(); }
  syncBody();
}
function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  fpsFrames++;
  var nowMs = performance.now();
  if (nowMs - fpsAcc > 500) {
    var fv = Math.round(fpsFrames * 1000 / (nowMs - fpsAcc));
    fpsFrames = 0; fpsAcc = nowMs;
    if (ui.fps) ui.fps.textContent = fv + ' FPS';
    if (state === 'playing' && autoQuality) {
      if (fv < 25) {
        lowFpsCount++;
        if (lowFpsCount >= 2) {
          lowFpsCount = 0;
          var qorder = ['ultra', 'high', 'medium', 'low'];
          var qi = qorder.indexOf(quality);
          if (qi >= 0 && qi < qorder.length - 1) {
            quality = qorder[qi + 1];
            applyQuality();
            toast('帧率偏低，已自动切换画质为「' + ({ ultra: '极致', high: '高', medium: '中', low: '流畅' }[quality]) + '」', 2000);
          } else if (resScale > 0.62) {
            resScale = Math.max(0.62, resScale - 0.12);
            applyQuality();
            toast('帧率仍偏低，已降低渲染分辨率', 1800);
          }
        }
      } else if (fv >= 28) lowFpsCount = 0;
    }
  }
  if (state === 'menu') {
    menuCamT += dt * 0.075;
    camera.position.set(Math.sin(menuCamT) * 62, 22 + Math.sin(menuCamT * 0.5) * 4, Math.cos(menuCamT * 0.82) * 58 - 6);
    camera.lookAt(-6, 14, -42);
    updateAmbient(dt, false);
    renderer.render(scene, camera);
    return;
  }
  if (state === 'paused') {
    renderer.render(scene, camera);
    return;
  }
  if (state === 'dead') {
    updateAmbient(dt, false);
    camera.lookAt((player.inCar ? player.inCar.x : player.pos.x), 1.2, (player.inCar ? player.inCar.z : player.pos.z));
    renderer.render(scene, camera);
    return;
  }
  update(dt);
  renderer.render(scene, camera);
}

/* ---------------- 启动 ---------------- */
state = 'menu';
applyHeroLook();
buildWeaponBar();
applyQuality();
syncBody();
updateHud();
applySavedLayout();
// 菜单界面默认相机
camera.position.set(0, 9, 30);
camera.lookAt(0, 4, 0);
updateHud();
requestAnimationFrame(function () {
  setTimeout(function () {
    var ld = $('loading');
    if (ld) ld.classList.add('hide');
    try { if (sessionStorage.getItem('sloyat_autostart') === '1') { sessionStorage.removeItem('sloyat_autostart'); startGame(); } } catch (e) {}
  }, 350);
  animate();
});
window.__NH = {
  player: player, get state() { return state; }, cars: cars, enemies: enemies, peds: peds, pickups: pickups,
  buildingRects: buildingRects, resolveCircle: resolveCircle,
  missions: MISSION_DEFS, startGame: startGame, setWantedLevel: setWantedLevel,
  get wanted() { return wanted; }, get curMission() { return curMission; }, get missionIndex() { return missionIndex; },
  input: input, tick: function (dt) { if (state === 'playing') update(dt); },
  enterCar: enterCar, exitCar: exitCar, toggleEnterCar: toggleEnterCar, switchWeapon: switchWeapon,
  damagePlayer: damagePlayer, addWanted: addWanted, get quality() { return quality; },
  damageCar: damageCar, resolveBulletHit: resolveBulletHit, carCoversPoint: carCoversPoint,
  get carTargetT() { return carTargetT; },
  damageEnemy: damageEnemy, killEnemy: killEnemy, respawn: respawn, die: die, pauseGame: pauseGame, resumeGame: resumeGame,
  get wstates() { return wstates; }, get weapons() { return WEAPONS; }, get camYaw() { return camYaw; }, get camPitch() { return camPitch; },
  scene: scene, camera: camera, renderer: renderer, T: T, water: water, get playerObj() { return playerObj; }, H: { hemi: hemi, sun: sun, rim: rim, plazaLight: plazaLight },
  openMap: openMap, closeMap: closeMap, toggleMap: toggleMap, get mapOpen() { return mapOpen; },
  get mapState() { return { cx: mapCX, cz: mapCZ, scale: mapScale, fit: mapFit }; },
  setMapView: function (cx, cz, sc) { if (typeof cx === 'number') mapCX = cx; if (typeof cz === 'number') mapCZ = cz; if (typeof sc === 'number') mapScale = sc; clampMapCenter(); drawBigMap(); },
  drawBigMap: drawBigMap, enterButtonEditor: enterButtonEditor, enterMapButtonEditor: enterMapButtonEditor, exitButtonEditor: exitButtonEditor, hudLayoutTargets: hudLayoutTargets, mapLayoutTargets: mapLayoutTargets,
  resetButtonLayout: resetButtonLayout, applySavedLayout: applySavedLayout, layoutTargets: layoutTargets,
  get editMode() { return editMode; }, savedLayout: function () { return savedLayout; },
  heroes: HEROES, get heroIdx() { return heroIdx; }, switchHero: switchHero, applyHeroLook: applyHeroLook,
  TRANSIT: TRANSIT, TRAFFIC: TRAFFIC, MARKINGS: MARKINGS, METRO: METRO, SHOP: SHOP,
  INTERIORS: INTERIORS, fpView: fpView,
  get gameMinutes() { return gameMinutes; }, setGameMinutes: function (v) { gameMinutes = v; },
  get trafficClock() { return trafficClock; }, updateHud: updateHud
};

})();
