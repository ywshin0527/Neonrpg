/* NEON RPG — game data & balance formulas */
(function () {
  'use strict';
  const NR = window.NR;
  const D = (NR.D = {});

  /* ---------------- Weapons ---------------- */
  D.WEAPONS = [
    { id: 'pulse', name: '펄스 블래스터', en: 'PULSE BLASTER', color: '#2ef2ff', dmg: 10, rate: 7, costBase: 40,
      unlockClear: 0, unlockCost: 0,
      desc: '빠르게 연사하는 기본 에너지탄.',
      perk: '+5강마다 탄환 +1 (최대 5발) · +15강부터 관통 1' },
    { id: 'scatter', name: '스캐터 샷', en: 'SCATTER SHOT', color: '#ffe23d', dmg: 9, rate: 2.2, pellets: 6, costBase: 70,
      unlockClear: 1, unlockCost: 900,
      desc: '넓게 퍼지는 근거리 산탄. 몰려드는 적에게 강력.',
      perk: '+5강마다 산탄 +2' },
    { id: 'swarm', name: '스웜 미사일', en: 'SWARM MISSILE', color: '#ff8a2e', dmg: 22, rate: 2.6, missiles: 2, costBase: 120,
      unlockClear: 3, unlockCost: 4200,
      desc: '가장 가까운 적을 끝까지 추적하는 유도 미사일.',
      perk: '+5강마다 미사일 +1' },
    { id: 'arc', name: '아크 코일', en: 'ARC COIL', color: '#b18cff', dmg: 26, rate: 3, chains: 3, costBase: 220,
      unlockClear: 5, unlockCost: 15000,
      desc: '적과 적 사이를 튀어 다니는 연쇄 번개. 조준이 필요 없다.',
      perk: '+5강마다 연쇄 +1' },
    { id: 'rail', name: '레일 랜스', en: 'RAIL LANCE', color: '#7cff6b', dmg: 140, rate: 1.1, costBase: 400,
      unlockClear: 7, unlockCost: 48000,
      desc: '모든 적을 꿰뚫는 초고속 레일탄.',
      perk: '+10강마다 레일 +1' },
    { id: 'nova', name: '노바 캐논', en: 'NOVA CANNON', color: '#ff3d7f', dmg: 95, rate: 1.4, radius: 95, costBase: 700,
      unlockClear: 10, unlockCost: 160000,
      desc: '착탄 시 대폭발을 일으키는 플라즈마 구체.',
      perk: '+5강마다 폭발 범위 +15%' },
  ];
  D.W = {};
  D.WEAPONS.forEach((w) => (D.W[w.id] = w));

  // enhancement (+N) curves
  D.plusMul = (p) => 1 + 0.15 * p + 0.012 * p * p;
  D.enhanceCost = (w, p) => Math.round(w.costBase * Math.pow(1.3, p));
  D.enhanceCores = (p) => (p < 9 ? 0 : Math.ceil((p - 8) * 1.5));
  D.baseRate = (p) => (p < 5 ? 1 : Math.max(0.12, 1 - (p - 4) * 0.06));
  D.enhanceRate = (p, fails) => Math.min(1, D.baseRate(p) + (fails || 0) * 0.04);
  D.downgradeOnFail = (p) => p >= 10;
  D.protectCores = (p) => Math.ceil(p / 2) + 2;
  D.plusTier = (p) => (p >= 30 ? 6 : p >= 25 ? 5 : p >= 20 ? 4 : p >= 15 ? 3 : p >= 10 ? 2 : p >= 5 ? 1 : 0);
  D.TIER_COLORS = ['#cfd8ff', '#6bff9a', '#4fb4ff', '#c27bff', '#ffa83d', '#ff4d6d', '#fff35c'];

  // relative "shots" multiplier for power estimates
  D.weaponMulti = (w, p) => {
    const b = Math.floor(p / 5);
    switch (w.id) {
      case 'pulse': return 1 + Math.min(b, 4);
      case 'scatter': return (w.pellets + 2 * b) * 0.6;
      case 'swarm': return w.missiles + b;
      case 'arc': { let s = 0, f = 1; for (let i = 0; i <= w.chains + b; i++) { s += f; f *= 0.85; } return s * 0.6; }
      case 'rail': return (1 + Math.floor(p / 10)) * 1.4;
      case 'nova': return 1.7 * (1 + 0.15 * b);
    }
    return 1;
  };
  D.weaponDps = (w, p, st) => w.dmg * D.plusMul(p) * w.rate * D.weaponMulti(w, p) * st.dmgMul * st.rateMul * (1 + st.crit * (st.critDmg - 1));

  /* ---------------- Permanent upgrades ---------------- */
  D.UPGRADES = [
    { id: 'dmg', name: '공격력', icon: '⚔', base: 60, growth: 1.17, max: 9999, eff: (l) => `피해 +${l * 8}%` },
    { id: 'rate', name: '공격 속도', icon: '»', base: 90, growth: 1.2, max: 100, eff: (l) => `연사 +${l * 4}%` },
    { id: 'hp', name: '최대 체력', icon: '♥', base: 50, growth: 1.16, max: 9999, eff: (l) => `체력 +${l * 25}` },
    { id: 'armor', name: '실드 장갑', icon: '⬡', base: 180, growth: 1.25, max: 40, eff: (l) => `받는 피해 -${(l * 1.5).toFixed(1)}%` },
    { id: 'regen', name: '나노 재생', icon: '✚', base: 120, growth: 1.22, max: 40, eff: (l) => `초당 ${(l * 0.25).toFixed(2)}% 회복` },
    { id: 'speed', name: '이동 속도', icon: '➤', base: 80, growth: 1.25, max: 30, eff: (l) => `속도 +${l * 3}%` },
    { id: 'crit', name: '치명타 확률', icon: '✸', base: 150, growth: 1.25, max: 50, eff: (l) => `확률 ${(5 + l * 1.5).toFixed(1)}%` },
    { id: 'critdmg', name: '치명타 피해', icon: '☄', base: 150, growth: 1.2, max: 9999, eff: (l) => `피해 ${150 + l * 10}%` },
    { id: 'magnet', name: '자석 범위', icon: '◎', base: 60, growth: 1.3, max: 25, eff: (l) => `흡수 범위 +${l * 15}` },
    { id: 'greed', name: '크레딧 획득', icon: '◆', base: 200, growth: 1.24, max: 9999, eff: (l) => `크레딧 +${l * 7}%` },
  ];
  D.UP = {};
  D.UPGRADES.forEach((u) => (D.UP[u.id] = u));
  D.upCost = (u, l) => Math.round(u.base * Math.pow(u.growth, l));

  D.xpNeed = (L) => Math.round(18 * Math.pow(1.2, L - 1) + L * 6);

  D.calcStats = (s) => {
    const u = s.upgrades, L = s.level;
    return {
      maxHp: 100 + 25 * u.hp + 6 * (L - 1),
      dmgMul: (1 + 0.08 * u.dmg) * (1 + 0.03 * (L - 1)),
      rateMul: 1 + 0.04 * u.rate,
      speed: 250 * (1 + 0.03 * u.speed),
      crit: Math.min(0.8, 0.05 + 0.015 * u.crit),
      critDmg: 1.5 + 0.1 * u.critdmg,
      magnet: 100 + 15 * u.magnet,
      greed: 1 + 0.07 * u.greed,
      regen: 0.0025 * u.regen,
      armor: Math.min(0.6, 0.015 * u.armor),
    };
  };
  D.power = (s) => {
    const st = D.calcStats(s);
    const w = D.W[s.equipped];
    const dps = D.weaponDps(w, s.weapons[s.equipped].plus, st);
    const ehp = st.maxHp / (1 - st.armor) * (1 + st.regen * 20);
    return Math.round(dps + ehp * 0.4);
  };
  D.recPower = (n) => Math.round(105 * Math.pow(1.215, n - 1));

  /* ---------------- Stages ---------------- */
  D.stage = (n) => ({
    hp: Math.pow(1.21, n - 1),
    dmg: Math.pow(1.1, n - 1),
    credits: Math.pow(1.19, n - 1),
    xp: Math.pow(1.15, n - 1),
    goal: Math.min(110, 36 + n * 4),
    tier: Math.floor((n - 1) / 5),
  });
  D.ZONES = [
    { name: '신시티 하층부', grid: '#7a3cff', grid2: '#2ef2ff', bg: '#07021a' },
    { name: '크롬 하이웨이', grid: '#ff3df0', grid2: '#ffe23d', bg: '#140316' },
    { name: '보이드 섹터', grid: '#3c7aff', grid2: '#b18cff', bg: '#020818' },
    { name: '솔라 팩토리', grid: '#ff7a2e', grid2: '#ff3d7f', bg: '#170608' },
    { name: '오버마인드 코어', grid: '#ff2e5b', grid2: '#2ef2ff', bg: '#12020a' },
  ];
  D.zone = (n) => D.ZONES[Math.floor((n - 1) / 5) % D.ZONES.length];

  /* ---------------- Enemies ---------------- */
  D.ENEMIES = {
    drone:    { name: '드론',     hp: 20,  speed: 112, dmg: 10, r: 13, credits: 3,  xp: 2, color: '#ff3df0', from: 1, w: 10 },
    dart:     { name: '다트',     hp: 14,  speed: 80,  dmg: 12, r: 11, credits: 3,  xp: 2, color: '#ffe23d', from: 1, w: 5 },
    shooter:  { name: '슈터',     hp: 28,  speed: 92,  dmg: 9,  r: 14, credits: 5,  xp: 3, color: '#ff8a2e', from: 2, w: 5 },
    splitter: { name: '스플리터', hp: 40,  speed: 84,  dmg: 12, r: 17, credits: 5,  xp: 3, color: '#7cff6b', from: 3, w: 4 },
    mini:     { name: '미니',     hp: 10,  speed: 150, dmg: 7,  r: 8,  credits: 1,  xp: 1, color: '#7cff6b', from: 999, w: 0 },
    tank:     { name: '탱크',     hp: 130, speed: 55,  dmg: 20, r: 24, credits: 12, xp: 6, color: '#3c8bff', from: 4, w: 3 },
    bomber:   { name: '봄버',     hp: 24,  speed: 158, dmg: 30, r: 12, credits: 5,  xp: 3, color: '#ff2e5b', from: 6, w: 3 },
  };

  /* ---------------- Bosses ---------------- */
  D.BOSSES = [
    { id: 'hex',      name: '헥스 워든',     en: 'HEX WARDEN',     color: '#ff3df0', hp: 1600, r: 56 },
    { id: 'serpent',  name: '프리즘 서펜트', en: 'PRISM SERPENT',  color: '#7cff6b', hp: 1900, r: 28 },
    { id: 'reactor',  name: '보이드 리액터', en: 'VOID REACTOR',   color: '#b18cff', hp: 2300, r: 60 },
    { id: 'titan',    name: '크롬 타이탄',   en: 'CHROME TITAN',   color: '#ffb02e', hp: 2700, r: 50 },
    { id: 'overmind', name: '오버마인드',    en: 'OVERMIND',       color: '#ff2e5b', hp: 3300, r: 52 },
  ];
  D.bossFor = (n) => D.BOSSES[(n - 1) % D.BOSSES.length];
})();
