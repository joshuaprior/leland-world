// Weapons: guns, bow, crossbow, rocket launcher, machete, three grenade types; durability, ★ upgrades,
// repair and ammo; projectiles (arrows, bolts, rockets, grenades, fireballs).
(() => {
  const V = THREE.Vector3;
  const WP = LW.weapons = {
    cur: 'pistol', cd: 0, reload: 0, firing: false, draw: 0, drawing: false, recoil: 0, switchT: 0, swing: 0,
    arrows: 0, arrowsMax: 20,
    grenades: { frag: 0, fire: 0, ice: 0 }, gUnlocked: { frag: false, fire: false, ice: false }, gType: 'frag', gMax: 5,
    gCd: 0, projectiles: [], flashT: 0, zoom: false,
    order: ['pistol', 'shotgun', 'smg', 'rifle', 'sniper', 'bow', 'crossbow', 'rocket', 'machete'],
  };
  const gun = (o) => Object.assign({ owned: false, dur: 100, stars: 1, mag: 0, reserve: 0, pellets: 1, spread: 0.006, auto: false }, o);
  WP.guns = {
    pistol: gun({ name: 'Pistol', owned: true, mag: 12, magMax: 12, reserve: 48, reserveMax: 72, rate: 0.28, dmg: 25, wear: 0.5, reloadTime: 1.0, sound: 'pistol', ammoPick: 12 }),
    shotgun: gun({ name: 'Shotgun', mag: 6, magMax: 6, reserve: 18, reserveMax: 30, rate: 0.85, dmg: 14, pellets: 8, spread: 0.07, wear: 1.2, reloadTime: 1.5, sound: 'shotgun', ammoPick: 4 }),
    smg: gun({ name: 'SMG', mag: 30, magMax: 30, reserve: 90, reserveMax: 180, rate: 0.085, dmg: 13, spread: 0.022, wear: 0.22, reloadTime: 1.4, sound: 'smg', auto: true, ammoPick: 25 }),
    rifle: gun({ name: 'Assault Rifle', mag: 30, magMax: 30, reserve: 90, reserveMax: 180, rate: 0.11, dmg: 27, spread: 0.01, wear: 0.3, reloadTime: 1.6, sound: 'rifle', auto: true, ammoPick: 25 }),
    sniper: gun({ name: 'Sniper Rifle', mag: 5, magMax: 5, reserve: 15, reserveMax: 30, rate: 1.2, dmg: 160, spread: 0, wear: 1, reloadTime: 2.2, sound: 'sniper', scope: true, pierce: 3, ammoPick: 3 }),
    bow: gun({ name: 'Bow', type: 'bow', wear: 0.4 }),
    crossbow: gun({ name: 'Crossbow', type: 'crossbow', rate: 0.9, dmg: 110, wear: 0.5 }),
    rocket: gun({ name: 'Rocket Launcher', type: 'rocket', mag: 1, magMax: 1, reserve: 4, reserveMax: 8, rate: 1.0, dmg: 260, wear: 2, reloadTime: 1.8, sound: 'rocket', ammoPick: 1 }),
    machete: gun({ name: 'Machete', type: 'melee', rate: 0.45, dmg: 50, wear: 0.4 }),
  };
  const isGun = (g) => !g.type || g.type === 'rocket';
  WP.starMul = (g) => 1 + 0.25 * (g.stars - 1);
  WP.magOf = (g) => Math.round(g.magMax * (1 + 0.33 * (g.stars - 1)));
  const o = new V(), d = new V(), fwd = new V(), tmp = new V(), tmp2 = new V();
  const boxGeo = () => LW.world.boxGeo;

  function mk(parent, color, w, h, dd, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(boxGeo(), LW.world.mat(color)); m.scale.set(w, h, dd); m.position.set(x, y, z); parent.add(m); return m;
  }

  WP.init = () => {
    const vm = WP.vm = new THREE.Group();
    LW.camera.add(vm);
    const M = {};
    const G = (k) => (M[k] = new THREE.Group());
    let g = G('pistol');
    mk(g, 0x2a2a2a, 0.07, 0.09, 0.32, 0, 0, -0.05); mk(g, 0x3a2a1a, 0.06, 0.17, 0.08, 0, -0.11, 0.06); mk(g, 0x111111, 0.02, 0.03, 0.03, 0, 0.06, -0.18);
    g = G('shotgun');
    mk(g, 0x222222, 0.06, 0.06, 0.75, 0, 0.03, -0.28); mk(g, 0x5a3a1f, 0.08, 0.11, 0.35, 0, -0.02, 0.15); mk(g, 0x5a3a1f, 0.075, 0.07, 0.25, 0, -0.03, -0.25);
    g = G('smg');
    mk(g, 0x2a2a30, 0.08, 0.1, 0.45, 0, 0, -0.1); mk(g, 0x111111, 0.05, 0.22, 0.06, 0, -0.14, -0.08); mk(g, 0x111111, 0.03, 0.03, 0.15, 0, 0.02, -0.38); mk(g, 0x2a2a30, 0.05, 0.14, 0.06, 0, -0.08, 0.08);
    g = G('rifle');
    mk(g, 0x3a3f2a, 0.08, 0.1, 0.7, 0, 0, -0.2); mk(g, 0x222222, 0.05, 0.2, 0.07, 0, -0.13, -0.15); mk(g, 0x3a3f2a, 0.07, 0.12, 0.25, 0, -0.03, 0.22); mk(g, 0x111111, 0.03, 0.03, 0.2, 0, 0.02, -0.62); mk(g, 0x111111, 0.04, 0.05, 0.12, 0, 0.08, -0.1);
    g = G('sniper');
    mk(g, 0x2f3a2a, 0.07, 0.09, 0.9, 0, 0, -0.25); mk(g, 0x111111, 0.07, 0.07, 0.3, 0, 0.1, -0.15); mk(g, 0x2f3a2a, 0.07, 0.14, 0.3, 0, -0.04, 0.25); mk(g, 0x111111, 0.025, 0.025, 0.3, 0, 0.01, -0.82);
    g = G('bow');
    const arcWrap = new THREE.Group(); arcWrap.rotation.y = -Math.PI / 2; g.add(arcWrap);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.02, 4, 16, Math.PI), LW.world.mat(0x6b4423)); arc.rotation.z = Math.PI / 2; arcWrap.add(arc);
    mk(g, 0xeeeeee, 0.006, 0.76, 0.006, 0, 0, 0);
    g.position.set(-0.18, 0.06, -0.1);
    g = G('crossbow');
    mk(g, 0x5a3a1f, 0.08, 0.08, 0.6, 0, 0, -0.1); mk(g, 0x333333, 0.7, 0.04, 0.05, 0, 0.02, -0.35); mk(g, 0x5a3a1f, 0.06, 0.15, 0.08, 0, -0.1, 0.1);
    g = G('rocket');
    mk(g, 0x3d5a2a, 0.16, 0.16, 1.0, 0.05, 0.05, -0.15); mk(g, 0x222222, 0.05, 0.18, 0.08, 0.05, -0.12, -0.05); mk(g, 0xd03020, 0.1, 0.1, 0.12, 0.05, 0.05, -0.7);
    g = G('machete');
    mk(g, 0x3a2a1a, 0.05, 0.05, 0.18, 0, 0, 0.05); mk(g, 0xb8c0c8, 0.02, 0.09, 0.6, 0, 0.02, -0.33);
    WP.models = M;
    for (const k in M) vm.add(M[k]);
    WP.vArrow = new THREE.Group(); M.bow.add(WP.vArrow);
    mk(WP.vArrow, 0x8a6a3a, 0.015, 0.015, 0.75, 0, 0, -0.3); mk(WP.vArrow, 0xaaaaaa, 0.03, 0.03, 0.06, 0, 0, -0.69); mk(WP.vArrow, 0xd22, 0.004, 0.05, 0.1, 0, 0, 0.03);
    WP.vBolt = mk(M.crossbow, 0x8a6a3a, 0.02, 0.02, 0.45, 0, 0.06, -0.3);
    WP.flash = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffdd66 }));
    vm.add(WP.flash);
    WP.light = new THREE.PointLight(0xffcc66, 0, 12);
    vm.add(WP.light);
  };

  WP.mouseDown = () => {
    WP.firing = true;
    const g = WP.guns[WP.cur];
    if (g.type === 'bow') WP.drawing = true;
  };
  WP.mouseUp = () => {
    WP.firing = false;
    if (WP.drawing) { WP.releaseArrow(); WP.drawing = false; WP.draw = 0; }
  };
  WP.setZoom = (on) => { WP.zoom = on && WP.guns[WP.cur].scope; };

  WP.select = (k) => {
    const g = WP.guns[k];
    if (!g || !g.owned) { LW.hud.toast(`You don't have that yet`); return; }
    if (WP.cur === k) return;
    WP.cur = k; WP.reload = 0; WP.drawing = false; WP.draw = 0; WP.switchT = 0.25; WP.zoom = false;
    LW.audio.play('switch');
  };
  WP.selectSlot = (n) => { const k = WP.order[n - 1]; if (k) WP.select(k); };
  WP.cycle = (dir) => {
    const owned = WP.order.filter((k) => WP.guns[k].owned);
    const i = owned.indexOf(WP.cur);
    WP.select(owned[(i + dir + owned.length) % owned.length]);
  };

  WP.startReload = () => {
    const g = WP.guns[WP.cur];
    if (!isGun(g) || WP.reload > 0 || g.mag >= WP.magOf(g) || g.reserve <= 0) return;
    WP.reload = g.reloadTime * LW.prog.reloadMul();
    WP.reloadMax = WP.reload;
    LW.audio.play('reload');
  };

  function aim() { LW.camera.getWorldPosition(o); LW.camera.getWorldDirection(fwd); }
  function broken(g) { LW.hud.msg(`${g.name} is BROKEN!\nRepair it at the workbench in your base.`, 1.5); LW.audio.play('empty'); WP.cd = 0.5; }

  WP.shoot = (g) => {
    const H = LW.hud;
    if (g.dur <= 0) return broken(g);
    if (g.mag <= 0) {
      LW.audio.play('empty'); WP.cd = 0.3;
      if (g.reserve > 0) WP.startReload(); else H.msg('Out of ammo!\nRefill at the ammo crate in base, or grab drops from zombies.', 1.5);
      return;
    }
    if (g.dur < 25 && Math.random() < 0.12) { H.msg('JAMMED!', 0.6); LW.audio.play('empty'); WP.cd = 0.7; return; }
    g.mag--; g.dur = Math.max(0, g.dur - g.wear * (1 - 0.3 * (g.stars - 1)));
    WP.cd = g.rate; WP.recoil = 1; WP.flashT = 0.05;
    LW.audio.play(g.sound);
    LW.pad.rumble(g.pellets > 1 || g.type === 'rocket' ? 0.7 : 0.2, 0.4, g.pellets > 1 ? 160 : 70);
    aim();
    if (g.type === 'rocket') { fireRocket(g); return; }
    LW.player.pitch = Math.min(1.5, LW.player.pitch + (g.pellets > 1 ? 0.03 : g.scope ? 0.05 : g.auto ? 0.006 : 0.012));
    let hit = false;
    const spread = g.spread * (WP.zoom ? 0.1 : 1);
    for (let i = 0; i < g.pellets; i++) {
      d.copy(fwd);
      d.x += (Math.random() - 0.5) * 2 * spread; d.y += (Math.random() - 0.5) * 2 * spread; d.z += (Math.random() - 0.5) * 2 * spread;
      d.normalize();
      const tw = LW.world.rayHit(o, d, 160);
      let pierce = g.pierce || 1, start = o.clone(), left = tw;
      const hitSet = new Set();
      while (pierce-- > 0) {
        const zr = LW.zombies.raycast(start, d, left);
        if (!zr || hitSet.has(zr.z)) break;
        hitSet.add(zr.z);
        LW.zombies.damage(zr.z, g.dmg * WP.starMul(g) * (zr.head ? 2 : 1), tmp.set(d.x, 0, d.z).multiplyScalar(g.pellets > 1 ? 2.5 : 1.5), { head: zr.head, src: 'gun' });
        hit = true;
        start.addScaledVector(d, zr.t + 0.8 * zr.z.radius + 0.3); left -= zr.t + 0.8 * zr.z.radius + 0.3;
      }
      if (!hitSet.size && tw < 160) LW.fx.burst(tmp.copy(d).multiplyScalar(tw - 0.05).add(o), 0xcccccc, 2, 2, 0.3, 0.06);
    }
    if (hit) LW.hud.hitMarker();
    if (g.mag === 0 && g.reserve > 0) WP.startReload();
  };

  function fireRocket(g) {
    const mesh = new THREE.Group();
    mk(mesh, 0x3d5a2a, 0.12, 0.12, 0.6); mk(mesh, 0xd03020, 0.1, 0.1, 0.15, 0, 0, 0.35);
    mesh.position.copy(o).addScaledVector(fwd, 0.8);
    LW.scene.add(mesh);
    const light = LW.fx.light(mesh.position, 0xffa040, 2, 10, 3);
    WP.projectiles.push({ type: 'rocket', mesh, pos: mesh.position, vel: fwd.clone().multiplyScalar(42), life: 3, light, dmg: g.dmg * WP.starMul(g) });
    LW.player.pitch = Math.min(1.5, LW.player.pitch + 0.04);
    if (g.mag === 0 && g.reserve > 0) WP.startReload();
  }

  function swingMachete(g) {
    if (g.dur <= 0) return broken(g);
    WP.cd = g.rate; WP.swing = 1;
    LW.audio.play('swing');
    const P = LW.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    let hit = false;
    for (const z of LW.zombies.list) {
      if (!z.alive || z.sleeping) continue;
      const dx = z.pos.x - P.pos.x, dz = z.pos.z - P.pos.z, dist = Math.hypot(dx, dz);
      if (dist > 2.6 + z.radius || Math.abs(z.pos.y - P.pos.y) > 2) continue;
      if ((dx * fx + dz * fz) / (dist || 1) < 0.45 && dist > 1) continue;
      LW.zombies.damage(z, g.dmg * WP.starMul(g), tmp.set(fx, 0, fz).multiplyScalar(6), { src: 'melee' });
      hit = true;
    }
    if (hit) { g.dur = Math.max(0, g.dur - g.wear); LW.hud.hitMarker(); LW.audio.play('thunk'); LW.pad.rumble(0.5, 0.3, 90); }
  }

  function arrowMesh(bolt) {
    const g = new THREE.Group();
    mk(g, 0x8a6a3a, 0.035, 0.035, bolt ? 0.5 : 0.8);
    mk(g, 0xaaaaaa, 0.06, 0.06, 0.1, 0, 0, bolt ? 0.28 : 0.42);
    mk(g, 0xd22, 0.01, 0.1, 0.15, 0, 0, bolt ? -0.2 : -0.35);
    return g;
  }
  function launchArrow(speed, dmg, bolt) {
    aim();
    const mesh = arrowMesh(bolt);
    mesh.position.copy(o).addScaledVector(fwd, 0.6);
    LW.scene.add(mesh);
    WP.projectiles.push({ type: 'arrow', mesh, pos: mesh.position, vel: fwd.clone().multiplyScalar(speed), dmg, life: 6, grav: bolt ? 4 : 9.8 });
  }

  WP.releaseArrow = () => {
    const g = WP.guns.bow, H = LW.hud;
    if (WP.draw < 0.15 || WP.switchT > 0) return;
    if (g.dur <= 0) return broken(g);
    if (WP.arrows <= 0) { H.msg('No arrows!\nPick yours back up, or refill at base.', 1.5); LW.audio.play('empty'); return; }
    WP.arrows--; g.dur = Math.max(0, g.dur - g.wear);
    LW.audio.play('bow');
    const pow = WP.draw;
    launchArrow(25 + 45 * pow, (30 + 60 * pow) * WP.starMul(g), false);
  };

  function fireCrossbow(g) {
    if (g.dur <= 0) return broken(g);
    if (WP.arrows <= 0) { LW.hud.msg('No bolts!\nThe crossbow uses arrows too. Refill at base.', 1.5); LW.audio.play('empty'); WP.cd = 0.4; return; }
    WP.arrows--; g.dur = Math.max(0, g.dur - g.wear);
    WP.cd = g.rate * LW.prog.reloadMul(); WP.recoil = 0.6;
    LW.audio.play('bow');
    launchArrow(85, g.dmg * WP.starMul(g), true);
  }

  WP.throwGrenade = () => {
    const H = LW.hud, type = WP.gType;
    if (!WP.gUnlocked.frag) { H.toast("You don't have grenades yet"); return; }
    if (!WP.gUnlocked[type]) WP.gType = 'frag';
    if (WP.grenades[WP.gType] <= 0) { H.msg(`No ${WP.gType} grenades left!\nRefill at the ammo crate in base.`, 1.5); return; }
    if (WP.gCd > 0) return;
    WP.grenades[WP.gType]--; WP.gCd = 0.8;
    LW.audio.play('throw');
    aim();
    const color = { frag: 0x3d5a2a, fire: 0xd05010, ice: 0x7fd8ff }[WP.gType];
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), LW.world.mat(color)));
    const led = new THREE.Mesh(boxGeo(), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.scale.setScalar(0.06); led.position.y = 0.14; mesh.add(led);
    mesh.position.copy(o).addScaledVector(fwd, 0.6);
    LW.scene.add(mesh);
    WP.projectiles.push({ type: 'grenade', kind: WP.gType, mesh, led, pos: mesh.position, vel: fwd.clone().multiplyScalar(17).add(tmp.set(0, 4, 0)), fuse: 2 });
  };
  WP.cycleGrenade = () => {
    const types = ['frag', 'fire', 'ice'].filter((t) => WP.gUnlocked[t]);
    if (types.length < 2) { LW.hud.toast(types.length ? 'Only frag grenades so far' : "You don't have grenades yet"); return; }
    WP.gType = types[(types.indexOf(WP.gType) + 1) % types.length];
    LW.hud.toast(`Grenade: ${WP.gType.toUpperCase()}`);
  };

  // Damage everything in a radius. Used by grenades, rockets and fruit powers.
  WP.blast = (pos, r, dmg, opts = {}) => {
    for (const z of LW.zombies.within(pos, r)) {
      const dx = z.pos.x - pos.x, dz = z.pos.z - pos.z, dl = Math.hypot(dx, dz) || 1;
      const f = 1 - Math.min(1, dl / r);
      if (opts.burn) z.burn = opts.burn;
      if (opts.freeze) z.frozen = z.boss ? 1.5 : opts.freeze;
      if (opts.slow) z.slow = opts.slow;
      LW.zombies.damage(z, (opts.min ?? 20) + dmg * f, tmp2.set(dx / dl, 0, dz / dl).multiplyScalar((opts.knock ?? 18) * f + 4), { src: opts.src || 'explosion' });
    }
    if (!opts.noSelf) {
      const P = LW.player;
      const dx = P.pos.x - pos.x, dz = P.pos.z - pos.z, dl = Math.hypot(dx, dz) || 1;
      if (dl < r && Math.abs(P.pos.y - pos.y) < r) { P.hurt(35 * (1 - dl / r)); P.kb.add(tmp2.set(dx / dl, 0, dz / dl).multiplyScalar(10)); }
    }
  };

  WP.repairAll = () => {
    const P = LW.player, H = LW.hud;
    let missing = 0;
    for (const k of WP.order) if (WP.guns[k].owned) missing += 100 - WP.guns[k].dur;
    if (missing < 1) { H.msg('Your gear is in perfect shape!', 1.5); return; }
    if (P.scrap <= 0) { H.msg('You need SCRAP to repair.\nZombies drop it when they go down!', 2); return; }
    let pts = P.scrap * 10;
    const start = pts;
    for (const k of WP.order) {
      const g = WP.guns[k]; if (!g.owned) continue;
      const use = Math.min(100 - g.dur, pts); g.dur += use; pts -= use;
    }
    const used = Math.ceil((start - pts) / 10);
    P.scrap -= used;
    H.msg(`Gear repaired!\nUsed ${used} scrap.`, 2);
    LW.audio.play('repair');
  };

  WP.refill = () => {
    for (const k of WP.order) { const g = WP.guns[k]; if (g.owned && g.reserveMax) g.reserve = g.reserveMax; }
    if (WP.guns.bow.owned || WP.guns.crossbow.owned) WP.arrows = WP.arrowsMax;
    for (const t of ['frag', 'fire', 'ice']) if (WP.gUnlocked[t]) WP.grenades[t] = Math.max(WP.grenades[t], t === 'frag' ? WP.gMax : Math.ceil(WP.gMax / 2));
    LW.hud.msg('Ammo refilled!', 1.5);
    LW.audio.play('pickup');
  };

  WP.addAmmoPickup = () => {
    for (const k of WP.order) {
      const g = WP.guns[k];
      if (g.owned && g.reserveMax && (k !== 'rocket' || Math.random() < 0.15)) g.reserve = Math.min(g.reserveMax, g.reserve + g.ammoPick);
    }
    if ((WP.guns.bow.owned || WP.guns.crossbow.owned) && Math.random() < 0.5) WP.arrows = Math.min(WP.arrowsMax, WP.arrows + 2);
  };

  function removeProj(i) { LW.fx.removeObj(WP.projectiles[i].mesh); WP.projectiles.splice(i, 1); }

  function updateProjectiles(dt) {
    const W = LW.world, Z = LW.zombies;
    for (let i = WP.projectiles.length - 1; i >= 0; i--) {
      const p = WP.projectiles[i];
      if (p.type === 'arrow') {
        p.life -= dt;
        p.vel.y -= p.grav * dt;
        const step = p.vel.length() * dt;
        d.copy(p.vel).normalize();
        const tw = W.rayHit(p.pos, d, step);
        const zr = Z.raycast(p.pos, d, tw);
        if (zr) {
          Z.damage(zr.z, p.dmg * (zr.head ? 2 : 1), tmp.set(d.x, 0, d.z).multiplyScalar(3), { head: zr.head, src: 'bow' });
          LW.hud.hitMarker(); LW.audio.play('thunk');
          p.mesh.position.set(zr.z.pos.x + (Math.random() - 0.5), zr.z.pos.y + 0.05, zr.z.pos.z + (Math.random() - 0.5));
          p.mesh.rotation.set(0, Math.random() * 6, 0);
          LW.fx.addPickup('arrow', 0, 0, { mesh: p.mesh });
          WP.projectiles.splice(i, 1);
          continue;
        }
        if (tw < step) {
          p.pos.addScaledVector(d, tw + 0.15);
          if (W.waterAt(p.pos.x, p.pos.z) && p.pos.y < 0.5) { removeProj(i); continue; }
          LW.fx.addPickup('arrow', 0, 0, { mesh: p.mesh });
          WP.projectiles.splice(i, 1);
          continue;
        }
        p.pos.addScaledVector(d, step);
        p.mesh.lookAt(tmp.copy(p.pos).add(p.vel));
        if (p.life <= 0) removeProj(i);
      } else if (p.type === 'grenade') {
        p.fuse -= dt;
        p.vel.y -= 20 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const g = W.groundAt(p.pos.x, p.pos.z, p.pos.y) + 0.14;
        if (p.pos.y < g) {
          p.pos.y = g;
          if (p.vel.y < 0) { p.vel.y = -p.vel.y * 0.4; p.vel.x *= 0.75; p.vel.z *= 0.75; }
          p.vel.x *= Math.exp(-2 * dt); p.vel.z *= Math.exp(-2 * dt);
        }
        tmp.copy(p.pos);
        W.resolve(tmp, 0.14, false);
        const nx = tmp.x - p.pos.x, nz = tmp.z - p.pos.z, nl = Math.hypot(nx, nz);
        if (nl > 1e-6) {
          const ux = nx / nl, uz = nz / nl, dot = p.vel.x * ux + p.vel.z * uz;
          if (dot < 0) { p.vel.x -= 1.6 * dot * ux; p.vel.z -= 1.6 * dot * uz; }
          p.pos.x = tmp.x; p.pos.z = tmp.z;
        }
        p.mesh.rotation.x += dt * 8;
        p.led.visible = Math.sin(p.fuse * (p.fuse < 0.7 ? 40 : 15)) > 0;
        if (p.fuse <= 0) {
          if (p.kind === 'fire') { LW.fx.explosion(p.pos, 7, 0xff5010); WP.blast(p.pos, 7, 60, { burn: 6 }); }
          else if (p.kind === 'ice') { LW.fx.explosion(p.pos, 8, 0x9fe6ff); LW.audio.play('ice'); WP.blast(p.pos, 8, 20, { freeze: 5, knock: 2 }); }
          else { LW.fx.explosion(p.pos, 7, 0xffa030); WP.blast(p.pos, 7, 140); }
          removeProj(i);
        }
      } else if (p.type === 'fireball' || p.type === 'rocket' || p.type === 'orb') {
        p.life -= dt;
        if (p.grav) p.vel.y -= p.grav * dt;
        const step = p.vel.length() * dt;
        d.copy(p.vel).normalize();
        const tw = W.rayHit(p.pos, d, step);
        const zr = Z.raycast(p.pos, d, tw + 0.6);
        if (p.light) { p.light.L.position.copy(p.pos); p.light.life = p.light.max; }
        if (zr || tw < step || p.life <= 0) {
          if (zr) p.pos.addScaledVector(d, zr.t); else if (tw < step) p.pos.addScaledVector(d, tw);
          if (p.light) p.light.life = 0.01;
          if (p.type === 'rocket') { LW.fx.explosion(p.pos, 7, 0xffa030); WP.blast(p.pos, 7, p.dmg); }
          else if (p.onHit) p.onHit(p.pos.clone());
          else { LW.fx.explosion(p.pos, 6, 0xff6010); WP.blast(p.pos, 6, 50, { burn: 4, noSelf: true, src: 'fruit' }); }
          removeProj(i);
          continue;
        }
        p.pos.addScaledVector(d, step);
        p.mesh.rotation.y += dt * 10;
        if (p.trail && Math.random() < dt * 40) LW.fx.burst(p.pos, p.trail[Math.random() < 0.5 ? 0 : 1], 1, 1, 0.35, 0.3, -2);
        if (p.type === 'rocket' && Math.random() < dt * 50) LW.fx.burst(p.pos, 0x888888, 1, 0.5, 0.6, 0.25, -1);
      }
    }
  }

  WP.update = (dt) => {
    const g = WP.guns[WP.cur], P = LW.player;
    WP.cd -= dt; WP.gCd -= dt; WP.switchT = Math.max(0, WP.switchT - dt); WP.swing = Math.max(0, WP.swing - dt * 4);
    if (WP.reload > 0) {
      WP.reload -= dt;
      if (WP.reload <= 0) { const n = Math.min(WP.magOf(g) - g.mag, g.reserve); g.mag += n; g.reserve -= n; WP.reload = 0; }
    }
    const ready = WP.firing && WP.cd <= 0 && WP.reload <= 0 && WP.switchT <= 0 && !P.dead;
    if (ready && isGun(g) && (g.auto || !WP.fired)) { WP.shoot(g); WP.fired = true; }
    if (ready && g.type === 'crossbow' && !WP.fired) { fireCrossbow(g); WP.fired = true; }
    if (ready && g.type === 'melee' && !WP.fired) { swingMachete(g); WP.fired = !g.auto; }
    if (!WP.firing) WP.fired = false;
    if (g.type === 'bow' && WP.drawing) WP.draw = Math.min(1, WP.draw + dt * 1.2 * LW.prog.drawMul());

    // sniper zoom
    const targetFov = WP.zoom ? 22 : 75;
    if (Math.abs(LW.camera.fov - targetFov) > 0.1) { LW.camera.fov += (targetFov - LW.camera.fov) * Math.min(1, dt * 12); LW.camera.updateProjectionMatrix(); }
    WP.vm.visible = !WP.zoom;
    document.getElementById('scope').style.display = WP.zoom ? 'block' : 'none';

    for (const k in WP.models) WP.models[k].visible = k === WP.cur;
    const bob = P.moving && P.onGround ? Math.sin(P.bobT) : 0;
    WP.recoil = Math.max(0, WP.recoil - dt * 6);
    const rl = WP.reload > 0 ? Math.sin((1 - WP.reload / WP.reloadMax) * Math.PI) : 0;
    WP.vm.position.set(0.28 + bob * 0.015, -0.28 + Math.abs(bob) * 0.012 - rl * 0.15 - WP.switchT * 0.8, -0.55 + WP.recoil * 0.12);
    WP.vm.rotation.set(WP.recoil * 0.25 - rl * 0.5 - WP.swing * 1.2, WP.swing * 0.8, 0);
    WP.vArrow.visible = g.type === 'bow' && WP.arrows > 0;
    WP.vArrow.position.z = WP.draw * 0.25;
    WP.vBolt.visible = WP.arrows > 0 && WP.cd <= 0;
    WP.flashT -= dt;
    WP.flash.visible = WP.flashT > 0;
    WP.flash.position.set(0, 0.03, { shotgun: -0.68, smg: -0.46, rifle: -0.74, sniper: -0.98, rocket: -0.78 }[WP.cur] || -0.24);
    WP.light.intensity = WP.flashT > 0 ? 3 : 0;
    updateProjectiles(dt);
  };

  WP.serialize = () => {
    const guns = {};
    for (const k of WP.order) { const g = WP.guns[k]; guns[k] = { owned: g.owned, mag: g.mag, reserve: g.reserve, dur: g.dur, stars: g.stars }; }
    return { guns, cur: WP.cur, arrows: WP.arrows, arrowsMax: WP.arrowsMax, grenades: WP.grenades, gUnlocked: WP.gUnlocked, gType: WP.gType, gMax: WP.gMax };
  };
  WP.restore = (s) => {
    for (const k of WP.order) if (s.guns && s.guns[k]) Object.assign(WP.guns[k], s.guns[k]);
    WP.cur = WP.guns[s.cur] && WP.guns[s.cur].owned ? s.cur : 'pistol';
    WP.arrows = s.arrows || 0; WP.arrowsMax = s.arrowsMax || 20;
    Object.assign(WP.grenades, s.grenades || {}); Object.assign(WP.gUnlocked, s.gUnlocked || {});
    WP.gType = s.gType || 'frag'; WP.gMax = s.gMax || 5;
  };
})();
