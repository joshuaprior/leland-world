// The player: moving, jumping, looking, health, med kits, swimming rules.
(() => {
  const V = THREE.Vector3;
  const keys = LW.keys = {};
  const P = LW.player = {
    pos: new V(), vel: new V(), kb: new V(), yaw: -Math.PI / 2, pitch: 0,
    hp: 100, maxHp: 100, onGround: true, groundY: 0, fruit: null, scrap: 5, parts: 0, medkits: 1, medMax: 3,
    dead: false, kills: 0, bobT: 0, moving: false, waterMsgT: 0, hurtT: 0, wasInWater: false,
  };

  P.reset = () => {
    const W = LW.world;
    W.B = W.MAIN;
    if (LW.travel) LW.travel.onIsland = false;
    P.pos.copy(W.spots.spawn);
    P.vel.set(0, 0, 0); P.kb.set(0, 0, 0);
    P.maxHp = LW.prog ? LW.prog.maxHp() : 100;
    P.hp = P.maxHp; P.dead = false;
    P.yaw = -Math.PI / 2; P.pitch = 0;
    LW.camera.position.set(P.pos.x, 1.7, P.pos.z);
    LW.camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  };

  P.inBase = () => LW.world.inBase(P.pos);
  P.inWater = () => {
    const W = LW.world;
    return !!W.waterAt(P.pos.x, P.pos.z) && !W.onPier(P.pos) && P.pos.y < 0.3 && P.groundY < 0.05;
  };

  P.useMedkit = () => {
    if (P.dead) return;
    if (P.medkits <= 0) { LW.hud.toast('No med kits! Doc Mira or Penny can make more.'); return; }
    if (P.hp >= P.maxHp) { LW.hud.toast('You are already at full health'); return; }
    P.medkits--; P.hp = Math.min(P.maxHp, P.hp + 60);
    LW.audio.play('pickup'); LW.hud.toast(`+60 health (${P.medkits} med kits left)`);
  };

  P.update = (dt) => {
    if (P.dead) return;
    const W = LW.world;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const pad = LW.pad;
    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - pad.moveY;
    const str = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + pad.moveX;
    let mx = fx * fwd + rx * str, mz = fz * fwd + rz * str;
    const len = Math.hypot(mx, mz);
    const water = P.inWater();
    let speed = (keys.ShiftLeft || keys.ShiftRight || pad.sprint ? 10 : 6) * LW.prog.speedMul();
    if (water) speed *= 0.5;
    if (LW.weapons.zoom) speed *= 0.5;
    if (len > 1) { mx /= len; mz /= len; }
    P.moving = len > 0.05;
    P.pos.x += (mx * speed + P.kb.x) * dt;
    P.pos.z += (mz * speed + P.kb.z) * dt;
    P.kb.multiplyScalar(Math.exp(-6 * dt));

    P.vel.y -= 25 * dt;
    P.pos.y += P.vel.y * dt;
    const ground = W.groundAt(P.pos.x, P.pos.z, Math.max(P.pos.y, P.pos.y - P.vel.y * dt));
    P.groundY = ground;
    if (P.pos.y <= ground + 0.001) { P.pos.y = ground; P.vel.y = 0; P.onGround = true; } else P.onGround = P.pos.y - ground < 0.05;
    if ((keys.Space || pad.jump) && P.onGround && !water) {
      P.vel.y = P.fruit === 'stretch' ? 12.5 : 8;
      P.onGround = false;
      if (P.fruit === 'stretch') LW.audio.play('boing');
    }
    W.resolve(P.pos, 0.4, false);
    if (P.onGround && P.moving) P.bobT += dt * speed * 1.6;

    // Camera height glides over stair steps instead of snapping up 0.32 per step (that looked like jitter).
    // Jumps, falls and teleports (big or airborne changes) still follow instantly.
    if (P.camY === undefined || !P.onGround || Math.abs(P.pos.y - P.camY) > 0.7) P.camY = P.pos.y;
    else P.camY += (P.pos.y - P.camY) * Math.min(1, dt * 12);
    const cam = LW.camera;
    cam.position.set(P.pos.x, P.camY + 1.7 + (P.onGround && P.moving ? Math.sin(P.bobT) * 0.06 : 0) - (water ? 0.6 : 0), P.pos.z);
    cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ');

    if (water && !P.wasInWater) LW.audio.play('splash');
    P.wasInWater = water;

    if (P.inBase()) P.hp = Math.min(P.maxHp, P.hp + 8 * dt);
    else if (LW.prog.regen()) P.hp = Math.min(P.maxHp, P.hp + LW.prog.regen() * dt);

    P.waterMsgT -= dt;
    if (water && P.fruit && W.deepAt(P.pos.x, P.pos.z)) {
      P.hurt(30 * dt, true);
      if (P.waterMsgT <= 0) { LW.hud.msg(`${LW.N.Fruit} users can't swim!\nGet out of the deep water!`, 1.5); P.waterMsgT = 2; }
    }
    P.hurtT -= dt;
  };

  P.hurt = (amount, quiet) => {
    if (P.dead) return;
    if (P.fruit === 'stretch') amount *= 0.7;
    if (LW.base.buff('iron')) amount *= 0.7;
    P.hp -= amount;
    if (!quiet) { LW.hud.hurtFlash(); LW.audio.play('hurt'); LW.shake(0.25); LW.pad.rumble(0.8, 0.4, 200); }
    else if (P.hurtT <= 0) { LW.hud.hurtFlash(); P.hurtT = 0.5; }
    if (P.hp <= 0) { P.hp = 0; P.die(); }
  };

  P.die = () => {
    P.dead = true;
    LW.weapons.firing = false; LW.weapons.drawing = false; LW.weapons.zoom = false;
    LW.hud.showDead();
    if (document.pointerLockElement) document.exitPointerLock();
  };

  document.addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
})();
