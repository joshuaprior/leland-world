import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(path.join(os.tmpdir(), 'lwg-'));
const proc = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 75 && !port; i++) { await sleep(200); try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch {} }
const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (m) => { const x = JSON.parse(m.data); if (x.id) pend.get(x.id)?.(x.result); if (x.method === 'Runtime.exceptionThrown') errs.push(x.params.exceptionDetails.exception?.description); });
const send = (method, params = {}) => new Promise((r) => { id++; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
// fake DualSense installed before the page scripts run
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.FAKE = { buttons: Array.from({length:18}, () => ({pressed:false, value:0})), axes:[0,0,0,0] };
  navigator.getGamepads = () => [{ id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', connected: true, mapping: 'standard', index: 0, buttons: FAKE.buttons, axes: FAKE.axes, vibrationActuator: { playEffect: () => { window.RUMBLES = (window.RUMBLES||0)+1; return Promise.resolve(); } } }];
  window.press = (i, v=true) => { FAKE.buttons[i] = {pressed:v, value:v?1:0}; };
` });
await send('Page.navigate', { url: pathToFileURL(process.argv[2]).href }); await sleep(1500);
for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete')`)) break; await sleep(500); } await sleep(1500);
// waits for rendered frames (at least ~150 ms each), so slow headless frames can't make the game miss a button press
const frames = async (n) => { await ev(`new Promise(r => { let k = 0; const f = () => (++k >= ${n * 3}) ? r() : requestAnimationFrame(f); requestAnimationFrame(f); })`); await sleep(n * 150); };
// Checks the fixes from play-testing round 1: sub-menus, Esc, map pause, save code menu, icons, bounty HUD.
const until = async (js, tries = 20) => { for (let i = 0; i < tries; i++) { if (await ev(js)) return true; await frames(1); } return false; };
const toPlay = async () => { await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); for (let i = 0; i < 4 && (await ev(`LW.gameState()`)) !== 'play'; i++) { await ev(`LW.usingPad = true; press(0)`); await frames(2); await ev(`press(0,false)`); await until(`LW.gameState() === 'play'`, 6); } await ev(`document.getElementById('pause').style.display = 'none'; LW.usingPad = false`); };
// press Options until the pause screen shows (a single short press is sometimes missed headless)
const pauseNow = async () => { for (let i = 0; i < 4 && (await ev(`LW.gameState()`)) !== 'pause'; i++) { await ev(`LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await until(`LW.gameState() === 'pause'`, 6); } await ev(`LW.usingPad = false`); };
const out = []; const check = (label, ok) => out.push((ok ? 'PASS ' : 'FAIL ') + label);
const key = (code) => ev(`document.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}', key: '${code}', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code: '${code}', bubbles: true }))`);
await ev(`press(0)`); await frames(3); await ev(`press(0,false)`); await frames(3); // start with the controller
await ev(`LW.cheat(); LW.base.rescue('rusty', true)`); await frames(2);
// switch to "mouse player" and count pointer-lock requests
await ev(`LW.usingPad = false; window.LOCKS = 0; const c = document.querySelector('canvas'); c.requestPointerLock = () => { LOCKS++; return Promise.reject(new Error('headless')); }`);
await ev(`LW.base.benchMenu()`); await frames(2);
check('workbench open', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Workbench'`));
await ev(`const i = LW.menu.cfg.items.findIndex(x => x.label === 'Weapon upgrades'); LW.menu.sel = i; LW.menu.choose()`); await frames(2);
check('weapon upgrades open as sub-menu', await ev(`LW.menu.isOpen && /Rusty/.test(LW.menu.cfg.title) && LW.menu.stack.length === 1`));
check('no mouse grab when opening sub-menu (cursor stays)', await ev(`LOCKS === 0`));
check('help says Esc goes back', await ev(`/go back/.test(document.querySelector('#menu .mhelp').textContent)`));
check('prices show icons', await ev(`document.querySelector('#menu').textContent.includes('🔩 25 scrap + ⚙️ 2 parts')`));
await key('Escape'); await frames(2);
check('Esc returns to workbench', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Workbench' && LW.menu.stack.length === 0`));
check('wallet shows icons', await ev(`/🔩 Scrap/.test(document.querySelector('#menu .mwallet').textContent)`));
await key('Escape'); await frames(2);
check('Esc closes workbench', await ev(`!LW.menu.isOpen`));
// pause: Esc closes it
await toPlay();
await pauseNow();
check('paused', await ev(`document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(3);
check('Esc closes pause (asks for the mouse)', await ev(`LOCKS > 0`));
check('pause closed, click-to-play hint shown', await ev(`document.getElementById('pause').style.display === 'none' && document.getElementById('clickhint').style.display === 'flex'`));
await ev(`document.getElementById('btn-resume').click()`); await frames(2);
// save code menu has no lock option
await ev(`document.getElementById('btn-savecode').click()`); await frames(2);
check('save code menu has no Lock option', await ev(`LW.menu.isOpen && !LW.menu.cfg.items.some(i => /Lock/.test(i.label))`));
await key('Escape'); await frames(2);
// big map pauses control
await ev(`document.getElementById('pause').style.display = 'none'; LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2);
await ev(`press(0)`); await frames(2); await ev(`press(0,false)`); await frames(2); // resume via pad
const pos0 = await ev(`LW.player.pos.x.toFixed(3) + ',' + LW.player.pos.z.toFixed(3)`);
await ev(`press(8)`); await frames(2); await ev(`press(8,false)`); await frames(2); // Share = map
check('big map open', await ev(`LW.map.bigOpen`));
const mag0 = await ev(`LW.weapons.guns[LW.weapons.cur].mag`);
await ev(`FAKE.axes[1] = -1`); await ev(`press(7)`); await frames(8); await ev(`press(7,false); FAKE.axes[1] = 0`); await frames(2);
check('no moving while map open', (await ev(`LW.player.pos.x.toFixed(3) + ',' + LW.player.pos.z.toFixed(3)`)) === pos0);
check('no firing while map open', (await ev(`LW.weapons.guns[LW.weapons.cur].mag`)) === mag0);
await ev(`press(1)`); await frames(2); await ev(`press(1,false)`); await frames(2);
check('○ closes the map', await ev(`!LW.map.bigOpen`));
await ev(`LW.map.toggleBig(true); LW.usingPad = false`); await key('KeyW'); await key('KeyM'); await frames(2);
check('M closes the map', await ev(`!LW.map.bigOpen`));
// bounty on the HUD
check('HUD hint when no bounty', await ev(`LW.bounties.active ? true : /quest board/.test(document.getElementById('qbtext').textContent)`));
await ev(`LW.bounties.active = { type: 'kill', kind: 'walker', need: 20, n: 5, reward: [30, 1, 300] }; LW.hud.update(0.016)`); await frames(3);
check('HUD shows bounty progress', await ev(`document.getElementById('qbtext').textContent.includes('(5/20)') && document.getElementById('qbfill').style.width === '25%' && !document.getElementById('qbounty').classList.contains('none')`));
// ----- round 2 -----
await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); await frames(1); await toPlay();
// Esc on pause keeps the game frozen until the click
await pauseNow();
check('r2 paused', await ev(`document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(2);
await ev(`window.Z0 = LW.zombies.spawn(LW.player.pos.x + 8, LW.player.pos.z, { aggro: true }); window.ZP = Z0.pos.x + ',' + Z0.pos.z`); await frames(6);
check('r2 click hint shown after Esc', await ev(`document.getElementById('clickhint').style.display === 'flex'`));
check('r2 game frozen while waiting for the click', await ev(`(Z0.pos.x + ',' + Z0.pos.z) === ZP`));
await ev(`LOCKS = 0; document.getElementById('clickhint').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await frames(1);
check('r2 click asks for the mouse', await ev(`LOCKS > 0`));
await toPlay();
check('r2 back in play after controller X', await ev(`document.getElementById('clickhint').style.display === 'none'`));
await ev(`Z0.alive && LW.zombies.kill(Z0)`);
// map opened from the pause menu: Esc goes back to pause
await pauseNow();
await ev(`document.getElementById('btn-map').click()`); await frames(2);
check('r2 map open from pause', await ev(`LW.map.bigOpen && LW.map.fromPause`));
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(2); // what Esc does while the mouse is grabbed
check('r2 Esc: map closed, back to pause menu', await ev(`!LW.map.bigOpen && document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(2); await toPlay();
// map opened with M: Esc goes back to the game (frozen until the click)
await ev(`LW.map.toggleBig(true)`); await frames(2);
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(2);
check('r2 Esc: map closed, no pause menu, click hint', await ev(`!LW.map.bigOpen && document.getElementById('pause').style.display === 'none' && document.getElementById('clickhint').style.display === 'flex'`));
await toPlay();
// turret kills give no XP; gun kills do
const xp = await ev(`(() => { const P = LW.prog, a = P.xp + P.level * 1e6; const z1 = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, {}); LW.zombies.damage(z1, 1e6, null, { src: 'turret' }); const b = P.xp + P.level * 1e6; const z2 = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, {}); LW.zombies.damage(z2, 1e6, null, { src: 'gun' }); const c = P.xp + P.level * 1e6; return [a, b, c]; })()`);
check('r2 turret kill gives no XP', xp[0] === xp[1]);
check('r2 gun kill still gives XP', xp[2] > xp[1]);
// long labels fit
check('r2 long label canvas grows', await ev(`(() => { const s = LW.world.label('A REALLY LONG SIGN NAME THAT USED TO GET CUT OFF', 0, 60, 0); const ok = s.material.map.image.width > 1200 && s.scale.x > 10; LW.scene.remove(s); return ok; })()`));
// HUD inventory: icons, no word labels
await ev(`LW.hud.update(0.016)`);
const inv = await ev(`document.getElementById('inv').textContent`);
check('r2 HUD inventory icons only: ' + inv, /🩹/.test(inv) && /🔩/.test(inv) && /⚙️/.test(inv) && /💣/.test(inv) && !/scrap|parts|med kits|grenades/.test(inv));
// ----- round 3 -----
const trustedClick = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); await toPlay();
// Esc on pause -> click screen; a REAL click on it asks for the mouse and the click screen is what gets the click
await pauseNow();
await key('Escape'); await frames(2);
check('r3 Esc on pause shows click screen', await ev(`document.getElementById('clickhint').style.display === 'flex' && document.getElementById('pause').style.display === 'none'`));
check('r3 click screen is on top and takes clicks', await ev(`document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#clickhint') !== null`));
await ev(`LOCKS = 0`); await trustedClick(400, 300); await frames(2);
check('r3 real click asks for the mouse', await ev(`LOCKS > 0`));
await toPlay();
// turret kills: no quest or bounty progress
const tb = await ev(`(() => { LW.bounties.active = { type: 'kill', kind: 'walker', need: 20, n: 0, reward: [1, 1, 1] }; const z = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, { kind: 'walker' }); const qn = JSON.stringify(LW.quests.serialize()); LW.zombies.damage(z, 1e6, null, { src: 'turret' }); return [LW.bounties.active.n, qn === JSON.stringify(LW.quests.serialize())]; })()`);
check('r3 turret kill: no bounty progress', tb[0] === 0);
check('r3 turret kill: quests unchanged', tb[1] === true);
const gb = await ev(`(() => { const z = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, { kind: 'walker' }); LW.zombies.damage(z, 1e6, null, { src: 'gun' }); const n = LW.bounties.active.n; LW.bounties.active = null; return n; })()`);
check('r3 gun kill still counts for the bounty', gb === 1);
// spitters: no shots through a wall; shots in the open still happen
const spitTest = async (wall) => ev(`(async () => {
  LW.zombies.list.forEach(z => z.alive && LW.zombies.kill(z));
  LW.zombies.projectiles.forEach(p => LW.fx.removeObj(p.mesh)); LW.zombies.projectiles.length = 0; LW.zombies.puddles.length = 0;
  const P = LW.player, W = LW.world;
  const clear = (x, z) => { const o = new THREE.Vector3(x, 1.6, z + 14), d = new THREE.Vector3(0, -0.4, -14); const l = d.length(); d.normalize(); return W.rayHit(o, d, l) >= l - 0.3; };
  let X = -20, Zp = 20; for (const [x, z] of [[-20, 20], [30, 20], [-60, 20], [60, -20], [20, -30], [-20, 40]]) if (clear(x, z)) { X = x; Zp = z; break; }
  P.pos.set(X, 0, Zp); P.hp = P.maxHp;
  ${wall ? "LW.world.addCollider({ minX: X - 20, maxX: X + 20, minZ: Zp + 5, maxZ: Zp + 6, minY: -1, maxY: 8 });" : ''}
  const z = LW.zombies.spawn(X, Zp + 14, { kind: 'spitter', aggro: true });
  let shots = 0, landedPastWall = 0;
  for (let i = 0; i < 50; i++) {
    await new Promise(r => { let k = 0; const f = () => (++k >= 2) ? r() : requestAnimationFrame(f); requestAnimationFrame(f); });
    P.pos.set(X, 0, Zp); z.pos.z = Math.max(z.pos.z, Zp + 10); // hold both in place
    shots = Math.max(shots, LW.zombies.projectiles.length);
    for (const p of LW.zombies.projectiles) if (p.pos.z < Zp + 4.5) landedPastWall++;
  }
  LW.zombies.kill(z);
  ${wall ? "LW.world.removeCollider && 0;" : ''}
  return { shots, landedPastWall, hp: P.hp, max: P.maxHp };
})()`);
const open = await spitTest(false);
check('r3 spitter spits in the open: ' + JSON.stringify(open), open.shots > 0);
const walled = await spitTest(true);
check('r3 spitter acid never passes a wall: ' + JSON.stringify(walled), walled.landedPastWall === 0 && walled.hp === walled.max);
// HUD icons are separate, spaced items
await ev(`LW.hud.update(0.016)`);
check('r3 HUD icons are spaced items', await ev(`document.querySelectorAll('#inv .it').length >= 3 && parseFloat(getComputedStyle(document.querySelectorAll('#inv .it')[1]).marginLeft) >= 12`));
// Esc on an M-opened map: tries to grab the mouse straight back, else the click screen
await ev(`LW.map.toggleBig(true); LOCKS = 0`); await frames(2);
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(3);
check('r3 Esc on M-map tries to grab the mouse back', await ev(`!LW.map.bigOpen && LOCKS > 0 && document.getElementById('pause').style.display === 'none'`));
// ----- batch 4 -----
await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); await toPlay();
// clicking the dark area around the pause buttons does nothing
await pauseNow();
await trustedClick(30, 300); await frames(3);
check('b4 click outside pause buttons keeps the pause screen', await ev(`document.getElementById('pause').style.display === 'flex' && document.getElementById('clickhint').style.display !== 'flex'`));
// controls list
await ev(`document.getElementById('btn-controls').click()`); await frames(2);
check('b4 controls list opens', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Controls' && LW.menu.cfg.items.length > 30 && document.getElementById('pause').style.display === 'none'`));
await key('Escape'); await frames(2);
check('b4 Esc on controls returns to pause screen', await ev(`!LW.menu.isOpen && document.getElementById('pause').style.display === 'flex'`));
for (let i = 0; i < 4 && !(await ev(`LW.menu.isOpen`)); i++) { await ev(`LW.usingPad = true; press(8)`); await frames(2); await ev(`press(8,false)`); await frames(2); }
check('b4 Share on pause opens controls (controller list first)', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Controls' && /controller/.test(LW.menu.cfg.items[0].header || '')`));
for (let i = 0; i < 4 && (await ev(`LW.menu.isOpen`)); i++) { await ev(`press(1)`); await frames(2); await ev(`press(1,false)`); await frames(2); }
check('b4 ○ closes controls back to pause', await ev(`!LW.menu.isOpen && document.getElementById('pause').style.display === 'flex'`));
await ev(`press(0)`); await frames(2); await ev(`press(0,false)`); await frames(2); await ev(`LW.usingPad = false`);
// tornado goes the way you face now, not the way you faced for the last move
await toPlay();
const tor = await ev(`(async () => {
  const P = LW.player, F = LW.fruits; P.fruit = 'dune'; F.mastery.dune = 100; F.cd = [0, 0, 0];
  P.yaw = 0; await new Promise(r => { let k = 0; const f = () => (++k >= 4) ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }); F.use(0);
  P.yaw = Math.PI / 2; await new Promise(r => { let k = 0; const f = () => (++k >= 4) ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }); F.cd = [0, 0, 0];
  const n = F.zones.length; F.use(1); const z = F.zones[F.zones.length - 1];
  if (F.zones.length === n || !z.vel) return 'no zone';
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), l = Math.hypot(z.vel.x, z.vel.z);
  return ((z.vel.x * fx + z.vel.z * fz) / l).toFixed(3);
})()`);
check('b4 tornado moves the way you face (dot=' + tor + ')', parseFloat(tor) > 0.98);
// ----- batch 5 (runs before the batch-4 reload at the end) -----
await toPlay();
// meals: HUD timer
await ev(`LW.base.buffs.speed = 100; LW.hud.update(0.016)`);
check('b5 meal timer on HUD', await ev(`document.getElementById('clock').textContent.includes('🍜 Speedy 1:40')`));
await ev(`LW.base.buffs.speed = 0`);
// bounty: cancel from the quest board
await ev(`LW.bounties.active = { type: 'kill', kind: 'walker', need: 20, n: 3, reward: [1, 1, 1] }; LW.bounties.openBoard()`); await frames(1);
await ev(`(() => { const i = LW.menu.cfg.items.findIndex(x => x.label === 'Cancel this bounty'); LW.menu.sel = i; LW.menu.choose(); })()`); await frames(1);
check('b5 bounty canceled, new offers shown', await ev(`LW.bounties.active === null && LW.menu.isOpen && LW.menu.cfg.items.some(x => /^Defeat|^Open/.test(x.label))`));
await ev(`LW.menu.close()`); await toPlay();
// stairs: the railing stops a sidestep off the stairs, a jump clears it
const stairs = await ev(`(() => {
  const W = LW.world;
  for (const [x, z] of [[20, -20], [-20, 30], [40, 30], [60, -30], [-10, 45], [30, 45]]) {
    let ok = true; for (let dx = -2; dx <= 8; dx += 1) for (let dz = -4; dz <= 4; dz += 1) if (W.blocked(x + dx, z + dz, 0.5)) ok = false;
    if (ok) { W.stairs(x, z, '+x', 1.6, 3.2, 0x777777); return [x, z]; }
  }
  return null;
})()`);
check('b5 found an open spot for test stairs', !!stairs);
if (stairs) {
  const [sx, sz] = stairs;
  const hold = async (codes, n) => { for (const c of codes) await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { code: '${c}', bubbles: true }))`); await frames(n); for (const c of codes) await ev(`document.dispatchEvent(new KeyboardEvent('keyup', { code: '${c}', bubbles: true }))`); };
  await ev(`const P = LW.player; P.pos.set(${sx} + 6.5 * 0.55, 2.24, ${sz}); P.vel.set(0, 0, 0); P.yaw = -Math.PI / 2; P.pitch = 0`); await frames(2);
  await hold(['KeyD'], 6);
  check('b5 railing: sidestep stays on the stairs', await ev(`LW.player.pos.y > 1.5 && Math.abs(LW.player.pos.z - ${sz}) < 0.8`));
  await hold(['KeyA'], 6);
  check('b5 railing on the other side too', await ev(`LW.player.pos.y > 1.5 && Math.abs(LW.player.pos.z - ${sz}) < 0.8`));
  await ev(`const P = LW.player; P.pos.set(${sx} + 6.5 * 0.55, 2.24, ${sz}); P.vel.set(0, 0, 0)`); await frames(2);
  await hold(['KeyD', 'Space'], 8); await frames(4);
  check('b5 jumping clears the railing', await ev(`LW.player.pos.z > ${sz} + 0.9`));
}
// mouse: one huge bogus jump is ignored, normal moves still turn (needs the real mouse grab)
await ev(`delete document.querySelector('canvas').requestPointerLock`);
await toPlay(); await trustedClick(640, 360); await frames(3);
const locked = await ev(`!!document.pointerLockElement`);
if (locked) {
  await ev(`window.Y0 = LW.player.yaw; for (let i = 0; i < 3; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 5, bubbles: true }))`);
  await ev(`window.Y1 = LW.player.yaw; document.dispatchEvent(new MouseEvent('mousemove', { movementX: 900, bubbles: true }))`);
  check('b5 bogus mouse jump ignored', await ev(`LW.player.yaw === Y1`));
  await ev(`document.dispatchEvent(new MouseEvent('mousemove', { movementX: 20, bubbles: true }))`);
  check('b5 normal mouse moves still turn', await ev(`LW.player.yaw !== Y1`));
  await ev(`document.exitPointerLock()`); await frames(2);
} else out.push('SKIP b5 mouse checks (headless did not grab the mouse)');
await ev(`const c = document.querySelector('canvas'); c.requestPointerLock = () => { LOCKS++; return Promise.reject(new Error('headless')); }`);
await toPlay();
// make a save with turrets for the start-screen checks after the reload
await ev(`LW.base.build('turrets'); LW.save.enabled = true; LW.save.save(true)`);
// ----- batch 6: stairs (smooth camera, landing rails, rails on stacked flights) -----
await toPlay();
const climb = await ev(`(() => {
  const P = LW.player, key = (c, d) => document.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  let stuck = false; const cams = [], path = [];
  const walk = (yaw, until, max = 400) => { P.yaw = yaw; key('KeyW', true); let i = 0; for (; i < max && !until(); i++) { P.update(1 / 60); cams.push(P.camY); } key('KeyW', false); for (let k = 0; k < 20; k++) P.update(1 / 60); if (i >= max) stuck = true; path.push(P.pos.x.toFixed(2) + ',' + P.pos.y.toFixed(2) + ',' + P.pos.z.toFixed(2) + ' i' + i); };
  LW.zombies.list.forEach(z => z.alive && LW.zombies.kill(z)); LW.zombies.projectiles.length = 0; P.kb.set(0, 0, 0); P.dead = false; P.hp = P.maxHp;
  ['Space', 'KeyA', 'KeyD', 'KeyS', 'ShiftLeft'].forEach(c => key(c, false)); Object.assign(LW.pad, { jump: false, moveX: 0, moveY: 0, sprint: false }); // nothing held from earlier steps
  P.pos.set(23.6, 0, -88); P.vel.set(0, 0, 0); P.camY = undefined;
  walk(-Math.PI / 2, () => P.pos.x >= 32.2);
  let maxStep = 0; for (let i = 1; i < cams.length; i++) maxStep = Math.max(maxStep, Math.abs(cams[i] - cams[i - 1]));
  walk(-Math.PI / 2, () => P.pos.x > 33.2, 60); const farRail = P.pos.x < 33.2 && P.pos.y > 3.9; stuck = false;
  walk(0, () => P.pos.z <= -90.2);
  walk(0, () => P.pos.z < -91, 60); const sideRail = P.pos.z > -91 && P.pos.y > 3.9; stuck = false;
  walk(Math.PI / 2, () => P.pos.x <= 23);
  walk(Math.PI, () => P.pos.z >= -88);
  walk(-Math.PI / 2, () => P.pos.x >= 31.5);
  walk(-Math.PI / 2, () => P.pos.x >= 33.5, 120);
  const top = P.pos.y;
  P.pos.set(30.5, 4.3, -90.2); P.vel.set(0, 0, 0); P.yaw = Math.PI / 2; for (let k = 0; k < 10; k++) P.update(1 / 60);
  key('KeyA', true); for (let k = 0; k < 60; k++) P.update(1 / 60); key('KeyA', false);
  const stacked = P.pos.y > 4;
  P.pos.set(-60, 0, -30); P.camY = undefined;
  return { maxStep, farRail, sideRail, stuck, top, stacked, path, state: LW.gameState(), fruit: P.fruit, menu: LW.menu.isOpen, onIsland: LW.travel.onIsland, B: JSON.stringify(LW.world.B) };
})()`);
check('b6 camera glides up stairs (max ' + climb.maxStep.toFixed(3) + ' per frame)', climb.maxStep < 0.12);
check('b6 landing far-end rail', climb.farRail);
check('b6 landing side rail', climb.sideRail);
check('b6 full tower climb reaches the top, never stuck (y ' + climb.top.toFixed(1) + ')', !climb.stuck && climb.top > 11.5);
check('b6 stacked flight has rails from its first step', climb.stacked);
const sky = await ev(`(() => {
  const P = LW.player, key = (c, d) => document.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  LW.zombies.list.forEach(z => z.alive && LW.zombies.kill(z)); P.kb.set(0, 0, 0); P.dead = false; P.hp = P.maxHp;
  ['Space', 'KeyA', 'KeyD', 'KeyS', 'ShiftLeft'].forEach(c => key(c, false)); Object.assign(LW.pad, { jump: false, moveX: 0, moveY: 0, sprint: false });
  const walk = (yaw, until, max = 400) => { P.yaw = yaw; key('KeyW', true); for (let i = 0; i < max && !until(); i++) P.update(1 / 60); key('KeyW', false); for (let k = 0; k < 20; k++) P.update(1 / 60); };
  const E = -Math.PI / 2, Wd = Math.PI / 2, N = 0, S = Math.PI;
  P.pos.set(177.6, 0, -102.6); P.vel.set(0, 0, 0);
  for (let f = 0; f < 5; f++) {
    if (f % 2 === 0) { walk(E, () => P.pos.x >= 185.8); if (f < 4) walk(N, () => P.pos.z <= -104.8); }
    else { walk(Wd, () => P.pos.x <= 177.2); walk(S, () => P.pos.z >= -102.6); }
  }
  const topY = P.pos.y;
  walk(E, () => false, 60); const far = P.pos.x < 187.1 && P.pos.y > 19.9;
  walk(S, () => false, 60); const side = P.pos.z < -101.8 && P.pos.y > 19.9;
  walk(N, () => P.pos.z < -108, 200); const roof = P.pos.z < -107.9 && P.pos.y > 19.9;
  P.pos.set(21, 12, -89); P.vel.set(0, 0, 0); for (let k = 0; k < 10; k++) P.update(1 / 60);
  walk(E, () => false, 90); const hole = P.pos.x < 22 && P.pos.y > 11.9;
  P.pos.set(-60, 0, -30); P.camY = undefined;
  return { topY, far, side, roof, hole };
})()`);
check('b6 skyscraper fire escape reaches the top (y ' + sky.topY.toFixed(1) + ')', sky.topY > 19.9);
check('b6 skyscraper top landing: far rail', sky.far);
check('b6 skyscraper top landing: open-air side rail', sky.side);
check('b6 skyscraper top landing: step off onto the roof', sky.roof);
check('b6 tower lookout: rail around the stairwell hole', sky.hole);
// start screen: no weapon models, camera at the base gate
await send('Page.navigate', { url: pathToFileURL(process.argv[2]).href }); await sleep(1500);
for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete')`)) break; await sleep(500); } await sleep(1000);
check('b4 start screen camera looks out the gate, no weapon models', await ev(`LW.camera.position.x === -47 && LW.camera.position.z === -28 && LW.weapons.vm.visible === false`));
// ----- batch 5: start screen shows the saved base -----
check('b5 start screen loaded the saved base (2 turrets)', await ev(`LW.gameState() === 'start' && LW.base.turrets.length === 2`));
const r0 = await ev(`LW.base.turrets.map(t => t.head.rotation.y).join(',')`); await frames(12);
check('b5 turrets fire behind the start screen', (await ev(`LW.base.turrets.map(t => t.head.rotation.y).join(',')`)) !== r0);
// Continue with the controller: same save, nothing built twice
for (let i = 0; i < 4 && (await ev(`LW.gameState()`)) === 'start'; i++) { await ev(`press(0)`); await frames(2); await ev(`press(0,false)`); await frames(2); }
check('b5 Continue keeps the save, turrets not doubled', await ev(`LW.gameState() === 'play' && LW.base.turrets.length === 2 && LW.base.built.turrets === true`));
// New Game from a previewed save: reload into a clean world, one click to start
await send('Page.navigate', { url: pathToFileURL(process.argv[2]).href }); await sleep(1500);
for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete')`)) break; await sleep(500); } await sleep(1000);
await ev(`document.getElementById('btn-new').click()`); await frames(1);
await ev(`document.getElementById('btn-new').click()`); await sleep(1500);
for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete' && LW.gameState)`)) break; await sleep(500); } await sleep(1500);
check('b5 New Game: clean world, waiting for one click', await ev(`LW.gameState() === 'wait' && LW.base.turrets.length === 0 && LW.prog.level === 1 && document.getElementById('clickhint').style.display === 'flex'`));
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'NO ERRORS');
ws.close(); proc.kill(); process.exit(0);
