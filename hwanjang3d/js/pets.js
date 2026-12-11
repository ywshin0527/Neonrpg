/* 환장 RPG 3D — 펫 & 탈것 (데이터 + 모델 + 애니메이션) */
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const add = G.add;
  const sm = (hex, o) => G.mat(hex, Object.assign({ flatShading: false, roughness: 0.55 }, o || {}));
  const S = (r, w, h) => new T.SphereGeometry(r, w || 16, h || 12);

  /* ================= 데이터 ================= */
  G.RAR = {
    N: { w: 50, c: '#c9d1e0', hex: 0xc9d1e0, atk: 0.15, name: '노멀' },
    R: { w: 28, c: '#5ec8ff', hex: 0x5ec8ff, atk: 0.22, name: '레어' },
    SR: { w: 15, c: '#c27bff', hex: 0xc27bff, atk: 0.3, name: '슈퍼 레어' },
    SSR: { w: 6, c: '#ffa83d', hex: 0xffa83d, atk: 0.4, name: '울트라 레어' },
    UR: { w: 1, c: '#ff4d6d', hex: 0xff4d6d, atk: 0.55, name: '전설' },
  };
  G.PETS = [
    { id: 'chick', n: '병아리 삐약이', r: 'N', ic: '🐥', b: { gold: 0.05 }, d: '삐약! 동전을 좋아한다.' },
    { id: 'cat', n: '아기 고양이 냥냥이', r: 'N', ic: '🐱', b: { xp: 0.05 }, d: '하루 20시간 잔다.' },
    { id: 'puppy', n: '강아지 멍뭉이', r: 'R', ic: '🐶', b: { atk: 0.06 }, d: '주인 바라기. 꼬리 프로펠러.' },
    { id: 'ghost', n: '꼬마 유령 부끄', r: 'R', ic: '👻', b: { xp: 0.1 }, d: '부끄러워서 투명해졌다.' },
    { id: 'penguin', n: '펭귄 뒤뚱이', r: 'SR', ic: '🐧', b: { gold: 0.15, hp: 0.05 }, d: '뒤뚱뒤뚱… 넘어질 듯 안 넘어짐.' },
    { id: 'fox', n: '아기 여우 여울이', r: 'SR', ic: '🦊', b: { atk: 0.12 }, d: '꼬리가 몸보다 크다.' },
    { id: 'dragon', n: '미니 드래곤 화룡이', r: 'SSR', ic: '🐲', b: { atk: 0.2, xp: 0.1 }, d: '작아도 불은 뜨겁다! 화염구 발사.' },
    { id: 'rainbow', n: '무지개 말랑이', r: 'SSR', ic: '🌈', b: { gold: 0.2, xp: 0.2 }, d: '기분 따라 색이 바뀐다.' },
    { id: 'pig', n: '황금 돼지 꿀꿀이', r: 'UR', ic: '🐷', b: { gold: 0.5, xp: 0.2 }, d: '만지면 부자가 된다는 전설.' },
    { id: 'unicorn', n: '아기 유니콘 반짝이', r: 'UR', ic: '🦄', b: { atk: 0.3, hp: 0.2 }, d: '반짝반짝 전설의 펫.' },
  ];
  G.PET = {};
  G.PETS.forEach((p) => (G.PET[p.id] = p));
  G.MOUNTS = [
    { id: 'donkey', n: '똥꼬발랄 당나귀', ic: '🐴', sp: 1.5, price: 500, d: '느리지만 귀엽다. 히힝!' },
    { id: 'chicken', n: '대왕 닭 꼬꼬댁', ic: '🐔', sp: 1.7, price: 8000, jump: 1.7, d: '점프력 최강! 꼬끼오!' },
    { id: 'wolf', n: '질풍 늑대', ic: '🐺', sp: 1.95, price: 60000, d: '바람처럼 달린다.' },
    { id: 'unicorn', n: '무지개 유니콘', ic: '🦄', sp: 2.2, price: 300000, d: '지나간 자리에 무지개가 핀다!' },
    { id: 'cloud', n: '황금 구름', ic: '☁️', sp: 2.5, price: 1500000, water: true, d: '물 위도 둥실둥실! 최고급 탈것.' },
  ];
  G.MOUNT = {};
  G.MOUNTS.forEach((m) => (G.MOUNT[m.id] = m));

  /* ================= 공용 파츠 ================= */
  function eyes(p, y, z, sep, size, col) {
    for (const s of [-1, 1]) {
      add(p, S(size, 12, 10), sm(0x111111, { roughness: 0.2 }), sep * s, y, z);
      add(p, S(size * 0.38, 8, 6), sm(0xffffff, { emissive: G.C(0xffffff), emissiveIntensity: 0.4 }), sep * s + size * 0.3, y + size * 0.35, z + size * 0.7);
      if (col) add(p, S(size * 0.55, 8, 6), sm(col, { transparent: true, opacity: 0.45 }), sep * s * 1.7, y - size * 1.3, z - size * 0.2);
    }
  }
  function legs(parent, m, pos, len, r) {
    return pos.map(([x, z]) => {
      const g = new T.Group(); g.position.set(x, len, z); parent.add(g);
      add(g, new T.CylinderGeometry(r, r * 0.85, len, 8), m, 0, -len / 2, 0);
      add(g, S(r * 1.15, 8, 6), m, 0, -len, 0.03).scale.set(1, 0.6, 1.3);
      return g;
    });
  }
  function rainbowMats() {
    return [0xff5a5a, 0xffa53d, 0xffe14d, 0x5cff8d, 0x4fb4ff, 0xb388ff].map((c) => sm(c, { emissive: G.C(c), emissiveIntensity: 0.35 }));
  }

  /* ================= 펫 모델 ================= */
  const P = {};
  P.chick = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const y = sm(0xffe14d);
    add(body, S(0.38), y, 0, 0.4, 0).scale.set(1, 0.95, 1);
    add(body, new T.ConeGeometry(0.08, 0.16, 8), sm(0xff9a2a), 0, 0.42, 0.38, Math.PI / 2);
    for (const s of [-1, 1]) add(body, S(0.14), y, 0.36 * s, 0.38, -0.02).scale.set(0.5, 0.9, 1.2);
    add(body, new T.ConeGeometry(0.06, 0.18, 6), y, 0.02, 0.83, -0.02, -0.3);
    eyes(body, 0.52, 0.32, 0.13, 0.055, 0xff8fa0);
    legs(body, sm(0xff9a2a), [[-0.12, 0], [0.12, 0]], 0.1, 0.04);
    return { root, body, type: 'hop', h: 0.9 };
  };
  P.cat = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const o = sm(0xffa45b), w = sm(0xfff1e0);
    add(body, S(0.32), o, 0, 0.36, -0.1).scale.set(0.9, 0.85, 1.25);
    add(body, S(0.18), w, 0, 0.3, 0.12).scale.set(1, 1, 0.8);
    const head = new T.Group(); head.position.set(0, 0.72, 0.12); body.add(head);
    add(head, S(0.32), o).scale.set(1.1, 0.95, 1);
    add(head, S(0.12), w, 0, -0.08, 0.24).scale.set(1.3, 0.8, 0.7);
    add(head, S(0.035, 8, 6), sm(0xff6b8a), 0, -0.02, 0.32);
    for (const s of [-1, 1]) { add(head, new T.ConeGeometry(0.11, 0.2, 4), o, 0.2 * s, 0.3, 0, 0, 0, -s * 0.35); add(head, new T.ConeGeometry(0.055, 0.1, 4), sm(0xffb3c6), 0.2 * s, 0.29, 0.03, 0, 0, -s * 0.35); }
    eyes(head, 0.05, 0.26, 0.13, 0.06, 0xff8fa0);
    const tail = new T.Group(); tail.position.set(0, 0.4, -0.45); body.add(tail);
    add(tail, new T.CylinderGeometry(0.05, 0.04, 0.55, 6), o, 0, 0.25, -0.05, -0.4);
    legs(body, o, [[-0.13, 0.12], [0.13, 0.12], [-0.13, -0.28], [0.13, -0.28]], 0.18, 0.06);
    return { root, body, head, tail, type: 'hop', h: 1.1 };
  };
  P.puppy = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const o = sm(0xe8c38e), d = sm(0x8a5a2a);
    add(body, S(0.33), o, 0, 0.38, -0.08).scale.set(0.9, 0.85, 1.25);
    const head = new T.Group(); head.position.set(0, 0.75, 0.15); body.add(head);
    add(head, S(0.33), o);
    add(head, S(0.14), sm(0xfff1e0), 0, -0.09, 0.25).scale.set(1.2, 0.85, 0.9);
    add(head, S(0.06, 10, 8), sm(0x222222, { roughness: 0.2 }), 0, -0.02, 0.37);
    for (const s of [-1, 1]) add(head, S(0.13), d, 0.3 * s, 0.02, -0.02).scale.set(0.5, 1.3, 0.8);
    add(head, new T.TorusGeometry(0.05, 0.015, 6, 10, Math.PI), sm(0x222222), 0, -0.16, 0.33, 0, 0, Math.PI);
    eyes(head, 0.08, 0.27, 0.13, 0.065, 0xff8fa0);
    const tail = new T.Group(); tail.position.set(0, 0.5, -0.45); body.add(tail);
    add(tail, new T.CylinderGeometry(0.05, 0.035, 0.3, 6), o, 0, 0.13, 0, -0.5);
    add(body, new T.TorusGeometry(0.2, 0.04, 6, 16), sm(0xe74c3c), 0, 0.6, 0.1, Math.PI / 2 - 0.3);
    legs(body, o, [[-0.13, 0.12], [0.13, 0.12], [-0.13, -0.26], [0.13, -0.26]], 0.2, 0.065);
    return { root, body, head, tail, type: 'hop', h: 1.1, wag: true };
  };
  P.ghost = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const m = sm(0xf4f6ff, { transparent: true, opacity: 0.82, emissive: G.C(0xbfd0ff), emissiveIntensity: 0.35 });
    add(body, S(0.38, 18, 14), m, 0, 0.45, 0);
    const skirt = add(body, new T.ConeGeometry(0.38, 0.5, 18, 1, true), m, 0, 0.2, 0, Math.PI);
    skirt.material = m;
    for (const s of [-1, 1]) add(body, S(0.1), m, 0.38 * s, 0.35, 0.05).scale.set(0.6, 1, 0.6);
    eyes(body, 0.52, 0.32, 0.13, 0.06, 0xff8fa0);
    add(body, S(0.05, 8, 6), sm(0x333333), 0, 0.38, 0.36).scale.set(1, 1.3, 0.5);
    return { root, body, type: 'float', h: 1, fly: 1.1 };
  };
  P.penguin = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const k = sm(0x2a3048), w = sm(0xffffff);
    add(body, S(0.36), k, 0, 0.48, 0).scale.set(1, 1.3, 0.95);
    add(body, S(0.29), w, 0, 0.43, 0.1).scale.set(1, 1.25, 0.85);
    add(body, new T.ConeGeometry(0.07, 0.17, 8), sm(0xff9a2a), 0, 0.72, 0.34, Math.PI / 2);
    for (const s of [-1, 1]) add(body, S(0.12), k, 0.36 * s, 0.45, 0, 0, 0, s * 0.3).scale.set(0.35, 1.3, 0.8);
    for (const s of [-1, 1]) add(body, S(0.1), sm(0xff9a2a), 0.13 * s, 0.04, 0.08).scale.set(1, 0.35, 1.5);
    add(body, new T.TorusGeometry(0.25, 0.06, 6, 16), sm(0x4fb4ff), 0, 0.62, 0.02, Math.PI / 2);
    eyes(body, 0.82, 0.3, 0.12, 0.055, 0xff8fa0);
    return { root, body, type: 'waddle', h: 1.1 };
  };
  P.fox = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const o = sm(0xff8a2a), w = sm(0xfff1e0), k = sm(0x2a1a10);
    add(body, S(0.3), o, 0, 0.38, -0.08).scale.set(0.85, 0.85, 1.3);
    add(body, S(0.18), w, 0, 0.36, 0.14);
    const head = new T.Group(); head.position.set(0, 0.74, 0.15); body.add(head);
    add(head, S(0.3), o).scale.set(1.15, 0.95, 1);
    add(head, new T.ConeGeometry(0.15, 0.28, 10), w, 0, -0.07, 0.3, Math.PI / 2);
    add(head, S(0.045, 8, 6), k, 0, -0.07, 0.45);
    for (const s of [-1, 1]) { add(head, new T.ConeGeometry(0.12, 0.3, 4), o, 0.2 * s, 0.32, 0, 0, 0, -s * 0.25); add(head, new T.ConeGeometry(0.06, 0.14, 4), k, 0.2 * s, 0.4, 0.02, 0, 0, -s * 0.25); }
    eyes(head, 0.05, 0.23, 0.12, 0.055);
    const tail = new T.Group(); tail.position.set(0, 0.42, -0.42); body.add(tail);
    add(tail, S(0.2), o, 0, 0.12, -0.2, 0.6).scale.set(0.9, 0.9, 1.8);
    add(tail, S(0.12), w, 0, 0.27, -0.5).scale.set(0.9, 0.9, 1.1);
    legs(body, k, [[-0.12, 0.12], [0.12, 0.12], [-0.12, -0.26], [0.12, -0.26]], 0.2, 0.055);
    return { root, body, head, tail, type: 'hop', h: 1.1, wag: true };
  };
  P.dragon = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const r = sm(0xff5a3c), b = sm(0xffd98a), h = sm(0xfff3d0);
    add(body, S(0.32), r, 0, 0.42, -0.05).scale.set(0.95, 1, 1.15);
    add(body, S(0.22), b, 0, 0.38, 0.12).scale.set(1, 1.1, 0.7);
    const head = new T.Group(); head.position.set(0, 0.85, 0.12); body.add(head);
    add(head, S(0.33), r).scale.set(1.1, 0.95, 1);
    add(head, S(0.16), r, 0, -0.08, 0.27).scale.set(1.2, 0.8, 1);
    for (const s of [-1, 1]) { add(head, new T.ConeGeometry(0.06, 0.25, 6), h, 0.17 * s, 0.32, -0.08, -0.5); add(head, S(0.025, 6, 4), sm(0x441111), 0.06 * s, -0.04, 0.42); }
    eyes(head, 0.08, 0.25, 0.14, 0.065, 0xff8fa0);
    const wings = [];
    for (const s of [-1, 1]) {
      const wg = new T.Group(); wg.position.set(0.2 * s, 0.6, -0.15); body.add(wg);
      const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.55 * s, 0.25); sh.lineTo(0.5 * s, -0.05); sh.lineTo(0.35 * s, -0.12); sh.lineTo(0.2 * s, -0.08); sh.lineTo(0, 0);
      add(wg, new T.ShapeGeometry(sh), sm(0xffb347, { side: T.DoubleSide }));
      wings.push(wg);
    }
    const tail = new T.Group(); tail.position.set(0, 0.3, -0.35); body.add(tail);
    add(tail, new T.ConeGeometry(0.1, 0.5, 8), r, 0, 0, -0.2, -Math.PI / 2 - 0.3);
    add(tail, new T.ConeGeometry(0.08, 0.14, 4), h, 0, 0.08, -0.45, -Math.PI / 2);
    legs(body, r, [[-0.14, 0.05], [0.14, 0.05]], 0.14, 0.07);
    return { root, body, head, wings, tail, type: 'float', h: 1.3, fly: 1.3 };
  };
  P.rainbow = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const m = new T.MeshStandardMaterial({ color: G.C(0xff7ad9), roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85, emissive: G.C(0xff7ad9), emissiveIntensity: 0.3 });
    add(body, S(0.42, 20, 16), m, 0, 0.33, 0).scale.set(1, 0.78, 1);
    add(body, S(0.1), sm(0xffffff, { transparent: true, opacity: 0.6 }), -0.18, 0.55, 0.22);
    eyes(body, 0.4, 0.36, 0.13, 0.065, 0xff6b8a);
    add(body, new T.TorusGeometry(0.06, 0.02, 6, 10, Math.PI), sm(0x222222), 0, 0.28, 0.4, 0, 0, Math.PI);
    return { root, body, type: 'bounce', h: 0.9, rainbow: m };
  };
  P.pig = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const g = sm(0xffd84a, { metalness: 0.3, roughness: 0.3, emissive: G.C(0xffa800), emissiveIntensity: 0.35 });
    add(body, S(0.38), g, 0, 0.42, -0.05).scale.set(1, 0.9, 1.15);
    const head = new T.Group(); head.position.set(0, 0.62, 0.3); body.add(head);
    add(head, S(0.3), g);
    add(head, new T.CylinderGeometry(0.12, 0.13, 0.1, 14), g, 0, -0.05, 0.3, Math.PI / 2);
    for (const s of [-1, 1]) { add(head, S(0.025, 6, 4), sm(0x664400), 0.045 * s, -0.05, 0.36); add(head, new T.ConeGeometry(0.1, 0.18, 4), g, 0.2 * s, 0.25, -0.02, 0.4, 0, -s * 0.4); }
    eyes(head, 0.08, 0.24, 0.13, 0.055, 0xff8fa0);
    add(head, new T.CylinderGeometry(0.13, 0.15, 0.12, 8, 1, true), sm(0xff4d6d, { metalness: 0.4, side: T.DoubleSide, emissive: G.C(0xff4d6d), emissiveIntensity: 0.4 }), 0, 0.33, -0.02);
    add(body, new T.TorusGeometry(0.08, 0.025, 6, 12, Math.PI * 1.6), g, 0, 0.52, -0.5, 0, Math.PI / 2, 0);
    legs(body, g, [[-0.15, 0.15], [0.15, 0.15], [-0.15, -0.25], [0.15, -0.25]], 0.14, 0.07);
    return { root, body, head, type: 'hop', h: 1.1, sparkle: 0xffd23f };
  };
  P.unicorn = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const w = sm(0xfbf7ff), hoof = sm(0xe0c0ff);
    add(body, S(0.32), w, 0, 0.5, -0.05).scale.set(0.9, 0.85, 1.3);
    const head = new T.Group(); head.position.set(0, 0.92, 0.25); body.add(head);
    add(head, S(0.3), w);
    add(head, S(0.15), w, 0, -0.1, 0.25).scale.set(1, 0.85, 1.2);
    add(head, new T.ConeGeometry(0.06, 0.38, 10), sm(0xffd23f, { metalness: 0.6, roughness: 0.3, emissive: G.C(0xffc040), emissiveIntensity: 0.8 }), 0, 0.36, 0.08, 0.25);
    for (const s of [-1, 1]) add(head, new T.ConeGeometry(0.07, 0.16, 6), w, 0.17 * s, 0.25, -0.05, 0, 0, -s * 0.3);
    eyes(head, 0.06, 0.24, 0.13, 0.065, 0xff8fd0);
    const rm = rainbowMats();
    rm.forEach((m, i) => add(head, S(0.09), m, 0, 0.22 - i * 0.07, -0.22 - i * 0.03));
    const tail = new T.Group(); tail.position.set(0, 0.55, -0.45); body.add(tail);
    rm.forEach((m, i) => add(tail, S(0.07), m, 0, -i * 0.06, -i * 0.04));
    legs(body, w, [[-0.13, 0.14], [0.13, 0.14], [-0.13, -0.25], [0.13, -0.25]], 0.3, 0.06).forEach((l) => add(l, new T.CylinderGeometry(0.07, 0.07, 0.06, 8), hoof, 0, -0.29, 0));
    return { root, body, head, tail, type: 'hop', h: 1.3, sparkle: 0xffb3f0 };
  };

  G.makePet = function (id) {
    const m = (P[id] || P.chick)();
    m.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    m.id = id;
    return m;
  };
  G.animPet = function (m, t, moving, dt) {
    const b = m.body;
    if (m.type === 'float') {
      b.position.y = Math.sin(t * 2.5) * 0.12;
      b.rotation.x = moving ? 0.25 : 0;
      if (m.wings) m.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 14) * 0.6));
    } else if (m.type === 'waddle') {
      b.rotation.z = Math.sin(t * (moving ? 12 : 3)) * (moving ? 0.25 : 0.05);
      b.position.y = moving ? Math.abs(Math.sin(t * 12)) * 0.06 : 0;
    } else if (m.type === 'bounce') {
      const s = Math.abs(Math.sin(t * (moving ? 9 : 3)));
      b.scale.set(1 + (1 - s) * 0.15, 0.85 + s * 0.25, 1 + (1 - s) * 0.15);
      b.position.y = moving ? s * 0.3 : 0;
    } else {
      b.position.y = moving ? Math.abs(Math.sin(t * 13)) * 0.22 : Math.abs(Math.sin(t * 2)) * 0.02;
      b.rotation.x = moving ? -0.1 : 0;
      if (m.head) m.head.rotation.z = moving ? 0 : Math.sin(t * 1.3) * 0.12;
    }
    if (m.tail) m.tail.rotation.y = Math.sin(t * (m.wag ? 18 : 3)) * (m.wag ? 0.6 : 0.25);
    if (m.rainbow) { const c = new T.Color().setHSL((t * 0.15) % 1, 0.85, 0.65); m.rainbow.color.copy(c); m.rainbow.emissive.copy(c); }
  };

  /* ================= 탈것 모델 ================= */
  function quad(o) {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const c = sm(o.color), dk = sm(o.dark), lt = sm(o.light);
    add(body, S(0.62, 18, 14), c, 0, 1.35, 0).scale.set(0.85, 0.75, 1.45);
    add(body, S(0.45, 14, 10), lt, 0, 1.18, 0.15).scale.set(0.85, 0.6, 1.3);
    // 목 + 머리
    const neck = new T.Group(); neck.position.set(0, 1.55, 0.65); body.add(neck);
    add(neck, new T.CylinderGeometry(0.25, 0.33, 0.8, 12), c, 0, 0.3, 0.1, 0.55);
    const head = new T.Group(); head.position.set(0, 0.75, 0.38); neck.add(head);
    add(head, S(0.32), c).scale.set(0.9, 0.95, 1.1);
    add(head, S(0.24), lt, 0, -0.12, 0.3).scale.set(1, 0.85, 1.15);
    for (const s of [-1, 1]) add(head, S(0.03, 6, 4), sm(0x222222), 0.08 * s, -0.1, 0.55);
    eyes(head, 0.08, 0.24, 0.17, 0.06, o.blush);
    for (const s of [-1, 1]) {
      const ear = add(head, new T.ConeGeometry(o.earW || 0.09, o.earL || 0.3, 6), c, 0.17 * s, 0.32 + (o.earL || 0.3) * 0.35, -0.08, -0.2, 0, -s * 0.3);
      ear.scale.set(1, 1, 0.6);
    }
    if (o.horn) add(head, new T.ConeGeometry(0.07, 0.55, 12), sm(0xffd23f, { metalness: 0.6, roughness: 0.25, emissive: G.C(0xffc040), emissiveIntensity: 1 }), 0, 0.42, 0.2, 0.4);
    // 갈기
    const mane = o.rainbow ? rainbowMats() : [dk];
    for (let i = 0; i < 6; i++) add(neck, S(0.13, 8, 6), mane[i % mane.length], 0, 0.75 - i * 0.12, 0.08 - i * 0.1);
    // 꼬리
    const tail = new T.Group(); tail.position.set(0, 1.5, -0.85); body.add(tail);
    if (o.bushy) add(tail, S(0.22), dk, 0, -0.15, -0.3, 0.8).scale.set(0.9, 0.9, 2);
    else for (let i = 0; i < 4; i++) add(tail, S(0.11 - i * 0.01, 8, 6), mane[i % mane.length], 0, -i * 0.15, -0.1 - i * 0.06);
    // 안장
    add(body, new T.CylinderGeometry(0.5, 0.5, 0.15, 16, 1, false, 0, Math.PI), sm(o.saddle || 0xc0392b), 0, 1.86, -0.05, 0, Math.PI / 2, Math.PI / 2).scale.set(1, 1, 0.9);
    add(body, new T.BoxGeometry(0.06, 0.5, 0.18), sm(0xffd23f, { metalness: 0.6 }), 0.42, 1.55, -0.05);
    add(body, new T.BoxGeometry(0.06, 0.5, 0.18), sm(0xffd23f, { metalness: 0.6 }), -0.42, 1.55, -0.05);
    const L = legs(body, c, [[-0.3, 0.5], [0.3, 0.5], [-0.3, -0.5], [0.3, -0.5]], 1.0, 0.13);
    L.forEach((l) => add(l, new T.CylinderGeometry(0.15, 0.16, 0.12, 10), sm(o.hoof || 0x3a2a1a), 0, -0.96, 0));
    return { root, body, head, neck, tail, legs: L, type: 'quad', seat: 1.62 };
  }
  const MB = {};
  MB.donkey = () => quad({ color: 0x9a8f86, dark: 0x4a3f38, light: 0xe8e0d6, earL: 0.55, earW: 0.1, blush: 0xff9e9e });
  MB.wolf = () => { const m = quad({ color: 0x5a6b8a, dark: 0x2e3850, light: 0xcfd6e2, earL: 0.3, bushy: true, saddle: 0x2e3850, hoof: 0x2e3850 }); m.trail = 0x9fd0ff; return m; };
  MB.unicorn = () => { const m = quad({ color: 0xfbf7ff, dark: 0xd0b0ff, light: 0xffffff, earL: 0.25, horn: true, rainbow: true, saddle: 0xb388ff, hoof: 0xe0c0ff, blush: 0xff8fd0 }); m.trail = 'rainbow'; return m; };
  MB.chicken = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const w = sm(0xfffaf0), r = sm(0xff3b3b), y = sm(0xffb02a);
    add(body, S(0.85, 20, 16), w, 0, 1.75, -0.1).scale.set(0.95, 0.9, 1.1);
    const head = new T.Group(); head.position.set(0, 2.55, 0.55); body.add(head);
    add(head, S(0.42), w);
    add(head, new T.ConeGeometry(0.13, 0.35, 8), y, 0, -0.02, 0.48, Math.PI / 2);
    for (let i = 0; i < 3; i++) add(head, S(0.12), r, 0, 0.42 + (i === 1 ? 0.06 : 0), 0.12 - i * 0.14);
    add(head, S(0.09), r, 0, -0.22, 0.38).scale.set(0.7, 1.3, 0.7);
    eyes(head, 0.08, 0.34, 0.2, 0.07);
    const wings = [];
    for (const s of [-1, 1]) { const g = new T.Group(); g.position.set(0.78 * s, 1.85, -0.1); body.add(g); add(g, S(0.35), w, 0.05 * s, -0.15, 0).scale.set(0.35, 0.9, 1.2); wings.push(g); }
    const tail = new T.Group(); tail.position.set(0, 2.1, -0.95); body.add(tail);
    for (let i = -1; i <= 1; i++) add(tail, S(0.2), w, i * 0.18, 0.2, -0.05, -0.6).scale.set(0.5, 1.3, 0.5);
    add(body, new T.CylinderGeometry(0.55, 0.55, 0.14, 16, 1, false, 0, Math.PI), sm(0xc0392b), 0, 2.5, -0.25, 0, Math.PI / 2, Math.PI / 2).scale.set(1, 1, 0.9);
    const L = [];
    for (const s of [-1, 1]) {
      const g = new T.Group(); g.position.set(0.3 * s, 1.05, 0); body.add(g);
      add(g, new T.CylinderGeometry(0.07, 0.06, 1.05, 8), y, 0, -0.52, 0);
      for (const a of [-0.5, 0, 0.5]) add(g, new T.BoxGeometry(0.06, 0.05, 0.3), y, Math.sin(a) * 0.12, -1.02, 0.12 + Math.cos(a) * 0.02, 0, a, 0);
      L.push(g);
    }
    return { root, body, head, wings, tail, legs: L, type: 'bird', seat: 2.28 };
  };
  MB.cloud = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const m = new T.MeshStandardMaterial({ color: G.C(0xffe9a0), emissive: G.C(0xffc84a), emissiveIntensity: 0.45, roughness: 0.6, flatShading: true });
    const R = G.rng(3);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; add(body, new T.IcosahedronGeometry(0.45 + R() * 0.25, 1), m, Math.cos(a) * 0.75, 0.6 + R() * 0.15, Math.sin(a) * 0.95 - 0.1); }
    add(body, new T.IcosahedronGeometry(0.7, 1), m, 0, 0.75, 0);
    add(body, new T.IcosahedronGeometry(0.45, 1), m, 0, 0.6, -1.25);
    add(body, new T.IcosahedronGeometry(0.3, 1), m, 0.1, 0.65, -1.75);
    return { root, body, type: 'cloud', seat: 1.0, trail: 0xffe9a0, float: 0.6 };
  };
  G.makeMount = function (id) {
    const m = (MB[id] || MB.donkey)();
    m.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    m.id = id;
    return m;
  };
  G.animMount = function (m, t, sp, dt) {
    const b = m.body;
    if (m.type === 'quad') {
      const f = 9 + sp * 5;
      m.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * f + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.75 * sp));
      b.position.y = Math.abs(Math.sin(t * f)) * 0.12 * sp + Math.sin(t * 2) * 0.015;
      if (m.neck) m.neck.rotation.x = Math.sin(t * f * 2) * 0.06 * sp + Math.sin(t * 1.2) * 0.04;
      if (m.tail) m.tail.rotation.x = 0.3 * sp + Math.sin(t * 3) * 0.15;
    } else if (m.type === 'bird') {
      const f = 12;
      m.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * f + i * Math.PI) * 0.8 * sp));
      b.position.y = Math.abs(Math.sin(t * f)) * 0.15 * sp;
      b.rotation.z = Math.sin(t * f / 2) * 0.06 * sp;
      m.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.1 + Math.abs(Math.sin(t * (sp > 0.1 ? 18 : 3))) * (sp > 0.1 ? 0.7 : 0.08))));
      if (m.head) m.head.rotation.x = Math.sin(t * f) * 0.12 * sp;
    } else if (m.type === 'cloud') {
      b.position.y = m.float + Math.sin(t * 2) * 0.12;
      b.rotation.z = Math.sin(t * 1.3) * 0.04;
      b.rotation.x = -sp * 0.08;
    }
  };
})();
