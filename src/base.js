// Your base: survivors who move in (and their shops), base upgrades built at the workbench,
// supply crates around the world, meal buffs, and bounties.
(() => {
  const V = THREE.Vector3;
  const B = LW.base = { rescued: [], npcs: [], built: {}, food: 0, foodT: 0, buffs: {}, crates: [], turrets: [] };
  const M = () => LW.menu;

  B.SURVIVORS = {
    rusty: { name: 'Rusty', role: 'Mechanic', shirt: 0x3a5a8a, hair: 0x8a4a20, home: [-50, -41], open: () => B.rustyMenu() },
    doc: { name: 'Doc Mira', role: 'Doctor', shirt: 0xf4f4f4, hair: 0x2a1a10, home: [-68, -22], open: () => B.docMenu() },
    penny: { name: 'Penny', role: 'Trader', shirt: 0xd0a020, hair: 0xd04020, home: [-46, -24], open: () => B.pennyMenu() },
    chef: { name: 'Chef Bo', role: 'Cook', shirt: 0xf0f0f0, hair: 0x111111, hat: true, home: [-58, -14], open: () => B.chefMenu() },
    hawk: { name: 'Hawk', role: 'Scout', shirt: 0x4a5a32, hair: 0x6a5a3a, home: [-44, -36], open: () => B.hawkMenu() },
  };

  // ---------- people ----------
  function personMesh(s) {
    const W = LW.world, g = new THREE.Group(), geo = W.boxGeo;
    const part = (c, w, h, d, x, y, z) => { const m = new THREE.Mesh(geo, W.mat(c)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); };
    part(0x2f3a55, 0.22, 0.75, 0.22, -0.15, 0.4, 0); part(0x2f3a55, 0.22, 0.75, 0.22, 0.15, 0.4, 0);
    part(s.shirt, 0.6, 0.75, 0.35, 0, 1.15, 0);
    part(0xe0b08a, 0.16, 0.65, 0.16, -0.4, 1.15, 0); part(0xe0b08a, 0.16, 0.65, 0.16, 0.4, 1.15, 0);
    part(0xe0b08a, 0.42, 0.42, 0.42, 0, 1.75, 0);
    part(s.hair, 0.46, 0.14, 0.46, 0, 2.0, 0.02);
    part(0x222222, 0.06, 0.06, 0.02, -0.1, 1.8, -0.22); part(0x222222, 0.06, 0.06, 0.02, 0.1, 1.8, -0.22);
    if (s.hat) part(0xffffff, 0.4, 0.4, 0.4, 0, 2.2, 0);
    const lab = W.label(`${s.name} · ${s.role}`, 0, 0, 0, '#9f6', 3); LW.scene.remove(lab); lab.position.set(0, 2.7, 0); g.add(lab);
    return g;
  }
  B.spawnNpc = (id, x, z, onTalk) => {
    const s = B.SURVIVORS[id];
    const mesh = personMesh(s);
    const y = LW.world.groundAt(x, z, 1);
    mesh.position.set(x, y, z); LW.scene.add(mesh);
    const it = LW.addInteract({ pos: new V(x, y, z), r: 2.8, label: () => `Talk to ${s.name}`, act: onTalk });
    const npc = { id, mesh, it };
    B.npcs.push(npc);
    return npc;
  };
  B.removeNpc = (npc) => { LW.fx.removeObj(npc.mesh); npc.it.dead = true; B.npcs.splice(B.npcs.indexOf(npc), 1); };
  B.rescue = (id, quiet) => {
    if (B.rescued.includes(id)) return;
    B.rescued.push(id);
    const s = B.SURVIVORS[id];
    const npc = B.spawnNpc(id, s.home[0], s.home[1], () => s.open());
    npc.it.label = () => `${s.name} (${s.role})`;
    if (!quiet) LW.save.save();
  };
  B.has = (id) => B.rescued.includes(id);

  // ---------- survivor shops ----------
  B.rustyMenu = () => {
    const WP = LW.weapons;
    const build = () => {
      const items = [{ label: 'Repair all gear', desc: '1 scrap fixes 10% condition', act: () => { WP.repairAll(); } }];
      for (const k of WP.order) {
        const g = WP.guns[k];
        if (!g.owned) continue;
        const cost = g.stars === 1 ? [25, 2] : [60, 5];
        items.push({
          label: `${g.name} ${'★'.repeat(g.stars)}${'☆'.repeat(3 - g.stars)}`,
          desc: g.stars >= 3 ? 'Fully upgraded!' : `Upgrade to ★${g.stars + 1}: +25% damage, bigger magazine, wears out slower · ${cost[0]} scrap + ${cost[1]} parts`,
          disabled: g.stars >= 3,
          act: () => { if (M().pay(cost[0], cost[1])) { g.stars++; g.dur = 100; LW.hud.toast(`${g.name} is now ★${g.stars}!`); LW.save.save(true); } },
        });
      }
      return items;
    };
    M().open({ title: 'Rusty the Mechanic', subtitle: '"What can I fix up for ya?"', items: build(), rebuild: build });
  };
  B.docMenu = () => {
    const P = LW.player;
    const build = () => [
      { label: 'Patch me up', desc: 'Free: heal to full health', act: () => { P.hp = P.maxHp; LW.audio.play('pickup'); LW.hud.toast('All healed up!'); } },
      { label: `Make a med kit (${P.medkits}/${P.medMax})`, desc: '8 scrap · use it anywhere with H / D-pad down', disabled: P.medkits >= P.medMax,
        act: () => { if (M().pay(8)) P.medkits++; } },
    ];
    M().open({ title: 'Doc Mira', subtitle: '"Stay safe out there!"', items: build(), rebuild: build });
  };
  B.pennyMenu = () => {
    const WP = LW.weapons, P = LW.player;
    const build = () => [
      { label: 'Buy 1 part', desc: '10 scrap', act: () => { if (M().pay(10)) P.parts++; } },
      { label: 'Sell 1 part', desc: 'get 6 scrap', disabled: P.parts < 1, act: () => { P.parts--; P.scrap += 6; LW.audio.play('pickup'); } },
      { label: 'Buy 2 frag grenades', desc: '12 scrap', disabled: !WP.gUnlocked.frag, act: () => { if (M().pay(12)) WP.grenades.frag = Math.min(WP.gMax, WP.grenades.frag + 2); } },
      { label: 'Buy 2 fire grenades', desc: '15 scrap', disabled: !WP.gUnlocked.fire, act: () => { if (M().pay(15)) WP.grenades.fire = Math.min(WP.gMax, WP.grenades.fire + 2); } },
      { label: 'Buy 2 ice grenades', desc: '15 scrap', disabled: !WP.gUnlocked.ice, act: () => { if (M().pay(15)) WP.grenades.ice = Math.min(WP.gMax, WP.grenades.ice + 2); } },
      { label: 'Buy 10 arrows', desc: '8 scrap', disabled: !WP.guns.bow.owned && !WP.guns.crossbow.owned, act: () => { if (M().pay(8)) WP.arrows = Math.min(WP.arrowsMax, WP.arrows + 10); } },
      { label: 'Buy a med kit', desc: '12 scrap', disabled: P.medkits >= P.medMax, act: () => { if (M().pay(12)) P.medkits++; } },
    ];
    M().open({ title: 'Penny the Trader', subtitle: '"Everything has a price!"', items: build(), rebuild: build });
  };
  B.chefMenu = () => {
    const meal = (id, name, desc) => ({
      label: name, desc: `${desc} for 4 minutes · ${B.food ? '1 garden food' : '6 scrap'}`,
      act: () => {
        if (B.food > 0) B.food--; else if (!M().pay(6)) return;
        B.buffs[id] = 240; LW.audio.play('eat'); LW.hud.toast(`Yum! ${name}! ${desc} for 4 minutes. It works right away.`); return 'close';
      },
    });
    M().open({ title: 'Chef Bo', subtitle: `"Hungry? I'll cook you up something good!" (Garden food: ${B.food})`, items: [
      meal('speed', 'Speedy Noodles', 'Move 25% faster'),
      meal('power', 'Power Pie', 'Deal 25% more damage'),
      meal('iron', 'Iron Stew', 'Take 30% less damage'),
    ] });
  };
  B.hawkMenu = () => {
    const left = B.crates.filter((c) => !c.opened).length;
    M().open({ title: 'Hawk the Scout', subtitle: `"I've marked every supply crate on your map. ${left} still have loot. They refill every morning!"`, items: [
      { label: 'Thanks, Hawk!', act: () => 'close' },
    ] });
  };
  B.buff = (id) => (B.buffs[id] || 0) > 0;

  // ---------- base upgrades ----------
  B.UPGRADES = [
    { id: 'turrets', name: 'Auto-Turrets', cost: [40, 4], desc: 'Two turrets at the gate shoot zombies that come close' },
    { id: 'garden', name: 'Garden', cost: [20, 0], desc: 'Grows food for Chef Bo\'s meals (1 every 2 minutes)' },
    { id: 'bunks', name: 'Bunks', cost: [30, 2], desc: 'Sleep through the night, heal up and save' },
    { id: 'radio', name: 'Radio Tower', cost: [35, 3], desc: 'Bigger bounty rewards and more bounties to pick from' },
    { id: 'rack', name: 'Armory Rack', cost: [30, 3], desc: '+3 grenades, +10 arrows, +2 med kits you can carry' },
  ];
  B.benchMenu = () => {
    const build = () => {
      const items = [{ label: 'Repair all gear', desc: '1 scrap fixes 10% condition', act: () => { LW.weapons.repairAll(); } }];
      if (!B.has('rusty')) items.push({ label: 'Weapon upgrades', desc: 'Rescue a mechanic to unlock (he\'s somewhere in Whispering Woods)', disabled: true, act: () => {} });
      else items.push({ label: 'Weapon upgrades', desc: 'Talk to Rusty, right next to the workbench', act: () => { B.rustyMenu(); return 'keep'; } });
      items.push({ header: 'Build base upgrades' });
      for (const u of B.UPGRADES) {
        const done = B.built[u.id];
        items.push({ label: `${u.name}${done ? ' ✓' : ''}`, desc: done ? 'Built!' : `${u.desc} · ${u.cost[0]} scrap${u.cost[1] ? ' + ' + u.cost[1] + ' parts' : ''}`, disabled: !!done,
          act: () => { if (M().pay(u.cost[0], u.cost[1])) { B.build(u.id); LW.hud.toast(`${u.name} built!`); LW.save.save(true); } } });
      }
      return items;
    };
    M().open({ title: 'Workbench', subtitle: 'Repair gear and build upgrades for your base.', items: build(), rebuild: build });
  };

  B.build = (id, quiet) => {
    if (B.built[id] && B.builtMesh && B.builtMesh[id]) return;
    B.built[id] = true;
    B.builtMesh = B.builtMesh || {};
    const W = LW.world, S = LW.scene;
    if (id === 'turrets') {
      for (const [x, z] of [[-39, -33.5], [-39, -22.5]]) {
        W.cyl(x, 0, z, 0.3, 2.2, 0x555555);
        const head = new THREE.Group();
        const body = new THREE.Mesh(W.boxGeo, W.mat(0x3a4a5a)); body.scale.set(0.7, 0.5, 0.9); head.add(body);
        const barrel = new THREE.Mesh(W.boxGeo, W.mat(0x111111)); barrel.scale.set(0.12, 0.12, 0.9); barrel.position.z = -0.8; head.add(barrel);
        head.position.set(x, 2.5, z); S.add(head);
        B.turrets.push({ head, x, z, cd: 0 });
      }
    } else if (id === 'garden') {
      W.box(-80, -38, 5, 6, 0.3, 0x4a3020, { collide: false });
      for (let i = 0; i < 8; i++) W.box(-82 + (i % 2) * 3.5, -40.5 + Math.floor(i / 2) * 1.6, 0.5, 0.5, 0.6, 0x4ac040, { y: 0.3, collide: false });
      LW.addInteract({ pos: new V(-80, 0, -38), r: 3.5, label: () => `Harvest the garden (${B.food} food)`, act: () => {
        if (!B.food) { LW.hud.toast('Nothing ripe yet. Check back soon!'); return; }
        LW.hud.toast(`You have ${B.food} food. Chef Bo can cook it into meals!`);
      } });
      W.label('GARDEN', -80, 2.4, -38, '#9f6', 3);
    } else if (id === 'bunks') {
      for (let i = 0; i < 3; i++) { W.box(-82, -20 + i * 2.2, 1.2, 2, 0.6, 0x5a6a8a); W.box(-82, -20 + i * 2.2, 1.2, 2, 0.2, 0xe8e0c8, { y: 1.4, collide: false }); }
      LW.addInteract({ pos: new V(-81, 0, -18), r: 3, label: () => (LW.daynight.isNight() ? 'Sleep until morning (heal + save)' : 'Rest (heal + save)'), act: () => B.sleep() });
      W.label('BUNKS', -82, 2.6, -18, '#cfe', 3);
    } else if (id === 'radio') {
      W.cyl(-40, 0, -46, 0.25, 12, 0x888888);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); lamp.position.set(-40, 12.3, -46); S.add(lamp);
      B.radioLamp = lamp;
      W.label('RADIO', -40, 13.5, -46, '#ff9a5a', 3);
    } else if (id === 'rack') {
      W.box(-72, -46.8, 4, 0.6, 2.2, 0x5a4a3a);
      const WP = LW.weapons, P = LW.player;
      WP.gMax = 8; WP.arrowsMax = 30; P.medMax = 5;
    }
    B.builtMesh[id] = true;
    void quiet;
  };

  B.sleep = () => {
    const P = LW.player;
    P.hp = P.maxHp;
    if (LW.daynight.isNight()) { LW.daynight.skipToMorning(); LW.hud.msg('You slept until morning.\nGood morning! Supply crates have been refilled.', 3); }
    else LW.hud.msg('You rest for a bit.\nFully healed!', 2);
    LW.save.save();
  };

  // ---------- supply crates ----------
  const CRATES = [
    [-7, -46.5], [60, -46], [10, -2], [-26, 26], [-84, 0],               // Hometown
    [-15, -83], [-44, -114], [54, -158], [-80, -187], [77, -97],        // Woods
    [152, -112], [150, -153], [220, -138], [230, -198], [185, -116, 20], // City
    [140, -41], [170, -44], [275, -38], [225, -41], [137, 13, 12],       // Fort
    [446, 166], [516, 211], [480, 295, 4],                               // Island
  ];
  B.initCrates = () => {
    const W = LW.world;
    CRATES.forEach(([x, z, y = 0], i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(W.boxGeo, W.mat(0x6a5a2a)); body.scale.set(1.2, 0.8, 0.8); body.position.y = 0.4; g.add(body);
      const lid = new THREE.Mesh(W.boxGeo, W.mat(0x8a7a3a)); lid.scale.set(1.25, 0.15, 0.85); lid.position.y = 0.85; g.add(lid);
      const band = new THREE.Mesh(W.boxGeo, W.mat(0xd9c38a)); band.scale.set(0.15, 0.82, 0.82); band.position.y = 0.4; g.add(band);
      g.position.set(x, y, z); LW.scene.add(g);
      const c = { i, x, z, y, mesh: g, lid, opened: false };
      c.it = LW.addInteract({ pos: new V(x, y, z), r: 2.2, label: () => (c.opened ? null : 'Open supply crate'), act: () => B.openCrate(c) });
      B.crates.push(c);
    });
  };
  B.openCrate = (c) => {
    if (c.opened) return;
    c.opened = true; c.lid.rotation.x = -1.2; c.lid.position.z = 0.3;
    const P = LW.player, WP = LW.weapons, got = [];
    const scrap = 3 + Math.floor(Math.random() * 5); P.scrap += scrap; got.push(`${scrap} scrap`);
    if (Math.random() < 0.55) { const n = 1 + (Math.random() < 0.3 ? 1 : 0); P.parts += n; got.push(`${n} part${n > 1 ? 's' : ''}`); }
    if (Math.random() < 0.4) { WP.addAmmoPickup(); WP.addAmmoPickup(); got.push('ammo'); }
    if (Math.random() < 0.2 && P.medkits < P.medMax) { P.medkits++; got.push('a med kit'); }
    if (Math.random() < 0.15 && WP.gUnlocked.frag) { WP.grenades.frag = Math.min(WP.gMax, WP.grenades.frag + 1); got.push('a grenade'); }
    LW.audio.play('pickup');
    LW.hud.toast('Crate: ' + got.join(', '));
    LW.bounties.onCrate();
  };
  B.refillCrates = () => { for (const c of B.crates) { c.opened = false; c.lid.rotation.x = 0; c.lid.position.z = 0; } };

  // ---------- update ----------
  B.update = (dt) => {
    for (const k of Object.keys(B.buffs)) if (B.buffs[k] > 0) B.buffs[k] -= dt;
    if (B.built.garden && B.food < 5) { B.foodT += dt; if (B.foodT > 120) { B.foodT = 0; B.food++; } }
    if (B.radioLamp) B.radioLamp.visible = Math.sin(performance.now() / 300) > 0;
    for (const t of B.turrets) {
      t.cd -= dt;
      let best = null, bd = 30;
      for (const z of LW.zombies.list) {
        if (!z.alive || z.sleeping) continue;
        const d = Math.hypot(z.pos.x - t.x, z.pos.z - t.z);
        if (d < bd) { bd = d; best = z; }
      }
      if (!best) continue;
      t.head.rotation.y = Math.atan2(-(best.pos.x - t.x), -(best.pos.z - t.z));
      if (t.cd <= 0) {
        t.cd = 0.4;
        const to = new V(best.pos.x, best.pos.y + 1.2 * best.s, best.pos.z);
        LW.fx.bolt(new V(t.x, 2.5, t.z), to, 0xffe080, 0.05, 0.05);
        LW.zombies.damage(best, 18, null, { src: 'turret', quiet: false });
        LW.audio.play('turret');
      }
    }
  };

  B.init = () => {
    const W = LW.world;
    LW.addInteract({ pos: W.spots.bench, r: 3, label: () => 'Use the workbench (repair + build)', act: () => B.benchMenu() });
    W.box(-66, -46.8, 3, 0.8, 2, 0x6a3a6a);
    W.label('FRUIT CABINET', -66, 2.8, -46.8, '#e08aff', 3.5);
    LW.addInteract({ pos: new V(-66, 0, -44.8), r: 2.8, label: () => 'Open the Fruit Cabinet', act: () => LW.fruits.openCabinet() });
    B.initCrates();
  };

  // Behind the start screen: turrets swing around and fire at pretend zombies outside the gate.
  B.previewTurrets = (dt) => {
    for (const t of B.turrets) {
      t.pcd = (t.pcd === undefined ? Math.random() * 1.5 : t.pcd) - dt;
      if (t.pcd > 0) continue;
      t.pcd = 0.5 + Math.random() * 1.8;
      const tx = -12 - Math.random() * 22, tz = -28 + (Math.random() - 0.5) * 22;
      t.head.rotation.y = Math.atan2(-(tx - t.x), -(tz - t.z));
      const to = new V(tx, 1.2, tz);
      LW.fx.bolt(new V(t.x, 2.5, t.z), to, 0xffe080, 0.05, 0.05);
      LW.fx.burst(to, 0x4f7a2a, 8, 4, 0.5, 0.15);
    }
  };
  B.serialize = () => ({ rescued: B.rescued.slice(), built: Object.assign({}, B.built), food: B.food, buffs: Object.assign({}, B.buffs), crates: B.crates.filter((c) => c.opened).map((c) => c.i) });
  B.restore = (s) => {
    for (const id of s.rescued || []) B.rescue(id, true);
    for (const id of Object.keys(s.built || {})) B.build(id, true);
    B.food = s.food || 0; B.buffs = s.buffs || {};
    for (const i of s.crates || []) { const c = B.crates[i]; if (c) { c.opened = true; c.lid.rotation.x = -1.2; c.lid.position.z = 0.3; } }
  };
})();

// ---------- bounties ----------
(() => {
  const BT = LW.bounties = { active: null, done: 0 };
  const KIND_NAMES = { walker: 'zombies', runner: 'Runners', spitter: 'Spitters', brute: 'Brutes', boomer: 'Boomers', soldier: 'Soldiers' };
  function kindsAvailable() {
    const g = LW.world.gates, k = ['walker'];
    if (g.woods && g.woods.open) k.push('runner', 'spitter');
    if (g.bridge && g.bridge.open) k.push('brute', 'boomer');
    if (g.fort && g.fort.open) k.push('soldier');
    return k;
  }
  function make() {
    const big = LW.base.built.radio ? 1.6 : 1;
    if (Math.random() < 0.25) return { type: 'crate', need: 3, n: 0, reward: [Math.round(20 * big), Math.round(2 * big), Math.round(200 * big)] };
    const ks = kindsAvailable(), kind = ks[Math.floor(Math.random() * ks.length)];
    const need = kind === 'walker' ? 20 : kind === 'brute' ? 3 : 8;
    return { type: 'kill', kind, need, n: 0, reward: [Math.round((15 + need) * big), Math.round((kind === 'walker' ? 1 : 2) * big), Math.round((150 + need * 10) * big)] };
  }
  BT.text = () => {
    const b = BT.active;
    if (!b) return '';
    return (b.type === 'kill' ? `Bounty: defeat ${b.need} ${KIND_NAMES[b.kind]}` : `Bounty: open ${b.need} supply crates`) + ` (${b.n}/${b.need})`;
  };
  BT.openBoard = () => {
    const build = () => {
    const items = [];
    if (BT.active) {
      items.push({ label: 'Current: ' + BT.text(), desc: `Reward: ${BT.active.reward[0]} scrap, ${BT.active.reward[1]} parts, ${BT.active.reward[2]} XP`, disabled: true, act: () => {} });
      items.push({ label: 'Cancel this bounty', desc: 'No penalty. You can pick a new one right away.', act: () => { BT.active = null; LW.hud.toast('Bounty canceled'); LW.audio.play('empty'); } });
    } else {
      const offers = [make()]; if (LW.base.built.radio) offers.push(make(), make());
      for (const b of offers) items.push({
        label: b.type === 'kill' ? `Defeat ${b.need} ${KIND_NAMES[b.kind]}` : `Open ${b.need} supply crates`,
        desc: `Reward: ${b.reward[0]} scrap, ${b.reward[1]} parts, ${b.reward[2]} XP`,
        act: () => { BT.active = b; LW.hud.toast('Bounty accepted!'); return 'close'; },
      });
    }
    return items.concat([{ label: 'Close', act: () => 'close' }]);
    };
    const q = LW.quests.current();
    LW.menu.open({ title: 'Quest Board', subtitle: q ? `Story quest: ${q.title} (see your quest log)` : (LW.base.built.radio ? 'Bounties from the radio tower' : 'Build a Radio Tower for bigger bounties!'), items: build(), rebuild: build });
  };
  function progress() {
    const b = BT.active;
    if (b.n >= b.need) {
      const P = LW.player;
      P.scrap += b.reward[0]; P.parts += b.reward[1]; LW.prog.addXP(b.reward[2]);
      LW.hud.msg(`BOUNTY COMPLETE!\n+${b.reward[0]} scrap, +${b.reward[1]} parts, +${b.reward[2]} XP. Get another at the quest board.`, 4);
      LW.audio.play('reward');
      BT.active = null; BT.done++;
      LW.save.save(true);
    }
  }
  BT.onKill = (z) => { const b = BT.active; if (b && b.type === 'kill' && b.kind === z.kind) { b.n++; progress(); } };
  BT.onCrate = () => { const b = BT.active; if (b && b.type === 'crate') { b.n++; progress(); } };
  BT.serialize = () => ({ active: BT.active, done: BT.done });
  BT.restore = (s) => { BT.active = s.active || null; BT.done = s.done || 0; };
})();
