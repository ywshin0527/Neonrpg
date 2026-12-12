/* 네온 RPG — 월드: 지형, 지역, 마을(안전지대), 나무/바위, 하늘 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const T = THREE;

  /* ---------- 공용 도우미 ---------- */
  G.C = (h) => new T.Color(h); // r152+ 색 관리: 16진 색은 자동으로 sRGB→선형 변환
  G.mat = (hex, o) => new T.MeshStandardMaterial(Object.assign({ color: G.C(hex), roughness: 0.75, metalness: 0, flatShading: true }, o || {}));
  G.rng = function (seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const smooth = (G.smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); });

  function hash(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (G.fbm = function (x, y, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < (oct || 5); i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  });

  /* ---------- 월드 정의 ---------- */
  const W = (G.W = { SIZE: 800, HALF: 400, TOWN_R: 46, WATER: -2.2, SEG: 240 });
  G.BIOMES = [
    { id: 'plains', name: '햇살 초원', ang: Math.PI / 2, min: 1, max: 12, c1: 0x6fbf45, c2: 0x9bd35a, kinds: ['slime', 'rabbit', 'boar'], boss: 'kingslime', map: '#7cc84f' },
    { id: 'forest', name: '버섯 숲', ang: 0, min: 10, max: 22, c1: 0x2f6e35, c2: 0x4a6b3a, kinds: ['mushroom', 'wolf', 'goblin'], boss: 'treant', map: '#2f7a3a' },
    { id: 'desert', name: '모래 사막', ang: -Math.PI / 2, min: 20, max: 32, c1: 0xe3c584, c2: 0xd2a35f, kinds: ['scorpion', 'skeleton', 'golem'], boss: 'pharaoh', map: '#e0bf7a' },
    { id: 'snow', name: '얼음 설원', ang: Math.PI, min: 30, max: 45, c1: 0xdde7f2, c2: 0xbccde4, kinds: ['snowman', 'yeti', 'icespirit'], boss: 'dragon', map: '#e6eef8' },
  ];
  G.BIOMES.forEach((b) => { b.lc1 = G.C(b.c1); b.lc2 = G.C(b.c2); });

  const biomeW = (G.biomeW = function (x, z) {
    const a = Math.atan2(z, x);
    let s = 0;
    const w = G.BIOMES.map((b) => { let c = Math.cos(a - b.ang); c = c > 0 ? c * c * c : 0; s += c; return c; });
    return w.map((v) => v / (s || 1));
  });
  G.biomeAt = function (x, z) {
    const w = biomeW(x, z);
    let bi = 0;
    for (let i = 1; i < w.length; i++) if (w[i] > w[bi]) bi = i;
    return bi;
  };
  G.levelAt = function (x, z) {
    const b = G.BIOMES[G.biomeAt(x, z)];
    const t = smooth(60, 330, Math.hypot(x, z));
    return Math.round(b.min + t * (b.max - b.min));
  };
  const roadF = (G.roadF = function (x, z) {
    const d = Math.hypot(x, z);
    if (d < W.TOWN_R - 2 || d > 340) return 0;
    let dist;
    if (Math.abs(z) > Math.abs(x)) dist = Math.abs(x - 5 * Math.sin(z * 0.035));
    else dist = Math.abs(z - 5 * Math.sin(x * 0.035));
    return 1 - smooth(2.6, 5.2, dist);
  });

  function rawHeight(x, z) {
    const d = Math.hypot(x, z);
    const w = biomeW(x, z);
    const n = (fbm(x * 0.011 + 50, z * 0.011 + 50) - 0.5) * 2;
    let h = n * 15 + (fbm(x * 0.045 + 7, z * 0.045 + 3, 3) - 0.5) * 3;
    h += w[2] * Math.sin(x * 0.08 + Math.sin(z * 0.05) * 2) * 2.2;
    h += w[3] * Math.max(0, n) * 12;
    h *= 1 + w[1] * 0.25;
    const r = roadF(x, z);
    if (r > 0) { h *= 1 - r * 0.8; if (r > 0.3) h = Math.max(h, W.WATER + 0.7); }
    const e = Math.max(Math.abs(x), Math.abs(z));
    const m = smooth(330, 396, e);
    h += m * m * 60 + m * fbm(x * 0.05, z * 0.05, 3) * 24;
    const tf = smooth(W.TOWN_R + 2, W.TOWN_R + 42, d);
    return h * tf;
  }
  G.rawHeight = rawHeight;

  function colorAt(x, z, h, slope, out) {
    const w = biomeW(x, z);
    const n = fbm(x * 0.09, z * 0.09, 3);
    let r = 0, g = 0, b = 0;
    G.BIOMES.forEach((B, i) => {
      r += w[i] * (B.lc1.r + (B.lc2.r - B.lc1.r) * n);
      g += w[i] * (B.lc1.g + (B.lc2.g - B.lc1.g) * n);
      b += w[i] * (B.lc1.b + (B.lc2.b - B.lc1.b) * n);
    });
    const d = Math.hypot(x, z);
    const mix = (c, t) => { r += (c.r - r) * t; g += (c.g - g) * t; b += (c.b - b) * t; };
    const tg = 1 - smooth(60, 110, d);
    if (tg > 0) mix(G.BIOMES[0].lc2, tg);
    if (h < W.WATER + 1.2) mix(SAND, smooth(W.WATER + 1.2, W.WATER - 0.2, h));
    const rd = roadF(x, z);
    if (rd > 0) mix(DIRT, rd * 0.9);
    mix(ROCK, smooth(0.32, 0.55, slope));
    mix(SNOWC, smooth(20, 30, h) * (1 - smooth(0.5, 0.7, slope) * 0.5));
    out[0] = r; out[1] = g; out[2] = b;
  }
  const SAND = G.C(0xd9c48f), DIRT = G.C(0x9a7550), ROCK = G.C(0x7b7670), SNOWC = G.C(0xe2eaf5);
  G.colorAt = colorAt;

  /* ---------- 지형 메시 + 높이 조회 ---------- */
  let HT = null;
  G.groundAt = function (x, z) {
    const S = W.SEG, cell = W.SIZE / S;
    const gx = U(x), gz = U(z);
    function U(v) { return Math.min(S - 0.001, Math.max(0, (v + W.HALF) / cell)); }
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const i = iz * (S + 1) + ix;
    const a = HT[i], b = HT[i + 1], c = HT[i + S + 1], d = HT[i + S + 2];
    // 메시와 같은 삼각형 분할로 보간
    if (fx + fz < 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };

  G.buildTerrain = function (scene) {
    const S = W.SEG;
    const geo = new T.PlaneGeometry(W.SIZE, W.SIZE, S, S);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    HT = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const h = rawHeight(pos.getX(i), pos.getZ(i));
      pos.setY(i, h);
      HT[i] = h;
    }
    geo.computeVertexNormals();
    const nor = geo.attributes.normal;
    const col = new Float32Array(pos.count * 3), o = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      colorAt(pos.getX(i), pos.getZ(i), HT[i], 1 - nor.getY(i), o);
      col[i * 3] = o[0]; col[i * 3 + 1] = o[1]; col[i * 3 + 2] = o[2];
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    mesh.receiveShadow = true;
    scene.add(mesh);

    const water = new T.Mesh(new T.PlaneGeometry(W.SIZE, W.SIZE, 1, 1),
      new T.MeshPhongMaterial({ color: G.C(0x2a8fd6), transparent: true, opacity: 0.78, shininess: 90, specular: G.C(0x99ccff) }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = W.WATER;
    scene.add(water);
    G.waterMesh = water;
  };

  /* ---------- 지오메트리 병합 (정점 색 포함) ---------- */
  G.merge = function (parts) {
    let total = 0;
    const list = parts.map((p) => {
      const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone());
      if (p.m) g.applyMatrix4(p.m);
      total += g.attributes.position.count;
      return { g, c: G.C(p.c == null ? 0xffffff : p.c) };
    });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let o = 0;
    for (const { g, c } of list) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (!g.attributes.normal) g.computeVertexNormals();
      nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += n;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    return out;
  };
  const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => {
    const m = new T.Matrix4();
    m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
    return m;
  };
  G.M4 = M4;

  /* ---------- 충돌체 (공간 해시) ---------- */
  const CELL = 10;
  G.colliders = new Map();
  G.addCollider = function (x, z, r) {
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    if (!G.colliders.has(k)) G.colliders.set(k, []);
    G.colliders.get(k).push({ x, z, r });
  };
  G.collide = function (o, rad) {
    const cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L = G.colliders.get((cx + i) + ',' + (cz + j));
      if (!L) continue;
      for (const c of L) {
        const dx = o.x - c.x, dz = o.z - c.z, rr = c.r + rad, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), p = (rr - d) / d; o.x += dx * p; o.z += dz * p; }
      }
    }
  };

  /* ---------- 자연물 ---------- */
  G.buildNature = function (scene) {
    const R = G.rng(1234);
    const vc = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
    G.natureMat = vc;
    const rockMat = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
    const TYPES = {
      oak: G.merge([
        { g: new T.CylinderGeometry(0.28, 0.4, 2.4, 6), m: M4(0, 1.2, 0), c: 0x7a5232 },
        { g: new T.IcosahedronGeometry(1.7, 0), m: M4(0, 3.3, 0), c: 0x4fa83d },
        { g: new T.IcosahedronGeometry(1.2, 0), m: M4(0.9, 2.8, 0.4), c: 0x5cbb46 },
        { g: new T.IcosahedronGeometry(1.1, 0), m: M4(-0.8, 3.0, -0.5), c: 0x46993a },
      ]),
      pine: G.merge([
        { g: new T.CylinderGeometry(0.22, 0.32, 1.6, 6), m: M4(0, 0.8, 0), c: 0x5e3d24 },
        { g: new T.ConeGeometry(1.7, 2.4, 7), m: M4(0, 2.3, 0), c: 0x2a6b36 },
        { g: new T.ConeGeometry(1.35, 2.1, 7), m: M4(0, 3.5, 0), c: 0x2f7a3c },
        { g: new T.ConeGeometry(0.95, 1.8, 7), m: M4(0, 4.6, 0), c: 0x358545 },
      ]),
      snowpine: G.merge([
        { g: new T.CylinderGeometry(0.22, 0.32, 1.6, 6), m: M4(0, 0.8, 0), c: 0x5e3d24 },
        { g: new T.ConeGeometry(1.7, 2.4, 7), m: M4(0, 2.3, 0), c: 0x2d5e4a },
        { g: new T.ConeGeometry(1.35, 2.1, 7), m: M4(0, 3.5, 0), c: 0xe8f1fb },
        { g: new T.ConeGeometry(0.95, 1.8, 7), m: M4(0, 4.6, 0), c: 0xffffff },
      ]),
      mush: G.merge([
        { g: new T.CylinderGeometry(0.45, 0.6, 3.2, 8), m: M4(0, 1.6, 0), c: 0xf1e6cf },
        { g: new T.SphereGeometry(2.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: M4(0, 3.1, 0, 0, 0, 0, 1, 0.7, 1), c: 0xb84bd6 },
        { g: new T.IcosahedronGeometry(0.35, 0), m: M4(1, 4.2, 0.6), c: 0xffffff },
        { g: new T.IcosahedronGeometry(0.3, 0), m: M4(-0.9, 4.1, -0.7), c: 0xffffff },
      ]),
      cactus: G.merge([
        { g: new T.CylinderGeometry(0.38, 0.45, 3.4, 8), m: M4(0, 1.7, 0), c: 0x4c9a4a },
        { g: new T.CylinderGeometry(0.25, 0.25, 1.2, 8), m: M4(0.65, 1.9, 0, 0, 0, Math.PI / 2), c: 0x4c9a4a },
        { g: new T.CylinderGeometry(0.25, 0.25, 1.1, 8), m: M4(0.95, 2.5, 0), c: 0x4c9a4a },
        { g: new T.CylinderGeometry(0.22, 0.22, 0.9, 8), m: M4(-0.55, 2.4, 0, 0, 0, Math.PI / 2), c: 0x4c9a4a },
        { g: new T.CylinderGeometry(0.22, 0.22, 0.9, 8), m: M4(-0.8, 2.9, 0), c: 0x4c9a4a },
      ]),
      rock: G.merge([{ g: new T.DodecahedronGeometry(1, 0), m: M4(0, 0.35, 0, 0, 0, 0, 1, 0.7, 1), c: 0x8e8a84 }]),
      grass: G.merge([
        { g: new T.ConeGeometry(0.08, 0.7, 3), m: M4(0, 0.35, 0, 0.2, 0, 0.1), c: 0x5cae3e },
        { g: new T.ConeGeometry(0.08, 0.6, 3), m: M4(0.12, 0.3, 0.05, -0.1, 0, -0.3), c: 0x6fbf45 },
        { g: new T.ConeGeometry(0.08, 0.55, 3), m: M4(-0.1, 0.28, -0.06, 0.1, 0, 0.35), c: 0x4f9e36 },
      ]),
      flower: G.merge([
        { g: new T.CylinderGeometry(0.03, 0.03, 0.5, 4), m: M4(0, 0.25, 0), c: 0x4f9e36 },
        { g: new T.IcosahedronGeometry(0.14, 0), m: M4(0, 0.55, 0), c: 0xffffff },
      ]),
    };
    const MAX = { oak: 700, pine: 1300, snowpine: 900, mush: 260, cactus: 320, rock: 900, grass: 5000, flower: 1400 };
    const IM = {};
    for (const k in TYPES) {
      const im = new T.InstancedMesh(TYPES[k], k === 'rock' ? rockMat : vc, MAX[k]);
      im.castShadow = k !== 'grass' && k !== 'flower';
      im.frustumCulled = false;
      im.receiveShadow = true;
      im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX[k] * 3), 3);
      im.count = 0;
      IM[k] = im;
      scene.add(im);
    }
    const tmpM = new T.Matrix4(), tmpC = new T.Color();
    function put(k, x, z, s, tint, collR) {
      const im = IM[k];
      if (im.count >= MAX[k]) return;
      const y = G.groundAt(x, z);
      tmpM.copy(M4(x, y - 0.1, z, 0, R() * 6.28, 0, s, s, s));
      im.setMatrixAt(im.count, tmpM);
      tmpC.setRGB(tint, tint, tint);
      if (k === 'flower') tmpC.copy(G.C([0xff6b8a, 0xffd23f, 0xffffff, 0xa78bff, 0xff9a3d][Math.floor(R() * 5)]));
      if (k === 'rock') { const b = G.biomeAt(x, z); tmpC.copy(G.C([0xb5b0a8, 0x8f8a80, 0xd8b98a, 0xcfdcea][b])).multiplyScalar(tint); }
      im.setColorAt(im.count, tmpC);
      im.count++;
      if (collR) G.addCollider(x, z, collR * s);
    }
    const ok = (x, z, margin) => {
      const d = Math.hypot(x, z);
      if (d < W.TOWN_R + (margin || 6)) return false;
      if (roadF(x, z) > 0.05) return false;
      const h = G.groundAt(x, z);
      if (h < W.WATER + 0.4) return false;
      const sl = Math.abs(G.groundAt(x + 1.5, z) - h) + Math.abs(G.groundAt(x, z + 1.5) - h);
      return sl < 1.6;
    };
    for (let i = 0; i < 26000; i++) {
      const x = (R() - 0.5) * 760, z = (R() - 0.5) * 760;
      if (!ok(x, z, 8)) continue;
      const b = G.biomeAt(x, z), dens = fbm(x * 0.02 + 3, z * 0.02 + 9, 3);
      const r = R();
      if (b === 0) {
        if (dens > 0.56 && r < 0.11) put('oak', x, z, 0.8 + R() * 0.6, 0.85 + R() * 0.3, 0.55);
        else if (r < 0.006) put('rock', x, z, 0.5 + R() * 1.4, 0.8 + R() * 0.3, 0.8);
      } else if (b === 1) {
        if (dens > 0.42 && r < 0.17) put('pine', x, z, 0.8 + R() * 0.7, 0.8 + R() * 0.35, 0.45);
        else if (r < 0.012) put('mush', x, z, 0.7 + R() * 0.8, 0.85 + R() * 0.3, 0.7);
        else if (r < 0.016) put('rock', x, z, 0.5 + R() * 1.2, 0.7 + R() * 0.3, 0.8);
      } else if (b === 2) {
        if (r < 0.011) put('cactus', x, z, 0.7 + R() * 0.6, 0.85 + R() * 0.3, 0.5);
        else if (r < 0.02) put('rock', x, z, 0.6 + R() * 2, 0.8 + R() * 0.3, 0.85);
      } else {
        if (dens > 0.5 && r < 0.12) put('snowpine', x, z, 0.8 + R() * 0.7, 0.85 + R() * 0.3, 0.45);
        else if (r < 0.012) put('rock', x, z, 0.6 + R() * 1.6, 0.85 + R() * 0.25, 0.85);
      }
    }
    // 풀, 꽃 (초원과 숲, 마을 주변)
    for (let i = 0; i < 40000 && IM.grass.count < MAX.grass; i++) {
      const a = R() * 6.283, d = W.TOWN_R + 4 + Math.pow(R(), 1.3) * 300;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const b = G.biomeAt(x, z);
      if (b > 1 && d > 100) continue;
      if (!ok(x, z, 3)) continue;
      put('grass', x, z, 0.7 + R() * 0.8, 0.8 + R() * 0.4);
      if (b === 0 && R() < 0.3) put('flower', x + R() * 2, z + R() * 2, 0.8 + R() * 0.5, 1);
    }
    for (const k in IM) { IM[k].instanceMatrix.needsUpdate = true; if (IM[k].instanceColor) IM[k].instanceColor.needsUpdate = true; }
  };

  /* ---------- 하늘, 구름 ---------- */
  G.SUN = new T.Vector3(-0.45, 0.62, 0.35).normalize();
  G.buildSky = function (scene) {
    // TSL(노드) 셰이더 — WebGPU에서는 WGSL, WebGL2 대체 모드에서는 GLSL로 자동 변환된다
    const L = T.TSL;
    const uTop = L.uniform(G.C(0x3f8fe6)), uHor = L.uniform(G.C(0xd8ecff)), uSun = L.uniform(G.SUN.clone());
    const vP = L.positionLocal.normalize().toVarying();
    const h = L.max(vP.y, 0);
    const sd = L.max(L.dot(vP, uSun), 0);
    let col = L.mix(uHor, uTop, L.pow(h, 0.55));
    col = col.add(L.vec3(1, 0.9, 0.7).mul(L.pow(sd, 600).mul(3))).add(L.vec3(1, 0.85, 0.6).mul(L.pow(sd, 10).mul(0.22)));
    // 해 질 녘 같은 지평선 띠
    col = col.add(L.vec3(1.0, 0.55, 0.85).mul(L.pow(L.float(1).sub(h), 8).mul(0.08)));
    const mat = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false });
    mat.colorNode = L.select(vP.y.lessThan(0), uHor, col);
    G.skyHor = uHor.value;
    const sky = new T.Mesh(new T.SphereGeometry(1100, 32, 16), mat);
    scene.add(sky);
    G.sky = sky;
    const cm = new T.MeshLambertMaterial({ color: 0xffffff, emissive: new T.Color(0x9fb6cc), fog: false });
    const R = G.rng(77);
    G.clouds = new T.Group();
    for (let i = 0; i < 28; i++) {
      const parts = [];
      const n = 3 + Math.floor(R() * 4);
      for (let j = 0; j < n; j++) parts.push({ g: new T.IcosahedronGeometry(6 + R() * 6, 0), m: M4(j * 8 - n * 4, R() * 3, R() * 6), c: 0xffffff });
      const c = new T.Mesh(G.merge(parts), cm);
      c.position.set((R() - 0.5) * 900, 110 + R() * 50, (R() - 0.5) * 900);
      c.scale.y = 0.55;
      G.clouds.add(c);
    }
    scene.add(G.clouds);
  };

  /* ---------- 마을 (안전지대) ---------- */
  function cobbleTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#8d877c'; g.fillRect(0, 0, 256, 256);
    const R = G.rng(9);
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
      const ox = (y / 32) % 2 ? 16 : 0;
      const v = 150 + Math.floor(R() * 50);
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
      g.beginPath();
      g.roundRect ? g.roundRect(x + ox + 2, y + 2, 28, 28, 7) : g.rect(x + ox + 2, y + 2, 28, 28);
      g.fill();
      if (ox && x === 224) { g.beginPath(); g.roundRect ? g.roundRect(-14, y + 2, 28, 28, 7) : g.rect(-14, y + 2, 28, 28); g.fill(); }
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(14, 14);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  G.buildTown = function (scene) {
    const town = new T.Group();
    scene.add(town);
    const R = W.TOWN_R;
    // 광장 바닥
    const plaza = new T.Mesh(new T.CircleGeometry(R + 1, 64), new T.MeshStandardMaterial({ map: cobbleTexture(), roughness: 0.9 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.05; plaza.receiveShadow = true;
    town.add(plaza);
    // 성벽
    const wall = [], gates = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    const nearGate = (a) => gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.11);
    const WR = R + 1.5;
    for (let a = 0; a < Math.PI * 2; a += 0.065) {
      if (nearGate(a)) continue;
      const x = Math.cos(a) * WR, z = Math.sin(a) * WR;
      wall.push({ g: new T.BoxGeometry(1.4, 4, 3.4), m: M4(x, 2, z, 0, -a, 0), c: 0xb9b2a5 });
      if (Math.round(a / 0.065) % 2 === 0) wall.push({ g: new T.BoxGeometry(1.6, 0.9, 1.1), m: M4(Math.cos(a) * (WR + 0.3), 4.4, Math.sin(a) * (WR + 0.3), 0, -a, 0), c: 0xa39c8f });
      G.addCollider(x, z, 1.7);
    }
    for (const g of gates) for (const s of [-1, 1]) {
      const a = g + s * 0.15, x = Math.cos(a) * WR, z = Math.sin(a) * WR;
      wall.push({ g: new T.CylinderGeometry(2, 2.3, 7.5, 10), m: M4(x, 3.75, z), c: 0xc8c0b0 });
      wall.push({ g: new T.ConeGeometry(2.7, 3, 10), m: M4(x, 9, z), c: 0xc2453b });
      G.addCollider(x, z, 2.4);
    }
    for (const g of gates) wall.push({ g: new T.BoxGeometry(2, 1.6, 11), m: M4(Math.cos(g) * WR, 6.6, Math.sin(g) * WR, 0, -g, 0), c: 0xb0a898 });
    const wm = new T.Mesh(G.merge(wall), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    wm.castShadow = wm.receiveShadow = true;
    town.add(wm);
    // 깃발
    for (const g of gates) {
      const fl = new T.Mesh(new T.PlaneGeometry(2.2, 1.4), G.mat(0xffd23f, { side: T.DoubleSide, flatShading: false }));
      fl.position.set(Math.cos(g + 0.15) * WR, 12, Math.sin(g + 0.15) * WR);
      town.add(fl);
      (G.flags = G.flags || []).push(fl);
      const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 3), G.mat(0x555555));
      pole.position.set(fl.position.x - 1.1, 11, fl.position.z);
      fl.position.x += 0;
      town.add(pole);
    }
    // 집
    const houses = [], wins = [];
    const roofCols = [0xc2453b, 0x3b6fc2, 0x3f9a55, 0x8a4fc2];
    const hAng = [0.55, 1.05, 2.1, 2.6, 3.7, 4.2, 5.2, 5.75];
    hAng.forEach((a, i) => {
      const d = 33 + (i % 2) * 4, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const grp = [];
      grp.push({ g: new T.BoxGeometry(6, 4, 5), m: M4(0, 2, 0), c: 0xf3e6c8 });
      grp.push({ g: new T.BoxGeometry(6.3, 0.5, 5.3), m: M4(0, 0.25, 0), c: 0x9a8f7e });
      grp.push({ g: new T.ConeGeometry(5, 3.2, 4), m: M4(0, 5.6, 0, 0, Math.PI / 4, 0, 1, 1, 0.85), c: roofCols[i % 4] });
      grp.push({ g: new T.BoxGeometry(1.3, 2.2, 0.2), m: M4(0, 1.1, 2.55), c: 0x6b4423 });
      grp.push({ g: new T.BoxGeometry(0.7, 1.8, 0.7), m: M4(1.8, 6.2, -1), c: 0x8a7f72 });
      const geo = G.merge(grp);
      const mh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
      mh.position.set(x, 0, z);
      mh.rotation.y = Math.atan2(-x, -z);
      mh.castShadow = mh.receiveShadow = true;
      town.add(mh);
      for (const s of [-1, 1]) {
        const wdw = new T.Mesh(new T.BoxGeometry(1, 1, 0.15), new T.MeshStandardMaterial({ color: G.C(0xffd98a), emissive: G.C(0xffc060), emissiveIntensity: 1.7 }));
        wdw.position.set(s * 1.9, 2.4, 2.53);
        mh.add(wdw);
      }
      G.addCollider(x, z, 3.6);
    });
    // 분수 (회복의 샘)
    const fparts = [
      { g: new T.CylinderGeometry(4.5, 4.8, 0.9, 24), m: M4(0, 0.45, 0), c: 0xc9c1b2 },
      { g: new T.CylinderGeometry(0.6, 0.8, 2.6, 12), m: M4(0, 1.6, 0), c: 0xd8d0c0 },
      { g: new T.CylinderGeometry(1.6, 0.9, 0.5, 16), m: M4(0, 2.9, 0), c: 0xc9c1b2 },
    ];
    const fm = new T.Mesh(G.merge(fparts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    fm.castShadow = fm.receiveShadow = true;
    town.add(fm);
    const fw = new T.Mesh(new T.CircleGeometry(4.1, 32), new T.MeshPhongMaterial({ color: G.C(0x4fc3f7), emissive: G.C(0x0a4a7a), shininess: 100, transparent: true, opacity: 0.85 }));
    fw.rotation.x = -Math.PI / 2; fw.position.y = 0.85;
    town.add(fw);
    const crystal = new T.Mesh(new T.OctahedronGeometry(0.8, 0), new T.MeshStandardMaterial({ color: G.C(0x9ff7ff), emissive: G.C(0x2ee6ff), emissiveIntensity: 2.2, roughness: 0.2, flatShading: true }));
    crystal.position.y = 4.4;
    town.add(crystal);
    G.crystal = crystal;
    const pl = new T.PointLight(0x7ff0ff, 30, 26, 2);
    pl.position.set(0, 4.5, 0);
    town.add(pl);
    G.addCollider(0, 0, 4.8);
    // 가로등
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, d = 22;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const post = new T.Mesh(G.merge([
        { g: new T.CylinderGeometry(0.12, 0.18, 3.6, 6), m: M4(0, 1.8, 0), c: 0x3a3a46 },
        { g: new T.BoxGeometry(0.6, 0.15, 0.6), m: M4(0, 3.6, 0), c: 0x3a3a46 },
      ]), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }));
      post.position.set(x, 0, z); post.castShadow = true;
      town.add(post);
      const bulb = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshStandardMaterial({ color: G.C(0xfff1c2), emissive: G.C(0xffc860), emissiveIntensity: 2.4 }));
      bulb.position.set(x, 3.95, z);
      town.add(bulb);
      G.addCollider(x, z, 0.4);
    }
    // 안전지대 결계
    const barrier = new T.Mesh(new T.CylinderGeometry(R + 3, R + 3, 14, 96, 1, true), (function () {
      const L = T.TSL, vU = L.uv(), t = L.uniform(0);
      G.barrierT = t;
      const a = L.float(1).sub(vU.y).mul(0.55).mul(L.sin(vU.x.mul(180).add(t.mul(2))).mul(0.4).add(0.6)).mul(L.smoothstep(0, 0.1, vU.y).mul(0.65).add(0.35));
      const l = L.smoothstep(0.96, 1, L.fract(vU.y.mul(6).sub(t.mul(0.3)))).mul(0.35);
      const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
      m.colorNode = L.vec3(0.1, 0.78, 1.0);
      m.opacityNode = a.mul(0.28).add(l.mul(0.2)).mul(L.float(1).sub(vU.y));
      return m;
    })());
    barrier.position.y = 6.5;
    town.add(barrier);
    G.barrier = barrier;
    return town;
  };

  /* ---------- 보스 제단 ---------- */
  G.buildAltars = function (scene) {
    G.BOSS_SPOTS = G.BIOMES.map((b) => {
      const x = Math.cos(b.ang) * 300, z = Math.sin(b.ang) * 300;
      const parts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, r = 22;
        parts.push({ g: new T.BoxGeometry(1.6, 5 + (i % 3), 1.2), m: M4(Math.cos(a) * r, 2.2, Math.sin(a) * r, 0.05, -a, 0.04), c: 0x77716a });
      }
      const m = new T.Mesh(G.merge(parts), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
      m.position.set(x, G.groundAt(x, z) - 0.5, z);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; G.addCollider(x + Math.cos(a) * 22, z + Math.sin(a) * 22, 1.1); }
      return { x, z, boss: b.boss, biome: b };
    });
  };
})();
