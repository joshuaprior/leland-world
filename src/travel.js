// Sailing the boat between Fort Granite and Skull Island, and the ending.
(() => {
  const V = THREE.Vector3;
  const T = LW.travel = { onIsland: false, busy: false };
  const $ = (id) => document.getElementById(id);

  T.init = () => {
    const W = LW.world;
    LW.addInteract({ pos: new V(251, 0, 44), r: 3.5,
      label: () => {
        if (!W.gates.lamb || !W.gates.lamb.open) return null;
        const s = LW.quests.curStep();
        if (s && s.type === 'activate' && s.label === 'Sail to Skull Island') return null; // the quest handles this one
        return `Sail the ${LW.N.Ship} to Skull Island`;
      },
      act: () => T.sail('island') });
    LW.addInteract({ pos: new V(480, 0, 130), r: 4, label: () => `Sail the ${LW.N.Ship} back to Fort Granite`, act: () => T.sail('main') });
  };

  T.sail = (to) => {
    if (T.busy) return;
    T.busy = true;
    const fade = $('fade');
    fade.innerHTML = to === 'island' ? `⛵ Setting sail on the ${LW.N.Ship}...<small>Next stop: SKULL ISLAND</small>` : '⛵ Sailing back to Fort Granite...';
    fade.classList.add('show');
    LW.audio.play('splash');
    setTimeout(() => {
      T.go(to);
      setTimeout(() => { fade.classList.remove('show'); T.busy = false; }, 900);
    }, 2200);
  };

  T.go = (to) => {
    const W = LW.world, P = LW.player;
    LW.zombies.list.filter((z) => !z.quest && !z.boss).forEach((z) => { LW.scene.remove(z.mesh); z.skin.dispose(); z.removed = true; });
    LW.zombies.list = LW.zombies.list.filter((z) => !z.removed);
    if (to === 'island') {
      T.onIsland = true;
      W.B = LW.areas.island.bounds;
      P.pos.set(480, 0.2, 136);
      P.yaw = Math.PI; // face south, into the island
    } else {
      T.onIsland = false;
      W.B = W.MAIN;
      P.pos.set(251, 0.2, 40);
      P.yaw = 0;
    }
    P.vel.set(0, 0, 0);
  };

  T.ending = () => {
    const P = LW.player, G = LW.prog;
    $('endstats').textContent = `Level ${G.level} · ${P.kills} zombies defeated · ${LW.fruits.owned.length} ${LW.N.Fruits} found · Day ${LW.daynight.day}`;
    $('ending').style.display = 'flex';
    if (document.pointerLockElement) { LW.menuUnlock = true; document.exitPointerLock(); }
    LW.audio.play('reward');
    LW.endingOpen = true;
  };
  T.closeEnding = () => {
    $('ending').style.display = 'none';
    LW.endingOpen = false;
    LW.hud.msg('FREE PLAY\nKeep exploring, take bounties, and max out your fruit!', 4);
    if (LW.relock) LW.relock();
  };
})();
