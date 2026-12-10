/* NEON RPG — DOM UI: title, hangar (stages / weapons / upgrades / records), HUD, modals */
(function () {
  'use strict';
  const NR = window.NR, U = NR.U, D = NR.D;
  const $ = (id) => document.getElementById(id);
  const fmt = U.fmt;
  const SFX = (n) => NR.Audio.play(n);

  const UI = (NR.UI = {
    tab: 'stage', selW: null, protect: false, hudCache: {}, autoTimer: null,

    init(game) {
      this.g = game;
      this.el = {};
      ['hud', 'hLv', 'hHpT', 'hHp', 'hXp', 'hStage', 'hProg', 'hProgT', 'hCr', 'hCore', 'bossbar', 'bName', 'bHp', 'bHpLag',
        'hWeapon', 'skDash', 'skOd', 'banner', 'scr-title', 'scr-hangar', 'hBody', 'rCr', 'rCore', 'rLv', 'rXp', 'rPow',
        'modal', 'modalCard', 'toasts', 'joy', 'joyKnob', 'dmgflash', 'touch-ui'].forEach((id) => (this.el[id] = $(id)));

      $('btnStart').addEventListener('click', () => {
        NR.Audio.init(); NR.Audio.resume();
        NR.Audio.setSfx(NR.Save.data.settings.sfx);
        NR.Audio.setMusic(NR.Save.data.settings.music);
        SFX('click');
        this.showHangar();
      });
      document.querySelectorAll('.h-tabs button').forEach((b) => b.addEventListener('click', () => {
        SFX('click');
        this.tab = b.dataset.tab;
        this.renderHangar();
      }));
      this.el.hBody.addEventListener('click', (e) => this.onAction(e));
      this.el.hBody.addEventListener('change', (e) => this.onChange(e));
      this.el.modalCard.addEventListener('click', (e) => this.onAction(e));
      this.el.modalCard.addEventListener('change', (e) => this.onChange(e));
      $('btnPause').addEventListener('click', () => this.togglePause());
      const tb = (id, fn) => {
        const b = $(id);
        b.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
        b.addEventListener('mousedown', (e) => { e.preventDefault(); fn(); });
      };
      tb('tDash', () => this.g.tryDash());
      tb('tOd', () => this.g.tryOverdrive());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.g.running && !this.g.paused && !this.g.ended) this.togglePause(true);
      });
    },

    show(id) {
      ['scr-title', 'scr-hangar'].forEach((s) => this.el[s].classList.toggle('hidden', s !== id));
    },

    /* ================= HANGAR ================= */
    showHangar() {
      this.closeModal();
      this.cancelAuto();
      if (this.g.running) this.g.leave();
      this.el.hud.classList.add('hidden');
      this.el['touch-ui'].classList.remove('show');
      this.show('scr-hangar');
      this.renderHangar();
    },

    renderTop() {
      const s = NR.Save.data;
      this.el.rCr.textContent = fmt(s.credits);
      this.el.rCore.textContent = fmt(s.cores);
      this.el.rLv.textContent = s.level;
      this.el.rXp.style.width = (Math.min(1, s.xp / D.xpNeed(s.level)) * 100).toFixed(1) + '%';
      this.el.rPow.textContent = fmt(D.power(s));
    },

    renderHangar() {
      this.renderTop();
      document.querySelectorAll('.h-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
      const body = this.el.hBody;
      const scroll = body.scrollTop;
      if (this.tab === 'stage') body.innerHTML = this.htmlStages();
      else if (this.tab === 'weapon') body.innerHTML = this.htmlWeapons();
      else if (this.tab === 'upgrade') body.innerHTML = this.htmlUpgrades();
      else body.innerHTML = this.htmlRecords();
      body.scrollTop = scroll;
    },

    htmlStages() {
      const s = NR.Save.data, pow = D.power(s);
      const maxN = s.cleared + 1;
      let h = `<div class="stage-head">
        <div><div class="sh-title">출격할 스테이지 선택</div><div class="sh-sub">클리어한 스테이지는 언제든 다시 사냥할 수 있습니다. 5 스테이지마다 새로운 구역과 강화된 보스가 등장합니다.</div></div>
        <label class="toggle"><input type="checkbox" data-set="autoRepeat" ${s.settings.autoRepeat ? 'checked' : ''}><span></span>클리어 후 자동 반복 사냥</label>
      </div><div class="stage-grid">`;
      for (let n = maxN; n >= 1; n--) {
        const boss = D.bossFor(n), zone = D.zone(n), rec = D.recPower(n);
        const ratio = pow / rec;
        const cls = ratio >= 1 ? 'ok' : ratio >= 0.7 ? 'mid' : 'bad';
        const tier = Math.floor((n - 1) / 5);
        const isNew = n > s.cleared;
        h += `<div class="stage-card ${isNew ? 'new' : ''} ${n === s.lastStage ? 'last' : ''}" style="--bc:${boss.color}">
          <div class="sc-top"><span class="sc-num">STAGE ${n}</span>${isNew ? '<span class="badge new">NEW · 보상 2배</span>' : '<span class="badge clear">CLEAR</span>'}</div>
          <div class="sc-zone">${zone.name}</div>
          <div class="sc-boss"><i style="background:${boss.color}"></i>${boss.name}${tier ? ` <small>T${tier + 1}</small>` : ''}</div>
          <div class="sc-rec ${cls}">권장 전투력 <b>${fmt(rec)}</b></div>
          <button class="btn primary" data-act="play" data-n="${n}">출격 ▶</button>
        </div>`;
      }
      return h + '</div>';
    },

    htmlWeapons() {
      const s = NR.Save.data;
      if (!this.selW) this.selW = s.equipped;
      let list = '<div class="w-list">';
      for (const w of D.WEAPONS) {
        const ws = s.weapons[w.id];
        const tierC = D.TIER_COLORS[D.plusTier(ws.plus)];
        const locked = !ws.owned;
        const canBuy = s.cleared >= w.unlockClear;
        list += `<button class="w-item ${this.selW === w.id ? 'sel' : ''} ${locked ? 'locked' : ''}" data-act="selw" data-id="${w.id}" style="--wc:${w.color}">
          <span class="wi-bar"></span>
          <span class="wi-name">${w.name}</span>
          <span class="wi-plus" style="color:${tierC}">${locked ? (canBuy ? '구매 가능' : '🔒') : '+' + ws.plus}</span>
          ${s.equipped === w.id ? '<span class="wi-eq">장착중</span>' : ''}
        </button>`;
      }
      list += '</div>';
      return `<div class="weapon-tab">${list}<div class="w-detail" id="wDetail">${this.htmlWeaponDetail(this.selW)}</div></div>`;
    },

    htmlWeaponDetail(id) {
      const s = NR.Save.data, w = D.W[id], ws = s.weapons[id], st = D.calcStats(s);
      const p = ws.plus, tierC = D.TIER_COLORS[D.plusTier(p)];
      const shot = w.dmg * D.plusMul(p) * st.dmgMul;
      const shotN = w.dmg * D.plusMul(p + 1) * st.dmgMul;
      const dps = D.weaponDps(w, p, st), dpsN = D.weaponDps(w, p + 1, st);
      let h = `<div class="wd-head" style="--wc:${w.color}">
        <div class="wd-icon">${this.weaponIcon(w)}</div>
        <div><div class="wd-name">${w.name} <b style="color:${tierC}">+${p}</b></div><div class="wd-en">${w.en}</div></div>
      </div>
      <p class="wd-desc">${w.desc}</p>
      <div class="wd-perk">돌파 효과 · ${w.perk}</div>
      <div class="wd-stats">
        <div><span>1발 피해</span><b>${fmt(shot)}</b></div>
        <div><span>초당 발사</span><b>${(w.rate * st.rateMul).toFixed(1)}</b></div>
        <div><span>예상 DPS</span><b>${fmt(dps)}</b></div>
        <div><span>최고 기록</span><b>+${ws.best}</b></div>
      </div>`;
      if (!ws.owned) {
        const can = s.cleared >= w.unlockClear;
        h += `<div class="wd-lock">
          ${can ? `<div>잠금 해제 비용 <b class="cr">◆ ${fmt(w.unlockCost)}</b></div>
            <button class="btn primary big" data-act="buyw" data-id="${id}" ${s.credits >= w.unlockCost ? '' : 'disabled'}>무기 구매</button>`
          : `<div>🔒 스테이지 ${w.unlockClear} 클리어 시 구매 가능</div>`}
        </div>`;
        return h;
      }
      const cost = D.enhanceCost(w, p), cores = D.enhanceCores(p);
      const rate = D.enhanceRate(p, ws.fails), base = D.baseRate(p);
      const down = D.downgradeOnFail(p), pc = D.protectCores(p);
      const prot = this.protect && down;
      const needCores = cores + (prot ? pc : 0);
      const can = s.credits >= cost && s.cores >= needCores;
      h += `<div class="enh">
        <div class="enh-title">무기 강화 <span>+${p} → <b style="color:${D.TIER_COLORS[D.plusTier(p + 1)]}">+${p + 1}</b></span></div>
        <div class="enh-preview">
          <div>1발 피해 <b>${fmt(shot)}</b> → <b class="up">${fmt(shotN)}</b></div>
          <div>DPS <b>${fmt(dps)}</b> → <b class="up">${fmt(dpsN)}</b></div>
          ${(p + 1) % 5 === 0 ? `<div class="enh-break">★ +${p + 1} 돌파 보너스 해금!</div>` : ''}
        </div>
        <div class="enh-rate"><div class="rate-bar"><i style="width:${(rate * 100).toFixed(0)}%"></i></div>
          <span>성공 확률 <b>${(rate * 100).toFixed(0)}%</b>${ws.fails ? ` <small>(실패 보정 +${Math.round((rate - base) * 100)}%)</small>` : ''}</span></div>
        <div class="enh-cost">
          <span class="cr ${s.credits >= cost ? '' : 'lack'}">◆ ${fmt(cost)}</span>
          ${cores ? `<span class="core ${s.cores >= cores ? '' : 'lack'}">✦ ${cores}</span>` : ''}
          <span class="fail-info">${down ? '실패 시 <b class="bad">-1 하락</b>' : '실패 시 변화 없음'}</span>
        </div>
        ${down ? `<label class="toggle small"><input type="checkbox" data-set="protect" ${this.protect ? 'checked' : ''}><span></span>하락 방지 (✦ ${pc} 추가)</label>` : ''}
        <div class="enh-btns">
          <button class="btn primary big enh-btn" data-act="enh" data-id="${id}" ${can ? '' : 'disabled'}>강화</button>
          <button class="btn" data-act="enh10" data-id="${id}" ${can ? '' : 'disabled'} title="성공할 때까지 최대 10회 시도">성공까지 ×10</button>
          ${s.equipped === id ? '<button class="btn" disabled>장착중</button>' : `<button class="btn" data-act="equip" data-id="${id}">장착</button>`}
        </div>
        <div class="enh-result" id="enhResult"></div>
      </div>`;
      return h;
    },

    weaponIcon(w) {
      const c = w.color;
      const m = {
        pulse: `<circle cx="12" cy="20" r="3"/><circle cx="22" cy="20" r="3"/><circle cx="32" cy="20" r="3"/>`,
        scatter: `<path d="M6 20 L34 8 M6 20 L36 20 M6 20 L34 32"/>`,
        swarm: `<path d="M6 30 Q20 30 32 10 M10 34 Q24 26 34 22"/><circle cx="32" cy="10" r="2.5"/><circle cx="34" cy="22" r="2.5"/>`,
        arc: `<path d="M6 22 L14 14 L18 24 L26 12 L30 22 L36 16"/>`,
        rail: `<path d="M4 20 L36 20"/><path d="M4 15 L20 15 M4 25 L20 25" opacity=".5"/>`,
        nova: `<circle cx="20" cy="20" r="7"/><circle cx="20" cy="20" r="13" opacity=".5"/>`,
      };
      return `<svg viewBox="0 0 40 40" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round">${m[w.id]}</svg>`;
    },

    htmlUpgrades() {
      const s = NR.Save.data;
      let h = '<div class="up-head">크레딧으로 영구 능력치를 강화합니다. 모든 무기에 적용됩니다.</div><div class="up-grid">';
      for (const u of D.UPGRADES) {
        const l = s.upgrades[u.id], maxed = l >= u.max;
        const cost = D.upCost(u, l);
        h += `<div class="up-card ${maxed ? 'maxed' : ''}">
          <div class="up-ico">${u.icon}</div>
          <div class="up-info">
            <div class="up-name">${u.name} <small>Lv.${l}${u.max < 9999 ? '/' + u.max : ''}</small></div>
            <div class="up-eff">${u.eff(l)}${maxed ? '' : ` <span>→ ${u.eff(l + 1)}</span>`}</div>
          </div>
          <div class="up-btns">
            ${maxed ? '<span class="maxtag">MAX</span>' : `
            <button class="btn primary" data-act="up" data-id="${u.id}" ${s.credits >= cost ? '' : 'disabled'}>◆ ${fmt(cost)}</button>
            <button class="btn small" data-act="up10" data-id="${u.id}" ${s.credits >= cost ? '' : 'disabled'}>×10</button>`}
          </div>
        </div>`;
      }
      return h + '</div>';
    },

    htmlRecords() {
      const s = NR.Save.data, st = D.calcStats(s), S = s.stats, set = s.settings;
      const tg = (k, label) => `<label class="toggle"><input type="checkbox" data-set="${k}" ${set[k] ? 'checked' : ''}><span></span>${label}</label>`;
      const best = Math.max(...D.WEAPONS.map((w) => s.weapons[w.id].best));
      return `<div class="rec-grid">
        <section class="panel"><h3>전투 기록</h3>
          <div class="kv"><span>플레이 시간</span><b>${U.fmtTime(S.time)}</b></div>
          <div class="kv"><span>최고 스테이지</span><b>${s.cleared}</b></div>
          <div class="kv"><span>처치한 적</span><b>${fmt(S.kills)}</b></div>
          <div class="kv"><span>보스 격파</span><b>${fmt(S.bossKills)}</b></div>
          <div class="kv"><span>사망</span><b>${fmt(S.deaths)}</b></div>
          <div class="kv"><span>누적 크레딧</span><b>${fmt(S.earned)}</b></div>
          <div class="kv"><span>강화 시도 / 성공</span><b>${fmt(S.tries)} / ${fmt(S.success)}</b></div>
          <div class="kv"><span>최고 강화</span><b>+${best}</b></div>
        </section>
        <section class="panel"><h3>현재 능력치</h3>
          <div class="kv"><span>최대 체력</span><b>${fmt(st.maxHp)}</b></div>
          <div class="kv"><span>피해 배율</span><b>×${st.dmgMul.toFixed(2)}</b></div>
          <div class="kv"><span>연사 배율</span><b>×${st.rateMul.toFixed(2)}</b></div>
          <div class="kv"><span>치명타</span><b>${(st.crit * 100).toFixed(1)}% / ${(st.critDmg * 100).toFixed(0)}%</b></div>
          <div class="kv"><span>피해 감소</span><b>${(st.armor * 100).toFixed(1)}%</b></div>
          <div class="kv"><span>이동 속도</span><b>${Math.round(st.speed)}</b></div>
          <div class="kv"><span>크레딧 배율</span><b>×${st.greed.toFixed(2)}</b></div>
        </section>
        <section class="panel"><h3>설정</h3>
          ${tg('sfx', '효과음')}${tg('music', '배경 음악')}${tg('autoFire', '자동 조준 사격 (마우스 클릭 시 수동 조준)')}
          ${tg('dmgText', '피해 숫자 표시')}${tg('shake', '화면 흔들림')}${tg('autoRepeat', '클리어 후 자동 반복 사냥')}
          <div class="danger"><button class="btn danger" data-act="reset">데이터 초기화</button></div>
        </section>
        <section class="panel help"><h3>조작법</h3>
          <div class="kv"><span>이동</span><b>WASD / 방향키 · 터치 드래그</b></div>
          <div class="kv"><span>사격</span><b>자동 조준 · 마우스 홀드로 수동</b></div>
          <div class="kv"><span>대시 (무적)</span><b>Space / Shift</b></div>
          <div class="kv"><span>오버드라이브</span><b>E / Q (게이지 100%)</b></div>
          <div class="kv"><span>일시정지</span><b>Esc / P</b></div>
          <p class="tip">팁: 엘리트(금색 테두리)는 강화 재료인 코어를 떨어뜨립니다. +10강부터 코어가 필요하며 실패 시 등급이 하락할 수 있습니다.</p>
        </section>
      </div>`;
    },

    /* ---------- actions ---------- */
    onAction(e) {
      const t = e.target.closest('[data-act]');
      if (!t || t.disabled) return;
      const act = t.dataset.act, id = t.dataset.id, s = NR.Save.data;
      switch (act) {
        case 'play': SFX('click'); this.startStage(+t.dataset.n); break;
        case 'selw': SFX('click'); this.selW = id; this.renderHangar(); break;
        case 'buyw': {
          const w = D.W[id];
          if (s.credits < w.unlockCost) return;
          s.credits -= w.unlockCost; s.weapons[id].owned = true; s.equipped = id;
          SFX('ok'); this.toast(`${w.name} 획득! 장착되었습니다.`, 'good');
          NR.Save.save(); this.renderHangar();
          break;
        }
        case 'equip': s.equipped = id; SFX('buy'); NR.Save.save(); this.renderHangar(); break;
        case 'enh': this.enhance(id, 1); break;
        case 'enh10': this.enhance(id, 10); break;
        case 'up': this.buyUpgrade(id, 1); break;
        case 'up10': this.buyUpgrade(id, 10); break;
        case 'reset':
          this.openModal(`<h2 class="m-title lose">데이터 초기화</h2>
            <div class="m-sub">모든 진행 상황(크레딧, 무기 강화, 스테이지)이 삭제됩니다.<br>정말 초기화할까요?</div>
            <div class="m-btns"><button class="btn danger big" data-act="resetYes">초기화</button><button class="btn" data-act="closeModal">취소</button></div>`);
          break;
        case 'resetYes':
          NR.Save.reset(); this.applySettings(); this.selW = null; this.closeModal(); this.renderHangar(); this.toast('데이터가 초기화되었습니다.');
          break;
        case 'closeModal': this.closeModal(); break;
        case 'resume': this.togglePause(); break;
        case 'retreat': this.cancelAuto(); this.g.end(false, true); break;
        case 'hangar': SFX('click'); this.showHangar(); break;
        case 'retry': SFX('click'); this.startStage(this.g.stage); break;
        case 'next': SFX('click'); this.startStage(this.g.stage + 1); break;
        case 'toweapon': SFX('click'); this.tab = 'weapon'; this.showHangar(); break;
      }
    },
    onChange(e) {
      const t = e.target;
      if (!t.dataset.set) return;
      const k = t.dataset.set;
      if (k === 'protect') { this.protect = t.checked; this.renderHangar(); return; }
      NR.Save.data.settings[k] = t.checked;
      NR.Save.save();
      this.applySettings();
      SFX('click');
      // keep duplicate toggles in sync
      document.querySelectorAll(`[data-set="${k}"]`).forEach((el) => (el.checked = t.checked));
    },
    applySettings() {
      const set = NR.Save.data.settings;
      NR.Audio.setSfx(set.sfx);
      NR.Audio.setMusic(set.music);
      this.g.fx.shakeOn = set.shake;
    },

    enhance(id, maxTries) {
      const s = NR.Save.data, w = D.W[id], ws = s.weapons[id];
      let tries = 0, result = null;
      while (tries < maxTries) {
        const p = ws.plus;
        const cost = D.enhanceCost(w, p), cores = D.enhanceCores(p);
        const down = D.downgradeOnFail(p), prot = this.protect && down, pc = prot ? D.protectCores(p) : 0;
        if (s.credits < cost || s.cores < cores + pc) break;
        s.credits -= cost; s.cores -= cores + pc;
        tries++; s.stats.tries++;
        const rate = D.enhanceRate(p, ws.fails);
        if (Math.random() < rate) {
          ws.plus++; ws.fails = 0; ws.best = Math.max(ws.best, ws.plus); s.stats.success++;
          result = { ok: true, from: p, to: ws.plus };
          break;
        } else {
          ws.fails++;
          if (down && !prot) { ws.plus--; result = { ok: false, from: p, to: ws.plus, down: true }; }
          else result = { ok: false, from: p, to: p, down: false, prot };
        }
      }
      if (!tries) { this.toast('재화가 부족합니다.', 'bad'); return; }
      NR.Save.save();
      this.renderHangar();
      const box = $('enhResult');
      if (result.ok) {
        SFX('ok');
        box.innerHTML = `<div class="res-ok">강화 성공! <b>+${result.to}</b>${tries > 1 ? ` <small>(${tries}회 시도)</small>` : ''}</div>`;
        $('wDetail').classList.add('flash-ok');
        if (result.to % 5 === 0) this.toast(`★ ${w.name} +${result.to} 돌파!`, 'good');
      } else {
        SFX('fail');
        box.innerHTML = `<div class="res-fail">강화 실패${result.down ? ` · <b>+${result.to}</b>로 하락` : result.prot ? ' · 하락 방지됨' : ''}${tries > 1 ? ` <small>(${tries}회 시도)</small>` : ''}</div>`;
        $('wDetail').classList.add('flash-fail');
      }
    },

    buyUpgrade(id, n) {
      const s = NR.Save.data, u = D.UP[id];
      let bought = 0;
      for (let i = 0; i < n; i++) {
        const l = s.upgrades[id];
        if (l >= u.max) break;
        const c = D.upCost(u, l);
        if (s.credits < c) break;
        s.credits -= c; s.upgrades[id]++; bought++;
      }
      if (!bought) return;
      SFX('buy');
      NR.Save.save();
      this.renderHangar();
      if (n > 1) this.toast(`${u.name} +${bought} 레벨`, 'good');
    },

    /* ================= IN-GAME ================= */
    startStage(n) {
      this.cancelAuto();
      this.closeModal();
      NR.Audio.init(); NR.Audio.resume();
      this.show(null);
      this.g.startStage(n);
    },

    enterGame(g) {
      this.el.hud.classList.remove('hidden');
      this.el['touch-ui'].classList.toggle('show', g.input.touch || 'ontouchstart' in window);
      this.bossBar(false);
      const ws = NR.Save.data.weapons[g.wdef.id];
      this.el.hWeapon.innerHTML = `<i style="background:${g.wdef.color}"></i>${g.wdef.name} <b style="color:${D.TIER_COLORS[D.plusTier(ws.plus)]}">+${ws.plus}</b>`;
      this.el.hStage.textContent = `STAGE ${g.stage} · ${g.zone.name}`;
      this.hudCache = {};
    },

    hud(g) {
      const s = NR.Save.data, p = g.player, c = this.hudCache, el = this.el;
      const set = (k, v, fn) => { if (c[k] !== v) { c[k] = v; fn(v); } };
      set('lv', s.level, (v) => (el.hLv.textContent = v));
      set('hp', Math.ceil(p.hp) + '/' + Math.ceil(g.st.maxHp), (v) => (el.hHpT.textContent = v.replace('/', ' / ')));
      set('hpw', (p.hp / g.st.maxHp * 100).toFixed(1), (v) => { el.hHp.style.width = v + '%'; el.hHp.parentNode.classList.toggle('low', v < 30); });
      set('xpw', (Math.min(1, s.xp / D.xpNeed(s.level)) * 100).toFixed(1), (v) => (el.hXp.style.width = v + '%'));
      set('cr', fmt(s.credits), (v) => (el.hCr.textContent = v));
      set('core', fmt(s.cores), (v) => (el.hCore.textContent = v));
      let prog, progT;
      if (g.phase === 'wave') { prog = Math.min(1, g.kills / g.goal); progT = `처치 ${g.kills} / ${g.goal}`; }
      else if (g.phase === 'warning') { prog = 1; progT = 'BOSS 출현!'; }
      else if (g.phase === 'boss') { prog = 1; progT = 'BOSS 전투 중'; }
      else if (g.phase === 'cleared') { prog = 1; progT = 'CLEAR!'; }
      else { prog = 0; progT = '격추됨'; }
      set('prog', (prog * 100).toFixed(1), (v) => (el.hProg.style.width = v + '%'));
      set('progT', progT, (v) => (el.hProgT.textContent = v));
      const b = g.boss;
      if (b && !b.dead) {
        const r = Math.max(0, b.hp / b.maxHp);
        set('bhp', (r * 100).toFixed(2), (v) => (el.bHp.style.width = v + '%'));
        this.bossLag = this.bossLag == null ? r : Math.max(r, this.bossLag - 0.004);
        el.bHpLag.style.width = (this.bossLag * 100).toFixed(2) + '%';
      }
      const dashF = p.dashCd > 0 ? 1 - p.dashCd / 1.3 : 1;
      set('dash', dashF.toFixed(2), (v) => { el.skDash.style.setProperty('--f', v); el.skDash.classList.toggle('ready', v >= 1); });
      const odF = g.od > 0 ? g.od / 7 : g.odMeter / 100;
      set('od', odF.toFixed(2) + (g.od > 0 ? 'a' : g.odMeter >= 100 ? 'r' : ''), () => {
        el.skOd.style.setProperty('--f', odF.toFixed(2));
        el.skOd.classList.toggle('ready', g.odMeter >= 100 && g.od <= 0);
        el.skOd.classList.toggle('active', g.od > 0);
        $('tOd').classList.toggle('ready', g.odMeter >= 100 && g.od <= 0);
      });
    },

    bossBar(on, name) {
      this.el.bossbar.classList.toggle('hidden', !on);
      if (on) { this.el.bName.textContent = name; this.bossLag = 1; this.el.bHp.style.width = '100%'; this.hudCache.bhp = null; }
    },

    banner(main, sub, cls) {
      const b = this.el.banner;
      b.className = '';
      b.querySelector('.b-main').textContent = main;
      b.querySelector('.b-sub').textContent = sub || '';
      void b.offsetWidth;
      b.className = 'show ' + (cls || '');
    },

    flashDamage() {
      const f = this.el.dmgflash;
      f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    },

    joy(on, ox, oy, dx, dy) {
      const j = this.el.joy;
      j.classList.toggle('on', on);
      if (!on) return;
      j.style.left = ox + 'px'; j.style.top = oy + 'px';
      this.el.joyKnob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    },

    togglePause(force) {
      const g = this.g;
      if (!g.running || g.ended) return;
      if (g.paused && !force) {
        g.paused = false; this.closeModal(); return;
      }
      if (g.paused) return;
      g.paused = true;
      NR.Save.save();
      const set = NR.Save.data.settings;
      this.openModal(`<h2 class="m-title">일시정지</h2>
        <div class="m-sub">STAGE ${g.stage} · 처치 ${g.run.kills} · 획득 ◆ ${fmt(g.run.credits)}</div>
        <div class="m-toggles">
          <label class="toggle"><input type="checkbox" data-set="sfx" ${set.sfx ? 'checked' : ''}><span></span>효과음</label>
          <label class="toggle"><input type="checkbox" data-set="music" ${set.music ? 'checked' : ''}><span></span>배경 음악</label>
          <label class="toggle"><input type="checkbox" data-set="autoFire" ${set.autoFire ? 'checked' : ''}><span></span>자동 조준</label>
        </div>
        <div class="m-btns">
          <button class="btn primary big" data-act="resume">계속하기</button>
          <button class="btn" data-act="retreat">귀환 (획득 보상 유지)</button>
        </div>`);
    },

    showResult(win, g) {
      const s = NR.Save.data, r = g.run;
      g.paused = false;
      const pow = D.power(s), rec = D.recPower(g.stage);
      const canNext = win && g.stage + 1 <= s.cleared + 1;
      const auto = win && s.settings.autoRepeat;
      const rows = `
        <div class="kv"><span>처치</span><b>${fmt(r.kills)}</b></div>
        <div class="kv"><span>전투 시간</span><b>${U.fmtTime(r.time)}</b></div>
        <div class="kv"><span>획득 크레딧</span><b class="cr">◆ ${fmt(r.credits)}</b></div>
        <div class="kv"><span>획득 코어</span><b class="core">✦ ${fmt(r.cores)}</b></div>
        <div class="kv"><span>경험치</span><b>${fmt(r.xp)}${r.levels ? ` <em>(LEVEL UP ×${r.levels})</em>` : ''}</b></div>`;
      this.openModal(`
        <h2 class="m-title ${win ? 'win' : 'lose'}">${win ? 'STAGE CLEAR' : g.retreated ? 'RETREAT' : 'MISSION FAILED'}</h2>
        <div class="m-sub">STAGE ${g.stage} · ${g.zone.name}${win && r.firstClear ? ' · <b class="new">최초 클리어!</b>' : ''}</div>
        <div class="m-rows">${rows}</div>
        ${!win && !g.retreated && pow < rec ? `<div class="m-tip">전투력 ${fmt(pow)} / 권장 ${fmt(rec)} — 무기를 강화하고 다시 도전하세요!</div>` : ''}
        ${auto ? `<div class="m-auto" id="autoTxt">3초 후 자동으로 반복 사냥을 시작합니다…</div>` : ''}
        <div class="m-btns">
          ${canNext ? '<button class="btn primary big" data-act="next">다음 스테이지 ▶</button>' : ''}
          <button class="btn ${canNext ? '' : 'primary big'}" data-act="retry">${win ? '반복 사냥' : '재도전'}</button>
          <button class="btn" data-act="toweapon">무기 강화</button>
          <button class="btn" data-act="hangar">격납고</button>
        </div>`);
      if (auto) {
        let left = 3;
        this.autoTimer = setInterval(() => {
          left--;
          const t = $('autoTxt');
          if (t) t.textContent = `${left}초 후 자동으로 반복 사냥을 시작합니다…`;
          if (left <= 0) { this.cancelAuto(); this.startStage(g.stage); }
        }, 1000);
      }
    },
    cancelAuto() { if (this.autoTimer) { clearInterval(this.autoTimer); this.autoTimer = null; } },

    openModal(html) {
      this.el.modalCard.innerHTML = html;
      this.el.modal.classList.remove('hidden');
    },
    closeModal() { this.el.modal.classList.add('hidden'); },

    toast(msg, cls) {
      const t = document.createElement('div');
      t.className = 'toast ' + (cls || '');
      t.textContent = msg;
      this.el.toasts.appendChild(t);
      setTimeout(() => t.classList.add('out'), 2200);
      setTimeout(() => t.remove(), 2700);
    },
  });
})();
