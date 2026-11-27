// XP, levels (1-30) and the skill tree. Each level: +10 max health, +3% damage, and a skill point.
(() => {
  const G = LW.prog = { xp: 0, level: 1, points: 0, MAX: 30, skills: {} };

  G.SKILLS = [
    { branch: 'Survivor', id: 'tough', name: 'Tough', desc: '+20 max health per rank' },
    { branch: 'Survivor', id: 'regen', name: 'Second Wind', desc: 'Heal 1 health per second per rank, even outside base' },
    { branch: 'Gunslinger', id: 'firepower', name: 'Firepower', desc: '+10% gun and melee damage per rank' },
    { branch: 'Gunslinger', id: 'quick', name: 'Quick Hands', desc: 'Reload 15% faster per rank' },
    { branch: 'Hunter', id: 'eagle', name: 'Eagle Eye', desc: '+15% bow/crossbow damage and faster bow draw per rank' },
    { branch: 'Hunter', id: 'light', name: 'Light Feet', desc: 'Move 6% faster per rank' },
    { branch: LW.N.Fruit, id: 'will', name: 'Willpower', desc: `${LW.N.Fruit} cooldowns 12% shorter per rank` },
    { branch: LW.N.Fruit, id: 'focus', name: LW.N.PowerSkill, desc: `+15% ${LW.N.Fruit} damage per rank` },
  ];
  const rank = (id) => G.skills[id] || 0;
  G.rank = rank;

  G.need = (L = G.level) => 100 + (L - 1) * 70;
  G.dmgMult = (src) => {
    let m = 1 + (G.level - 1) * 0.03;
    if (src === 'gun' || src === 'melee') m *= 1 + 0.1 * rank('firepower');
    if (src === 'bow') m *= 1 + 0.15 * rank('eagle');
    if (src === 'fruit') m *= 1 + 0.15 * rank('focus');
    if (LW.base && LW.base.buff('power')) m *= 1.25;
    return m;
  };
  G.reloadMul = () => 1 - 0.15 * rank('quick');
  G.drawMul = () => 1 + 0.25 * rank('eagle');
  G.speedMul = () => (1 + 0.06 * rank('light')) * (LW.base && LW.base.buff('speed') ? 1.25 : 1);
  G.fruitCdMul = () => 1 - 0.12 * rank('will');
  G.regen = () => rank('regen');
  G.maxHp = () => 100 + (G.level - 1) * 10 + 20 * rank('tough');

  G.addXP = (n, why) => {
    if (G.level >= G.MAX) return;
    G.xp += n;
    if (why === 'quest') LW.hud.toast(`+${n} XP`);
    while (G.level < G.MAX && G.xp >= G.need()) {
      G.xp -= G.need();
      G.level++;
      G.points++;
      const P = LW.player;
      P.maxHp = G.maxHp();
      P.hp = P.maxHp;
      LW.audio.play('reward');
      LW.pad.rumble(0.5, 0.9, 400);
      LW.hud.levelUp(G.level);
    }
  };

  G.openSkills = () => {
    const build = () => {
      const items = [];
      let last = '';
      for (const s of G.SKILLS) {
        if (s.branch !== last) { items.push({ header: s.branch }); last = s.branch; }
        const r = rank(s.id);
        items.push({
          label: `${s.name} ${'★'.repeat(r)}${'☆'.repeat(3 - r)}`,
          desc: s.desc + (r >= 3 ? ' · MAXED' : ' · costs 1 skill point'),
          disabled: r >= 3 || G.points <= 0,
          act: () => {
            G.points--; G.skills[s.id] = r + 1;
            LW.player.maxHp = G.maxHp();
            LW.audio.play('reward'); LW.hud.toast(`${s.name} rank ${r + 1}!`);
            LW.save.save(true);
          },
        });
      }
      return items;
    };
    LW.menu.open({ title: 'Skill Tree', subtitle: () => `Level ${G.level}. You get 1 skill point every level.`, items: build(), rebuild: build });
  };

  G.serialize = () => ({ xp: G.xp, level: G.level, points: G.points, skills: Object.assign({}, G.skills) });
  G.restore = (s) => {
    G.xp = s.xp || 0; G.level = s.level || 1; G.points = s.points || 0; G.skills = s.skills || {};
    LW.player.maxHp = G.maxHp();
  };
})();
