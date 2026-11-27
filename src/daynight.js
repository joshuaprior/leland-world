// Day and night. A full day lasts 12 minutes; nights are dark, zombies are faster and there are more of them
// (but you get 50% more XP). Your flashlight turns on by itself at night.
(() => {
  const D = LW.daynight = { t: 0.08, LEN: 720, day: 1 };
  const DAY_SKY = new THREE.Color(0x6a7a9a), DUSK_SKY = new THREE.Color(0x6a4a5a), NIGHT_SKY = new THREE.Color(0x070910);
  const tmpC = new THREE.Color();

  D.isNight = () => D.t > 0.68 && D.t < 0.97;
  // 1 = full daylight, 0 = darkest night
  D.light = () => {
    const t = D.t;
    if (t < 0.05) return 0.6 + 0.4 * (t / 0.05);
    if (t < 0.6) return 1;
    if (t < 0.7) return 1 - 0.75 * ((t - 0.6) / 0.1);
    if (t < 0.97) return 0.25;
    return 0.25 + 0.35 * ((t - 0.97) / 0.03);
  };
  D.label = () => (D.isNight() ? 'Night' : D.t > 0.6 ? 'Evening' : D.t < 0.05 ? 'Dawn' : 'Day');

  D.init = () => {
    const cam = LW.camera;
    D.flash = new THREE.SpotLight(0xfff4d0, 0, 45, 0.5, 0.5, 1.2);
    D.flash.position.set(0, 0, 0);
    cam.add(D.flash);
    const target = new THREE.Object3D(); target.position.set(0, 0, -1); cam.add(target);
    D.flash.target = target;
  };

  D.skipToMorning = () => { D.t = 0.02; D.newDay(); };
  D.newDay = () => { D.day++; LW.base.refillCrates(); };

  D.update = (dt) => {
    const before = D.isNight();
    D.t += dt / D.LEN;
    if (D.t >= 1) { D.t -= 1; D.newDay(); LW.hud.toast(`Day ${D.day}! Supply crates have been refilled.`); }
    if (!before && D.isNight()) LW.hud.msg('Night has fallen...\nZombies are faster and hungrier. (But they give 50% more XP!)', 4);
    D.apply();
  };

  D.apply = () => {
    const L = D.light(), S = LW.scene;
    tmpC.copy(NIGHT_SKY).lerp(DAY_SKY, (L - 0.25) / 0.75);
    const duskW = D.t > 0.55 && D.t < 0.72 ? Math.sin(((D.t - 0.55) / 0.17) * Math.PI) * 0.6 : 0;
    tmpC.lerp(DUSK_SKY, duskW);
    S.background.copy(tmpC);
    S.fog.color.copy(tmpC);
    S.fog.far = 70 + 70 * L;
    S.fog.near = 15 + 15 * L;
    LW.hemiBase = 0.3 + 0.6 * L;
    LW.sun.intensity = 0.7 * L;
    const P = LW.player.pos;
    const needLight = L < 0.6 || LW.world.indoors(P.x, P.z);
    D.flash.intensity = needLight ? 1.6 : 0;
  };

  D.serialize = () => ({ t: D.t, day: D.day });
  D.restore = (s) => { if (s) { D.t = s.t ?? 0.08; D.day = s.day || 1; } };
})();
