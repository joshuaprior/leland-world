// On-screen display: health, weapon, quest, fruit power, messages.
(() => {
  const $ = (id) => document.getElementById(id);
  const H = LW.hud = { msgT: 0, toastT: 0, hitT: 0, vigT: 0, prompt: null };
  const cache = {};
  const set = (id, prop, val) => {
    const k = id + prop;
    if (cache[k] === val) return;
    cache[k] = val;
    if (prop === 'text') $(id).textContent = val;
    else if (prop === 'html') $(id).innerHTML = val;
    else $(id).style[prop] = val;
  };
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  H.msg = (text, secs = 2) => {
    const [first, ...rest] = text.split('\n');
    $('msg').innerHTML = esc(first) + rest.map((r) => `<span class="sub">${esc(r)}</span>`).join('');
    $('msg').style.opacity = 1;
    H.msgT = secs;
  };
  H.toast = (text) => { $('toast').textContent = text; $('toast').style.opacity = 1; H.toastT = 1.1; };
  H.levelUp = (lvl) => {
    const el = $('lvlup');
    el.innerHTML = `LEVEL ${lvl}!<small>+10 max health · more damage · +1 skill point (K or Options → Skills)</small>`;
    el.classList.add('show');
    clearTimeout(H.lvlT);
    H.lvlT = setTimeout(() => el.classList.remove('show'), 2800);
  };
  H.saved = () => {
    $('savedmark').style.opacity = 1;
    clearTimeout(H.saveT);
    H.saveT = setTimeout(() => { $('savedmark').style.opacity = 0; }, 1600);
  };
  H.hitMarker = () => { $('hit').style.opacity = 1; H.hitT = 0.12; };
  H.hurtFlash = () => { H.vigT = 0.3; };
  H.showDead = () => {
    $('deadtxt').textContent = `You took down ${LW.player.kills} zombies. Your gear and quests are safe.`;
    $('dead').style.display = 'flex';
  };
  H.setPrompt = (text) => {
    const key = text && (LW.usingPad ? '○' : 'E');
    if (text === H.prompt && key === H.promptKey) return;
    H.prompt = text; H.promptKey = key;
    if (text) { $('prompt').innerHTML = `<b>${key}</b>${esc(text)}`; $('prompt').style.display = 'block'; }
    else $('prompt').style.display = 'none';
  };

  H.update = (dt) => {
    LW.map.update(dt);
    const P = LW.player, WP = LW.weapons, Q = LW.quests, F = LW.fruits, Z = LW.zombies;
    if (H.msgT > 0) { H.msgT -= dt; if (H.msgT <= 0) $('msg').style.opacity = 0; }
    if (H.toastT > 0) { H.toastT -= dt; if (H.toastT <= 0) $('toast').style.opacity = 0; }
    if (H.hitT > 0) { H.hitT -= dt; if (H.hitT <= 0) $('hit').style.opacity = 0; }
    H.vigT -= dt;
    set('vig', 'opacity', H.vigT > 0 ? '0.9' : P.hp < 30 ? '0.45' : '0');

    // health
    set('hpbar', 'width', `${Math.max(0, (P.hp / P.maxHp) * 100)}%`);
    const G = LW.prog;
    set('lvl', 'text', G.level >= G.MAX ? `Level ${G.level} (max!)` : `Level ${G.level} · ${G.xp} / ${G.need()} XP`);
    set('xpbar', 'width', `${G.level >= G.MAX ? 100 : (G.xp / G.need()) * 100}%`);
    const hpr = P.hp / P.maxHp;
    set('hpbar', 'background', hpr > 0.5 ? '#4cd964' : hpr > 0.25 ? '#ffcc00' : '#ff3b30');
    set('hptxt', 'text', Math.ceil(P.hp));
    set('safe', 'display', P.inBase() ? 'block' : 'none');

    // weapon
    const g = WP.guns[WP.cur];
    set('slots', 'html', WP.order.map((k, i) => {
      const w = WP.guns[k];
      if (!w.owned) return '';
      return `<span class="own ${k === WP.cur ? 'on' : ''}">${i + 1} ${w.name}${w.stars > 1 ? ' ' + '★'.repeat(w.stars) : ''}</span>`;
    }).join(''));
    set('wname', 'text', g.name + (g.stars > 1 ? ' ' + '★'.repeat(g.stars) : ''));
    let ammo;
    if (g.type === 'bow' || g.type === 'crossbow') ammo = `${WP.arrows} arrows`;
    else if (g.type === 'melee') ammo = 'Swing!';
    else if (WP.reload > 0) ammo = 'Reloading…';
    else ammo = `${g.mag} / ${g.reserve}`;
    set('ammo', 'text', ammo);
    set('durbar', 'width', `${g.dur}%`);
    set('durbar', 'background', g.dur > 50 ? '#4cd964' : g.dur > 25 ? '#ffcc00' : '#ff3b30');
    set('durtxt', 'text', g.dur <= 0 ? 'BROKEN: repair at the workbench!' : g.dur < 25 ? `Condition ${Math.ceil(g.dur)}%, may jam!` : `Condition ${Math.ceil(g.dur)}%`);
    // icons only: 💣 grenades (with the type's icon), 🩹 med kits, 🔩 scrap, ⚙️ parts
    const gIcon = { frag: '', fire: '🔥', ice: '❄️' }[WP.gType] || '';
    const gr = WP.gUnlocked.frag ? `<span class="it">💣${gIcon} ${WP.grenades[WP.gType]}</span>` : '';
    set('inv', 'html', `${gr}<span class="it">🩹 ${P.medkits}</span><span class="it">🔩 ${P.scrap}</span><span class="it">⚙️ ${P.parts}</span>`);

    // meals: icon, name and time left, e.g. " · 🍜 Speedy 3:42"
    const meal = (id, label) => { const s = Math.ceil(LW.base.buffs[id] || 0); return s > 0 ? ` · ${label} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; };
    // quest + bounty + clock
    set('qtitle', 'text', Q.title());
    set('qobj', 'text', Q.objective());
    const BT = LW.bounties, b = BT.active;
    set('qbtext', 'text', b ? '🎯 ' + BT.text() : '🎯 No bounty. Pick one at the quest board!');
    set('qbfill', 'width', b ? Math.round((100 * b.n) / b.need) + '%' : '0%');
    const qb = document.getElementById('qbounty'); if (qb.classList.contains('none') !== !b) qb.classList.toggle('none', !b);
    const D = LW.daynight;
    set('clock', 'text', `Day ${D.day} · ${D.label()}${meal('speed', '🍜 Speedy')}${meal('power', '🥧 Power')}${meal('iron', '🍲 Iron')}`);

    // fruit: three moves with cooldowns
    if (P.fruit) {
      const d = F.defs[P.fruit], L = F.level();
      set('fruitp', 'display', 'block');
      set('fname', 'text', `${d.name} (${d.kind})`);
      const keysTxt = LW.usingPad ? ['L2', 'R1', 'R3'] : ['F', 'C', 'X'];
      set('fmoves', 'html', d.moves.map((m, i) => {
        if (i >= L) return `<div class="fm off">${keysTxt[i]} · locked: ${m.name}</div>`;
        const pct = Math.round(100 - (F.cd[i] / (m.cd * LW.prog.fruitCdMul())) * 100);
        return `<div class="fm"><i style="width:${pct}%"></i><span>${keysTxt[i]} · ${m.name}</span></div>`;
      }).join('') + (F.nextNeed() ? `<div class="fmm">Mastery ${F.mastery[P.fruit] || 0} / ${F.nextNeed()}</div>` : '<div class="fmm">Fully mastered!</div>'));
    } else set('fruitp', 'display', 'none');

    // boss
    if (Z.boss && Z.boss.alive) {
      set('boss', 'display', 'block');
      set('bossname', 'text', Z.boss.T.name + (Z.boss.plates > 0 ? ' · ARMORED' : ''));
      set('bossbar', 'width', `${(Z.boss.hp / Z.boss.maxHp) * 100}%`);
    } else set('boss', 'display', 'none');
  };
})();
