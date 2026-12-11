/* 환장 RPG 3D — 캐릭터, 무기, 몬스터 모델 + 이펙트 */
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const mat = G.mat;

  function add(parent, geo, m, x, y, z, rx, ry, rz) {
    const me = new T.Mesh(geo, m);
    me.position.set(x || 0, y || 0, z || 0);
    me.rotation.set(rx || 0, ry || 0, rz || 0);
    me.castShadow = true;
    parent.add(me);
    return me;
  }
  G.add = add;

  /* ================= 사람형 ================= */
  G.makeHumanoid = function (o) {
    o = o || {};
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    const M = {
      skin: mat(o.skin || 0xffd7b0), shirt: mat(o.shirt || 0x4f7bff), pants: mat(o.pants || 0x3b3f6b),
      hair: mat(o.hair || 0x5a3a22), shoe: mat(o.shoe || 0x3a2a1a), eye: mat(0x1a1a1a, { roughness: 0.3 }), belt: mat(o.belt || 0x6b4423),
    };
    const legs = [], arms = [];
    for (const s of [-1, 1]) {
      const p = new T.Group(); p.position.set(0.17 * s, 0.82, 0); body.add(p);
      add(p, new T.CylinderGeometry(0.13, 0.11, 0.62, 8), M.pants, 0, -0.31, 0);
      add(p, new T.BoxGeometry(0.24, 0.17, 0.38), M.shoe, 0, -0.68, 0.06);
      legs.push(p);
    }
    add(body, new T.CylinderGeometry(0.31, 0.36, 0.72, 10), M.shirt, 0, 1.18, 0);
    add(body, new T.CylinderGeometry(0.37, 0.37, 0.11, 10), M.belt, 0, 0.86, 0);
    for (const s of [-1, 1]) {
      const p = new T.Group(); p.position.set(0.43 * s, 1.48, 0); body.add(p);
      add(p, new T.SphereGeometry(0.14, 8, 6), M.shirt);
      add(p, new T.CylinderGeometry(0.1, 0.085, 0.52, 8), M.shirt, 0, -0.28, 0);
      add(p, new T.SphereGeometry(0.105, 8, 6), M.skin, 0, -0.58, 0);
      const hand = new T.Group(); hand.position.set(0, -0.6, 0.02); p.add(hand);
      p.hand = hand;
      arms.push(p);
    }
    const head = new T.Group(); head.position.y = 1.97; body.add(head);
    add(head, new T.SphereGeometry(0.42, 18, 14), new T.MeshStandardMaterial({ color: M.skin.color, roughness: 0.6 }));
    for (const s of [-1, 1]) {
      add(head, new T.SphereGeometry(0.065, 8, 6), M.eye, 0.15 * s, 0.03, 0.37);
      add(head, new T.SphereGeometry(0.022, 6, 4), mat(0xffffff), 0.15 * s + 0.02, 0.06, 0.425);
      add(head, new T.SphereGeometry(0.06, 8, 6), mat(0xff9e9e, { transparent: true, opacity: 0.55 }), 0.25 * s, -0.08, 0.33);
    }
    add(head, new T.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), M.eye, 0, -0.14, 0.385, 0, 0, Math.PI);
    if (o.hair !== null) add(head, new T.SphereGeometry(0.445, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), new T.MeshStandardMaterial({ color: M.hair.color, roughness: 0.8 }), 0, 0.03, -0.03, -0.15);
    const H = { root, body, legs, arms, head, M, cape: null };
    if (o.hat) G.addHat(H, o.hat, o.hatColor);
    if (o.cape) G.addCape(H, o.cape);
    if (o.scale) root.scale.setScalar(o.scale);
    return H;
  };

  G.addHat = function (H, kind, color) {
    const h = H.head;
    if (H.hat) h.remove(H.hat);
    const g = new T.Group();
    h.add(g);
    H.hat = g;
    if (kind === 'wizard') {
      add(g, new T.CylinderGeometry(0.62, 0.62, 0.05, 20), mat(color || 0x3b2d8f), 0, 0.28, 0);
      const c = add(g, new T.ConeGeometry(0.4, 1.05, 14), mat(color || 0x3b2d8f), 0.05, 0.8, -0.05, -0.18, 0, -0.12);
      add(g, new T.TorusGeometry(0.4, 0.05, 6, 16), mat(0xffd23f, { metalness: 0.6, roughness: 0.3 }), 0, 0.33, 0, Math.PI / 2);
      void c;
    } else if (kind === 'helmet') {
      add(g, new T.SphereGeometry(0.47, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(color || 0xb8c2cc, { metalness: 0.75, roughness: 0.3 }), 0, 0.02, 0);
      add(g, new T.BoxGeometry(0.08, 0.12, 0.5), mat(0xb8c2cc, { metalness: 0.75, roughness: 0.3 }), 0, 0.45, 0);
      add(g, new T.ConeGeometry(0.1, 0.55, 6), mat(0xe74c3c), 0, 0.7, -0.15, -0.6);
    } else if (kind === 'hood') {
      add(g, new T.SphereGeometry(0.47, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(color || 0x2e7d4f), 0, 0.02, -0.04, -0.2);
      add(g, new T.ConeGeometry(0.05, 0.7, 5), mat(0xffffff), 0.3, 0.45, -0.1, 0.2, 0, -0.7);
    } else if (kind === 'bandana') {
      add(g, new T.CylinderGeometry(0.44, 0.44, 0.13, 16), mat(color || 0xe74c3c), 0, 0.18, 0, -0.12);
      add(g, new T.BoxGeometry(0.1, 0.3, 0.06), mat(color || 0xe74c3c), 0.12, 0.05, -0.44, 0.3, 0, 0.4);
    } else if (kind === 'crown') {
      add(g, new T.CylinderGeometry(0.32, 0.36, 0.22, 8, 1, true), mat(0xffd23f, { metalness: 0.8, roughness: 0.25, side: T.DoubleSide }), 0, 0.45, 0);
    } else if (kind === 'elder') {
      add(g, new T.SphereGeometry(0.43, 14, 10), mat(0xeeeeee), 0, -0.25, 0.18, 0, 0, 0).scale.set(0.8, 0.6, 0.5);
    }
  };

  G.addCape = function (H, color) {
    if (H.cape) H.body.remove(H.cape);
    const piv = new T.Group();
    piv.position.set(0, 1.58, -0.3);
    const geo = new T.PlaneGeometry(0.9, 1.25, 1, 4);
    geo.translate(0, -0.62, 0);
    const c = add(piv, geo, new T.MeshStandardMaterial({ color: G.C(color), side: T.DoubleSide, roughness: 0.8 }));
    c.castShadow = true;
    piv.rotation.x = 0.15;
    H.body.add(piv);
    H.cape = piv;
  };

  /* ================= 무기 ================= */
  const TIERC = [0xffffff, 0x6bff9a, 0x4fb4ff, 0xc27bff, 0xffa83d, 0xff4d6d, 0xfff35c];
  G.tierColor = (p) => TIERC[p >= 30 ? 6 : p >= 25 ? 5 : p >= 20 ? 4 : p >= 15 ? 3 : p >= 10 ? 2 : p >= 5 ? 1 : 0];
  G.makeWeapon = function (kind, plus) {
    const g = new T.Group();
    const glow = plus >= 10, gc = G.tierColor(plus);
    const metal = mat(0xdfe6ee, { metalness: 0.85, roughness: 0.22, emissive: glow ? G.C(gc) : new T.Color(0), emissiveIntensity: glow ? 0.6 : 0 });
    const wood = mat(0x7a5232), gold = mat(0xffcf3f, { metalness: 0.8, roughness: 0.3 });
    let tip = null;
    if (kind === 'stick') {
      add(g, new T.CylinderGeometry(0.05, 0.07, 1.2, 6), wood, 0, 0.45, 0);
      tip = new T.Vector3(0, 1.05, 0);
    } else if (kind === 'sword') {
      add(g, new T.BoxGeometry(0.13, 1.3, 0.045), metal, 0, 0.88, 0);
      add(g, new T.ConeGeometry(0.092, 0.22, 4), metal, 0, 1.63, 0, 0, Math.PI / 4);
      add(g, new T.BoxGeometry(0.5, 0.08, 0.13), gold, 0, 0.21, 0);
      add(g, new T.CylinderGeometry(0.05, 0.05, 0.36, 6), mat(0x4a2c17), 0, 0, 0);
      add(g, new T.SphereGeometry(0.07, 8, 6), gold, 0, -0.2, 0);
      tip = new T.Vector3(0, 1.7, 0);
    } else if (kind === 'bow') {
      const arc = add(g, new T.TorusGeometry(0.72, 0.045, 6, 18, Math.PI * 1.1), wood, 0, 0.1, 0.05, 0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.55);
      arc.material = mat(glow ? 0x8a5a2a : 0x7a5232, { emissive: glow ? G.C(gc) : new T.Color(0), emissiveIntensity: glow ? 0.5 : 0 });
      add(g, new T.CylinderGeometry(0.008, 0.008, 1.36, 3), mat(0xeeeeee), 0, 0.1, -0.12);
      tip = new T.Vector3(0, 0.1, 0.4);
    } else if (kind === 'staff') {
      add(g, new T.CylinderGeometry(0.045, 0.06, 1.9, 7), wood, 0, 0.55, 0);
      add(g, new T.TorusGeometry(0.17, 0.03, 6, 14), gold, 0, 1.52, 0);
      add(g, new T.SphereGeometry(0.15, 14, 10), new T.MeshStandardMaterial({ color: G.C(0x8fe8ff), emissive: G.C(glow ? gc : 0x45c6ff), emissiveIntensity: 1.3, roughness: 0.15 }), 0, 1.52, 0);
      tip = new T.Vector3(0, 1.52, 0);
    }
    if (glow && tip) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: G.glowTex(), color: gc, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      s.position.copy(tip); s.scale.setScalar(0.8 + Math.min(1.2, (plus - 10) * 0.06));
      g.add(s);
      g.userData.glow = s;
    }
    g.userData.tip = tip;
    return g;
  };

  /* ================= 몬스터 ================= */
  function eyes(parent, y, z, sep, size, angry) {
    for (const s of [-1, 1]) {
      add(parent, new T.SphereGeometry(size, 10, 8), mat(0xffffff), sep * s, y, z);
      add(parent, new T.SphereGeometry(size * 0.55, 8, 6), mat(0x111111), sep * s, y, z + size * 0.6);
      if (angry) add(parent, new T.BoxGeometry(size * 2, size * 0.35, size * 0.3), mat(0x111111), sep * s, y + size * 1.05, z + size * 0.4, 0, 0, -s * 0.35);
    }
  }
  function legs4(parent, m, w, l, len, r) {
    const L = [];
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const p = new T.Group(); p.position.set(w * sx, len, l * sz); parent.add(p);
      add(p, new T.CylinderGeometry(r, r * 0.8, len, 6), m, 0, -len / 2, 0);
      L.push(p);
    }
    return L;
  }

  const B = {};
  B.slime = (o) => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const col = o.color || 0x7ed957;
    const m = new T.MeshStandardMaterial({ color: G.C(col), roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.88 });
    const s = add(body, new T.SphereGeometry(0.85, 20, 14), m, 0, 0.62, 0); s.scale.set(1, 0.78, 1);
    add(body, new T.SphereGeometry(0.22, 10, 8), mat(0xffffff, { transparent: true, opacity: 0.5 }), -0.35, 1.05, 0.35);
    eyes(body, 0.75, 0.66, 0.24, 0.14);
    add(body, new T.TorusGeometry(0.1, 0.03, 6, 10, Math.PI), mat(0x222222), 0, 0.5, 0.8, 0, 0, Math.PI);
    return { root, body, type: 'bounce', h: 1.4 };
  };
  B.rabbit = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const fur = mat(0xf4ece0), pink = mat(0xffb3c6);
    add(body, new T.SphereGeometry(0.5, 14, 10), fur, 0, 0.5, -0.05).scale.set(1, 0.9, 1.1);
    const head = new T.Group(); head.position.set(0, 0.95, 0.35); body.add(head);
    add(head, new T.SphereGeometry(0.36, 14, 10), fur);
    for (const s of [-1, 1]) { const e = add(head, new T.BoxGeometry(0.12, 0.6, 0.06), fur, 0.14 * s, 0.5, -0.05, -0.15, 0, s * 0.15); add(e, new T.BoxGeometry(0.06, 0.45, 0.02), pink, 0, 0, 0.035); }
    add(head, new T.ConeGeometry(0.07, 0.38, 6), mat(0xffd23f, { metalness: 0.4 }), 0, 0.4, 0.2, 0.5);
    eyes(head, 0.06, 0.3, 0.13, 0.07, true);
    add(head, new T.SphereGeometry(0.05, 6, 4), pink, 0, -0.06, 0.35);
    add(body, new T.SphereGeometry(0.15, 8, 6), fur, 0, 0.55, -0.6);
    return { root, body, type: 'hop', h: 1.6 };
  };
  B.boar = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const fur = mat(0x8a5a3c);
    add(body, new T.SphereGeometry(0.7, 14, 10), fur, 0, 0.95, 0).scale.set(1, 0.85, 1.35);
    add(body, new T.BoxGeometry(0.15, 0.35, 1.2), mat(0x4a2e1e), 0, 1.55, -0.1);
    const head = new T.Group(); head.position.set(0, 1.0, 0.95); body.add(head);
    add(head, new T.SphereGeometry(0.45, 12, 10), fur);
    add(head, new T.CylinderGeometry(0.2, 0.22, 0.25, 10), mat(0xf0a0a0), 0, -0.08, 0.42, Math.PI / 2);
    for (const s of [-1, 1]) add(head, new T.ConeGeometry(0.06, 0.35, 6), mat(0xfff8e8), 0.24 * s, -0.12, 0.42, -0.9, 0, s * 0.3);
    eyes(head, 0.12, 0.35, 0.18, 0.07, true);
    const L = legs4(body, mat(0x5a3a26), 0.35, 0.55, 0.55, 0.13);
    return { root, body, legs: L, type: 'quad', h: 1.9 };
  };
  B.mushroom = (o) => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    add(body, new T.CylinderGeometry(0.33, 0.42, 0.85, 12), mat(0xf6ead2), 0, 0.45, 0);
    const capC = o.color || 0xe53935;
    add(body, new T.SphereGeometry(0.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(capC, { flatShading: false }), 0, 0.85, 0).scale.set(1, 0.75, 1);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; add(body, new T.SphereGeometry(0.11, 8, 6), mat(0xffffff), Math.cos(a) * 0.5, 1.22, Math.sin(a) * 0.5); }
    eyes(body, 0.55, 0.34, 0.13, 0.08);
    const L = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.18 * s, 0.15, 0); body.add(p); add(p, new T.SphereGeometry(0.13, 8, 6), mat(0xf6ead2), 0, -0.05, 0.05); L.push(p); }
    return { root, body, legs: L, type: 'biped', h: 1.6 };
  };
  B.wolf = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const fur = mat(0x7d8597), light = mat(0xcfd6e2);
    add(body, new T.SphereGeometry(0.55, 14, 10), fur, 0, 1.0, 0).scale.set(0.9, 0.85, 1.6);
    const head = new T.Group(); head.position.set(0, 1.3, 0.85); body.add(head);
    add(head, new T.SphereGeometry(0.38, 12, 10), fur);
    add(head, new T.BoxGeometry(0.26, 0.22, 0.4), light, 0, -0.08, 0.35);
    add(head, new T.SphereGeometry(0.06, 6, 4), mat(0x111111), 0, -0.02, 0.56);
    for (const s of [-1, 1]) add(head, new T.ConeGeometry(0.12, 0.3, 4), fur, 0.2 * s, 0.38, -0.05);
    eyes(head, 0.1, 0.28, 0.15, 0.065, true);
    add(body, new T.ConeGeometry(0.15, 0.8, 6), fur, 0, 1.2, -0.95, -1.9);
    const L = legs4(body, fur, 0.28, 0.5, 0.65, 0.1);
    return { root, body, legs: L, type: 'quad', h: 1.9 };
  };
  B.humanoid = (o) => {
    const H = G.makeHumanoid(o);
    if (o.ears) for (const s of [-1, 1]) add(H.head, new T.ConeGeometry(0.12, 0.45, 4), H.M.skin, 0.45 * s, 0.05, 0, 0, 0, -s * 1.3);
    if (o.weapon) { const w = G.makeWeapon(o.weapon, 0); w.rotation.x = Math.PI / 2 * 0.85; H.arms[1].hand.add(w); }
    if (o.club) { const c = new T.Group(); add(c, new T.CylinderGeometry(0.14, 0.06, 1, 6), mat(0x6b4423), 0, 0.4, 0); c.rotation.x = 1.3; H.arms[1].hand.add(c); }
    if (o.eyeGlow) H.head.children.forEach((c) => { if (c.material === H.M.eye) { c.material = new T.MeshStandardMaterial({ color: G.C(o.eyeGlow), emissive: G.C(o.eyeGlow), emissiveIntensity: 2 }); } });
    return { root: H.root, body: H.body, legs: H.legs, arms: H.arms, head: H.head, type: 'human', h: 2.4 * (o.scale || 1) };
  };
  B.goblin = () => B.humanoid({ skin: 0x7cc142, shirt: 0x8b5a2b, pants: 0x5a3a26, hair: null, ears: true, club: true, scale: 0.8 });
  B.skeleton = () => B.humanoid({ skin: 0xf1eee6, shirt: 0xe8e4da, pants: 0xd8d4ca, shoe: 0xbfb9ad, hair: null, weapon: 'sword', eyeGlow: 0xff6b3d, belt: 0x5a4a3a });
  B.yeti = () => B.humanoid({ skin: 0xbfe3ff, shirt: 0xf4f8ff, pants: 0xe8eef8, shoe: 0xd0dcea, hair: 0xffffff, scale: 1.45 });
  B.golem = (o) => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const st = mat(o.color || 0xc9a56a, o.gold ? { metalness: 0.6, roughness: 0.35 } : {});
    add(body, new T.BoxGeometry(1.5, 1.4, 1.0), st, 0, 1.9, 0, 0.1);
    const head = new T.Group(); head.position.set(0, 2.85, 0.15); body.add(head);
    add(head, new T.BoxGeometry(0.75, 0.6, 0.65), st);
    for (const s of [-1, 1]) add(head, new T.BoxGeometry(0.15, 0.08, 0.05), new T.MeshStandardMaterial({ color: G.C(0xffa94d), emissive: G.C(0xff7a1a), emissiveIntensity: 2 }), 0.17 * s, 0.05, 0.33);
    if (o.gold) { add(head, new T.BoxGeometry(1.1, 0.9, 0.2), mat(0x2b5fbf), 0, -0.1, -0.35); add(head, new T.BoxGeometry(0.9, 0.18, 0.75), mat(0xffd23f, { metalness: 0.7 }), 0, 0.32, 0); }
    const arms = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.95 * s, 2.4, 0); body.add(p); add(p, new T.BoxGeometry(0.5, 1.4, 0.5), st, 0, -0.6, 0); add(p, new T.BoxGeometry(0.62, 0.5, 0.62), st, 0, -1.4, 0.05); arms.push(p); }
    const L = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.42 * s, 1.2, 0); body.add(p); add(p, new T.BoxGeometry(0.55, 1.2, 0.6), st, 0, -0.6, 0); L.push(p); }
    return { root, body, legs: L, arms, head, type: 'human', h: 3.4 };
  };
  B.scorpion = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const sh = mat(0xb5532f, { roughness: 0.4 });
    add(body, new T.SphereGeometry(0.6, 12, 8), sh, 0, 0.55, 0).scale.set(1, 0.55, 1.3);
    add(body, new T.SphereGeometry(0.38, 10, 8), sh, 0, 0.6, 0.75).scale.set(1, 0.6, 0.9);
    eyes(body, 0.82, 0.95, 0.12, 0.06, true);
    const tail = new T.Group(); tail.position.set(0, 0.7, -0.75); body.add(tail);
    let prev = tail;
    for (let i = 0; i < 5; i++) { const sg = new T.Group(); sg.position.set(0, i ? 0.32 : 0, i ? 0 : 0); sg.rotation.x = -0.45; prev.add(sg); add(sg, new T.SphereGeometry(0.2 - i * 0.015, 8, 6), sh, 0, 0.16, 0); prev = sg; }
    add(prev, new T.ConeGeometry(0.1, 0.4, 6), mat(0x222222), 0, 0.45, 0.1, 0.6);
    for (const s of [-1, 1]) { const c = new T.Group(); c.position.set(0.45 * s, 0.55, 1.0); body.add(c); add(c, new T.SphereGeometry(0.22, 8, 6), sh, 0, 0, 0.25).scale.set(0.9, 0.6, 1.3); add(c, new T.ConeGeometry(0.08, 0.35, 5), sh, 0.08 * s, 0, 0.55, Math.PI / 2); }
    const L = [];
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.45 * s, 0.5, 0.35 - i * 0.35); body.add(p); add(p, new T.CylinderGeometry(0.04, 0.03, 0.7, 4), mat(0x7a3520), 0.3 * s, -0.2, 0, 0, 0, s * 1.1); L.push(p); }
    return { root, body, legs: L, type: 'crawl', h: 1.6, tail };
  };
  B.snowman = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const sn = mat(0xfafcff, { flatShading: false, roughness: 0.9 });
    add(body, new T.SphereGeometry(0.62, 16, 12), sn, 0, 0.6, 0);
    add(body, new T.SphereGeometry(0.46, 16, 12), sn, 0, 1.45, 0);
    const head = new T.Group(); head.position.y = 2.1; body.add(head);
    add(head, new T.SphereGeometry(0.34, 16, 12), sn);
    add(head, new T.ConeGeometry(0.07, 0.45, 8), mat(0xff8a2e), 0, 0, 0.5, Math.PI / 2);
    eyes(head, 0.1, 0.28, 0.12, 0.05);
    add(head, new T.CylinderGeometry(0.22, 0.26, 0.38, 10), mat(0x3b4a8f), 0, 0.38, 0);
    add(head, new T.CylinderGeometry(0.36, 0.36, 0.05, 12), mat(0x3b4a8f), 0, 0.2, 0);
    add(body, new T.TorusGeometry(0.4, 0.07, 6, 16), mat(0xe53935), 0, 1.8, 0, Math.PI / 2);
    const arms = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.4 * s, 1.5, 0); body.add(p); add(p, new T.CylinderGeometry(0.03, 0.04, 0.9, 4), mat(0x6b4423), 0.4 * s, 0.2, 0, 0, 0, -s * 1.0); arms.push(p); }
    add(body, new T.SphereGeometry(0.05, 6, 4), mat(0x222222), 0, 1.55, 0.45);
    add(body, new T.SphereGeometry(0.05, 6, 4), mat(0x222222), 0, 1.35, 0.46);
    return { root, body, arms, type: 'waddle', h: 2.6 };
  };
  B.icespirit = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const ice = new T.MeshStandardMaterial({ color: G.C(0xbdf3ff), emissive: G.C(0x3fc8ff), emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.9 });
    const core = add(body, new T.OctahedronGeometry(0.55, 0), ice, 0, 1.5, 0);
    core.scale.y = 1.5;
    eyes(body, 1.6, 0.35, 0.14, 0.07, true);
    const orb = new T.Group(); orb.position.y = 1.5; body.add(orb);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28; add(orb, new T.OctahedronGeometry(0.2, 0), ice, Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: G.glowTex(), color: 0x6fdcff, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 }));
    s.position.y = 1.5; s.scale.setScalar(3);
    body.add(s);
    return { root, body, type: 'float', h: 2.4, orb };
  };
  /* ---- 보스 ---- */
  B.kingslime = () => {
    const m = B.slime({ color: 0x5fd0ff });
    const crown = new T.Group(); crown.position.y = 1.2; m.body.add(crown);
    const gold = mat(0xffd23f, { metalness: 0.8, roughness: 0.25 });
    add(crown, new T.CylinderGeometry(0.35, 0.4, 0.22, 10, 1, true), new T.MeshStandardMaterial({ color: gold.color, metalness: 0.8, roughness: 0.25, side: T.DoubleSide }));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; add(crown, new T.ConeGeometry(0.08, 0.25, 4), gold, Math.cos(a) * 0.36, 0.22, Math.sin(a) * 0.36); }
    add(crown, new T.SphereGeometry(0.07, 8, 6), mat(0xff3d6d, { emissive: G.C(0xff0040), emissiveIntensity: 0.6 }), 0, 0.05, 0.4);
    m.root.scale.setScalar(3.2);
    m.h = 4.6;
    return m;
  };
  B.treant = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const bark = mat(0x6b4a2f), leaf = mat(0x3f8f3a);
    add(body, new T.CylinderGeometry(0.75, 1.0, 3.2, 9), bark, 0, 1.9, 0);
    add(body, new T.IcosahedronGeometry(1.7, 0), leaf, 0, 4.2, 0);
    add(body, new T.IcosahedronGeometry(1.2, 0), mat(0x4fa83d), 1, 3.8, 0.5);
    add(body, new T.IcosahedronGeometry(1.1, 0), mat(0x2f7a32), -1, 4, -0.3);
    for (const s of [-1, 1]) add(body, new T.BoxGeometry(0.3, 0.16, 0.05), new T.MeshStandardMaterial({ color: G.C(0xffe26b), emissive: G.C(0xffc400), emissiveIntensity: 2 }), 0.3 * s, 2.7, 0.78);
    add(body, new T.BoxGeometry(0.6, 0.12, 0.05), mat(0x2a1a0e), 0, 2.2, 0.8);
    const arms = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.85 * s, 2.6, 0); body.add(p); add(p, new T.CylinderGeometry(0.18, 0.26, 2, 6), bark, 0.4 * s, -0.8, 0.2, 0.2, 0, s * 0.5); add(p, new T.IcosahedronGeometry(0.45, 0), leaf, 0.9 * s, -1.7, 0.4); arms.push(p); }
    const L = [];
    for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0.45 * s, 0.6, 0); body.add(p); add(p, new T.CylinderGeometry(0.25, 0.35, 0.8, 6), bark, 0, -0.3, 0); L.push(p); }
    root.scale.setScalar(1.6);
    return { root, body, legs: L, arms, type: 'human', h: 9 };
  };
  B.pharaoh = () => { const m = B.golem({ color: 0xe8c15a, gold: true }); m.root.scale.setScalar(2.2); m.h = 7.6; return m; };
  B.dragon = () => {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const sc = mat(0x7fc8ff, { roughness: 0.35, metalness: 0.2 }), belly = mat(0xe6f6ff), horn = mat(0xf4f4f4);
    add(body, new T.SphereGeometry(1, 14, 10), sc, 0, 1.9, 0).scale.set(1.05, 0.95, 1.7);
    add(body, new T.SphereGeometry(0.8, 12, 8), belly, 0, 1.6, 0.4).scale.set(0.9, 0.8, 1.3);
    const neck = new T.Group(); neck.position.set(0, 2.4, 1.3); neck.rotation.x = -0.6; body.add(neck);
    add(neck, new T.CylinderGeometry(0.35, 0.5, 1.6, 8), sc, 0, 0.7, 0);
    const head = new T.Group(); head.position.set(0, 1.55, 0.15); head.rotation.x = 0.6; neck.add(head);
    add(head, new T.BoxGeometry(0.8, 0.6, 1.0), sc);
    add(head, new T.BoxGeometry(0.6, 0.35, 0.7), sc, 0, -0.12, 0.75);
    for (const s of [-1, 1]) { add(head, new T.ConeGeometry(0.1, 0.7, 6), horn, 0.28 * s, 0.45, -0.35, -0.9); add(head, new T.BoxGeometry(0.16, 0.08, 0.05), new T.MeshStandardMaterial({ color: G.C(0xffffff), emissive: G.C(0x7ff0ff), emissiveIntensity: 2 }), 0.24 * s, 0.18, 0.5); }
    const wings = [];
    const wshape = new T.Shape(); wshape.moveTo(0, 0); wshape.lineTo(3.2, 1.4); wshape.lineTo(2.8, -0.2); wshape.lineTo(2.0, 0.2); wshape.lineTo(1.4, -0.6); wshape.lineTo(0.7, -0.1); wshape.lineTo(0, -0.4);
    for (const s of [-1, 1]) {
      const p = new T.Group(); p.position.set(0.6 * s, 2.6, 0.1); body.add(p);
      const w = add(p, new T.ShapeGeometry(wshape), new T.MeshStandardMaterial({ color: G.C(0x5aa8e6), side: T.DoubleSide, roughness: 0.5, transparent: true, opacity: 0.92 }), 0, 0, 0, Math.PI / 2, 0, 0);
      w.scale.x = s;
      wings.push(p);
    }
    let prev = new T.Group(); prev.position.set(0, 1.8, -1.5); body.add(prev);
    const tail = prev;
    for (let i = 0; i < 5; i++) { const sg = new T.Group(); sg.position.z = i ? -0.55 : 0; prev.add(sg); add(sg, new T.ConeGeometry(0.4 - i * 0.07, 0.8, 7), sc, 0, 0, -0.3, -Math.PI / 2); prev = sg; }
    const L = legs4(body, sc, 0.6, 0.8, 1.1, 0.22);
    root.scale.setScalar(2.1);
    return { root, body, legs: L, head, wings, tail, type: 'dragon', h: 9 };
  };

  G.makeMonster = function (kind) {
    const m = (B[kind] || B.slime)({});
    m.mats = [];
    m.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (!o.material.isSpriteMaterial && m.mats.indexOf(o.material) < 0) { m.mats.push(o.material); o.material.userData.e0 = o.material.emissive ? o.material.emissive.clone() : null; o.material.userData.ei0 = o.material.emissiveIntensity; }
      }
    });
    return m;
  };
  G.flash = function (m, on) {
    for (const mt of m.mats) {
      if (!mt.emissive) continue;
      if (on) { mt.emissive.setRGB(1, 1, 1); mt.emissiveIntensity = 0.7; }
      else { mt.emissive.copy(mt.userData.e0); mt.emissiveIntensity = mt.userData.ei0; }
    }
  };

  /* ---- 몬스터 애니메이션 ---- */
  G.animMonster = function (m, t, moving, atk, dt) {
    const sp = moving ? 1 : 0;
    const b = m.body;
    switch (m.type) {
      case 'bounce': {
        const s = Math.abs(Math.sin(t * (moving ? 7 : 3)));
        b.scale.set(1 + (1 - s) * 0.15, 0.85 + s * 0.25, 1 + (1 - s) * 0.15);
        b.position.y = moving ? s * 0.35 : 0;
        break;
      }
      case 'hop': {
        const s = Math.abs(Math.sin(t * 8));
        b.position.y = moving ? s * 0.5 : Math.abs(Math.sin(t * 2)) * 0.05;
        b.rotation.x = moving ? -0.15 : 0;
        break;
      }
      case 'quad': case 'crawl': case 'dragon': {
        if (m.legs) m.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 10 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 * sp));
        b.position.y = Math.abs(Math.sin(t * 10)) * 0.06 * sp;
        if (m.wings) m.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.3 + Math.sin(t * 4) * 0.45)));
        if (m.tail) m.tail.rotation.y = Math.sin(t * 2) * 0.3;
        if (m.type === 'crawl' && m.tail) m.tail.rotation.x = atk > 0 ? -atk * 0.8 : Math.sin(t * 3) * 0.1;
        break;
      }
      case 'biped': case 'human': case 'waddle': {
        if (m.legs) m.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.7 * sp));
        if (m.arms) m.arms.forEach((a, i) => (a.rotation.x = Math.sin(t * 9 + i * Math.PI + Math.PI) * 0.5 * sp));
        if (m.type === 'waddle') b.rotation.z = Math.sin(t * 6) * 0.12 * (sp + 0.3);
        b.position.y = Math.abs(Math.sin(t * 9)) * 0.06 * sp;
        break;
      }
      case 'float': {
        b.position.y = Math.sin(t * 2) * 0.25;
        if (m.orb) m.orb.rotation.y += dt * 2;
        break;
      }
    }
    // 공격 동작: 앞으로 숙이기 / 팔 들기
    if (atk > 0) {
      b.rotation.x = -Math.sin(atk * Math.PI) * 0.35;
      if (m.arms) m.arms.forEach((a) => (a.rotation.x = -2.2 * Math.sin(atk * Math.PI)));
      if (m.head && m.type === 'dragon') m.head.rotation.x = 0.6 - Math.sin(atk * Math.PI) * 0.5;
    } else if (m.type !== 'hop') b.rotation.x *= 0.8;
  };

  /* ================= 이펙트 ================= */
  let glowT = null;
  G.glowTex = function () {
    if (glowT) return glowT;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowT = new T.CanvasTexture(c);
    return glowT;
  };

  const FX = (G.FX = {
    parts: [], free: [], meshes: [], scene: null,
    init(scene) { this.scene = scene; },
    sprite(color) {
      let s = this.free.pop();
      if (!s) {
        s = new T.Sprite(new T.SpriteMaterial({ map: G.glowTex(), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
        this.scene.add(s);
      }
      s.material.color.set(color);
      s.visible = true;
      return s;
    },
    spark(x, y, z, color, n, speed, size, life, opt) {
      opt = opt || {};
      for (let i = 0; i < n; i++) {
        if (this.parts.length > 500) break;
        const s = this.sprite(color);
        const a = Math.random() * 6.283, u = opt.up != null ? opt.up : Math.random() * 2 - 0.5;
        const sp = speed * (0.4 + Math.random() * 0.8);
        const v = new T.Vector3(Math.cos(a) * sp, u * sp, Math.sin(a) * sp);
        s.position.set(x + (Math.random() - 0.5) * (opt.spread || 0), y, z + (Math.random() - 0.5) * (opt.spread || 0));
        const sz = size * (0.6 + Math.random() * 0.7);
        s.scale.setScalar(sz);
        this.parts.push({ s, v, life: life * (0.7 + Math.random() * 0.5), max: life, sz, g: opt.g == null ? -6 : opt.g, drag: opt.drag || 2 });
      }
    },
    ring(x, y, z, r0, r1, color, life, width) {
      const m = new T.Mesh(new T.RingGeometry(1 - (width || 0.12), 1, 48), new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      this.scene.add(m);
      this.meshes.push({ m, t: 0, life, upd: (o, k) => { const r = r0 + (r1 - r0) * (1 - Math.pow(1 - k, 3)); o.m.scale.setScalar(r); o.m.material.opacity = 1 - k; } });
    },
    slash(x, y, z, yaw, radius, arc, color) {
      const g = new T.RingGeometry(radius * 0.45, radius, 32, 1, -arc / 2, arc);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      const piv = new T.Group();
      piv.position.set(x, y, z);
      piv.rotation.y = yaw - Math.PI / 2;
      piv.add(m);
      this.scene.add(piv);
      this.meshes.push({ m: piv, mat: m.material, geo: g, t: 0, life: 0.22, upd: (o, k) => { o.mat.opacity = (1 - k) * 0.9; o.m.scale.setScalar(0.8 + k * 0.35); } });
    },
    pillar(x, y, z, color, life, r, h) {
      const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 24, 1, true), new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      m.position.set(x, y + h / 2, z);
      this.scene.add(m);
      this.meshes.push({ m, t: 0, life, upd: (o, k) => { o.m.material.opacity = Math.sin(k * Math.PI) * 0.6; o.m.scale.set(1 - k * 0.5, 1, 1 - k * 0.5); } });
    },
    // 바닥 경고 원 (보스 패턴 등)
    tele(x, z, r, time, color) {
      const y = G.groundAt(x, z) + 0.12;
      const grp = new T.Group();
      grp.position.set(x, y, z);
      const fill = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: color || 0xff3030, transparent: true, opacity: 0.25, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2;
      const edge = new T.Mesh(new T.RingGeometry(0.94, 1, 48), new T.MeshBasicMaterial({ color: color || 0xff3030, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }));
      edge.rotation.x = -Math.PI / 2;
      edge.scale.setScalar(r);
      grp.add(fill); grp.add(edge);
      this.scene.add(grp);
      const o = { m: grp, t: 0, life: time, upd: (o, k) => { fill.scale.setScalar(r * k); fill.material.opacity = 0.2 + k * 0.2; } };
      this.meshes.push(o);
      return o;
    },
    teleLine(x, z, yaw, len, w, time, color) {
      const grp = new T.Group();
      grp.position.set(x, G.groundAt(x, z) + 0.15, z);
      grp.rotation.y = yaw;
      const pl = new T.Mesh(new T.PlaneGeometry(w, len), new T.MeshBasicMaterial({ color: color || 0xff3030, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide }));
      pl.rotation.x = -Math.PI / 2; pl.position.z = len / 2;
      grp.add(pl);
      this.scene.add(grp);
      this.meshes.push({ m: grp, t: 0, life: time, upd: (o, k) => { pl.material.opacity = 0.2 + k * 0.3 + Math.sin(k * 40) * 0.05; } });
    },
    update(dt) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; this.free.push(p.s); this.parts.splice(i, 1); continue; }
        p.v.y += p.g * dt;
        p.v.multiplyScalar(Math.exp(-p.drag * dt));
        p.s.position.addScaledVector(p.v, dt);
        const k = p.life / p.max;
        p.s.material.opacity = Math.min(1, k * 1.5);
        p.s.scale.setScalar(p.sz * (0.4 + k * 0.6));
      }
      for (let i = this.meshes.length - 1; i >= 0; i--) {
        const o = this.meshes[i];
        o.t += dt;
        const k = Math.min(1, o.t / o.life);
        o.upd(o, k);
        if (o.t >= o.life) {
          this.scene.remove(o.m);
          o.m.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
          this.meshes.splice(i, 1);
        }
      }
    },
  });
})();
