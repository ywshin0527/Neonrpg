/* 네온 RPG — 게임 본체 */
(function () {
  'use strict';
  const G = window.G, T = THREE, W = G.W, FX = G.FX;
  const $ = (s) => document.querySelector(s);
  const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('touch');
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  /* ================= 숫자 표기 ================= */
  function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return n.toLocaleString('ko-KR');
    const u = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
    for (const [v, s] of u) if (n >= v) { const a = n / v; return (a >= 100 ? Math.floor(a) : a.toFixed(1).replace(/\.0$/, '')) + s; }
    return '' + n;
  }

  /* ================= 사운드 ================= */
  const SND = {
    ctx: null, on: true,
    init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = 0.35; this.master.connect(this.ctx.destination); } catch (e) { this.ctx = null; } },
    tone(f, d, type, vol, slide, delay) {
      if (!this.ctx || !this.on) return;
      const t = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
      g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.02);
    },
    noise(d, vol, f) {
      if (!this.ctx || !this.on) return;
      const t = this.ctx.currentTime, n = Math.floor(this.ctx.sampleRate * d);
      const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), a = b.getChannelData(0);
      for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
      fl.type = 'lowpass'; fl.frequency.value = f || 1800;
      s.buffer = b; g.gain.value = vol || 0.3; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t);
    },
    play(k) {
      switch (k) {
        case 'swing': this.noise(0.12, 0.18, 3000); break;
        case 'hit': this.tone(180, 0.08, 'square', 0.2, 0.5); this.noise(0.06, 0.2, 1500); break;
        case 'crit': this.tone(520, 0.12, 'square', 0.22, 0.4); this.noise(0.1, 0.3, 2500); break;
        case 'shoot': this.tone(900, 0.1, 'triangle', 0.15, 0.4); break;
        case 'magic': this.tone(400, 0.25, 'sine', 0.2, 2.5); break;
        case 'boom': this.noise(0.5, 0.5, 600); this.tone(90, 0.4, 'sine', 0.4, 0.4); break;
        case 'hurt': this.tone(140, 0.15, 'sawtooth', 0.2, 0.6); break;
        case 'coin': this.tone(1300, 0.06, 'square', 0.1); this.tone(1750, 0.1, 'square', 0.1, 1, 0.06); break;
        case 'level': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.25, 1, i * 0.09)); break;
        case 'job': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.25, 1, i * 0.08)); break;
        case 'ok': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.18, 'square', 0.18, 1, i * 0.07)); break;
        case 'fail': this.tone(300, 0.35, 'sawtooth', 0.22, 0.5); break;
        case 'break': this.noise(0.7, 0.5, 900); this.tone(200, 0.6, 'sawtooth', 0.3, 0.2); break;
        case 'die': this.tone(300, 0.25, 'square', 0.15, 0.3); break;
        case 'roar': this.noise(1.5, 0.5, 380); this.tone(78, 1.4, 'sawtooth', 0.32, 0.45); this.tone(58, 1.6, 'square', 0.18, 0.6, 0.1); this.tone(150, 0.9, 'sawtooth', 0.12, 0.4, 0.05); break;
        case 'boss': [110, 104, 98].forEach((f, i) => this.tone(f, 0.5, 'sawtooth', 0.3, 1, i * 0.35)); break;
        case 'jump': this.tone(300, 0.12, 'sine', 0.15, 2); break;
        case 'dash': this.noise(0.18, 0.2, 2200); break;
        case 'buy': this.tone(880, 0.08, 'square', 0.12); this.tone(1100, 0.08, 'square', 0.12, 1, 0.07); break;
        case 'warp': this.tone(300, 0.6, 'sine', 0.25, 4); break;
      }
    },
  };

  /* ================= 데이터 ================= */
  const JOBS = {
    novice: { n: '초보자', t: 0, wpn: 'stick', hat: 'bandana', hc: 0xe74c3c, shirt: 0x5b8cff, pants: 0x3b3f6b, atk: 1, hp: 1, mp: 1, basic: 'melee', rng: 2.7, cd: 0.5, sk: ['stone'] },
    warrior: { n: '전사', t: 1, wpn: 'sword', hat: 'helmet', shirt: 0xb03a2e, pants: 0x4a3328, atk: 1.25, hp: 1.45, mp: 0.8, basic: 'melee', rng: 3.4, cd: 0.45, sk: ['spin', 'charge', 'quake'], d: '튼튼한 몸빵! 검으로 몬스터를 썰어 버린다.', ic: '⚔️' },
    archer: { n: '궁수', t: 1, wpn: 'bow', hat: 'hood', hc: 0x2e7d4f, shirt: 0x3f9a55, pants: 0x4a3a26, atk: 1.2, hp: 1.05, mp: 1, basic: 'arrow', rng: 26, cd: 0.5, sk: ['multi', 'backstep', 'rain'], d: '멀리서 뿅뿅! 안 맞고 때리는 게 최고.', ic: '🏹' },
    mage: { n: '마법사', t: 1, wpn: 'staff', hat: 'wizard', hc: 0x3b2d8f, shirt: 0x4b3ab0, pants: 0x2a2250, atk: 1.4, hp: 0.9, mp: 1.5, basic: 'bolt', rng: 24, cd: 0.55, sk: ['fireball', 'blink', 'meteor'], d: '한 방이 쎄다! 대신 몸은 종이 인형.', ic: '🔮' },
    berserker: { n: '버서커', t: 2, from: 'warrior', cape: 0x7a0d0d, atk: 1.65, hp: 1.6, mp: 0.8, ls: 0.06, sk: ['spin', 'charge', 'quake', 'storm'], d: '때릴수록 피가 찬다. 광기의 회전!', ic: '🩸' },
    paladin: { n: '팔라딘', t: 2, from: 'warrior', cape: 0xf0e6c0, hc: 0xffd23f, atk: 1.4, hp: 2.1, mp: 1, dr: 0.18, sk: ['spin', 'charge', 'quake', 'judge'], d: '받는 피해 감소! 신성한 빛으로 심판.', ic: '🛡️' },
    ranger: { n: '레인저', t: 2, from: 'archer', cape: 0x1f5f33, atk: 1.55, hp: 1.25, mp: 1.1, aspd: 0.7, sk: ['multi', 'backstep', 'rain', 'gale'], d: '공격 속도 UP! 화살 폭풍을 부른다.', ic: '🌪️' },
    sniper: { n: '스나이퍼', t: 2, from: 'archer', cape: 0x333344, atk: 1.7, hp: 1.1, mp: 1.1, crit: 0.2, sk: ['multi', 'backstep', 'rain', 'head'], d: '치명타 확률 UP! 한 발 한 발이 아프다.', ic: '🎯' },
    archmage: { n: '아크메이지', t: 2, from: 'mage', cape: 0x2a1a6b, atk: 1.8, hp: 1.05, mp: 1.8, sk: ['fireball', 'blink', 'meteor', 'chain'], d: '번개가 몬스터 사이를 튕겨 다닌다.', ic: '⚡' },
    elementalist: { n: '정령술사', t: 2, from: 'mage', cape: 0x1a6b8a, atk: 1.7, hp: 1.15, mp: 2, sk: ['fireball', 'blink', 'meteor', 'blizzard'], d: '눈보라로 넓은 범위를 얼려 버린다.', ic: '❄️' },
  };
  for (const k in JOBS) { const j = JOBS[k]; if (j.from) { const f = JOBS[j.from]; for (const p of ['wpn', 'hat', 'hc', 'shirt', 'pants', 'basic', 'rng', 'cd']) if (j[p] == null) j[p] = f[p]; } }
  const WNAME = { stick: '나무 막대기', sword: '고기 써는 검', bow: '고무줄 활', staff: '빗자루 지팡이' };
  const ANAME = '할머니표 조끼';

  const SK = {
    stone: { n: '돌 던지기', ic: '🪨', mp: 5, cd: 2.5 },
    spin: { n: '회전베기', ic: '🌀', mp: 12, cd: 4 },
    charge: { n: '돌진', ic: '💨', mp: 10, cd: 6 },
    quake: { n: '대지 강타', ic: '💥', mp: 24, cd: 10 },
    multi: { n: '멀티샷', ic: '🎯', mp: 10, cd: 3.5 },
    backstep: { n: '백스텝', ic: '🦘', mp: 6, cd: 5 },
    rain: { n: '화살비', ic: '🌧️', mp: 24, cd: 10 },
    fireball: { n: '파이어볼', ic: '🔥', mp: 12, cd: 3 },
    blink: { n: '블링크', ic: '✨', mp: 10, cd: 6 },
    meteor: { n: '메테오', ic: '☄️', mp: 34, cd: 12 },
    storm: { n: '블러드 스톰', ic: '🩸', mp: 40, cd: 14 },
    judge: { n: '성스러운 심판', ic: '🌟', mp: 40, cd: 14 },
    gale: { n: '폭풍 화살', ic: '🌪️', mp: 35, cd: 12 },
    head: { n: '헤드샷', ic: '🎯', mp: 30, cd: 9 },
    chain: { n: '체인 라이트닝', ic: '⚡', mp: 34, cd: 9 },
    blizzard: { n: '블리자드', ic: '❄️', mp: 44, cd: 15 },
  };
  const SKEYS = ['KeyQ', 'KeyE', 'KeyR', 'KeyF'], SKL = ['Q', 'E', 'R', 'F'];

  const MON = {
    slime: { n: '출근하기 싫은 슬라임', hp: 1, dmg: 0.9, spd: 2.6, r: 0.9, rng: 1.8, say: ['출근 싫어…', '말랑말랑!', '월급 루팡 중'] },
    rabbit: { n: '성질 급한 뿔토끼', hp: 0.8, dmg: 1, spd: 4.6, r: 0.7, rng: 1.7, say: ['빨리빨리!', '뿔 맛 좀 봐라!'] },
    boar: { n: '다이어트 실패한 멧돼지', hp: 1.6, dmg: 1.2, spd: 3.6, r: 1.1, rng: 2.1, say: ['치킨 먹고 싶다', '다이어트는 내일부터'] },
    mushroom: { n: '양말 잃어버린 버섯', hp: 1.1, dmg: 1, spd: 2.4, r: 0.8, rng: 1.8, say: ['내 양말 봤어?', '한 짝만 남았어…'] },
    wolf: { n: '월요병 늑대', hp: 1, dmg: 1.15, spd: 5, r: 1, rng: 2.1, say: ['아우우~ 월요일!', '주말 돌려줘!'] },
    goblin: { n: '숙제 안 한 고블린', hp: 1.2, dmg: 1.1, spd: 3.4, r: 0.8, rng: 2, say: ['강아지가 숙제 먹음', '선생님 몰래!'] },
    scorpion: { n: '모래 씹은 전갈', hp: 1.2, dmg: 1.15, spd: 3.4, r: 1.1, rng: 2.4, say: ['퉤퉤! 모래!', '지글지글'] },
    skeleton: { n: '라면 끓이는 해골', hp: 1.1, dmg: 1.2, spd: 3.2, r: 0.8, rng: 2.3, say: ['물 550ml!', '면 불었잖아!'] },
    golem: { n: '졸린 모래 골렘', hp: 2.4, dmg: 1.5, spd: 2, r: 1.5, rng: 3, say: ['5분만 더…', '쿨쿨…'] },
    snowman: { n: '감기 걸린 눈사람', hp: 1.2, dmg: 1.1, spd: 2.4, r: 1, rng: 13, ranged: 0xffffff, say: ['에취!', '콧물이 얼었어'] },
    yeti: { n: '수족냉증 예티', hp: 2.2, dmg: 1.4, spd: 3.6, r: 1.3, rng: 2.8, say: ['손 시려!', '핫팩 내놔!'] },
    icespirit: { n: '와이파이 끊긴 얼음 정령', hp: 1, dmg: 1.2, spd: 3, r: 0.9, rng: 15, ranged: 0x7fe0ff, say: ['신호 없음…', '비번 뭐야?'] },
  };
  const BOSS = {
    kingslime: { n: '맹독의 폭군 킹슬라임', ep: '모든 것을 녹이는 독의 왕', rage: '전부… 녹여 버리겠다!!', lv: 14, r: 3.4, spd: 3.4, pats: ['jump', 'circles', 'summon', 'ring'], minion: 'slime', say: ['내 왕국에 발을 들였구나…', '녹아내려라!', '독의 맛을 보여 주마!'] },
    treant: { n: '저주받은 고목 정령', ep: '천 년의 원한을 품은 숲의 분노', rage: '숲이… 너를 삼킨다!!', lv: 26, r: 2.8, spd: 2.6, pats: ['slam', 'circles', 'ring', 'summon'], minion: 'mushroom', say: ['뿌리째 뽑아 주마…', '이 숲에서 살아 나간 자는 없다!', '썩어 없어져라!'] },
    pharaoh: { n: '불멸왕 파라오', ep: '모래 무덤에서 깨어난 저주의 왕', rage: '영원한 저주를 받아라!!', lv: 36, r: 2.8, spd: 3.2, pats: ['charge', 'ring', 'circles', 'slam'], say: ['감히 내 잠을 깨우다니…', '모래가 너를 묻으리라!', '무릎을 꿇어라!'] },
    dragon: { n: '종말의 서리룡', ep: '세상을 얼려 버릴 하얀 재앙', rage: '모든 것을… 얼음 속에 가두리라!!', lv: 48, r: 4.2, spd: 4, pats: ['breath', 'circles', 'ring', 'charge'], say: ['하찮은 것… 얼어붙어라!', '이 설원은 나의 왕좌다!', '크아아아!!'] },
  };

  const QUESTS = [
    { t: 'kill', kind: 'slime', n: 5, title: '슬라임 퇴근시키기', d: '마을 남쪽(햇살 초원)의 출근하기 싫은 슬라임 5마리를 잡아라.', g: 300 },
    { t: 'pet', n: 1, title: '첫 번째 친구', d: '마을 광장의 펫 조련사에게서 펫 알을 깨라. 펫은 옆에서 같이 싸워 준다!', g: 200 },
    { t: 'lv', n: 10, title: '전직의 자격', d: '레벨 10을 달성하라. 노가다는 배신하지 않는다!', g: 300 },
    { t: 'find', n: 1, title: '숨겨진 전직 교관', d: '전사·궁수·마법 교관 세 명이 초원 곳곳에 숨어 산대. 원하는 직업의 교관을 찾아라! 가까이 가면 그 직업 색의 불기둥이 보인다. 화살표가 대략적인 방향을 알려 준다.', g: 500 },
    { t: 'job', n: 1, title: '첫 번째 전직', d: '원하는 직업의 교관에게 1차 전직을 받아라. (전사: 설원 쪽 바위 언덕 / 궁수: 숲 가장자리 / 마법사: 남쪽 호숫가)', g: 300, scroll: 1 },
    { t: 'mount', n: 1, title: '히힝! 탈것 구하기', d: '마을 광장의 마구간지기에게서 탈것을 구하라. V 키(모바일: 탈것 버튼)로 탄다!', g: 800 },
    { t: 'enh', n: 5, title: '네온 대장간', d: '대장장이에게 무기를 +5까지 강화하라.', g: 500 },
    { t: 'boss', kind: 'kingslime', n: 1, title: '맹독의 폭군', d: '햇살 초원 끝 제단의 맹독의 폭군 킹슬라임을 쓰러뜨려라.', g: 1500, scroll: 1 },
    { t: 'biome', b: 1, n: 20, title: '버섯 숲 정리', d: '동쪽 버섯 숲의 몬스터 20마리를 잡아라.', g: 2500 },
    { t: 'boss', kind: 'treant', n: 1, title: '저주받은 숲', d: '버섯 숲 끝 제단의 저주받은 고목 정령을 쓰러뜨려라.', g: 6000, scroll: 2 },
    { t: 'biome', b: 2, n: 25, title: '사막의 모래 털기', d: '북쪽 모래 사막의 몬스터 25마리를 잡아라.', g: 9000 },
    { t: 'boss', kind: 'pharaoh', n: 1, title: '모래 무덤의 왕', d: '모래 사막 끝 제단에서 깨어난 불멸왕 파라오를 쓰러뜨려라.', g: 20000, scroll: 2 },
    { t: 'job', n: 2, title: '두 번째 전직', d: '레벨 30을 넘기고 자기 직업 교관(스승)에게서 2차 전직하라.', g: 15000, scroll: 1 },
    { t: 'biome', b: 3, n: 30, title: '얼음 설원 탐험', d: '서쪽 얼음 설원의 몬스터 30마리를 잡아라.', g: 40000 },
    { t: 'boss', kind: 'dragon', n: 1, title: '하얀 재앙', d: '얼음 설원 끝 제단의 종말의 서리룡을 쓰러뜨려라!', g: 100000, scroll: 3 },
  ];
  function questDef(i) {
    if (i < QUESTS.length) return QUESTS[i];
    const k = i - QUESTS.length + 1;
    return { t: 'any', n: 50, title: '무한 노가다 ' + k + '단계', d: '아무 몬스터나 50마리 잡기. 노가다는 끝나지 않는다…', g: Math.round(5000 * Math.pow(1.3, k)), scroll: 1 };
  }

  /* ================= 수치 ================= */
  const monHp = (lv) => 30 * Math.pow(1.12, lv - 1);
  const monDmg = (lv) => 6 * Math.pow(1.095, lv - 1);
  const xpNeed = (lv) => Math.round(40 * Math.pow(lv, 1.65));
  const xpGain = (lv) => Math.round(6 * Math.pow(lv, 1.25));
  const goldGain = (lv) => Math.round(5 * Math.pow(1.12, lv - 1));
  const wMul = (p) => 1 + 0.15 * p + 0.012 * p * p;
  const RATE = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3, 0.27, 0.24, 0.21, 0.18, 0.15, 0.12, 0.1, 0.08, 0.07, 0.06, 0.05];
  const enhRate = (p) => RATE[Math.min(p, RATE.length - 1)];
  const enhCost = (p, armor) => Math.round(50 * Math.pow(1.35, p) * (armor ? 0.8 : 1));
  const MAXP = 30;
  const potPrice = () => 10 + S.lv * 4;
  const mpPotPrice = () => 8 + S.lv * 3;
  const scrollPrice = () => 800 + S.lv * 150;

  /* ================= 저장 ================= */
  const KEY = 'neonrpg3d.v1';
  const DEF = { lv: 1, xp: 0, gold: 0, job: 'novice', wp: 0, ap: 0, wbest: 0, hpPot: 5, mpPot: 3, scroll: 0, quest: 0, qprog: 0, kills: 0, deaths: 0, sound: true, bossKills: {}, pets: {}, pet: null, mounts: [], mount: null, gfx: null, foundJob: false, found: {} };
  let S = Object.assign({}, DEF);
  let hasSave = false;
  try { const raw = localStorage.getItem(KEY); if (raw) { S = Object.assign({}, DEF, JSON.parse(raw)); hasSave = true; } } catch (e) { /* 저장 불가 */ }
  function normS() {
    S.bossKills = Object.assign({}, S.bossKills); S.pets = Object.assign({}, S.pets); S.mounts = (S.mounts || []).slice();
    if (S.pet && !G.PET[S.pet]) S.pet = null;
    if (S.mount && !G.MOUNT[S.mount]) S.mount = null;
    if (!S.gfx) S.gfx = isTouch ? 'low' : 'high';
    S.found = Object.assign({}, S.found);
    // 예전 저장(전직관 1명 시절): 그 자리는 이제 궁수 교관 자리
    if (S.foundJob && !Object.keys(S.found).length) S.found.archer = true;
  }
  normS();
  if (!JOBS[S.job]) S.job = 'novice';
  const petStars = (id) => Math.min(5, S.pets[id] || 0);
  function pb(k) {
    const p = S.pet && G.PET[S.pet];
    if (!p) return 0;
    return (p.b[k] || 0) * (1 + 0.25 * (petStars(S.pet) - 1));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }
  const J = () => JOBS[S.job];
  const maxHp = () => Math.round((100 + 22 * (S.lv - 1)) * J().hp * (1 + 0.08 * S.ap) * (1 + pb('hp')));
  const maxMp = () => Math.round((50 + 6 * (S.lv - 1)) * J().mp);
  const atk = () => (12 + 3.2 * (S.lv - 1)) * J().atk * wMul(S.wp) * (1 + pb('atk'));

  /* ================= 렌더러 & 씬 ================= */
  const canvas = $('#c');
  const L = T.TSL;
  let renderer;
  try {
    // WebGPU 렌더러: WebGPU가 없으면 Three.js가 알아서 WebGL2 백엔드로 바꿔 그린다 (?gl 로 강제 가능)
    renderer = new T.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: /[?&]gl\b/.test(location.search) });
  } catch (e) {
    $('#load').textContent = '이 기기에서는 3D를 쓸 수 없어요 😢';
    return;
  }
  // GPU 장치를 잃으면(드라이버 문제 등) 저장하고 WebGL2 모드로 다시 연다
  renderer.onDeviceLost = function () {
    try { save(); } catch (e) { /* 무시 */ }
    if (!/[?&]gl\b/.test(location.search)) location.search = (location.search ? location.search + '&' : '?') + 'gl';
  };
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const FOGC = G.C(0xd8ecff);
  scene.fog = new T.Fog(FOGC, 90, 330);
  scene.background = FOGC;
  const camera = new T.PerspectiveCamera(55, 1, 0.3, 1600);
  const hemi = new T.HemisphereLight(0xcfe8ff, 0x7a6a48, 0.55 * Math.PI);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff0d8, 1.25 * Math.PI);
  sun.castShadow = true;
  const SH = isTouch ? 1024 : 2048;
  sun.shadow.mapSize.set(SH, SH);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -45; sc.right = sc.top = 45; sc.near = 10; sc.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);

  FX.init(scene);
  G.buildSky(scene);
  G.buildTerrain(scene);
  G.buildNature(scene);
  G.buildTown(scene);
  G.buildAltars(scene);

  /* ---- 물결 노멀맵 ---- */
  let waterTex = null;
  (function () {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), id = g.createImageData(N, N), TAU = Math.PI * 2;
    const h = (x, y) => Math.sin((x / N) * TAU * 4 + Math.sin((y / N) * TAU * 3) * 1.5) * 0.5 + Math.sin((y / N) * TAU * 5 + Math.cos((x / N) * TAU * 2) * 2) * 0.5 + Math.sin(((x + y) / N) * TAU * 7) * 0.25 + Math.sin(((x - y) / N) * TAU * 9) * 0.15;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let nx = -(h(x + 1, y) - h(x - 1, y)) * 3, ny = -(h(x, y + 1) - h(x, y - 1)) * 3, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const k = (y * N + x) * 4;
      id.data[k] = (nx * 0.5 + 0.5) * 255; id.data[k + 1] = (ny * 0.5 + 0.5) * 255; id.data[k + 2] = (nz * 0.5 + 0.5) * 255; id.data[k + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    waterTex = new T.CanvasTexture(c);
    waterTex.colorSpace = T.NoColorSpace;
    waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
    waterTex.repeat.set(70, 70);
    if (G.waterMesh) G.waterMesh.material = new T.MeshPhongMaterial({ color: G.C(0x2f9be0), specular: G.C(0xffffff), shininess: 140, normalMap: waterTex, normalScale: new T.Vector2(0.55, 0.55), transparent: true, opacity: 0.8 });
  })();

  /* ---- 풀과 나무 흔들림 ---- */
  // TSL 정점 셰이더: 인스턴스 위치마다 위상이 다른 바람
  const windU = L.uniform(0);
  if (G.natureMat) {
    const pl = L.positionLocal; // 인스턴스 변환이 이미 적용된 위치
    const wph = pl.x.mul(0.21).add(pl.z.mul(0.17));
    const wy = L.max(L.positionGeometry.y, 0);
    const wa = L.select(wy.lessThan(1), 0.22, 0.012).mul(wy).mul(wy);
    G.natureMat.positionNode = pl.add(L.vec3(L.sin(windU.mul(1.6).add(wph)).mul(wa), 0, L.cos(windU.mul(1.3).add(wph)).mul(wa).mul(0.6)));
  }

  /* ---- 지역별 분위기 입자 (GPU 구동) ----
     입자 위치를 CPU에서 매 프레임 옮기지 않고, 인스턴스 번호 + 시간으로 정점 셰이더(TSL)에서 바로 계산한다.
     그래서 수천 개를 뿌려도 CPU 부담이 거의 없다. */
  const ambT = L.uniform(0), ambC = L.uniform(new T.Vector3());
  const AMB = [
    { c: 0xfff3a0, n: 320, size: 0.3, add: true, mode: 'pollen', glow: 1.4 },
    { c: 0xb8ff6b, n: 420, size: 0.5, add: true, mode: 'firefly', glow: 3.2 },
    { c: 0xe8cf9a, n: 1400, size: 0.26, add: false, mode: 'dust', glow: 1 },
    { c: 0xffffff, n: 3200, size: 0.3, add: false, mode: 'snow', glow: 1.05 },
  ].map((a, si) => {
    const id = L.float(L.instanceIndex);
    const r1 = L.hash(id.add(si * 7919 + 1)), r2 = L.hash(id.add(si * 7919 + 2.5e4)), r3 = L.hash(id.add(si * 7919 + 5.1e4)), r4 = L.hash(id.add(si * 7919 + 7.7e4));
    const ph = r4.mul(100), t = ambT;
    let x, y, z, blink = L.float(1);
    if (a.mode === 'snow') {
      x = r1.mul(70).add(L.sin(t.mul(0.9).add(ph)).mul(0.8)).add(t.mul(0.3));
      z = r2.mul(70).add(L.cos(t.mul(0.7).add(ph)).mul(0.6));
      y = ambC.y.sub(4).add(L.mod(r3.mul(24).sub(t.mul(r4.mul(1.2).add(1.6))), 24));
    } else if (a.mode === 'dust') {
      x = r1.mul(70).add(t.mul(r4.mul(3).add(5)));
      z = r2.mul(70).add(L.sin(t.mul(0.5).add(ph)).mul(1.5));
      y = ambC.y.add(0.3).add(r3.mul(7)).add(L.sin(t.mul(2).add(ph)).mul(0.3));
    } else if (a.mode === 'firefly') {
      x = r1.mul(70).add(L.sin(t.mul(0.7).add(ph)).mul(1.6));
      z = r2.mul(70).add(L.sin(t.mul(0.5).add(ph).add(1)).mul(1.6));
      y = ambC.y.add(0.5).add(r3.mul(3.5)).add(L.cos(t.mul(0.9).add(ph)).mul(0.5));
      blink = L.sin(t.mul(r4.mul(2).add(2)).add(ph)).mul(0.5).add(0.5).pow(2);
    } else {
      x = r1.mul(70).add(t.mul(0.4)).add(L.sin(t.mul(0.4).add(ph)).mul(1.2));
      z = r2.mul(70).add(L.cos(t.mul(0.3).add(ph)).mul(1.2));
      y = ambC.y.add(0.5).add(r3.mul(6)).add(L.sin(t.add(ph)).mul(0.3));
    }
    // 플레이어 주변 70x70 칸 안에서 무한히 감싸기
    const wrap = (v, c) => L.mod(v.sub(c).add(35), 70).sub(35).add(c);
    const w = L.uniform(0);
    const mat = new T.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: a.add ? T.AdditiveBlending : T.NormalBlending });
    const tex = L.texture(G.glowTex());
    mat.positionNode = L.vec3(wrap(x, ambC.x), y, wrap(z, ambC.z));
    mat.colorNode = L.color(G.C(a.c)).mul(a.glow);
    mat.opacityNode = tex.a.mul(w).mul(blink);
    mat.scaleNode = L.float(a.size * 0.6).mul(r3.mul(0.6).add(0.7));
    const pts = new T.Sprite(mat);
    pts.count = a.n; pts.frustumCulled = false; pts.visible = false;
    scene.add(pts);
    return Object.assign(a, { mat, pts, w: 0, wU: w });
  });
  const FOGS = [G.C(0xd8ecff), G.C(0xc4e4cf), G.C(0xf3e2bf), G.C(0xe4eefc)];
  const fogTmp = new T.Color();
  function updateAmbient(dt, cx, cz) {
    const bw = G.biomeW(cx, cz), d = Math.hypot(cx, cz);
    const townK = 1 - G.smooth(W.TOWN_R, W.TOWN_R + 40, d);
    fogTmp.setRGB(0, 0, 0);
    FOGS.forEach((c, i) => { const w = i === 0 ? bw[i] * (1 - townK) + townK : bw[i] * (1 - townK); fogTmp.r += c.r * w; fogTmp.g += c.g * w; fogTmp.b += c.b * w; });
    scene.fog.color.lerp(fogTmp, Math.min(1, dt * 1.5));
    scene.background = scene.fog.color;
    if (G.skyHor) G.skyHor.copy(scene.fog.color);
    ambT.value = time;
    ambC.value.set(cx, G.groundAt(cx, cz), cz);
    AMB.forEach((a, i) => {
      const target = (i === 0 ? bw[0] * 0.9 + townK * 0.4 : bw[i] * (1 - townK)) * (i === 1 ? 1 : 0.85);
      a.w += (target - a.w) * Math.min(1, dt * 1.2);
      a.wU.value = a.w;
      a.pts.visible = a.w > 0.03;
    });
  }

  /* ---- 숨겨진 전직 교관 3명의 은신처 ----
     전사 교관은 설원 쪽 바위 언덕, 궁수 교관은 버섯 숲 가장자리, 마법 교관은 남쪽 끝 호숫가에 숨어 있다. */
  function findSpot(a0, a1, d0, d1, fb) {
    for (let d = d0; d < d1; d += 6) for (let a = a0; a < a1; a += 0.04) {
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = G.groundAt(x, z);
      if (h < W.WATER + 1.2) continue;
      if (G.BOSS_SPOTS.some((b) => Math.hypot(b.x - x, b.z - z) < 50)) continue;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) { const b = (k / 8) * 6.283; if (Math.abs(G.groundAt(x + Math.cos(b) * 7, z + Math.sin(b) * 7) - h) > 2.2) ok = false; }
      if (ok) return { x, z, y: h };
    }
    return { x: fb[0], z: fb[1], y: G.groundAt(fb[0], fb[1]) };
  }
  const MASTERS = [
    { job: 'warrior', id: 'mw', n: '강철주먹 바위 사범', short: '전사 교관', ic: '⚔️', col: 0xff5a3d, quote: '"근육은 거짓말을 하지 않는다."', where: '초원 서쪽, 설원으로 가는 바위 언덕',
      spot: findSpot(2.15, 2.55, 150, 225, [-110, 120]),
      o: { skin: 0xc98e64, shirt: 0x7a1e1e, pants: 0x2a2a30, hair: 0x14100c, hairStyle: 'short', hat: 'bandana', hatColor: 0x1a1a1a, pads: 0x8a929c, trim: 0x3a3a40, beard: 0x14100c, scar: true, cape: 0x4a0d0d, scale: 1.12 } },
    { job: 'archer', id: 'ma', n: '바람눈 세린', short: '궁수 교관', ic: '🏹', col: 0x5cff8d, quote: '"바람을 읽으면 화살은 저절로 날아간다."', where: '초원과 버섯 숲 사이 숲 가장자리',
      spot: findSpot(0.62, 1.0, 150, 230, [115, 115]),
      o: { skin: 0xf3cfae, shirt: 0x2c5a36, pants: 0x3a2e22, hair: 0xe8c66a, hairStyle: 'pony', hat: 'hood', hatColor: 0x1e4a2a, trim: 0x6b4a2a, eyeColor: 0x2f8f5a, kind: true } },
    { job: 'mage', id: 'mm', n: '별빛 마녀 루나', short: '마법 교관', ic: '🔮', col: 0xb57bff, quote: '"마나는 머리가 아니라 마음으로 다루는 거야."', where: '초원 남쪽 끝 호숫가',
      spot: findSpot(1.35, 1.8, 200, 270, [0, 240]),
      o: { skin: 0xf6dccb, shirt: 0x2a1d5c, pants: 0x1c1440, hair: 0xd8dcf0, hairStyle: 'long', hat: 'wizard', hatColor: 0x1e1450, robe: 0x2a1d5c, trim: 0xd9b45a, eyeColor: 0x9a6bff, kind: true } },
  ];
  const MJ = {};
  MASTERS.forEach((m) => { MJ[m.job] = m; const r = G.rng(m.id.charCodeAt(1) * 97); const a = r() * 6.283; m.hint = { x: m.spot.x + Math.cos(a) * 26, z: m.spot.z + Math.sin(a) * 26 }; });
  const found = (m) => !!(S.found && S.found[m.job]);
  const anyFound = () => MASTERS.some(found);
  const fireLight = new T.PointLight(0xff9a3d, 45, 14, 2);
  scene.add(fireLight);
  (function buildHideouts() {
    const vmat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
    MASTERS.forEach((M) => {
      const { x, z, y } = M.spot;
      const parts = [];
      const toTown = Math.atan2(-z, -x);
      // 바위 울타리 (마을 쪽은 입구)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3, r = 9;
        if (Math.abs(angDiff(a, toTown)) < 0.45) continue;
        const lx = Math.cos(a) * r, lz = Math.sin(a) * r;
        parts.push({ g: new T.DodecahedronGeometry(1.5, 0), m: G.M4(lx, 1.2, lz, 0.3, a, 0.2, 1, 1.7, 1), c: M.job === 'mage' ? 0x6a6f86 : 0x6f7a62 });
        G.addCollider(x + lx, z + lz, 1.5);
      }
      // 모닥불 돌
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; parts.push({ g: new T.DodecahedronGeometry(0.25, 0), m: G.M4(2.2 + Math.cos(a) * 0.6, 0.15, 1.2 + Math.sin(a) * 0.6), c: 0x77716a }); }
      if (M.job === 'warrior') {
        // 군용 천막 + 허수아비 + 무기 거치대 + 바위에 꽂힌 대검
        parts.push({ g: new T.ConeGeometry(3.2, 3.4, 4), m: G.M4(0, 1.7, -3.6, 0, Math.PI / 4), c: 0x7a3a2a });
        parts.push({ g: new T.BoxGeometry(1.1, 1.8, 0.1), m: G.M4(0, 0.9, -1.45), c: 0x2a1a14 });
        for (const dx of [-4.2, 4.6]) {
          parts.push({ g: new T.CylinderGeometry(0.12, 0.14, 2.2, 6), m: G.M4(dx, 1.1, -0.5), c: 0x6b4423 });
          parts.push({ g: new T.CylinderGeometry(0.06, 0.06, 1.5, 6), m: G.M4(dx, 1.6, -0.5, 0, 0, Math.PI / 2), c: 0x6b4423 });
          parts.push({ g: new T.CylinderGeometry(0.38, 0.32, 0.9, 8), m: G.M4(dx, 1.45, -0.5), c: 0xc9a46a });
          parts.push({ g: new T.SphereGeometry(0.28, 8, 6), m: G.M4(dx, 2.15, -0.5), c: 0xc9a46a });
        }
        parts.push({ g: new T.DodecahedronGeometry(0.9, 0), m: G.M4(-2.6, 0.5, 3.3, 0, 0, 0, 1.2, 0.7, 1), c: 0x5d6152 });
        parts.push({ g: new T.BoxGeometry(0.22, 2.1, 0.06), m: G.M4(-2.6, 1.6, 3.3, 0, 0.3, 0.12), c: 0xc8d0da });
        parts.push({ g: new T.BoxGeometry(0.7, 0.12, 0.14), m: G.M4(-2.6, 2.55, 3.3, 0, 0.3, 0.12), c: 0x3a3a40 });
        parts.push({ g: new T.BoxGeometry(2.4, 0.12, 0.12), m: G.M4(4.2, 1.5, 2.8), c: 0x6b4423 });
        for (let i = 0; i < 4; i++) parts.push({ g: new T.BoxGeometry(0.08, 1.6, 0.08), m: G.M4(3.3 + i * 0.6, 0.8, 2.85, 0.15, 0, 0), c: i % 2 ? 0xb8c2cc : 0x8a5a2a });
        G.addCollider(x, z - 3.6, 2.6);
      } else if (M.job === 'archer') {
        // 망루 + 과녁 + 건초 더미
        for (const [dx, dz] of [[-1.3, -4.6], [1.3, -4.6], [-1.3, -2.2], [1.3, -2.2]]) parts.push({ g: new T.CylinderGeometry(0.14, 0.17, 4.2, 6), m: G.M4(dx, 2.1, dz), c: 0x6b4423 });
        parts.push({ g: new T.BoxGeometry(3.4, 0.2, 3.2), m: G.M4(0, 4.2, -3.4), c: 0x8a5a2a });
        parts.push({ g: new T.BoxGeometry(3.4, 0.7, 0.1), m: G.M4(0, 4.6, -1.85), c: 0x7a4e26 });
        parts.push({ g: new T.ConeGeometry(2.8, 1.8, 4), m: G.M4(0, 5.9, -3.4, 0, Math.PI / 4), c: 0x2e6b3a });
        for (let i = 0; i < 3; i++) {
          const tx = 4.5, tz = -1.5 + i * 2.6;
          parts.push({ g: new T.CylinderGeometry(0.75, 0.75, 0.16, 18), m: G.M4(tx, 1.3, tz, 0, 0, Math.PI / 2), c: 0xf2efe6 });
          parts.push({ g: new T.CylinderGeometry(0.5, 0.5, 0.18, 18), m: G.M4(tx, 1.3, tz, 0, 0, Math.PI / 2), c: 0xd8332f });
          parts.push({ g: new T.CylinderGeometry(0.22, 0.22, 0.2, 14), m: G.M4(tx, 1.3, tz, 0, 0, Math.PI / 2), c: 0xffd23f });
          parts.push({ g: new T.BoxGeometry(0.1, 1.3, 0.1), m: G.M4(tx + 0.15, 0.55, tz), c: 0x6b4423 });
        }
        parts.push({ g: new T.CylinderGeometry(0.6, 0.6, 1.1, 10), m: G.M4(-3.4, 0.55, 2.6, 0, 0, Math.PI / 2), c: 0xe0c060 });
        G.addCollider(x, z - 3.4, 2.2);
      } else {
        // 마법 탑 + 선돌 고리
        parts.push({ g: new T.CylinderGeometry(1.5, 1.8, 5, 10), m: G.M4(0, 2.5, -4), c: 0x5c5f78 });
        parts.push({ g: new T.ConeGeometry(2.1, 3, 10), m: G.M4(0, 6.5, -4), c: 0x2a1d5c });
        parts.push({ g: new T.BoxGeometry(0.9, 1.6, 0.15), m: G.M4(0, 0.8, -2.25), c: 0x1c1440 });
        parts.push({ g: new T.BoxGeometry(0.5, 0.6, 0.12), m: G.M4(0, 3.6, -2.4), c: 0xffd27a });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.5; parts.push({ g: new T.BoxGeometry(0.6, 2.4, 0.5), m: G.M4(Math.cos(a) * 5.3, 1.1, 2 + Math.sin(a) * 3.2, 0.05, -a, 0.04), c: 0x7a7f96 }); }
        G.addCollider(x, z - 4, 2);
      }
      const m = new T.Mesh(G.merge(parts), vmat);
      m.position.set(x, y - 0.1, z);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      // 직업 문장 마법진
      const ring = new T.Mesh(new T.RingGeometry(2.2, 2.6, 48), new T.MeshBasicMaterial({ color: G.C(M.col), transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.08, z + 2.5);
      scene.add(ring);
      M.ring = ring;
      // 빛나는 장식 (직업 색)
      const gm = new T.MeshStandardMaterial({ color: G.C(M.col), emissive: G.C(M.col), emissiveIntensity: 1.6, roughness: 0.4 });
      M.glows = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + 0.4, r = 4 + (i % 3) * 1.2;
        const mx = x + Math.cos(a) * r, mz = z + Math.sin(a) * r;
        let g;
        if (M.job === 'mage') { g = new T.Mesh(new T.OctahedronGeometry(0.32, 0), gm); g.position.set(mx, G.groundAt(mx, mz) + 1.4, mz); }
        else if (M.job === 'archer') { g = new T.Mesh(new T.SphereGeometry(0.3, 10, 6, 0, 6.283, 0, Math.PI / 2), gm); g.position.set(mx, G.groundAt(mx, mz) + 0.4, mz); }
        else { g = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 1.2, 6), gm); g.position.set(mx, G.groundAt(mx, mz) + 0.6, mz); }
        scene.add(g); M.glows.push(g);
      }
      // 직업 색 불기둥 (가까이 가야 보임)
      M.beam = new T.Mesh(new T.CylinderGeometry(1.2, 2.2, 70, 24, 1, true), new T.MeshBasicMaterial({ color: G.C(M.col), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
      M.beam.position.set(x, y + 35, z + 2.5);
      scene.add(M.beam);
    });
  })();
  function updateHideouts(focus) {
    let best = null, bd = 1e9;
    MASTERS.forEach((M, i) => {
      const dd = Math.hypot(M.spot.x - focus.x, M.spot.z - focus.z);
      if (dd < bd) { bd = dd; best = M; }
      M.beam.material.opacity = ((found(M) ? 0.12 : 0) + G.smooth(110, 50, dd) * 0.3 * (0.8 + Math.sin(time * 2 + i) * 0.2)) * G.smooth(12, 32, dd);
      M.beam.visible = M.beam.material.opacity > 0.01;
      if (dd < 80) { M.ring.rotation.z = time * 0.4; M.glows.forEach((g, k) => { if (M.job === 'mage') { g.rotation.y = time * 1.5 + k; g.position.y += Math.sin(time * 2 + k) * 0.004; } }); }
    });
    if (best) {
      fireLight.position.set(best.spot.x + 2.2, best.spot.y + 1, best.spot.z + 1.2);
      fireLight.intensity = bd < 90 ? 40 + Math.sin(time * 13) * 6 + Math.sin(time * 7.3) * 6 : 0;
      if (bd < 60 && Math.random() < 0.3) FX.spark(best.spot.x + 2.2 + rand(-0.3, 0.3), best.spot.y + 0.4, best.spot.z + 1.2 + rand(-0.3, 0.3), Math.random() < 0.5 ? 0xff9a3d : 0xffd23f, 1, 1.2, 0.6, 0.7, { up: 2, g: 2 });
    }
  }

  // 후처리: RenderPipeline(노드 기반) — 장면 패스(MSAA) + 빛 번짐(Bloom)
  let pipe = null, baseFov = 55;
  function setupPost() {
    pipe = null;
    if (S.gfx !== 'high' || !G.bloom) return;
    try {
      const scenePass = L.pass(scene, camera);
      const col = scenePass.getTextureNode('output');
      const bl = G.bloom(col, 0.42, 0.45, 0.96);
      pipe = new T.RenderPipeline(renderer);
      // 아주 살짝 비네팅
      const vig = L.float(1).sub(L.uv().sub(0.5).length().mul(0.55).pow(2.2));
      pipe.outputNode = col.add(bl).mul(vig);
    } catch (e) { pipe = null; }
  }
  function applyGfx() {
    const hi = S.gfx === 'high';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hi ? (isTouch ? 1.5 : 2) : (isTouch ? 1 : 1.25)));
    const sm = hi ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    resize();
    setupPost();
    const b = document.getElementById('bGfx');
    if (b) b.textContent = hi ? '✨ 고화질' : '⚡ 빠르게';
  }
  function render() {
    if (pipe) pipe.render();
    else renderer.render(scene, camera);
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    baseFov = w < h ? 70 : 55;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  /* ---- 표지판 ---- */
  function textTex(lines, w, h, bg, fg) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = (i ? 'bold 34px ' : 'bold 48px ') + 'Jua, sans-serif'; g.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1)); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const signs = [];
  function buildSigns() {
    G.BIOMES.forEach((b) => {
      const r = W.TOWN_R + 7, a = b.ang;
      const x = Math.cos(a) * r - Math.sin(a) * 5, z = Math.sin(a) * r + Math.cos(a) * 5;
      const grp = new T.Group();
      grp.position.set(x, G.groundAt(x, z), z);
      grp.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      G.add(grp, new T.CylinderGeometry(0.15, 0.18, 3.2, 6), G.mat(0x6b4423), 0, 1.6, 0);
      const tex = textTex([b.name, 'Lv.' + b.min + ' ~ ' + b.max], 320, 160, '#f3e2b8', '#4a2c17');
      const bd = new T.Mesh(new T.BoxGeometry(3.2, 1.6, 0.18), [G.mat(0x8a5a2a), G.mat(0x8a5a2a), G.mat(0x8a5a2a), G.mat(0x8a5a2a), new T.MeshStandardMaterial({ map: tex, roughness: 0.9 }), new T.MeshStandardMaterial({ map: tex, roughness: 0.9 })]);
      bd.position.y = 2.9; bd.castShadow = true;
      grp.add(bd);
      scene.add(grp);
      signs.push(grp);
    });
  }
  buildSigns();

  /* ================= 미니맵 이미지 ================= */
  const MAPN = 256;
  const mapImg = document.createElement('canvas');
  (function () {
    mapImg.width = mapImg.height = MAPN;
    const g = mapImg.getContext('2d'), id = g.createImageData(MAPN, MAPN), o = [0, 0, 0];
    const lin2s = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) {
      const x = (i / MAPN) * W.SIZE - W.HALF, z = (j / MAPN) * W.SIZE - W.HALF;
      const h = G.groundAt(x, z), hx = G.groundAt(x + 3, z);
      G.colorAt(x, z, h, Math.min(1, Math.abs(hx - h) / 4), o);
      let r = lin2s(o[0]), gg = lin2s(o[1]), b = lin2s(o[2]);
      if (h < W.WATER) { r = 60; gg = 150; b = 220; }
      const sh = clamp(1 + (h - hx) * 0.06, 0.75, 1.2);
      const k = (j * MAPN + i) * 4;
      id.data[k] = r * sh; id.data[k + 1] = gg * sh; id.data[k + 2] = b * sh; id.data[k + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    const c = MAPN / 2, rr = ((W.TOWN_R + 2) / W.SIZE) * MAPN;
    g.fillStyle = '#a49c8e'; g.beginPath(); g.arc(c, c, rr, 0, 7); g.fill();
    g.strokeStyle = '#7ff0ff'; g.lineWidth = 2; g.stroke();
  })();

  /* ================= 플레이어 ================= */
  const P = { x: 0, z: 9, y: 0, vy: 0, yaw: Math.PI, hp: 1, mp: 1, ground: true, dashT: 0, dashCD: 0, inv: 0, atkCD: 0, atkAnim: 0, atkKind: 'melee', faceT: 0, skCD: [0, 0, 0, 0], potCD: 0, lastHit: 99, dead: false, deadT: 0, recall: 0, swim: false, walk: 0, spin: 0, moving: 0, lockT: 0 };
  let PH = null, weapon = null;
  const player = new T.Group();
  scene.add(player);
  function buildPlayer() {
    if (PH) player.remove(PH.root);
    const j = J();
    PH = G.makeHumanoid({ shirt: j.shirt, pants: j.pants, skin: 0xf6d2ae, hair: 0x2a1a12, hairStyle: 'spiky', hat: j.hat, hatColor: j.hc, cape: j.cape, pads: j.t >= 1 ? 0x9aa4b0 : null, trim: j.t >= 2 ? 0xd9b45a : 0x2a2a34 });
    player.add(PH.root);
    buildWeapon();
  }
  function buildWeapon() {
    if (weapon && weapon.parent) weapon.parent.remove(weapon);
    const k = J().wpn;
    weapon = G.makeWeapon(k, S.wp);
    if (k === 'bow') { weapon.rotation.set(Math.PI / 2, 0, 0); weapon.position.set(0, 0, 0.1); PH.arms[1].hand.add(weapon); }
    else if (k === 'staff') { weapon.rotation.set(0.25, 0, 0); weapon.position.y = -0.45; PH.arms[0].hand.add(weapon); }
    else { weapon.rotation.set(Math.PI / 2 * 0.85, 0, 0); PH.arms[0].hand.add(weapon); }
    weapon.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  buildPlayer();

  /* ================= NPC ================= */
  const NPCS = [
    { id: 'pet', n: '펫 조련사 멍냥 박사', a: Math.PI * 0.25, o: { shirt: 0xff8fb1, pants: 0x6a4a8a, hair: 0xffc04a, hat: 'bandana', hatColor: 0xffffff } },
    { id: 'stable', n: '마구간지기 히힝 아저씨', a: Math.PI - 0.45, r: 17, o: { shirt: 0x4f8a3a, pants: 0x5a3a26, hair: 0x6b4423, hat: 'hood', hatColor: 0x8a5a2a, skin: 0xe8b48a } },
    { id: 'smith', n: '대장장이 망치씨', a: Math.PI * 0.75, o: { shirt: 0x8a4b22, pants: 0x3b2a1a, hair: 0x2a1a10, hat: 'bandana', hatColor: 0xff8a1f, skin: 0xe8b48a } },
    { id: 'shop', n: '잡화상 알뜰이', a: -Math.PI * 0.75, o: { shirt: 0xf2c230, pants: 0x3f6b9a, hair: 0x8a4a22, hat: 'hood', hatColor: 0x3fa36b } },
    { id: 'chief', n: '촌장님', a: -Math.PI * 0.25, o: { shirt: 0xc0392b, pants: 0x5a2a1a, hair: 0xeeeeee, hat: 'crown' } },
  ];
  MASTERS.forEach((m) => NPCS.unshift({ id: 'job', master: m, n: m.n, hidden: true, px: m.spot.x, pz: m.spot.z + 2.5, o: m.o }));
  NPCS.forEach((n) => {
    if (n.px != null) { n.x = n.px; n.z = n.pz; } else { n.x = Math.cos(n.a) * (n.r || 14); n.z = Math.sin(n.a) * (n.r || 14); }
    n.y = n.hidden ? G.groundAt(n.x, n.z) : 0.05;
    n.H = G.makeHumanoid(n.o);
    n.H.root.position.set(n.x, n.y, n.z);
    n.H.root.rotation.y = n.hidden ? Math.atan2(-n.x, -n.z) : Math.atan2(-n.x, -n.z);
    if (n.id === 'smith') { const h = new T.Group(); G.add(h, new T.CylinderGeometry(0.05, 0.05, 0.8, 6), G.mat(0x6b4423), 0, 0.3, 0); G.add(h, new T.BoxGeometry(0.4, 0.22, 0.22), G.mat(0x666a70, { metalness: 0.7, roughness: 0.4 }), 0, 0.7, 0); h.rotation.x = 1.4; n.H.arms[0].hand.add(h); }
    if (n.master) {
      const jb = n.master.job;
      if (jb === 'warrior') { const w = G.makeWeapon('sword', 15); w.rotation.set(Math.PI / 2 * 0.85, 0, 0); w.scale.setScalar(1.25); n.H.arms[0].hand.add(w); }
      else if (jb === 'archer') { const w = G.makeWeapon('bow', 12); w.rotation.set(Math.PI / 2, 0, 0); w.position.z = 0.1; n.H.arms[1].hand.add(w); }
      else { const w = G.makeWeapon('staff', 15); w.rotation.x = 0.2; w.position.y = -0.45; n.H.arms[0].hand.add(w); }
    }
    scene.add(n.H.root);
    G.addCollider(n.x, n.z, 0.8);
    // 노점 / 모루 장식
    if (n.id === 'smith') {
      const an = new T.Mesh(G.merge([{ g: new T.BoxGeometry(1.4, 0.5, 0.7), m: G.M4(0, 1, 0), c: 0x55595f }, { g: new T.BoxGeometry(0.6, 0.8, 0.5), m: G.M4(0, 0.4, 0), c: 0x3d4045 }]), new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.45, flatShading: true }));
      const bx = n.x * 1.25, bz = n.z * 1.25;
      an.position.set(bx, 0.05, bz); an.castShadow = true; scene.add(an);
      G.addCollider(bx, bz, 0.8);
    }
    if (n.id === 'shop') {
      const bx = n.x * 1.3, bz = n.z * 1.3;
      const st = new T.Mesh(G.merge([
        { g: new T.BoxGeometry(3.2, 1, 1.4), m: G.M4(0, 0.5, 0), c: 0x8a5a2a },
        { g: new T.BoxGeometry(0.15, 2.6, 0.15), m: G.M4(-1.5, 1.3, -0.6), c: 0x6b4423 }, { g: new T.BoxGeometry(0.15, 2.6, 0.15), m: G.M4(1.5, 1.3, -0.6), c: 0x6b4423 },
        { g: new T.BoxGeometry(3.6, 0.15, 1.9), m: G.M4(0, 2.6, -0.2, 0.15, 0, 0), c: 0xe74c3c },
        { g: new T.SphereGeometry(0.22, 8, 6), m: G.M4(-0.8, 1.2, 0), c: 0xff4d5e }, { g: new T.SphereGeometry(0.22, 8, 6), m: G.M4(-0.3, 1.2, 0.1), c: 0x4fa3ff }, { g: new T.SphereGeometry(0.22, 8, 6), m: G.M4(0.3, 1.2, 0), c: 0xff4d5e }, { g: new T.SphereGeometry(0.22, 8, 6), m: G.M4(0.9, 1.2, 0.1), c: 0xffd23f },
      ]), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 }));
      st.position.set(bx, 0.05, bz); st.rotation.y = Math.atan2(-n.x, -n.z); st.castShadow = true; scene.add(st);
      G.addCollider(bx, bz, 1.6);
    }
    if (n.id === 'pet') {
      // 펫 집 + 구경용 펫
      const bx = n.x * 1.32, bz = n.z * 1.32;
      const hs = new T.Mesh(G.merge([
        { g: new T.BoxGeometry(1.8, 1.3, 1.6), m: G.M4(0, 0.65, 0), c: 0xffd6e0 },
        { g: new T.ConeGeometry(1.5, 1, 4), m: G.M4(0, 1.75, 0, 0, Math.PI / 4, 0, 1, 1, 0.9), c: 0xff6b8a },
        { g: new T.BoxGeometry(0.8, 0.8, 0.1), m: G.M4(0, 0.45, 0.8), c: 0x5a3a26 },
      ]), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 }));
      hs.position.set(bx, 0.05, bz); hs.rotation.y = Math.atan2(-n.x, -n.z); hs.castShadow = true; scene.add(hs);
      G.addCollider(bx, bz, 1.2);
      n.show = ['chick', 'cat', 'puppy'].map((id, i) => { const pm = G.makePet(id); const a = n.a + (i - 1) * 0.28; pm.root.position.set(Math.cos(a) * 16.5, 0.05, Math.sin(a) * 16.5); pm.root.rotation.y = Math.atan2(-pm.root.position.x, -pm.root.position.z); scene.add(pm.root); return pm; });
    }
    if (n.id === 'stable') {
      const cx = Math.cos(n.a) * 23, cz = Math.sin(n.a) * 23;
      const parts = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, r = 3.4;
        if (Math.abs(angDiff(a, Math.atan2(-cz, -cx))) < 0.5) continue;
        parts.push({ g: new T.BoxGeometry(0.16, 1.2, 0.16), m: G.M4(Math.cos(a) * r, 0.6, Math.sin(a) * r), c: 0x8a5a2a });
        const a2 = a + Math.PI / 14, l = 2 * r * Math.sin(Math.PI / 14);
        if (Math.abs(angDiff(a + Math.PI / 7, Math.atan2(-cz, -cx))) >= 0.5) for (const hy of [0.45, 0.95]) parts.push({ g: new T.BoxGeometry(l + 0.1, 0.1, 0.08), m: G.M4(Math.cos(a2) * r * 0.99, hy, Math.sin(a2) * r * 0.99, 0, -a2 + Math.PI / 2, 0), c: 0xa0703a });
      }
      parts.push({ g: new T.CylinderGeometry(0.6, 0.6, 1.1, 12), m: G.M4(1.6, 0.55, -1.4, Math.PI / 2, 0, 0), c: 0xe8c86a });
      parts.push({ g: new T.BoxGeometry(1.2, 0.5, 0.6), m: G.M4(-1.5, 0.25, -1.5), c: 0x6b4423 });
      const pen = new T.Mesh(G.merge(parts), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
      pen.position.set(cx, 0.05, cz); pen.castShadow = true; pen.receiveShadow = true; scene.add(pen);
      G.addCollider(cx, cz, 3.6);
      n.showM = G.makeMount('donkey');
      n.showM.root.position.set(cx, 0.05, cz);
      n.showM.root.rotation.y = Math.atan2(-cx, -cz) + 0.6;
      scene.add(n.showM.root);
    }
  });

  /* ================= 몬스터 ================= */
  const pool = {};
  function getModel(kind) {
    const L = pool[kind];
    if (L && L.length) { const m = L.pop(); m.root.visible = true; return m; }
    return G.makeMonster(kind);
  }
  function freeModel(kind, m) {
    scene.remove(m.root);
    G.flash(m, false);
    m.root.scale.setScalar(m.baseScale || 1);
    m.root.rotation.set(0, 0, 0);
    (pool[kind] = pool[kind] || []).push(m);
  }

  const mons = [];
  const camps = [];
  (function makeCamps() {
    const R = G.rng(4242);
    let tries = 0;
    while (camps.length < 170 && tries++ < 6000) {
      const a = R() * Math.PI * 2, d = 62 + Math.sqrt(R()) * 270;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (G.groundAt(x, z) < W.WATER + 0.6) continue;
      if (G.BOSS_SPOTS.some((s) => Math.hypot(s.x - x, s.z - z) < 38)) continue;
      if (MASTERS.some((m) => Math.hypot(m.spot.x - x, m.spot.z - z) < 45)) continue;
      if (camps.some((c) => Math.hypot(c.x - x, c.z - z) < 20)) continue;
      const bi = G.biomeAt(x, z), b = G.BIOMES[bi];
      const t = clamp((d - 60) / 270, 0, 1);
      const kind = b.kinds[Math.min(2, Math.floor(t * 2.6 + R() * 0.9))];
      const lv = clamp(G.levelAt(x, z) + Math.floor(R() * 3) - 1, 1, 60);
      const n = 3 + (R() < 0.4 ? 1 : 0);
      camps.push({ x, z, kind, lv, bi, slots: Array.from({ length: n }, () => ({ m: null, t: 0 })), active: false });
    }
  })();

  function spawnMon(kind, lv, x, z, camp, slot, opt) {
    opt = opt || {};
    const def = MON[kind];
    const model = getModel(kind);
    if (model.baseScale == null) model.baseScale = model.root.scale.x;
    const hp = Math.round(monHp(lv) * def.hp);
    const m = {
      kind, def, lv, x, z, y: G.groundAt(x, z), yaw: Math.random() * 6.28, hp, max: hp, model, camp, slot,
      home: { x, z }, state: 'idle', st: rand(0, 3), wx: x, wz: z, atkT: 0, atkCD: 1, flashT: 0, kx: 0, kz: 0, t: Math.random() * 10,
      dead: false, deadT: 0, spawnT: 0, slowT: 0, stunT: 0, r: def.r, boss: null, sayT: 0, minion: !!opt.minion,
    };
    model.root.position.set(x, m.y, z);
    model.root.scale.setScalar(0.01);
    scene.add(model.root);
    m.plate = makePlate('Lv.' + lv + ' ' + def.n, lv);
    mons.push(m);
    if (slot) slot.m = m;
    return m;
  }

  function spawnBoss(spot) {
    const def = BOSS[spot.boss];
    const model = getModel(spot.boss);
    if (model.baseScale == null) model.baseScale = model.root.scale.x;
    const hp = Math.round(monHp(def.lv) * 45);
    const m = {
      kind: spot.boss, def: Object.assign({ hp: 45, dmg: 1.6, rng: def.r + 2.2 }, def), lv: def.lv, x: spot.x, z: spot.z, y: G.groundAt(spot.x, spot.z),
      yaw: Math.atan2(-spot.x, -spot.z), hp, max: hp, model, home: { x: spot.x, z: spot.z }, state: 'idle', st: 0, atkT: 0, atkCD: 2, flashT: 0, kx: 0, kz: 0, t: 0,
      dead: false, deadT: 0, spawnT: 0, slowT: 0, stunT: 0, r: def.r, boss: spot, patT: 3, phase: 1, sayT: 0, jump: null, chargeT: 0,
    };
    model.root.position.set(m.x, m.y, m.z);
    scene.add(model.root);
    m.plate = makePlate('👑 Lv.' + def.lv + ' ' + def.n, def.lv, true);
    spot.m = m;
    mons.push(m);
    return m;
  }

  function removeMon(m) {
    const i = mons.indexOf(m);
    if (i >= 0) mons.splice(i, 1);
    freeModel(m.kind, m.model);
    if (m.plate) m.plate.el.remove();
  }

  function updateCamps(dt) {
    for (const c of camps) {
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      if (!c.active && d < 80) c.active = true;
      else if (c.active && d > 105) {
        c.active = false;
        for (const s of c.slots) if (s.m) { if (!s.m.dead) removeMon(s.m); s.m = null; }
      }
      if (!c.active) continue;
      for (const s of c.slots) {
        if (s.m) continue;
        s.t -= dt;
        if (s.t <= 0) {
          let x, z, k = 0;
          do { x = c.x + rand(-7, 7); z = c.z + rand(-7, 7); } while (G.groundAt(x, z) < W.WATER + 0.3 && ++k < 8);
          spawnMon(c.kind, c.lv, x, z, c, s);
        }
      }
    }
    for (const s of G.BOSS_SPOTS) {
      if (s.m) continue;
      s.respawn -= dt;
      if (s.respawn <= 0) { spawnBoss(s); if (Math.hypot(s.x - P.x, s.z - P.z) < 80) toast('👑 ' + BOSS[s.boss].n + ' 등장!', '#ff8a8a'); }
    }
  }

  /* ================= 이름표 & 숫자 ================= */
  const platesEl = $('#plates'), numsEl = $('#nums');
  function makePlate(text, lv, boss) {
    const el = document.createElement('div');
    el.className = 'pl' + (boss ? ' hi' : '');
    el.innerHTML = '<div class="say" style="display:none"></div><div class="nt"></div><div class="hb"><i></i></div>';
    el.querySelector('.nt').textContent = text;
    el.style.display = 'none';
    platesEl.appendChild(el);
    const p = { el, bar: el.querySelector('.hb i'), say: el.querySelector('.say'), lv, last: -1 };
    if (boss) el.querySelector('.hb').style.width = '110px';
    return p;
  }
  const npcPlates = NPCS.map((n) => { const p = makePlate(n.n, 0); p.el.className = 'pl npc'; p.el.querySelector('.hb').remove(); return p; });
  const V = new T.Vector3();
  function project(x, y, z) {
    V.set(x, y, z).project(camera);
    if (V.z > 1 || V.z < -1) return null;
    return [(V.x + 1) * 0.5 * innerWidth, (1 - V.y) * 0.5 * innerHeight];
  }
  function placePlate(p, x, y, z, maxD) {
    const d = Math.hypot(x - camera.position.x, z - camera.position.z);
    const s = d < maxD ? project(x, y, z) : null;
    if (!s) { if (p.vis !== false) { p.el.style.display = 'none'; p.vis = false; } return; }
    if (p.vis !== true) { p.el.style.display = ''; p.vis = true; }
    p.el.style.transform = 'translate(' + s[0].toFixed(1) + 'px,' + s[1].toFixed(1) + 'px) translate(-50%,-100%)';
  }
  let numCount = 0;
  function num(x, y, z, text, cls) {
    if (numCount > 40) return;
    const s = project(x, y, z);
    if (!s) return;
    const el = document.createElement('div');
    el.className = 'dn ' + (cls || '');
    el.textContent = text;
    el.style.left = (s[0] + rand(-14, 14)) + 'px';
    el.style.top = (s[1] + rand(-8, 8)) + 'px';
    numsEl.appendChild(el);
    numCount++;
    setTimeout(() => { el.remove(); numCount--; }, 900);
  }
  function say(m, text) {
    if (!m.plate) return;
    m.plate.say.textContent = text;
    m.plate.say.style.display = '';
    m.sayT = 2.2;
  }

  /* ================= 토스트 & 존 타이틀 ================= */
  function toast(t, color) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = t;
    if (color) el.style.color = color;
    const box = $('#toasts');
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), 2600);
  }
  function zoneTitle(a, b) {
    const z = $('#ztitle');
    z.querySelector('b').textContent = a;
    z.querySelector('span').textContent = b;
    z.classList.remove('go'); void z.offsetWidth; z.classList.add('go');
  }

  /* ================= 전투 ================= */
  let shake = 0;
  const timers = [];
  const later = (t, fn) => timers.push({ t, fn });

  function nearestMon(x, z, range, exclude) {
    let best = null, bd = range;
    for (const m of mons) {
      if (m.dead || m.spawnT < 0.3 || (exclude && exclude.has(m))) continue;
      const d = Math.hypot(m.x - x, m.z - z) - m.r * 0.5;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function faceTo(x, z) { P.yaw = Math.atan2(x - P.x, z - P.z); P.faceT = 0.35; }
  function aimTarget(range) {
    const t = nearestMon(P.x, P.z, range);
    if (t) faceTo(t.x, t.z);
    return t;
  }
  function fwd() { return [Math.sin(P.yaw), Math.cos(P.yaw)]; }

  function damageMon(m, mult, opt) {
    if (m.dead) return 0;
    opt = opt || {};
    const j = J();
    const crit = opt.crit || Math.random() < 0.1 + (j.crit || 0);
    let d = atk() * mult * rand(0.9, 1.1) * (crit ? 1.9 : 1);
    d = Math.max(1, Math.round(d));
    m.hp -= d;
    m.flashT = 0.1;
    G.flash(m.model, true);
    const kb = opt.kb == null ? 0.5 : opt.kb;
    if (kb && !m.boss) {
      const dx = m.x - (opt.fx != null ? opt.fx : P.x), dz = m.z - (opt.fz != null ? opt.fz : P.z), l = Math.hypot(dx, dz) || 1;
      m.kx += (dx / l) * kb * 8; m.kz += (dz / l) * kb * 8;
    }
    if (opt.stun && !m.boss) m.stunT = Math.max(m.stunT, opt.stun);
    if (opt.slow) m.slowT = Math.max(m.slowT, opt.slow);
    const top = m.y + (m.model.h || 2) * (m.boss ? 0.8 : 1);
    num(m.x, top, m.z, fmt(d), crit ? 'cr' : '');
    FX.spark(m.x, m.y + (m.model.h || 2) * 0.5, m.z, crit ? 0xffd23f : 0xffffff, crit ? 10 : 5, 7, 0.5, 0.35);
    SND.play(crit ? 'crit' : 'hit');
    if (crit) { shake = Math.max(shake, 0.25); hitStop = Math.max(hitStop, 0.04); }
    if (j.ls) heal(d * j.ls, true);
    if (m.state === 'idle' || m.state === 'return') { m.state = 'chase'; if (Math.random() < 0.5) say(m, pick(m.def.say)); }
    if (m.hp <= 0) killMon(m);
    return d;
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function killMon(m) {
    m.dead = true; m.deadT = 0; m.hp = 0;
    G.flash(m.model, false);
    SND.play('die');
    const lvGap = S.lv - m.lv;
    let xp = xpGain(m.lv) * (m.def.hp || 1) * (lvGap > 8 ? 0.25 : lvGap > 5 ? 0.6 : 1);
    let gold = goldGain(m.lv) * (0.8 + Math.random() * 0.5) * (m.def.hp || 1);
    if (m.boss) { xp = xpGain(m.lv) * 40; gold = goldGain(m.lv) * 80; }
    if (m.minion) { xp *= 0.3; gold *= 0.3; }
    xp *= 1 + pb('xp'); gold *= 1 + pb('gold');
    dropCoins(m.x, m.y + (m.model.h || 2) * 0.5, m.z, m.boss ? 24 : 4 + Math.floor(Math.random() * 3));
    hitStop = Math.max(hitStop, m.boss ? 0.3 : 0.05);
    xp = Math.max(1, Math.round(xp)); gold = Math.max(1, Math.round(gold));
    const top = m.y + (m.model.h || 2);
    setTimeout(() => num(m.x, top + 0.6, m.z, '+' + fmt(gold) + ' G', 'go'), 120);
    setTimeout(() => num(m.x, top + 1.2, m.z, '+' + fmt(xp) + ' XP', 'xp'), 260);
    FX.spark(m.x, m.y + 1, m.z, 0xffd23f, 8, 6, 0.4, 0.6, { up: 1.2 });
    S.gold += gold;
    S.kills++;
    addXp(xp);
    questEvent(m);
    if (m.boss) {
      const s = m.boss;
      s.m = null; s.respawn = 120;
      S.bossKills[m.kind] = (S.bossKills[m.kind] || 0) + 1;
      const sc = 1 + (m.lv > 30 ? 1 : 0);
      S.scroll += sc;
      toast('🏆 ' + m.def.n + ' 처치! 파괴방지권 +' + sc, '#ffd23f');
      FX.pillar(m.x, m.y, m.z, 0xffd23f, 2, 4, 30);
      FX.ring(m.x, m.y + 0.3, m.z, 1, 18, 0xffd23f, 1.2, 0.08);
      SND.play('job');
      bossUI(null);
      save();
    }
  }

  function addXp(x) {
    S.xp += x;
    let up = false;
    while (S.xp >= xpNeed(S.lv)) {
      S.xp -= xpNeed(S.lv); S.lv++; up = true;
      if (S.lv === 10 && S.job === 'novice') setTimeout(() => toast('🎓 레벨 10! 마을의 전직관에게 가 보세요!', '#7ff0ff'), 1200);
      if (S.lv === 30 && J().t === 1) setTimeout(() => toast('🎓 레벨 30! 2차 전직을 할 수 있어요!', '#7ff0ff'), 1200);
    }
    if (up) {
      P.hp = maxHp(); P.mp = maxMp();
      toast('⭐ 레벨 업! Lv.' + S.lv, '#ffd23f');
      SND.play('level');
      FX.pillar(P.x, P.y, P.z, 0xffd23f, 1.2, 1.4, 8);
      FX.ring(P.x, P.y + 0.2, P.z, 0.5, 6, 0xffd23f, 0.8);
      FX.spark(P.x, P.y + 1.5, P.z, 0xfff3a0, 30, 8, 0.6, 1, { up: 1.5, g: -3 });
      questCheck();
      save();
    }
  }

  function heal(v, silent) {
    const mh = maxHp(), before = P.hp;
    P.hp = Math.min(mh, P.hp + v);
    if (!silent && P.hp - before >= 1) num(P.x, P.y + 2.8, P.z, '+' + fmt(P.hp - before), 'he');
  }

  function hurtP(d, from) {
    if (P.dead || P.inv > 0 || inTown()) return;
    const j = J();
    d = Math.max(1, Math.round(d * (1 - (j.dr || 0)) * rand(0.9, 1.1)));
    P.hp -= d;
    P.lastHit = 0;
    combatT = 0;
    num(P.x, P.y + 2.6, P.z, '-' + fmt(d), 'hu');
    SND.play('hurt');
    shake = Math.max(shake, 0.18);
    const h = $('#hit'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on');
    if (P.recall > 0) { P.recall = 0; toast('귀환이 취소됐어요!', '#ff8a8a'); }
    if (from && from.state === 'idle') from.state = 'chase';
    if (P.hp <= 0) die();
  }

  function die() {
    dismount(true);
    P.hp = 0; P.dead = true; P.deadT = 3;
    const lost = Math.floor(S.gold * 0.05);
    S.gold -= lost; S.deaths++;
    $('#deadT').textContent = lost > 0 ? '골드 ' + fmt(lost) + '을(를) 흘렸다… 3초 뒤 마을에서 부활' : '3초 뒤 마을에서 부활';
    $('#dead').classList.remove('hide');
    PH.root.rotation.x = -Math.PI / 2; PH.root.position.y = 0.4;
    for (const m of mons) if (m.state === 'chase' || m.state === 'attack') m.state = 'return';
    bossUI(null);
    save();
  }
  function respawn() {
    P.dead = false; P.x = rand(-3, 3); P.z = 9; P.y = 0; P.vy = 0;
    P.hp = maxHp(); P.mp = maxMp();
    PH.root.rotation.x = 0; PH.root.position.y = 0;
    $('#dead').classList.add('hide');
    FX.pillar(P.x, 0, P.z, 0x7ff0ff, 1, 1.4, 8);
  }

  /* ---- 범위 공격 헬퍼 ---- */
  function arcHit(range, half, mult, opt) {
    const [fx, fz] = fwd();
    let n = 0;
    for (const m of mons.slice()) {
      if (m.dead) continue;
      const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz);
      if (d - m.r > range) continue;
      if (d > m.r + 0.6) { const c = (dx * fx + dz * fz) / d; if (Math.acos(clamp(c, -1, 1)) > half) continue; }
      damageMon(m, mult, opt); n++;
    }
    return n;
  }
  function aoe(x, z, r, mult, opt) {
    let n = 0;
    for (const m of mons.slice()) {
      if (m.dead) continue;
      if (Math.hypot(m.x - x, m.z - z) - m.r * 0.7 <= r) { damageMon(m, mult, Object.assign({ fx: x, fz: z }, opt)); n++; }
    }
    return n;
  }

  /* ---- 투사체 ---- */
  const shots = [];
  const arrowGeo = new T.CylinderGeometry(0.035, 0.035, 1.1, 5); arrowGeo.rotateX(Math.PI / 2);
  const arrowMat = new T.MeshStandardMaterial({ color: G.C(0xfff3c0), emissive: G.C(0xffe08a), emissiveIntensity: 0.6 });
  function shoot(o) {
    const s = Object.assign({ x: P.x, y: P.y + 1.4, z: P.z, sp: 34, life: 0.9, mult: 1, r: 0.7, color: 0xffffff, pierce: false, hit: new Set(), size: 1, enemy: false, kind: 'orb' }, o);
    if (s.kind === 'arrow') {
      s.mesh = new T.Mesh(arrowGeo, arrowMat);
      s.mesh.rotation.y = Math.atan2(s.dx, s.dz);
      scene.add(s.mesh);
      s.glow = FX.sprite(s.color); s.glow.scale.setScalar(0.7 * s.size);
    } else {
      s.glow = FX.sprite(s.color); s.glow.scale.setScalar(1.4 * s.size);
    }
    shots.push(s);
    return s;
  }
  function endShot(i) {
    const s = shots[i];
    if (s.mesh) scene.remove(s.mesh);
    if (s.glow) { s.glow.visible = false; FX.free.push(s.glow); }
    shots.splice(i, 1);
  }
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      s.x += s.dx * s.sp * dt; s.z += s.dz * s.sp * dt;
      if (s.vy) { s.y += s.vy * dt; s.vy -= 20 * dt; }
      if (s.homing && s.target && !s.target.dead) {
        const tx = s.target.x - s.x, tz = s.target.z - s.z, l = Math.hypot(tx, tz) || 1;
        s.dx += (tx / l - s.dx) * Math.min(1, dt * 6); s.dz += (tz / l - s.dz) * Math.min(1, dt * 6);
        const n = Math.hypot(s.dx, s.dz); s.dx /= n; s.dz /= n;
      }
      if (s.mesh) { s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.y = Math.atan2(s.dx, s.dz); }
      if (s.glow) s.glow.position.set(s.x, s.y, s.z);
      if (Math.random() < (s.kind === 'arrow' ? 0.4 : 0.8)) FX.spark(s.x, s.y, s.z, s.color, 1, 1, 0.5 * s.size, 0.25, { g: 0 });
      const gy = G.groundAt(s.x, s.z);
      let done = s.life <= 0 || s.y < gy;
      if (!done && s.enemy) {
        if (Math.hypot(P.x - s.x, P.z - s.z) < 0.9 && Math.abs(P.y + 1 - s.y) < 1.8) { hurtP(s.dmg, s.owner); FX.spark(s.x, s.y, s.z, s.color, 8, 6, 0.5, 0.3); done = true; }
        if (inTown(s.x, s.z)) done = true;
      } else if (!done) {
        for (const m of mons) {
          if (m.dead || s.hit.has(m)) continue;
          const hh = (m.model.h || 2) * (m.boss ? 0.8 : 1);
          if (Math.hypot(m.x - s.x, m.z - s.z) < m.r + s.r && s.y > m.y - 0.5 && s.y < m.y + hh + 0.5) {
            s.hit.add(m);
            damageMon(m, s.mult, { crit: s.crit, kb: s.kb == null ? 0.3 : s.kb, fx: s.x - s.dx, fz: s.z - s.dz, slow: s.slow });
            if (s.splash) { aoe(s.x, s.z, s.splash, s.mult * 0.6, { kb: 0.8 }); boom(s.x, s.y, s.z, s.splash, s.color); }
            if (!s.pierce) { done = true; break; }
          }
        }
      }
      if (done) {
        if (s.splash && s.life > 0 && !s.enemy && s.hit.size === 0) { aoe(s.x, s.z, s.splash, s.mult * 0.6, { kb: 0.8 }); boom(s.x, s.y, s.z, s.splash, s.color); }
        endShot(i);
      }
    }
  }
  function boom(x, y, z, r, color) {
    FX.spark(x, y, z, color, 18, 10, 1, 0.5);
    FX.ring(x, G.groundAt(x, z) + 0.2, z, 0.3, r, color, 0.45);
    SND.play('boom');
    shake = Math.max(shake, 0.25);
  }
  function bolt(a, b, color) {
    const pts = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      pts.push(new T.Vector3(a.x + (b.x - a.x) * k + (i && i < n ? rand(-0.5, 0.5) : 0), a.y + (b.y - a.y) * k + (i && i < n ? rand(-0.5, 0.5) : 0), a.z + (b.z - a.z) * k + (i && i < n ? rand(-0.5, 0.5) : 0)));
    }
    const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending }));
    scene.add(ln);
    FX.meshes.push({ m: ln, t: 0, life: 0.25, upd: (o, k) => { o.m.material.opacity = 1 - k; } });
  }

  /* ---- 기본 공격 ---- */
  function basicAttack() {
    if (P.dead || P.atkCD > 0 || panelOpen) return;
    if (P.ride) dismount();
    combatT = 0;
    const j = J();
    P.atkCD = j.cd * (j.aspd || 1);
    P.atkAnim = 0.001; P.atkKind = j.basic;
    cancelRecall();
    if (j.basic === 'melee') {
      aimTarget(j.rng + 2.5);
      const [fx, fz] = fwd();
      FX.slash(P.x + fx * 0.6, P.y + 1.1, P.z + fz * 0.6, P.yaw, j.rng, 2.2, S.wp >= 10 ? G.tierColor(S.wp) : 0xffffff);
      SND.play('swing');
      later(0.08, () => arcHit(j.rng, 1.1, 1, { kb: 0.45 }));
    } else if (j.basic === 'arrow') {
      const t = aimTarget(j.rng);
      const [fx, fz] = fwd();
      shoot({ kind: 'arrow', dx: fx, dz: fz, sp: 42, life: 0.75, color: S.wp >= 10 ? G.tierColor(S.wp) : 0xfff3a0, target: t, homing: !!t, mult: 1 });
      SND.play('shoot');
    } else {
      const t = aimTarget(j.rng);
      const [fx, fz] = fwd();
      shoot({ dx: fx, dz: fz, sp: 28, life: 0.95, color: S.wp >= 10 ? G.tierColor(S.wp) : 0x8fe8ff, target: t, homing: !!t, mult: 1.1, size: 0.9 });
      SND.play('magic');
    }
  }

  /* ---- 스킬 ---- */
  function skillTargetPos(range) {
    const t = aimTarget(range);
    if (t) return [t.x, t.z];
    const [fx, fz] = fwd();
    return [P.x + fx * 8, P.z + fz * 8];
  }
  function moveDash(dist, dir) {
    const [fx, fz] = dir || fwd();
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const nx = P.x + (fx * dist) / steps, nz = P.z + (fz * dist) / steps;
      const o = { x: nx, z: nz };
      G.collide(o, 0.5);
      if (Math.hypot(o.x - nx, o.z - nz) > 0.3) break;
      P.x = o.x; P.z = o.z;
      if (i % 2 === 0) FX.spark(P.x, P.y + 0.8, P.z, 0xffffff, 2, 2, 0.6, 0.35, { g: 0 });
    }
    P.y = Math.max(P.y, floorAt(P.x, P.z));
  }
  const SKF = {
    stone() { const t = aimTarget(20); const [fx, fz] = fwd(); shoot({ dx: fx, dz: fz, sp: 26, life: 0.8, color: 0xc8b090, mult: 1.8, size: 0.8, kb: 1, target: t, homing: !!t }); SND.play('shoot'); },
    spin() {
      P.spin = 0.45; SND.play('swing');
      FX.ring(P.x, P.y + 0.9, P.z, 0.5, 5, 0xffffff, 0.35, 0.25);
      later(0.05, () => aoe(P.x, P.z, 4.6, 1.7, { kb: 0.8 }));
      later(0.25, () => aoe(P.x, P.z, 4.6, 0.9, { kb: 0.5 }));
    },
    charge() {
      const t = aimTarget(12); void t;
      const [fx, fz] = fwd();
      P.inv = 0.4; SND.play('dash');
      const sx = P.x, sz = P.z;
      moveDash(10, [fx, fz]);
      for (const m of mons.slice()) {
        if (m.dead) continue;
        const px = m.x - sx, pz = m.z - sz, k = clamp(px * fx + pz * fz, 0, 10);
        if (Math.hypot(px - fx * k, pz - fz * k) < 1.8 + m.r) damageMon(m, 1.6, { kb: 1.2, stun: 0.8 });
      }
    },
    quake() {
      const [fx, fz] = fwd();
      const x = P.x + fx * 3, z = P.z + fz * 3;
      P.atkAnim = 0.001; P.atkKind = 'melee';
      later(0.15, () => { aoe(x, z, 7, 3, { kb: 1.4, stun: 1.2 }); boom(x, G.groundAt(x, z) + 0.3, z, 7, 0xffb347); FX.spark(x, G.groundAt(x, z), z, 0x9a7550, 25, 9, 0.9, 0.8, { up: 1.5 }); shake = 0.6; });
    },
    multi() {
      aimTarget(24);
      for (let i = -2; i <= 2; i++) { const a = P.yaw + i * 0.16; shoot({ kind: 'arrow', dx: Math.sin(a), dz: Math.cos(a), sp: 40, life: 0.7, color: 0x9fff9f, mult: 1.15 }); }
      SND.play('shoot');
    },
    backstep() {
      const t = aimTarget(26);
      const [fx, fz] = fwd();
      P.inv = 0.35; P.vy = 6; P.ground = false; SND.play('jump');
      moveDash(8, [-fx, -fz]);
      if (t) faceTo(t.x, t.z);
      const [gx, gz] = fwd();
      later(0.12, () => { shoot({ kind: 'arrow', dx: gx, dz: gz, sp: 46, life: 0.8, color: 0x9fff9f, mult: 2.2, pierce: true, target: t, homing: !!t }); SND.play('shoot'); });
    },
    rain() {
      const [x, z] = skillTargetPos(24);
      FX.tele(x, z, 5, 0.4, 0x9fff9f);
      for (let i = 0; i < 10; i++) later(0.2 + i * 0.18, () => {
        for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, r = Math.random() * 5; FX.spark(x + Math.cos(a) * r, G.groundAt(x, z) + 6, z + Math.sin(a) * r, 0xcfffcf, 1, 14, 0.5, 0.4, { up: -1.5, g: -20 }); }
        aoe(x, z, 5, 0.75, { kb: 0.1 });
      });
      SND.play('shoot');
    },
    fireball() {
      const t = aimTarget(24);
      const [fx, fz] = fwd();
      shoot({ dx: fx, dz: fz, sp: 24, life: 1.1, color: 0xff7a2a, mult: 2.2, splash: 3.6, size: 1.6, target: t, homing: !!t });
      SND.play('magic');
    },
    blink() {
      FX.spark(P.x, P.y + 1, P.z, 0xc9a0ff, 16, 6, 0.6, 0.5);
      const [fx, fz] = fwd();
      P.inv = 0.4;
      moveDash(11, [fx, fz]);
      FX.spark(P.x, P.y + 1, P.z, 0xc9a0ff, 16, 6, 0.6, 0.5);
      FX.ring(P.x, P.y + 0.2, P.z, 0.4, 3, 0xc9a0ff, 0.4);
      SND.play('warp');
    },
    meteor() {
      const [x, z] = skillTargetPos(24);
      FX.tele(x, z, 6.5, 1, 0xff7a2a);
      const y0 = G.groundAt(x, z);
      const s = FX.sprite(0xff7a2a); s.scale.setScalar(4);
      const st = { t: 0 };
      FX.meshes.push({ m: new T.Group(), t: 0, life: 1, upd: (o, k) => { st.t = k; s.position.set(x - 14 * (1 - k), y0 + 30 * (1 - k), z - 6 * (1 - k)); if (Math.random() < 0.9) FX.spark(s.position.x, s.position.y, s.position.z, 0xffb347, 2, 3, 1.2, 0.4, { g: 0 }); if (k >= 1) { s.visible = false; FX.free.push(s); } } });
      later(1, () => { aoe(x, z, 6.5, 5, { kb: 1.5 }); boom(x, y0 + 0.5, z, 7, 0xff7a2a); FX.pillar(x, y0, z, 0xff7a2a, 0.5, 4, 10); shake = 0.8; });
      SND.play('magic');
    },
    storm() {
      P.spin = 3;
      for (let i = 0; i < 12; i++) later(i * 0.25, () => { if (P.dead) return; aoe(P.x, P.z, 5.2, 0.95, { kb: 0.3 }); FX.ring(P.x, P.y + 0.9, P.z, 0.5, 5.2, 0xff3040, 0.3, 0.2); SND.play('swing'); });
    },
    judge() {
      FX.pillar(P.x, P.y, P.z, 0xfff3a0, 1.2, 8, 30);
      later(0.35, () => { aoe(P.x, P.z, 8.5, 4.2, { kb: 1.5, stun: 1.5 }); boom(P.x, P.y + 0.3, P.z, 9, 0xfff3a0); heal(maxHp() * 0.3); });
      SND.play('job');
    },
    gale() {
      for (let w = 0; w < 2; w++) later(w * 0.25, () => { for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + w * 0.17; shoot({ kind: 'arrow', dx: Math.sin(a), dz: Math.cos(a), sp: 36, life: 0.7, color: 0x9fffe0, mult: 1.3, pierce: true }); } SND.play('shoot'); });
      FX.ring(P.x, P.y + 0.5, P.z, 0.5, 8, 0x9fffe0, 0.5);
    },
    head() {
      const t = aimTarget(34);
      P.lockT = 0.45;
      FX.spark(P.x, P.y + 1.4, P.z, 0xff4d6d, 12, 2, 0.6, 0.45, { g: 0 });
      later(0.45, () => { if (t && !t.dead) faceTo(t.x, t.z); const [fx, fz] = fwd(); shoot({ kind: 'arrow', dx: fx, dz: fz, sp: 80, life: 0.5, color: 0xff4d6d, mult: 9, pierce: true, crit: true, size: 2, kb: 1.5 }); SND.play('crit'); shake = 0.3; });
    },
    chain() {
      let cur = aimTarget(22);
      if (!cur) { toast('근처에 적이 없어요', '#ccc'); return false; }
      const hit = new Set();
      let from = { x: P.x, y: P.y + 1.6, z: P.z };
      for (let i = 0; i < 7 && cur; i++) {
        hit.add(cur);
        const to = { x: cur.x, y: cur.y + (cur.model.h || 2) * 0.5, z: cur.z };
        const f = from, c = cur;
        later(i * 0.07, () => { bolt(f, to, 0xbfe4ff); bolt(f, to, 0x7fb0ff); if (!c.dead) damageMon(c, 2.6, { kb: 0.2, stun: 0.3 }); });
        from = to;
        cur = nearestMon(cur.x, cur.z, 11, hit);
      }
      SND.play('magic');
    },
    blizzard() {
      const [x, z] = skillTargetPos(24);
      FX.tele(x, z, 8, 0.4, 0x9fe8ff);
      for (let i = 0; i < 12; i++) later(0.3 + i * 0.25, () => {
        for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28, r = Math.random() * 8; FX.spark(x + Math.cos(a) * r, G.groundAt(x, z) + 5, z + Math.sin(a) * r, 0xe0f8ff, 1, 6, 0.5, 0.6, { up: -1, g: -6 }); }
        aoe(x, z, 8, 0.8, { kb: 0, slow: 1.5 });
      });
      SND.play('magic');
    },
  };
  function useSkill(i) {
    if (P.dead || panelOpen) return;
    const key = J().sk[i];
    if (!key) { if (i === 3 && J().t < 2) toast('2차 전직 후에 쓸 수 있어요!', '#ccc'); else if (S.job === 'novice' && i > 0) toast('전직하면 스킬이 생겨요!', '#ccc'); return; }
    const sd = SK[key];
    if (P.skCD[i] > 0) return;
    if (P.mp < sd.mp) { toast('마나가 부족해요! (2번 물약)', '#8fc8ff'); return; }
    cancelRecall();
    if (P.ride) dismount();
    combatT = 0;
    if (SKF[key]() === false) return;
    P.mp -= sd.mp;
    P.skCD[i] = sd.cd;
    if (!P.atkAnim) { P.atkAnim = 0.001; P.atkKind = J().basic; }
  }

  function usePot(t) {
    if (P.dead || P.potCD > 0) return;
    if (t === 0) {
      if (S.hpPot <= 0) { toast('HP 물약이 없어요! 상점에서 사세요', '#ff8a8a'); return; }
      if (P.hp >= maxHp()) return;
      S.hpPot--; heal(maxHp() * 0.45);
      FX.spark(P.x, P.y + 1.2, P.z, 0xff6b7a, 12, 3, 0.5, 0.6, { up: 1.5, g: 0 });
    } else {
      if (S.mpPot <= 0) { toast('MP 물약이 없어요! 상점에서 사세요', '#8fc8ff'); return; }
      if (P.mp >= maxMp()) return;
      S.mpPot--; P.mp = Math.min(maxMp(), P.mp + maxMp() * 0.55);
      FX.spark(P.x, P.y + 1.2, P.z, 0x6bb0ff, 12, 3, 0.5, 0.6, { up: 1.5, g: 0 });
    }
    P.potCD = 0.8;
    SND.play('buy');
  }

  function inTown(x, z) { return Math.hypot(x == null ? P.x : x, z == null ? P.z : z) < W.TOWN_R + 3; }
  function floorAt(x, z) { const g = G.groundAt(x, z); return g < W.WATER - 1.05 ? W.WATER - 1.05 : g; }
  function cancelRecall() { if (P.recall > 0) { P.recall = 0; $('#recall').classList.add('hide'); } }
  function startRecall() {
    if (P.dead || inTown() || P.recall > 0) return;
    P.recall = 3;
    $('#recall').classList.remove('hide');
    SND.play('warp');
  }

  /* ================= 몬스터 AI ================= */
  function updateMons(dt) {
    const pIn = inTown();
    for (let i = mons.length - 1; i >= 0; i--) {
      const m = mons[i];
      m.t += dt;
      const md = m.model;
      if (m.dead) {
        m.deadT += dt;
        const k = m.deadT / 0.7;
        md.root.scale.setScalar(md.baseScale * Math.max(0.01, 1 - k));
        md.root.rotation.y += dt * 12;
        md.root.position.y = m.y + k * 1.5;
        if (k >= 1) {
          FX.spark(m.x, m.y + 1, m.z, 0xffffff, 10, 5, 0.6, 0.4);
          if (m.slot) { m.slot.m = null; m.slot.t = 15; }
          removeMon(m);
        }
        continue;
      }
      if (m.spawnT < 1) { m.spawnT += dt; md.root.scale.setScalar(md.baseScale * Math.min(1, m.spawnT / 0.4)); }
      if (m.flashT > 0) { m.flashT -= dt; if (m.flashT <= 0) G.flash(md, false); }
      if (m.sayT > 0) { m.sayT -= dt; if (m.sayT <= 0) m.plate.say.style.display = 'none'; }
      if (m.boss) { bossAI(m, dt, pIn); }
      else monAI(m, dt, pIn);
      // 넉백
      m.x += m.kx * dt; m.z += m.kz * dt;
      m.kx *= Math.exp(-8 * dt); m.kz *= Math.exp(-8 * dt);
      // 안전지대 밀어내기
      const dd = Math.hypot(m.x, m.z), lim = W.TOWN_R + 4 + m.r;
      if (dd < lim) { m.x *= lim / dd; m.z *= lim / dd; }
      if (!m.boss) G.collide(m, m.r * 0.6);
      m.y = Math.max(G.groundAt(m.x, m.z), W.WATER - 0.8);
      md.root.position.set(m.x, m.y + (m.hop || 0), m.z);
      let dy = angDiff(m.yaw, md.root.rotation.y);
      md.root.rotation.y += dy * Math.min(1, dt * 10);
      // 체력바
      if (m.plate) {
        const pct = m.hp / m.max;
        if (pct !== m.plate.last) { m.plate.bar.style.width = (pct * 100).toFixed(1) + '%'; m.plate.last = pct; }
      }
    }
    // 몬스터끼리 겹침 방지
    for (let i = 0; i < mons.length; i++) for (let j = i + 1; j < mons.length; j++) {
      const a = mons[i], b = mons[j];
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dz = b.z - a.z, rr = (a.r + b.r) * 0.75, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-4) {
        const d = Math.sqrt(d2), p = ((rr - d) / d) * 0.5;
        if (!a.boss) { a.x -= dx * p; a.z -= dz * p; }
        if (!b.boss) { b.x += dx * p; b.z += dz * p; }
      }
    }
  }

  function moveToward(m, tx, tz, sp, dt) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const s = Math.min(d, sp * dt * (m.slowT > 0 ? 0.45 : 1));
    m.x += (dx / d) * s; m.z += (dz / d) * s;
    m.yaw = Math.atan2(dx, dz);
    return d;
  }

  function monAI(m, dt, pIn) {
    const def = m.def;
    const dP = Math.hypot(P.x - m.x, P.z - m.z);
    const dH = Math.hypot(m.home.x - m.x, m.home.z - m.z);
    let moving = false;
    if (m.slowT > 0) m.slowT -= dt;
    if (m.stunT > 0) {
      m.stunT -= dt;
      if (Math.random() < 0.2) FX.spark(m.x, m.y + (m.model.h || 2) + 0.2, m.z, 0xffff80, 1, 1, 0.4, 0.4, { g: 0 });
      G.animMonster(m.model, m.t, false, 0, dt);
      return;
    }
    if (m.atkCD > 0) m.atkCD -= dt;
    switch (m.state) {
      case 'idle':
        m.st -= dt;
        if (m.st <= 0) {
          m.st = rand(2, 5);
          const a = Math.random() * 6.28, r = Math.random() * 6;
          m.wx = m.home.x + Math.cos(a) * r; m.wz = m.home.z + Math.sin(a) * r;
          if (G.groundAt(m.wx, m.wz) < W.WATER + 0.2) { m.wx = m.x; m.wz = m.z; }
        }
        if (moveToward(m, m.wx, m.wz, def.spd * 0.35, dt) > 0.2) moving = true;
        if (!P.dead && !pIn && dP < 11 + (m.lv > S.lv + 3 ? 4 : 0)) { m.state = 'chase'; if (Math.random() < 0.35) say(m, pick(def.say)); }
        break;
      case 'chase': {
        if (P.dead || pIn || dH > 38) { m.state = 'return'; break; }
        const reach = def.rng + m.r * 0.3;
        if (dP > reach) { moveToward(m, P.x, P.z, def.spd, dt); moving = true; }
        else { m.yaw = Math.atan2(P.x - m.x, P.z - m.z); if (m.atkCD <= 0) { m.state = 'attack'; m.atkT = 0; } }
        break;
      }
      case 'attack': {
        m.atkT += dt;
        m.yaw = Math.atan2(P.x - m.x, P.z - m.z);
        const wind = def.ranged ? 0.5 : 0.45;
        if (m.atkT >= wind && !m.didHit) {
          m.didHit = true;
          if (def.ranged) {
            const dx = P.x - m.x, dz = P.z - m.z, l = Math.hypot(dx, dz) || 1;
            shoot({ enemy: true, owner: m, x: m.x, y: m.y + (m.model.h || 2) * 0.6, z: m.z, dx: dx / l, dz: dz / l, sp: 15, life: 1.4, color: def.ranged, dmg: monDmg(m.lv) * def.dmg, size: 0.9 });
          } else if (dP < def.rng + m.r * 0.3 + 1.2) {
            hurtP(monDmg(m.lv) * def.dmg, m);
          }
        }
        if (m.atkT >= wind + 0.35) { m.state = 'chase'; m.didHit = false; m.atkCD = rand(1.1, 1.7); }
        break;
      }
      case 'return':
        if (moveToward(m, m.home.x, m.home.z, def.spd * 1.3, dt) < 1) { m.state = 'idle'; m.hp = m.max; }
        moving = true;
        m.hp = Math.min(m.max, m.hp + m.max * dt * 0.3);
        break;
    }
    const atkK = m.state === 'attack' ? clamp(m.atkT / 0.8, 0, 1) : 0;
    G.animMonster(m.model, m.t, moving, atkK, dt);
  }

  /* ---- 보스 AI ---- */
  let bossShown = null;
  function bossUI(m) {
    if (m === bossShown) return;
    bossShown = m;
    $('#boss').classList.toggle('hide', !m);
    if (m) $('#bN').textContent = '👑 Lv.' + m.lv + ' ' + m.def.n;
  }
  /* ---- 보스 연출: 등장 컷인, 발밑 마법진, 눈빛, 분노 ---- */
  const bintro = $('#bintro');
  function bossIntro(m) {
    const def = m.def;
    bintro.querySelector('b').textContent = def.n;
    bintro.querySelector('span').textContent = def.ep || '';
    bintro.querySelector('i').textContent = 'Lv.' + m.lv + ' 필드 보스';
    bintro.classList.remove('go'); void bintro.offsetWidth; bintro.classList.add('go');
    SND.play('roar');
    shake = Math.max(shake, 0.8);
    m.model.roar = 1.5;
    FX.ring(m.x, m.y + 0.3, m.z, 1, 20, m.model.aura || 0xff3030, 1);
    FX.spark(m.x, m.y + 1, m.z, m.model.aura || 0xff3030, 40, 12, 0.9, 1.2, { up: 1.5 });
  }
  const runeTex = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.translate(128, 128); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.stroke();
    g.beginPath(); g.arc(0, 0, 58, 0, 7); g.stroke();
    g.lineWidth = 4; g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = (i * 2 * 2 * Math.PI) / 5 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 100, Math.sin(a) * 100); }
    g.stroke();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; g.save(); g.rotate(a); g.fillRect(-3, -116, 6, i % 2 ? 10 : 16); g.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  function updateBossFx(dt) {
    for (const s of G.BOSS_SPOTS) {
      const m = s.m;
      if (!s.rune) {
        s.rune = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: runeTex, color: G.C(0xff3030), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
        s.rune.rotation.x = -Math.PI / 2; scene.add(s.rune);
      }
      const alive = m && !m.dead;
      const near = alive && Math.hypot(m.x - P.x, m.z - P.z) < 90;
      s.rune.visible = !!near;
      if (!near) continue;
      const md = m.model, act = m.state !== 'idle' && m.state !== 'return', rage = m.phase === 2;
      const ac = rage ? 0xff2a1a : md.aura || 0xff3030;
      s.rune.material.color.copy(G.C(ac));
      s.rune.material.opacity += ((act ? 0.85 : 0.35) * (0.8 + Math.sin(time * (rage ? 9 : 3)) * 0.2) - s.rune.material.opacity) * Math.min(1, dt * 4);
      const rs = m.r * (rage ? 4.6 : 3.8);
      s.rune.scale.setScalar(rs);
      s.rune.position.set(m.x, G.groundAt(m.x, m.z) + 0.12, m.z);
      s.rune.rotation.z += dt * (rage ? 1.6 : 0.4);
      if (md.eyeM) md.eyeM.emissiveIntensity = (rage ? 6 : act ? 4 : 2.6) + Math.sin(time * (rage ? 14 : 4)) * (rage ? 1.6 : 0.5);
      if (md.roar > 0) md.roar = Math.max(0, md.roar - dt);
      const tgt = md.baseScale * (rage ? 1.12 : 1) * (1 + Math.sin(Math.min(1, md.roar || 0) * Math.PI) * 0.08);
      md.root.scale.setScalar(md.root.scale.x + (tgt - md.root.scale.x) * Math.min(1, dt * 6));
      if (Math.random() < (rage ? 0.9 : act ? 0.45 : 0.15)) {
        const a = Math.random() * 6.283, r = Math.random() * rs * 0.45;
        FX.spark(m.x + Math.cos(a) * r, G.groundAt(m.x, m.z) + 0.2, m.z + Math.sin(a) * r, rage ? (Math.random() < 0.5 ? 0xff3a1a : 0xffa020) : ac, 1, 0.6, rage ? 0.8 : 0.6, 1.4, { up: rage ? 5 : 3, g: -1 });
      }
    }
  }
  function bossAI(m, dt, pIn) {
    const def = m.def;
    const dP = Math.hypot(P.x - m.x, P.z - m.z);
    const dH = Math.hypot(m.home.x - m.x, m.home.z - m.z);
    let moving = false;
    if (m.slowT > 0) m.slowT -= dt;
    if (m.atkCD > 0) m.atkCD -= dt;
    if (m.state === 'idle') {
      if (!P.dead && !pIn && dP < 26) { m.state = 'chase'; m.atkCD = Math.max(m.atkCD, 2.2); say(m, pick(def.say)); bossIntro(m); }
    } else if (m.state === 'return') {
      moveToward(m, m.home.x, m.home.z, def.spd * 2, dt); moving = true;
      m.hp = Math.min(m.max, m.hp + m.max * dt * 0.2);
      if (dH < 1) { m.state = 'idle'; m.phase = 1; }
    } else {
      if (P.dead || pIn || dH > 48) { m.state = 'return'; m.jump = null; m.chargeT = 0; }
      else {
        if (m.phase === 1 && m.hp < m.max * 0.5) { m.phase = 2; say(m, def.rage || '크아아!!'); toast('🔥 ' + def.n + ' 분노! 공격이 거세진다!', '#ff6a3d'); FX.ring(m.x, m.y + 0.5, m.z, 1, 18, 0xff2020, 0.9); FX.pillar(m.x, m.y, m.z, 0xff3020, 1.4, def.r * 1.2, 16); SND.play('roar'); shake = Math.max(shake, 0.9); m.model.roar = 1.3; }
        const rage = m.phase === 2 ? 0.7 : 1;
        if (m.jump) {
          const j = m.jump; j.t += dt;
          const k = Math.min(1, j.t / j.dur);
          m.x = j.sx + (j.tx - j.sx) * k; m.z = j.sz + (j.tz - j.sz) * k;
          m.hop = Math.sin(k * Math.PI) * 9;
          if (k >= 1) { m.hop = 0; m.jump = null; bossHitCircle(j.tx, j.tz, 6.5, 1.8, m); boom(j.tx, m.y + 0.3, j.tz, 7, 0x7ed957); shake = 0.7; }
        } else if (m.chargeT > 0) {
          m.chargeT -= dt;
          if (m.chargeT < m.chargeDur) {
            const sp = 30 * dt;
            m.x += Math.sin(m.yaw) * sp; m.z += Math.cos(m.yaw) * sp; moving = true;
            if (dP < m.r + 1.5 && !m.chargeHit) { m.chargeHit = true; hurtP(monDmg(m.lv) * 2.2, m); }
            if (Math.random() < 0.6) FX.spark(m.x, m.y + 0.5, m.z, 0xd2a35f, 2, 4, 1, 0.5, { up: 0.8 });
          }
        } else {
          m.patT -= dt;
          if (m.patT <= 0) { bossPattern(m); m.patT = rand(3, 4.5) * rage; }
          else if (dP > def.r + 2) { moveToward(m, P.x, P.z, def.spd, dt); moving = true; }
          else {
            m.yaw = Math.atan2(P.x - m.x, P.z - m.z);
            if (m.atkCD <= 0) { m.atkCD = 1.6 * rage; m.atkT = 0.001; later(0.45, () => { if (!m.dead && Math.hypot(P.x - m.x, P.z - m.z) < def.r + 3) hurtP(monDmg(m.lv) * 1.5, m); }); }
          }
        }
      }
    }
    if (m.atkT > 0) { m.atkT += dt; if (m.atkT > 0.8) m.atkT = 0; }
    G.animMonster(m.model, m.t, moving, m.atkT > 0 ? m.atkT / 0.8 : 0, dt);
    if (m.state !== 'idle' && m.state !== 'return' && dP < 50) bossUI(m);
    else if (bossShown === m) bossUI(null);
  }
  function bossHitCircle(x, z, r, mult, m) {
    if (!m.dead && Math.hypot(P.x - x, P.z - z) < r && P.y - floorAt(P.x, P.z) < 1.2) hurtP(monDmg(m.lv) * mult, m);
  }
  function bossPattern(m) {
    const def = m.def, p = pick(def.pats);
    const dmg = monDmg(m.lv);
    if (p === 'jump') {
      const tx = P.x, tz = P.z;
      FX.tele(tx, tz, 6.5, 1.1, 0xff3030);
      m.jump = { sx: m.x, sz: m.z, tx, tz, t: 0, dur: 1.1 };
      say(m, '점심시간이다!');
    } else if (p === 'slam') {
      const tx = m.x + Math.sin(m.yaw) * 4, tz = m.z + Math.cos(m.yaw) * 4;
      FX.tele(tx, tz, 7, 1, 0xff3030);
      m.atkT = 0.001;
      later(1, () => { if (m.dead) return; bossHitCircle(tx, tz, 7, 1.9, m); boom(tx, G.groundAt(tx, tz) + 0.3, tz, 7, 0xffa040); shake = 0.6; });
    } else if (p === 'circles') {
      const n = m.phase === 2 ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const x = P.x + (i ? rand(-7, 7) : 0), z = P.z + (i ? rand(-7, 7) : 0);
        FX.tele(x, z, 3.4, 1.3, 0xff5030);
        later(1.3, () => { if (m.dead) return; bossHitCircle(x, z, 3.4, 1.2, m); FX.spark(x, G.groundAt(x, z) + 0.5, z, m.kind === 'dragon' ? 0x9fe8ff : 0xffa040, 12, 8, 0.8, 0.5, { up: 1.5 }); FX.ring(x, G.groundAt(x, z) + 0.2, z, 0.3, 3.4, 0xffffff, 0.35); });
      }
      SND.play('magic');
    } else if (p === 'ring') {
      const n = m.phase === 2 ? 24 : 16;
      const col = m.kind === 'dragon' ? 0x9fe8ff : m.kind === 'pharaoh' ? 0xffd23f : m.kind === 'treant' ? 0x9fff6b : 0x7ed957;
      m.atkT = 0.001;
      for (let w = 0; w < (m.phase === 2 ? 2 : 1); w++) later(0.4 + w * 0.5, () => {
        if (m.dead) return;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + w * 0.13; shoot({ enemy: true, owner: m, x: m.x, y: m.y + 1.4, z: m.z, dx: Math.sin(a), dz: Math.cos(a), sp: 13, life: 2.4, color: col, dmg: dmg * 1.1, size: 1.2 }); }
        SND.play('shoot');
      });
    } else if (p === 'summon') {
      say(m, '얘들아 나와라!');
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28;
        const mm = spawnMon(def.minion, Math.max(1, m.lv - 3), m.x + Math.cos(a) * 6, m.z + Math.sin(a) * 6, null, null, { minion: true });
        mm.state = 'chase'; mm.home = { x: m.home.x, z: m.home.z };
      }
    } else if (p === 'charge' || p === 'breath') {
      m.yaw = Math.atan2(P.x - m.x, P.z - m.z);
      if (p === 'charge') {
        FX.teleLine(m.x, m.z, m.yaw, 24, m.r * 2 + 1, 1, 0xff3030);
        m.chargeT = 1.8; m.chargeDur = 0.8; m.chargeHit = false;
        say(m, '돌격!!');
      } else {
        const yaw = m.yaw, x0 = m.x, z0 = m.z;
        FX.teleLine(x0, z0, yaw, 20, 8, 1, 0x7fd0ff);
        say(m, '출근해라아아!');
        later(1, () => {
          if (m.dead) return;
          for (let i = 0; i < 40; i++) { const k = Math.random(); FX.spark(x0 + Math.sin(yaw) * 20 * k + rand(-3, 3) * k, m.y + 3 - k * 2, z0 + Math.cos(yaw) * 20 * k + rand(-3, 3) * k, 0xbfefff, 1, 5, 1.6, 0.6, { g: 0 }); }
          const px = P.x - x0, pz = P.z - z0, k = px * Math.sin(yaw) + pz * Math.cos(yaw);
          if (k > 0 && k < 20 && Math.abs(px * Math.cos(yaw) - pz * Math.sin(yaw)) < 4) hurtP(dmg * 2.4, m);
          SND.play('boom');
        });
      }
    }
  }

  /* ================= 펫 ================= */
  let hitStop = 0, combatT = 99;
  const pet = { m: null, x: 0, z: 5, y: 0, yaw: 0, atkT: 1, hop: 0 };
  function buildPet() {
    if (pet.m) scene.remove(pet.m.root);
    pet.m = null;
    if (S.pet) {
      pet.m = G.makePet(S.pet);
      scene.add(pet.m.root);
      pet.x = P.x + 1.2; pet.z = P.z - 1.2; pet.y = P.y;
      pet.m.root.position.set(pet.x, pet.y, pet.z);
      if (state === 'play') FX.spark(pet.x, pet.y + 0.6, pet.z, 0xff8fd0, 14, 4, 0.5, 0.6, { up: 1 });
    }
    updatePetBadge();
  }
  function updatePetBadge() {
    const el = $('#petB');
    if (!el) return;
    const p = S.pet && G.PET[S.pet];
    el.style.display = p ? 'block' : 'none';
    if (p) el.innerHTML = p.ic + ' <span style="color:' + G.RAR[p.r].c + '">' + p.n + '</span> <span style="color:var(--gold)">' + '★'.repeat(petStars(p.id)) + '</span>';
  }
  function updatePet(dt) {
    if (!pet.m) return;
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    const back = P.ride ? 2.6 : 1.7;
    const tx = P.x - sy * back + cy * 1.3, tz = P.z - cy * back - sy * 1.3;
    const dx = tx - pet.x, dz = tz - pet.z, d = Math.hypot(dx, dz);
    if (d > 30) { pet.x = tx; pet.z = tz; FX.spark(pet.x, P.y + 0.6, pet.z, 0xffffff, 10, 3, 0.5, 0.4); }
    let moving = false;
    if (d > 0.3) {
      const step = Math.min(d, Math.min(d * 3.2, P.ride ? 34 : 17) * dt);
      pet.x += (dx / d) * step; pet.z += (dz / d) * step;
      pet.yaw = Math.atan2(dx, dz);
      moving = d > 0.7;
    } else pet.yaw += angDiff(P.yaw, pet.yaw) * Math.min(1, dt * 4);
    const gy = Math.max(G.groundAt(pet.x, pet.z), W.WATER - 0.25) + (pet.m.fly || 0);
    pet.y += (gy - pet.y) * Math.min(1, dt * 10);
    // 공격
    pet.atkT -= dt;
    if (pet.atkT <= 0) {
      pet.atkT = 0.3;
      if (combatT < 5 && !inTown() && !P.dead) {
        const t = nearestMon(pet.x, pet.z, 14);
        if (t) {
          const p = G.PET[S.pet], r = G.RAR[p.r];
          const mult = r.atk * (1 + 0.15 * (petStars(p.id) - 1));
          const l = Math.hypot(t.x - pet.x, t.z - pet.z) || 1;
          pet.yaw = Math.atan2(t.x - pet.x, t.z - pet.z);
          const fire = p.id === 'dragon';
          shoot({ x: pet.x, y: pet.y + 0.6, z: pet.z, dx: (t.x - pet.x) / l, dz: (t.z - pet.z) / l, sp: 24, life: 1, color: fire ? 0xff7a2a : r.hex, mult, size: fire ? 0.9 : 0.6, target: t, homing: true, kb: 0.1 });
          pet.atkT = 1.15; pet.hop = 1;
        }
      }
    }
    if (pet.hop > 0) pet.hop = Math.max(0, pet.hop - dt * 4);
    const pm = pet.m;
    pm.root.position.set(pet.x, pet.y + Math.sin(pet.hop * Math.PI) * 0.3, pet.z);
    pm.root.rotation.y += angDiff(pet.yaw, pm.root.rotation.y) * Math.min(1, dt * 10);
    G.animPet(pm, time, moving, dt);
    if (pm.sparkle && Math.random() < 0.12) FX.spark(pet.x + rand(-0.4, 0.4), pet.y + rand(0.3, 1.2), pet.z + rand(-0.4, 0.4), pm.sparkle, 1, 0.6, 0.35, 0.6, { g: 0.5 });
    if (!moving && Math.random() < 0.003) FX.spark(pet.x, pet.y + (pm.h || 1) + 0.2, pet.z, 0xff6b9a, 3, 1, 0.45, 0.9, { up: 1.5, g: 1 });
  }

  /* ================= 탈것 ================= */
  const mountCache = {};
  let mountM = null;
  function toggleRide() { if (P.ride) dismount(); else mountUp(); }
  function mountUp() {
    if (P.dead || P.ride || panelOpen) return;
    if (!S.mount) { toast('마구간지기에게서 탈것을 먼저 구해요! 🐴', '#ffd23f'); return; }
    const md = G.MOUNT[S.mount];
    if (P.swim && !md.water) { toast('물속에서는 탈 수 없어요!', '#8fc8ff'); return; }
    mountM = mountCache[S.mount] || (mountCache[S.mount] = G.makeMount(S.mount));
    player.add(mountM.root);
    P.ride = true;
    cancelRecall();
    FX.spark(P.x, P.y + 1, P.z, 0xffffff, 18, 6, 1, 0.5, { up: 1 });
    FX.ring(P.x, P.y + 0.2, P.z, 0.4, 3, 0xffffff, 0.4);
    SND.play('jump');
  }
  function dismount(silent) {
    if (!P.ride) return;
    if (mountM) player.remove(mountM.root);
    P.ride = false;
    if (PH) PH.root.position.y = 0;
    if (!silent) { FX.spark(P.x, P.y + 1, P.z, 0xffffff, 12, 5, 0.8, 0.4, { up: 1 }); }
  }

  /* ================= 코인 ================= */
  const coinGeo = new T.CylinderGeometry(0.2, 0.2, 0.06, 14); coinGeo.rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({ color: G.C(0xffd23f), metalness: 0.3, roughness: 0.35, emissive: G.C(0xffb000), emissiveIntensity: 0.55 });
  const coins = [], coinPool = [];
  let coinSndT = 0;
  function dropCoins(x, y, z, n) {
    for (let i = 0; i < n && coins.length < 80; i++) {
      const c = coinPool.pop() || new T.Mesh(coinGeo, coinMat);
      c.castShadow = true;
      c.position.set(x, y, z);
      scene.add(c);
      coins.push({ m: c, vx: rand(-4, 4), vy: rand(5, 9), vz: rand(-4, 4), t: -i * 0.03 });
    }
  }
  function updateCoins(dt) {
    coinSndT -= dt;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i], m = c.m;
      c.t += dt;
      m.rotation.y += dt * 12;
      if (c.t < 0.75) {
        c.vy -= 25 * dt;
        m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt;
        const g = G.groundAt(m.position.x, m.position.z) + 0.2;
        if (m.position.y < g) { m.position.y = g; c.vy = Math.abs(c.vy) * 0.4; c.vx *= 0.6; c.vz *= 0.6; }
      } else {
        const dx = P.x - m.position.x, dy = P.y + 1.2 - m.position.y, dz = P.z - m.position.z, d = Math.hypot(dx, dy, dz);
        const sp = Math.min(d, (12 + (c.t - 0.75) * 50) * dt);
        m.position.x += (dx / d) * sp; m.position.y += (dy / d) * sp; m.position.z += (dz / d) * sp;
        if (d < 0.7 || c.t > 3) {
          scene.remove(m); coinPool.push(m); coins.splice(i, 1);
          FX.spark(m.position.x, m.position.y, m.position.z, 0xffd23f, 2, 2, 0.4, 0.25);
          if (coinSndT <= 0) { SND.play('coin'); coinSndT = 0.07; }
        }
      }
    }
  }

  /* ---- 설정 버튼 ---- */
  function updateSoundBtn() { const b = $('#bSnd'); if (b) b.textContent = SND.on ? '🔊' : '🔇'; }
  $('#bSnd').addEventListener('click', (e) => { e.stopPropagation(); SND.on = !SND.on; S.sound = SND.on; updateSoundBtn(); save(); });
  $('#bGfx').addEventListener('click', (e) => { e.stopPropagation(); S.gfx = S.gfx === 'high' ? 'low' : 'high'; applyGfx(); toast(S.gfx === 'high' ? '✨ 고화질 (' + G.gpuName + ' · 빛 번짐, 고해상도 그림자)' : '⚡ 빠르게 (부드러운 움직임 우선)'); save(); });

  /* ---- 펫 뽑기 ---- */
  const eggPrice = () => 200 + S.lv * 50;
  let lastHatch = null, hatching = false;
  function rollPet() {
    let tot = 0;
    for (const k in G.RAR) tot += G.RAR[k].w;
    let r = Math.random() * tot, rar = 'N';
    for (const k in G.RAR) { r -= G.RAR[k].w; if (r <= 0) { rar = k; break; } }
    const list = G.PETS.filter((p) => p.r === rar);
    return list[Math.floor(Math.random() * list.length)].id;
  }
  function hatch(n) {
    if (hatching) return;
    const cost = n === 10 ? eggPrice() * 9 : eggPrice();
    if (S.gold < cost) return;
    S.gold -= cost;
    const res = [];
    for (let i = 0; i < n; i++) { const id = rollPet(); const had = S.pets[id] || 0; S.pets[id] = had + 1; res.push({ id, isNew: !had }); }
    const firstPet = !S.pet;
    if (firstPet) S.pet = res[0].id;
    lastHatch = res; hatching = true;
    SND.play('magic');
    renderPanel();
    setTimeout(() => {
      hatching = false;
      const best = Math.max(...res.map((r) => Object.keys(G.RAR).indexOf(G.PET[r.id].r)));
      SND.play(best >= 3 ? 'job' : 'ok');
      if (best >= 3) { shake = 0.4; FX.pillar(P.x, P.y, P.z, best === 4 ? 0xff4d6d : 0xffa83d, 1.4, 2, 16); }
      if (firstPet) buildPet(); else updatePetBadge();
      if (panelOpen === 'pet') renderPanel();
      questCheck();
    }, 950);
    save();
  }
  const BN = { gold: '골드', xp: '경험치', atk: '공격력', hp: '체력' };
  function bonusText(p, st) { return Object.keys(p.b).map((k) => BN[k] + ' +' + Math.round(p.b[k] * (1 + 0.25 * (Math.max(1, st) - 1)) * 100) + '%').join(' · '); }

  /* ================= 퀘스트 ================= */
  function questDone() {
    const q = questDef(S.quest);
    switch (q.t) {
      case 'lv': return S.lv >= q.n;
      case 'job': return JOBS[S.job].t >= q.n;
      case 'pet': return Object.keys(S.pets).length >= 1;
      case 'mount': return S.mounts.length >= 1;
      case 'find': return anyFound();
      case 'enh': return S.wbest >= q.n || S.wp >= q.n;
      default: return S.qprog >= q.n;
    }
  }
  function questProg() {
    const q = questDef(S.quest);
    if (q.t === 'lv') return Math.min(S.lv, q.n) + ' / ' + q.n;
    if (q.t === 'job') return questDone() ? '완료' : '교관 찾아가기';
    if (q.t === 'pet' || q.t === 'mount' || q.t === 'find') return questDone() ? '완료' : '0 / 1';
    if (q.t === 'enh') return '+' + Math.min(Math.max(S.wp, S.wbest), q.n) + ' / +' + q.n;
    return Math.min(S.qprog, q.n) + ' / ' + q.n;
  }
  let qWasDone = false;
  function questEvent(m) {
    const q = questDef(S.quest);
    let ok = false;
    if (q.t === 'kill' && m.kind === q.kind) ok = true;
    if (q.t === 'biome' && !m.boss && G.biomeAt(m.x, m.z) === q.b) ok = true;
    if (q.t === 'boss' && m.kind === q.kind) ok = true;
    if (q.t === 'any' && !m.boss) ok = true;
    if (ok && S.qprog < q.n) S.qprog++;
    questCheck();
  }
  function questCheck() {
    const d = questDone();
    if (d && !qWasDone) { toast('📜 퀘스트 완료! 촌장님께 보고하세요', '#ffd23f'); SND.play('ok'); }
    qWasDone = d;
  }

  /* ================= 패널 (NPC) ================= */
  let panelOpen = null, curMaster = null;
  const card = $('#card');
  function openPanel(id) {
    panelOpen = id;
    $('#panel').classList.remove('hide');
    for (const k in keys) keys[k] = false;
    renderPanel();
  }
  function closePanel() {
    panelOpen = null;
    $('#panel').classList.add('hide');
    canvas.focus();
  }
  $('#panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
  function head(title, who, sayText) {
    return '<button class="btn g x" data-a="close" aria-label="닫기">✕</button><h2>' + title + '</h2><div class="who">' + who + '</div>' + (sayText ? '<div class="say">' + sayText + '</div>' : '');
  }
  function statLine(j) {
    return '<ul><li>공격력 ×' + j.atk + '</li><li>체력 ×' + j.hp + '</li><li>마나 ×' + j.mp + '</li>' + (j.dr ? '<li>받는 피해 -' + Math.round(j.dr * 100) + '%</li>' : '') + (j.ls ? '<li>흡혈 ' + Math.round(j.ls * 100) + '%</li>' : '') + (j.crit ? '<li>치명타 +' + Math.round(j.crit * 100) + '%</li>' : '') + (j.aspd ? '<li>공격 속도 +' + Math.round((1 / j.aspd - 1) * 100) + '%</li>' : '') + '</ul>';
  }
  function renderPanel() {
    const id = panelOpen;
    let h = '';
    if (id === 'job') {
      const j = J(), M = curMaster || MJ[j.t === 0 ? 'warrior' : (JOBS[S.job].from || S.job)];
      let opts = [], msg, can = false;
      const mine = j.t >= 1 && (JOBS[S.job].from || S.job) === M.job;
      if (j.t === 0) {
        opts = [M.job]; can = S.lv >= 10;
        const others = MASTERS.filter((x) => x !== M).map((x) => x.ic + ' ' + x.short + '(' + x.where + ')').join(', ');
        msg = (S.lv >= 10 ? '오, 눈빛이 좋은데? <b>' + JOBS[M.job].n + '</b>의 길을 걷겠다면 가르쳐 주지. <b>한 번 고르면 되돌릴 수 없다!</b>' : '아직은 일러. <b>레벨 10</b>이 되면 다시 와. (지금 Lv.' + S.lv + ')') + '<br><span style="color:var(--dim)">다른 직업이 좋다면 다른 교관을 찾아가: ' + others + '</span>';
      } else if (!mine) {
        const my = MJ[JOBS[S.job].from || S.job];
        msg = '너는 이미 다른 길을 걷고 있구나. 2차 전직은 네 스승 <b>' + my.ic + ' ' + my.n + '</b>에게 받아야 해. (' + my.where + ')';
      } else if (j.t === 1) { opts = Object.keys(JOBS).filter((k) => JOBS[k].from === S.job); can = S.lv >= 30; msg = S.lv >= 30 ? '많이 강해졌구나. 이제 <b>2차 전직</b>을 고를 때다!' : '2차 전직은 <b>레벨 30</b>부터야. 계속 단련해! (지금 Lv.' + S.lv + ')'; }
      else msg = '이제 내가 가르칠 건 없어. 남은 건 너 자신과의 싸움뿐이다.';
      h = head(M.ic + ' ' + M.short + ' ' + M.n, M.quote, msg + '<br>현재 직업: <b>' + j.n + '</b>');
      if (opts.length) {
        h += '<div class="opts">' + opts.map((k) => {
          const o = JOBS[k];
          return '<div class="opt"><h3>' + o.ic + ' ' + o.n + '</h3><p>' + o.d + '</p>' + statLine(o) + '<p>스킬: ' + o.sk.map((s) => SK[s].ic + ' ' + SK[s].n).join(', ') + '</p><button class="btn ' + (can ? '' : 'g') + '" data-a="job" data-k="' + k + '" ' + (can ? '' : 'disabled') + '>' + o.n + '(으)로 전직</button></div>';
        }).join('') + '</div>';
      }
    } else if (id === 'smith') {
      h = head('🔨 대장장이 망치씨', '"강화는 운이야! 근데 터지면 내 탓 아님~"', '+10부터는 실패하면 <b class="bad">장비가 터질 수도</b> 있어. 파괴방지권을 쓰면 안 터져!');
      h += enhCard('w') + enhCard('a');
      h += '<div class="msg" id="enhMsg"></div>';
    } else if (id === 'shop') {
      h = head('🛒 잡화상 알뜰이', '"싸다 싸! 골드만 있으면 다 돼요~"', '보유 골드: <b style="color:var(--gold)">' + fmt(S.gold) + '</b>');
      const items = [
        ['hp', '❤️', 'HP 물약', '체력 45% 회복 (단축키 1) · 보유 ' + S.hpPot, potPrice()],
        ['mp', '💙', 'MP 물약', '마나 55% 회복 (단축키 2) · 보유 ' + S.mpPot, mpPotPrice()],
        ['sc', '📜', '파괴방지권', '+10 이상 강화 실패 시 파괴 방지 · 보유 ' + S.scroll, scrollPrice()],
      ];
      h += items.map(([k, ic, n, d, pr]) => '<div class="item"><div class="ic">' + ic + '</div><div class="tx"><b>' + n + '</b><div>' + d + '</div><div style="color:var(--gold)">🪙 ' + fmt(pr) + '</div></div><button class="btn" data-a="buy" data-k="' + k + '" data-n="1" ' + (S.gold < pr ? 'disabled' : '') + '>1개</button>' + (k !== 'sc' ? '<button class="btn b" data-a="buy" data-k="' + k + '" data-n="10" ' + (S.gold < pr * 10 ? 'disabled' : '') + '>10개</button>' : '') + '</div>').join('');
    } else if (id === 'pet') {
      h = head('🐾 펫 조련사 멍냥 박사', '"알에서 뭐가 나올지는 나도 몰라~"', '펫은 옆에서 같이 싸우고 보너스도 줘요. 같은 펫이 또 나오면 <b style="color:var(--gold)">★</b>이 올라가 더 강해져요! (최대 ★5)');
      const ep = eggPrice();
      h += '<div class="gacha"><div class="egg ' + (hatching ? 'shake' : '') + '">' + (hatching ? '🥚' : '🥚') + '</div><div style="flex:1;min-width:160px"><b style="font:20px Jua,sans-serif">네온 펫 알</b><div style="color:var(--dim);font-size:13px">보유 골드 <b style="color:var(--gold)">' + fmt(S.gold) + '</b></div></div><button class="btn" data-a="hatch" data-n="1" ' + (S.gold < ep || hatching ? 'disabled' : '') + '>1개 🪙' + fmt(ep) + '</button><button class="btn p" data-a="hatch" data-n="10" ' + (S.gold < ep * 9 || hatching ? 'disabled' : '') + '>10개 🪙' + fmt(ep * 9) + ' (1개 덤)</button><div class="rates">확률: ' + Object.keys(G.RAR).map((k) => '<span style="color:' + G.RAR[k].c + '">' + k + ' ' + G.RAR[k].w + '%</span>').join(' · ') + '</div></div>';
      if (lastHatch && !hatching) h += '<div class="gres">' + lastHatch.map((r, i) => { const p = G.PET[r.id]; return '<div class="gr" style="--rc:' + G.RAR[p.r].c + ';animation-delay:' + i * 0.06 + 's"><div class="pi">' + p.ic + '</div><b>' + p.n + '</b><span style="color:' + G.RAR[p.r].c + '">' + p.r + '</span>' + (r.isNew ? '<div class="nw">NEW!</div>' : '<div class="nw">★ UP</div>') + '</div>'; }).join('') + '</div>';
      h += '<div class="petgrid">' + G.PETS.map((p) => {
        const st = petStars(p.id), rc = G.RAR[p.r].c;
        if (!st) return '<div class="pc lock" style="--rc:' + rc + '"><div class="pi">❔</div><b>???</b><div class="rr">' + p.r + ' · ' + G.RAR[p.r].name + '</div><div class="pb">아직 못 만났어요</div></div>';
        const on = S.pet === p.id;
        return '<div class="pc ' + (on ? 'on' : '') + '" style="--rc:' + rc + '"><div class="pi">' + p.ic + '</div><b>' + p.n + '</b><div class="rr">' + p.r + ' <span style="color:var(--gold)">' + '★'.repeat(st) + '</span></div><div class="pb">' + bonusText(p, st) + '</div><div class="pb">' + p.d + '</div><button class="btn ' + (on ? 'g' : 'b') + '" data-a="pet" data-k="' + p.id + '" ' + (on ? 'disabled' : '') + '>' + (on ? '함께하는 중' : '데려가기') + '</button></div>';
      }).join('') + '</div>';
    } else if (id === 'stable') {
      h = head('🐴 마구간지기 히힝 아저씨', '"걷는 건 초보자나 하는 거야~"', '탈것을 고르고 <b>V 키</b>(모바일: 탈것 버튼)로 타요. 공격하면 자동으로 내려요. 보유 골드 <b style="color:var(--gold)">' + fmt(S.gold) + '</b>');
      h += G.MOUNTS.map((m) => {
        const own = S.mounts.indexOf(m.id) >= 0, on = S.mount === m.id;
        const btn = own ? '<button class="btn ' + (on ? 'g' : 'b') + '" data-a="mount" data-k="' + m.id + '" ' + (on ? 'disabled' : '') + '>' + (on ? '선택됨' : '선택') + '</button>' : '<button class="btn" data-a="buym" data-k="' + m.id + '" ' + (S.gold < m.price ? 'disabled' : '') + '>구매</button>';
        return '<div class="item"><div class="ic">' + m.ic + '</div><div class="tx"><b>' + m.n + '</b><div>이동 속도 <b style="color:var(--ok)">+' + Math.round((m.sp - 1) * 100) + '%</b>' + (m.jump ? ' · 점프력 UP' : '') + (m.water ? ' · 물 위 이동' : '') + '</div><div>' + m.d + '</div>' + (own ? '' : '<div style="color:var(--gold)">🪙 ' + fmt(m.price) + '</div>') + '</div>' + btn + '</div>';
      }).join('');
    } else if (id === 'chief') {
      const q = questDef(S.quest), d = questDone();
      h = head('👑 촌장님', '"우리 네온 마을을 부탁하네!"', d ? '오오! 해냈구먼! 여기 보상일세.' : '자네에게 부탁이 있네…');
      h += '<div class="enh"><h3>📜 ' + esc(q.title) + '</h3><p style="margin:6px 0">' + esc(q.d) + '</p><div class="st"><span>진행: <b>' + questProg() + '</b></span><span>보상: <b style="color:var(--gold)">🪙 ' + fmt(q.g) + '</b>' + (q.scroll ? ' + 📜 파괴방지권 ' + q.scroll : '') + '</span></div>' + (d ? '<button class="btn" data-a="claim">보상 받기</button>' : '') + '</div>';
      h += '<p style="color:var(--dim);font-size:13px">처치 ' + fmt(S.kills) + ' · 사망 ' + S.deaths + ' · 최고 강화 +' + S.wbest + '</p>';
    }
    card.innerHTML = h;
  }
  function enhCard(t) {
    const isW = t === 'w', p = isW ? S.wp : S.ap;
    const name = isW ? WNAME[J().wpn] : ANAME;
    const cost = enhCost(p, !isW), rate = enhRate(p);
    const fail = p < 5 ? '변화 없음' : p < 10 ? '-1 하락' : '30% 파괴 / 70% -1 하락';
    const eff = isW ? '공격력 ×' + wMul(p).toFixed(2) + ' → ×' + wMul(p + 1).toFixed(2) : '체력 +' + p * 8 + '% → +' + (p + 1) * 8 + '%';
    const max = p >= MAXP;
    return '<div class="enh" id="enh' + t + '"><h3><span style="color:#' + G.tierColor(p).toString(16).padStart(6, '0') + '">' + (isW ? '🗡️' : '🦺') + ' +' + p + ' ' + name + '</span></h3><div class="st"><span>성공 <b class="ok">' + Math.round(rate * 100) + '%</b></span><span>실패 시 <b class="' + (p >= 10 ? 'bad' : '') + '">' + fail + '</b></span><span>' + eff + '</span><span>비용 <b style="color:var(--gold)">🪙 ' + fmt(cost) + '</b> (보유 ' + fmt(S.gold) + ')</span></div>' + (p >= 10 ? '<label class="chk"><input type="checkbox" id="prot' + t + '" ' + (S.scroll > 0 ? '' : 'disabled') + (S.scroll > 0 && protPref ? ' checked' : '') + '> 📜 파괴방지권 사용 (보유 ' + S.scroll + ')</label>' : '') + '<button class="btn ' + (p >= 10 ? 'r' : '') + '" data-a="enh" data-k="' + t + '" ' + (max || S.gold < cost ? 'disabled' : '') + '>' + (max ? '최대 강화!' : '네온 강화!') + '</button></div>';
  }
  let protPref = true;
  function doEnh(t) {
    const isW = t === 'w';
    const p = isW ? S.wp : S.ap, cost = enhCost(p, !isW);
    if (S.gold < cost || p >= MAXP) return;
    const prot = p >= 10 && $('#prot' + t) && $('#prot' + t).checked && S.scroll > 0;
    protPref = $('#prot' + t) ? $('#prot' + t).checked : protPref;
    S.gold -= cost;
    let msg, cls, snd;
    if (Math.random() < enhRate(p)) {
      if (isW) { S.wp++; S.wbest = Math.max(S.wbest, S.wp); } else S.ap++;
      msg = '✨ 성공! +' + (p + 1) + (p + 1 >= 10 ? ' 번쩍번쩍!' : ''); cls = 'ok'; snd = 'ok';
      FX.pillar(P.x, P.y, P.z, G.tierColor(p + 1), 0.8, 1.2, 6);
    } else if (p < 5) { msg = '😅 실패… 그래도 그대로야!'; cls = 'bad'; snd = 'fail'; }
    else if (p < 10 || Math.random() >= 0.3) { if (isW) S.wp--; else S.ap--; msg = '📉 실패! +' + (p - 1) + '(으)로 떨어졌다…'; cls = 'bad'; snd = 'fail'; }
    else if (prot) { S.scroll--; if (isW) S.wp--; else S.ap--; msg = '📜 파괴방지권이 지켜줬다! (+' + (p - 1) + ')'; cls = 'bad'; snd = 'fail'; }
    else { if (isW) S.wp = 0; else S.ap = 0; msg = isW ? '💥 펑!!! 무기가 터져서 +0이 됐다…' : '💥 펑!!! 조끼가 걸레가 됐다… (+0)'; cls = 'bad'; snd = 'break'; shake = 0.6; }
    SND.play(snd);
    if (isW) buildWeapon();
    P.hp = Math.min(P.hp, maxHp());
    renderPanel();
    const el = $('#enhMsg');
    el.textContent = msg; el.className = 'msg ' + cls;
    if (cls === 'bad') { const c = $('#enh' + t); c.classList.add('shake'); }
    questCheck();
    save();
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const a = b.dataset.a, k = b.dataset.k;
    if (a === 'close') closePanel();
    else if (a === 'enh') doEnh(k);
    else if (a === 'job') {
      S.job = k;
      buildPlayer();
      P.hp = maxHp(); P.mp = maxMp(); P.skCD = [0, 0, 0, 0];
      FX.pillar(P.x, P.y, P.z, 0x7ff0ff, 1.6, 2, 14);
      FX.ring(P.x, P.y + 0.2, P.z, 0.5, 9, 0x7ff0ff, 1);
      FX.spark(P.x, P.y + 1.5, P.z, 0xbff8ff, 40, 9, 0.7, 1.2, { up: 1.5, g: -2 });
      SND.play('job');
      toast('🎉 ' + JOBS[k].n + '(으)로 전직했다!', '#7ff0ff');
      buildSkillBar();
      questCheck();
      save();
      closePanel();
    } else if (a === 'buy') {
      const n = +b.dataset.n, pr = (k === 'hp' ? potPrice() : k === 'mp' ? mpPotPrice() : scrollPrice()) * n;
      if (S.gold < pr) return;
      S.gold -= pr;
      if (k === 'hp') S.hpPot += n; else if (k === 'mp') S.mpPot += n; else S.scroll += n;
      SND.play('buy');
      renderPanel();
      save();
    } else if (a === 'hatch') { hatch(+b.dataset.n);
    } else if (a === 'pet') {
      S.pet = k; buildPet(); SND.play('ok'); toast(G.PET[k].ic + ' ' + G.PET[k].n + '와(과) 함께해요!', G.RAR[G.PET[k].r].c); renderPanel(); save();
    } else if (a === 'buym') {
      const m = G.MOUNT[k];
      if (S.gold < m.price || S.mounts.indexOf(k) >= 0) return;
      S.gold -= m.price; S.mounts.push(k);
      const wasRiding = P.ride; dismount(true);
      S.mount = k; if (wasRiding) mountUp();
      toast('🎉 ' + m.n + ' 획득! V 키로 타 보세요', '#ffd23f'); SND.play('job');
      buildSkillBar(); questCheck(); renderPanel(); save();
    } else if (a === 'mount') {
      const wasRiding = P.ride; dismount(true);
      S.mount = k; if (wasRiding) mountUp();
      SND.play('ok'); buildSkillBar(); renderPanel(); save();
    } else if (a === 'claim') {
      if (!questDone()) return;
      const q = questDef(S.quest);
      S.gold += q.g; if (q.scroll) S.scroll += q.scroll;
      addXp(Math.round(xpNeed(S.lv) * 0.25));
      S.quest++; S.qprog = 0; qWasDone = false;
      toast('🎁 보상: 골드 ' + fmt(q.g) + (q.scroll ? ' + 파괴방지권 ' + q.scroll : ''), '#ffd23f');
      SND.play('ok');
      questCheck();
      renderPanel();
      save();
    }
  });

  /* ================= HUD ================= */
  const skillsEl = $('#skills');
  function buildSkillBar() {
    const j = J();
    const bi = j.basic === 'melee' ? (j.wpn === 'stick' ? '🪵' : '⚔️') : j.basic === 'arrow' ? '🏹' : '🔮';
    let h = '<div class="sk big" data-s="b" title="기본 공격 (클릭)"><span class="k">' + (isTouch ? '' : '클릭') + '</span>' + bi + '</div>';
    for (let i = 0; i < 4; i++) {
      const k = j.sk[i], d = k && SK[k];
      h += '<div class="sk ' + (d ? '' : 'lock') + '" data-s="' + i + '" title="' + (d ? d.n + ' (MP ' + d.mp + ')' : '잠김') + '"><span class="k">' + SKL[i] + '</span>' + (d ? d.ic : '🔒') + (d ? '<span class="n" style="color:#8fc8ff">' + d.mp + '</span>' : '') + '<div class="cd"></div><div class="ct"></div></div>';
    }
    h += '<div class="sep"></div><div class="sk" data-s="p0" title="HP 물약 (1)"><span class="k">1</span>❤️<span class="n" id="hpC"></span><div class="cd"></div></div><div class="sk" data-s="p1" title="MP 물약 (2)"><span class="k">2</span>💙<span class="n" id="mpC"></span><div class="cd"></div></div>';
    h += '<div class="sep"></div><div class="sk" data-s="v" title="탈것 타기/내리기 (V)"><span class="k">V</span>' + (S.mount ? G.MOUNT[S.mount].ic : '🐴') + '</div>';
    skillsEl.innerHTML = h;
    if (isTouch) skillsEl.appendChild(skillsEl.querySelector('.big'));
    skillEls = {};
    skillsEl.querySelectorAll('.sk').forEach((e) => (skillEls[e.dataset.s] = e));
    hudCache = {};
  }
  let skillEls = {};
  skillsEl.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.sk');
    if (!s) return;
    e.preventDefault();
    const k = s.dataset.s;
    if (k === 'b') { basicAttack(); holdAtk = true; holdId = e.pointerId; }
    else if (k === 'p0') usePot(0);
    else if (k === 'p1') usePot(1);
    else if (k === 'v') toggleRide();
    else useSkill(+k);
  });
  addEventListener('pointerup', (e) => { if (e.pointerId === holdId) { holdAtk = false; holdId = null; } });
  addEventListener('pointercancel', (e) => { if (e.pointerId === holdId) { holdAtk = false; holdId = null; } });

  const hud = { hpI: $('#hpB i'), hpS: $('#hpB span'), mpI: $('#mpB i'), mpS: $('#mpB span'), xpI: $('#xpB i'), lv: $('#lvN'), job: $('#jobN'), g: $('#gN'), hpP: $('#hpP'), eq: $('#eqN'), mpP: $('#mpP'), zone: $('#zone'), safe: $('#safe'), qT: $('#qT'), qP: $('#qP'), bossI: $('#boss .bar i'), bossS: $('#boss .bar span'), rec: $('#recall .bar i'), prompt: $('#prompt') };
  let hudCache = {};
  function setTxt(el, k, v) { if (hudCache[k] !== v) { hudCache[k] = v; el.textContent = v; } }
  function setW(el, k, v) { v = v.toFixed(1); if (hudCache[k] !== v) { hudCache[k] = v; el.style.width = v + '%'; } }
  function updateHUD() {
    const mh = maxHp(), mm = maxMp();
    setW(hud.hpI, 'hp', (P.hp / mh) * 100); setTxt(hud.hpS, 'hps', fmt(Math.max(0, P.hp)) + ' / ' + fmt(mh));
    setW(hud.mpI, 'mp', (P.mp / mm) * 100); setTxt(hud.mpS, 'mps', fmt(P.mp) + ' / ' + fmt(mm));
    setW(hud.xpI, 'xp', (S.xp / xpNeed(S.lv)) * 100);
    setTxt(hud.lv, 'lv', 'Lv.' + S.lv);
    setTxt(hud.job, 'job', J().n); setTxt(hud.eq, 'eq', '+' + S.wp + ' / +' + S.ap);
    setTxt(hud.g, 'g', fmt(S.gold)); setTxt(hud.hpP, 'hpp', '' + S.hpPot); setTxt(hud.mpP, 'mpp', '' + S.mpPot);
    const q = questDef(S.quest);
    setTxt(hud.qT, 'qt', q.title + ' — ' + q.d);
    setTxt(hud.qP, 'qp', questDone() ? '✅ 촌장님께 보고하기' : questProg());
    if (bossShown) { setW(hud.bossI, 'bh', (bossShown.hp / bossShown.max) * 100); setTxt(hud.bossS, 'bhs', fmt(bossShown.hp) + ' / ' + fmt(bossShown.max)); }
    if (P.recall > 0) setW(hud.rec, 'rec', (1 - P.recall / 3) * 100);
    const j = J();
    for (let i = 0; i < 4; i++) {
      const el = skillEls[i]; if (!el) continue;
      const k = j.sk[i]; if (!k) continue;
      const cd = P.skCD[i], max = SK[k].cd;
      const a = cd > 0 ? (cd / max) * 360 : 0;
      const key = 'cd' + i, v = a.toFixed(0) + (P.mp < SK[k].mp ? 'n' : '');
      if (hudCache[key] !== v) { hudCache[key] = v; el.querySelector('.cd').style.setProperty('--a', a + 'deg'); el.querySelector('.ct').textContent = cd > 0 ? Math.ceil(cd) : ''; el.classList.toggle('nomp', P.mp < SK[k].mp); }
    }
    const pc = $('#hpC'), mc = $('#mpC');
    if (pc) setTxt(pc, 'hpc', '' + S.hpPot); if (mc) setTxt(mc, 'mpc', '' + S.mpPot);
  }

  /* ---- 미니맵 ---- */
  const mini = $('#mini'), mctx = mini.getContext('2d');
  function drawMini() {
    const W2 = mini.width, c = W2 / 2, scale = 1.4; // 픽셀/월드유닛
    mctx.save();
    mctx.clearRect(0, 0, W2, W2);
    mctx.beginPath(); mctx.arc(c, c, c, 0, 7); mctx.clip();
    mctx.fillStyle = '#1a3050'; mctx.fillRect(0, 0, W2, W2);
    mctx.translate(c, c);
    mctx.rotate(camYaw);
    const k = (W.SIZE / MAPN) * scale;
    mctx.drawImage(mapImg, (-P.x - W.HALF) * scale, (-P.z - W.HALF) * scale, MAPN * k, MAPN * k);
    for (const m of mons) {
      if (m.dead) continue;
      const x = (m.x - P.x) * scale, z = (m.z - P.z) * scale;
      if (x * x + z * z > c * c * 2.2) continue;
      if (m.boss) { mctx.font = '22px sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.save(); mctx.translate(x, z); mctx.rotate(-camYaw); mctx.fillText('💀', 0, 0); mctx.restore(); }
      else { mctx.fillStyle = m.state === 'chase' || m.state === 'attack' ? '#ff3b3b' : m.lv > S.lv + 4 ? '#c040ff' : '#ff9a3b'; mctx.beginPath(); mctx.arc(x, z, 3.5, 0, 7); mctx.fill(); }
    }
    for (const n of NPCS) {
      if (n.master && !found(n.master)) continue;
      const x = (n.x - P.x) * scale, z = (n.z - P.z) * scale;
      if (n.master) { mctx.save(); mctx.translate(x, z); mctx.rotate(-camYaw); mctx.font = '20px sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(n.master.ic, 0, 0); mctx.restore(); continue; }
      mctx.fillStyle = '#ffd23f'; mctx.beginPath(); mctx.arc(x, z, 4, 0, 7); mctx.fill();
    }
    if (pet.m) { mctx.fillStyle = '#ff8fd0'; mctx.beginPath(); mctx.arc((pet.x - P.x) * scale, (pet.z - P.z) * scale, 3, 0, 7); mctx.fill(); }
    mctx.rotate(-camYaw);
    // 플레이어 화살표
    mctx.rotate(-(P.yaw - camYaw) + Math.PI);
    mctx.fillStyle = '#fff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.moveTo(0, -11); mctx.lineTo(8, 8); mctx.lineTo(0, 3); mctx.lineTo(-8, 8); mctx.closePath(); mctx.fill(); mctx.stroke();
    mctx.restore();
    // N 표시
    const na = -camYaw + Math.PI;
    mctx.fillStyle = '#ff5d5d'; mctx.font = 'bold 20px Jua, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
    void na;
  }
  const big = $('#big'), bctx = big.getContext('2d');
  function drawBig() {
    const s = big.width / W.SIZE;
    bctx.drawImage(mapImg, 0, 0, big.width, big.height);
    bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
    G.BIOMES.forEach((b) => {
      const x = (Math.cos(b.ang) * 190 + W.HALF) * s, z = (Math.sin(b.ang) * 190 + W.HALF) * s;
      bctx.font = 'bold 30px Jua, sans-serif'; bctx.lineWidth = 6; bctx.strokeStyle = 'rgba(0,0,0,.6)'; bctx.fillStyle = '#fff';
      bctx.strokeText(b.name, x, z); bctx.fillText(b.name, x, z);
      bctx.font = 'bold 22px Jua, sans-serif'; bctx.fillStyle = '#ffd23f';
      bctx.strokeText('Lv.' + b.min + '~' + b.max, x, z + 30); bctx.fillText('Lv.' + b.min + '~' + b.max, x, z + 30);
    });
    bctx.font = 'bold 22px Jua, sans-serif'; bctx.fillStyle = '#7ff0ff';
    bctx.strokeText('네온 마을', W.HALF * s, W.HALF * s - 34); bctx.fillText('네온 마을', W.HALF * s, W.HALF * s - 34);
    for (const sp of G.BOSS_SPOTS) {
      const x = (sp.x + W.HALF) * s, z = (sp.z + W.HALF) * s;
      bctx.font = '34px sans-serif'; bctx.fillText(sp.m ? '💀' : '⌛', x, z);
      bctx.font = 'bold 18px Jua, sans-serif'; bctx.fillStyle = '#ffb0b0';
      bctx.strokeText(BOSS[sp.boss].n + ' Lv.' + BOSS[sp.boss].lv, x, z + 28); bctx.fillText(BOSS[sp.boss].n + ' Lv.' + BOSS[sp.boss].lv, x, z + 28);
      bctx.fillStyle = '#7ff0ff';
    }
    MASTERS.forEach((M) => { if (!found(M)) return; const jx = (M.spot.x + W.HALF) * s, jz = (M.spot.z + W.HALF) * s; bctx.font = '30px sans-serif'; bctx.fillText(M.ic, jx, jz); bctx.font = 'bold 18px Jua, sans-serif'; bctx.fillStyle = '#' + M.col.toString(16).padStart(6, '0'); bctx.strokeText(M.short, jx, jz + 26); bctx.fillText(M.short, jx, jz + 26); });
    const px = (P.x + W.HALF) * s, pz = (P.z + W.HALF) * s;
    bctx.save(); bctx.translate(px, pz); bctx.rotate(-P.yaw + Math.PI);
    bctx.fillStyle = '#fff'; bctx.strokeStyle = '#e0283b'; bctx.lineWidth = 3;
    bctx.beginPath(); bctx.moveTo(0, -16); bctx.lineTo(12, 12); bctx.lineTo(0, 5); bctx.lineTo(-12, 12); bctx.closePath(); bctx.fill(); bctx.stroke();
    bctx.restore();
  }
  function toggleMap() {
    const el = $('#bigmap');
    const show = el.classList.contains('hide');
    el.classList.toggle('hide', !show);
    if (show) drawBig();
  }
  $('#bigmap').addEventListener('pointerdown', toggleMap);
  $('#mini').addEventListener('pointerdown', (e) => { e.stopPropagation(); toggleMap(); });

  /* ================= 입력 ================= */
  const keys = {};
  let bossZoom = 0;
  let camYaw = Math.PI * 0, camPitch = 0.42, camDist = 11, holdAtk = false, holdId = null;
  let state = 'loading';
  addEventListener('keydown', (e) => {
    if (state !== 'play') return;
    if (e.code === 'Escape') { if (panelOpen) closePanel(); else if (!$('#bigmap').classList.contains('hide')) toggleMap(); return; }
    if (e.code === 'KeyM') { toggleMap(); return; }
    if (panelOpen) { if (e.code === 'KeyG') closePanel(); return; }
    if (e.repeat) { if (e.code.startsWith('Key') || e.code.startsWith('Arrow')) keys[e.code] = true; return; }
    keys[e.code] = true;
    switch (e.code) {
      case 'Space': e.preventDefault(); jump(); break;
      case 'ShiftLeft': case 'ShiftRight': dash(); break;
      case 'KeyQ': useSkill(0); break; case 'KeyE': useSkill(1); break; case 'KeyR': useSkill(2); break; case 'KeyF': useSkill(3); break;
      case 'Digit1': usePot(0); break; case 'Digit2': usePot(1); break;
      case 'KeyT': startRecall(); break;
      case 'KeyG': interact(); break;
      case 'KeyJ': basicAttack(); holdAtk = true; break;
      case 'KeyV': toggleRide(); break;
    }
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyJ') holdAtk = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; holdAtk = false; });

  function jump() {
    if (P.dead || !P.ground || P.swim) return;
    const md = P.ride && G.MOUNT[S.mount];
    P.vy = 9.5 * Math.sqrt((md && md.jump) || 1); P.ground = false; SND.play('jump');
    cancelRecall();
  }
  function dash() {
    if (P.dead || P.dashCD > 0) return;
    P.dashT = 0.2; P.dashCD = 0.9; P.inv = 0.3;
    const d = moveDir();
    P.dashDir = d ? d : fwd();
    if (d) P.yaw = Math.atan2(d[0], d[1]);
    SND.play('dash');
    cancelRecall();
  }

  // 마우스: 드래그 = 시점, 클릭 = 공격
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'play') return;
    canvas.focus();
    SND.init();
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, btn: e.button, touch: e.pointerType !== 'mouse' };
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
    if (e.pointerType === 'mouse' && e.button === 0) { basicAttack(); holdAtk = true; holdId = 'mouse'; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    const sens = drag.touch ? 0.007 : 0.005;
    camYaw -= dx * sens;
    camPitch = clamp(camPitch + dy * sens * 0.8, 0.06, 1.25);
    if (drag.moved > 10 && holdId === 'mouse') { holdAtk = false; holdId = null; }
  });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) { drag = null; if (holdId === 'mouse') { holdAtk = false; holdId = null; } } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); camDist = clamp(camDist + e.deltaY * 0.01, 5, 24); }, { passive: false });

  // 조이스틱
  const joy = $('#joy'), knob = $('#knob');
  let joyV = null, joyId = null;
  joy.addEventListener('pointerdown', (e) => { e.preventDefault(); SND.init(); joyId = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } joyMove(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId === joyId) { joyId = null; joyV = null; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  function joyMove(e) {
    const r = joy.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    knob.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)';
    joyV = l < 0.15 ? null : [x, y];
  }
  $('#tbtn').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.preventDefault();
    const t = b.dataset.t;
    if (t === 'jump') jump(); else if (t === 'dash') dash(); else if (t === 'recall') startRecall(); else if (t === 'map') toggleMap(); else if (t === 'ride') toggleRide();
  });
  hud.prompt.addEventListener('pointerdown', (e) => { e.preventDefault(); interact(); });

  function moveDir() {
    let f = 0, s = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) s += 1;
    if (keys.KeyA || keys.ArrowLeft) s -= 1;
    if (joyV) { s = joyV[0]; f = -joyV[1]; }
    if (!f && !s) return null;
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = -fz, rz = fx;
    let dx = fx * f + rx * s, dz = fz * f + rz * s;
    const l = Math.hypot(dx, dz);
    const mag = joyV ? Math.min(1, Math.hypot(joyV[0], joyV[1]) * 1.2) : 1;
    return [(dx / l) * mag, (dz / l) * mag];
  }

  let nearNpc = null;
  function interact() {
    if (nearNpc && !P.dead) { curMaster = nearNpc.master || null; openPanel(nearNpc.id); SND.play('buy'); }
  }

  /* ================= 플레이어 업데이트 ================= */
  let lastZone = null;
  function updatePlayer(dt) {
    if (P.dead) {
      P.deadT -= dt;
      if (P.deadT <= 0) respawn();
      return;
    }
    P.atkCD -= dt; P.dashCD -= dt; P.inv -= dt; P.potCD -= dt; P.faceT -= dt; P.lockT -= dt; P.lastHit += dt;
    for (let i = 0; i < 4; i++) if (P.skCD[i] > 0) P.skCD[i] -= dt;
    if (holdAtk) basicAttack();
    // 이동
    let d = panelOpen || P.lockT > 0 ? null : moveDir();
    combatT += dt;
    const md = P.ride ? G.MOUNT[S.mount] : null;
    let sp = 7.5 * (md ? md.sp : 1);
    P.swim = G.groundAt(P.x, P.z) < W.WATER - 1.05;
    if (md && md.water) P.swim = false;
    if (P.swim && md) { dismount(); toast('탈것이 물을 무서워해요! 💦', '#8fc8ff'); sp = 7.5; }
    if (P.swim) sp *= 0.6;
    let vx = 0, vz = 0;
    if (P.dashT > 0) {
      P.dashT -= dt;
      vx = P.dashDir[0] * 26; vz = P.dashDir[1] * 26;
      if (Math.random() < 0.7) FX.spark(P.x, P.y + 0.6, P.z, 0xffffff, 1, 2, 0.7, 0.3, { g: 0 });
    } else if (d) {
      vx = d[0] * sp; vz = d[1] * sp;
      if (P.faceT <= 0) {
        const ty = Math.atan2(d[0], d[1]);
        P.yaw += angDiff(ty, P.yaw) * Math.min(1, dt * 14);
      }
      if (P.recall > 0) cancelRecall();
    }
    P.moving = d ? Math.hypot(d[0], d[1]) : 0;
    P.x += vx * dt; P.z += vz * dt;
    G.collide(P, P.ride ? 0.8 : 0.5);
    const lim = W.HALF - 28;
    P.x = clamp(P.x, -lim, lim); P.z = clamp(P.z, -lim, lim);
    // 수직
    const fl = P.ride && G.MOUNT[S.mount].water ? Math.max(G.groundAt(P.x, P.z), W.WATER + 0.3) : floorAt(P.x, P.z);
    P.vy -= 26 * dt;
    if (P.ride && P.moving > 0.2 && P.ground && Math.random() < 0.5) {
      const tr = mountM.trail;
      if (tr === 'rainbow') FX.spark(P.x - Math.sin(P.yaw) * 1.2, P.y + 0.4, P.z - Math.cos(P.yaw) * 1.2, new T.Color().setHSL(Math.random(), 1, 0.6).getHex(), 1, 2, 0.6, 0.6, { g: 0.5 });
      else if (tr) FX.spark(P.x - Math.sin(P.yaw) * 1.4, P.y + 0.5, P.z - Math.cos(P.yaw) * 1.4, tr, 1, 2, 0.7, 0.5, { g: 0 });
      else FX.spark(P.x - Math.sin(P.yaw) * 0.8, P.y + 0.15, P.z - Math.cos(P.yaw) * 0.8, 0xcbb894, 1, 1.5, 0.5, 0.4, { up: 0.5, g: -1 });
    }
    P.y += P.vy * dt;
    if (P.y <= fl) { if (!P.ground && P.vy < -12) FX.spark(P.x, fl + 0.2, P.z, 0xd8d0c0, 6, 3, 0.6, 0.4, { up: 0.6 }); P.y = fl; P.vy = 0; P.ground = true; }
    else if (P.y > fl + 0.3) P.ground = false;
    else if (P.ground) P.y = fl;
    if (P.swim && Math.random() < 0.08 * (P.moving + 0.2)) FX.ring(P.x, W.WATER + 0.05, P.z, 0.4, 1.6, 0xffffff, 0.8, 0.1);
    // 회복
    const town = inTown();
    if (town) { P.hp = Math.min(maxHp(), P.hp + maxHp() * 0.12 * dt); P.mp = Math.min(maxMp(), P.mp + maxMp() * 0.15 * dt); }
    else {
      P.mp = Math.min(maxMp(), P.mp + maxMp() * 0.025 * dt);
      if (P.lastHit > 5) P.hp = Math.min(maxHp(), P.hp + maxHp() * 0.015 * dt);
    }
    // 귀환
    if (P.recall > 0) {
      P.recall -= dt;
      if (Math.random() < 0.6) FX.spark(P.x + rand(-0.8, 0.8), P.y + 0.2, P.z + rand(-0.8, 0.8), 0x7ff0ff, 1, 3, 0.5, 0.7, { up: 2, g: 2 });
      if (P.recall <= 0) {
        FX.pillar(P.x, P.y, P.z, 0x7ff0ff, 0.6, 1.2, 10);
        P.x = rand(-3, 3); P.z = 9; P.y = 0; P.vy = 0;
        FX.pillar(P.x, 0, P.z, 0x7ff0ff, 1, 1.4, 10);
        $('#recall').classList.add('hide');
        SND.play('warp');
      }
    }
    // 존
    const zone = town ? 'town' : G.biomeAt(P.x, P.z);
    if (zone !== lastZone) {
      if (zone === 'town') { zoneTitle('🏰 네온 마을', '안전 지대 — 몬스터가 못 들어와요'); }
      else { const b = G.BIOMES[zone]; zoneTitle(b.name, '권장 레벨 ' + b.min + ' ~ ' + b.max); }
      lastZone = zone;
      hud.safe.style.display = town ? 'block' : 'none';
    }
    setTxt(hud.zone, 'zone', town ? '🏰 네온 마을' : G.BIOMES[zone].name + ' · Lv.' + G.levelAt(P.x, P.z));
    // NPC
    nearNpc = null;
    for (const n of NPCS) if (Math.abs(n.x - P.x) < 5 && Math.abs(n.z - P.z) < 5 && Math.hypot(n.x - P.x, n.z - P.z) < 4) nearNpc = n;
    MASTERS.forEach((M) => {
      if (found(M) || Math.hypot(M.spot.x - P.x, M.spot.z - P.z) > 14) return;
      S.found[M.job] = true; S.foundJob = true;
      toast('🎉 숨겨진 ' + M.short + ' ' + M.n + '을(를) 찾았다!', '#' + M.col.toString(16).padStart(6, '0'));
      zoneTitle(M.ic + ' ' + M.short + '의 은신처', '이제 지도에 표시돼요');
      SND.play('job');
      FX.pillar(M.spot.x, M.spot.y, M.spot.z + 2.5, M.col, 1.5, 1.4, 20);
      questCheck(); save();
    });
    const pv = nearNpc && !panelOpen ? (isTouch ? '💬 ' : '[G] ') + nearNpc.n + ' 대화하기' : '';
    if (hudCache.prompt !== pv) { hudCache.prompt = pv; hud.prompt.textContent = pv; hud.prompt.classList.toggle('hide', !pv); }
    animPlayer(dt);
  }

  function animPlayer(dt) {
    const H = PH;
    player.position.set(P.x, P.y, P.z);
    player.rotation.y = P.yaw;
    P.walk += dt * (P.moving ? 11 : 0);
    const sw = Math.sin(P.walk) * P.moving;
    const air = !P.ground && !P.swim;
    H.legs[0].rotation.x = air ? -0.6 : sw * 0.8;
    H.legs[1].rotation.x = air ? 0.3 : -sw * 0.8;
    H.legs[0].rotation.z = 0; H.legs[1].rotation.z = 0;
    H.body.position.y = Math.abs(Math.cos(P.walk)) * 0.08 * P.moving + (P.moving ? 0 : Math.sin(time * 2) * 0.02) - (P.swim ? 0 : 0);
    let a0 = -sw * 0.6, a1 = sw * 0.6;
    if (P.ride && mountM) {
      G.animMount(mountM, time, Math.min(1, P.moving), dt);
      H.root.position.y = mountM.seat + mountM.body.position.y - ((H.hip || 0.82) - 0.82);
      H.legs[0].rotation.x = H.legs[1].rotation.x = -1.35;
      H.legs[0].rotation.z = -0.5; H.legs[1].rotation.z = 0.5;
      H.body.position.y = 0;
      a0 = -0.9; a1 = -0.9;
    } else if (!P.dead) H.root.position.y = 0;
    const kind = J().wpn;
    if (kind === 'bow') a1 = -1.45;
    if (kind === 'staff') a0 = -0.4 - sw * 0.2;
    if (P.atkAnim > 0) {
      P.atkAnim += dt / 0.28;
      const k = Math.min(1, P.atkAnim);
      if (P.atkKind === 'melee') a0 = -2.7 + 2.3 * (1 - Math.pow(1 - k, 3));
      else if (P.atkKind === 'arrow') { a1 = -1.55; a0 = -1.5 + k * 0.4; }
      else a0 = -1.6 * Math.sin(k * Math.PI) - 0.3;
      if (P.atkAnim >= 1) P.atkAnim = 0;
    }
    H.arms[0].rotation.x = a0; H.arms[1].rotation.x = a1;
    if (P.spin > 0) { P.spin -= dt; H.body.rotation.y += dt * 25; } else H.body.rotation.y *= 0.7;
    if (H.cape) H.cape.rotation.x = 0.15 + P.moving * 0.55 + Math.sin(time * 6) * 0.05 + (air ? 0.4 : 0);
    // 무적 깜빡임
    H.root.visible = !(P.inv > 0 && P.dashT <= 0 && Math.floor(time * 20) % 2 === 0 && P.lastHit < 0.5);
    if (weapon && weapon.userData.glow) weapon.userData.glow.material.opacity = 0.6 + Math.sin(time * 6) * 0.25;
  }

  /* ================= 카메라 ================= */
  const camTarget = new T.Vector3();
  function updateCamera(dt) {
    camTarget.lerp(new T.Vector3(P.x, P.y + 1.7, P.z), Math.min(1, dt * 12));
    // 보스전에서는 카메라를 뒤로 빼서 거대한 보스가 한눈에 들어오게
    bossZoom += ((bossShown ? Math.min(9, bossShown.model.h * 0.7) : 0) - bossZoom) * Math.min(1, dt * 1.5);
    const cp = Math.cos(camPitch), d = camDist + bossZoom;
    let cx = camTarget.x + Math.sin(camYaw) * cp * d, cz = camTarget.z + Math.cos(camYaw) * cp * d, cy = camTarget.y + Math.sin(camPitch) * d;
    const g = G.groundAt(cx, cz) + 0.8;
    if (cy < g) cy = g;
    if (shake > 0) { cx += rand(-1, 1) * shake * 0.5; cy += rand(-1, 1) * shake * 0.5; cz += rand(-1, 1) * shake * 0.5; shake = Math.max(0, shake - dt * 2); }
    camera.position.set(cx, cy, cz);
    if (bossZoom > 0.05) camera.lookAt(camTarget.x, camTarget.y + bossZoom * 0.45, camTarget.z); else camera.lookAt(camTarget);
    const tf = baseFov + (P.dashT > 0 ? 8 : 0) + (P.ride ? P.moving * 6 : 0);
    if (Math.abs(camera.fov - tf) > 0.05) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
  }

  /* ================= 환경 ================= */
  let time = 0;
  function updateEnv(dt, focus) {
    sun.position.set(focus.x + G.SUN.x * 120, focus.y + G.SUN.y * 120, focus.z + G.SUN.z * 120);
    sun.target.position.copy(focus);
    G.sky.position.copy(camera.position);
    if (G.clouds) { G.clouds.position.x = camera.position.x * 0.9 + ((time * 2) % 900) - 450; G.clouds.position.z = camera.position.z * 0.9; }
    if (G.flags) G.flags.forEach((f, i) => { f.rotation.y = Math.sin(time * 3 + i) * 0.25; });
    if (G.crystal) { G.crystal.rotation.y = time; G.crystal.position.y = 4.4 + Math.sin(time * 2) * 0.25; }
    if (G.barrierT) G.barrierT.value = time;
    if (G.waterMesh) G.waterMesh.position.y = W.WATER + Math.sin(time * 0.8) * 0.06;
    if (waterTex) { waterTex.offset.x = time * 0.012; waterTex.offset.y = time * 0.007; }
    windU.value = time;
    updateAmbient(dt, focus.x, focus.z);
    updateHideouts(focus);
    NPCS.forEach((n) => {
      if (n.show) n.show.forEach((pm, i) => G.animPet(pm, time + i * 1.7, false, dt));
      if (n.showM) G.animMount(n.showM, time, 0, dt);
    });
    NPCS.forEach((n, i) => {
      n.H.body.position.y = Math.sin(time * 2 + i) * 0.03;
      n.H.arms[1].rotation.x = Math.sin(time * 1.5 + i) * 0.15;
      if (n.id === 'smith') n.H.arms[0].rotation.x = -1.2 - Math.abs(Math.sin(time * 3)) * 1.2;
    });
  }

  function updatePlates() {
    for (const m of mons) {
      if (!m.plate) continue;
      if (m.dead) { if (m.plate.vis) { m.plate.el.style.display = 'none'; m.plate.vis = false; } continue; }
      const h = (m.model.h || 2) * (m.boss ? 1 : 1) + 0.4 + (m.hop || 0);
      placePlate(m.plate, m.x, m.y + h, m.z, m.boss ? 70 : 42);
      const cls = m.lv > S.lv + 4 ? 'pl hi' : m.lv < S.lv - 8 ? 'pl low' : 'pl';
      if (m.plate.cls !== cls) { m.plate.cls = cls; m.plate.el.className = cls; }
    }
    NPCS.forEach((n, i) => {
      const p = npcPlates[i];
      let mark = '';
      if (n.id === 'chief' && questDone()) mark = '❗ ';
      if (n.master && ((S.job === 'novice' && S.lv >= 10) || (J().t === 1 && S.lv >= 30 && S.job === n.master.job))) mark = '❗ ';
      const qd = questDef(S.quest);
      if ((n.id === 'pet' && qd.t === 'pet' && !questDone()) || (n.id === 'stable' && qd.t === 'mount' && !questDone())) mark = '❗ ';
      const t = mark + n.n;
      if (p.txt !== t) { p.txt = t; p.el.querySelector('.nt').textContent = t; }
      placePlate(p, n.x, n.y + 3.3, n.z, n.hidden ? 30 : 50);
    });
  }

  /* ================= 길 안내 화살표 ================= */
  const guideEl = $('#guide');
  const guide = (function () {
    const sh = new T.Shape();
    sh.moveTo(0, 0.95); sh.lineTo(0.62, 0.18); sh.lineTo(0.24, 0.18); sh.lineTo(0.24, -0.62); sh.lineTo(-0.24, -0.62); sh.lineTo(-0.24, 0.18); sh.lineTo(-0.62, 0.18); sh.closePath();
    const geo = new T.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
    const col = G.C(0xffe14a).multiplyScalar(2.2); // 1보다 밝게 → 빛 번짐
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: T.DoubleSide, fog: false });
    const omat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, depthTest: false, side: T.DoubleSide, fog: false });
    const g = new T.Group();
    const o = new T.Mesh(geo, omat); o.scale.setScalar(1.22); o.position.y = -0.01; o.renderOrder = 998;
    const a = new T.Mesh(geo, mat); a.renderOrder = 999;
    g.add(o); g.add(a); g.visible = false; g.scale.setScalar(1.3);
    scene.add(g);
    // 목적지 위에 떠 있는 표식
    const mk = new T.Mesh(new T.OctahedronGeometry(0.45, 0), new T.MeshBasicMaterial({ color: G.C(0xffe14a).multiplyScalar(2), fog: false }));
    mk.scale.set(1, 1.6, 1); mk.visible = false;
    scene.add(mk);
    return { g, mat, mk };
  })();
  const npcById = (id) => NPCS.find((n) => n.id === id);
  function nearest(list, f) { let b = null, bd = 1e9; for (const c of list) { if (f && !f(c)) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; b = c; } } return b; }
  function masterTarget(M) { return found(M) ? { x: M.spot.x, z: M.spot.z + 2.5, label: M.ic + ' ' + M.short, mark: true } : { x: M.hint.x, z: M.hint.z, label: M.ic + ' ' + M.short + ' (이 근처 어딘가!)', vague: true }; }
  function questTarget() {
    const q = questDef(S.quest);
    if (questDone()) { const c = npcById('chief'); return { x: c.x, z: c.z, label: '👑 촌장님께 보고', mark: true }; }
    const lvCamp = () => nearest(camps, (c) => c.lv <= S.lv + 1 && c.lv >= S.lv - 6);
    let c;
    switch (q.t) {
      case 'kill': c = nearest(camps, (k) => k.kind === q.kind); return c && { x: c.x, z: c.z, label: '⚔️ ' + MON[q.kind].n };
      case 'pet': c = npcById('pet'); return { x: c.x, z: c.z, label: '🐾 펫 조련사', mark: true };
      case 'mount': c = npcById('stable'); return { x: c.x, z: c.z, label: '🐴 마구간', mark: true };
      case 'enh': c = npcById('smith'); return { x: c.x, z: c.z, label: '🔨 대장간', mark: true };
      case 'lv': case 'any': c = lvCamp(); return c && { x: c.x, z: c.z, label: '⚔️ 사냥터 (Lv.' + c.lv + ')' };
      case 'biome': c = nearest(camps, (k) => k.bi === q.b); return c && { x: c.x, z: c.z, label: '⚔️ ' + G.BIOMES[q.b].name };
      case 'boss': c = G.BOSS_SPOTS.find((b) => b.boss === q.kind); return c && { x: c.x, z: c.z, label: '💀 ' + BOSS[q.kind].n };
      case 'find': { const M = MASTERS.filter((m) => !found(m)).sort((a, b) => Math.hypot(a.hint.x - P.x, a.hint.z - P.z) - Math.hypot(b.hint.x - P.x, b.hint.z - P.z))[0]; return M ? masterTarget(M) : null; }
      case 'job': {
        if (q.n === 1 && S.lv < 10) { c = lvCamp(); return c && { x: c.x, z: c.z, label: '⚔️ Lv.10까지 사냥' }; }
        if (q.n === 2 && S.lv < 30) { c = lvCamp(); return c && { x: c.x, z: c.z, label: '⚔️ Lv.30까지 사냥' }; }
        if (J().t >= 1) return masterTarget(MJ[JOBS[S.job].from || S.job]);
        const fs = MASTERS.filter(found);
        const M = (fs.length ? fs : MASTERS).slice().sort((a, b) => Math.hypot(a.spot.x - P.x, a.spot.z - P.z) - Math.hypot(b.spot.x - P.x, b.spot.z - P.z))[0];
        return masterTarget(M);
      }
    }
    return null;
  }
  let guideT = 0, gTarget = null;
  function updateGuide(dt) {
    guideT -= dt;
    if (guideT <= 0) { guideT = 0.5; gTarget = questTarget(); }
    const t = gTarget;
    let show = !!t && !panelOpen && !P.dead;
    let d = 0;
    if (t) { d = Math.hypot(t.x - P.x, t.z - P.z); if (d < (t.vague ? 20 : 5)) show = false; }
    guide.g.visible = show;
    guide.mk.visible = !!t && t.mark && d < 120 && d > 3;
    if (guide.mk.visible) { guide.mk.position.set(t.x, G.groundAt(t.x, t.z) + 4.6 + Math.sin(time * 3) * 0.2, t.z); guide.mk.rotation.y = time * 2; }
    const txt = t ? (t.vague && d < 20 ? '<i>📍</i> ' + t.label + ' — 불기둥을 찾아봐!' : '<i>📍</i> ' + t.label + ' · ' + Math.round(d) + 'm') : '';
    if (hudCache.guide !== txt) { hudCache.guide = txt; guideEl.innerHTML = txt; guideEl.classList.toggle('hide', !txt); }
    guideEl.classList.toggle('low', !$('#boss').classList.contains('hide'));
    if (!show) return;
    const dx = t.x - P.x, dz = t.z - P.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    const r = 2.5 + Math.sin(time * 5) * 0.25;
    guide.g.position.set(P.x + ux * r, P.y + 0.35, P.z + uz * r);
    guide.g.rotation.y = Math.atan2(-dx, -dz);
    guide.mat.opacity = 0.75 + Math.sin(time * 5) * 0.2;
  }

  /* ================= 루프 ================= */
  let last = performance.now(), saveT = 0, miniT = 0, timerAcc = 0;
  const focusV = new T.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dt = hitStop > 0 ? rdt * 0.12 : rdt;
    hitStop -= rdt;
    time += dt;
    if (state === 'play') {
      for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
      updatePlayer(dt);
      updatePet(dt);
      updateCamps(dt);
      updateMons(dt);
      updateShots(dt);
      updateCoins(dt);
      updateCamera(rdt);
      updateGuide(dt);
      updateBossFx(dt);
      focusV.set(P.x, P.y, P.z);
      updateEnv(dt, focusV);
      updatePlates();
      updateHUD();
      miniT -= dt;
      if (miniT <= 0) { drawMini(); miniT = 0.1; }
      saveT += dt;
      if (saveT > 10) { saveT = 0; save(); }
    } else {
      // 타이틀: 마을 상공 선회
      const a = time * 0.08;
      camera.position.set(Math.cos(a) * 58, 28, Math.sin(a) * 58);
      camera.lookAt(0, 3, 0);
      focusV.set(0, 0, 0);
      updateEnv(dt, focusV);
      animPlayer(0);
      PH.body.position.y = Math.sin(time * 2) * 0.03;
    }
    FX.update(dt);
    render();
    void timerAcc;
  }

  /* ================= 시작 ================= */
  function start(fresh) {
    SND.init();
    if (fresh) { S = Object.assign({}, DEF); S.gfx = null; normS(); dismount(true); save(); buildPlayer(); }
    buildPet();
    SND.on = S.sound !== false;
    state = 'play';
    P.hp = maxHp(); P.mp = maxMp();
    $('#title').classList.add('hide');
    $('#hud').classList.remove('hide');
    buildSkillBar();
    camYaw = 0; camTarget.set(P.x, P.y + 1.7, P.z);
    qWasDone = questDone();
    canvas.focus();
    lastZone = null;
    setTimeout(() => toast(S.kills ? '다시 왔구나! 노가다 시작!' : '네온 마을에 온 걸 환영해! 촌장님(❗)께 말을 걸어 봐', '#ffd23f'), 600);
  }
  $('#bStart').addEventListener('click', () => start(false));
  $('#bNew').addEventListener('click', () => {
    const b = $('#bNew');
    if (b.dataset.sure) start(true);
    else { b.dataset.sure = '1'; b.textContent = '정말? 진행이 다 지워져요!'; }
  });
  if (hasSave) { $('#bNew').classList.remove('hide'); $('#bStart').textContent = '이어하기 (Lv.' + S.lv + ' ' + J().n + ')'; }
  addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') save(); });

  // 셰이더 미리 컴파일 & 타이틀
  G.BOSS_SPOTS.forEach((s) => { s.respawn = 0; spawnBoss(s); });
  P.x = 0; P.z = 9;
  player.position.set(0, 0, 9);
  updateSoundBtn();
  $('#load').textContent = '그래픽 엔진 준비 중…';
  renderer.init().then(async () => {
    const gpu = !!(renderer.backend && renderer.backend.isWebGPUBackend);
    G.gpuName = gpu ? 'WebGPU' : 'WebGL2';
    const gb = $('#gpuB');
    gb.textContent = gpu ? '⚡ WebGPU로 그리는 중' : '🛟 이 브라우저는 WebGPU가 없어 WebGL2로 그려요';
    gb.classList.toggle('gl', !gpu); gb.classList.remove('hide');
    applyGfx();
    // 지역 입자/불기둥 셰이더까지 미리 컴파일 (처음 들어갈 때 끊김 방지)
    AMB.forEach((a) => { a.pts.visible = true; });
    MASTERS.forEach((M) => { M.beam.visible = true; });
    try { await renderer.compileAsync(scene, camera); } catch (e) { /* 그리면서 컴파일 */ }
    AMB.forEach((a) => { a.pts.visible = false; });
    $('#load').classList.add('hide');
    $('#title').classList.remove('hide');
    state = 'title';
    requestAnimationFrame(frame);
  }).catch(() => { $('#load').textContent = '이 기기에서는 3D를 쓸 수 없어요 😢 (WebGPU/WebGL2 미지원)'; });

  // 디버그/테스트용 훅
  window.__HJ = { get S() { return S; }, npcs: NPCS, scene, renderer, camera, P, mons, camps, JOBS, start, useSkill, basicAttack, openPanel, closePanel, doEnh, addXp, get state() { return state; }, setS(k, v) { S[k] = v; }, buildPlayer, buildSkillBar, keys, killMon, get cam() { return { camYaw, camPitch, camDist }; }, setCam(y, p, d) { camYaw = y; camPitch = p; camDist = d; } };
})();
