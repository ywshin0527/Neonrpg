/* NEON RPG — persistence */
(function () {
  'use strict';
  const NR = window.NR, D = NR.D;

  function fresh() {
    const weapons = {};
    D.WEAPONS.forEach((w) => (weapons[w.id] = { owned: w.id === 'pulse', plus: 0, fails: 0, best: 0 }));
    const upgrades = {};
    D.UPGRADES.forEach((u) => (upgrades[u.id] = 0));
    return {
      v: 1, credits: 0, cores: 0, level: 1, xp: 0, cleared: 0, lastStage: 1, equipped: 'pulse',
      weapons, upgrades,
      stats: { kills: 0, bossKills: 0, time: 0, deaths: 0, tries: 0, success: 0, earned: 0 },
      settings: { sfx: true, music: true, autoFire: true, dmgText: true, shake: true, autoRepeat: false },
    };
  }
  function merge(base, src) {
    if (!src || typeof src !== 'object') return base;
    for (const k in base) {
      if (!(k in src)) continue;
      const b = base[k], s = src[k];
      if (b && typeof b === 'object' && !Array.isArray(b)) base[k] = merge(b, s);
      else if (typeof s === typeof b) base[k] = s;
    }
    return base;
  }

  NR.Save = {
    KEY: 'neonrpg.save.v1',
    data: null,
    load() {
      let raw = null;
      try { raw = localStorage.getItem(this.KEY); } catch (e) { /* storage blocked */ }
      let parsed = null;
      try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
      this.data = merge(fresh(), parsed);
      return this.data;
    },
    save() {
      try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
    },
    reset() {
      this.data = fresh();
      this.save();
    },
  };
})();
