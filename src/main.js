// Sets up the 3D scene, input, start/pause screens, and runs the game loop.
(() => {
  const $ = (id) => document.getElementById(id);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.prepend(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = LW.scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6a7a9a);
  scene.fog = new THREE.Fog(0x6a7a9a, 30, 140);
  const camera = LW.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 260);
  scene.add(camera);
  const hemi = LW.hemi = new THREE.HemisphereLight(0x9aa8d8, 0x3a4a2a, 0.85);
  scene.add(hemi);
  const sun = LW.sun = new THREE.DirectionalLight(0xffd8b0, 0.7);
  sun.position.set(-60, 80, 30);
  scene.add(sun);
  LW.hemiBase = 0.85;

  let shakeAmt = 0, skyFlash = 0;
  LW.shake = (a) => { shakeAmt = Math.max(shakeAmt, a); };
  LW.flashSky = () => { skyFlash = 0.35; };

  LW.interact = [];
  LW.addInteract = (it) => { LW.interact.push(it); return it; };

  LW.world.build();
  LW.fx.init();
  LW.weapons.init();
  LW.fruits.init();
  LW.daynight.init();
  LW.base.init();
  LW.quests.init();
  LW.travel.init();
  LW.map.init();
  LW.player.reset();
  for (let i = 0; i < 14; i++) { const p = LW.world.randomSpot(LW.player.pos, 30, LW.areas.hometown.bounds); if (p) LW.zombies.spawn(p.x, p.z); }
  LW.daynight.apply();

  let state = 'start', welcomed = false;
  LW.state = () => state;
  const lock = () => {
    LW.audio.init();
    if (LW.usingPad) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(lockFailed); } catch (e) { /* ignore */ }
  };
  // Browsers won't grab the mouse from an Esc press (or right after leaving with Esc).
  // The game keeps going and the first click grabs the mouse (see the mousedown handler).
  // The game stays frozen (state 'wait') until the click, so zombies can't attack meanwhile.
  const lockFailed = () => {
    if (state === 'play' && !LW.usingPad && !document.pointerLockElement && !LW.menu.isOpen && !LW.endingOpen && !LW.map.bigOpen) waitClick();
  };
  const waitClick = () => { state = 'wait'; $('clickhint').style.display = 'flex'; };
  $('clickhint').onmousedown = (e) => { e.stopPropagation(); e.preventDefault(); LW.usingPad = false; lock(); };
  document.addEventListener('pointerlockerror', lockFailed);
  LW.gameState = () => state; // read-only, for tests: start / play / pause / wait / dead
  LW.relock = () => { if (state === 'play' && !LW.usingPad) lock(); };

  // ---------- start screen: Continue / New Game ----------
  // Behind the start screen, look out of the home base through its gate (the weapon models show once you play).
  LW.weapons.vm.visible = false;
  camera.position.set(-47, 2, -28); camera.rotation.set(0.03, -Math.PI / 2, 0, 'YXZ');
  let started = false, newArmed = false;
  const hasSave = LW.save.has();
  // With a saved game, load it right away so the start screen shows YOUR base (turrets, garden, survivors).
  const preview = hasSave && LW.save.load();
  let freshStart = false;
  try { freshStart = sessionStorage.getItem('lw.newgame') === '1'; sessionStorage.removeItem('lw.newgame'); } catch (e) { /* ignore */ }
  if (hasSave) {
    $('btn-continue').style.display = 'block';
    $('btn-new').textContent = 'NEW GAME';
    $('btn-new').classList.add('alt');
    $('saveinfo').textContent = 'Saved game: ' + LW.save.describe();
  } else if (LW.save.needsUnlock) $('saveinfo').textContent = 'You have a saved game from before the name change. Unlock home names to continue it.';

  // ---------- unlock home names (start screen) ----------
  // after New Game's reload: skip the start screen and wait for one click (or ✕) to begin
  if (freshStart && !hasSave) setTimeout(() => { started = true; LW.save.enabled = true; enterPlay(); waitClick(); }, 0);
  if (LW.namesUnlocked) $('unlock-link').textContent = '🔓 Home names unlocked';
  else if (!LW.HOME_NAMES_ENC) $('unlock').style.display = 'none';
  $('unlock').onclick = (e) => e.stopPropagation();
  $('unlock').onmousedown = (e) => e.stopPropagation();
  $('unlock-link').onclick = () => { if (LW.namesUnlocked) return; $('unlock-link').style.display = 'none'; $('unlock-form').style.display = 'inline'; $('unlock-pw').focus(); };
  const tryUnlock = async () => {
    $('unlock-msg').textContent = 'Checking…';
    if (await LW.unlockNames($('unlock-pw').value)) { $('unlock-msg').textContent = 'Unlocked!'; location.reload(); }
    else { $('unlock-msg').textContent = 'Wrong password'; $('unlock-pw').select(); }
  };
  $('unlock-go').onclick = tryUnlock;
  $('unlock-pw').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') tryUnlock(); };
  const enterPlay = () => {
    state = 'play';
    $('start').style.display = 'none'; $('pause').style.display = 'none'; $('dead').style.display = 'none'; $('clickhint').style.display = 'none';
    if (LW.player.dead) LW.player.reset();
    if (!welcomed) {
      welcomed = true;
      LW.hud.msg(`Welcome to LELAND WORLD!\nWalk to the QUEST BOARD (yellow beam) and press ${LW.usingPad ? '○' : 'E'}.`, 5);
    }
  };
  const startGame = (mode, viaPad) => {
    if (started) return;
    if (mode === 'new' && hasSave && !newArmed) {
      newArmed = true;
      $('btn-new').textContent = viaPad ? 'START OVER? PRESS △ AGAIN' : 'START OVER? CLICK AGAIN';
      return;
    }
    started = true;
    if (mode === 'continue') {
      if (preview || LW.save.load()) { welcomed = true; LW.hud.msg(`Welcome back!\n${LW.quests.objective()}`, 4); }
    } else {
      LW.save.clear();
      // the saved game was loaded for the start screen, so start a clean world by reloading
      if (preview) { try { sessionStorage.setItem('lw.newgame', '1'); } catch (e) { /* ignore */ } location.reload(); return; }
    }
    LW.save.enabled = true;
    LW.audio.init();
    if (viaPad) { LW.usingPad = true; enterPlay(); } else { LW.usingPad = false; lock(); }
  };
  $('btn-continue').onclick = (e) => { e.stopPropagation(); startGame('continue'); };
  $('btn-new').onclick = (e) => { e.stopPropagation(); startGame('new'); };
  $('start').onclick = () => { if (started) lock(); else if (!hasSave) startGame('new'); };

  // ---------- pause screen ----------
  const pause = () => {
    state = 'pause';
    LW.weapons.firing = false; LW.weapons.drawing = false; LW.weapons.draw = 0; LW.weapons.zoom = false;
    $('pause').style.display = 'flex';
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const resume = () => { $('pause').style.display = 'none'; state = 'play'; lock(); };
  const pauseSkills = () => { $('pause').style.display = 'none'; state = 'play'; LW.prog.openSkills(); };
  const pauseMap = () => { $('pause').style.display = 'none'; state = 'play'; LW.map.fromPause = true; LW.map.toggleBig(true); lock(); };
  // Closing the big map: back to the pause menu if it was opened from there, otherwise back to the game.
  const closeMap = () => {
    LW.map.toggleBig(false);
    if (LW.map.fromPause) { LW.map.fromPause = false; pause(); return; }
    if (!LW.usingPad && !document.pointerLockElement) { state = 'play'; lock(); }
  };
  $('btn-resume').onclick = (e) => { e.stopPropagation(); resume(); };
  $('btn-skills').onclick = (e) => { e.stopPropagation(); pauseSkills(); };
  $('btn-map').onclick = (e) => { e.stopPropagation(); pauseMap(); };
  $('btn-music').onclick = (e) => { e.stopPropagation(); LW.audio.init(); LW.music.toggle(); };
  // Save codes move a save between the home file and the website (or to another computer).
  const saveCodeMenu = () => {
    $('pause').style.display = 'none'; state = 'play';
    const items = [
      { label: 'Show my save code', desc: 'Copy it, then load it on the other computer or site', act: () => {
        const code = LW.save.exportCode();
        try { navigator.clipboard.writeText(code).then(() => LW.hud.toast('Save code copied!'), () => {}); } catch (e) { /* ignore */ }
        window.prompt('Your save code. Copy all of it (Ctrl+C):', code);
        return 'close';
      } },
      { label: 'Load a save code', desc: 'Replaces this game with the saved one', act: () => {
        const code = window.prompt('Paste a save code:');
        if (!code) return 'close';
        if (LW.save.importCode(code)) { LW.save.enabled = false; location.reload(); } else LW.hud.toast('That save code did not work');
        return 'close';
      } },
    ];
    LW.menu.open({ title: 'Save code', items });
  };
  $('btn-savecode').onclick = (e) => { e.stopPropagation(); saveCodeMenu(); };
  // The controls list opens over the pause screen; closing it goes back to the pause screen.
  const CONTROLS = {
    keys: [['Move', 'W A S D'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Look / aim', 'Mouse'], ['Shoot', 'Left click'], ['Reload', 'R'],
      ['Change weapon', '1-9 or mouse wheel'], ['Sniper zoom', 'Right click'], ['Throw grenade', 'G'], ['Grenade type', 'T'], ['Med kit', 'H'],
      ['Fruit moves', 'F (or right click), C, X'], ['Use / talk', 'E'], ['Quest log', 'Q or Tab'], ['Map', 'M'], ['Skills', 'K'], ['Music on/off', 'N'], ['Pause', 'Esc']],
    pad: [['Move', 'Left stick'], ['Sprint', 'L3 (press the left stick)'], ['Look / aim', 'Right stick'], ['Jump', '✕'], ['Shoot', 'R2'], ['Reload', '□'],
      ['Change weapon', '△ or D-pad ← →'], ['Sniper zoom', 'L2'], ['Throw grenade', 'L1'], ['Grenade type', 'D-pad ↑'], ['Med kit', 'D-pad ↓'],
      ['Fruit moves', 'L2, R1, R3'], ['Use / talk', '○'], ['Quest log', 'Touchpad'], ['Map', 'Share'], ['Pause', 'Options'], ['Skills', '△ on the pause screen']],
  };
  const controlsMenu = () => {
    const rows = (list) => list.map(([label, desc]) => ({ label, desc, act: () => {} }));
    const kb = [{ header: '⌨️ Keyboard and mouse' }, ...rows(CONTROLS.keys)], pad = [{ header: '🎮 PlayStation controller' }, ...rows(CONTROLS.pad)];
    $('pause').style.display = 'none';
    LW.menu.open({ title: 'Controls', items: LW.usingPad ? pad.concat(kb) : kb.concat(pad), onClose: () => { if (state === 'pause') $('pause').style.display = 'flex'; } });
  };
  $('btn-controls').onclick = (e) => { e.stopPropagation(); controlsMenu(); };
  $('dead').onclick = () => { LW.player.reset(); $('dead').style.display = 'none'; state = 'play'; lock(); };
  $('btn-endplay').onclick = (e) => { e.stopPropagation(); LW.travel.closeEnding(); };

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      if (state !== 'play') enterPlay();
      $('pause').style.display = 'none';
    } else {
      LW.weapons.firing = false; LW.weapons.drawing = false; LW.weapons.draw = 0; LW.weapons.zoom = false;
      if (LW.menuUnlock) { LW.menuUnlock = false; return; } // a menu or the ending took the mouse
      if (LW.map.bigOpen && state === 'play' && !LW.player.dead) { closeMap(); return; } // Esc on the big map
      if (LW.player.dead) state = 'dead';
      else if (state === 'play' && !LW.usingPad) { state = 'pause'; $('pause').style.display = 'flex'; }
    }
  });

  const overlayOpen = () => LW.menu.isOpen || LW.endingOpen || LW.map.bigOpen;

  // ---------- mouse ----------
  // Chrome on Windows sometimes reports one huge bogus jump while the mouse is grabbed (and often right after grabbing it).
  // That made the view suddenly flip. Ignore single jumps that are far bigger than any real hand movement.
  let skipMoves = 0;
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) skipMoves = 2; });
  document.addEventListener('mousemove', (e) => {
    if (state !== 'play' || overlayOpen() || !document.pointerLockElement) return;
    if (skipMoves > 0) { skipMoves--; return; }
    if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
    const P = LW.player, sens = LW.weapons.zoom ? 0.0007 : 0.0022;
    P.yaw -= e.movementX * sens;
    P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - e.movementY * sens));
  });
  document.addEventListener('mousedown', (e) => {
    if (state === 'wait') { LW.usingPad = false; lock(); return; }
    if (state !== 'play' || LW.player.dead || overlayOpen()) return;
    LW.usingPad = false;
    if (!document.pointerLockElement) { lock(); return; }
    if (e.button === 0) LW.weapons.mouseDown();
    if (e.button === 2) { if (LW.weapons.guns[LW.weapons.cur].scope) LW.weapons.setZoom(true); else LW.fruits.use(0); }
  });
  document.addEventListener('mouseup', (e) => { if (e.button === 0) LW.weapons.mouseUp(); if (e.button === 2) LW.weapons.setZoom(false); });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('wheel', (e) => { if (state === 'play' && !overlayOpen()) LW.weapons.cycle(e.deltaY > 0 ? 1 : -1); });

  // ---------- keyboard ----------
  let near = null;
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (LW.menu.isOpen) { LW.menu.key(e.code); return; }
    if (state === 'pause' && e.code === 'Escape') { $('pause').style.display = 'none'; if (LW.usingPad) { state = 'play'; } else waitClick(); return; }
    // the big map pauses the game; only keys that close it do anything
    if (LW.map.bigOpen && state === 'play') { if (['KeyM', 'Escape', 'Tab', 'KeyQ', 'KeyE'].includes(e.code)) closeMap(); return; }
    if (state !== 'play' || LW.player.dead || e.repeat || LW.endingOpen) return;
    LW.usingPad = false;
    const WP = LW.weapons;
    if (/^Digit[1-9]$/.test(e.code)) { WP.selectSlot(+e.code.slice(5)); return; }
    switch (e.code) {
      case 'KeyR': WP.startReload(); break;
      case 'KeyG': WP.throwGrenade(); break;
      case 'KeyT': WP.cycleGrenade(); break;
      case 'KeyF': LW.fruits.use(0); break;
      case 'KeyC': LW.fruits.use(1); break;
      case 'KeyX': LW.fruits.use(2); break;
      case 'KeyH': LW.player.useMedkit(); break;
      case 'KeyE': if (near) near.act(); break;
      case 'KeyQ': case 'Tab': LW.quests.toggleLog(); break;
      case 'KeyM': LW.map.toggleBig(); break;
      case 'KeyK': LW.prog.openSkills(); break;
      case 'KeyN': LW.music.toggle(); break;
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function findNear() {
    const P = LW.player;
    LW.interact = LW.interact.filter((i) => !i.dead);
    let best = null, bd = Infinity;
    for (const it of LW.interact) {
      if (Math.abs(it.pos.y - P.pos.y) > 2.5) continue;
      const d = Math.hypot(it.pos.x - P.pos.x, it.pos.z - P.pos.z);
      if (d < it.r && d < bd && it.label()) { best = it; bd = d; }
    }
    return best;
  }

  // ---------- controller ----------
  function padHandlers() {
    if (LW.menu.isOpen) return { nav: true };
    if (LW.endingOpen) return { menu: () => LW.travel.closeEnding() };
    if (LW.map.bigOpen && state === 'play') { const shut = closeMap; return { menu: shut, circle: shut, share: shut }; }
    if (state === 'wait') return { menu: () => { LW.usingPad = true; enterPlay(); } };
    if (state === 'pause') return { menu: resume, alt: pauseSkills, sq: pauseMap, circle: () => { LW.audio.init(); LW.music.toggle(); }, share: controlsMenu };
    if (state === 'start' || LW.player.dead) {
      return {
        menu: () => {
          if (!started) return startGame(hasSave ? 'continue' : 'new', true);
          LW.audio.init(); if (LW.player.dead) LW.player.reset(); $('dead').style.display = 'none'; LW.usingPad = true; enterPlay();
        },
        alt: () => { if (!started) startGame('new', true); },
      };
    }
    return { play: true, interact: () => { if (near) near.act(); }, pause, log: () => LW.quests.toggleLog(), map: () => LW.map.toggleBig() };
  }

  const clock = new THREE.Clock();
  let t = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    LW.pad.poll(dt, padHandlers());
    if (state === 'start' && preview) { LW.base.previewTurrets(dt); LW.fx.update(dt); }
    if ((state === 'play' || state === 'dead') && !LW.menu.isOpen && !LW.endingOpen && !LW.map.bigOpen) {
      t += dt;
      LW.player.update(dt);
      LW.weapons.update(dt);
      LW.fruits.update(dt);
      LW.zombies.update(dt, t);
      LW.fx.update(dt);
      LW.quests.update(dt, t);
      LW.world.update(dt, t);
      LW.base.update(dt);
      LW.daynight.update(dt);
      LW.save.update(dt);
      near = LW.player.dead ? null : findNear();
      LW.hud.setPrompt(near ? near.label() : null);
      LW.hud.update(dt);
    }
    if (LW.audio.ctx()) LW.music.update();
    if (shakeAmt > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt * 0.3;
      camera.position.y += (Math.random() - 0.5) * shakeAmt * 0.3;
      shakeAmt *= Math.exp(-8 * dt);
    }
    skyFlash = Math.max(0, skyFlash - dt);
    hemi.intensity = LW.hemiBase + skyFlash * 6;
    renderer.render(scene, camera);
  }
  LW.hud.update(0);
  frame();

  // Handy for testing in the browser console: LW.cheat()
  LW.cheat = () => {
    const WP = LW.weapons;
    for (const k of WP.order) { WP.guns[k].owned = true; if (WP.guns[k].reserveMax) WP.guns[k].reserve = WP.guns[k].reserveMax; }
    WP.arrows = 20; WP.gUnlocked = { frag: true, fire: true, ice: true }; WP.grenades = { frag: 5, fire: 5, ice: 5 };
    LW.player.scrap = 500; LW.player.parts = 50; LW.prog.points += 10;
    LW.fruits.owned = Object.keys(LW.fruits.defs); LW.fruits.mastery = Object.fromEntries(LW.fruits.owned.map((k) => [k, 100]));
    if (!LW.player.fruit) LW.player.fruit = 'stretch';
    for (const g of Object.keys(LW.world.gates)) LW.world.openGate(g);
    return 'Everything unlocked: all weapons, all fruits fully mastered (swap at the Fruit Cabinet), all areas open, 500 scrap, 50 parts, 10 skill points.';
  };
})();
