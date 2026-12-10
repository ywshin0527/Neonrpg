/* NEON RPG — game engine: world, player, enemies, weapons, loot, rendering */
(function () {
  'use strict';
  const NR = window.NR, U = NR.U, D = NR.D, TAU = NR.TAU;
  const ARENA = (NR.ARENA = 2400);
  const SFX = (n) => NR.Audio.play(n);
  let NEXT_ID = 1;

  class Game {
    constructor(cv) {
      this.cv = cv;
      this.ctx = cv.getContext('2d');
      this.fx = new NR.FX();
      this.cam = { x: ARENA / 2, y: ARENA / 2 };
      this.running = false; this.paused = false; this.ended = false;
      this.t = 0; this.hitstop = 0;
      this.input = { keys: {}, mx: 0, my: 0, mdown: false, joy: { on: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, touch: false };
      this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = []; this.hazards = [];
      this.player = null; this.boss = null;
      this.zone = D.ZONES[0];
      this.resize();
      addEventListener('resize', () => this.resize());
      this.bindInput();
      this.last = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    get save() { return NR.Save.data; }

    resize() {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = innerWidth; this.h = innerHeight;
      this.cv.width = Math.round(this.w * this.dpr);
      this.cv.height = Math.round(this.h * this.dpr);
      this.cv.style.width = this.w + 'px';
      this.cv.style.height = this.h + 'px';
      this.zoom = U.clamp(Math.min(this.w, this.h) / 760, 0.58, 1.15);
    }

    bindInput() {
      const I = this.input;
      addEventListener('keydown', (e) => {
        I.keys[e.code] = true;
        if (!this.running || this.ended) return;
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.tryDash(); e.preventDefault(); }
        if (e.code === 'KeyE' || e.code === 'KeyQ') this.tryOverdrive();
        if (e.code === 'Escape' || e.code === 'KeyP') NR.UI.togglePause();
      });
      addEventListener('keyup', (e) => { I.keys[e.code] = false; });
      addEventListener('blur', () => {
        I.keys = {}; I.mdown = false;
        if (this.running && !this.paused && !this.ended) NR.UI.togglePause(true);
      });
      this.cv.addEventListener('mousemove', (e) => { I.mx = e.clientX; I.my = e.clientY; });
      this.cv.addEventListener('mousedown', (e) => { if (e.button === 0) { I.mdown = true; I.mx = e.clientX; I.my = e.clientY; } });
      addEventListener('mouseup', () => { I.mdown = false; });
      this.cv.addEventListener('contextmenu', (e) => e.preventDefault());

      const J = I.joy;
      this.cv.addEventListener('touchstart', (e) => {
        if (!I.touch) { I.touch = true; document.body.classList.add('touch'); }
        for (const t of e.changedTouches) {
          if (!J.on) {
            J.on = true; J.id = t.identifier; J.ox = t.clientX; J.oy = t.clientY; J.dx = J.dy = 0;
            NR.UI.joy(true, J.ox, J.oy, 0, 0);
          }
        }
        e.preventDefault();
      }, { passive: false });
      this.cv.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (J.on && t.identifier === J.id) {
            let dx = (t.clientX - J.ox) / 55, dy = (t.clientY - J.oy) / 55;
            const l = Math.hypot(dx, dy);
            if (l > 1) { dx /= l; dy /= l; }
            J.dx = dx; J.dy = dy;
            NR.UI.joy(true, J.ox, J.oy, dx, dy);
          }
        }
        e.preventDefault();
      }, { passive: false });
      const end = (e) => {
        for (const t of e.changedTouches) if (t.identifier === J.id) { J.on = false; J.dx = J.dy = 0; NR.UI.joy(false); }
      };
      this.cv.addEventListener('touchend', end);
      this.cv.addEventListener('touchcancel', end);
    }

    /* ====================== Stage lifecycle ====================== */
    startStage(n) {
      const s = this.save;
      this.stage = n; s.lastStage = n;
      this.S = D.stage(n);
      this.zone = D.zone(n);
      this.st = D.calcStats(s);
      this.wdef = D.W[s.equipped];
      this.wplus = s.weapons[s.equipped].plus;
      this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = []; this.hazards = [];
      this.fx.clear();
      this.fx.shakeOn = s.settings.shake;
      this.boss = null;
      this.player = {
        x: ARENA / 2, y: ARENA / 2, vx: 0, vy: 0, r: 13, ang: -Math.PI / 2,
        hp: this.st.maxHp, iframes: 1.2, dashT: 0, dashCd: 0, dashDx: 0, dashDy: 0, fireT: 0.3, dead: false,
      };
      this.cam.x = this.player.x; this.cam.y = this.player.y;
      this.kills = 0; this.goal = this.S.goal;
      this.phase = 'wave'; this.phaseT = 0;
      this.spawnT = 0.5; this.od = 0; this.odMeter = 0; this.vacuum = false;
      this.run = { credits: 0, cores: 0, xp: 0, kills: 0, time: 0, levels: 0, firstClear: false };
      this.running = true; this.paused = false; this.ended = false; this.retreated = false;
      this.saveT = 5;
      NR.Music.intensity = 0;
      for (let i = 0; i < 8; i++) this.spawnGroup(1);
      NR.UI.enterGame(this);
      NR.UI.banner(`STAGE ${n}`, this.zone.name);
    }

    leave() {
      this.running = false; this.ended = false; this.paused = false;
      this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = []; this.hazards = []; this.boss = null;
      this.fx.clear();
      NR.Music.intensity = 0;
      NR.Save.save();
    }

    end(win, retreat) {
      if (this.ended) return;
      this.ended = true;
      this.retreated = !!retreat;
      const s = this.save;
      if (!win && !retreat) s.stats.deaths++;
      NR.Save.save();
      NR.UI.showResult(win, this);
    }

    /* ====================== Main loop ====================== */
    loop(now) {
      requestAnimationFrame(this.loop);
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt > 0.05) dt = 0.05;
      if (dt < 0) dt = 0;
      this.step(dt);
      this.render();
    }

    step(dt) {
      this.t += dt;
      if (this.running && !this.paused) {
        let sdt = dt;
        if (this.hitstop > 0) { this.hitstop -= dt; sdt = dt * 0.2; }
        if (!this.ended) {
          this.update(sdt);
          this.save.stats.time += dt;
        } else {
          this.updatePickups(sdt);
        }
        this.fx.update(sdt);
        NR.UI.hud(this);
      } else if (!this.running) {
        // attract-mode camera drift behind menus
        this.cam.x = ARENA / 2 + Math.cos(this.t * 0.07) * 600;
        this.cam.y = ARENA / 2 + Math.sin(this.t * 0.05) * 500;
        this.fx.update(dt);
      }
    }

    update(dt) {
      const p = this.player, st = this.st, I = this.input;
      this.run.time += dt;
      this.phaseT += dt;

      /* ---- player ---- */
      if (!p.dead) {
        let mx = 0, my = 0;
        const K = I.keys;
        if (K.KeyW || K.ArrowUp) my -= 1;
        if (K.KeyS || K.ArrowDown) my += 1;
        if (K.KeyA || K.ArrowLeft) mx -= 1;
        if (K.KeyD || K.ArrowRight) mx += 1;
        if (I.joy.on) { mx += I.joy.dx; my += I.joy.dy; }
        const len = Math.hypot(mx, my);
        if (len > 1) { mx /= len; my /= len; }
        p.moving = len > 0.15;
        if (p.moving) p.moveA = Math.atan2(my, mx);
        let spd = st.speed;
        if (p.dashT > 0) {
          p.dashT -= dt; mx = p.dashDx; my = p.dashDy; spd = st.speed * 3.6;
          this.fx.trail(p.x, p.y, '#2ef2ff', 5, 0.3);
        }
        const k = 1 - Math.exp(-dt * 14);
        p.vx += (mx * spd - p.vx) * k;
        p.vy += (my * spd - p.vy) * k;
        p.x = U.clamp(p.x + p.vx * dt, p.r, ARENA - p.r);
        p.y = U.clamp(p.y + p.vy * dt, p.r, ARENA - p.r);
        p.dashCd -= dt; p.iframes -= dt;
        if (this.od > 0) { this.od -= dt; if (Math.random() < 0.5) this.fx.trail(p.x + U.rand(-10, 10), p.y + U.rand(-10, 10), '#ff3df0', 4, 0.4); }
        if (st.regen > 0 && p.hp < st.maxHp) p.hp = Math.min(st.maxHp, p.hp + st.maxHp * st.regen * dt);
        if (p.moving && Math.random() < 0.6) this.fx.trail(p.x - Math.cos(p.ang) * 12, p.y - Math.sin(p.ang) * 12, '#2e8bff', 3, 0.25);

        /* ---- aim + fire ---- */
        let aim = null;
        if (I.mdown && !I.touch) {
          const w = this.screenToWorld(I.mx, I.my);
          aim = Math.atan2(w.y - p.y, w.x - p.x);
        } else if (this.save.settings.autoFire || I.touch) {
          const t = this.nearestTarget(p.x, p.y, this.wdef.id === 'scatter' ? 520 : 720);
          if (t) aim = Math.atan2(t.y - p.y, t.x - p.x);
        }
        if (aim !== null) p.ang = aim;
        else if (p.moving) p.ang += U.angDiff(p.ang, p.moveA) * Math.min(1, dt * 10);
        p.fireT -= dt;
        if (aim !== null) {
          const interval = 1 / (this.wdef.rate * st.rateMul * (this.od > 0 ? 1.6 : 1));
          let guard = 0;
          while (p.fireT <= 0 && guard++ < 4) { this.fireWeapon(p, aim); p.fireT += interval; }
        } else if (p.fireT < 0) p.fireT = 0;
      }

      /* ---- phases ---- */
      if (this.phase === 'wave' && this.kills >= this.goal) {
        this.phase = 'warning'; this.phaseT = 0;
        const bd = D.bossFor(this.stage);
        NR.UI.banner('⚠ WARNING ⚠', `${bd.name} 접근 중`, 'warn');
        SFX('warning');
        NR.Music.intensity = 2;
      }
      if (this.phase === 'warning' && this.phaseT > 3) { this.spawnBoss(); this.phase = 'boss'; this.phaseT = 0; }
      if (this.phase === 'cleared') {
        if (this.phaseT < 1.6 && Math.random() < dt * 14 && this.bossPos) {
          const bp = this.bossPos;
          this.fx.explosion(bp.x + U.rand(-90, 90), bp.y + U.rand(-90, 90), U.choice([bp.color, '#ffffff', '#ffe23d']), 1.6);
          SFX('explode');
        }
        if (this.phaseT > 3.4) this.end(true);
      }
      if (this.phase === 'dead' && this.phaseT > 1.8) this.end(false);

      this.updateSpawns(dt);
      this.updateEnemies(dt);
      if (this.boss) this.updateBoss(dt);
      this.updateBullets(dt);
      this.updateEBullets(dt);
      this.updateHazards(dt);
      this.updatePickups(dt);

      // remove dead
      if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);

      // camera
      const ck = 1 - Math.exp(-dt * 8);
      const lead = 60;
      this.cam.x += (p.x + Math.cos(p.ang) * lead * 0.5 - this.cam.x) * ck;
      this.cam.y += (p.y + Math.sin(p.ang) * lead * 0.5 - this.cam.y) * ck;

      this.saveT -= dt;
      if (this.saveT <= 0) { this.saveT = 6; NR.Save.save(); }
    }

    screenToWorld(sx, sy) {
      return { x: this.cam.x + (sx - this.w / 2) / this.zoom, y: this.cam.y + (sy - this.h / 2) / this.zoom };
    }

    nearestTarget(x, y, range) {
      let best = null, bd = range * range;
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const d = U.dist2(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      const b = this.boss;
      if (b && !b.dead && b.intro <= 0) {
        const parts = b.parts || [b];
        for (const pt of parts) {
          const d = U.dist2(x, y, pt.x, pt.y) * 0.85; // slight boss priority
          if (d < bd) { bd = d; best = pt; }
        }
      }
      return best;
    }

    /* ====================== Player actions ====================== */
    tryDash() {
      const p = this.player;
      if (!p || p.dead || p.dashCd > 0 || this.paused) return;
      const a = p.moving ? p.moveA : p.ang;
      p.dashDx = Math.cos(a); p.dashDy = Math.sin(a);
      p.dashT = 0.17; p.dashCd = 1.3; p.iframes = Math.max(p.iframes, 0.3);
      this.fx.ring(p.x, p.y, 6, 40, '#2ef2ff', 0.25, 3);
      SFX('dash');
    }

    tryOverdrive() {
      const p = this.player;
      if (!p || p.dead || this.odMeter < 100 || this.paused || this.phase === 'cleared') return;
      this.odMeter = 0; this.od = 7;
      const dmg = D.weaponDps(this.wdef, this.wplus, this.st) * 3.5;
      const R = 520;
      for (const e of this.enemies) if (!e.dead && U.dist2(p.x, p.y, e.x, e.y) < R * R) this.damage(e, dmg, true);
      const b = this.boss;
      if (b && !b.dead && b.intro <= 0 && U.dist2(p.x, p.y, b.x, b.y) < R * R * 1.5) this.damage(b, dmg, true);
      this.ebullets = this.ebullets.filter((eb) => U.dist2(p.x, p.y, eb.x, eb.y) > R * R);
      this.fx.ring(p.x, p.y, 10, R, '#ff3df0', 0.6, 8);
      this.fx.ring(p.x, p.y, 10, R * 0.7, '#2ef2ff', 0.45, 5);
      this.fx.burst(p.x, p.y, '#ff3df0', 50, 700, 3, 0.7);
      this.fx.addShake(16); this.hitstop = 0.12;
      NR.UI.banner('OVERDRIVE', '공격력 ×1.5 · 연사 ×1.6', 'od');
      SFX('od');
    }

    hurtPlayer(dmg) {
      const p = this.player;
      if (p.dead || p.iframes > 0 || p.dashT > 0 || this.phase === 'cleared') return;
      dmg *= 1 - this.st.armor;
      p.hp -= dmg; p.iframes = 0.7;
      this.fx.addShake(9);
      this.fx.burst(p.x, p.y, '#ff2e5b', 12, 260, 3, 0.4);
      this.fx.text(p.x, p.y - 24, '-' + U.fmt(dmg), '#ff4d6d', 18);
      NR.UI.flashDamage();
      SFX('hurt');
      if (p.hp <= 0) {
        p.hp = 0; p.dead = true;
        this.phase = 'dead'; this.phaseT = 0;
        this.fx.explosion(p.x, p.y, '#2ef2ff', 3);
        this.fx.burst(p.x, p.y, '#ffffff', 40, 500, 3, 1);
        this.fx.addShake(25); this.hitstop = 0.4;
        SFX('boom'); SFX('lose');
        NR.Music.intensity = 0;
      }
    }

    odGain(v) { if (this.od <= 0) this.odMeter = Math.min(100, this.odMeter + v); }

    /* ====================== Weapons ====================== */
    addBullet(o) {
      if (this.bullets.length > 600) return;
      o.vx = Math.cos(o.a) * o.speed; o.vy = Math.sin(o.a) * o.speed;
      o.px = o.x; o.py = o.y;
      o.hits = o.pierce > 0 ? [] : null;
      this.bullets.push(o);
    }

    fireWeapon(p, a) {
      const w = this.wdef, plus = this.wplus, bb = Math.floor(plus / 5);
      const dmg = w.dmg * D.plusMul(plus) * this.st.dmgMul * (this.od > 0 ? 1.5 : 1);
      const mx = p.x + Math.cos(a) * 16, my = p.y + Math.sin(a) * 16;
      const col = w.color;
      switch (w.id) {
        case 'pulse': {
          const n = 1 + Math.min(bb, 4);
          const px = -Math.sin(a), py = Math.cos(a);
          for (let i = 0; i < n; i++) {
            const off = (i - (n - 1) / 2) * 9;
            this.addBullet({ kind: 'pulse', x: mx + px * off, y: my + py * off, a: a + U.rand(-0.03, 0.03), speed: 1150, r: 5, dmg, life: 0.75, color: col, pierce: plus >= 15 ? 1 : 0 });
          }
          SFX('pulse');
          break;
        }
        case 'scatter': {
          const n = w.pellets + bb * 2;
          for (let i = 0; i < n; i++) {
            const aa = a + (i / (n - 1) - 0.5) * 0.62 + U.rand(-0.04, 0.04);
            this.addBullet({ kind: 'scatter', x: mx, y: my, a: aa, speed: U.rand(820, 1000), r: 5, dmg, life: 0.42, color: col, pierce: 0, drag: 1.6 });
          }
          this.fx.burst(mx, my, col, 5, 260, 2.5, 0.18, { ang: a, spread: 0.4 });
          SFX('scatter');
          break;
        }
        case 'swarm': {
          const n = w.missiles + bb;
          for (let i = 0; i < n; i++) {
            const aa = a + (i - (n - 1) / 2) * 0.35 + U.rand(-0.15, 0.15) + (n === 1 ? 0 : 0);
            this.addBullet({ kind: 'missile', x: mx, y: my, a: aa + (i % 2 ? 0.5 : -0.5), speed: 520, r: 6, dmg, life: 2.2, color: col, pierce: 0, homing: true, turn: 7, accel: 900, max: 900, target: null });
          }
          SFX('missile');
          break;
        }
        case 'arc': {
          const chains = w.chains + bb;
          let src = { x: mx, y: my };
          let tgt = this.nearestTarget(p.x, p.y, 460);
          if (!tgt) {
            const ex = mx + Math.cos(a) * 160, ey = my + Math.sin(a) * 160;
            this.fx.bolt(NR.lightning(mx, my, ex, ey, 16), col, 0.12, 2);
            break;
          }
          const hit = new Set();
          let d = dmg;
          for (let i = 0; i <= chains && tgt; i++) {
            this.fx.bolt(NR.lightning(src.x, src.y, tgt.x, tgt.y, 14), col, 0.16, 2.6);
            this.fx.burst(tgt.x, tgt.y, col, 4, 200, 2, 0.25);
            const owner = tgt.owner || tgt;
            hit.add(owner);
            this.damage(owner, d);
            d *= 0.85;
            src = tgt;
            // next nearest not yet hit
            let best = null, bd = 210 * 210;
            for (const e of this.enemies) {
              if (e.dead || hit.has(e) || e.spawnT > 0) continue;
              const dd = U.dist2(src.x, src.y, e.x, e.y);
              if (dd < bd) { bd = dd; best = e; }
            }
            if (!best && this.boss && !hit.has(this.boss) && !this.boss.dead && this.boss.intro <= 0) {
              if (U.dist2(src.x, src.y, this.boss.x, this.boss.y) < 300 * 300) best = this.boss;
            }
            tgt = best;
          }
          SFX('arc');
          break;
        }
        case 'rail': {
          const n = 1 + Math.floor(plus / 10);
          for (let i = 0; i < n; i++) {
            const aa = a + (i - (n - 1) / 2) * 0.09;
            this.addBullet({ kind: 'rail', x: mx, y: my, a: aa, speed: 2600, r: 9, dmg, life: 0.6, color: col, pierce: 999 });
          }
          this.fx.burst(mx, my, col, 10, 400, 2.5, 0.25, { ang: a, spread: 0.3 });
          this.fx.addShake(3);
          SFX('rail');
          break;
        }
        case 'nova': {
          const radius = w.radius * (1 + 0.15 * bb);
          this.addBullet({ kind: 'nova', x: mx, y: my, a, speed: 640, r: 11, dmg, life: 0.9, color: col, pierce: 0, aoe: radius });
          SFX('nova');
          break;
        }
      }
    }

    explode(x, y, radius, dmg, color) {
      const r2 = radius * radius;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rr = radius + e.r;
        if (U.dist2(x, y, e.x, e.y) < rr * rr) this.damage(e, dmg);
      }
      const b = this.boss;
      if (b && !b.dead && b.intro <= 0) {
        const parts = b.parts || [b];
        for (const pt of parts) {
          const rr = radius + pt.r;
          if (U.dist2(x, y, pt.x, pt.y) < rr * rr) { this.damage(b, dmg); break; }
        }
      }
      this.fx.ring(x, y, 6, radius, color, 0.35, 5);
      this.fx.burst(x, y, color, 18, radius * 4, 3, 0.45);
      this.fx.burst(x, y, '#ffffff', 6, radius * 2, 2, 0.3);
      this.fx.addShake(4);
      SFX('explode');
      void r2;
    }

    damage(e, base, noCrit) {
      if (e.dead || e.invuln) return;
      const st = this.st;
      const crit = !noCrit && Math.random() < st.crit;
      const d = base * (crit ? st.critDmg : 1);
      e.hp -= d;
      e.flash = 0.07;
      if (this.save.settings.dmgText && (crit || e.isBoss || Math.random() < 0.6)) {
        this.fx.text(e.x, e.y - e.r - 6, U.fmt(d), crit ? '#ffe23d' : e.isBoss ? '#ffffff' : '#d8e6ff', crit ? 19 : 14);
      }
      if (crit) SFX('crit'); else SFX('hit');
      if (e.isBoss) this.odGain((d / e.maxHp) * 45);
      if (e.hp <= 0) this.killEnemy(e);
    }

    /* ====================== Spawning ====================== */
    spawnPool() {
      const list = [];
      for (const k in D.ENEMIES) {
        const d = D.ENEMIES[k];
        if (d.w > 0 && this.stage >= d.from) list.push({ v: k, w: d.w });
      }
      return list;
    }

    spawnGroup(n) {
      const p = this.player;
      let x, y, tries = 0;
      do {
        const a = Math.random() * TAU, d = U.rand(Math.max(this.w, this.h) / this.zoom * 0.55, Math.max(this.w, this.h) / this.zoom * 0.75);
        x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
      } while ((x < 40 || y < 40 || x > ARENA - 40 || y > ARENA - 40) && tries++ < 20);
      x = U.clamp(x, 40, ARENA - 40); y = U.clamp(y, 40, ARENA - 40);
      const type = U.weighted(this.spawnPool());
      for (let i = 0; i < n; i++) this.spawnEnemy(type, x + U.rand(-50, 50), y + U.rand(-50, 50), {});
    }

    updateSpawns(dt) {
      if (this.phase !== 'wave' && this.phase !== 'boss') return;
      this.spawnT -= dt;
      if (this.spawnT > 0) return;
      const boss = this.phase === 'boss';
      this.spawnT = (boss ? 2.6 : Math.max(0.3, 1.0 - this.stage * 0.03)) * U.rand(0.7, 1.3);
      const max = boss ? Math.min(14, 4 + this.stage) : Math.min(95, 26 + this.stage * 3);
      let alive = 0;
      for (const e of this.enemies) if (!e.dead) alive++;
      if (alive >= max) return;
      const n = U.randInt(1, boss ? 2 : Math.min(6, 2 + Math.floor(this.stage / 3)));
      this.spawnGroup(n);
    }

    spawnEnemy(type, x, y, opt) {
      const def = D.ENEMIES[type], S = this.S;
      const elite = opt.elite != null ? opt.elite : type !== 'mini' && Math.random() < 0.045 + Math.min(0.06, this.stage * 0.003);
      const hp = def.hp * S.hp * (elite ? 4.5 : 1) * (opt.hpMul || 1);
      const e = {
        id: NEXT_ID++, type, x: U.clamp(x, 20, ARENA - 20), y: U.clamp(y, 20, ARENA - 20), vx: 0, vy: 0, kx: 0, ky: 0,
        r: def.r * (elite ? 1.4 : 1), hp, maxHp: hp,
        speed: def.speed * U.rand(0.9, 1.1) * (1 + Math.min(0.35, this.stage * 0.012)),
        dmg: def.dmg * S.dmg * (elite ? 1.5 : 1), color: def.color, elite, t: Math.random() * 5,
        state: 0, st: 0, cd: U.rand(0.8, 2.2), dir: Math.random() < 0.5 ? -1 : 1, ang: 0, flash: 0, spawnT: 0.4,
        summon: !!opt.summon, noLoot: false,
      };
      this.enemies.push(e);
      return e;
    }

    spawnBoss() {
      const def = D.bossFor(this.stage), S = this.S, p = this.player;
      const toC = Math.atan2(ARENA / 2 - p.y, ARENA / 2 - p.x) + U.rand(-0.6, 0.6);
      const x = U.clamp(p.x + Math.cos(toC) * 420, 150, ARENA - 150), y = U.clamp(p.y + Math.sin(toC) * 420, 150, ARENA - 150);
      const hp = def.hp * S.hp * (1 + S.tier * 0.15);
      const tier = S.tier;
      const b = {
        id: NEXT_ID++, isBoss: true, def, type: def.id, x, y, vx: 0, vy: 0, kx: 0, ky: 0, r: def.r,
        hp, maxHp: hp, dmg: 16 * S.dmg, color: def.color, t: 0, intro: 1.6, invuln: true, flash: 0, ang: 0,
        tier, I: Math.min(1.8, 1 + tier * 0.12), sMul: Math.min(1.6, 1 + tier * 0.08), phase2: false, parts: null, state: 'idle', stT: 0, cd: 0, cnt: 0, sub: 0,
      };
      NR.BOSS_AI[def.id].init(this, b);
      if (b.parts) b.parts.forEach((pt) => { if (pt !== b) pt.owner = b; });
      this.boss = b;
      this.fx.ring(x, y, 300, 10, def.color, 0.8, 6);
      this.fx.ring(x, y, 10, 400, '#ffffff', 1.0, 3);
      this.fx.addShake(12);
      NR.UI.bossBar(true, `${def.name}  ·  ${def.en}${tier ? '  [TIER ' + (tier + 1) + ']' : ''}`);
      SFX('phase');
    }

    updateBoss(dt) {
      const b = this.boss, p = this.player;
      if (b.dead) return;
      b.t += dt;
      if (b.flash > 0) b.flash -= dt;
      if (b.intro > 0) {
        b.intro -= dt;
        if (Math.random() < 0.5) this.fx.burst(b.x, b.y, b.color, 2, 300, 3, 0.4);
        if (b.intro <= 0) { b.invuln = false; this.fx.ring(b.x, b.y, 10, 260, b.color, 0.5, 6); this.fx.addShake(10); }
        if (b.type === 'serpent') NR.BOSS_AI.serpent.update(this, b, dt * 0.2);
        else if (b.type === 'overmind') NR.BOSS_AI.overmind.update(this, b, 0.0001);
        return;
      }
      if (!b.phase2 && b.hp < b.maxHp * 0.5) {
        b.phase2 = true;
        this.ebullets.length = 0;
        this.fx.ring(b.x, b.y, 10, 500, '#ffffff', 0.7, 8);
        this.fx.addShake(14); this.hitstop = 0.2;
        NR.UI.banner('PHASE 2', `${b.def.name}이(가) 폭주한다!`, 'warn');
        SFX('phase');
      }
      NR.BOSS_AI[b.type].update(this, b, dt);
      if (!b.selfMove) {
        b.x = U.clamp(b.x + b.vx * dt, b.r, ARENA - b.r);
        b.y = U.clamp(b.y + b.vy * dt, b.r, ARENA - b.r);
      }
      // contact
      const parts = (b.parts || [b]).concat(b.shields || []);
      for (const pt of parts) {
        const rr = pt.r + p.r * 0.8;
        if (U.dist2(pt.x, pt.y, p.x, p.y) < rr * rr) { this.hurtPlayer(b.dmg); break; }
      }
    }

    /* ====================== Enemies ====================== */
    updateEnemies(dt) {
      const p = this.player, es = this.enemies;
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (e.dead) continue;
        e.t += dt;
        if (e.flash > 0) e.flash -= dt;
        if (e.spawnT > 0) { e.spawnT -= dt; continue; }
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
        let tvx = 0, tvy = 0, kk = 6;
        const chase = (spd, wob) => {
          const w = wob ? Math.sin(e.t * 3 + e.id) * wob : 0;
          tvx = Math.cos(a + w) * spd; tvy = Math.sin(a + w) * spd;
        };
        switch (e.type) {
          case 'drone': case 'mini':
            chase(e.speed, 0.45); e.ang = Math.atan2(e.vy, e.vx);
            break;
          case 'dart':
            if (e.state === 0) {
              chase(e.speed, 0.2); e.ang = a; e.cd -= dt;
              if (d < 380 && e.cd <= 0) { e.state = 1; e.st = 0.55; }
            } else if (e.state === 1) {
              e.st -= dt; e.ang = a; e.dashA = a;
              if (e.st <= 0) { e.state = 2; e.st = 0.42; }
            } else {
              e.st -= dt; kk = 20;
              tvx = Math.cos(e.dashA) * 640; tvy = Math.sin(e.dashA) * 640;
              if (Math.random() < 0.5) this.fx.trail(e.x, e.y, e.color, 3, 0.25);
              if (e.st <= 0) { e.state = 0; e.cd = U.rand(1.2, 2); }
            }
            break;
          case 'shooter': {
            const want = 330, s = d > want + 40 ? 1 : d < want - 40 ? -0.8 : 0;
            const side = a + (Math.PI / 2) * e.dir;
            tvx = Math.cos(a) * e.speed * s + Math.cos(side) * e.speed * 0.45;
            tvy = Math.sin(a) * e.speed * s + Math.sin(side) * e.speed * 0.45;
            e.ang = a; e.cd -= dt;
            if (e.cd <= 0 && d < 650) {
              e.cd = U.rand(1.9, 2.6);
              this.eShoot(e.x, e.y, a, 250 + this.stage * 4, e.dmg, 7, '#ff8a2e');
              if (this.stage >= 7 || e.elite) { this.eShoot(e.x, e.y, a + 0.25, 250, e.dmg, 7, '#ff8a2e'); this.eShoot(e.x, e.y, a - 0.25, 250, e.dmg, 7, '#ff8a2e'); }
              SFX('eshoot');
            }
            if (Math.random() < dt * 0.3) e.dir = -e.dir;
            break;
          }
          case 'splitter':
            chase(e.speed, 0.3); e.ang += dt * 2;
            break;
          case 'tank':
            chase(e.speed, 0); e.ang = a;
            if (this.stage >= 8 || e.elite) {
              e.cd -= dt;
              if (e.cd <= 0 && d < 700) { e.cd = 4; this.ring(e.x, e.y, 10, 170, e.dmg * 0.6, Math.random(), '#3c8bff', 8); }
            }
            break;
          case 'bomber':
            if (e.state === 0) {
              chase(e.speed, 0.15); e.ang = a;
              if (d < 95) {
                e.state = 1; e.st = 1.2;
                this.addHazard({ kind: 'circle', x: e.x, y: e.y, r: 110, warn: 0.75, dur: 0.12, dmg: e.dmg, color: '#ff2e5b', owner: e, boom: true });
              }
            } else {
              kk = 10; e.st -= dt;
              if (e.st <= 0) { e.dead = true; e.noLoot = true; }
            }
            break;
        }
        const k = 1 - Math.exp(-dt * kk);
        e.vx += (tvx - e.vx) * k; e.vy += (tvy - e.vy) * k;
        const kd = Math.exp(-dt * 7);
        e.kx *= kd; e.ky *= kd;
        e.x = U.clamp(e.x + (e.vx + e.kx) * dt, e.r, ARENA - e.r);
        e.y = U.clamp(e.y + (e.vy + e.ky) * dt, e.r, ARENA - e.r);
        if (d < e.r + p.r) this.hurtPlayer(e.dmg);
      }
      // separation
      for (let i = 0; i < es.length; i++) {
        const a = es[i];
        if (a.dead) continue;
        for (let j = i + 1; j < es.length; j++) {
          const b = es[j];
          const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
          if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 > 0.01) {
            const d = Math.sqrt(d2), push = (rr - d) * 0.5 / d;
            a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
          }
        }
      }
    }

    killEnemy(e) {
      if (e.dead) return;
      e.dead = true;
      if (e.isBoss) { this.bossDefeated(e); return; }
      this.fx.explosion(e.x, e.y, e.color, e.elite ? 1.8 : e.type === 'tank' ? 1.4 : 1);
      SFX('explode');
      if (!e.summon) this.kills++;
      this.run.kills++;
      this.save.stats.kills++;
      this.odGain(e.elite ? 8 : 1.4);
      if (e.type === 'splitter') {
        for (let i = 0; i < 2; i++) {
          const m = this.spawnEnemy('mini', e.x + U.rand(-10, 10), e.y + U.rand(-10, 10), { elite: false, summon: true });
          m.spawnT = 0; m.vx = U.rand(-200, 200); m.vy = U.rand(-200, 200);
        }
      }
      if (e.noLoot) return;
      const def = D.ENEMIES[e.type], S = this.S;
      const cr = def.credits * S.credits * this.st.greed * (e.elite ? 7 : 1) * U.rand(0.85, 1.15) * (e.summon ? 0.4 : 1);
      this.dropCredits(e.x, e.y, cr);
      this.dropPickup('xp', e.x, e.y, def.xp * S.xp * (e.elite ? 6 : 1));
      if (e.elite) {
        const cores = 1 + Math.floor(this.stage / 6);
        for (let i = 0; i < cores; i++) this.dropPickup('core', e.x, e.y, 1);
        this.fx.text(e.x, e.y - 30, 'ELITE!', '#ffd447', 20);
      }
      if (Math.random() < 0.012) this.dropPickup('heal', e.x, e.y, 0.25);
    }

    bossDefeated(b) {
      this.phase = 'cleared'; this.phaseT = 0;
      this.bossPos = { x: b.x, y: b.y, color: b.color };
      NR.UI.bossBar(false);
      this.fx.explosion(b.x, b.y, b.color, 4);
      this.fx.ring(b.x, b.y, 10, 900, '#ffffff', 1.2, 10);
      this.fx.addShake(30); this.hitstop = 0.6;
      SFX('bossdie'); SFX('win');
      this.ebullets.length = 0; this.hazards.length = 0;
      for (const e of this.enemies) if (!e.dead) this.killEnemy(e);
      const s = this.save, S = this.S;
      s.stats.bossKills++;
      const first = this.stage > s.cleared;
      this.run.firstClear = first;
      if (first) s.cleared = this.stage;
      const cr = 140 * S.credits * this.st.greed * (1 + S.tier * 0.5) * (first ? 2 : 1);
      this.dropCredits(b.x, b.y, cr, 24);
      const cores = 3 + Math.floor(this.stage / 3) + (first ? 3 : 0);
      for (let i = 0; i < cores; i++) this.dropPickup('core', b.x, b.y, 1);
      for (let i = 0; i < 6; i++) this.dropPickup('xp', b.x, b.y, (D.xpNeed(s.level) * 0.12 + 20 * S.xp) / 6);
      this.vacuum = true;
      NR.Music.intensity = 1;
      NR.UI.banner('BOSS DEFEATED', first ? '최초 클리어 보너스!' : b.def.name + ' 격파', 'win');
      NR.Save.save();
    }

    /* ====================== Projectiles ====================== */
    eShoot(x, y, a, spd, dmg, r, color) {
      if (this.ebullets.length > 900) return;
      this.ebullets.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: r || 7, dmg, color: color || '#ff3df0', glow: !color ? '#ff3df0' : color[0] === '#' ? color : '#7cff6b', life: 7 });
    }
    ring(x, y, n, spd, dmg, off, color, r) {
      for (let i = 0; i < n; i++) this.eShoot(x, y, off + (i / n) * TAU, spd, dmg, r, color);
    }

    hitTarget(e, b) {
      // returns the hit part (or null), using swept test for fast bullets
      const parts = e.parts || [e];
      for (const pt of parts) {
        const rr = pt.r + b.r;
        if (U.segDist2(pt.x, pt.y, b.px, b.py, b.x, b.y) < rr * rr) return pt;
      }
      return null;
    }

    updateBullets(dt) {
      const B = this.bullets;
      let j = 0;
      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        b.life -= dt;
        b.px = b.x; b.py = b.y;
        if (b.homing) {
          if (!b.target || b.target.dead || (b.target.owner && b.target.owner.dead)) b.target = this.nearestTarget(b.x, b.y, 650);
          const sp = Math.min(b.max, Math.hypot(b.vx, b.vy) + b.accel * dt);
          let ang = Math.atan2(b.vy, b.vx);
          if (b.target) ang += U.clamp(U.angDiff(ang, Math.atan2(b.target.y - b.y, b.target.x - b.x)), -b.turn * dt, b.turn * dt);
          b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
          if (Math.random() < 0.7) this.fx.trail(b.x, b.y, '#ff8a2e', 3, 0.3);
        }
        if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        let dead = b.life <= 0 || b.x < 0 || b.y < 0 || b.x > ARENA || b.y > ARENA;
        if (!dead) dead = this.bulletCollide(b);
        if (dead) {
          if (b.aoe) this.explode(b.x, b.y, b.aoe, b.dmg, b.color);
          continue;
        }
        B[j++] = b;
      }
      B.length = j;
    }

    bulletCollide(b) {
      // overmind shields block non-rail shots
      const boss = this.boss;
      if (boss && !boss.dead && boss.shields && b.kind !== 'rail') {
        for (const s of boss.shields) {
          const rr = s.r + b.r;
          if (U.segDist2(s.x, s.y, b.px, b.py, b.x, b.y) < rr * rr) {
            this.fx.burst(b.x, b.y, '#ff7a9a', 4, 200, 2, 0.2);
            return true;
          }
        }
      }
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        if (b.hits && b.hits.indexOf(e.id) >= 0) continue;
        if (this.hitTarget(e, b)) {
          if (b.aoe) return true;
          this.damage(e, b.dmg);
          const ka = Math.atan2(b.vy, b.vx), kp = e.type === 'tank' || e.elite ? 60 : 160;
          e.kx += Math.cos(ka) * kp; e.ky += Math.sin(ka) * kp;
          this.fx.burst(b.x, b.y, b.color, 3, 180, 2, 0.18);
          if (b.pierce > 0) { b.pierce--; b.hits.push(e.id); }
          else return true;
        }
      }
      if (boss && !boss.dead && boss.intro <= 0) {
        if (!(b.hits && b.hits.indexOf(boss.id) >= 0)) {
          const pt = this.hitTarget(boss, b);
          if (pt) {
            if (b.aoe) return true;
            this.damage(boss, b.dmg);
            this.fx.burst(b.x, b.y, b.color, 3, 200, 2, 0.18);
            if (b.pierce > 0) { b.pierce--; b.hits.push(boss.id); }
            else return true;
          }
        }
      }
      return false;
    }

    updateEBullets(dt) {
      const p = this.player, E = this.ebullets;
      let j = 0;
      const hr = p.r * 0.55;
      for (let i = 0; i < E.length; i++) {
        const b = E[i];
        b.life -= dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.life <= 0 || b.x < -50 || b.y < -50 || b.x > ARENA + 50 || b.y > ARENA + 50) continue;
        if (!p.dead) {
          const rr = b.r * 0.8 + hr;
          if (U.dist2(b.x, b.y, p.x, p.y) < rr * rr && p.iframes <= 0 && p.dashT <= 0) {
            this.hurtPlayer(b.dmg);
            this.fx.burst(b.x, b.y, b.glow, 6, 200, 2, 0.25);
            continue;
          }
        }
        E[j++] = b;
      }
      E.length = j;
    }

    /* ====================== Hazards (telegraphed attacks) ====================== */
    addHazard(h) {
      h.t = 0; h.fired = false;
      this.hazards.push(h);
      return h;
    }

    updateHazards(dt) {
      const p = this.player;
      this.hazards = this.hazards.filter((h) => {
        if (h.owner && h.owner.dead) return false;
        if (h.follow) { if (h.follow.dead) return false; h.x = h.follow.x; h.y = h.follow.y; }
        h.t += dt;
        if (h.t >= h.warn) {
          if (!h.fired) {
            h.fired = true;
            if (h.owner) { h.owner.dead = true; h.owner.noLoot = true; h.owner = null; }
            if (h.dmg > 0) {
              if (h.kind === 'circle') {
                this.fx.ring(h.x, h.y, h.r * 0.3, h.r * 1.1, h.color, 0.4, 6);
                this.fx.burst(h.x, h.y, h.color, 22, h.r * 5, 3, 0.45);
                this.fx.addShake(6); SFX('boom');
              } else { SFX('beam'); this.fx.addShake(5); }
            }
          }
          if (h.kind === 'beam' && h.va) h.a += h.va * dt;
          if (h.dmg > 0 && !p.dead) {
            if (h.kind === 'circle') {
              const rr = h.r + p.r * 0.5;
              if (U.dist2(h.x, h.y, p.x, p.y) < rr * rr) this.hurtPlayer(h.dmg);
            } else {
              const ex = h.x + Math.cos(h.a) * h.len, ey = h.y + Math.sin(h.a) * h.len;
              const rr = h.w / 2 + p.r * 0.5;
              if (U.segDist2(p.x, p.y, h.x, h.y, ex, ey) < rr * rr) this.hurtPlayer(h.dmg);
            }
          }
        }
        return h.t < h.warn + h.dur;
      });
    }

    /* ====================== Loot ====================== */
    dropCredits(x, y, v, maxChips) {
      if (v <= 0) return;
      const n = Math.min(maxChips || 5, 1 + Math.floor(Math.log2(v + 1) / 1.6));
      for (let i = 0; i < n; i++) this.dropPickup('credit', x, y, v / n);
    }
    dropPickup(kind, x, y, val) {
      if (this.pickups.length > 380) { this.collect({ kind, val }); return; }
      const a = Math.random() * TAU, s = U.rand(60, 240);
      this.pickups.push({ kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, val, t: 0, mag: false });
    }
    updatePickups(dt) {
      const p = this.player;
      if (!p) return;
      const mr = this.st.magnet;
      const P = this.pickups;
      let j = 0;
      for (let i = 0; i < P.length; i++) {
        const k = P[i];
        k.t += dt;
        const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy) || 1;
        if (!k.mag && k.t > 0.25 && (d < mr || this.vacuum || this.ended || (k.t > 4 && k.kind !== 'heal'))) k.mag = true;
        if (k.mag && !p.dead) {
          const sp = 380 + k.t * 500;
          const f = 1 - Math.exp(-dt * 10);
          k.vx += ((dx / d) * sp - k.vx) * f; k.vy += ((dy / d) * sp - k.vy) * f;
        } else {
          const f = Math.exp(-dt * 4);
          k.vx *= f; k.vy *= f;
        }
        k.x += k.vx * dt; k.y += k.vy * dt;
        if (!p.dead && d < p.r + 12 && k.t > 0.15) { this.collect(k); continue; }
        P[j++] = k;
      }
      P.length = j;
    }
    collect(k) {
      const s = this.save, p = this.player;
      switch (k.kind) {
        case 'credit':
          s.credits += k.val; s.stats.earned += k.val; this.run.credits += k.val; SFX('pickup');
          break;
        case 'xp':
          this.addXp(k.val); this.run.xp += k.val; SFX('pickup');
          break;
        case 'core':
          s.cores += 1; this.run.cores += 1; SFX('core');
          if (p) this.fx.text(p.x, p.y - 30, '+1 CORE', '#ff6bf0', 16);
          break;
        case 'heal':
          if (p && !p.dead) {
            const h = this.st.maxHp * k.val;
            p.hp = Math.min(this.st.maxHp, p.hp + h);
            this.fx.text(p.x, p.y - 30, '+' + U.fmt(h), '#6bff9a', 18);
            this.fx.ring(p.x, p.y, 10, 60, '#6bff9a', 0.4, 3);
          }
          SFX('heal');
          break;
      }
    }
    addXp(v) {
      const s = this.save;
      s.xp += v;
      let up = false;
      while (s.xp >= D.xpNeed(s.level)) { s.xp -= D.xpNeed(s.level); s.level++; up = true; this.run.levels++; }
      if (up) {
        const ratio = this.player.hp / this.st.maxHp;
        this.st = D.calcStats(s);
        this.player.hp = Math.min(this.st.maxHp, this.st.maxHp * ratio + this.st.maxHp * 0.25);
        const p = this.player;
        this.fx.ring(p.x, p.y, 10, 120, '#ffe23d', 0.6, 4);
        this.fx.burst(p.x, p.y, '#ffe23d', 30, 400, 3, 0.7);
        this.fx.text(p.x, p.y - 40, 'LEVEL UP!', '#ffe23d', 24, { life: 1.4 });
        SFX('levelup');
      }
    }

    /* ====================== Rendering ====================== */
    glowAt(x, y, color, size, alpha) {
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.drawImage(NR.glow(color), x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    render() {
      const ctx = this.ctx, z = this.zoom;
      const sh = this.fx.shake;
      const sx = sh ? U.rand(-sh, sh) * 0.6 : 0, sy = sh ? U.rand(-sh, sh) * 0.6 : 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = this.zone.bg;
      ctx.fillRect(0, 0, this.cv.width, this.cv.height);
      const cx = this.cam.x, cy = this.cam.y;
      ctx.setTransform(this.dpr * z, 0, 0, this.dpr * z, this.dpr * (this.w / 2 - cx * z + sx), this.dpr * (this.h / 2 - cy * z + sy));
      const hw = this.w / 2 / z + 60, hh = this.h / 2 / z + 60;
      const view = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
      this.drawGrid(view);
      if (this.running) {
        this.drawPickups(view);
        this.drawHazards();
        this.drawEnemies(view);
        if (this.boss && !this.boss.dead) this.drawBoss();
        this.drawPlayer();
        this.drawBullets(view);
        this.drawEBullets(view);
      }
      this.fx.render(ctx, view);
      this.fx.renderText(ctx);
    }

    drawGrid(v) {
      const ctx = this.ctx, Z = this.zone;
      const sp = 80;
      const x0 = Math.max(0, Math.floor(v.x0 / sp) * sp), x1 = Math.min(ARENA, v.x1);
      const y0 = Math.max(0, Math.floor(v.y0 / sp) * sp), y1 = Math.min(ARENA, v.y1);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = Z.grid;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += sp) { ctx.moveTo(x, Math.max(0, v.y0)); ctx.lineTo(x, Math.min(ARENA, v.y1)); }
      for (let y = y0; y <= y1; y += sp) { ctx.moveTo(Math.max(0, v.x0), y); ctx.lineTo(Math.min(ARENA, v.x1), y); }
      ctx.stroke();
      // major lines
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = Z.grid2;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const M = sp * 5;
      for (let x = Math.max(0, Math.floor(v.x0 / M) * M); x <= x1; x += M) { ctx.moveTo(x, Math.max(0, v.y0)); ctx.lineTo(x, Math.min(ARENA, v.y1)); }
      for (let y = Math.max(0, Math.floor(v.y0 / M) * M); y <= y1; y += M) { ctx.moveTo(Math.max(0, v.x0), y); ctx.lineTo(Math.min(ARENA, v.x1), y); }
      ctx.stroke();
      // travelling pulses on major lines
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = Z.grid2;
      const tt = this.t;
      for (let x = Math.max(0, Math.floor(v.x0 / M) * M); x <= x1; x += M) {
        const py = ((tt * 260 + x * 1.7) % ARENA);
        if (py > v.y0 && py < v.y1) ctx.fillRect(x - 1.5, py, 3, 50);
      }
      for (let y = Math.max(0, Math.floor(v.y0 / M) * M); y <= y1; y += M) {
        const px = ((tt * 220 + y * 2.3) % ARENA);
        if (px > v.x0 && px < v.x1) ctx.fillRect(px, y - 1.5, 50, 3);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // outside darkness + border
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.rect(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20);
      ctx.rect(ARENA, 0, -ARENA, ARENA);
      ctx.fill('evenodd');
      ctx.strokeStyle = Z.grid2;
      ctx.globalAlpha = 0.35; ctx.lineWidth = 12; ctx.strokeRect(0, 0, ARENA, ARENA);
      ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.strokeRect(0, 0, ARENA, ARENA);
    }

    drawPickups(v) {
      const ctx = this.ctx;
      for (const k of this.pickups) {
        if (k.x < v.x0 || k.x > v.x1 || k.y < v.y0 || k.y > v.y1) continue;
        const bob = Math.sin(k.t * 6 + k.x) * 1.5;
        if (k.kind === 'credit') {
          this.glowAt(k.x, k.y, '#ffd447', 26, 0.55);
          ctx.save(); ctx.translate(k.x, k.y + bob); ctx.rotate(k.t * 3);
          ctx.fillStyle = '#ffd447'; ctx.fillRect(-4, -4, 8, 8);
          ctx.restore();
        } else if (k.kind === 'xp') {
          this.glowAt(k.x, k.y, '#2ef2ff', 22, 0.5);
          ctx.fillStyle = '#9ffcff';
          ctx.beginPath(); ctx.moveTo(k.x, k.y - 5 + bob); ctx.lineTo(k.x + 3.5, k.y + bob); ctx.lineTo(k.x, k.y + 5 + bob); ctx.lineTo(k.x - 3.5, k.y + bob); ctx.fill();
        } else if (k.kind === 'core') {
          this.glowAt(k.x, k.y, '#ff3df0', 50, 0.8);
          ctx.save(); ctx.translate(k.x, k.y + bob); ctx.rotate(k.t * 2);
          ctx.strokeStyle = '#ff9bf7'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 0); ctx.lineTo(0, 9); ctx.lineTo(-7, 0); ctx.closePath(); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -2, 4, 4);
          ctx.restore();
        } else if (k.kind === 'heal') {
          this.glowAt(k.x, k.y, '#6bff9a', 44, 0.7);
          ctx.fillStyle = '#6bff9a';
          ctx.fillRect(k.x - 7, k.y - 2.5 + bob, 14, 5); ctx.fillRect(k.x - 2.5, k.y - 7 + bob, 5, 14);
        }
      }
    }

    drawHazards() {
      const ctx = this.ctx;
      for (const h of this.hazards) {
        const warnP = Math.min(1, h.t / h.warn);
        const active = h.t >= h.warn;
        if (h.kind === 'circle') {
          if (!active) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.1 + warnP * 0.18;
            ctx.fillStyle = h.color;
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r * warnP, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 0.6 + Math.sin(this.t * 30) * 0.3;
            ctx.strokeStyle = h.color; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.stroke();
          } else {
            this.glowAt(h.x, h.y, h.color, h.r * 3, 0.9);
          }
        } else {
          const ex = h.x + Math.cos(h.a) * h.len, ey = h.y + Math.sin(h.a) * h.len;
          if (!active) {
            ctx.globalAlpha = 0.12 + warnP * 0.25;
            ctx.strokeStyle = h.color; ctx.lineWidth = h.w * warnP;
            ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(ex, ey); ctx.stroke();
            ctx.globalAlpha = 0.5 + Math.sin(this.t * 30) * 0.3;
            ctx.lineWidth = 1.5;
            const nx = -Math.sin(h.a) * h.w / 2, ny = Math.cos(h.a) * h.w / 2;
            ctx.beginPath();
            ctx.moveTo(h.x + nx, h.y + ny); ctx.lineTo(ex + nx, ey + ny);
            ctx.moveTo(h.x - nx, h.y - ny); ctx.lineTo(ex - nx, ey - ny);
            ctx.stroke();
          } else if (h.dmg > 0) {
            ctx.globalCompositeOperation = 'lighter';
            const flick = 0.85 + Math.random() * 0.15;
            ctx.globalAlpha = 0.35 * flick; ctx.strokeStyle = h.color; ctx.lineWidth = h.w * 1.8;
            ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(ex, ey); ctx.stroke();
            ctx.globalAlpha = 0.9 * flick; ctx.lineWidth = h.w * 0.7;
            ctx.stroke();
            ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = h.w * 0.25;
            ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    drawEnemies(v) {
      const ctx = this.ctx;
      for (const e of this.enemies) {
        if (e.dead || e.x < v.x0 || e.x > v.x1 || e.y < v.y0 || e.y > v.y1) continue;
        const sc = e.spawnT > 0 ? 1 - e.spawnT / 0.4 : 1;
        const white = e.flash > 0;
        this.glowAt(e.x, e.y, e.color, e.r * (e.elite ? 7 : 5), e.elite ? 0.95 : 0.7);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.scale(sc, sc);
        if (e.elite) {
          ctx.strokeStyle = '#ffd447'; ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]); ctx.lineDashOffset = -this.t * 30;
          ctx.beginPath(); ctx.arc(0, 0, e.r + 9, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.rotate(e.ang);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = white ? '#ffffff' : e.color;
        ctx.fillStyle = 'rgba(10,0,25,0.7)';
        const r = e.r;
        ctx.beginPath();
        switch (e.type) {
          case 'drone': case 'mini':
            ctx.moveTo(r * 1.2, 0); ctx.lineTo(-r * 0.8, r * 0.85); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r * 0.8, -r * 0.85); ctx.closePath();
            break;
          case 'dart': {
            const wind = e.state === 1;
            if (wind) ctx.strokeStyle = Math.floor(this.t * 20) % 2 ? '#ffffff' : e.color;
            ctx.moveTo(r * 1.6, 0); ctx.lineTo(-r * 0.6, r * 0.6); ctx.lineTo(-r * 1.1, 0); ctx.lineTo(-r * 0.6, -r * 0.6); ctx.closePath();
            break;
          }
          case 'shooter':
            ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
            ctx.moveTo(r * 0.8, 0); ctx.lineTo(r * 1.4, 0);
            break;
          case 'splitter':
            for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
            ctx.closePath();
            break;
          case 'tank':
            for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
            ctx.closePath();
            ctx.lineWidth = 3.5;
            break;
          case 'bomber': {
            const fuse = e.state === 1;
            if (fuse) ctx.strokeStyle = Math.floor(this.t * 24) % 2 ? '#ffffff' : '#ff2e5b';
            for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + e.t * 3; const rr = i % 2 ? r * 0.7 : r * 1.15; i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
            ctx.closePath();
            break;
          }
        }
        ctx.fill(); ctx.stroke();
        // inner details
        if (e.type === 'tank') { ctx.strokeStyle = '#9cc4ff'; ctx.lineWidth = 2; ctx.strokeRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8); }
        if (e.type === 'splitter') { ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill(); }
        if (e.type === 'shooter') { ctx.fillStyle = '#ffe0c0'; ctx.fillRect(-3, -3, 6, 6); }
        ctx.restore();
        // hp bar
        if (e.hp < e.maxHp && (e.elite || e.type === 'tank')) {
          const w = e.r * 2.2;
          ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w, 4);
          ctx.fillStyle = e.elite ? '#ffd447' : e.color; ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w * Math.max(0, e.hp / e.maxHp), 4);
        }
      }
    }

    drawBoss() {
      const b = this.boss, ctx = this.ctx;
      ctx.save();
      if (b.intro > 0) {
        const s = 1 - Math.max(0, b.intro / 1.6);
        ctx.globalAlpha = Math.min(1, s * 1.5);
        ctx.translate(b.x, b.y); ctx.scale(0.3 + s * 0.7, 0.3 + s * 0.7); ctx.translate(-b.x, -b.y);
      }
      NR.BOSS_AI[b.type].render(this, ctx, b, b.flash > 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawPlayer() {
      const p = this.player, ctx = this.ctx;
      if (p.dead) return;
      const blink = p.iframes > 0 && p.dashT <= 0 && Math.floor(this.t * 20) % 2 === 0;
      const od = this.od > 0;
      this.glowAt(p.x, p.y, od ? '#ff3df0' : '#2ef2ff', od ? 110 : 80, 0.7);
      // magnet radius hint
      ctx.globalAlpha = 0.06; ctx.strokeStyle = '#2ef2ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, this.st.magnet, 0, TAU); ctx.stroke();
      ctx.globalAlpha = blink ? 0.35 : 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      const r = p.r;
      ctx.fillStyle = 'rgba(0,20,40,0.85)';
      ctx.beginPath();
      ctx.moveTo(r * 1.6, 0); ctx.lineTo(-r * 0.9, r * 1.05); ctx.lineTo(-r * 0.45, 0); ctx.lineTo(-r * 0.9, -r * 1.05); ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = od ? '#ff3df0' : '#2ef2ff'; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(r * 1.0, 0); ctx.lineTo(-r * 0.2, r * 0.4); ctx.lineTo(-r * 0.2, -r * 0.4); ctx.closePath(); ctx.stroke();
      // weapon color nose
      ctx.fillStyle = this.wdef.color;
      ctx.beginPath(); ctx.arc(r * 0.6, 0, 3, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawBullets(v) {
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const b of this.bullets) {
        if (b.x < v.x0 || b.x > v.x1 || b.y < v.y0 || b.y > v.y1) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
        switch (b.kind) {
          case 'pulse': case 'scatter': {
            const L = b.kind === 'pulse' ? 22 : 12;
            ctx.strokeStyle = b.color; ctx.globalAlpha = 0.5; ctx.lineWidth = 8;
            ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 1; ctx.lineWidth = 3;
            ctx.stroke();
            break;
          }
          case 'missile':
            this.glowAt(b.x, b.y, b.color, 30, 0.7);
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = '#ffd0a0'; ctx.lineWidth = 4; ctx.globalAlpha = 1;
            ctx.beginPath(); ctx.moveTo(b.x + ux * 5, b.y + uy * 5); ctx.lineTo(b.x - ux * 9, b.y - uy * 9); ctx.stroke();
            break;
          case 'rail': {
            const L = 140;
            ctx.strokeStyle = b.color; ctx.globalAlpha = 0.4; ctx.lineWidth = 16;
            ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
            ctx.globalAlpha = 0.9; ctx.lineWidth = 6; ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
            break;
          }
          case 'nova': {
            const pulse = 1 + Math.sin(this.t * 25) * 0.15;
            this.glowAt(b.x, b.y, b.color, 70 * pulse, 0.9);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 1; ctx.fillStyle = '#ffd0e0';
            ctx.beginPath(); ctx.arc(b.x, b.y, 7 * pulse, 0, TAU); ctx.fill();
            break;
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
      ctx.globalCompositeOperation = 'source-over';
    }

    drawEBullets(v) {
      const ctx = this.ctx;
      for (const b of this.ebullets) {
        if (b.x < v.x0 || b.x > v.x1 || b.y < v.y0 || b.y > v.y1) continue;
        this.glowAt(b.x, b.y, b.glow, b.r * 5, 0.8);
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (const b of this.ebullets) {
        if (b.x < v.x0 || b.x > v.x1 || b.y < v.y0 || b.y > v.y1) continue;
        ctx.moveTo(b.x + b.r * 0.6, b.y);
        ctx.arc(b.x, b.y, b.r * 0.6, 0, TAU);
      }
      ctx.fill();
      ctx.lineWidth = 2;
      for (const b of this.ebullets) {
        if (b.x < v.x0 || b.x > v.x1 || b.y < v.y0 || b.y > v.y1) continue;
        ctx.strokeStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.85, 0, TAU); ctx.stroke();
      }
    }
  }

  NR.Game = Game;
})();
