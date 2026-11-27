// Quest engine: runs the story in src/quests/story.js, the quest board, quest log and the yellow marker beam.
(() => {
  const V = THREE.Vector3;
  const Q = LW.quests = {
    done: [], active: null, step: 0, count: 0, got: [],   // got: indexes of items/points already done in this step
    items: [], points: [], npc: null, allDone: false, ended: false,
  };
  const data = () => LW.questData;
  const get = (id) => data().find((q) => q.id === id);
  Q.current = () => (Q.active ? get(Q.active) : null);
  Q.curStep = () => { const q = Q.current(); return q ? q.steps[Q.step] : null; };
  Q.next = () => data().find((q) => !Q.done.includes(q.id));
  const stepText = (s, n) => (typeof s.text === 'function' ? s.text(n) : s.text || '');
  const need = (s) => (s.type === 'collect' ? s.at.length : s.type === 'activate' ? s.points.length : s.count || 1);

  Q.init = () => {
    const W = LW.world;
    Q.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 80, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    Q.beam.position.y = 40;
    LW.scene.add(Q.beam);
    LW.addInteract({ pos: W.spots.board, r: 3, label: () => Q.boardLabel(), act: () => Q.board() });
    LW.addInteract({ pos: W.spots.ammo, r: 3, label: () => 'Refill ammo', act: () => LW.weapons.refill() });
    Q.shotgun = LW.fx.addPickup('weapon', W.spots.shotgun.x, W.spots.shotgun.z, { weapon: 'shotgun' });
    LW.addInteract({ pos: W.spots.roadblock, r: 5, label: () => (W.gates.woods.open ? null : 'Look at the roadblock'),
      act: () => LW.hud.msg('These logs are too heavy to move by hand.\nCheck the quest board in your base!', 3) });
  };

  Q.title = () => {
    const q = Q.current();
    if (q) return `${q.title}`;
    if (Q.ended) return 'Free play: you beat Leland World!';
    if (Q.allDone) return 'Free play';
    return 'No active quest';
  };
  Q.objective = () => {
    const s = Q.curStep();
    if (s) return stepText(s, Q.count);
    if (Q.allDone) return 'Every quest is done! Bounties at the quest board keep coming.';
    const n = Q.next();
    if (n && !n.board) return 'Your next quest is starting...';
    return `Go to the QUEST BOARD in your base and press ${LW.usingPad ? '○' : 'E'}.`;
  };

  Q.boardLabel = () => {
    const q = Q.current(), s = Q.curStep();
    if (s && s.type === 'return') return `Turn in "${q.title}"`;
    if (!q && Q.next() && Q.next().board) return `Take quest: "${Q.next().title}"`;
    return 'Quest board (bounties)';
  };
  Q.board = () => {
    const s = Q.curStep();
    if (s && s.type === 'return') return Q.advance();
    if (!Q.active && Q.next() && Q.next().board) return Q.start(Q.next().id);
    LW.bounties.openBoard();
  };

  function horde(h) {
    if (!h) return;
    for (let i = 0; i < h.n; i++) {
      const a = Math.random() * Math.PI * 2, r = h.rMin + Math.random() * (h.rMax - h.rMin);
      const p = new V(h.at[0] + Math.sin(a) * r, 0, h.at[1] + Math.cos(a) * r);
      if (LW.world.inBase(p, 3) || LW.world.waterAt(p.x, p.z)) continue;
      LW.world.resolve(p, 0.5, true);
      LW.zombies.spawn(p.x, p.z, { quest: true, aggro: h.aggro || 0, fast: h.fast, kind: h.kind });
    }
  }

  function clearStepThings() {
    for (const it of Q.items) if (!it.taken) { LW.fx.removeObj(it.mesh); const i = LW.fx.pickups.indexOf(it); if (i >= 0) LW.fx.pickups.splice(i, 1); }
    Q.items = [];
    for (const p of Q.points) p.dead = true;
    Q.points = [];
    if (Q.npc) { LW.base.removeNpc(Q.npc); Q.npc = null; }
  }

  function doEffects(e, restoring) {
    if (!e) return;
    const WP = LW.weapons, W = LW.world;
    if (e.openGate) W.openGate(e.openGate);
    if (restoring) return;
    if (e.sail) LW.travel.sail(e.sail);
    if (e.msg) LW.hud.msg(e.msg, 4.5);
    horde(e.horde);
    if (e.rescue) LW.base.rescue(e.rescue);
    if (e.unlock) { WP.gUnlocked[e.unlock] = true; WP.grenades[e.unlock] = Math.max(WP.grenades[e.unlock], 3); WP.gType = e.unlock; }
    if (e.give) { const g = WP.guns[e.give]; g.owned = true; if (g.reserveMax) g.reserve = Math.max(g.reserve, Math.round(g.reserveMax / 2)); WP.select(e.give); }
    if (e.spawnWeapon) for (const sw of [].concat(e.spawnWeapon)) if (!WP.guns[sw.weapon].owned) LW.fx.addPickup('weapon', sw.at[0], sw.at[1], { weapon: sw.weapon, y: sw.at[2] });
  }

  // Set up the current step. `restoring` = loading a save (no hordes, no messages).
  Q.setupStep = (restoring) => {
    const s = Q.curStep();
    clearStepThings();
    if (!s) return;
    if (s.start) doEffects(s.start, restoring);
    if (restoring && s.start && s.start.spawnWeapon) doEffects({ spawnWeapon: s.start.spawnWeapon });
    if (s.type === 'collect') {
      s.at.forEach(([x, z, y], i) => {
        if (Q.got.includes(i)) return;
        const p = LW.fx.addPickup(s.item, x, z, { glow: true, y });
        p.questIndex = i; Q.items.push(p);
      });
    } else if (s.type === 'activate') {
      s.points.forEach(([x, z, y], i) => {
        if (Q.got.includes(i)) return;
        const it = LW.addInteract({ pos: new V(x, y || 0, z), r: 3, label: () => s.label, act: () => Q.activate(s, i) });
        it.index = i; Q.points.push(it);
      });
    } else if (s.type === 'talk') {
      Q.npc = LW.base.spawnNpc(s.npc, s.at[0], s.at[1], () => { LW.hud.msg(s.say.replace(/^([\w. ]+): /, '$1:\n'), 6); Q.advance(); });
    } else if (s.type === 'boss') {
      if (!LW.zombies.boss) LW.zombies.spawn(s.at[0], s.at[1], { quest: true, kind: s.kind, y: s.at[2] });
    } else if (s.type === 'fruit') {
      LW.fruits.spawnPedestals();
    }
  };

  Q.activate = (s, i) => {
    if (Q.got.includes(i)) return;
    Q.got.push(i); Q.count = Q.got.length;
    if (s.label === 'Light the signal fire') { const f = LW.world.firePits && LW.world.firePits[i]; if (f) { f.flame.visible = true; f.lit = true; } LW.audio.play('fire'); }
    else LW.audio.play('pickup');
    const pt = Q.points.find((p) => p.index === i);
    if (pt) pt.dead = true;
    if (Q.count >= need(s)) Q.advance();
    else LW.hud.toast(stepText(s, Q.count));
  };

  Q.start = (id) => {
    const q = get(id);
    Q.active = id; Q.step = 0; Q.count = 0; Q.got = [];
    LW.hud.msg(`NEW QUEST: ${q.title}\n${q.give}`, 6);
    LW.audio.play('quest');
    Q.setupStep(false);
    LW.save.save();
  };

  Q.advance = () => {
    const q = Q.current(), s = Q.curStep();
    if (!q) return;
    clearStepThings();
    doEffects(s.after, false);
    Q.step++; Q.count = 0; Q.got = [];
    if (Q.step >= q.steps.length) return Q.complete();
    if (!s.after || !s.after.msg) LW.hud.toast('Next: ' + stepText(Q.curStep(), 0));
    Q.setupStep(false);
    LW.save.save();
  };

  Q.complete = () => {
    const q = Q.current(), WP = LW.weapons, r = q.reward || {};
    if (r.unlock === 'bow') { WP.guns.bow.owned = true; WP.arrows = Math.max(WP.arrows, 15); WP.select('bow'); }
    if (r.unlock === 'grenades') { WP.gUnlocked.frag = true; WP.grenades.frag = Math.max(WP.grenades.frag, 5); }
    Q.done.push(q.id);
    Q.active = null; Q.step = 0; Q.count = 0; Q.got = [];
    const lastMsg = q.steps[q.steps.length - 1].after && q.steps[q.steps.length - 1].after.msg;
    const delay = (r.delay || (lastMsg ? 5 : 0)) * 1000;
    if (r.msg) { if (delay) setTimeout(() => LW.hud.msg(r.msg, 5), delay); else LW.hud.msg(r.msg, 5); }
    else LW.hud.toast(`Quest complete: ${q.title}!`);
    LW.audio.play('reward');
    LW.prog.addXP(q.xp || 100, 'quest');
    if (r.ending) { Q.ended = true; setTimeout(() => LW.travel.ending(), 3000); }
    const n = Q.next();
    if (!n) Q.allDone = true;
    else if (!n.board) setTimeout(() => { if (!Q.active && Q.next() === n) Q.start(n.id); }, delay + (r.msg ? 6000 : 3500));
    LW.save.save();
  };

  Q.onPickup = (type, p) => {
    const s = Q.curStep();
    if (!s || s.type !== 'collect' || s.item !== type) return;
    if (p && p.questIndex !== undefined && !Q.got.includes(p.questIndex)) Q.got.push(p.questIndex);
    Q.count = Q.got.length;
    if (Q.count >= need(s)) Q.advance();
    else LW.hud.toast(stepText(s, Q.count));
  };

  Q.onKill = (z) => {
    const s = Q.curStep();
    if (!s) return;
    if (s.type === 'boss' && z.boss && z.kind === s.kind) { LW.audio.play('reward'); Q.advance(); }
    else if (s.type === 'kill' && (!s.kinds || s.kinds.includes(z.kind))) {
      Q.count++;
      if (Q.count >= s.count) Q.advance();
    }
  };
  Q.onEat = () => { const s = Q.curStep(); if (s && s.type === 'fruit') Q.advance(); };

  Q.markerPos = () => {
    const s = Q.curStep(), S = LW.world.spots, P = LW.player.pos;
    if (!s) { const n = Q.next(); return n && n.board ? S.board : null; }
    if (s.type === 'return') return S.board;
    const nearest = (list, posOf) => { let best = null, bd = 1e9; for (const it of list) { const p = posOf(it); if (!p) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } } return best; };
    if (s.type === 'collect') return nearest(Q.items, (it) => (it.taken ? null : it.mesh.position));
    if (s.type === 'activate') return nearest(Q.points, (p) => (p.dead ? null : p.pos));
    if (s.type === 'boss' && LW.zombies.boss) return LW.zombies.boss.pos;
    if (s.type === 'kill') return nearest(LW.zombies.list, (z) => (z.alive && z.quest ? z.pos : null)) || (s.start && s.start.horde ? { x: s.start.horde.at[0], z: s.start.horde.at[1] } : null);
    if (s.at) return { x: s.at[0], z: s.at[1] };
    return null;
  };

  function checkGoto() {
    const s = Q.curStep();
    if (!s || s.type !== 'goto') return;
    const P = LW.player.pos;
    if (Math.hypot(P.x - s.at[0], P.z - s.at[1]) < (s.r || 5) && (!s.minY || P.y >= s.minY)) Q.advance();
  }

  // ---------- quest log ----------
  Q.logOpen = false;
  Q.toggleLog = (force) => {
    Q.logOpen = force !== undefined ? force : !Q.logOpen;
    const el = document.getElementById('qlog');
    el.style.display = Q.logOpen ? 'flex' : 'none';
    if (!Q.logOpen) return;
    const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const q = Q.current();
    let html = '<h2>Quest Log</h2>';
    if (q) {
      html += `<div class="ql-cur"><div class="ql-area">${esc(q.area)}</div><div class="ql-title">${esc(q.title)}</div><p>${esc(q.give)}</p><ul>`;
      q.steps.forEach((s, i) => {
        html += `<li class="${i < Q.step ? 'ok' : i === Q.step ? 'now' : 'later'}">${i < Q.step ? '✓' : i === Q.step ? '▶' : '•'} ${esc(i > Q.step ? '???' : stepText(s, i === Q.step ? Q.count : need(s)))}</li>`;
      });
      html += `</ul><div class="ql-xp">Reward: ${q.xp} XP</div></div>`;
    } else html += `<p>${esc(Q.objective())}</p>`;
    if (LW.bounties.active) html += `<h3>Bounty</h3><p>${esc(LW.bounties.text())}</p>`;
    html += `<h3>Story progress: ${Q.done.length} / ${data().length} quests</h3>`;
    const areas = [...new Set(data().map((d) => d.area))];
    html += '<ul>' + areas.map((a) => {
      const qs = data().filter((d) => d.area === a), n = qs.filter((d) => Q.done.includes(d.id)).length;
      return `<li class="${n === qs.length ? 'ok' : n ? 'now' : 'later'}">${n === qs.length ? '✓' : '•'} ${esc(a)}: ${n} / ${qs.length}</li>`;
    }).join('') + '</ul>';
    html += '<p class="dim">Press Q / touchpad to close.</p>';
    el.querySelector('.panel').innerHTML = html;
  };

  // ---------- save / load ----------
  Q.serialize = () => ({ done: Q.done.slice(), active: Q.active, step: Q.step, count: Q.count, got: Q.got.slice(), ended: Q.ended });
  Q.restore = (s) => {
    Q.done = (s.done || []).filter(get);
    Q.active = s.active && get(s.active) ? s.active : null;
    Q.step = s.step || 0; Q.count = s.count || 0; Q.got = s.got || []; Q.ended = !!s.ended;
    Q.allDone = !Q.next();
    const replay = (st) => { if (st.after) { doEffects(st.after, true); if (st.after.rescue) LW.base.rescue(st.after.rescue, true); } };
    for (const id of Q.done) get(id).steps.forEach(replay);
    const cur = Q.current();
    if (cur) cur.steps.slice(0, Q.step).forEach(replay);
    Q.setupStep(true);
    if (!Q.active && Q.next() && !Q.next().board) Q.start(Q.next().id);
  };

  Q.update = (dt, t) => {
    checkGoto();
    const p = Q.markerPos();
    Q.beam.visible = !!p;
    if (p) { Q.beam.position.x = p.x; Q.beam.position.z = p.z; }
    Q.beam.material.opacity = 0.2 + Math.sin(t * 3) * 0.08;
    const s = Q.curStep();
    LW.world.questMark.visible = !!((!Q.active && Q.next() && Q.next().board) || (s && s.type === 'return'));
    LW.world.questMark.position.y = 5.6 + Math.sin(t * 4) * 0.25;
  };
})();
