/* NEON RPG — synthesized audio (no asset files) */
(function () {
  'use strict';
  const NR = window.NR;

  const A = (NR.Audio = {
    ctx: null, master: null, sfx: null, mus: null, noiseBuf: null,
    last: {}, sfxOn: true, musicOn: true,

    init() {
      if (this.ctx) return;
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        const ctx = (this.ctx = new C());
        this.master = ctx.createGain();
        this.master.gain.value = 0.8;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 0.55 : 0; this.sfx.connect(this.master);
        this.mus = ctx.createGain(); this.mus.gain.value = this.musicOn ? 0.32 : 0; this.mus.connect(this.master);
        const len = ctx.sampleRate * 1;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; }
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setSfx(on) { this.sfxOn = on; if (this.sfx) this.sfx.gain.value = on ? 0.55 : 0; },
    setMusic(on) {
      this.musicOn = on;
      if (this.mus) this.mus.gain.value = on ? 0.32 : 0;
      if (on) Music.start(); else Music.stop();
    },

    tone(o) {
      const ctx = this.ctx; if (!ctx) return;
      const t = (o.t || ctx.currentTime) + (o.delay || 0);
      const dur = o.dur || 0.1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.f || 440, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + dur);
      const v = o.vol == null ? 0.2 : o.vol;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = osc;
      if (o.lp) {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 1;
        osc.connect(f); node = f;
      }
      node.connect(g); g.connect(o.dest || this.sfx);
      osc.start(t); osc.stop(t + dur + 0.02);
    },
    noise(o) {
      const ctx = this.ctx; if (!ctx) return;
      const t = (o.t || ctx.currentTime) + (o.delay || 0);
      const dur = o.dur || 0.2;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      src.playbackRate.value = o.rate || 1;
      const f = ctx.createBiquadFilter(); f.type = o.ft || 'lowpass';
      f.frequency.setValueAtTime(o.f || 2000, t);
      if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
      f.Q.value = o.q || 0.8;
      const g = ctx.createGain(); const v = o.vol == null ? 0.2 : o.vol;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(o.dest || this.sfx);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
    },

    play(name) {
      if (!this.ctx || !this.sfxOn) return;
      const now = this.ctx.currentTime;
      const gap = THROTTLE[name] || 0.03;
      if (this.last[name] && now - this.last[name] < gap) return;
      this.last[name] = now;
      const fn = SFX[name]; if (fn) fn(this);
    },
  });

  const THROTTLE = { hit: 0.045, explode: 0.06, pickup: 0.04, pulse: 0.05, scatter: 0.08, missile: 0.08, arc: 0.07, crit: 0.07, eshoot: 0.09 };

  const SFX = {
    pulse: (a) => a.tone({ type: 'square', f: 920, f2: 380, dur: 0.06, vol: 0.035, lp: 3000 }),
    scatter: (a) => { a.noise({ f: 2400, f2: 400, dur: 0.12, vol: 0.12 }); a.tone({ type: 'square', f: 180, f2: 60, dur: 0.08, vol: 0.05 }); },
    missile: (a) => a.tone({ type: 'sawtooth', f: 240, f2: 720, dur: 0.12, vol: 0.035, lp: 1800 }),
    arc: (a) => { a.noise({ ft: 'highpass', f: 3000, dur: 0.09, vol: 0.08 }); a.tone({ type: 'square', f: 1400, f2: 300, dur: 0.07, vol: 0.03 }); },
    rail: (a) => { a.tone({ type: 'sawtooth', f: 1800, f2: 90, dur: 0.32, vol: 0.09, lp: 5000 }); a.noise({ ft: 'bandpass', f: 4000, f2: 600, dur: 0.25, vol: 0.08 }); },
    nova: (a) => a.tone({ type: 'sine', f: 360, f2: 90, dur: 0.22, vol: 0.12 }),
    boom: (a) => { a.noise({ f: 1400, f2: 120, dur: 0.35, vol: 0.2 }); a.tone({ type: 'sine', f: 140, f2: 40, dur: 0.3, vol: 0.18 }); },
    hit: (a) => a.tone({ type: 'square', f: 260, f2: 120, dur: 0.035, vol: 0.025 }),
    crit: (a) => a.tone({ type: 'triangle', f: 1500, f2: 900, dur: 0.05, vol: 0.05 }),
    explode: (a) => a.noise({ f: 1800, f2: 200, dur: 0.22, vol: 0.13 }),
    pickup: (a) => a.tone({ type: 'sine', f: 1300 + Math.random() * 300, f2: 2100, dur: 0.05, vol: 0.035 }),
    core: (a) => { [880, 1320, 1760].forEach((f, i) => a.tone({ type: 'triangle', f, dur: 0.12, vol: 0.07, delay: i * 0.05 })); },
    heal: (a) => { [523, 784].forEach((f, i) => a.tone({ type: 'sine', f, dur: 0.15, vol: 0.08, delay: i * 0.07 })); },
    hurt: (a) => { a.tone({ type: 'sawtooth', f: 220, f2: 50, dur: 0.22, vol: 0.12, lp: 1200 }); a.noise({ f: 900, dur: 0.12, vol: 0.1 }); },
    dash: (a) => a.noise({ ft: 'bandpass', f: 600, f2: 3500, dur: 0.16, vol: 0.12, q: 2 }),
    eshoot: (a) => a.tone({ type: 'triangle', f: 520, f2: 260, dur: 0.06, vol: 0.025 }),
    levelup: (a) => { [523, 659, 784, 1046].forEach((f, i) => a.tone({ type: 'square', f, dur: 0.14, vol: 0.06, delay: i * 0.07, lp: 3000 })); },
    warning: (a) => { for (let i = 0; i < 4; i++) { a.tone({ type: 'square', f: 440, dur: 0.18, vol: 0.08, delay: i * 0.4, lp: 1600 }); a.tone({ type: 'square', f: 330, dur: 0.18, vol: 0.08, delay: i * 0.4 + 0.2, lp: 1600 }); } },
    bossdie: (a) => { a.noise({ f: 3000, f2: 60, dur: 1.6, vol: 0.3 }); a.tone({ type: 'sine', f: 120, f2: 30, dur: 1.4, vol: 0.25 }); },
    phase: (a) => { a.tone({ type: 'sawtooth', f: 80, f2: 400, dur: 0.6, vol: 0.12, lp: 1500 }); },
    od: (a) => { a.tone({ type: 'sawtooth', f: 110, f2: 880, dur: 0.5, vol: 0.12, lp: 2600 }); a.noise({ f: 5000, f2: 300, dur: 0.6, vol: 0.15 }); },
    charge: (a) => a.tone({ type: 'sawtooth', f: 90, f2: 300, dur: 0.6, vol: 0.06, lp: 900 }),
    beam: (a) => a.noise({ ft: 'bandpass', f: 1200, f2: 300, dur: 0.5, vol: 0.12, q: 3 }),
    stomp: (a) => { a.tone({ type: 'sine', f: 90, f2: 30, dur: 0.35, vol: 0.22 }); a.noise({ f: 600, dur: 0.25, vol: 0.12 }); },
    ok: (a) => { [784, 988, 1175, 1568].forEach((f, i) => a.tone({ type: 'triangle', f, dur: 0.2, vol: 0.09, delay: i * 0.06 })); },
    fail: (a) => { a.tone({ type: 'sawtooth', f: 400, f2: 90, dur: 0.45, vol: 0.09, lp: 1400 }); },
    buy: (a) => { a.tone({ type: 'square', f: 660, dur: 0.05, vol: 0.05, lp: 2500 }); a.tone({ type: 'square', f: 990, dur: 0.07, vol: 0.05, delay: 0.05, lp: 2500 }); },
    click: (a) => a.tone({ type: 'triangle', f: 700, f2: 500, dur: 0.04, vol: 0.04 }),
    win: (a) => { [523, 659, 784, 1046, 1318].forEach((f, i) => a.tone({ type: 'square', f, dur: 0.25, vol: 0.06, delay: i * 0.09, lp: 3500 })); },
    lose: (a) => { [392, 330, 262, 196].forEach((f, i) => a.tone({ type: 'sawtooth', f, dur: 0.3, vol: 0.06, delay: i * 0.15, lp: 1200 })); },
  };

  /* ---- generative synthwave loop ---- */
  const Music = (NR.Music = {
    timer: null, step: 0, nextT: 0, intensity: 0,
    // A minor -> F -> C -> G
    chords: [[57, 0, 3, 7], [53, 0, 4, 7], [48, 0, 4, 7], [55, 0, 4, 7]],
    start() {
      const ctx = A.ctx;
      if (!ctx || this.timer || !A.musicOn) return;
      this.nextT = ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.tick(), 30);
    },
    stop() { if (this.timer) clearInterval(this.timer); this.timer = null; },
    tick() {
      const ctx = A.ctx; if (!ctx) return;
      const bpm = this.intensity >= 2 ? 132 : this.intensity >= 1 ? 120 : 104;
      const s16 = 60 / bpm / 4;
      if (this.nextT < ctx.currentTime - 0.3) this.nextT = ctx.currentTime + 0.05; // tab was asleep
      while (this.nextT < ctx.currentTime + 0.15) {
        this.playStep(this.step, this.nextT, s16);
        this.nextT += s16;
        this.step = (this.step + 1) % 64;
      }
    },
    mtof: (m) => 440 * Math.pow(2, (m - 69) / 12),
    playStep(s, t, s16) {
      const ch = this.chords[Math.floor(s / 16)];
      const root = ch[0], third = ch[2];
      const dest = A.mus, I = this.intensity;
      // bass: 8ths with octave bounce
      if (s % 2 === 0) {
        const oct = (s % 4 === 2) ? 12 : 0;
        A.tone({ t, type: 'sawtooth', f: this.mtof(root - 24 + oct), dur: s16 * 1.8, vol: 0.16, lp: 520 + I * 250, q: 6, dest });
      }
      // arp
      const arp = [0, third, 7, 12, 7, third, 12, 19];
      const n = root + arp[s % 8] + (I >= 2 && s % 16 >= 8 ? 12 : 0);
      A.tone({ t, type: I >= 1 ? 'square' : 'triangle', f: this.mtof(n), dur: s16 * 0.9, vol: 0.035, lp: 2200, dest });
      // pad on chord change
      if (s % 16 === 0) {
        [0, third, 7].forEach((iv) => A.tone({ t, type: 'sawtooth', f: this.mtof(root + iv - 12), dur: s16 * 15, vol: 0.022, att: 0.4, lp: 900, dest }));
      }
      // drums
      if (s % 4 === 0) A.tone({ t, type: 'sine', f: 150, f2: 40, dur: 0.18, vol: 0.32, dest });
      if (s % 8 === 4) A.noise({ t, f: 3000, f2: 800, ft: 'bandpass', dur: 0.14, vol: 0.12 + I * 0.04, dest });
      if (I >= 1 && s % 2 === 1) A.noise({ t, ft: 'highpass', f: 7000, dur: 0.04, vol: 0.05, dest });
      if (I >= 2 && s % 16 === 14) A.noise({ t, f: 2000, f2: 200, dur: 0.2, vol: 0.1, dest });
    },
  });
})();
