// Saving and loading in the browser (localStorage). Auto-saves on quest progress and every minute.
(() => {
  const KEY = 'lelandworld.save.v3';
  const V2_KEY = 'lelandworld.save.v2';
  const OLD_KEY = 'lelandworld.save.v1';
  const S = LW.save = { timer: 60, loaded: false };

  const read = () => {
    try {
      const v3 = localStorage.getItem(KEY);
      if (v3) return JSON.parse(v3);
      // saves from before the names change use the old internal keys; the map is in the home names
      const v2 = localStorage.getItem(V2_KEY), v1 = localStorage.getItem(OLD_KEY);
      if (!v2 && !v1) return null;
      if (!LW.N.oldKeys) { S.needsUnlock = true; return null; }
      if (v2) return JSON.parse(rekey(v2));
      return upgradeV1(JSON.parse(rekey(v1)));
    } catch (e) { /* ignore */ }
    return null;
  };
  S.needsUnlock = false;
  const rekey = (text) => text.replace(/"([a-z]+)"/g, (m, k) => (LW.N.oldKeys[k] ? '"' + LW.N.oldKeys[k] + '"' : m));
  // A save from step 1 still works: carry over level, scrap, fruit and finished quests.
  function upgradeV1(d) {
    if (!d) return null;
    const guns = {};
    for (const [k, g] of Object.entries(d.weapons.guns || {})) guns[k] = { owned: g.owned, mag: g.mag, reserve: g.reserve, dur: g.dur, stars: 1 };
    return {
      v: 2, player: { hp: d.player.hp, scrap: d.player.scrap, parts: 0, kills: d.player.kills, fruit: d.player.fruit, medkits: 1 },
      prog: d.prog, weapons: { guns, cur: d.weapons.cur, arrows: (d.weapons.guns.bow || {}).arrows || 0, gUnlocked: { frag: !!d.weapons.hasGrenades }, grenades: { frag: d.weapons.grenades || 0 } },
      quests: d.quests, fruits: { owned: d.player.fruit ? [d.player.fruit] : [], mastery: {} }, shotgunTaken: d.shotgunTaken,
    };
  }

  S.has = () => !!read();
  S.clear = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(V2_KEY); localStorage.removeItem(OLD_KEY); } catch (e) { /* ignore */ } };

  S.collect = () => {
    const P = LW.player;
    return {
      v: 3, time: Date.now(),
      player: { hp: P.hp, scrap: P.scrap, parts: P.parts, kills: P.kills, fruit: P.fruit, medkits: P.medkits },
      prog: LW.prog.serialize(), weapons: LW.weapons.serialize(), quests: LW.quests.serialize(),
      fruits: LW.fruits.serialize(), base: LW.base.serialize(), bounties: LW.bounties.serialize(), day: LW.daynight.serialize(),
      shotgunTaken: !!(LW.quests.shotgun && LW.quests.shotgun.taken),
    };
  };

  S.save = (quiet) => {
    if (!S.enabled || LW.player.dead) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(S.collect()));
      if (!quiet) LW.hud.saved();
    } catch (e) { /* storage blocked: play on without saving */ }
  };

  S.load = () => {
    const d = read();
    if (!d) return false;
    const P = LW.player;
    LW.prog.restore(d.prog || {});
    P.scrap = d.player.scrap || 0; P.parts = d.player.parts || 0; P.kills = d.player.kills || 0;
    P.fruit = d.player.fruit || null; P.medkits = d.player.medkits ?? 1;
    LW.weapons.restore(d.weapons || {});
    LW.fruits.restore(d.fruits || {});
    LW.daynight.restore(d.day);
    LW.base.restore(d.base || {});
    LW.bounties.restore(d.bounties || {});
    if (d.shotgunTaken && LW.quests.shotgun && !LW.quests.shotgun.taken) {
      const p = LW.quests.shotgun; p.taken = true;
      LW.fx.removeObj(p.mesh); LW.fx.pickups.splice(LW.fx.pickups.indexOf(p), 1);
    }
    LW.quests.restore(d.quests || {});
    P.maxHp = LW.prog.maxHp();
    P.hp = Math.min(P.maxHp, Math.max(30, d.player.hp || P.maxHp));
    S.loaded = true;
    return true;
  };

  // Save codes: copy a save between the home file and the website, or another computer.
  S.exportCode = () => { S.save(true); try { const t = localStorage.getItem(KEY); return t ? 'LW3:' + btoa(unescape(encodeURIComponent(t))) : ''; } catch (e) { return ''; } };
  S.importCode = (code) => {
    try {
      const m = String(code).replace(/\s+/g, '').match(/^LW3:([A-Za-z0-9+/=]+)$/);
      if (!m) return false;
      const t = decodeURIComponent(escape(atob(m[1])));
      const d = JSON.parse(t);
      if (!d || d.v !== 3 || !d.player || !d.prog) return false;
      localStorage.setItem(KEY, t);
      return true;
    } catch (e) { return false; }
  };

  S.update = (dt) => {
    S.timer -= dt;
    if (S.timer <= 0) { S.timer = 60; S.save(true); }
  };

  S.describe = () => {
    const d = read();
    if (!d) return '';
    const q = d.quests && d.quests.active ? LW.questData.find((x) => x.id === d.quests.active) : null;
    return `Level ${d.prog.level} · ${d.player.kills} zombies · ${q ? q.area + ': "' + q.title + '"' : ((d.quests && d.quests.done) || []).length + ' quests done'}`;
  };
})();
