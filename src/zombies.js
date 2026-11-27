// Zombies: types, spawning per area, chasing, attacking, damage, and the bosses.
(() => {
  const V = THREE.Vector3;
  const Z = LW.zombies = { list: [], spawnT: 0, boss: null, projectiles: [], puddles: [] };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const SKINS = [0x6f9a4f, 0x5f8a48, 0x86a35e, 0x7a9c6a];
  const SHIRTS = [0x8a3b3b, 0x3b5a8a, 0x6b6b6b, 0x8a7a3b, 0x4a3b6b, 0x2f6b55];
  const PANTS = [0x2f3a55, 0x3d342b, 0x444444];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rnd = (a) => (Array.isArray(a) ? a[0] + Math.random() * (a[1] - a[0]) : a);
  const ICE = new THREE.Color(0x9fe6ff), FIRE = new THREE.Color(0xff7a2a), BLACK = new THREE.Color(0x111111);
  const tmp = new V(), tmp2 = new V(), oc = new V();

  // ---------- zombie types ----------
  Z.TYPES = {
    walker: { hp: 40, speed: [1.6, 3.2], dmg: 10, scale: [0.9, 1.15], xp: 10 },
    runner: { hp: 28, speed: [5, 6.2], dmg: 8, scale: [0.85, 1], xp: 14, skin: 0x9aa860, eye: 0xff3030, lean: 0.4, name: 'Runner' },
    spitter: { hp: 35, speed: [1.8, 2.4], dmg: 12, xp: 18, skin: 0x6ab040, eye: 0x9fff40, belly: 0x8ad050, ranged: true, name: 'Spitter' },
    brute: { hp: 240, speed: [1.5, 1.9], dmg: 25, scale: [1.6, 1.75], xp: 45, skin: 0x7a8a5a, shirt: 0x4a3a2a, parts: 0.5, heavy: true, name: 'Brute' },
    boomer: { hp: 30, speed: [3.2, 3.8], dmg: 0, xp: 16, skin: 0xb08a50, belly: 0xd09a50, eye: 0xff8a20, explode: true, name: 'Boomer' },
    soldier: { hp: 90, speed: [2.4, 3.2], dmg: 14, xp: 24, helmet: 0x3d4a2a, shirt: 0x4a5a32, pants: 0x3d4a2a, armor: 0.5, parts: 0.25, name: 'Soldier' },
    // bosses
    giant: { boss: true, hp: 700, speed: 3.4, dmg: 25, scale: 2.4, skin: 0x8a4a9a, shirt: 0x222222, eye: 0xff2020, xp: 300, name: 'The Dockside Giant', crown: true },
    bear: { boss: true, bear: true, hp: 1500, speed: 4.4, dmg: 30, scale: 1, xp: 700, name: 'The Zombie Bear', charge: true, fruit: 'dune' },
    tank: { boss: true, hp: 2400, speed: 2.6, dmg: 35, scale: 2.8, skin: 0x5a6a4a, shirt: 0x3a3a3a, eye: 0xff6020, helmet: 0x555555, armorFront: true, charge: true, xp: 1000, name: 'The Tank', fruit: 'lava', heavy: true },
    general: { boss: true, hp: 1800, plates: 700, speed: 3.0, dmg: 28, scale: 2.0, helmet: 0x2f3a22, shirt: 0x3d4a2a, pants: 0x2f3a22, eye: 0xff2020, xp: 1300, name: 'The General', fruit: 'shadow', summons: 'soldier' },
    goldbones: { boss: true, goldbones: true, hp: 3400, speed: 3.8, dmg: 30, scale: 1.9, skin: 0x8a9a7a, eye: 0xff2020, xp: 3000, name: LW.N.KingFull },
  };

  function part(mat, w, h, d, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m;
  }
  function limb(mat, w, h, d, x, y, z, parent) {
    const piv = new THREE.Group(); piv.position.set(x, y, z); parent.add(piv);
    const m = new THREE.Mesh(geo, mat); m.scale.set(w, h, d); m.position.y = -h / 2; piv.add(m);
    return piv;
  }

  function buildHuman(T, skin, g) {
    const M = LW.world.mat;
    const shirt = M(T.shirt || pick(SHIRTS)), pants = M(T.pants || pick(PANTS));
    const eye = M(T.eye || 0xffee55, { emissive: T.eye || 0xaa8800 });
    const body = new THREE.Group(); g.add(body);
    part(shirt, 0.7, 0.75, 0.4, 0, 1.15, 0, body);
    if (T.belly) part(M(T.belly), 0.8, 0.55, 0.55, 0, 1.05, -0.08, body);
    part(skin, 0.45, 0.45, 0.45, 0, 1.78, 0, body);
    part(eye, 0.08, 0.06, 0.02, -0.1, 1.82, -0.23, body);
    part(eye, 0.08, 0.06, 0.02, 0.1, 1.82, -0.23, body);
    if (T.helmet) part(M(T.helmet), 0.52, 0.2, 0.52, 0, 2.06, 0, body);
    if (T.crown) for (let i = -1; i <= 1; i++) part(M(0xe8e0c8), 0.08, 0.25, 0.08, i * 0.15, 2.1, 0, body);
    const r = {
      body,
      armL: limb(skin, 0.17, 0.7, 0.17, -0.45, 1.45, 0, body), armR: limb(skin, 0.17, 0.7, 0.17, 0.45, 1.45, 0, body),
      legL: limb(pants, 0.22, 0.75, 0.22, -0.18, 0.77, 0, g), legR: limb(pants, 0.22, 0.75, 0.22, 0.18, 0.77, 0, g),
    };
    if (T.plates) { // the General's armor plates
      r.platesMesh = new THREE.Group(); body.add(r.platesMesh);
      part(M(0x6a6a6a), 0.82, 0.6, 0.5, 0, 1.2, 0, r.platesMesh);
      part(M(0x6a6a6a), 0.3, 0.15, 0.4, -0.45, 1.55, 0, r.platesMesh);
      part(M(0x6a6a6a), 0.3, 0.15, 0.4, 0.45, 1.55, 0, r.platesMesh);
    }
    if (T.goldbones) { // captain's coat, black hair, the famous mustache, and a sword
      part(M(0xa02020), 0.9, 1.1, 0.5, 0, 1.0, 0.05, body);
      part(M(0x111111), 0.5, 0.2, 0.5, 0, 2.05, 0.02, body);
      part(M(0x111111), 0.5, 0.06, 0.06, 0, 1.68, -0.24, body);
      part(M(0x111111), 0.06, 0.18, 0.06, -0.25, 1.62, -0.24, body);
      part(M(0x111111), 0.06, 0.18, 0.06, 0.25, 1.62, -0.24, body);
      const sword = new THREE.Mesh(geo, M(0xcfd8e0)); sword.scale.set(0.05, 0.05, 1.3); sword.position.set(0, -0.7, -0.6);
      r.armR.add(sword);
    }
    return r;
  }

  function buildBear(skin, g) {
    const M = LW.world.mat, fur = M(0x4a3426), eye = M(0xff2020, { emissive: 0xff0000 });
    const body = new THREE.Group(); g.add(body);
    part(fur, 2.0, 1.7, 3.4, 0, 2.1, 0, body);
    part(fur, 1.3, 1.2, 1.2, 0, 2.6, -2.1, body);
    part(M(0x2a1e16), 0.6, 0.5, 0.5, 0, 2.4, -2.85, body);
    part(eye, 0.15, 0.12, 0.05, -0.35, 2.85, -2.71, body); part(eye, 0.15, 0.12, 0.05, 0.35, 2.85, -2.71, body);
    part(fur, 0.35, 0.35, 0.2, -0.5, 3.35, -2.0, body); part(fur, 0.35, 0.35, 0.2, 0.5, 3.35, -2.0, body);
    part(skin, 1.0, 0.5, 1.2, 0.6, 2.4, 0.4, body);
    const legs = [];
    for (const [x, z] of [[-0.7, -1.2], [0.7, -1.2], [-0.7, 1.2], [0.7, 1.2]]) legs.push(limb(fur, 0.55, 1.35, 0.55, x, 1.35, z, g));
    return { body, armL: legs[0], armR: legs[1], legL: legs[2], legR: legs[3], bear: true };
  }

  Z.spawn = (x, z, opts = {}) => {
    const kind = opts.kind || (opts.boss ? 'giant' : 'walker');
    const T = Z.TYPES[kind];
    const area = LW.world.areaAt({ x, z });
    const hpMul = T.boss ? 1 : (area.hpMul || 1);
    const g = new THREE.Group();
    const baseColor = T.skin || pick(SKINS);
    const skin = new THREE.MeshLambertMaterial({ color: baseColor });
    const r = T.bear ? buildBear(skin, g) : buildHuman(T, skin, g);
    const s = T.scale ? rnd(T.scale) : 1;
    g.scale.setScalar(s);
    g.position.set(x, LW.world.groundAt(x, z, (opts.y || 0) + 0.5), z);
    LW.scene.add(g);
    const zb = Object.assign(r, {
      kind, T, mesh: g, pos: g.position, skin, baseColor: new THREE.Color(baseColor), s, boss: !!T.boss,
      hp: T.hp * hpMul, maxHp: T.hp * hpMul, plates: T.plates || 0,
      speed: rnd(T.speed) * (opts.fast ? 1.4 : 1),
      radius: T.bear ? 1.6 : T.boss ? 0.45 * s : 0.4 * Math.max(1, s * 0.8),
      alive: true, dieT: 0, attackCd: 0, frozen: 0, burn: 0, slow: 0, flash: 0, aggro: opts.aggro || 0,
      kb: new V(), wanderT: 0, wander: new V(x, 0, z), phase: Math.random() * 10, lunge: 0,
      quest: !!opts.quest, fast: !!opts.fast, abil: {}, black: 0,
    });
    Z.list.push(zb);
    if (T.boss) { Z.boss = zb; zb.abil = { charge: 4, wind: 0, dash: 0, fear: 6, slash: 4, armament: 10, summon: 12, phase: 1 }; }
    return zb;
  };

  // opts: { quiet, src: 'gun'|'fruit'|'explosion'|'melee'|'burn', head }
  Z.damage = (z, dmg, knock, opts = {}) => {
    if (!z.alive) return false;
    if (typeof opts === 'boolean') opts = { quiet: opts };
    const src = opts.src || 'gun';
    dmg *= LW.prog.dmgMult(src);
    if (z.frozen > 0 && !opts.quiet) dmg *= 2;
    if (z.T.armor && !opts.head && src !== 'fruit' && src !== 'explosion') dmg *= z.T.armor;
    if (z.black > 0 && src !== 'fruit') { // the king's iron-will armor
      if (!opts.quiet) LW.fx.burst(tmp.set(z.pos.x, z.pos.y + 2 * z.s, z.pos.z), 0x333333, 3, 3, 0.3, 0.12);
      return true;
    }
    if (z.T.armorFront && src !== 'fruit') { // the Tank is armored in front
      const P = LW.player.pos, ry = z.mesh.rotation.y;
      const fx = -Math.sin(ry), fz = -Math.cos(ry), tx = P.x - z.pos.x, tz = P.z - z.pos.z, tl = Math.hypot(tx, tz) || 1;
      if ((fx * tx + fz * tz) / tl > 0.3) { dmg *= 0.35; if (!opts.quiet && Math.random() < 0.08) LW.hud.toast('His front is armored! Hit him from the side or behind!'); }
    }
    if (z.plates > 0) { // the General: break the armor first
      z.plates -= dmg * (src === 'explosion' || src === 'fruit' ? 1 : 0.6);
      if (z.plates <= 0) {
        z.plates = 0;
        if (z.platesMesh) z.platesMesh.visible = false;
        LW.hud.msg('His armor broke!\nNow hit him with everything!', 2.5);
        LW.fx.burst(tmp.set(z.pos.x, z.pos.y + 2.4 * z.s, z.pos.z), 0x8a8a8a, 20, 6, 0.8, 0.25);
      }
      dmg *= 0.15;
    }
    z.hp -= dmg;
    z.aggro = 12;
    if (!opts.quiet) {
      z.flash = 0.1;
      LW.fx.burst(tmp.set(z.pos.x, z.pos.y + 1.3 * z.s, z.pos.z), z.frozen > 0 ? 0xbfefff : 0x4f7a2a, 6, 4, 0.5, 0.12);
    }
    if (knock) z.kb.add(z.boss || z.T.heavy ? knock.clone().multiplyScalar(0.15) : knock);
    if (z.hp <= 0) Z.kill(z, src);
    return true;
  };

  Z.kill = (z, src) => {
    if (!z.alive) return;
    z.alive = false; z.hp = 0;
    LW.player.kills++;
    if (src !== 'turret') LW.prog.addXP(Math.round(z.T.xp * (LW.daynight && LW.daynight.isNight() ? 1.5 : 1))); // turrets don't earn you XP
    if (src === 'fruit') LW.fruits.addMastery(z.boss ? 10 : 1);
    if (z.frozen > 0 && !z.boss) {
      LW.fx.burst(tmp.set(z.pos.x, z.pos.y + 1.2 * z.s, z.pos.z), 0xbfefff, 20, 6, 0.8, 0.2);
      LW.audio.play('shatter');
      z.mesh.visible = false; z.dieT = 3.9;
    }
    if (z.T.explode) Z.boomerBlast(z);
    const r = Math.random(), FX = LW.fx;
    if (z.boss) {
      for (let i = 0; i < 8; i++) FX.addPickup('scrap', z.pos.x + (Math.random() - 0.5) * 5, z.pos.z + (Math.random() - 0.5) * 5);
      for (let i = 0; i < 3; i++) FX.addPickup('parts', z.pos.x + (Math.random() - 0.5) * 5, z.pos.z + (Math.random() - 0.5) * 5);
      FX.addPickup('ammo', z.pos.x + 1, z.pos.z);
      if (z.T.fruit) LW.fruits.dropFruit(z.T.fruit, z.pos.x, z.pos.z);
    } else {
      if (z.T.parts && Math.random() < z.T.parts) FX.addPickup('parts', z.pos.x + 0.5, z.pos.z);
      if (r < 0.45) FX.addPickup('scrap', z.pos.x, z.pos.z);
      else if (r < 0.68) FX.addPickup('ammo', z.pos.x, z.pos.z);
      else if (r < 0.71) FX.addPickup('medkit_heal', z.pos.x, z.pos.z);
    }
    if (z === Z.boss) Z.boss = null;
    if (src !== 'turret') { // turret kills don't count for quests or bounties
      LW.quests.onKill(z);
      if (LW.bounties) LW.bounties.onKill(z);
    }
  };

  Z.boomerBlast = (z) => {
    const p = new V(z.pos.x, z.pos.y + 0.8, z.pos.z);
    LW.fx.explosion(p, 4.5, 0xb0d040);
    for (const o of Z.within(p, 4.5)) if (o !== z) Z.damage(o, 60, new V(o.pos.x - p.x, 0, o.pos.z - p.z).normalize().multiplyScalar(10), { src: 'explosion' });
    const P = LW.player, d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
    if (d < 4.5) { P.hurt(30 * (1 - d / 4.5) + 5); P.kb.add(tmp.set(P.pos.x - p.x, 0, P.pos.z - p.z).normalize().multiplyScalar(10)); }
  };

  function raySphere(o, d, cx, cy, cz, r) {
    oc.set(o.x - cx, o.y - cy, o.z - cz);
    const b = oc.dot(d), c = oc.lengthSq() - r * r, disc = b * b - c;
    if (disc < 0) return -1;
    const s = Math.sqrt(disc);
    let t = -b - s;
    if (t < 0) t = -b + s;
    return t;
  }
  Z.raycast = (o, d, maxT) => {
    let best = null, bt = maxT;
    for (const z of Z.list) {
      if (!z.alive || z.sleeping) continue;
      const s = z.s, x = z.pos.x, zz = z.pos.z, y = z.pos.y;
      if (z.bear) {
        const t = raySphere(o, d, x, y + 2.2, zz, 1.7);
        if (t > 0 && t < bt) { bt = t; best = { z, t, head: false }; }
        continue;
      }
      let t = raySphere(o, d, x, y + 1.78 * s, zz, 0.3 * s);
      if (t > 0 && t < bt) { bt = t; best = { z, t, head: true }; }
      t = raySphere(o, d, x, y + 1.15 * s, zz, 0.5 * s);
      if (t > 0 && t < bt) { bt = t; best = { z, t, head: false }; }
      t = raySphere(o, d, x, y + 0.45 * s, zz, 0.38 * s);
      if (t > 0 && t < bt) { bt = t; best = { z, t, head: false }; }
    }
    return best;
  };

  Z.within = (p, r) => Z.list.filter((z) => z.alive && !z.sleeping && Math.hypot(z.pos.x - p.x, z.pos.z - p.z) < r + z.radius);

  // ---------- spitter acid and the king's slashes ----------
  const losO = new V(), losD = new V();
  function canSee(z) { // a wall between the zombie's mouth and the player's chest blocks the shot
    const P = LW.player.pos;
    losO.set(z.pos.x, z.pos.y + 1.6 * z.s, z.pos.z);
    losD.set(P.x - losO.x, P.y + 1.2 - losO.y, P.z - losO.z);
    const len = losD.length(); if (len < 0.01) return true;
    losD.multiplyScalar(1 / len);
    return LW.world.rayHit(losO, losD, len) >= len - 0.3;
  }
  function spit(z) {
    const P = LW.player.pos;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), LW.fx.basic(0x9fff40));
    const from = new V(z.pos.x, z.pos.y + 1.6 * z.s, z.pos.z);
    m.position.copy(from); LW.scene.add(m);
    const dx = P.x - from.x, dz = P.z - from.z, dist = Math.hypot(dx, dz), T = Math.max(0.4, dist / 16);
    const vel = new V(dx / T, (P.y + 1 - from.y) / T + 0.5 * 14 * T, dz / T);
    Z.projectiles.push({ mesh: m, pos: m.position, vel, life: 4 });
    LW.audio.play('spit');
  }
  function updateProjectiles(dt) {
    const P = LW.player;
    for (let i = Z.projectiles.length - 1; i >= 0; i--) {
      const p = Z.projectiles[i];
      p.life -= dt;
      if (p.slash) {
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z);
        const dx = P.pos.x - p.pos.x, dz = P.pos.z - p.pos.z;
        const along = (dx * p.vel.x + dz * p.vel.z) / p.speed, side = Math.abs((dx * p.vel.z - dz * p.vel.x) / p.speed);
        if (!p.hit && Math.abs(along) < 0.8 && side < 3.2 && P.pos.y - P.groundY < 1.5) { p.hit = true; P.hurt(30); P.kb.add(tmp.copy(p.vel).setLength(14)); }
        if (p.life <= 0) { LW.fx.removeObj(p.mesh); Z.projectiles.splice(i, 1); }
        continue;
      }
      p.vel.y -= 14 * dt;
      // stop at walls: check the path this frame travels
      const stepLen = p.vel.length() * dt;
      let wall = false;
      if (stepLen > 1e-4) {
        losD.copy(p.vel).multiplyScalar(1 / p.vel.length());
        const t = LW.world.rayHit(p.pos, losD, stepLen);
        if (t < stepLen - 1e-4) { p.pos.addScaledVector(losD, Math.max(0, t - 0.05)); wall = true; }
      }
      if (!wall) p.pos.addScaledVector(p.vel, dt);
      const hitP = !wall && Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) < 0.8 && p.pos.y - P.pos.y < 2 && p.pos.y > P.pos.y;
      const g = LW.world.groundAt(p.pos.x, p.pos.z, p.pos.y);
      if (wall || hitP || p.pos.y <= g || p.life <= 0) {
        if (hitP) P.hurt(12);
        LW.fx.burst(p.pos, 0x9fff40, 8, 3, 0.5, 0.12);
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.5, 12), new THREE.MeshBasicMaterial({ color: 0x7fd030, transparent: true, opacity: 0.6, depthWrite: false }));
        puddle.rotation.x = -Math.PI / 2; puddle.position.set(p.pos.x, g + 0.05, p.pos.z);
        LW.fx.add(puddle, 3, (it, k) => { puddle.material.opacity = 0.6 * (1 - k); });
        Z.puddles.push({ x: p.pos.x, z: p.pos.z, y: g, life: 3 });
        LW.fx.removeObj(p.mesh);
        Z.projectiles.splice(i, 1);
      }
    }
    for (let i = Z.puddles.length - 1; i >= 0; i--) {
      const q = Z.puddles[i];
      q.life -= dt;
      if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 1.5 && Math.abs(P.pos.y - q.y) < 0.5) P.hurt(8 * dt, true);
      if (q.life <= 0) Z.puddles.splice(i, 1);
    }
  }

  // ---------- boss abilities ----------
  function bossThink(z, dt, dist, dx, dz) {
    const A = z.abil, P = LW.player, T = z.T;
    const hpFrac = z.hp / z.maxHp;
    if (T.goldbones) {
      const phase = hpFrac < 0.33 ? 3 : hpFrac < 0.66 ? 2 : 1;
      if (phase !== A.phase) {
        A.phase = phase;
        LW.hud.msg(phase === 2 ? `${LW.N.KingShort}: "Is that all you've got?"\nHe calls his crew!` : `${LW.N.KingShort}: "Let's finish this!"\nHe's getting faster!`, 3);
        for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; Z.spawn(z.pos.x + Math.sin(a) * 8, z.pos.z + Math.cos(a) * 8, { quest: true, aggro: 30, kind: phase === 3 ? 'runner' : 'walker' }); }
      }
      const cdm = phase === 3 ? 0.6 : 1;
      z.speedMul = phase === 1 ? 1 : 1.25;
      A.fear -= dt; A.slash -= dt; A.armament -= dt;
      if (A.fear <= 0 && dist < 30) {
        A.fear = 8 * cdm;
        LW.hud.toast(`${LW.N.FearWave}! JUMP over the red ring!`);
        LW.audio.play('fear');
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.25, 4, 40), new THREE.MeshBasicMaterial({ color: 0xc01020, transparent: true, opacity: 0.8 }));
        ring.rotation.x = Math.PI / 2; ring.position.set(z.pos.x, z.pos.y + 0.4, z.pos.z);
        const c = new V(z.pos.x, z.pos.y, z.pos.z); let hit = false;
        LW.fx.add(ring, 1.4, (it, k) => {
          const R = 1 + k * 30; ring.scale.set(R, R, 1); ring.material.opacity = 0.8 * (1 - k);
          const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z);
          if (!hit && Math.abs(d - R) < 1.2 && P.pos.y - P.groundY < 0.4) { hit = true; P.hurt(25); P.kb.add(tmp.set(P.pos.x - c.x, 0, P.pos.z - c.z).setLength(16)); }
        });
        LW.shake(0.6); LW.pad.rumble(1, 1, 500);
      } else if (A.slash <= 0 && dist < 40) {
        A.slash = 5 * cdm;
        const m = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.3), new THREE.MeshBasicMaterial({ color: 0xe0f0ff, transparent: true, opacity: 0.75 }));
        m.position.set(z.pos.x, z.pos.y + 1, z.pos.z);
        LW.scene.add(m);
        const vel = new V(dx / dist, 0, dz / dist).multiplyScalar(22);
        Z.projectiles.push({ slash: true, mesh: m, pos: m.position, vel, speed: 22, life: 2.2 });
        LW.audio.play('slash');
        LW.hud.toast('Sword slash! Sidestep it!');
      } else if (A.armament <= 0) {
        A.armament = 13 * cdm;
        z.black = 4;
        LW.hud.toast(`${LW.N.IronWill}! Only ${LW.N.Fruit} powers hurt him now!`);
      }
      return null;
    }
    if (T.charge) {
      if (A.dash > 0) {
        A.dash -= dt;
        z.pos.x += A.dir.x * 17 * dt; z.pos.z += A.dir.z * 17 * dt;
        if (!A.hit && dist < z.radius + 1.6) { A.hit = true; P.hurt(T.dmg + 10); P.kb.add(tmp.copy(A.dir).multiplyScalar(22)); LW.shake(0.6); }
        return 'busy';
      }
      if (A.wind > 0) { A.wind -= dt; if (A.wind <= 0) { A.dash = 1.1; A.hit = false; } return 'busy'; }
      A.charge -= dt;
      if (A.charge <= 0 && dist > 6 && dist < 32) {
        A.charge = 6 + Math.random() * 2; A.wind = 0.8;
        A.dir = new V(dx / dist, 0, dz / dist);
        LW.audio.play('roar'); LW.hud.toast(`${T.name} is about to CHARGE! Dodge sideways!`);
        return 'busy';
      }
    }
    if (T.summons) {
      A.summon -= dt;
      if (A.summon <= 0 && dist < 40) {
        A.summon = 15;
        LW.hud.toast('The General calls for backup!');
        for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; Z.spawn(z.pos.x + Math.sin(a) * 8, z.pos.z + Math.cos(a) * 8, { quest: true, aggro: 30, kind: T.summons }); }
      }
    }
    return null;
  }

  // ---------- main update ----------
  Z.update = (dt, t) => {
    const P = LW.player, W = LW.world;
    const safe = P.dead || P.inBase();
    const night = LW.daynight && LW.daynight.isNight();
    const area = W.areaAt(P.pos);

    Z.spawnT -= dt;
    if (Z.spawnT <= 0) {
      Z.spawnT = 0.6;
      let n = 0;
      for (const z of Z.list) if (z.alive && !z.quest) n++;
      const target = (area.spawn ? area.spawn.target : 20) + (night ? 8 : 0);
      if (n < target) {
        const p = W.randomSpot(P.pos, 35, area.bounds, 85);
        if (p) {
          const table = area.spawn ? area.spawn.table : [['walker', 1]];
          const total = table.reduce((s, e) => s + e[1], 0);
          let r = Math.random() * total, kind = table[0][0];
          for (const [k, w] of table) { if ((r -= w) < 0) { kind = k; break; } }
          Z.spawn(p.x, p.z, { kind });
        }
      }
    }

    for (let i = Z.list.length - 1; i >= 0; i--) {
      const z = Z.list[i];
      const far = Math.hypot(P.pos.x - z.pos.x, P.pos.z - z.pos.z);
      if (!z.quest && !z.boss && far > 140) { LW.scene.remove(z.mesh); z.skin.dispose(); Z.list.splice(i, 1); continue; }
      z.sleeping = far > 110;
      z.mesh.visible = !z.sleeping && (z.alive || z.dieT < 3.9);
      if (z.sleeping) continue;
      if (!z.alive) {
        z.dieT += dt;
        z.mesh.rotation.x = Math.min(z.dieT * 4, 1) * Math.PI / 2;
        if (z.dieT > 2.5) z.mesh.position.y -= dt * 1.5;
        if (z.dieT > 4) { LW.scene.remove(z.mesh); z.skin.dispose(); Z.list.splice(i, 1); }
        continue;
      }
      z.attackCd -= dt; z.flash -= dt; z.aggro -= dt; z.black -= dt; z.slow -= dt;
      z.lunge = Math.max(0, z.lunge - dt * 4);
      if (z.burn > 0) {
        z.burn -= dt;
        if (Math.random() < dt * 14) LW.fx.burst(tmp.set(z.pos.x, z.pos.y + 1.2 * z.s, z.pos.z), Math.random() < 0.5 ? 0xff8a20 : 0xffd040, 1, 1.5, 0.5, 0.25, -4);
        Z.damage(z, 15 * dt, null, { quiet: true, src: 'burn' });
        if (!z.alive) continue;
      }
      if (z.black > 0) z.skin.color.copy(BLACK);
      else if (z.frozen > 0) z.skin.color.copy(ICE);
      else if (z.burn > 0) z.skin.color.copy(z.baseColor).lerp(FIRE, 0.6);
      else z.skin.color.copy(z.baseColor);
      z.skin.emissive.setHex(z.flash > 0 ? 0x775555 : z.frozen > 0 ? 0x224455 : 0x000000);
      if (z.frozen > 0) { z.frozen -= dt; continue; }

      const dx = P.pos.x - z.pos.x, dz = P.pos.z - z.pos.z, dist = Math.hypot(dx, dz) || 0.001;
      const chase = !safe && (dist < (night ? 42 : 32) || z.aggro > 0 || (z.boss && dist < 50));
      let mx, mz, sp;
      const busy = z.boss && chase ? bossThink(z, dt, dist, dx, dz) : null;
      if (busy) { mx = 0; mz = 0; sp = 0; if (z.abil.dir) z.mesh.rotation.y = Math.atan2(-z.abil.dir.x, -z.abil.dir.z); }
      else if (chase) {
        mx = dx / dist; mz = dz / dist;
        sp = z.speed * (night ? 1.2 : 1) * (z.speedMul || 1) * (z.slow > 0 ? 0.45 : 1);
        if (z.T.ranged) {
          if (dist < 9) { mx = -mx; mz = -mz; sp *= 0.7; }
          else if (dist < 20) sp = 0;
          z.abil.spit = (z.abil.spit === undefined ? 1.5 : z.abil.spit) - dt;
          if (dist < 22 && z.abil.spit <= 0) {
            if (canSee(z)) { z.abil.spit = 2.6; z.lunge = 1; spit(z); } else z.abil.spit = 0.4; // no spitting through walls
          }
        }
      } else {
        z.wanderT -= dt;
        if (z.wanderT <= 0) {
          z.wanderT = 3 + Math.random() * 4;
          z.wander.set(z.pos.x + (Math.random() - 0.5) * 20, 0, z.pos.z + (Math.random() - 0.5) * 20);
        }
        const wx = z.wander.x - z.pos.x, wz = z.wander.z - z.pos.z, wl = Math.hypot(wx, wz) || 1;
        mx = wx / wl; mz = wz / wl; sp = wl < 1 ? 0 : z.speed * 0.3;
      }
      if (chase && !z.T.ranged && dist < z.radius + 0.6) sp = 0;
      const ox = z.pos.x, oz = z.pos.z;
      z.pos.x += (mx * sp + z.kb.x) * dt;
      z.pos.z += (mz * sp + z.kb.z) * dt;
      z.kb.multiplyScalar(Math.exp(-5 * dt));
      if (!z.boss && W.waterAt(z.pos.x, z.pos.z) && !W.waterAt(ox, oz)) { z.pos.x = ox; z.pos.z = oz; }
      W.resolve(z.pos, z.radius, true);
      z.pos.y = W.groundAt(z.pos.x, z.pos.z, z.pos.y);
      if (!busy) {
        if (chase && z.T.ranged) z.mesh.rotation.y = Math.atan2(-dx / dist, -dz / dist);
        else if (sp > 0.01) z.mesh.rotation.y = Math.atan2(-mx, -mz);
      }

      const moving = sp > 0.01 || z.abil.dash > 0;
      const wave = moving ? Math.sin(t * Math.max(sp, z.abil.dash > 0 ? 12 : 0) * 2.2 + z.phase) * 0.6 : 0;
      z.legL.rotation.x = wave; z.legR.rotation.x = -wave;
      if (z.bear) { z.armL.rotation.x = -wave; z.armR.rotation.x = wave; }
      else {
        z.armL.rotation.x = Math.PI / 2 * 0.9 + wave * 0.2 + z.lunge * 0.5;
        z.armR.rotation.x = Math.PI / 2 * 0.9 - wave * 0.2 + z.lunge * 0.5;
      }
      if (z.abil.wind > 0) z.body.rotation.x = -0.3 + Math.sin(t * 30) * 0.05;
      else z.body.rotation.x = z.T.lean ? -z.T.lean : 0;

      if (z.T.explode && chase && dist < 2.2) { Z.kill(z, 'self'); continue; }
      if (chase && !z.T.ranged && z.T.dmg > 0 && dist < z.radius + 1.0 && z.attackCd <= 0 && Math.abs(P.pos.y - z.pos.y) < 1.6 * Math.max(1, z.s)) {
        z.attackCd = z.boss ? 1.3 : 1.0;
        z.lunge = 1;
        P.hurt(z.T.dmg);
        if (z.boss || z.T.heavy) P.kb.add(tmp.set(dx / dist, 0, dz / dist).multiplyScalar(12));
      }
      if (Math.random() < dt * 0.04 && dist < 25) LW.audio.play('groan', 1 - dist / 25);
    }

    const L = Z.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (!a.alive || a.sleeping) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (!b.alive || b.sleeping) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, min = a.radius + b.radius;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          const wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1;
          a.pos.x -= (dx / d) * push * wa; a.pos.z -= (dz / d) * push * wa;
          b.pos.x += (dx / d) * push * wb; b.pos.z += (dz / d) * push * wb;
        }
      }
    }
    updateProjectiles(dt);
  };

  Z.clearAll = () => {
    for (const z of Z.list) { LW.scene.remove(z.mesh); z.skin.dispose(); }
    for (const p of Z.projectiles) LW.fx.removeObj(p.mesh);
    Z.list = []; Z.boss = null; Z.projectiles = []; Z.puddles = [];
  };
})();
