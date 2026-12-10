/* NEON RPG — visual effects: glow sprites, particles, rings, bolts, floating text */
(function () {
  'use strict';
  const NR = window.NR, U = NR.U, TAU = NR.TAU;

  const glowCache = {};
  NR.glow = function (color) {
    let c = glowCache[color];
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const [r, gg, b] = U.hexToRgb(color);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${gg},${b},0.9)`);
    grad.addColorStop(0.25, `rgba(${r},${gg},${b},0.45)`);
    grad.addColorStop(0.6, `rgba(${r},${gg},${b},0.12)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache[color] = c;
    return c;
  };

  const MAX_PARTS = 1400;

  class FX {
    constructor() { this.clear(); }
    clear() {
      this.parts = []; this.rings = []; this.bolts = []; this.texts = [];
      this.shake = 0; this.shakeOn = true;
    }
    addShake(v) { if (this.shakeOn) this.shake = Math.min(30, Math.max(this.shake, v)); }

    burst(x, y, color, n, speed, size, life, opt) {
      opt = opt || {};
      for (let i = 0; i < n; i++) {
        if (this.parts.length >= MAX_PARTS) this.parts.shift();
        const a = opt.ang != null ? opt.ang + U.rand(-opt.spread, opt.spread) : Math.random() * TAU;
        const s = speed * U.rand(0.25, 1);
        this.parts.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: life * U.rand(0.6, 1.1), max: life, size: size * U.rand(0.6, 1.3),
          color, drag: opt.drag || 3.2, kind: opt.kind || 'spark',
        });
      }
    }
    trail(x, y, color, size, life) {
      if (this.parts.length >= MAX_PARTS) return;
      this.parts.push({ x, y, vx: U.rand(-15, 15), vy: U.rand(-15, 15), life, max: life, size, color, drag: 2, kind: 'dot' });
    }
    ring(x, y, r0, r1, color, life, width) {
      this.rings.push({ x, y, r0, r1, color, life, max: life, w: width || 3 });
    }
    bolt(pts, color, life, width) {
      this.bolts.push({ pts, color, life, max: life, w: width || 2.5 });
    }
    text(x, y, str, color, size, opt) {
      if (this.texts.length > 90) this.texts.shift();
      this.texts.push({ x: x + U.rand(-8, 8), y, str, color, size: size || 16, life: (opt && opt.life) || 0.8, max: (opt && opt.life) || 0.8, vy: -70, pop: 1 });
    }
    explosion(x, y, color, scale) {
      scale = scale || 1;
      this.burst(x, y, color, Math.round(14 * scale), 320 * scale, 3, 0.55);
      this.burst(x, y, '#ffffff', Math.round(5 * scale), 180 * scale, 2.2, 0.3);
      this.ring(x, y, 4, 46 * scale, color, 0.32, 3);
    }

    update(dt) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 60);
      const P = this.parts;
      let j = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        p.life -= dt;
        if (p.life <= 0) continue;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vy *= k;
        p.x += p.vx * dt; p.y += p.vy * dt;
        P[j++] = p;
      }
      P.length = j;
      this.rings = this.rings.filter((r) => (r.life -= dt) > 0);
      this.bolts = this.bolts.filter((b) => (b.life -= dt) > 0);
      this.texts = this.texts.filter((t) => {
        t.life -= dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 3); t.pop = Math.max(0, t.pop - dt * 6);
        return t.life > 0;
      });
    }

    render(ctx, view) {
      ctx.globalCompositeOperation = 'lighter';
      // particles
      for (const p of this.parts) {
        if (p.x < view.x0 || p.x > view.x1 || p.y < view.y0 || p.y > view.y1) continue;
        const t = p.life / p.max;
        ctx.globalAlpha = Math.min(1, t * 1.4);
        ctx.fillStyle = p.color;
        if (p.kind === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * t + 0.5;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
        } else {
          const s = p.size * (0.4 + t * 0.6);
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
      }
      // rings
      for (const r of this.rings) {
        const t = 1 - r.life / r.max;
        const rad = U.lerp(r.r0, r.r1, 1 - Math.pow(1 - t, 3));
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.w * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
      }
      // bolts
      for (const b of this.bolts) {
        const t = b.life / b.max;
        ctx.strokeStyle = b.color;
        for (let pass = 0; pass < 2; pass++) {
          ctx.globalAlpha = pass ? t : t * 0.35;
          ctx.lineWidth = pass ? b.w * 0.6 : b.w * 3;
          ctx.beginPath();
          ctx.moveTo(b.pts[0], b.pts[1]);
          for (let i = 2; i < b.pts.length; i += 2) ctx.lineTo(b.pts[i], b.pts[i + 1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    renderText(ctx) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (const t of this.texts) {
        const a = Math.min(1, t.life / t.max * 2.5);
        const sz = t.size * (1 + t.pop * 0.35);
        ctx.globalAlpha = a;
        ctx.font = `800 ${sz | 0}px "Segoe UI", system-ui, sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5,0,20,0.85)';
        ctx.strokeText(t.str, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.str, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  // jagged lightning between two points
  NR.lightning = function (x1, y1, x2, y2, jitter) {
    const pts = [x1, y1];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(3, Math.round(d / 22));
    const nx = -(y2 - y1) / (d || 1), ny = (x2 - x1) / (d || 1);
    for (let i = 1; i < n; i++) {
      const t = i / n, off = U.rand(-jitter, jitter);
      pts.push(x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off);
    }
    pts.push(x2, y2);
    return pts;
  };

  NR.FX = FX;
})();
