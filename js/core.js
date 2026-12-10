/* NEON RPG — core utilities */
(function () {
  'use strict';
  const NR = (window.NR = window.NR || {});
  const TAU = Math.PI * 2;

  NR.TAU = TAU;
  NR.U = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    choice: (arr) => arr[Math.floor(Math.random() * arr.length)],
    dist2: (ax, ay, bx, by) => {
      const dx = ax - bx, dy = ay - by;
      return dx * dx + dy * dy;
    },
    angleTo: (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax),
    angDiff(a, b) {
      let d = (b - a) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      return d;
    },
    // distance² from point (px,py) to segment (ax,ay)-(bx,by)
    segDist2(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t - px, cy = ay + dy * t - py;
      return cx * cx + cy * cy;
    },
    weighted(list) {
      let sum = 0;
      for (const it of list) sum += it.w;
      let r = Math.random() * sum;
      for (const it of list) {
        r -= it.w;
        if (r <= 0) return it.v;
      }
      return list[list.length - 1].v;
    },
    fmt(n) {
      n = Math.floor(n);
      if (n < 10000) return '' + n;
      const units = ['K', 'M', 'B', 'T', 'aa', 'ab', 'ac', 'ad', 'ae', 'af'];
      let i = -1, v = n;
      while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
      return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + units[i];
    },
    fmtTime(s) {
      s = Math.floor(s);
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
      const p = (x) => (x < 10 ? '0' + x : '' + x);
      return (h ? h + ':' + p(m) : m) + ':' + p(ss);
    },
    hexToRgb(hex) {
      const h = hex.replace('#', '');
      return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    },
  };
})();
