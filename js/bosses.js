/* NEON RPG — boss AI + rendering */
(function () {
  'use strict';
  const NR = window.NR, U = NR.U, TAU = NR.TAU;
  const S = (n) => NR.Audio.play(n);

  function setState(b, s) { b.state = s; b.stT = 0; b.cd = 0; b.cnt = 0; b.sub = 0; }
  function pick(b, list) {
    let s, guard = 0;
    do { s = U.choice(list); } while (list.length > 1 && s === b.lastPat && guard++ < 10);
    b.lastPat = s; setState(b, s);
  }
  function steer(b, tvx, tvy, dt, k) {
    const f = 1 - Math.exp(-dt * (k || 3));
    b.vx += (tvx - b.vx) * f; b.vy += (tvy - b.vy) * f;
  }
  function toPlayer(g, b) {
    const p = g.player;
    const dx = p.x - b.x, dy = p.y - b.y;
    return { a: Math.atan2(dy, dx), d: Math.hypot(dx, dy) || 1 };
  }
  function keepDist(g, b, dt, want, spd, strafe) {
    const { a, d } = toPlayer(g, b);
    const s = d > want + 40 ? 1 : d < want - 40 ? -0.8 : 0;
    const side = a + Math.PI / 2 * (b.strafeDir || 1);
    steer(b, Math.cos(a) * spd * s + Math.cos(side) * strafe, Math.sin(a) * spd * s + Math.sin(side) * strafe, dt, 2);
    if (Math.random() < dt * 0.25) b.strafeDir = -(b.strafeDir || 1);
  }
  function poly(ctx, n, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  }
  function summonAround(g, b, type, n, dist) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.3;
      g.spawnEnemy(type, b.x + Math.cos(a) * dist, b.y + Math.sin(a) * dist, { summon: true, elite: false });
    }
  }
  function strokeNeon(ctx, color, w, white) {
    ctx.strokeStyle = white ? '#ffffff' : color;
    ctx.lineWidth = w;
    ctx.stroke();
  }

  const AI = (NR.BOSS_AI = {});

  /* =============== 1. HEX WARDEN =============== */
  AI.hex = {
    init(g, b) { b.rot = 0; setState(b, 'idle'); },
    update(g, b, dt) {
      const P2 = b.phase2, { a } = toPlayer(g, b);
      b.rot += dt * (P2 ? 1.6 : 0.7);
      keepDist(g, b, dt, 320, 100, 55);
      b.stT += dt; b.cd -= dt;
      switch (b.state) {
        case 'idle':
          if (b.stT > (P2 ? 0.6 : 1.1)) pick(b, P2 ? ['spiral', 'rings', 'aimed', 'summon', 'spiral2'] : ['spiral', 'rings', 'aimed']);
          break;
        case 'spiral':
          if (b.cd <= 0) {
            b.cd = 0.085 / b.I;
            const arms = (P2 ? 3 : 2) + Math.min(3, b.tier);
            for (let k = 0; k < arms; k++) g.eShoot(b.x, b.y, b.stT * 2.1 + (k / arms) * TAU, 195 * b.sMul, b.dmg * 0.7, 8, b.color);
            S('eshoot');
          }
          if (b.stT > 3.4) setState(b, 'idle');
          break;
        case 'spiral2':
          if (b.cd <= 0) {
            b.cd = 0.11 / b.I;
            for (let k = 0; k < 3; k++) {
              g.eShoot(b.x, b.y, b.stT * 1.8 + (k / 3) * TAU, 180 * b.sMul, b.dmg * 0.7, 8, b.color);
              g.eShoot(b.x, b.y, -b.stT * 1.8 + (k / 3) * TAU, 180 * b.sMul, b.dmg * 0.7, 8, '#ffffff');
            }
            S('eshoot');
          }
          if (b.stT > 3.6) setState(b, 'idle');
          break;
        case 'rings':
          if (b.cd <= 0) {
            b.cd = 0.6;
            const n = Math.round((16 + b.tier * 3) * (P2 ? 1.3 : 1));
            g.ring(b.x, b.y, n, 170 * b.sMul, b.dmg * 0.75, (b.cnt % 2) * (Math.PI / n), b.color, 9);
            g.fx.ring(b.x, b.y, b.r, b.r * 2, b.color, 0.3, 4);
            b.cnt++; S('eshoot');
          }
          if (b.cnt >= (P2 ? 5 : 3)) setState(b, 'idle');
          break;
        case 'aimed':
          if (b.cd <= 0) {
            b.cd = 0.32;
            const n = P2 ? 7 : 5;
            for (let k = 0; k < n; k++) g.eShoot(b.x, b.y, a + (k - (n - 1) / 2) * 0.16, 300 * b.sMul, b.dmg * 0.8, 7, '#ffe23d');
            b.cnt++; S('eshoot');
          }
          if (b.cnt >= 6) setState(b, 'idle');
          break;
        case 'summon':
          if (b.cnt === 0) { summonAround(g, b, 'drone', 4 + Math.min(4, b.tier), 120); b.cnt = 1; g.fx.ring(b.x, b.y, 10, 200, b.color, 0.5, 5); }
          if (b.stT > 0.8) setState(b, 'idle');
          break;
      }
    },
    render(g, ctx, b, white) {
      const pulse = 1 + Math.sin(g.t * 6) * 0.05;
      g.glowAt(b.x, b.y, b.color, b.r * 5, 0.55);
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(40,0,40,0.75)';
      poly(ctx, 6, b.r * pulse, b.rot); ctx.fill(); strokeNeon(ctx, b.color, 4, white);
      poly(ctx, 6, b.r * 0.62, -b.rot * 1.5 + 0.5); strokeNeon(ctx, '#ffffff', 2, false);
      poly(ctx, 3, b.r * 0.35, b.rot * 2); strokeNeon(ctx, b.phase2 ? '#ffe23d' : b.color, 3, white);
      for (let i = 0; i < 6; i++) {
        const an = b.rot + (i / 6) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(an) * b.r * 1.25, Math.sin(an) * b.r * 1.25, 5, 0, TAU);
        ctx.fillStyle = b.color; ctx.fill();
      }
      ctx.restore();
    },
  };

  /* =============== 2. PRISM SERPENT =============== */
  AI.serpent = {
    init(g, b) {
      b.heading = 0; b.selfMove = true;
      b.segs = [];
      const n = 12 + Math.min(8, b.tier * 2);
      for (let i = 0; i < n; i++) b.segs.push({ x: b.x, y: b.y, r: Math.max(12, 24 - i * 0.8), ang: 0 });
      b.parts = [b].concat(b.segs);
      setState(b, 'cruise');
    },
    update(g, b, dt) {
      const P2 = b.phase2, { a, d } = toPlayer(g, b);
      b.stT += dt; b.cd -= dt;
      let speed = (P2 ? 270 : 210) * b.sMul, turn = 2.4, target = a + Math.sin(b.t * 1.7) * 0.9;
      switch (b.state) {
        case 'cruise':
          if (b.stT > (P2 ? 1.6 : 2.2)) pick(b, P2 ? ['volley', 'lunge', 'coil', 'lunge'] : ['volley', 'lunge']);
          break;
        case 'volley':
          if (b.cd <= 0) {
            b.cd = 0.06 / b.I;
            const i = b.cnt % b.segs.length, s = b.segs[i];
            g.eShoot(s.x, s.y, s.ang + Math.PI / 2, 170 * b.sMul, b.dmg * 0.65, 7, `hsl(${(i * 28 + g.t * 80) % 360},100%,65%)`);
            g.eShoot(s.x, s.y, s.ang - Math.PI / 2, 170 * b.sMul, b.dmg * 0.65, 7, `hsl(${(i * 28 + g.t * 80) % 360},100%,65%)`);
            b.cnt++; S('eshoot');
          }
          if (b.cnt >= b.segs.length * (P2 ? 2 : 1)) setState(b, 'cruise');
          break;
        case 'lunge':
          if (b.sub === 0) {
            speed = 40; turn = 0;
            if (!b.aimed) {
              b.aimed = true; b.lockA = a; b.heading = a;
              g.addHazard({ kind: 'beam', x: b.x, y: b.y, a, len: 1000, w: 46, warn: 0.75, dur: 0, dmg: 0, color: b.color, follow: b });
              S('charge');
            }
            if (b.stT > 0.78) { b.sub = 1; b.stT = 0; b.heading = b.lockA; }
          } else {
            speed = 980 * Math.min(1.3, b.sMul); turn = 0;
            if (Math.random() < 0.6) g.fx.trail(b.x, b.y, b.color, 6, 0.4);
            if (b.stT > 0.55) {
              b.cnt++; b.aimed = false;
              if (b.cnt < (P2 ? 3 : 1)) { b.sub = 0; b.stT = 0; } else setState(b, 'cruise');
            }
          }
          break;
        case 'coil': {
          b.orbitA = (b.orbitA == null ? Math.atan2(b.y - g.player.y, b.x - g.player.x) : b.orbitA) + dt * 1.5;
          const tx = g.player.x + Math.cos(b.orbitA) * 270, ty = g.player.y + Math.sin(b.orbitA) * 270;
          target = Math.atan2(ty - b.y, tx - b.x); speed = 330 * b.sMul; turn = 4;
          if (b.cd <= 0) {
            b.cd = 0.45;
            for (let i = 1; i < b.segs.length; i += 3) {
              const s = b.segs[i];
              g.eShoot(s.x, s.y, U.angleTo(s.x, s.y, g.player.x, g.player.y), 210 * b.sMul, b.dmg * 0.6, 7, '#7cff6b');
            }
            S('eshoot');
          }
          if (b.stT > 4.2) { b.orbitA = null; setState(b, 'cruise'); }
          break;
        }
      }
      if (d < 140 && b.state === 'cruise') target = a + 1.2; // don't sit on the player
      if (turn > 0) {
        const diff = U.angDiff(b.heading, target);
        b.heading += U.clamp(diff, -turn * dt, turn * dt);
      }
      b.vx = Math.cos(b.heading) * speed; b.vy = Math.sin(b.heading) * speed;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const m = b.r + 10, A = NR.ARENA;
      if (b.x < m || b.x > A - m) { b.heading = Math.PI - b.heading; b.x = U.clamp(b.x, m, A - m); }
      if (b.y < m || b.y > A - m) { b.heading = -b.heading; b.y = U.clamp(b.y, m, A - m); }
      b.ang = b.heading;
      let prev = b;
      for (const s of b.segs) {
        const dx = s.x - prev.x, dy = s.y - prev.y, dd = Math.hypot(dx, dy) || 1;
        const want = (prev.r + s.r) * 0.72;
        if (dd > want) { s.x = prev.x + (dx / dd) * want; s.y = prev.y + (dy / dd) * want; }
        s.ang = Math.atan2(prev.y - s.y, prev.x - s.x);
        prev = s;
      }
    },
    render(g, ctx, b, white) {
      for (let i = b.segs.length - 1; i >= 0; i--) {
        const s = b.segs[i];
        const col = `hsl(${(i * 28 + g.t * 80) % 360},100%,62%)`;
        if (i % 2 === 0) g.glowAt(s.x, s.y, b.color, s.r * 3.5, 0.3);
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
        ctx.fillStyle = 'rgba(0,30,10,0.75)';
        ctx.beginPath(); ctx.moveTo(s.r * 1.1, 0); ctx.lineTo(0, s.r); ctx.lineTo(-s.r * 1.1, 0); ctx.lineTo(0, -s.r); ctx.closePath();
        ctx.fill(); strokeNeon(ctx, col, 3, white);
        ctx.restore();
      }
      g.glowAt(b.x, b.y, b.color, b.r * 6, 0.6);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.heading);
      const r = b.r;
      ctx.fillStyle = 'rgba(0,40,10,0.85)';
      ctx.beginPath(); ctx.moveTo(r * 1.7, 0); ctx.lineTo(r * 0.2, r * 1.15); ctx.lineTo(-r, r * 0.7); ctx.lineTo(-r, -r * 0.7); ctx.lineTo(r * 0.2, -r * 1.15); ctx.closePath();
      ctx.fill(); strokeNeon(ctx, b.color, 4, white);
      ctx.fillStyle = b.phase2 ? '#ff2e5b' : '#ffffff';
      ctx.beginPath(); ctx.arc(r * 0.5, r * 0.45, 4, 0, TAU); ctx.arc(r * 0.5, -r * 0.45, 4, 0, TAU); ctx.fill();
      ctx.restore();
    },
  };

  /* =============== 3. VOID REACTOR =============== */
  AI.reactor = {
    init(g, b) { b.rot = 0; b.anchorX = b.x; b.anchorY = b.y; b.anchorT = 0; setState(b, 'idle'); },
    update(g, b, dt) {
      const P2 = b.phase2, { a } = toPlayer(g, b), p = g.player;
      b.rot += dt * (P2 ? 1.2 : 0.5);
      b.anchorT -= dt;
      if (b.anchorT <= 0) {
        b.anchorT = 4;
        const aa = Math.random() * TAU, dd = U.rand(260, 420);
        b.anchorX = U.clamp(p.x + Math.cos(aa) * dd, 150, NR.ARENA - 150);
        b.anchorY = U.clamp(p.y + Math.sin(aa) * dd, 150, NR.ARENA - 150);
      }
      const still = b.state === 'cross';
      const dx = b.anchorX - b.x, dy = b.anchorY - b.y, dd = Math.hypot(dx, dy) || 1;
      const sp = still ? 0 : Math.min(120, dd * 1.2);
      steer(b, (dx / dd) * sp, (dy / dd) * sp, dt, 2.5);
      b.stT += dt; b.cd -= dt;
      switch (b.state) {
        case 'idle':
          if (b.stT > (P2 ? 0.8 : 1.3)) pick(b, P2 ? ['sweep', 'cross', 'summon', 'mines', 'ringwave'] : ['sweep', 'cross', 'summon', 'mines']);
          break;
        case 'sweep': {
          const fire = (off) => {
            const n = P2 ? 5 : 3;
            for (let k = 0; k < n; k++) g.addHazard({ kind: 'beam', x: b.x, y: b.y, a: a + (k - (n - 1) / 2) * 0.42 + off, len: 1600, w: 28, warn: 1.0, dur: 0.35, dmg: b.dmg * 1.4, color: b.color });
            S('charge');
          };
          if (b.cnt === 0) { fire(0); b.cnt = 1; }
          if (P2 && b.cnt === 1 && b.stT > 0.7) { fire(0.21); b.cnt = 2; }
          if (b.stT > 1.9) setState(b, 'idle');
          break;
        }
        case 'cross':
          if (b.cnt === 0) {
            b.cnt = 1;
            const arms = P2 ? 6 : 4, dir = Math.random() < 0.5 ? -1 : 1;
            for (let k = 0; k < arms; k++) g.addHazard({ kind: 'beam', x: b.x, y: b.y, a: b.rot + (k / arms) * TAU, va: dir * (P2 ? 0.85 : 0.6) * Math.min(1.3, b.sMul), len: 1500, w: 22, warn: 1.1, dur: 3.2, dmg: b.dmg * 1.2, color: '#d6b8ff', follow: b });
            S('charge');
          }
          if (b.stT > 4.6) setState(b, 'idle');
          break;
        case 'summon':
          if (b.cnt === 0) {
            b.cnt = 1;
            summonAround(g, b, 'drone', 3 + Math.min(4, b.tier), 110);
            if (g.stage >= 6) summonAround(g, b, 'bomber', 2, 140);
            g.ring(b.x, b.y, 20, 150 * b.sMul, b.dmg * 0.7, 0, b.color, 9);
            g.fx.ring(b.x, b.y, 10, 220, b.color, 0.5, 5);
          }
          if (b.stT > 1.1) setState(b, 'idle');
          break;
        case 'mines':
          if (b.cd <= 0) {
            b.cd = 0.35;
            g.addHazard({ kind: 'circle', x: p.x + U.rand(-50, 50) + p.vx * 0.3, y: p.y + U.rand(-50, 50) + p.vy * 0.3, r: 85, warn: 0.95, dur: 0.15, dmg: b.dmg * 1.3, color: b.color, boom: true });
            b.cnt++;
          }
          if (b.cnt >= (P2 ? 9 : 6)) setState(b, 'idle');
          break;
        case 'ringwave':
          if (b.cd <= 0) {
            b.cd = 0.5;
            g.ring(b.x, b.y, 28, 115 * b.sMul, b.dmg * 0.7, b.cnt * 0.11, '#ffffff', 8);
            b.cnt++; S('eshoot');
          }
          if (b.cnt >= 4) setState(b, 'idle');
          break;
      }
    },
    render(g, ctx, b, white) {
      const r = b.r;
      g.glowAt(b.x, b.y, b.color, r * 6, 0.6);
      ctx.save(); ctx.translate(b.x, b.y);
      // segmented outer ring
      ctx.lineWidth = 6; ctx.strokeStyle = white ? '#fff' : b.color;
      for (let i = 0; i < 8; i++) {
        const a0 = b.rot + (i / 8) * TAU;
        ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + TAU / 8 - 0.18); ctx.stroke();
      }
      ctx.lineWidth = 2; ctx.strokeStyle = '#d6b8ff';
      for (let i = 0; i < 4; i++) {
        const a0 = -b.rot * 1.7 + (i / 4) * TAU;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, a0, a0 + TAU / 4 - 0.4); ctx.stroke();
      }
      // fins
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate(b.rot * 0.5 + (i / 4) * TAU);
        ctx.beginPath(); ctx.moveTo(r * 1.05, -8); ctx.lineTo(r * 1.45, 0); ctx.lineTo(r * 1.05, 8); ctx.closePath();
        ctx.fillStyle = b.color; ctx.fill();
        ctx.restore();
      }
      // core
      const cp = 0.4 + Math.sin(g.t * 5) * 0.06;
      ctx.beginPath(); ctx.arc(0, 0, r * cp, 0, TAU);
      ctx.fillStyle = '#05000f'; ctx.fill();
      strokeNeon(ctx, b.phase2 ? '#ff2e5b' : '#ffffff', 3, false);
      ctx.restore();
      g.glowAt(b.x, b.y, b.phase2 ? '#ff2e5b' : '#ffffff', r * 1.4, 0.8);
    },
  };

  /* =============== 4. CHROME TITAN =============== */
  AI.titan = {
    init(g, b) { setState(b, 'idle'); b.face = 0; },
    update(g, b, dt) {
      const P2 = b.phase2, { a } = toPlayer(g, b), p = g.player;
      b.stT += dt; b.cd -= dt;
      switch (b.state) {
        case 'idle':
          steer(b, Math.cos(a) * 110 * b.sMul, Math.sin(a) * 110 * b.sMul, dt, 2);
          b.face = a;
          if (b.stT > (P2 ? 0.8 : 1.3)) pick(b, ['charge', 'stomp', 'shotgun']);
          break;
        case 'charge':
          if (b.sub === 0) {
            steer(b, 0, 0, dt, 8);
            if (!b.tele) {
              b.lockA = a; b.face = a;
              b.tele = g.addHazard({ kind: 'beam', x: b.x, y: b.y, a, len: 760, w: b.r * 2, warn: P2 ? 0.5 : 0.7, dur: 0, dmg: 0, color: b.color, follow: b });
              S('charge');
            }
            if (b.stT > (P2 ? 0.52 : 0.72)) { b.sub = 1; b.stT = 0; b.tele = null; }
          } else {
            const sp = 1150 * Math.min(1.3, b.sMul);
            b.vx = Math.cos(b.lockA) * sp; b.vy = Math.sin(b.lockA) * sp;
            if (Math.random() < 0.8) g.fx.burst(b.x, b.y, b.color, 1, 120, 3, 0.4);
            const m = b.r + 4, A = NR.ARENA;
            const wall = b.x <= m || b.x >= A - m || b.y <= m || b.y >= A - m;
            if (b.stT > 0.55 || wall) {
              b.vx *= 0.1; b.vy *= 0.1;
              g.ring(b.x, b.y, 18 + Math.min(12, b.tier * 2), 210 * b.sMul, b.dmg * 0.7, Math.random(), '#ffb02e', 9);
              g.fx.ring(b.x, b.y, 10, 240, '#ffb02e', 0.45, 6);
              g.fx.addShake(wall ? 14 : 9); S('stomp');
              b.cnt++;
              if (b.cnt < (P2 ? 4 : 3)) { b.sub = 0; b.stT = 0; } else setState(b, 'idle');
            }
          }
          break;
        case 'stomp':
          steer(b, Math.cos(a) * 60, Math.sin(a) * 60, dt, 2);
          b.face = a;
          if (b.cd <= 0) {
            b.cd = 0.62;
            g.addHazard({ kind: 'circle', x: p.x + p.vx * 0.35, y: p.y + p.vy * 0.35, r: 95, warn: 0.85, dur: 0.15, dmg: b.dmg * 1.3, color: b.color, boom: true });
            for (let k = 0; k < 3; k++) {
              const aa = Math.random() * TAU, dd = U.rand(120, 240);
              g.addHazard({ kind: 'circle', x: p.x + Math.cos(aa) * dd, y: p.y + Math.sin(aa) * dd, r: 95, warn: 0.85, dur: 0.15, dmg: b.dmg * 1.3, color: b.color, boom: true });
            }
            if (P2) g.ring(b.x, b.y, 16, 170 * b.sMul, b.dmg * 0.6, b.cnt * 0.2, '#ffffff', 8);
            b.cnt++;
          }
          if (b.cnt >= (P2 ? 5 : 4)) setState(b, 'idle');
          break;
        case 'shotgun':
          steer(b, 0, 0, dt, 4);
          b.face = a;
          if (b.cd <= 0 && b.stT > 0.3) {
            b.cd = 0.45;
            const n = P2 ? 18 : 14;
            for (let k = 0; k < n; k++) g.eShoot(b.x, b.y, a + U.rand(-0.6, 0.6), U.rand(200, 380) * b.sMul, b.dmg * 0.7, 7, '#ffe23d');
            g.fx.burst(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, '#ffe23d', 12, 300, 3, 0.3, { ang: a, spread: 0.5 });
            b.cnt++; S('scatter');
          }
          if (b.cnt >= 3) setState(b, 'idle');
          break;
      }
    },
    render(g, ctx, b, white) {
      const r = b.r;
      const charging = b.state === 'charge' && b.sub === 0;
      g.glowAt(b.x, b.y, b.color, r * (charging ? 7 : 5), charging ? 0.9 : 0.5);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.face);
      ctx.fillStyle = 'rgba(40,24,0,0.85)';
      ctx.beginPath();
      ctx.moveTo(r * 1.1, -r * 0.55); ctx.lineTo(r * 1.1, r * 0.55); ctx.lineTo(r * 0.4, r); ctx.lineTo(-r * 0.9, r * 0.85);
      ctx.lineTo(-r * 1.1, 0); ctx.lineTo(-r * 0.9, -r * 0.85); ctx.lineTo(r * 0.4, -r); ctx.closePath();
      ctx.fill(); strokeNeon(ctx, b.color, 4, white);
      // shoulder plates
      ctx.fillStyle = b.color;
      ctx.fillRect(-r * 0.4, -r * 1.25, r * 0.7, r * 0.25);
      ctx.fillRect(-r * 0.4, r, r * 0.7, r * 0.25);
      // visor
      ctx.strokeStyle = b.phase2 ? '#ff2e5b' : '#ffffff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.35); ctx.lineTo(r * 0.85, r * 0.35); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffd78a';
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.4); ctx.lineTo(r * 0.3, -r * 0.4); ctx.moveTo(-r * 0.6, r * 0.4); ctx.lineTo(r * 0.3, r * 0.4); ctx.stroke();
      ctx.restore();
    },
  };

  /* =============== 5. OVERMIND =============== */
  AI.overmind = {
    init(g, b) {
      b.orbA = 0; b.orbR = 110; b.shields = [];
      const n = 6 + Math.min(4, b.tier);
      for (let i = 0; i < n; i++) b.shields.push({ x: b.x, y: b.y, r: 15 });
      setState(b, 'idle');
    },
    update(g, b, dt) {
      const P2 = b.phase2, { a } = toPlayer(g, b), p = g.player;
      b.orbA += dt * (P2 ? 1.8 : 1.1);
      let wantR = P2 ? 135 : 110;
      if (b.state === 'expand') wantR = 110 + Math.sin(Math.min(1, b.stT / 2.6) * Math.PI) * 260;
      b.orbR = U.lerp(b.orbR, wantR, 1 - Math.exp(-dt * 6));
      const n = b.shields.length;
      b.shields.forEach((s, i) => {
        const an = b.orbA + (i / n) * TAU;
        s.x = b.x + Math.cos(an) * b.orbR; s.y = b.y + Math.sin(an) * b.orbR;
      });
      keepDist(g, b, dt, 370, 95, 45);
      b.stT += dt; b.cd -= dt;
      switch (b.state) {
        case 'idle':
          if (b.stT > (P2 ? 0.6 : 1.0)) pick(b, P2 ? ['spiral', 'beams', 'summon', 'mines', 'orbfire', 'expand'] : ['spiral', 'beams', 'summon', 'orbfire', 'expand']);
          break;
        case 'spiral':
          if (b.cd <= 0) {
            b.cd = 0.09 / b.I;
            const dir = Math.floor(b.stT / 1.2) % 2 ? -1 : 1;
            const arms = (P2 ? 4 : 3) + Math.min(2, b.tier);
            for (let k = 0; k < arms; k++) g.eShoot(b.x, b.y, dir * b.stT * 2 + (k / arms) * TAU, 190 * b.sMul, b.dmg * 0.7, 8, b.color);
            S('eshoot');
          }
          if (b.stT > 3.6) setState(b, 'idle');
          break;
        case 'beams':
          if (b.cnt === 0) {
            b.cnt = 1;
            const arms = P2 ? 4 : 3, dir = Math.random() < 0.5 ? -1 : 1;
            for (let k = 0; k < arms; k++) g.addHazard({ kind: 'beam', x: b.x, y: b.y, a: a + (k / arms) * TAU + 0.5, va: dir * 0.75, len: 1500, w: 22, warn: 1.0, dur: 2.6, dmg: b.dmg * 1.2, color: '#ff7a9a', follow: b });
            S('charge');
          }
          if (P2 && b.cnt === 1 && b.stT > 1.6) {
            b.cnt = 2;
            for (let k = -1; k <= 1; k++) g.addHazard({ kind: 'beam', x: b.x, y: b.y, a: a + k * 0.5, len: 1600, w: 26, warn: 0.9, dur: 0.3, dmg: b.dmg * 1.3, color: '#ffffff' });
          }
          if (b.stT > 4.0) setState(b, 'idle');
          break;
        case 'summon':
          if (b.cnt === 0) {
            b.cnt = 1;
            summonAround(g, b, 'bomber', 2 + Math.min(3, b.tier), 150);
            summonAround(g, b, 'dart', 3, 120);
            g.fx.ring(b.x, b.y, 10, 260, b.color, 0.5, 5);
          }
          if (b.stT > 1.0) setState(b, 'idle');
          break;
        case 'mines':
          if (b.cd <= 0) {
            b.cd = 0.5;
            for (let k = 0; k < 3; k++) {
              const ox = k === 0 ? 0 : U.rand(-200, 200), oy = k === 0 ? 0 : U.rand(-200, 200);
              g.addHazard({ kind: 'circle', x: p.x + ox + p.vx * 0.3, y: p.y + oy + p.vy * 0.3, r: 90, warn: 0.9, dur: 0.15, dmg: b.dmg * 1.3, color: b.color, boom: true });
            }
            b.cnt++;
          }
          if (b.cnt >= 4) setState(b, 'idle');
          break;
        case 'orbfire':
          if (b.cd <= 0) {
            b.cd = 0.4;
            for (const s of b.shields) g.eShoot(s.x, s.y, U.angleTo(s.x, s.y, p.x, p.y), 240 * b.sMul, b.dmg * 0.6, 7, '#ffffff');
            b.cnt++; S('eshoot');
          }
          if (b.cnt >= (P2 ? 7 : 5)) setState(b, 'idle');
          break;
        case 'expand':
          if (b.cd <= 0) {
            b.cd = 0.7;
            g.ring(b.x, b.y, 22, 150 * b.sMul, b.dmg * 0.6, b.cnt * 0.15, b.color, 8);
            b.cnt++;
          }
          if (b.stT > 2.7) setState(b, 'idle');
          break;
      }
    },
    render(g, ctx, b, white) {
      const r = b.r, p = g.player;
      g.glowAt(b.x, b.y, b.color, r * 6, 0.6);
      // tethers
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,46,91,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of b.shields) { ctx.moveTo(b.x, b.y); ctx.lineTo(s.x, s.y); }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      for (const s of b.shields) {
        g.glowAt(s.x, s.y, '#ff7a9a', s.r * 4, 0.6);
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(b.orbA * 2);
        ctx.fillStyle = 'rgba(40,0,10,0.8)'; poly(ctx, 4, s.r, 0); ctx.fill(); strokeNeon(ctx, '#ff7a9a', 3, false);
        ctx.restore();
      }
      ctx.save(); ctx.translate(b.x, b.y);
      // spiky crown
      ctx.beginPath();
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i++) {
        const an = (i / (spikes * 2)) * TAU + g.t * 0.3;
        const rr = i % 2 ? r * 0.92 : r * 1.25;
        i ? ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : ctx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(30,0,8,0.85)'; ctx.fill(); strokeNeon(ctx, b.color, 3.5, white);
      // eye
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.75, r * 0.45, 0, 0, TAU);
      ctx.fillStyle = '#12000a'; ctx.fill(); strokeNeon(ctx, '#ffffff', 2, false);
      const la = Math.atan2(p.y - b.y, p.x - b.x);
      const ix = Math.cos(la) * r * 0.3, iy = Math.sin(la) * r * 0.16;
      ctx.beginPath(); ctx.arc(ix, iy, r * 0.24, 0, TAU);
      ctx.fillStyle = b.phase2 ? '#ffe23d' : b.color; ctx.fill();
      ctx.beginPath(); ctx.arc(ix, iy, r * 0.09, 0, TAU); ctx.fillStyle = '#000'; ctx.fill();
      ctx.restore();
    },
  };
})();
