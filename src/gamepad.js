// PlayStation (DualSense / DualShock) controller support via the browser Gamepad API ("standard" layout):
//   0 Cross  1 Circle  2 Square  3 Triangle  4 L1  5 R1  6 L2  7 R2  8 Create/Share  9 Options
//   10 L3  11 R3  12 Up  13 Down  14 Left  15 Right  16 PS  17 Touchpad
(() => {
  const B = { CROSS: 0, CIRCLE: 1, SQUARE: 2, TRIANGLE: 3, L1: 4, R1: 5, L2: 6, R2: 7, SHARE: 8, OPTIONS: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, TOUCH: 17 };
  const GP = LW.pad = { B, connected: false, name: '', moveX: 0, moveY: 0, jump: false, sprint: false, prev: [], lookSpeed: 3.0, navT: 0 };

  const DEAD = 0.15;
  const stick = (v) => {
    const a = Math.abs(v);
    if (a < DEAD) return 0;
    const n = (a - DEAD) / (1 - DEAD);
    return Math.sign(v) * n * n;
  };

  function getPad() {
    const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected && p.buttons.length >= 16);
    if (!pads.length) return null;
    return pads.find((p) => /dualsense|dualshock|wireless controller|054c/i.test(p.id)) || pads.find((p) => p.mapping === 'standard') || pads[0];
  }

  window.addEventListener('gamepadconnected', () => {
    const p = getPad();
    if (p) { GP.name = p.id; if (LW.hud && LW.hud.toast) LW.hud.toast('Controller connected!'); }
    const el = document.getElementById('padinfo');
    if (el) el.textContent = '🎮 Controller connected: press ✕ to play (△ for New Game)';
  });
  window.addEventListener('gamepaddisconnected', () => {
    if (!getPad()) { GP.connected = false; GP.moveX = GP.moveY = 0; GP.jump = GP.sprint = false; }
  });

  GP.poll = (dt, h) => {
    const p = getPad();
    if (!p) { GP.connected = false; GP.moveX = GP.moveY = 0; GP.jump = false; return; }
    GP.connected = true;
    GP.pad = p;
    const down = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const pressed = (i) => down(i) && !GP.prev[i];
    const released = (i) => !down(i) && GP.prev[i];

    let any = false;
    for (let i = 0; i < p.buttons.length; i++) if (down(i)) any = true;
    for (const a of p.axes) if (Math.abs(a) > 0.4) any = true;
    if (any) LW.usingPad = true;

    if (h.nav) { // a menu is open
      const ly = p.axes[1] || 0;
      GP.navT -= dt;
      if (pressed(B.UP) || (ly < -0.6 && GP.navT <= 0)) { LW.menu.move(-1); GP.navT = 0.22; }
      if (pressed(B.DOWN) || (ly > 0.6 && GP.navT <= 0)) { LW.menu.move(1); GP.navT = 0.22; }
      if (Math.abs(ly) < 0.3) GP.navT = 0;
      if (pressed(B.CROSS)) LW.menu.choose();
      if (pressed(B.CIRCLE) || pressed(B.OPTIONS)) LW.menu.close();
      GP.moveX = GP.moveY = 0; GP.jump = false;
    } else if (h.menu) {
      if (pressed(B.CROSS) || pressed(B.OPTIONS)) h.menu();
      if (pressed(B.TRIANGLE) && h.alt) h.alt();
      if (pressed(B.SQUARE) && h.sq) h.sq();
      if (pressed(B.CIRCLE) && h.circle) h.circle();
      if (pressed(B.SHARE) && h.share) h.share();
      GP.moveX = GP.moveY = 0; GP.jump = false;
    } else if (h.play) {
      const P = LW.player, WP = LW.weapons;
      GP.moveX = stick(p.axes[0] || 0);
      GP.moveY = stick(p.axes[1] || 0);
      const lx = stick(p.axes[2] || 0), ly = stick(p.axes[3] || 0);
      const look = GP.lookSpeed * (WP.zoom ? 0.3 : 1);
      P.yaw -= lx * look * dt;
      P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - ly * look * 0.75 * dt));
      GP.jump = down(B.CROSS);
      if (pressed(B.L3)) GP.sprint = !GP.sprint;
      if (Math.hypot(GP.moveX, GP.moveY) < 0.2) GP.sprint = false;

      if (pressed(B.R2)) WP.mouseDown();
      if (released(B.R2)) WP.mouseUp();
      const scoped = WP.guns[WP.cur].scope;
      if (pressed(B.L2)) { if (scoped) WP.setZoom(true); else LW.fruits.use(0); }
      if (released(B.L2)) WP.setZoom(false);
      if (pressed(B.R1)) LW.fruits.use(scoped ? 0 : 1);
      if (pressed(B.R3)) LW.fruits.use(2);
      if (pressed(B.L1)) WP.throwGrenade();
      if (pressed(B.UP)) WP.cycleGrenade();
      if (pressed(B.DOWN)) P.useMedkit();
      if (pressed(B.SQUARE)) WP.startReload();
      if (pressed(B.CIRCLE)) h.interact();
      if (pressed(B.TRIANGLE) || pressed(B.RIGHT)) WP.cycle(1);
      if (pressed(B.LEFT)) WP.cycle(-1);
      if (pressed(B.OPTIONS)) h.pause();
      if (pressed(B.TOUCH)) h.log();
      if (pressed(B.SHARE)) h.map();
    }
    GP.prev = p.buttons.map((b) => b.pressed || b.value > 0.5);
  };

  GP.rumble = (strong, weak, ms) => {
    const p = GP.pad;
    if (!GP.connected || !LW.usingPad || !p || !p.vibrationActuator) return;
    try { p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) { /* not supported */ }
  };
})();
