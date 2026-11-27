// Fruit powers: seven fruits, each with three moves unlocked by mastery (defeating zombies with that fruit).
// Move 1: F / right-click / L2.  Move 2: C / R1.  Move 3: X / R3 (click the right stick).
(() => {
  const V = THREE.Vector3;
  const F = LW.fruits = { cd: [0, 0, 0], armT: 0, armScale: 1, pedestals: [], owned: [], mastery: {}, zones: [], channel: null };
  const MASTER = [0, 25, 75]; // mastery points needed for move 1, 2, 3
  const o = new V(), fw = new V(), tmp = new V(), tmp2 = new V();
  const Z = () => LW.zombies;
  const P = () => LW.player;

  // ---------- building blocks ----------
  const aim = () => { LW.camera.getWorldPosition(o); LW.camera.getWorldDirection(fw); };
  const flat = () => { aim(); const l = Math.hypot(fw.x, fw.z) || 1; return new V(fw.x / l, 0, fw.z / l); }; // always the way you face now
  const hit = (z, dmg, knock, extra = {}) => {
    if (extra.freeze) { z.frozen = z.boss ? 1.5 : extra.freeze; z.burn = 0; }
    if (extra.burn) z.burn = extra.burn;
    if (extra.slow) z.slow = extra.slow;
    Z().damage(z, dmg, knock, { src: 'fruit' });
  };
  // zombies along the aim line
  function line(len, width, dmg, knockAmt, extra) {
    aim();
    const reach = LW.world.rayHit(o, fw, len);
    let n = 0;
    for (const z of Z().list) {
      if (!z.alive || z.sleeping) continue;
      tmp.set(z.pos.x - o.x, z.pos.y + 1.1 * z.s - o.y, z.pos.z - o.z);
      const along = tmp.dot(fw);
      if (along < 0 || along > reach + z.radius) continue;
      tmp.addScaledVector(fw, -along);
      if (tmp.length() < width + z.radius) { hit(z, dmg, flat().multiplyScalar(knockAmt), extra); n++; }
    }
    if (n) LW.hud.hitMarker();
    return n;
  }
  // zombies in a cone in front
  function cone(range, cosA, fn) {
    aim();
    const f = flat(), p = P().pos;
    for (const z of Z().list) {
      if (!z.alive || z.sleeping) continue;
      const dx = z.pos.x - p.x, dz = z.pos.z - p.z, dist = Math.hypot(dx, dz);
      if (dist > range || dist < 0.01) continue;
      if ((dx * f.x + dz * f.z) / dist < cosA && dist > 2) continue;
      fn(z, dist);
    }
  }
  function around(c, r, fn) { for (const z of Z().within(c, r)) fn(z, Math.hypot(z.pos.x - c.x, z.pos.z - c.z)); }
  function ball(color, size, speed, onHit, opts = {}) {
    aim();
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), new THREE.MeshBasicMaterial({ color })));
    mesh.add(new THREE.Mesh(new THREE.IcosahedronGeometry(size * 0.65, 0), new THREE.MeshBasicMaterial({ color: opts.core || 0xffd040 })));
    mesh.position.copy(opts.from || o).addScaledVector(opts.dir || fw, opts.from ? 0 : 1.5);
    LW.scene.add(mesh);
    const light = LW.fx.light(mesh.position, color, 3, 16, 3);
    LW.weapons.projectiles.push({ type: 'orb', mesh, pos: mesh.position, vel: (opts.dir || fw).clone().multiplyScalar(speed), life: 3, light, onHit, trail: opts.trail || [color, 0xffd040], grav: opts.grav });
  }
  function aimPoint(maxT = 40) {
    aim();
    const tw = LW.world.rayHit(o, fw, maxT);
    const zr = Z().raycast(o, fw, tw);
    const p = new V();
    if (zr) p.set(zr.z.pos.x, zr.z.pos.y, zr.z.pos.z);
    else { p.copy(o).addScaledVector(fw, tw); p.y = LW.world.groundAt(p.x, p.z, p.y + 0.5); }
    return p;
  }
  // a lasting area effect on the ground: damage over time, optional pull and moving
  function zone(c, r, life, dps, color, opts = {}) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(c.x, (c.y || 0) + 0.08, c.z);
    LW.scene.add(disc);
    F.zones.push(Object.assign({ c: c.clone(), r, life, max: life, dps, mesh: disc, color }, opts));
  }
  function spikes(points, color = 0xbfefff, emissive = 0x2a6a8a) {
    for (const [x, z, delay] of points) {
      const h = 0.8 + Math.random() * 2.2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.25 + Math.random() * 0.4, h, 5),
        new THREE.MeshLambertMaterial({ color, emissive, transparent: true, opacity: 0.85 }));
      spike.position.set(x, LW.world.groundAt(x, z, P().pos.y + 0.5) + h / 2 - 0.1, z);
      spike.rotation.set((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
      spike.scale.setScalar(0.001);
      LW.fx.add(spike, 2 + delay, (it, k) => {
        const age = k * it.max;
        if (age < delay) return;
        spike.scale.setScalar(Math.min(1, (age - delay) * 8));
        if (k > 0.75) spike.material.opacity = 0.85 * (1 - k) * 4;
      });
    }
  }
  function strike(p, dmg, r) {
    LW.fx.bolt(new V(p.x + (Math.random() - 0.5) * 6, p.y + 45, p.z + (Math.random() - 0.5) * 6), p, 0xfff27a, 3, 0.3);
    LW.fx.explosion(p, r * 0.8, 0xfff07a, true);
    around(p, r, (z) => hit(z, dmg));
  }

  // ---------- the fruits ----------
  F.defs = {
    stretch: { name: '', kind: 'Rubber', color: 0xc0306a, desc: 'stretchy punches, super jumps, tougher skin',
      moves: [
        { name: '', cd: 1.2, go() { F.punch(1); LW.audio.play('boing'); line(20, 1.1, 70, 28); } },
        { name: '', cd: 5, go() { LW.audio.play('boing'); F.channel = { t: 1.3, every: 0.1, acc: 0, fn() { F.punch(0.6, (Math.random() - 0.5) * 0.25); line(14, 1.8, 22, 6); LW.audio.play('thunk'); } }; } },
        { name: '', cd: 12, go() { F.punch(3.2); LW.audio.play('boing'); LW.shake(0.5); line(32, 3.2, 300, 45); } },
      ] },
    blaze: { name: '', kind: 'Fire', color: 0xff6a10, desc: 'fireballs that set zombies ablaze',
      moves: [
        { name: '', cd: 4, go() { LW.audio.play('fire'); ball(0xff5a10, 0.6, 32, (p) => { LW.fx.explosion(p, 6, 0xff6010); LW.weapons.blast(p, 6, 50, { burn: 4, noSelf: true, src: 'fruit' }); }); } },
        { name: '', cd: 8, go() {
          LW.audio.play('fire'); const p = P().pos.clone();
          LW.fx.explosion(new V(p.x, p.y + 1, p.z), 7, 0xff7a20);
          LW.weapons.blast(p, 7, 40, { burn: 6, noSelf: true, src: 'fruit', knock: 10 });
          for (let i = 0; i < 24; i++) LW.fx.burst(new V(p.x + Math.sin(i) * 3, p.y + 0.5, p.z + Math.cos(i) * 3), 0xff8a20, 1, 1, 1, 0.4, -6);
        } },
        { name: '', cd: 16, go() { LW.audio.play('fire'); LW.shake(0.4); ball(0xff4a00, 2.2, 18, (p) => { LW.fx.explosion(p, 14, 0xff5010); LW.weapons.blast(p, 14, 220, { burn: 8, noSelf: true, src: 'fruit' }); }); } },
      ] },
    frost: { name: '', kind: 'Ice', color: 0x7fd8ff, desc: 'freeze zombies solid, then shatter them',
      moves: [
        { name: '', cd: 5, go() {
          LW.audio.play('ice'); cone(18, 0.8, (z) => hit(z, 15, null, { freeze: 6 }));
          const f = flat(), a0 = Math.atan2(f.x, f.z), p = P().pos, pts = [];
          for (let i = 0; i < 34; i++) { const r = 1.5 + Math.random() * 16, a = a0 + (Math.random() - 0.5) * 1.2; pts.push([p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, r / 40]); }
          spikes(pts);
        } },
        { name: '', cd: 7, go() {
          LW.audio.play('ice'); line(26, 1.8, 90, 4, { freeze: 3 });
          const f = flat(), p = P().pos, pts = [];
          for (let s = 2; s < 26; s += 0.8) pts.push([p.x + f.x * s + (Math.random() - 0.5), p.z + f.z * s + (Math.random() - 0.5), s / 50]);
          spikes(pts);
        } },
        { name: '', cd: 18, go() {
          LW.audio.play('ice'); LW.shake(0.3); const p = P().pos;
          around(p, 25, (z) => hit(z, 40, null, { freeze: 8 }));
          const pts = []; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 22; pts.push([p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, r / 30]); }
          spikes(pts);
        } },
      ] },
    spark: { name: '', kind: 'Lightning', color: 0xffe14a, desc: 'lightning that jumps between zombies',
      moves: [
        { name: '', cd: 3.5, go() {
          LW.audio.play('thunder'); LW.flashSky(); LW.shake(0.35);
          const p = aimPoint(70); strike(p, 90, 4.5);
          F.chain(new V(p.x, p.y + 1.2, p.z), 5, 50, new Set(Z().within(p, 4.5)));
        } },
        { name: '', cd: 6, go() { LW.audio.play('thunder'); const p = P().pos; F.chain(new V(p.x, p.y + 1.2, p.z), 9, 60, new Set(), 15); } },
        { name: '', cd: 16, go() {
          LW.audio.play('thunder'); LW.flashSky();
          F.channel = { t: 2.2, every: 0.25, acc: 0, fn() {
            const targets = Z().within(P().pos, 35);
            const p = targets.length ? targets[Math.floor(Math.random() * targets.length)].pos.clone() : P().pos.clone().add(new V((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40));
            strike(p, 120, 5); LW.audio.play('thunder'); LW.flashSky();
          } };
        } },
      ] },
    dune: { name: '', kind: 'Sand', color: 0xd9b860, desc: 'sandstorms that slow and wear zombies down',
      moves: [
        { name: '', cd: 3, go() {
          LW.audio.play('sand'); cone(15, 0.75, (z) => hit(z, 40, flat().multiplyScalar(6), { slow: 4 }));
          const f = flat(), p = P().pos;
          for (let i = 0; i < 30; i++) { const s = Math.random() * 14; LW.fx.burst(new V(p.x + f.x * s, p.y + 1, p.z + f.z * s), 0xd9b860, 1, 3, 0.8, 0.3, 0); }
        } },
        { name: '', cd: 8, go() {
          LW.audio.play('sand'); const p = P().pos.clone().addScaledVector(flat(), 3);
          zone(p, 4, 4, 30, 0xd9b860, { vel: flat().multiplyScalar(9), pull: 6, swirl: true });
        } },
        { name: '', cd: 16, go() {
          LW.audio.play('sand'); LW.shake(0.5); const p = P().pos.clone();
          around(p, 18, (z) => hit(z, 150, null, { slow: 6 }));
          zone(p, 18, 2, 0, 0xc9a850);
        } },
      ] },
    lava: { name: '', kind: 'Magma', color: 0xb02010, desc: 'magma fists that leave burning lava behind',
      moves: [
        { name: '', cd: 4, go() { LW.audio.play('fire'); ball(0xb02010, 0.8, 30, (p) => { LW.fx.explosion(p, 7, 0xd03010); LW.weapons.blast(p, 7, 100, { burn: 3, noSelf: true, src: 'fruit' }); zone(p, 3, 4, 40, 0xff4010); }, { core: 0xff8020, trail: [0xb02010, 0xff6020] }); } },
        { name: '', cd: 9, go() { LW.audio.play('fire'); zone(P().pos.clone(), 7, 6, 45, 0xff4010, { ring: 2.5 }); } },
        { name: '', cd: 18, go() {
          LW.audio.play('fire'); aim(); const c = aimPoint(40);
          F.channel = { t: 2.2, every: 0.25, acc: 0, fn() {
            const t = c.clone().add(new V((Math.random() - 0.5) * 18, 0, (Math.random() - 0.5) * 18));
            const from = t.clone().add(new V(0, 30, 0));
            ball(0xb02010, 0.9, 40, (p) => { LW.fx.explosion(p, 6, 0xd03010); LW.weapons.blast(p, 6, 120, { burn: 3, noSelf: true, src: 'fruit' }); zone(p, 2.5, 3, 30, 0xff4010); }, { from, dir: new V(0, -1, 0), core: 0xff8020 });
          } };
        } },
      ] },
    shadow: { name: '', kind: 'Darkness', color: 0x3a1a5a, desc: 'black holes that swallow zombies',
      moves: [
        { name: '', cd: 5, go() { LW.audio.play('dark'); zone(aimPoint(30), 6, 3, 25, 0x140820, { pull: 8 }); } },
        { name: '', cd: 7, go() {
          LW.audio.play('dark'); const p = P().pos.clone();
          LW.fx.explosion(new V(p.x, p.y + 1, p.z), 10, 0x3a1a5a, true); LW.shake(0.3);
          around(p, 10, (z, d) => hit(z, 80, tmp2.set(z.pos.x - p.x, 0, z.pos.z - p.z).normalize().multiplyScalar(25)));
        } },
        { name: '', cd: 18, go() { LW.audio.play('dark'); LW.shake(0.4); zone(aimPoint(30), 20, 5, 40, 0x0a0410, { pull: 10 }); } },
      ] },
  };
  // names shown to the player come from LW.N (src/names.js)
  for (const k in F.defs) { const n = LW.N.fruits[k]; if (n) { F.defs[k].name = n.name; n.moves.forEach((m, i) => { F.defs[k].moves[i].name = m; }); } }
  F.KEYS = Object.keys(F.defs);

  F.level = (key = P().fruit) => { const m = F.mastery[key] || 0; return m >= MASTER[2] ? 3 : m >= MASTER[1] ? 2 : 1; };
  F.nextNeed = (key = P().fruit) => { const L = F.level(key); return L >= 3 ? null : MASTER[L]; };

  F.addMastery = (n) => {
    const key = P().fruit;
    if (!key) return;
    const before = F.level(key);
    F.mastery[key] = (F.mastery[key] || 0) + n;
    const after = F.level(key);
    if (after > before) {
      const mv = F.defs[key].moves[after - 1];
      LW.hud.msg(`MASTERY UP!\nYou learned ${mv.name}! Use it with ${after === 2 ? 'C / R1' : 'X / R3 (click the right stick)'}.`, 4);
      LW.audio.play('reward');
    }
  };

  F.init = () => {
    const arm = F.arm = new THREE.Group();
    arm.position.set(0.22, -0.22, -0.2);
    const skin = LW.world.mat(0xe0b08a);
    F.armMesh = new THREE.Mesh(LW.world.boxGeo, skin); arm.add(F.armMesh);
    F.fist = new THREE.Mesh(LW.world.boxGeo, skin); F.fist.scale.setScalar(0.28); arm.add(F.fist);
    arm.visible = false;
    LW.camera.add(arm);
  };
  F.punch = (scale, yaw = 0) => { F.armT = 0.0001; F.armScale = scale; F.arm.rotation.y = 0.012 + yaw; };

  F.chain = (start, hops, dmg, hitSet, range = 10) => {
    let last = start;
    for (let k = 0; k < hops; k++) {
      let best = null, bd = range;
      for (const z of Z().list) {
        if (!z.alive || z.sleeping || hitSet.has(z)) continue;
        const dd = Math.hypot(z.pos.x - last.x, z.pos.z - last.z);
        if (dd < bd) { bd = dd; best = z; }
      }
      if (!best) break;
      const to = new V(best.pos.x, best.pos.y + 1.2 * best.s, best.pos.z);
      LW.fx.bolt(last, to, 0xfff27a, 1, 0.1);
      hit(best, dmg);
      hitSet.add(best);
      last = to;
    }
    if (hitSet.size) LW.hud.hitMarker();
  };

  F.use = (slot = 0) => {
    const PL = P();
    if (PL.dead) return;
    if (!PL.fruit) { LW.hud.toast(`No ${LW.N.Fruit} power yet. Keep doing quests!`); return; }
    const def = F.defs[PL.fruit], mv = def.moves[slot];
    if (F.level() < slot + 1) { LW.hud.toast(`${mv.name} unlocks at ${MASTER[slot]} fruit mastery (${F.mastery[PL.fruit] || 0} so far)`); return; }
    if (F.cd[slot] > 0) return;
    F.cd[slot] = mv.cd * LW.prog.fruitCdMul();
    LW.pad.rumble(0.6, 0.8, 250);
    mv.go();
  };

  // ---------- fruit pickups, pedestals and the cabinet ----------
  function fruitMesh(def) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), new THREE.MeshLambertMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.35 })));
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 4, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    swirl.rotation.x = Math.PI / 2; g.add(swirl);
    const swirl2 = swirl.clone(); swirl2.rotation.set(Math.PI / 2, 0.6, 0); swirl2.scale.setScalar(0.8); swirl2.position.y = 0.2; g.add(swirl2);
    const stem = new THREE.Mesh(LW.world.boxGeo, LW.world.mat(0x3a6b2a)); stem.scale.set(0.06, 0.3, 0.06); stem.position.y = 0.55; g.add(stem);
    const leaf = new THREE.Mesh(LW.world.boxGeo, LW.world.mat(0x4a9a3a)); leaf.scale.set(0.3, 0.04, 0.15); leaf.position.set(0.12, 0.62, 0); g.add(leaf);
    return g;
  }
  F.fruitMesh = fruitMesh;

  F.spawnPedestals = () => {
    ['stretch', 'blaze', 'frost', 'spark'].forEach((key, i) => {
      const def = F.defs[key];
      const x = 49 + i * 6, z = 18;
      LW.world.box(x, z, 1.2, 1.2, 1.1, 0x8a8a7a, { dynamic: true });
      const m = fruitMesh(def);
      m.position.set(x, 1.8, z);
      LW.scene.add(m);
      const lab = LW.world.label(def.kind.toUpperCase(), x, 3, z, '#' + def.color.toString(16).padStart(6, '0'), 3);
      const it = LW.addInteract({ pos: new V(x, 0, z), r: 2.6, label: () => `Eat the ${def.name} (${def.kind}): ${def.desc}`, act: () => F.eat(key) });
      F.pedestals.push({ m, lab, it });
    });
  };

  F.eat = (key) => {
    const PL = P(), def = F.defs[key];
    PL.fruit = key;
    if (!F.owned.includes(key)) F.owned.push(key);
    for (const p of F.pedestals) { LW.fx.removeObj(p.m); LW.scene.remove(p.lab); p.it.dead = true; }
    F.pedestals = [];
    LW.audio.play('eat');
    LW.hud.msg(`You ate the ${def.name}!\nF / right-click / L2: ${def.moves[0].name}. Use it to unlock 2 more moves! (But now you can't swim...)`, 6);
    LW.quests.onEat();
  };

  F.dropFruit = (key, x, z) => {
    if (F.owned.includes(key)) return;
    const def = F.defs[key];
    const m = fruitMesh(def);
    m.position.set(x, 1.2, z); LW.scene.add(m);
    LW.fx.addPickup('fruit', x, z, { mesh: m, spin: true, fruit: key, glow: true });
  };
  F.collect = (key) => {
    if (!F.owned.includes(key)) F.owned.push(key);
    const def = F.defs[key];
    LW.audio.play('reward');
    LW.hud.msg(`You found the ${def.name}!\nSwap to it at the FRUIT CABINET in your base (${def.kind}: ${def.desc}).`, 6);
    LW.save.save();
  };

  F.openCabinet = () => {
    if (!F.owned.length) { LW.hud.msg(`The Fruit Cabinet is empty.\nBosses drop ${LW.N.Fruits}!`, 2); return; }
    LW.menu.open({
      title: 'Fruit Cabinet',
      subtitle: `Swap your ${LW.N.Fruit} power. Each fruit keeps its own mastery.`,
      items: F.owned.map((k) => {
        const d = F.defs[k], L = F.level(k);
        return {
          label: `${d.name} (${d.kind})${P().fruit === k ? ' · EQUIPPED' : ''}`,
          desc: `Mastery ${F.mastery[k] || 0} · moves: ${d.moves.slice(0, L).map((m) => m.name).join(', ')}${L < 3 ? ' · next move at ' + MASTER[L] : ''}`,
          disabled: P().fruit === k,
          act: () => { P().fruit = k; F.cd = [0, 0, 0]; LW.audio.play('eat'); LW.hud.toast(`Now using the ${d.name}`); LW.save.save(); return 'close'; },
        };
      }),
    });
  };

  F.update = (dt) => {
    for (let i = 0; i < 3; i++) F.cd[i] = Math.max(0, F.cd[i] - dt);
    if (F.channel) {
      const c = F.channel;
      c.t -= dt; c.acc -= dt;
      if (c.acc <= 0) { c.acc = c.every; c.fn(); }
      if (c.t <= 0) F.channel = null;
    }
    if (F.armT > 0) {
      F.armT += dt;
      const k = F.armT / 0.45;
      if (k >= 1) { F.armT = 0; F.arm.visible = false; }
      else {
        const L = 0.3 + 19 * Math.sin(Math.PI * k);
        F.arm.visible = true;
        const w = 0.1 * F.armScale;
        F.armMesh.scale.set(w, w, L);
        F.armMesh.position.z = -L / 2;
        F.fist.scale.setScalar(0.28 * F.armScale);
        F.fist.position.z = -L;
      }
    }
    for (let i = F.zones.length - 1; i >= 0; i--) {
      const zn = F.zones[i];
      zn.life -= dt;
      if (zn.vel) { zn.c.addScaledVector(zn.vel, dt); zn.mesh.position.x = zn.c.x; zn.mesh.position.z = zn.c.z; }
      zn.mesh.material.opacity = 0.55 * Math.min(1, zn.life / 0.5);
      if (zn.swirl) { zn.mesh.rotation.z += dt * 8; if (Math.random() < dt * 30) LW.fx.burst(new V(zn.c.x + (Math.random() - 0.5) * 4, zn.c.y + Math.random() * 4, zn.c.z + (Math.random() - 0.5) * 4), 0xd9b860, 1, 2, 0.6, 0.3, -2); }
      if (zn.pull && Math.random() < dt * 20) LW.fx.burst(new V(zn.c.x + (Math.random() - 0.5) * zn.r, zn.c.y + 0.3, zn.c.z + (Math.random() - 0.5) * zn.r), 0x2a1040, 1, 1, 0.5, 0.2, -2);
      if (zn.dps && !zn.ring) for (const z of Z().within(zn.c, zn.r)) {
        Z().damage(z, zn.dps * dt, null, { quiet: true, src: 'fruit' });
        if (zn.pull && !z.boss) { const dx = zn.c.x - z.pos.x, dz = zn.c.z - z.pos.z, dl = Math.hypot(dx, dz) || 1; z.pos.x += (dx / dl) * zn.pull * dt * Math.min(1, dl); z.pos.z += (dz / dl) * zn.pull * dt * Math.min(1, dl); }
        if (zn.color === 0xff4010) z.burn = Math.max(z.burn, 1);
      }
      if (zn.ring) { // lava ring follows you
        const p = P().pos; zn.c.copy(p); zn.mesh.position.set(p.x, p.y + 0.08, p.z);
        for (const z of Z().within(p, zn.r)) { Z().damage(z, zn.dps * dt, null, { quiet: true, src: 'fruit' }); z.burn = Math.max(z.burn, 1); }
      }
      if (zn.life <= 0) { LW.fx.removeObj(zn.mesh); F.zones.splice(i, 1); }
    }
    for (const p of F.pedestals) { p.m.rotation.y += dt * 1.5; p.m.position.y = 1.8 + Math.sin(performance.now() / 400 + p.m.position.x) * 0.12; }
  };

  F.serialize = () => ({ owned: F.owned.slice(), mastery: Object.assign({}, F.mastery) });
  F.restore = (s) => { F.owned = s.owned || []; F.mastery = s.mastery || {}; if (P().fruit && !F.owned.includes(P().fruit)) F.owned.push(P().fruit); };
})();
