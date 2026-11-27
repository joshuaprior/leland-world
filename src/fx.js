// Visual effects (particles, explosions, lightning) and pickups lying in the world.
(() => {
  const V = THREE.Vector3;
  const FX = LW.fx = { parts: [], items: [], pickups: [], lights: [] };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const basicCache = {};
  const basic = (c) => {
    if (!basicCache[c]) { basicCache[c] = new THREE.MeshBasicMaterial({ color: c }); basicCache[c].userData.keep = true; }
    return basicCache[c];
  };
  FX.basic = basic;

  FX.init = () => {
    // A fixed pool of lights so adding effects never forces shader recompiles.
    for (let i = 0; i < 4; i++) {
      const L = new THREE.PointLight(0xffaa44, 0, 10);
      LW.scene.add(L);
      FX.lights.push({ L, life: 0, max: 1, base: 0 });
    }
  };

  FX.light = (pos, color, intensity, dist, life) => {
    const h = FX.lights.reduce((a, b) => (a.life < b.life ? a : b));
    h.L.position.copy(pos); h.L.color.setHex(color); h.L.distance = dist;
    h.life = h.max = life; h.base = intensity; h.L.intensity = intensity;
    return h;
  };

  FX.burst = (pos, color, n = 8, spd = 4, life = 0.6, size = 0.12, grav = 9) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, basic(color));
      m.position.copy(pos); m.scale.setScalar(size);
      LW.scene.add(m);
      FX.parts.push({ m, v: new V((Math.random() - 0.5) * 2 * spd, Math.random() * spd, (Math.random() - 0.5) * 2 * spd), life, max: life, size, grav });
    }
    while (FX.parts.length > 500) { const p = FX.parts.shift(); LW.scene.remove(p.m); }
  };

  // Generic timed effect. fn(item, k) gets progress k from 0 to 1.
  FX.add = (obj, life, fn, dispose = true) => {
    LW.scene.add(obj);
    FX.items.push({ obj, life, max: life, fn, dispose });
  };

  FX.explosion = (pos, r, color = 0xffa030, quiet = false) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    s.position.copy(pos);
    FX.add(s, 0.5, (it, k) => { s.scale.setScalar(0.5 + r * k); s.material.opacity = 0.85 * (1 - k); });
    FX.light(new V(pos.x, pos.y + 1, pos.z), color, 4, r * 4, 0.45);
    FX.burst(pos, 0x333333, 12, 7, 0.9, 0.25);
    FX.burst(pos, color, 10, 9, 0.5, 0.2);
    if (!quiet) { LW.audio.play('boom'); LW.shake(0.5); LW.pad.rumble(1, 1, 350); }
  };

  FX.bolt = (a, b, color = 0xfff27a, jag = 1.2, thick = 0.14) => {
    const g = new THREE.Group();
    const n = 9, pts = [];
    for (let i = 0; i <= n; i++) {
      const p = new V().lerpVectors(a, b, i / n);
      if (i > 0 && i < n) p.add(new V((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag * 0.5, (Math.random() - 0.5) * jag));
      pts.push(p);
    }
    for (let i = 0; i < n; i++) {
      const len = pts[i].distanceTo(pts[i + 1]);
      const m = new THREE.Mesh(geo, basic(color));
      m.scale.set(thick, thick, len);
      m.position.lerpVectors(pts[i], pts[i + 1], 0.5);
      m.lookAt(pts[i + 1]);
      g.add(m);
    }
    FX.add(g, 0.3, () => { g.visible = Math.random() > 0.25; }, false);
  };

  // ---------- Pickups ----------
  const M = (c) => LW.world.mat(c);
  function mk(parent, color, w, h, d, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, M(color)); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m;
  }
  // Quest items and loot share one look: a small coloured object, glowing ring, and a floating name.
  const ITEM_LOOK = {
    gas: [0xd02020, 'GAS'], medkit: [0xf4f4f4, 'MED KIT'], chainsaw: [0xe08a20, 'CHAINSAW'], journal: [0x6b4a2a, 'JOURNAL'],
    herb: [0x4ac040, 'HERB'], plank: [0xa07a4a, 'PLANK'], keycard: [0x3a8aff, 'KEYCARD'], food: [0xd0a040, 'FOOD'],
    cloth: [0xf0e8d0, 'SAIL CLOTH'], mappiece: [0xe0c080, 'MAP PIECE'], battery: [0x40d0d0, 'BATTERY'], radio: [0x555555, 'RADIO'],
    gatecode: [0xffd54a, 'GATE CODE'], figurehead: [0xf4f4f4, 'FIGUREHEAD'], treasure: [0xffd700, 'TREASURE'],
  };
  const MAKERS = {
    scrap: () => { const g = new THREE.Group(); mk(g, 0x9a9a9a, 0.3, 0.15, 0.3); mk(g, 0x6a6a6a, 0.12, 0.25, 0.12, 0.1, 0.1, 0); return g; },
    parts: () => { const g = new THREE.Group(); mk(g, 0x3a8acc, 0.25, 0.25, 0.25); mk(g, 0xffd54a, 0.1, 0.35, 0.1, 0, 0.1, 0); return g; },
    ammo: () => { const g = new THREE.Group(); mk(g, 0x4f6b2f, 0.5, 0.3, 0.3); mk(g, 0xd9c38a, 0.52, 0.06, 0.32); return g; },
    medkit_heal: () => { const g = new THREE.Group(); mk(g, 0xf4f4f4, 0.45, 0.3, 0.25); mk(g, 0xd22, 0.08, 0.2, 0.27); mk(g, 0xd22, 0.2, 0.08, 0.27); return g; },
    weapon: (o) => {
      const g = new THREE.Group(); mk(g, 0x222222, 0.08, 0.08, 1.0, 0, 0.05, -0.2); mk(g, 0x5a3a1f, 0.1, 0.14, 0.5, 0, 0, 0.45);
      g.scale.setScalar(1.4);
      const lab = LW.world.label(LW.weapons.guns[o.weapon].name.toUpperCase(), 0, 0, 0, '#ffd54a', 3); LW.scene.remove(lab); lab.position.set(0, 1.2, 0); g.add(lab);
      return g;
    },
    item: (o) => {
      const [c, name] = ITEM_LOOK[o.type] || [0xd9c38a, o.type.toUpperCase()];
      const g = new THREE.Group(); mk(g, c, 0.5, 0.5, 0.35); mk(g, 0x222222, 0.52, 0.08, 0.37, 0, 0.12, 0);
      const lab = LW.world.label(name, 0, 0, 0, '#ffd54a', 2.4); LW.scene.remove(lab); lab.position.set(0, 1, 0); g.add(lab);
      return g;
    },
  };

  FX.addPickup = (type, x, z, opts = {}) => {
    const maker = MAKERS[type] || MAKERS.item;
    const mesh = opts.mesh || maker(Object.assign({ type }, opts));
    if (!opts.mesh) { mesh.position.set(x, (opts.y || LW.world.groundAt(x, z, 50)) + 0.5, z); LW.scene.add(mesh); }
    const p = Object.assign({ type, mesh, spin: opts.spin || !opts.mesh, baseY: mesh.position.y, t: Math.random() * 6, amount: opts.amount || 1, taken: false }, opts.data || {});
    if (opts.weapon) p.weapon = opts.weapon;
    if (opts.fruit) p.fruit = opts.fruit;
    if (opts.glow) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 4, 20), basic(0xffd54a));
      ring.rotation.x = Math.PI / 2; ring.position.y = -0.45; mesh.add(ring);
    }
    FX.pickups.push(p);
    return p;
  };

  function take(p) {
    const P = LW.player, WP = LW.weapons, H = LW.hud;
    switch (p.type) {
      case 'scrap': P.scrap += p.amount; H.toast(`+${p.amount} scrap`); break;
      case 'parts': P.parts += p.amount; H.toast(`+${p.amount} parts`); break;
      case 'ammo': WP.addAmmoPickup(); H.toast('+ammo'); break;
      case 'arrow':
        if (WP.arrows >= WP.arrowsMax) return false;
        WP.arrows++; H.toast('+1 arrow'); break;
      case 'medkit_heal':
        if (P.medkits >= P.medMax) return false;
        P.medkits++; H.toast(`+1 med kit (${P.medkits}/${P.medMax}) · press H / D-pad down to heal`); break;
      case 'weapon': {
        const g = WP.guns[p.weapon];
        g.owned = true; if (g.reserveMax) g.reserve = Math.max(g.reserve, Math.round(g.reserveMax / 2));
        if (g.type === 'bow' || g.type === 'crossbow') WP.arrows = Math.max(WP.arrows, 15);
        WP.select(p.weapon);
        H.msg(`You found the ${g.name.toUpperCase()}!\nIt's in slot ${WP.order.indexOf(p.weapon) + 1}.`, 3);
        LW.save.save();
        break;
      }
      case 'fruit': LW.fruits.collect(p.fruit); break;
      default: LW.quests.onPickup(p.type, p);
    }
    LW.audio.play('pickup');
    return true;
  }

  FX.removeObj = (obj) => {
    LW.scene.remove(obj);
    obj.traverse((o) => {
      if (o.geometry && !o.geometry.userData.keep && o.geometry !== geo) o.geometry.dispose();
      if (o.material && !o.material.userData.keep) o.material.dispose();
    });
  };

  FX.update = (dt) => {
    for (let i = FX.parts.length - 1; i >= 0; i--) {
      const p = FX.parts[i];
      p.life -= dt;
      if (p.life <= 0) { LW.scene.remove(p.m); FX.parts.splice(i, 1); continue; }
      p.v.y -= p.grav * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.05) { p.m.position.y = 0.05; p.v.set(p.v.x * 0.5, 0, p.v.z * 0.5); }
      p.m.scale.setScalar(p.size * (p.life / p.max));
    }
    for (let i = FX.items.length - 1; i >= 0; i--) {
      const it = FX.items[i];
      it.life -= dt;
      if (it.life <= 0) {
        if (it.dispose) FX.removeObj(it.obj); else LW.scene.remove(it.obj);
        FX.items.splice(i, 1); continue;
      }
      if (it.fn) it.fn(it, 1 - it.life / it.max);
    }
    for (const h of FX.lights) {
      if (h.life > 0) { h.life -= dt; h.L.intensity = h.life > 0 ? h.base * (h.life / h.max) : 0; }
    }
    const P = LW.player;
    for (let i = FX.pickups.length - 1; i >= 0; i--) {
      const p = FX.pickups[i];
      p.t += dt;
      if (p.spin) { p.mesh.rotation.y += dt * 2; p.mesh.position.y = p.baseY + Math.sin(p.t * 3) * 0.12; }
      if (P.dead) continue;
      const d = Math.hypot(p.mesh.position.x - P.pos.x, p.mesh.position.z - P.pos.z);
      if (d < 1.7 && Math.abs(p.mesh.position.y - P.pos.y) < 3.5) {
        // mark it taken first: taking it can finish a quest step, which clears and adds pickups
        p.taken = true;
        if (take(p)) {
          FX.removeObj(p.mesh);
          const idx = FX.pickups.indexOf(p);
          if (idx >= 0) FX.pickups.splice(idx, 1);
        } else p.taken = false;
        if (i > FX.pickups.length) i = FX.pickups.length;
      }
    }
  };
})();
